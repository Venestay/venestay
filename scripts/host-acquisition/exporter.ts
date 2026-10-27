import fs from 'node:fs/promises';
import path from 'node:path';
import type { EnrichedHostLead, ProcessedHostLead, RawPropertyLead } from './types.ts';

const DEFAULT_STORE_PATH = path.resolve(process.cwd(), 'data', 'processed_leads.json');
const DEFAULT_OUTPUT_DIR = path.resolve(process.cwd(), 'output');

/**
 * Construye el enlace wa.me codificado con el pitch personalizado + la Ficha Oficial de VeneStay.
 */
export function buildWhatsAppOutreachLink(
  phone: string,
  personalizedOutreachMessage: string,
  optimizedWhatsappCard: string
): string {
  const cleanPhone = phone.replace(/[^\d]/g, '');
  const fullText = `${personalizedOutreachMessage.trim()}\n\n${optimizedWhatsappCard.trim()}`;
  const encodedText = encodeURIComponent(fullText);

  if (!cleanPhone) {
    return `https://wa.me/?text=${encodedText}`;
  }

  return `https://wa.me/${cleanPhone}?text=${encodedText}`;
}

/**
 * Combina el lead crudo y el resultado de IA en un EnrichedHostLead listo para exportar.
 */
export function toEnrichedHostLead(
  raw: RawPropertyLead,
  processed: ProcessedHostLead
): EnrichedHostLead {
  return {
    ...raw,
    ...processed,
    waLink: processed.isDirectOwner
      ? buildWhatsAppOutreachLink(
          raw.phone,
          processed.personalizedOutreachMessage,
          processed.optimizedWhatsappCard
        )
      : '',
    processedAt: new Date().toISOString(),
  };
}

/**
 * Carga el historial de leads procesados desde data/processed_leads.json.
 */
export async function loadProcessedLeadsStore(
  storePath = DEFAULT_STORE_PATH
): Promise<EnrichedHostLead[]> {
  try {
    const rawContent = await fs.readFile(storePath, 'utf8');
    const parsed: unknown = JSON.parse(rawContent);
    return Array.isArray(parsed) ? (parsed as EnrichedHostLead[]) : [];
  } catch {
    return [];
  }
}

/**
 * Verifica si un lead ya fue procesado anteriormente por URL de origen o teléfono normalizado.
 */
export function isDuplicateLead(
  candidate: Pick<RawPropertyLead, 'sourceUrl' | 'phone'>,
  existingLeads: ReadonlyArray<Pick<RawPropertyLead, 'sourceUrl' | 'phone'>>
): boolean {
  const normalizedUrl = candidate.sourceUrl.trim().toLowerCase();
  const normalizedPhone = candidate.phone.replace(/[^\d]/g, '');

  return existingLeads.some((item) => {
    const sameUrl = item.sourceUrl.trim().toLowerCase() === normalizedUrl;
    const itemPhone = item.phone.replace(/[^\d]/g, '');
    const samePhone = normalizedPhone.length >= 10 && itemPhone === normalizedPhone;
    return sameUrl || samePhone;
  });
}

/**
 * Guarda el almacén deduplicado en data/processed_leads.json.
 */
export async function saveProcessedLeadsStore(
  leads: EnrichedHostLead[],
  storePath = DEFAULT_STORE_PATH
): Promise<void> {
  await fs.mkdir(path.dirname(storePath), { recursive: true });
  await fs.writeFile(storePath, JSON.stringify(leads, null, 2), 'utf8');
}

/**
 * Escapa un valor de celda según RFC 4180 para CSV compatible con Excel y Google Sheets.
 */
