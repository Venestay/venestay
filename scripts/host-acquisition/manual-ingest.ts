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
import { normalizeVenezuelanPhone } from './scraper.ts';
import { RawPropertyLeadSchema, type EnrichedHostLead, type RawPropertyLead } from './types.ts';

export const DEFAULT_MANUAL_PASTE_PATH = path.resolve(
  process.cwd(),
  'data',
  'raw_manual_paste.txt'
);

/**
 * Snippet de Consola (Bookmarklet) 100% de Solo Lectura para DevTools.
 * Ejecútalo en la consola de tu navegador mientras estás viendo un anuncio de alquiler en Facebook Marketplace.
 * Copiará de inmediato la estructura RawPropertyLead a tu portapapeles para pegarla en data/raw_manual_paste.txt.
 */
export const FACEBOOK_DEVTOOLS_BOOKMARKLET = `
(() => {
  const images = Array.from(document.querySelectorAll('img'))
    .map(img => img.src)
    .filter(src => src && src.includes('scontent') && !src.includes('profile'))
    .slice(0, 3);

  const priceEl = document.querySelector('span[dir="auto"]');
  const title = document.title.replace(/\\s*\\|\\s*Facebook.*$/i, '').trim();
  const bodyText = document.body.innerText.slice(0, 3000);

  const lead = {
    sourceUrl: window.location.href.split('?')[0],
    rawTitle: title || 'Alquiler en Lechería (Facebook Marketplace)',
    rawDescription: bodyText,
    priceText: priceEl ? priceEl.innerText.trim() : 'Consultar',
    locationText: 'Lechería, Anzoátegui',
    sellerName: '',
    phone: '',
    imageUrls: images,
    scrapedAt: new Date().toISOString()
  };

  navigator.clipboard.writeText(JSON.stringify(lead, null, 2))
    .then(() => alert('✅ Anuncio copiado al portapapeles. Pégalo en data/raw_manual_paste.txt'))
    .catch(() => prompt('Copia manualmente este JSON:', JSON.stringify(lead)));
})();
`.trim();

/**
 * Asegura la existencia del archivo data/raw_manual_paste.txt con un ejemplo explicativo si no existe.
 */
export async function ensureManualPasteFileExists(
  filePath = DEFAULT_MANUAL_PASTE_PATH
): Promise<void> {
  try {
    await fs.access(filePath);
  } catch {
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    const initialPlaceholder = [
      '// Pega aquí los objetos JSON copiados desde el navegador.',
      '// Puedes pegar un solo objeto { ... } o un array [ { ... }, { ... } ]',
      '//',
      '// Snippet para la consola de DevTools en Facebook Marketplace:',
      `// ${FACEBOOK_DEVTOOLS_BOOKMARKLET.replace(/\n/g, '\n// ')}`,
      '',
      '[]',
    ].join('\n');
    await fs.writeFile(filePath, initialPlaceholder, 'utf8');
  }
}

/**
 * Lee y valida los leads pegados manualmente en data/raw_manual_paste.txt.
 */
export async function loadManualIngestLeads(
  filePath = DEFAULT_MANUAL_PASTE_PATH
): Promise<RawPropertyLead[]> {
  await ensureManualPasteFileExists(filePath);

  const rawContent = await fs.readFile(filePath, 'utf8');
  const cleanJsonText = rawContent
    .split('\n')
    .filter((line) => !line.trim().startsWith('//'))
    .join('\n')
    .trim();

  if (!cleanJsonText || cleanJsonText === '[]' || cleanJsonText === '{}') {
    return [];
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleanJsonText);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(
      `Error de sintaxis JSON en ${filePath}: ${msg}. Asegúrate de pegar un objeto { ... } o un array [ ... ] válido.`
    );
  }

  const rawList: unknown[] = Array.isArray(parsed) ? parsed : [parsed];
  const validatedLeads: RawPropertyLead[] = [];

  for (const item of rawList) {
    const candidate = RawPropertyLeadSchema.parse(item);
    // Si el teléfono no vino explícito, extraerlo mediante Regex sobre el título y descripción
    if (!candidate.phone) {
      candidate.phone = normalizeVenezuelanPhone(
        `${candidate.rawTitle} ${candidate.rawDescription} ${candidate.sellerName}`
      );
    }
    validatedLeads.push(candidate);
  }

  return validatedLeads;
}

/**
 * Ejecutor CLI independiente del Ingestor Manual Zero-Bot.
 */
export async function runManualIngestCLI(filePath = DEFAULT_MANUAL_PASTE_PATH): Promise<void> {
  console.log('╔══════════════════════════════════════════════════════════════════╗');
  console.log('║ 🛡️ VeneStay · Ingestor Zero-Bot (Facebook Marketplace / Manual)  ║');
  console.log('╚══════════════════════════════════════════════════════════════════╝');

  const manualLeads = await loadManualIngestLeads(filePath);
  console.log(`📄 Leads leídos desde ${filePath}: ${manualLeads.length}`);

  if (manualLeads.length === 0) {
    console.log('\nℹ️ El archivo data/raw_manual_paste.txt está vacío.');
    console.log('👉 Ejecuta el snippet de consola en Facebook Marketplace y pega el resultado ahí.\n');
    console.log('--- SNIPPET DE CONSOLA (Copia y pega en DevTools F12): ---');
    console.log(FACEBOOK_DEVTOOLS_BOOKMARKLET);
    console.log('----------------------------------------------------------\n');
    return;
  }

  const existingLeads = await loadProcessedLeadsStore();
  const newlyEnriched: EnrichedHostLead[] = [];

  for (const rawLead of manualLeads) {
    if (isDuplicateLead(rawLead, [...existingLeads, ...newlyEnriched])) {
      console.log(`⏭️ [Deduplicador] Omitiendo ya procesado: ${rawLead.rawTitle}`);
      continue;
    }

    console.log(`🤖 [IA] Procesando con Gemini: "${rawLead.rawTitle}"...`);
    const processed = await processLeadWithAI(rawLead);
    const enriched = toEnrichedHostLead(rawLead, processed);
    newlyEnriched.push(enriched);

    if (enriched.isDirectOwner) {
      console.log(
        `   ✅ Propietario Directo: ${enriched.detectedResidenceName} (${enriched.confidenceScore}%)`
      );
    } else {
      console.log(`   🚫 Inmobiliaria descartada: "${rawLead.sellerName || rawLead.rawTitle}"`);
    }
  }

  if (newlyEnriched.length > 0) {
    await saveProcessedLeadsStore([...existingLeads, ...newlyEnriched]);
  }

  const exportResult = await exportDailyBatch(
    newlyEnriched.length > 0 ? newlyEnriched : existingLeads
  );

  console.log('\n════════════════════════════════════════════════════════════════════');
  console.log('📊 INGESTIÓN MANUAL COMPLETADA:');
  console.log(`   • Nuevos procesados          : ${newlyEnriched.length}`);
  console.log(`   • Propietarios directos (OK) : ${exportResult.directOwnerCount}`);
  console.log(`   • Dashboard HTML             : ${exportResult.htmlPath}`);
  console.log('════════════════════════════════════════════════════════════════════\n');
}

// Ejecución directa si se invoca desde la terminal
const isDirectExecution =
  process.argv[1] !== undefined && process.argv[1].replace(/\\/g, '/').endsWith('manual-ingest.ts');

if (isDirectExecution) {
  runManualIngestCLI().catch((err) => {
    console.error('❌ Error en Ingestor Manual:', err);
    process.exitCode = 1;
  });
}
