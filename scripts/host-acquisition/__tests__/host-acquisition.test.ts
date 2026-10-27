import fs from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildDeterministicProcessedLead } from '../ai-processor.ts';
import {
  buildWhatsAppOutreachLink,
  generateDashboardHtmlContent,
  generateLeadsCsvContent,
  isDuplicateLead,
  toEnrichedHostLead,
} from '../exporter.ts';
import { FACEBOOK_DEVTOOLS_BOOKMARKLET, loadManualIngestLeads } from '../manual-ingest.ts';
import { parseCliArgs } from '../run-pipeline.ts';
import {
  getDryRunLeads,
  isLikelyRealEstateAgency,
  normalizeVenezuelanPhone,
} from '../scraper.ts';
import { ProcessedHostLeadSchema, RawPropertyLeadSchema } from '../types.ts';

describe('Host Acquisition Engine — Guerrilla Scraping + IA', () => {
  it('normaliza números telefónicos venezolanos en distintos formatos a +584XXXXXXXXX', () => {
    expect(normalizeVenezuelanPhone('Contacto directo al 0414-8214590')).toBe('+584148214590');
    expect(normalizeVenezuelanPhone('Escribir al +58 424 833.91.02')).toBe('+584248339102');
    expect(normalizeVenezuelanPhone('Llamar 04129001122')).toBe('+584129001122');
    expect(normalizeVenezuelanPhone('Sin número telefónico')).toBe('');
  });

  it('detecta correctamente anuncios de agencias e inmobiliarias frente a propietarios directos', () => {
    const dryLeads = getDryRunLeads();
    expect(dryLeads).toHaveLength(3);

    for (const lead of dryLeads) {
      expect(() => RawPropertyLeadSchema.parse(lead)).not.toThrow();
    }

    // Lead 0 y 1: propietarios directos en Costa Dorada y Casas Bote
    expect(
      isLikelyRealEstateAgency(
        dryLeads[0].rawTitle,
        dryLeads[0].rawDescription,
        dryLeads[0].sellerName
      )
    ).toBe(false);
    expect(
      isLikelyRealEstateAgency(
        dryLeads[1].rawTitle,
        dryLeads[1].rawDescription,
        dryLeads[1].sellerName
      )
    ).toBe(false);

    // Lead 2: agencia RE/MAX
    expect(
      isLikelyRealEstateAgency(
        dryLeads[2].rawTitle,
        dryLeads[2].rawDescription,
        dryLeads[2].sellerName
      )
    ).toBe(true);
  });

  it('genera estructura ProcessedHostLead válida con los 3 pilares VeneStay (20/80 + CNE/Pasaporte)', () => {
    const [costaDoradaLead, , remaxLead] = getDryRunLeads();

    const processedOwner = buildDeterministicProcessedLead(costaDoradaLead);
    expect(() => ProcessedHostLeadSchema.parse(processedOwner)).not.toThrow();
    expect(processedOwner.isDirectOwner).toBe(true);
    expect(processedOwner.detectedResidenceName).toContain('Costa Dorada');
    expect(processedOwner.personalizedOutreachMessage).toContain('20%');
    expect(processedOwner.personalizedOutreachMessage).toContain('80%');
    expect(processedOwner.personalizedOutreachMessage).toContain('CNE');
    expect(processedOwner.personalizedOutreachMessage).toContain(
      '¿Te gustaría que la activemos esta semana sin costo de inscripción?'
    );

    const processedAgency = buildDeterministicProcessedLead(remaxLead);
    expect(processedAgency.isDirectOwner).toBe(false);
  });

  it('deduplica leads por URL o teléfono y construye enlaces wa.me y salidas CSV/HTML', () => {
    const [lead1, lead2] = getDryRunLeads();
    const enriched1 = toEnrichedHostLead(lead1, buildDeterministicProcessedLead(lead1));
    const enriched2 = toEnrichedHostLead(lead2, buildDeterministicProcessedLead(lead2));

    expect(isDuplicateLead(lead1, [enriched1])).toBe(true);
    expect(
      isDuplicateLead({ sourceUrl: 'https://otra-url.com', phone: '+584148214590' }, [enriched1])
    ).toBe(true);
    expect(isDuplicateLead(lead2, [enriched1])).toBe(false);

    const waLink = buildWhatsAppOutreachLink(
      '+584148214590',
      enriched1.personalizedOutreachMessage,
      enriched1.optimizedWhatsappCard
    );
    expect(waLink.startsWith('https://wa.me/584148214590?text=')).toBe(true);

    const csv = generateLeadsCsvContent([enriched1, enriched2]);
    expect(csv).toContain('Costa Dorada');
    expect(csv).toContain('Casas Bote B');

    const html = generateDashboardHtmlContent([enriched1, enriched2], 1, '2026-10-24');
    expect(html).toContain('Enviar Propuesta por WhatsApp');
    expect(html).toContain('https://wa.me/584148214590?text=');
  });

  it('parsea argumentos CLI aplicando límite OPSEC (máx 15) y soporte para fuente manual', () => {
    const dryOpts = parseCliArgs(['--dry-run']);
    expect(dryOpts.dryRun).toBe(true);
    expect(dryOpts.limit).toBe(3);
    expect(dryOpts.inspectOnly).toBe(false);

    const excessiveLimitOpts = parseCliArgs(['--limit=50', '--source=manual']);
    expect(excessiveLimitOpts.limit).toBe(15); // Truncado a MAX_ITEMS_PER_RUN = 15
    expect(excessiveLimitOpts.source).toBe('manual');

    const customOpts = parseCliArgs([
      '--limit=12',
      '--source=all',
      '--headed',
      '--inspect',
      '--url=https://listado.mercadolibre.com.ve/inmuebles/anzoategui/lecheria/alquileres_NoIndex_True_OPERATION_267212',
    ]);
    expect(customOpts.dryRun).toBe(false);
    expect(customOpts.limit).toBe(12);
    expect(customOpts.source).toBe('all');
    expect(customOpts.headless).toBe(false);
    expect(customOpts.inspectOnly).toBe(true);
    expect(customOpts.targetUrl).toBe(
      'https://listado.mercadolibre.com.ve/inmuebles/anzoategui/lecheria/alquileres_NoIndex_True_OPERATION_267212'
    );
  });

  it('valida ingestor manual Zero-Bot de Facebook Marketplace', async () => {
    expect(FACEBOOK_DEVTOOLS_BOOKMARKLET).toContain('navigator.clipboard.writeText');
    expect(FACEBOOK_DEVTOOLS_BOOKMARKLET).toContain('Alquiler en Lechería');

    const tempManualPath = path.resolve(process.cwd(), 'data', 'test_manual_sample.txt');
    const sampleLead = {
      sourceUrl: 'https://www.facebook.com/marketplace/item/999111222',
      rawTitle: 'Apto vacacional en Costa Dorada Lechería',
      rawDescription: 'Alquiler diario en Costa Dorada. Contacto 0414-8889900.',
      priceText: '$80',
      locationText: 'Lechería, Anzoátegui',
      sellerName: 'Pedro Pérez',
      phone: '',
      imageUrls: ['https://example.com/foto1.jpg'],
      scrapedAt: new Date().toISOString(),
    };

    await fs.writeFile(tempManualPath, JSON.stringify([sampleLead], null, 2), 'utf8');
    try {
      const loaded = await loadManualIngestLeads(tempManualPath);
      expect(loaded).toHaveLength(1);
      expect(loaded[0].phone).toBe('+584148889900');
      expect(loaded[0].rawTitle).toBe('Apto vacacional en Costa Dorada Lechería');
    } finally {
      await fs.unlink(tempManualPath).catch(() => {});
    }
  });
});
