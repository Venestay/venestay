import crypto from 'node:crypto';
import { FieldValue } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import * as functions from 'firebase-functions';
import { db } from '../../config/db';
import { PaymentVisionOCR } from '../ai/PaymentVisionOCR';
import {
  IntakeResult,
  NormalizedMessage,
  OCRFlag,
  PaymentOCRResult,
  WhatsAppProviderAdapter,
} from '../whatsapp/types';

interface PendingBookingCandidate {
  id: string;
  paymentExpiresAt: string;
}

interface QuotaCheckResult {
  allowed: boolean;
  alreadyNotified: boolean;
  reason?: string;
}

export interface WhatsAppPaymentIntakeOptions {
  /** Activa la lectura OCR con Gemini. Por defecto: WHATSAPP_ENABLE_OCR === 'true' (apagado). */
  enableOcr?: boolean;
}

export class WhatsAppPaymentIntake {
  private readonly ocrService: PaymentVisionOCR;
  private readonly enableOcr: boolean;

  constructor(ocrService: PaymentVisionOCR, options: WhatsAppPaymentIntakeOptions = {}) {
    this.ocrService = ocrService;
    this.enableOcr = options.enableOcr ?? process.env.WHATSAPP_ENABLE_OCR === 'true';
  }

  public async handleIncomingMessage(
    message: NormalizedMessage,
    adapter: WhatsAppProviderAdapter
  ): Promise<IntakeResult> {
    // 1. Procesamos imágenes y comprobantes PDF; los textos los atiende el bot o el asesor humano
    const isImage = message.hasMedia && message.mediaType === 'image' && Boolean(message.mediaRef);
    const isPdf =
      message.hasMedia &&
      message.mediaType === 'document' &&
      (message.mimeType || '').toLowerCase().includes('pdf') &&
      Boolean(message.mediaRef);

    if ((!isImage && !isPdf) || !message.mediaRef) {
      functions.logger.info('WhatsApp intake: mensaje sin comprobante (imagen/PDF) ignorado', {
        messageId: message.id,
        fromPhone: message.fromPhone,
        mediaType: message.mediaType,
      });
      return { processed: false, action: 'IGNORED_NON_IMAGE' };
    }

    // 2. Buscar reserva PENDING_PAYMENT asociada al teléfono del huésped
    const bookingId = await this.findPendingBookingForPhone(message.fromPhone);
    if (!bookingId) {
      functions.logger.info('WhatsApp intake: imagen recibida sin reserva PENDING_PAYMENT', {
        messageId: message.id,
        fromPhone: message.fromPhone,
      });
      return { processed: false, action: 'IGNORED_NO_BOOKING' };
    }

    // 3. Candado de cuota en transacción ANTES de llamar a Gemini
    const quota = await this.reserveOcrAttempt(bookingId);
    if (!quota.allowed) {
      functions.logger.warn('WhatsApp intake: cuota OCR alcanzada o estado cambió', {
        bookingId,
        fromPhone: message.fromPhone,
        reason: quota.reason,
      });
      if (quota.reason === 'QUOTA_EXCEEDED' && !quota.alreadyNotified) {
        await this.safeSendText(
          adapter,
          message.fromPhone,
          'Has alcanzado el límite de intentos automáticos para esta reserva. Un asesor de VeneStay revisará tu comprobante en breve.'
        );
      }
      return { processed: false, action: 'QUOTA_EXCEEDED', bookingId };
    }

    // 4. Descargar media, validar tamaño/integridad y guardar en Firebase Storage
    const media = await adapter.downloadMedia(message.mediaRef, message.mimeType);
    const MAX_PROOF_BYTES = 10 * 1024 * 1024;
    if (!media.buffer || media.buffer.length === 0 || media.buffer.length > MAX_PROOF_BYTES) {
      await this.safeSendText(
        adapter,
        message.fromPhone,
        '⚠️ El comprobante llegó vacío o supera el tamaño máximo permitido (10 MB). Por favor envía una captura más liviana.'
      );
      return { processed: false, action: 'REJECTED_NOT_VOUCHER', bookingId };
    }
    const proofUrl = await this.uploadProofToStorage(bookingId, media.buffer, media.mimeType);

    // 5. Ejecutar OCR con Gemini (solo para imágenes; omitido en PDF o si está desactivado)
    const ocrFlags: OCRFlag[] = [];
    let ocrResult: PaymentOCRResult | null = null;

    if (!this.enableOcr || isPdf) {
      functions.logger.info('WhatsApp intake: OCR omitido, comprobante a revisión manual', {
        bookingId,
        reason: isPdf ? 'pdf_document' : 'ocr_disabled',
      });
      ocrFlags.push('OCR_SKIPPED');
    } else {
      try {
        ocrResult = await this.ocrService.auditPaymentReceipt(media.base64, media.mimeType);

        if (!ocrResult.isPaymentVoucher && ocrResult.confidence === 'HIGH') {
          await this.safeSendText(
            adapter,
            message.fromPhone,
            'La imagen enviada no parece ser un comprobante de pago legible. Por favor, envía una captura clara donde se vea la referencia y el monto.'
          );
          return {
            processed: false,
            action: 'REJECTED_NOT_VOUCHER',
            bookingId,
            ocrFlags: ['NOT_A_VOUCHER'],
          };
        }

        if (ocrResult.confidence === 'LOW') {
          ocrFlags.push('LOW_CONFIDENCE');
        }
        if (!ocrResult.reference) {
          ocrFlags.push('MISSING_REFERENCE');
        }
      } catch (ocrErr) {
        functions.logger.error('WhatsApp intake: fallo en Gemini OCR, continúa flujo manual', {
          bookingId,
          error: ocrErr instanceof Error ? ocrErr.message : String(ocrErr),
        });
        ocrFlags.push('OCR_FAILED');
      }
    }

    // 6. Control atómico de referencia duplicada
    if (ocrResult && ocrResult.reference) {
      const refKey = `${ocrResult.paymentMethod}_${ocrResult.reference}`;
      const isUnique = await this.claimPaymentReference(refKey, {
        bookingId,
        reference: ocrResult.reference,
        method: ocrResult.paymentMethod,
      });

      if (!isUnique) {
        await db
          .collection('bookings')
          .doc(bookingId)
          .collection('payments')
          .add({
            transactionId: bookingId,
            intent: 'escrow_deposit',
            currency: ocrResult.currency,
            reference: ocrResult.reference,
            proofUrl,
            method: ocrResult.paymentMethod,
            methodLabel: 'WhatsApp',
            amount: ocrResult.amount,
            status: 'DUPLICATE_REJECTED',
            source: 'WHATSAPP_BOT',
            provider: adapter.name,
            messageId: message.id,
            ocr: ocrResult,
            ocrFlags: ['DUPLICATE_REFERENCE'],
            createdAt: FieldValue.serverTimestamp(),
          });

        await this.safeSendText(
          adapter,
          message.fromPhone,
          `Esta referencia (${ocrResult.reference}) ya fue registrada anteriormente. Un asesor revisará tu caso en breve.`
        );

        return {
          processed: false,
          action: 'DUPLICATE_REFERENCE',
          bookingId,
          ocrFlags: ['DUPLICATE_REFERENCE'],
        };
      }
    }

    // 7. Commit transaccional en subcolección payments + actualización de booking
    const commitRes = await this.commitPaymentAndBooking({
      bookingId,
      proofUrl,
      ocrResult,
      ocrFlags,
      provider: adapter.name,
      messageId: message.id,
    });

    const refCode = commitRes.bookingCode || bookingId.slice(0, 8).toUpperCase();

    if (commitRes.alreadySubmitted) {
      await this.safeSendText(
        adapter,
        message.fromPhone,
        `✅ Ya recibimos tu comprobante anterior para \`REF: ${refCode}\` y se encuentra en verificación. Te avisaremos por este mismo chat en breve.`
      );
      return {
        processed: true,
        action: 'SUBMITTED_FOR_VERIFICATION',
        bookingId,
        ocrFlags,
      };
    }

    // 8. Respuesta de confirmación enriquecida al huésped
    const refLine = ocrResult?.reference ? `• *Referencia bancaria:* ${ocrResult.reference}\n` : '';
    await this.safeSendText(
      adapter,
      message.fromPhone,
      `🎉 *¡Comprobante Recibido!*\n\n` +
        `• *Código:* \`REF: ${refCode}\`\n` +
        refLine +
        `• *Estado:* En verificación por Tesorería VeneStay.\n` +
        `• *Tiempo estimado:* Te confirmaremos por este mismo chat en breve.\n\n` +
        `_Escribe *MENU* para volver al inicio o *ASESOR* si necesitas ayuda._`
    );

    return {
      processed: true,
      action: 'SUBMITTED_FOR_VERIFICATION',
      bookingId,
      paymentId: commitRes.paymentId,
      ocrFlags,
    };
  }

