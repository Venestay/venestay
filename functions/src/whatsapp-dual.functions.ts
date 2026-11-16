import * as functions from 'firebase-functions';
import { onRequest } from 'firebase-functions/v2/https';
import { defineSecret } from 'firebase-functions/params';
import { WhatsAppService } from './services/whatsapp/WhatsAppService';
import { MetaCloudProvider } from './services/whatsapp/providers/MetaCloudProvider';

const GEMINI_API_KEY = defineSecret('GEMINI_API_KEY');
const WAHA_BASE_URL = defineSecret('WAHA_BASE_URL');
const WAHA_API_KEY = defineSecret('WAHA_API_KEY');
const WAHA_WEBHOOK_HMAC_KEY = defineSecret('WAHA_WEBHOOK_HMAC_KEY');

const META_ACCESS_TOKEN = defineSecret('META_ACCESS_TOKEN');
const META_PHONE_NUMBER_ID = defineSecret('META_PHONE_NUMBER_ID');
const META_VERIFY_TOKEN = defineSecret('META_VERIFY_TOKEN');
const META_APP_SECRET = defineSecret('META_APP_SECRET');

function extractRawBody(req: { rawBody?: Buffer; body?: unknown }): Buffer {
  if (Buffer.isBuffer(req.rawBody)) {
    return req.rawBody;
  }
  return Buffer.from(JSON.stringify(req.body ?? {}), 'utf8');
}

/**
 * Webhook HTTP para WAHA (WhatsApp HTTP API - Docker QR).
 */
export const handleWahaWebhook = onRequest(
  {
    secrets: [GEMINI_API_KEY, WAHA_BASE_URL, WAHA_API_KEY, WAHA_WEBHOOK_HMAC_KEY],
    timeoutSeconds: 60,
    memory: '512MiB',
  },
  async (req, res) => {
    if (req.method === 'GET') {
      res.status(200).json({
        status: 'ok',
        service: 'venestay-whatsapp-dual',
        provider: 'waha',
        timestamp: new Date().toISOString(),
      });
      return;
    }

    if (req.method !== 'POST') {
      res.status(405).send('Method Not Allowed');
      return;
    }

    try {
      const service = new WhatsAppService();
      const outcome = await service.handleWebhook('waha', {
        headers: req.headers,
        rawBody: extractRawBody(req),
        body: req.body,
      });
      res.status(outcome.statusCode).json(outcome.body);
    } catch (err) {
      functions.logger.error('handleWahaWebhook error no controlado', {
        error: err instanceof Error ? err.message : String(err),
      });
      res.status(500).json({ ok: false, error: 'Internal Server Error' });
    }
  }
);

/**
 * Webhook HTTP para Meta WhatsApp Cloud API (Graph API v21.0 - Unverified Tier).
 */
export const handleMetaWebhook = onRequest(
  {
    secrets: [
      GEMINI_API_KEY,
      META_ACCESS_TOKEN,
      META_PHONE_NUMBER_ID,
      META_VERIFY_TOKEN,
      META_APP_SECRET,
    ],
    timeoutSeconds: 60,
    memory: '512MiB',
  },
  async (req, res) => {
    if (req.method === 'GET') {
      const mode = typeof req.query['hub.mode'] === 'string' ? req.query['hub.mode'] : undefined;
      const token =
        typeof req.query['hub.verify_token'] === 'string'
          ? req.query['hub.verify_token']
          : undefined;
      const challenge =
        typeof req.query['hub.challenge'] === 'string'
          ? req.query['hub.challenge']
          : undefined;

      const metaProvider = new MetaCloudProvider({
        accessToken: META_ACCESS_TOKEN.value(),
        phoneNumberId: META_PHONE_NUMBER_ID.value(),
        verifyToken: META_VERIFY_TOKEN.value(),
        appSecret: META_APP_SECRET.value(),
      });

      const verifiedChallenge = metaProvider.verifyWebhookChallenge(mode, token, challenge);
      if (verifiedChallenge) {
        res.status(200).send(verifiedChallenge);
        return;
      }

      res.status(403).send('Forbidden: Invalid verify token');
      return;
    }

    if (req.method !== 'POST') {
      res.status(405).send('Method Not Allowed');
      return;
    }

    try {
      const service = new WhatsAppService();
      const outcome = await service.handleWebhook('meta', {
        headers: req.headers,
        rawBody: extractRawBody(req),
        body: req.body,
      });
      res.status(outcome.statusCode).json(outcome.body);
    } catch (err) {
      functions.logger.error('handleMetaWebhook error no controlado', {
        error: err instanceof Error ? err.message : String(err),
      });
      res.status(500).json({ ok: false, error: 'Internal Server Error' });
    }
  }
);