function escapeCsvCell(value: string | number | boolean): string {
  const str = String(value ?? '');
  if (str.includes('"') || str.includes(',') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Genera el contenido CSV de los propietarios directos captados.
 */
export function generateLeadsCsvContent(leads: ReadonlyArray<EnrichedHostLead>): string {
  const headers = [
    'Fecha Procesamiento',
    'Residencia Detectada',
    'Propietario',
    'Telefono',
    'Precio',
    'Capacidad Estimada',
    'Confianza IA (%)',
    'Atributos Clave',
    'Ficha WhatsApp Optimizada',
    'Mensaje Outreach Personalizado',
    'Enlace WhatsApp (wa.me)',
    'URL Anuncio Original',
  ];

  const rows = leads.map((lead) =>
    [
      lead.processedAt,
      lead.detectedResidenceName,
      lead.sellerName || 'Propietario Directo',
      lead.phone || 'Sin teléfono visible',
      lead.priceText,
      lead.estimatedCapacity,
      lead.confidenceScore,
      lead.keyHighlights.join(' | '),
      lead.optimizedWhatsappCard,
      lead.personalizedOutreachMessage,
      lead.waLink,
      lead.sourceUrl,
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  // Incluye BOM UTF-8 (\uFEFF) para que Microsoft Excel en Windows abra tildes y emojis sin corrupción
  return `\uFEFF${headers.map(escapeCsvCell).join(',')}\n${rows.join('\n')}\n`;
}

/**
 * Escapa caracteres HTML para prevenir inyección al renderizar contenido extraído en el dashboard.
 */
function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Genera el Mini-Dashboard HTML interactivo con estética VeneStay (#0b1120 Navy, #c5a059 Gold, #ffffff White)
 * y botones de despacho One-Click por WhatsApp.
 */
export function generateDashboardHtmlContent(
  directOwnerLeads: ReadonlyArray<EnrichedHostLead>,
  discardedAgencyCount: number,
  dateStr: string
): string {
  const cardsHtml =
    directOwnerLeads.length === 0
      ? `<div class="empty-state">No hay nuevos propietarios directos pendientes por contactar en este lote.</div>`
      : directOwnerLeads
          .map((lead, idx) => {
            const imagesHtml =
              lead.imageUrls.length > 0
                ? lead.imageUrls
                    .map(
                      (url, imgIdx) =>
                        `<img src="${escapeHtml(url)}" alt="Foto ${imgIdx + 1} de ${escapeHtml(lead.detectedResidenceName)}" loading="lazy" />`
                    )
                    .join('')
                : `<div class="no-photo">Sin fotos extraídas</div>`;

            const highlightsHtml = lead.keyHighlights
              .map((h) => `<span class="badge-highlight">✨ ${escapeHtml(h)}</span>`)
              .join('');

            return `
        <article class="lead-card">
          <div class="lead-header">
            <div>
              <span class="lead-index">#${idx + 1} · Propietario Directo (${lead.confidenceScore}% confianza IA)</span>
              <h2>${escapeHtml(lead.detectedResidenceName)}</h2>
              <p class="lead-meta">
                👤 <strong>${escapeHtml(lead.sellerName || 'Dueño Directo')}</strong> ·
                📞 <strong>${escapeHtml(lead.phone || 'Ver en anuncio')}</strong> ·
                👥 Hasta ${lead.estimatedCapacity} huéspedes ·
                💰 <strong>${escapeHtml(lead.priceText)}</strong>
              </p>
            </div>
            <div class="lead-actions">
              <a class="btn-whatsapp" href="${escapeHtml(lead.waLink)}" target="_blank" rel="noopener noreferrer" aria-label="Enviar propuesta por WhatsApp a ${escapeHtml(lead.sellerName || lead.detectedResidenceName)}">
                📲 Enviar Propuesta por WhatsApp
              </a>
              <a class="btn-source" href="${escapeHtml(lead.sourceUrl)}" target="_blank" rel="noopener noreferrer">
                🔗 Ver anuncio original
              </a>
            </div>
          </div>

          <div class="gallery">${imagesHtml}</div>
          <div class="highlights">${highlightsHtml}</div>

          <div class="columns">
            <div class="panel">
              <h3>💬 Mensaje Personalizado (Outreach 20/80)</h3>
              <pre>${escapeHtml(lead.personalizedOutreachMessage)}</pre>
            </div>
            <div class="panel">
              <h3>🏡 Ficha Oficial VeneStay Generada</h3>
              <pre>${escapeHtml(lead.optimizedWhatsappCard)}</pre>
            </div>
          </div>
        </article>`;
          })
          .join('\n');

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>VeneStay · Motor de Captación de Anfitriones (${escapeHtml(dateStr)})</title>
  <style>
    :root {
      --navy: #0b1120;
      --navy-light: #162038;
      --gold: #c5a059;
      --white: #ffffff;
      --bg: #f4f6fb;
      --whatsapp: #16a34a;
      --whatsapp-hover: #15803d;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: var(--bg);
      color: var(--navy);
      line-height: 1.5;
    }
    header {
      background: var(--navy);
      color: var(--white);
      padding: 1.75rem 2rem;
      border-bottom: 4px solid var(--gold);
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 1rem;
    }
    header h1 {
      margin: 0;
      font-size: 1.45rem;
      color: var(--white);
    }
    header p {
      margin: 0.35rem 0 0;
      color: #cbd5e1;
      font-size: 0.92rem;
    }
    .stats {
      display: flex;
      gap: 1rem;
      flex-wrap: wrap;
    }
    .stat-pill {
      background: var(--navy-light);
      border: 1px solid rgba(197, 160, 89, 0.45);
      color: var(--white);
      padding: 0.55rem 1rem;
      border-radius: 999px;
      font-size: 0.88rem;
    }
    .stat-pill strong { color: var(--gold); }
    main {
      max-width: 1240px;
      margin: 2rem auto;
      padding: 0 1.25rem;
    }
    .safety-banner {
      background: #fffbeb;
      border-left: 4px solid var(--gold);
      padding: 0.9rem 1.2rem;
      border-radius: 0.5rem;
      margin-bottom: 1.5rem;
      font-size: 0.92rem;
      color: #78350f;
    }
    .lead-card {
      background: var(--white);
      border-radius: 0.85rem;
      padding: 1.5rem;
      margin-bottom: 1.5rem;
      box-shadow: 0 6px 20px rgba(11, 17, 32, 0.06);
      border: 1px solid #e2e8f0;
    }
    .lead-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      flex-wrap: wrap;
      gap: 1rem;
      border-bottom: 1px solid #e2e8f0;
      padding-bottom: 1rem;
    }
    .lead-index {
      display: inline-block;
      font-size: 0.78rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--gold);
    }
    .lead-header h2 {
      margin: 0.25rem 0;
      font-size: 1.25rem;
      color: var(--navy);
    }
    .lead-meta {
      margin: 0;
      color: #475569;
      font-size: 0.92rem;
    }
    .lead-actions {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
      min-width: 250px;
    }
    .btn-whatsapp {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-height: 44px;
      padding: 0.65rem 1.15rem;
      background: var(--whatsapp);
      color: var(--white);
      text-decoration: none;
      font-weight: 700;
      border-radius: 0.55rem;
      font-size: 0.95rem;
      transition: background 0.15s ease;
    }
    .btn-whatsapp:hover, .btn-whatsapp:focus-visible {
      background: var(--whatsapp-hover);
      outline: 2px solid var(--navy);
      outline-offset: 2px;
    }
    .btn-source {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-height: 38px;
      font-size: 0.85rem;
      color: var(--navy);
      text-decoration: none;
      border: 1px solid #cbd5e1;
      border-radius: 0.5rem;
      padding: 0.35rem 0.85rem;
    }
    .gallery {
      display: flex;
      gap: 0.75rem;
      margin: 1rem 0;
      overflow-x: auto;
    }
    .gallery img {
      width: 210px;
      height: 135px;
      object-fit: cover;
      border-radius: 0.5rem;
      border: 1px solid #e2e8f0;
    }
    .no-photo {
      padding: 1rem;
      background: #f8fafc;
      color: #64748b;
      border-radius: 0.5rem;
      font-size: 0.85rem;
    }
    .highlights {
      display: flex;
      gap: 0.5rem;
      flex-wrap: wrap;
      margin-bottom: 1rem;
    }
    .badge-highlight {
      background: #f1f5f9;
      color: var(--navy);
      font-size: 0.82rem;
      font-weight: 600;
      padding: 0.3rem 0.7rem;
      border-radius: 999px;
      border: 1px solid #cbd5e1;
    }
    .columns {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
      gap: 1rem;
    }
    .panel {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 0.65rem;
      padding: 1rem;
    }
    .panel h3 {
      margin: 0 0 0.6rem;
      font-size: 0.95rem;
      color: var(--navy);
    }
    .panel pre {
      margin: 0;
      white-space: pre-wrap;
      word-break: break-word;
      font-family: inherit;
      font-size: 0.9rem;
      color: #1e293b;
    }
    .empty-state {
      background: var(--white);
      padding: 2.5rem;
      text-align: center;
      border-radius: 0.75rem;
      color: #475569;
    }
  </style>
</head>
<body>
  <header>
    <div>
      <h1>🚀 VeneStay · Motor de Captación de Anfitriones (Lechería)</h1>
      <p>Lote generado el ${escapeHtml(dateStr)} · Despacho Human-in-the-Loop Anti-Ban</p>
    </div>
    <div class="stats">
      <div class="stat-pill">Propietarios Directos: <strong>${directOwnerLeads.length}</strong></div>
      <div class="stat-pill">Inmobiliarias Descartadas: <strong>${discardedAgencyCount}</strong></div>
    </div>
  </header>
  <main>
    <div class="safety-banner">
      <strong>🛡️ Regla de Oro Operativa Anti-Ban:</strong> Envía entre <strong>15 y 25 propuestas diarias</strong> de forma escalonada haciendo clic en el botón verde. Esto mantiene una tasa de respuesta superior al 30% y protege la línea oficial de WhatsApp de VeneStay.
    </div>
    ${cardsHtml}
  </main>
</body>
</html>`;
}

/**
 * Exporta el lote diario en output/leads_YYYY-MM-DD.csv y output/dashboard_YYYY-MM-DD.html.
 */
export async function exportDailyBatch(
  newEnrichedLeads: ReadonlyArray<EnrichedHostLead>,
  outputDir = DEFAULT_OUTPUT_DIR,
  dateStr = new Date().toISOString().slice(0, 10)
): Promise<{ csvPath: string; htmlPath: string; directOwnerCount: number; agencyCount: number }> {
  await fs.mkdir(outputDir, { recursive: true });

  const directOwnerLeads = newEnrichedLeads.filter((l) => l.isDirectOwner);
  const agencyCount = newEnrichedLeads.length - directOwnerLeads.length;

  const csvPath = path.join(outputDir, `leads_${dateStr}.csv`);
  const htmlPath = path.join(outputDir, `dashboard_${dateStr}.html`);

  const csvContent = generateLeadsCsvContent(directOwnerLeads);
  const htmlContent = generateDashboardHtmlContent(directOwnerLeads, agencyCount, dateStr);

  await fs.writeFile(csvPath, csvContent, 'utf8');
  await fs.writeFile(htmlPath, htmlContent, 'utf8');

  return {
    csvPath,
    htmlPath,
    directOwnerCount: directOwnerLeads.length,
    agencyCount,
  };
}