  private async findPendingBookingForPhone(phoneE164: string): Promise<string | null> {
    const phoneDigits = phoneE164.replace(/^\+/, '');
    const phoneVariants = [phoneE164, phoneDigits];

    // Buscar usuario por whatsappNumber o phoneNumber
    const userIds = new Set<string>();
    for (const variant of phoneVariants) {
      const byWa = await db
        .collection('users')
        .where('whatsappNumber', '==', variant)
        .limit(5)
        .get();
      byWa.docs.forEach((doc) => userIds.add(doc.id));

      if (userIds.size === 0) {
        const byPhone = await db
          .collection('users')
          .where('phoneNumber', '==', variant)
          .limit(5)
          .get();
        byPhone.docs.forEach((doc) => userIds.add(doc.id));
      }
    }

    const candidates: PendingBookingCandidate[] = [];

    for (const uid of userIds) {
      const bookingsSnap = await db
        .collection('bookings')
        .where('guestId', '==', uid)
        .where('status', '==', 'PENDING_PAYMENT')
        .get();

      bookingsSnap.docs.forEach((doc) => {
        const data = doc.data();
        candidates.push({
          id: doc.id,
          paymentExpiresAt:
            typeof data.paymentExpiresAt === 'string'
              ? data.paymentExpiresAt
              : '9999-12-31T23:59:59Z',
        });
      });
    }

    // Respaldo: buscar si alguna reserva guardó guestPhone directamente
    if (candidates.length === 0) {
      for (const variant of phoneVariants) {
        const byGuestPhone = await db
          .collection('bookings')
          .where('guestPhone', '==', variant)
          .where('status', '==', 'PENDING_PAYMENT')
          .get();

        byGuestPhone.docs.forEach((doc) => {
          const data = doc.data();
          candidates.push({
            id: doc.id,
            paymentExpiresAt:
              typeof data.paymentExpiresAt === 'string'
                ? data.paymentExpiresAt
                : '9999-12-31T23:59:59Z',
          });
        });
      }
    }

    if (candidates.length === 0) return null;

    candidates.sort((a, b) => a.paymentExpiresAt.localeCompare(b.paymentExpiresAt));
    return candidates[0].id;
  }

