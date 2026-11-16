import { z } from 'zod';
import { PaymentOCRResult } from '../whatsapp/types';
import { sanitizeReference } from '../whatsapp/normalize';

const paymentOCRSchema = z.object({
  isPaymentVoucher: z.boolean(),
  paymentMethod: z.enum(['PAGO_MOVIL', 'TRANSFERENCIA', 'ZELLE', 'BINANCE', 'OTRO']),
  reference: z.string(),
  amount: z.number(),
  currency: z.enum(['VES', 'USD']),
  date: z.string().nullable(),
  issuingBank: z.string().nullable(),
  confidence: z.enum(['HIGH', 'MEDIUM', 'LOW']),
  rawSummary: z.string(),
});

const geminiResponseSchema = z.object({
  candidates: z
    .array(
      z.object({
        content: z
          .object({
            parts: z
              .array(
                z.object({
                  text: z.string().optional(),
                })
              )
              .optional(),
          })
          .optional(),
      })
    )
    .optional(),
});

const DEFAULT_MODEL = 'gemini-2.5-flash';

const SYSTEM_PROMPT = `Eres un auditor financiero automatizado para VeneStay (plataforma de hospedaje en Venezuela).
Analiza la imagen recibida y determina si corresponde a un comprobante de pago bancario o digital (Pago Móvil venezolano, Transferencia Bancaria nacional, Zelle, Binance Pay, PayPal o similar).

Instrucciones estrictas:
1. Si la imagen NO es un comprobante de pago (ej. selfie, paisaje, meme, captura sin transacción), marca isPaymentVoucher=false, reference="", amount=0 y confidence="HIGH".
2. Si ES un comprobante:
   - reference: extrae el número de referencia, operación, confirmación o ID de orden limpio (solo alfanumérico, sin espacios ni prefijos como "Ref:"). Si hay varios, prioriza el número de referencia bancaria.
   - amount: monto numérico exacto (usa punto decimal, sin separadores de miles).
   - currency: "VES" para bolívares (Bs, Bs.D, VES) o "USD" para dólares ($, USD, USDT).
   - paymentMethod: clasifica en PAGO_MOVIL, TRANSFERENCIA, ZELLE, BINANCE u OTRO.
   - date: fecha de la transacción en formato YYYY-MM-DD si es legible, sino null.
   - issuingBank: banco o plataforma emisora si aparece (ej. Banesco, Mercantil, BDV, Bancamiga, Bank of America, Binance), sino null.
   - confidence: HIGH si todos los datos clave (referencia y monto) son claramente legibles; MEDIUM si hay dudas parciales; LOW si está borroso o cortado.
   - rawSummary: resumen breve de 1 línea con los datos visibles.`;

export class PaymentVisionOCR {
  private readonly apiKey: string;
  private readonly model: string;

  constructor(apiKey: string, model = process.env.GEMINI_OCR_MODEL || DEFAULT_MODEL) {
    this.apiKey = apiKey.trim();
    this.model = model;
  }

  public async auditPaymentReceipt(
    base64Image: string,
    mimeType: string
  ): Promise<PaymentOCRResult> {
    if (!this.apiKey) {
      throw new Error('PaymentVisionOCR: GEMINI_API_KEY no configurada');
    }

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      this.model
    )}:generateContent?key=${encodeURIComponent(this.apiKey)}`;

    const payload = {
      contents: [
        {
          role: 'user',
          parts: [
            { text: SYSTEM_PROMPT },
            {
              inline_data: {
                mime_type: mimeType,
                data: base64Image,
              },
            },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.1,
        maxOutputTokens: 512,
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'OBJECT',
          properties: {
            isPaymentVoucher: { type: 'BOOLEAN' },
            paymentMethod: {
              type: 'STRING',
              enum: ['PAGO_MOVIL', 'TRANSFERENCIA', 'ZELLE', 'BINANCE', 'OTRO'],
            },
            reference: { type: 'STRING' },
            amount: { type: 'NUMBER' },
            currency: { type: 'STRING', enum: ['VES', 'USD'] },
            date: { type: 'STRING', nullable: true },
            issuingBank: { type: 'STRING', nullable: true },
            confidence: { type: 'STRING', enum: ['HIGH', 'MEDIUM', 'LOW'] },
            rawSummary: { type: 'STRING' },
          },
          required: [
            'isPaymentVoucher',
            'paymentMethod',
            'reference',
            'amount',
            'currency',
            'date',
            'issuingBank',
            'confidence',
            'rawSummary',
          ],
        },
      },
    };

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(25000),
    });

    if (!response.ok) {
      const errorBody = await response.text().catch(() => '');
      throw new Error(`Gemini OCR HTTP ${response.status}: ${errorBody.slice(0, 200)}`);
    }

    const rawJson: unknown = await response.json();
    const parsedEnvelope = geminiResponseSchema.parse(rawJson);
    const textPart = parsedEnvelope.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!textPart) {
      throw new Error('Gemini OCR: respuesta sin contenido de texto');
    }

    const cleanedJson = textPart
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();

    const parsedData = paymentOCRSchema.parse(JSON.parse(cleanedJson));

    return {
      ...parsedData,
      reference: sanitizeReference(parsedData.reference),
    };
  }
}
