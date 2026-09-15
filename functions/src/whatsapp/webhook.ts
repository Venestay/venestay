import * as functions from 'firebase-functions';
import twilio from 'twilio';
import { twilioWebhookSchema, TwilioWebhookPayload, SanitizedIncomingMessage } from './types';
import { processWhatsAppMessage } from './handler';

/**
 * Endpoint Webhook HTTP para mensajes entrantes de WhatsApp vía Twilio.
 * SPEC-WHATSAPP-BOT-F1-001 / SPEC-WHATSAPP-BOT-F2-001
 */
export const whatsappWebhook = functions
  .runWith({
    secrets: ['TWILIO_ACCOUNT_SID', 'TWILIO_AUTH_TOKEN', 'TWILIO_WHATSAPP_NUMBER'],
    timeoutSeconds: 30,
    memory: '256MB',
  })
  .https.onRequest(async (req, res) => {
    // 1. Health check & Service Monitoring (GET)
    if (req.method === 'GET') {
      res.status(200).json({
        status: 'ok',
        service: 'venestay-whatsapp-bot',
        provider: 'twilio',
        timestamp: new Date().toISOString(),
      });
      return;
    }

    if (req.method !== 'POST') {
      res.status(405).send('Method Not Allowed');
      return;
    }

    // 2. Validación de firma criptográfica X-Twilio-Signature
    const signature = req.headers['x-twilio-signature'] as string | undefined;
    const authToken = process.env.TWILIO_AUTH_TOKEN?.trim() || '';
    const isEmulator =
      process.env.FUNCTIONS_EMULATOR === 'true' ||
      process.env.NODE_ENV === 'test' ||
      process.env.DISABLE_TWILIO_SIG_CHECK === 'true';

    // Construir la URL completa esperada por el validador de Twilio.
    // En Cloud Functions Gen 1, req.url/originalUrl dentro de la función es "/" relativo al mount point.
    // Twilio firma la petición con la URL pública completa (incluyendo /whatsappWebhook).
    const protocol = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'https';
    const host = (req.headers['x-forwarded-host'] as string) || req.headers.host || '';
    const rawPath = req.originalUrl || req.url || '';
    const normalizedPath = rawPath.includes('/whatsappWebhook')
      ? rawPath
      : `/whatsappWebhook${rawPath === '/' ? '' : rawPath}`;

    const fullUrl = `${protocol}://${host}${normalizedPath}`;

    if (!isEmulator) {
      if (!signature) {
        functions.logger.warn('Twilio webhook rechazada: header X-Twilio-Signature ausente', {
          ip: req.ip,
          headers: req.headers,
        });
        res.status(403).send('Forbidden: Missing signature');
        return;
      }

      let isValid = twilio.validateRequest(
        authToken,
        signature,
        fullUrl,
        (req.body || {}) as Record<string, string>
      );

      // Intento secundario con rawPath por si el entorno proxy preservó el path original
      if (!isValid && normalizedPath !== rawPath) {
        const rawFullUrl = `${protocol}://${host}${rawPath}`;
        isValid = twilio.validateRequest(
          authToken,
          signature,
          rawFullUrl,
          (req.body || {}) as Record<string, string>
        );
      }

      if (!isValid) {
        functions.logger.warn('Twilio webhook rechazada: firma criptográfica inválida', {
          fullUrl,
          hasAuthToken: !!authToken,
        });
        res.status(403).send('Forbidden: Invalid signature');
        return;
      }
    }

    try {
      // 3. Parsear y sanitizar payload
      const rawPayload = (req.body || {}) as TwilioWebhookPayload;
      const parseResult = twilioWebhookSchema.safeParse(rawPayload);

      if (!parseResult.success) {
        functions.logger.warn('Advertencia en estructura de payload Twilio', {
          issues: parseResult.error.issues,
        });
      }

      const rawFrom = typeof rawPayload.From === 'string' ? rawPayload.From : '';
      const phoneNumber = rawFrom.replace(/^whatsapp:/i, '').trim();
      // Priorizar el identificador del botón (ButtonPayload o ListId) si fue pulsado por el usuario
      const buttonOrList =
        (typeof rawPayload.ButtonPayload === 'string' && rawPayload.ButtonPayload.trim()) ||
        (typeof rawPayload.ListId === 'string' && rawPayload.ListId.trim()) ||
        '';
      const bodyText = typeof rawPayload.Body === 'string' ? rawPayload.Body.trim() : '';
      const body = buttonOrList || bodyText;
      const senderName = typeof rawPayload.ProfileName === 'string' ? rawPayload.ProfileName : 'Usuario';

      const incomingMessage: SanitizedIncomingMessage = {
        phoneNumber,
        body,
        senderName,
        messageSid: typeof rawPayload.MessageSid === 'string' ? rawPayload.MessageSid : '',
        accountSid: typeof rawPayload.AccountSid === 'string' ? rawPayload.AccountSid : '',
        rawPayload,
      };

      // 4. Procesar mensaje a través de la State Machine de WhatsApp
      const botResponse = await processWhatsAppMessage(incomingMessage);

      // 5. Despacho Dual: Twilio Content API (Botones Nativos Interactivos)
      //    Envía las plantillas aprobadas con Quick Replies y List Picker
      const interactive = botResponse.interactive;
      const contentSid = interactive?.contentSid;

      if (contentSid) {
        // ── Rama Asíncrona: Twilio Content API ────────────────────────────────
        const incomingTo = typeof rawPayload.To === 'string' && rawPayload.To.trim()
          ? rawPayload.To.trim()
          : '';
        const fromNumber = incomingTo.startsWith('whatsapp:')
          ? incomingTo
          : incomingTo
            ? `whatsapp:${incomingTo}`
            : `whatsapp:${(process.env.TWILIO_WHATSAPP_NUMBER || '').replace(/^whatsapp:/i, '').trim()}`;
        const toNumber = rawFrom.startsWith('whatsapp:') ? rawFrom : `whatsapp:${phoneNumber}`;
        const accountSid = (process.env.TWILIO_ACCOUNT_SID || '').trim();
        const authToken = (process.env.TWILIO_AUTH_TOKEN || '').trim();


        // Responder a Twilio inmediatamente con <Response/> vacío
        // para evitar que el webhook duplique el mensaje via TwiML
        res.set('Content-Type', 'text/xml');
        res.status(200).send('<Response/>');

        // Enviar mensaje interactivo de forma asíncrona
        try {
          const twilioClient = twilio(accountSid, authToken);

          interface TwilioContentParams {
            from: string;
            to: string;
            contentSid: string;
            contentVariables?: string;
          }

          // ── Si hay imagen (ficha de propiedad), despacho secuencial: ──────────
          // 1. Imagen + texto de la ficha (sin plantilla interactiva)
          // 2. Plantilla interactiva con botones nativos (sin imagen)
          if (botResponse.mediaUrl) {
            await twilioClient.messages.create({
              from: fromNumber,
              to: toNumber,
              body: botResponse.textMessage,
              mediaUrl: [botResponse.mediaUrl],
            });
            functions.logger.info('[Interactive] Ficha multimedia enviada OK', {
              to: phoneNumber,
              mediaUrl: botResponse.mediaUrl,
            });
          }

          // Enviar la plantilla interactiva (botones) como mensaje separado
          const messageParams: TwilioContentParams = {
            from: fromNumber,
            to: toNumber,
            contentSid,
          };

          if (interactive.contentVariables && Object.keys(interactive.contentVariables).length > 0) {
            messageParams.contentVariables = JSON.stringify(interactive.contentVariables);
          }

          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const sentMsg = await twilioClient.messages.create(messageParams as any);

          // Verificar entrega asíncrona tras 1.5s para capturar rechazos de Meta (error 63027 por locale u otros)
          await new Promise(r => setTimeout(r, 1500));
          const checked = await twilioClient.messages(sentMsg.sid).fetch();

          // Si mediaUrl ya fue enviado con la ficha, el fallback solo debe enviar las opciones de cierre (sin repetir la ficha ni la foto)
          const fallbackText = botResponse.mediaUrl
            ? `¿Te gustaría hacer algo más?\n\n1️⃣ 🏖️ *Nueva Consulta en Lechería*\n2️⃣ 👤 *Hablar con un Asesor*\n3️⃣ 🏠 *Menú Principal*\n\n_Responde 1, 2 o 3_`
            : botResponse.textMessage;

          if (checked.status === 'failed' || checked.status === 'undelivered') {
            functions.logger.warn('[Interactive] Template interactivo rechazado asíncronamente por Meta/Twilio. Activando fallback automático garantizado...', {
              errorCode: checked.errorCode,
              to: phoneNumber,
              contentSid,
            });

            await twilioClient.messages.create({
              from: fromNumber,
              to: toNumber,
              body: fallbackText,
            });
          } else {
            functions.logger.info('[Interactive] Mensaje interactivo entregado OK', {
              to: phoneNumber,
              contentSid,
              interactiveType: interactive.interactiveType,
            });
          }
        } catch (interactiveError: unknown) {

          // ── Fallback asíncrono: enviar texto enriquecido si Content API falla
          const errMsg = interactiveError instanceof Error ? interactiveError.message : String(interactiveError);
          functions.logger.warn('[Interactive] Content API falló — enviando fallback de texto', {
            contentSid,
            error: errMsg,
          });

          try {
            const fallbackText = botResponse.mediaUrl
              ? `¿Te gustaría hacer algo más?\n\n1️⃣ 🏖️ *Nueva Consulta en Lechería*\n2️⃣ 👤 *Hablar con un Asesor*\n3️⃣ 🏠 *Menú Principal*\n\n_Responde 1, 2 o 3_`
              : botResponse.textMessage;

            const twilioClient = twilio(accountSid, authToken);
            await twilioClient.messages.create({
              from: fromNumber,
              to: toNumber,
              body: fallbackText,
            });
          } catch (fallbackError: unknown) {
            const fbMsg = fallbackError instanceof Error ? fallbackError.message : String(fallbackError);
            functions.logger.error('[Interactive] Fallback de texto también falló', { error: fbMsg });
          }
        }
      } else {
        // ── Rama Síncrona: TwiML Texto Enriquecido (sin contentSid) ──────────
        const twimlResponse = new twilio.twiml.MessagingResponse();
        const messageElem = twimlResponse.message(botResponse.textMessage);
        if (botResponse.mediaUrl) {
          messageElem.media(botResponse.mediaUrl);
        }

        res.set('Content-Type', 'text/xml');
        res.status(200).send(twimlResponse.toString());
      }
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      functions.logger.error('Error al procesar el webhook de WhatsApp Twilio', {
        error: errorMessage,
      });
      // Fallback seguro: mensaje amigable vía TwiML
      const twimlFallback = new twilio.twiml.MessagingResponse();
      twimlFallback.message(
        '⏳ Ocurrió un inconveniente temporal al procesar tu solicitud. Por favor intenta nuevamente escribiendo *MENU*.'
      );
      res.set('Content-Type', 'text/xml');
      res.status(200).send(twimlFallback.toString());
    }
  });