  private async reserveOcrAttempt(bookingId: string): Promise<QuotaCheckResult> {
    const bookingRef = db.collection('bookings').doc(bookingId);

    return db.runTransaction(async (tx) => {
      const snap = await tx.get(bookingRef);
      if (!snap.exists) {
        return { allowed: false, alreadyNotified: true, reason: 'NOT_FOUND' };
      }

      const data = snap.data() || {};
      if (data.status !== 'PENDING_PAYMENT') {
        return { allowed: false, alreadyNotified: true, reason: 'INVALID_STATUS' };
      }

      const attempts = typeof data.ocrAttempts === 'number' ? data.ocrAttempts : 0;
      if (attempts >= 3) {
        const alreadyNotified = Boolean(data.ocrQuotaNotified);
        if (!alreadyNotified) {
          tx.update(bookingRef, {
            ocrQuotaNotified: true,
            updatedAt: FieldValue.serverTimestamp(),
          });
        }
        return { allowed: false, alreadyNotified, reason: 'QUOTA_EXCEEDED' };
      }

      tx.update(bookingRef, {
        ocrAttempts: attempts + 1,
        updatedAt: FieldValue.serverTimestamp(),
      });

      return { allowed: true, alreadyNotified: false };
    });
  }

  private async uploadProofToStorage(
    bookingId: string,
    buffer: Buffer,
    mimeType: string
  ): Promise<string> {
    const lowerMime = mimeType.toLowerCase();
    const ext = lowerMime.includes('pdf') ? 'pdf' : lowerMime.includes('png') ? 'png' : 'jpg';
    const filePath = `bookings/${bookingId}/payments/${Date.now()}_wa.${ext}`;
    const downloadToken = crypto.randomUUID();

    try {
      const bucket = getStorage().bucket();
      const file = bucket.file(filePath);
      await file.save(buffer, {
        contentType: mimeType,
        metadata: {
          cacheControl: 'public,max-age=31536000',
          metadata: {
            firebaseStorageDownloadTokens: downloadToken,
          },
        },
      });

      return `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodeURIComponent(
        filePath
      )}?alt=media&token=${downloadToken}`;
    } catch (storageErr) {
      functions.logger.error('WhatsApp intake: error subiendo comprobante a Storage', {
        bookingId,
        error: storageErr instanceof Error ? storageErr.message : String(storageErr),
      });
      throw storageErr;
    }
  }

