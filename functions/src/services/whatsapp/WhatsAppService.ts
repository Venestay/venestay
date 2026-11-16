import * as admin from 'firebase-admin';
import * as functions from 'firebase-functions';
import { db } from '../../config/db';
import {
  IntakeResult,
  NormalizedMessage,
  SupportedProvider,
  WebhookRequest,
  WhatsAppProviderAdapter,
} from './types';
import { WahaProvider } from './providers/WahaProvider';
import { MetaCloudProvider } from './providers/MetaCloudProvider';
import { PaymentVisionOCR } from '../ai/PaymentVisionOCR';
import { WhatsAppPaymentIntake } from '../payments/WhatsAppPaymentIntake';

export interface WhatsAppServiceDependencies {
  wahaAdapter?: WahaProvider;
  metaAdapter?: MetaCloudProvider;
  intake?: WhatsAppPaymentIntake;
}

export class WhatsAppService {
  private readonly adapters: Record<SupportedProvider, WhatsAppProviderAdapter>;
  private readonly intake: WhatsAppPaymentIntake;

  constructor(deps: WhatsAppServiceDependencies = {}) {
    const allowInsecureDev =
      process.env.FUNCTIONS_EMULATOR === 'true' || process.env.NODE_ENV === 'test';

    this.adapters = {
      waha:
        deps.wahaAdapter ??
        new WahaProvider({
          baseUrl: process.env.WAHA_BASE_URL || '',
          apiKey: process.env.WAHA_API_KEY || '',
          webhookHmacKey: process.env.WAHA_WEBHOOK_HMAC_KEY,
          session: process.env.WAHA_SESSION || 'default',
          allowInsecureDev,
        }),
      meta:
        deps.metaAdapter ??
        new MetaCloudProvider({
          accessToken: process.env.META_ACCESS_TOKEN || '',
          phoneNumberId: process.env.META_PHONE_NUMBER_ID || '',
          verifyToken: process.env.META_VERIFY_TOKEN || '',
          appSecret: process.env.META_APP_SECRET,
          allowInsecureDev,
        }),
    };

    const ocr = new PaymentVisionOCR(process.env.GEMINI_API_KEY || '');
    this.intake = deps.intake ?? new WhatsAppPaymentIntake(ocr);
  }

  public getActiveProviderName(): SupportedProvider {
    const configured = (process.env.WHATSAPP_PROVIDER || 'waha').trim().toLowerCase();
    return configured === 'meta' ? 'meta' : 'waha';
  }

  public getAdapter(provider?: SupportedProvider): WhatsAppProviderAdapter {
    const target = provider ?? this.getActiveProviderName();
    return this.adapters[target];
  }

  public async handleWebhook(
    provider: SupportedProvider,
    req: WebhookRequest
  ): Promise<{
    statusCode: number;
    body: Record<string, unknown>;
    result?: IntakeResult;
  }> {
    const adapter = this.getAdapter(provider);

    if (!adapter.verifySignature(req)) {
      functions.logger.warn('WhatsAppService: firma de webhook inválida', { provider });
      return {
        statusCode: 403,
        body: { ok: false, error: 'Invalid webhook signature' },
      };
    }

    const message = adapter.parseIncomingWebhook(req.body);
    if (!message) {
      return {
        statusCode: 200,
        body: { ok: true, ignored: true, reason: 'No actionable incoming message' },
      };
    }

    const isFirstTime = await this.claimProcessedMessage(message);
    if (!isFirstTime) {
      functions.logger.info('WhatsAppService: mensaje duplicado descartado', {
        provider,
        messageId: message.id,
      });
      return {
        statusCode: 200,
        body: { ok: true, duplicate: true, messageId: message.id },
      };
    }

    const result = await this.intake.handleIncomingMessage(message, adapter);
    return {
      statusCode: 200,
      body: { ok: true, ...result },
      result,
    };
  }

  private async claimProcessedMessage(message: NormalizedMessage): Promise<boolean> {
    const docId = `${message.provider}_${message.id.replace(/[/\\]/g, '_')}`;
    try {
      await db.collection('whatsappProcessedMessages').doc(docId).create({
        provider: message.provider,
        messageId: message.id,
        fromPhone: message.fromPhone,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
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
}
