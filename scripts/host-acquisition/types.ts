import { z } from 'zod';

/**
 * Schema Zod para el lead crudo extraído por Playwright (MercadoLibre / Facebook Marketplace)
 */
export const RawPropertyLeadSchema = z.object({
  sourceUrl: z.string().url(),
  rawTitle: z.string().min(1),
  rawDescription: z.string(),
  priceText: z.string(),
  locationText: z.string(),
  sellerName: z.string().optional().default(''),
  phone: z.string().optional().default(''),
  imageUrls: z.array(z.string()).max(3),
  scrapedAt: z.string(),
});

export type RawPropertyLead = z.infer<typeof RawPropertyLeadSchema>;

/**
 * Schema Zod para la salida estructurada de Google Gemini (gemini-2.5-flash)
 */
export const ProcessedHostLeadSchema = z.object({
  isDirectOwner: z.boolean(),
  confidenceScore: z.number().min(0).max(100),
  detectedResidenceName: z.string(),
  estimatedCapacity: z.number().int().nonnegative(),
  keyHighlights: z.array(z.string()).min(1).max(4),
  optimizedWhatsappCard: z.string().min(10),
  personalizedOutreachMessage: z.string().min(20),
});

export type ProcessedHostLead = z.infer<typeof ProcessedHostLeadSchema>;

/**
 * Lead completo enriquecido y listo para exportar a CSV / Dashboard HTML
 */
export interface EnrichedHostLead extends RawPropertyLead, ProcessedHostLead {
  waLink: string;
  processedAt: string;
}

/**
 * Opciones de ejecución para el pipeline CLI
 */
/**
 * Opciones de ejecución para el pipeline CLI (OPSEC Logged-Out + Zero-Bot)
 */
export interface PipelineCliOptions {
  dryRun: boolean;
  limit: number;
  source: 'mercadolibre' | 'manual' | 'all';
  headless: boolean;
  targetUrl?: string;
  inspectOnly?: boolean;
}
