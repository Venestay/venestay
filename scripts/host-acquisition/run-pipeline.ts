import fs from 'node:fs/promises';
import path from 'node:path';
import 'dotenv/config';
import { processLeadWithAI } from './ai-processor.ts';
import {
  exportDailyBatch,
  isDuplicateLead,
  loadProcessedLeadsStore,
  saveProcessedLeadsStore,
  toEnrichedHostLead,
} from './exporter.ts';
import { loadManualIngestLeads } from './manual-ingest.ts';
import { MAX_ITEMS_PER_RUN, scrapePropertyLeads } from './scraper.ts';
import type { EnrichedHostLead, PipelineCliOptions, RawPropertyLead } from './types.ts';

/**
 * Parsea los argumentos de línea de comandos para el orquestador CLI (OPSEC Logged-Out).
 */
export function parseCliArgs(argv: ReadonlyArray<string>): PipelineCliOptions {
  const dryRun = argv.includes('--dry-run');
  const headless = !argv.includes('--headed');
  const inspectOnly = argv.includes('--inspect');

  const limitArg = argv.find((arg) => arg.startsWith('--limit='));
  const parsedLimit = limitArg ? Number.parseInt(limitArg.split('=')[1] ?? '10', 10) : 10;
  const safeLimit = Math.min(Math.max(Number.isFinite(parsedLimit) ? parsedLimit : 10, 1), MAX_ITEMS_PER_RUN);

  const sourceArg = argv.find((arg) => arg.startsWith('--source='))?.split('=')[1];
  const source: PipelineCliOptions['source'] =
    sourceArg === 'manual' || sourceArg === 'all' ? sourceArg : 'mercadolibre';

  const urlArg = argv.find((arg) => arg.startsWith('--url='));
  const targetUrl = urlArg ? urlArg.slice('--url='.length).replace(/^["']|["']$/g, '') : undefined;

  return {
    dryRun,
    limit: dryRun && !limitArg ? 3 : safeLimit,
    source,
    headless,
    targetUrl,
    inspectOnly,
  };
}

/**
 * Ejecuta el pipeline completo de Captación de Anfitriones (Scraping -> Deduplicación -> IA -> Exportación).
 */
export async function runHostAcquisitionPipeline(
  options: PipelineCliOptions
): Promise<{
  totalScraped: number;
  skippedDuplicates: number;
  directOwners: number;
  discardedAgencies: number;
  csvPath: string;
  htmlPath: string;
}> {
  console.log('╔══════════════════════════════════════════════════════════════════╗');
  console.log('║ 🚀 VeneStay · Host Acquisition Engine ("Guerrilla Scraping + IA")║');
  console.log('╚══════════════════════════════════════════════════════════════════╝');
  console.log(
    `⚙️  Configuración: modo=${options.dryRun ? 'DRY-RUN (Prueba 3 anuncios)' : 'LIVE'} | fuente=${options.source} | límite=${options.limit}`
  );

  const existingLeads = await loadProcessedLeadsStore();
  console.log(`📂 Historial local cargado: ${existingLeads.length} leads previamente registrados.`);

  const scrapedLeads: RawPropertyLead[] = [];

  if (options.source === 'mercadolibre' || options.source === 'all') {
    const mlLeads = await scrapePropertyLeads(options);
    scrapedLeads.push(...mlLeads);
  }

  if (options.source === 'manual' || options.source === 'all') {
    console.log('📥 [Manual Ingest] Leyendo leads pegados en data/raw_manual_paste.txt...');
    const manualLeads = await loadManualIngestLeads();
    scrapedLeads.push(...manualLeads);
  }

  console.log(`📥 Total anuncios reunidos en esta corrida: ${scrapedLeads.length}`);

  if (options.inspectOnly) {
    const outputDir = path.resolve(process.cwd(), 'output');
    await fs.mkdir(outputDir, { recursive: true });
    const inspectFilePath = path.join(outputDir, 'inspect_preview.json');
    await fs.writeFile(inspectFilePath, JSON.stringify(scrapedLeads, null, 2), 'utf8');

    console.log('\n🔎 ══════ MODO INSPECCIÓN ACTIVO (Cero ofertas generadas) ══════');
    console.log(`📦 Total publicaciones extraídas: ${scrapedLeads.length}`);
    scrapedLeads.forEach((lead, idx) => {
      console.log(`\n[${idx + 1}] ${lead.rawTitle}`);
      console.log(`    💰 Precio: ${lead.priceText} | 📍 Ubicación: ${lead.locationText}`);
      console.log(`    👤 Vendedor: ${lead.sellerName || 'No visible'} | 📞 Teléfono: ${lead.phone || 'No detectado'}`);
      console.log(`    🖼️  Fotos (${lead.imageUrls.length}): ${lead.imageUrls.join(', ') || 'Sin fotos'}`);
      console.log(`    🔗 URL: ${lead.sourceUrl}`);
      console.log(`    📝 Descripción (snippet): ${lead.rawDescription.slice(0, 140)}...`);
    });
    console.log(`\n💾 Vista previa cruda guardada en: ${inspectFilePath}`);
    console.log('══════════════════════════════════════════════════════════════════\n');

    return {
      totalScraped: scrapedLeads.length,
      skippedDuplicates: 0,
      directOwners: 0,
      discardedAgencies: 0,
      csvPath: '',
      htmlPath: inspectFilePath,
    };
  }

  const newlyEnriched: EnrichedHostLead[] = [];
  let skippedDuplicates = 0;

  for (const rawLead of scrapedLeads) {
    if (isDuplicateLead(rawLead, [...existingLeads, ...newlyEnriched])) {
      skippedDuplicates += 1;
      console.log(`⏭️  [Deduplicador] Omitiendo duplicado ya procesado: ${rawLead.rawTitle}`);
      continue;
    }

    console.log(`🤖 [IA] Analizando y redactando propuesta para: "${rawLead.rawTitle}"...`);
    const processed = await processLeadWithAI(rawLead);
    const enriched = toEnrichedHostLead(rawLead, processed);
    newlyEnriched.push(enriched);

    if (enriched.isDirectOwner) {
      console.log(
        `   ✅ Propietario Directo detectado (${enriched.detectedResidenceName}) · Confianza: ${enriched.confidenceScore}%`
      );
    } else {
      console.log(
        `   🚫 Descartado por filtro Anti-Inmobiliarias: "${rawLead.sellerName || rawLead.rawTitle}"`
      );
    }
  }

  const updatedStore = [...existingLeads, ...newlyEnriched];
  await saveProcessedLeadsStore(updatedStore);

  // Si en una segunda corrida dry-run todos estaban deduplicados, renderizamos los del store actual en el dashboard del día
  const batchForExport = newlyEnriched.length > 0 ? newlyEnriched : existingLeads;
  const exportResult = await exportDailyBatch(batchForExport);

  console.log('\n════════════════════════════════════════════════════════════════════');
  console.log('📊 RESUMEN DEL LOTE DE CAPTACIÓN:');
  console.log(`   • Anuncios evaluados hoy     : ${scrapedLeads.length}`);
  console.log(`   • Duplicados omitidos        : ${skippedDuplicates}`);
  console.log(`   • Propietarios directos (OK) : ${exportResult.directOwnerCount}`);
  console.log(`   • Inmobiliarias descartadas  : ${exportResult.agencyCount}`);
  console.log(`   • Archivo CSV                : ${exportResult.csvPath}`);
  console.log(`   • Mini-Dashboard HTML        : ${exportResult.htmlPath}`);
  console.log('════════════════════════════════════════════════════════════════════\n');

  return {
    totalScraped: scrapedLeads.length,
    skippedDuplicates,
    directOwners: exportResult.directOwnerCount,
    discardedAgencies: exportResult.agencyCount,
    csvPath: exportResult.csvPath,
    htmlPath: exportResult.htmlPath,
  };
}

// Ejecución directa cuando es invocado desde la terminal
const isDirectExecution =
  process.argv[1] !== undefined && process.argv[1].replace(/\\/g, '/').endsWith('run-pipeline.ts');

if (isDirectExecution) {
  const cliOptions = parseCliArgs(process.argv.slice(2));
  runHostAcquisitionPipeline(cliOptions).catch((err) => {
    console.error('❌ Error fatal en Host Acquisition Pipeline:', err);
    process.exitCode = 1;
  });
}