  private async claimPaymentReference(
    refKey: string,
    metadata: { bookingId: string; reference: string; method: string }
  ): Promise<boolean> {
    try {
      await db.collection('paymentReferences').doc(refKey).create({
        ...metadata,
        createdAt: FieldValue.serverTimestamp(),
      });
      return true;
    } catch (err: unknown) {
      const code = (err as { code?: number | string }).code;
      if (code === 6 || code === 'already-exists') {
        return false;
      }
      throw err;
    }
  }

  private async commitPaymentAndBooking(params: {
    bookingId: string;
    proofUrl: string;
    ocrResult: PaymentOCRResult | null;
    ocrFlags: OCRFlag[];
    provider: string;
    messageId: string;
  }): Promise<{ paymentId: string; bookingCode?: string; alreadySubmitted?: boolean }> {
    const { bookingId, proofUrl, ocrResult, ocrFlags, provider, messageId } = params;
    const bookingRef = db.collection('bookings').doc(bookingId);
    const paymentRef = bookingRef.collection('payments').doc();
    const nowIso = new Date().toISOString();
    const reference = ocrResult?.reference || 'OCR_PENDIENTE';
    let bookingCode: string | undefined;
    let alreadySubmitted = false;

    await db.runTransaction(async (tx) => {
      const snap = await tx.get(bookingRef);
      if (!snap.exists) {
        throw new Error(`Reserva ${bookingId} no encontrada en commit`);
      }

      const bookingData = snap.data() || {};
      if (typeof bookingData.bookingCode === 'string' && bookingData.bookingCode.trim()) {
        bookingCode = bookingData.bookingCode.trim();
      }
      if (bookingData.status === 'AWAITING_VERIFICATION') {
        alreadySubmitted = true;
        return;
      }
      if (bookingData.status !== 'PENDING_PAYMENT') {
        throw new Error(`Reserva ${bookingId} ya no está en PENDING_PAYMENT`);
      }

      tx.set(paymentRef, {
        transactionId: bookingId,
        intent: 'escrow_deposit',
        currency: ocrResult?.currency ?? 'USD',
        reference,
        proofUrl,
        method: ocrResult?.paymentMethod ?? 'OTRO',
        methodLabel: 'WhatsApp',
        amount: ocrResult?.amount ?? 0,
        status: 'PENDING',
        source: 'WHATSAPP_BOT',
        provider,
        messageId,
        ocr: ocrResult,
        ocrFlags,
        createdAt: FieldValue.serverTimestamp(),
      });

      tx.update(bookingRef, {
        status: 'AWAITING_VERIFICATION',
        proofUrl,
        paymentReference: reference,
        paymentSubmittedAt: nowIso,
        paymentSource: 'WHATSAPP_BOT',
        updatedAt: FieldValue.serverTimestamp(),
        statusHistory: FieldValue.arrayUnion({
          status: 'AWAITING_VERIFICATION',
          timestamp: nowIso,
          actorId: 'whatsapp-bot',
          actorName: 'VeneStay WhatsApp Bot',
          note: ocrResult
            ? `Comprobante recibido vía WhatsApp (${provider.toUpperCase()}). Ref: ${reference} | ${ocrResult.amount} ${ocrResult.currency}`
            : `Comprobante recibido vía WhatsApp (${provider.toUpperCase()}) — Pendiente de lectura humana.`,
        }),
      });
    });

    return { paymentId: alreadySubmitted ? '' : paymentRef.id, bookingCode, alreadySubmitted };
  }

  private async safeSendText(
    adapter: WhatsAppProviderAdapter,
    toPhone: string,
    text: string
  ): Promise<void> {
    try {
      await adapter.sendTextMessage(toPhone, text);
    } catch (err) {
      functions.logger.error('WhatsApp intake: error enviando respuesta al huésped', {
        toPhone,
        provider: adapter.name,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }
}
