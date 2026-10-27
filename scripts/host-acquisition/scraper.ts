import { chromium, type BrowserContext, type Page } from '@playwright/test';
import type { PipelineCliOptions, RawPropertyLead } from './types.ts';

export const MAX_ITEMS_PER_RUN = 15;

const MERCADOLIBRE_LECHERIA_URL =
  'https://inmuebles.mercadolibre.com.ve/apartamentos/alquiler-temporal/anzoategui/diego-bautista-urbaneja-lecheria/';

const AGENCY_BLACKLIST_KEYWORDS = [
  'somos agencia',
  'corredor inmobiliario',
  'asesor inmobiliario',
  're/max',
  'remax',
  'century21',
  'century 21',
  'rent-a-house',
  'rent a house',
  'inmobiliaria',
  'bienes raices',
  'bienes raíces',
];

/**
 * Pausa aleatoria con distribución humana para simular navegación natural sin ráfagas.
 */
export async function randomDelay(minMs = 2000, maxMs = 4500): Promise<void> {
  const duration = Math.floor(Math.random() * (maxMs - minMs + 1)) + minMs;
  await new Promise((resolve) => setTimeout(resolve, duration));
}

/**
 * Extrae y normaliza números telefónicos venezolanos a formato internacional (+584XXXXXXXXX).
 * Soporta formatos: 0414-8123456, +58 424 8991122, 0412.123.45.67, 584141234567, 0416, 0426.
 */
export function normalizeVenezuelanPhone(input: string): string {
  if (!input) return '';

  const regex =
    /(?:\+?58[\s.-]*|0)?(4(?:12|14|24|16|26))[\s.-]*(\d{3})[\s.-]*(\d{2})[\s.-]*(\d{2})\b/;
  const match = input.match(regex);
  if (!match) {
    return '';
  }

  const [, operatorCode, part1, part2, part3] = match;
  return `+58${operatorCode}${part1}${part2}${part3}`;
}

/**
 * Heurística rápida para detectar avisos evidentes de agencias o corredores inmobiliarios.
 */
export function isLikelyRealEstateAgency(
  title: string,
  description: string,
  sellerName = ''
): boolean {
  const combined = `${title} ${description} ${sellerName}`.toLowerCase();
  return AGENCY_BLACKLIST_KEYWORDS.some((keyword) => combined.includes(keyword));
}

/**
 * Realiza scroll progresivo humano para disparar carga de elementos lazy-load públicos.
 */
async function progressiveHumanScroll(page: Page, steps = 3): Promise<void> {
  for (let i = 0; i < steps; i++) {
    const scrollPixels = 400 + Math.floor(Math.random() * 300);
    await page.mouse.wheel(0, scrollPixels);
    await randomDelay(400, 900);
  }
}

/**
 * Adaptador de extracción para MercadoLibre Venezuela (100% Sin Sesión / Logged-Out).
 * Extrae directamente del DOM público o de los scripts de hidratación (__PRELOADED_STATE__),
 * sin interactuar con ningún botón protegido ("Ver teléfono" o "Preguntar").
 */
export async function scrapeMercadoLibreLecheria(
  context: BrowserContext,
  limit: number,
  customUrl?: string
): Promise<RawPropertyLead[]> {
  const safeLimit = Math.min(Math.max(limit, 1), MAX_ITEMS_PER_RUN);
  const page = await context.newPage();
  const leads: RawPropertyLead[] = [];
  const targetUrl = customUrl || MERCADOLIBRE_LECHERIA_URL;

  try {
    console.log(`🌐 [Scraper Logged-Out] Navegando en modo incógnito a: ${targetUrl}`);
    await page.goto(targetUrl, {
      waitUntil: 'domcontentloaded',
      timeout: 35000,
    });
    await randomDelay(1500, 3000);
    await progressiveHumanScroll(page, 3);

    const currentUrl = page.url();
    const pageTitle = await page.title();
    console.log(`🔎 [Scraper Log] URL final: ${currentUrl}`);
    console.log(`📄 [Scraper Log] Título: "${pageTitle}"`);

    if (
      currentUrl.includes('account-verification') ||
      pageTitle.toLowerCase().includes('ingresa a tu cuenta')
    ) {
      console.warn(
        '⚠️ [Scraper Logged-Out] Esta URL requiere cuenta privada. Prueba la URL pública de categoría o usa el ingestor manual para Facebook.'
      );
      return leads;
    }

    const listingLinks = await page.evaluate(() => {
      const anchors = Array.from(
        document.querySelectorAll<HTMLAnchorElement>(
          'a.poly-component__title, a.ui-search-link, li.ui-search-layout__item a[href*="MLV"], .poly-card a, a[href*="/articulo/"]'
        )
      );
      const uniqueUrls = new Set<string>();
      for (const a of anchors) {
        if (a.href && a.href.includes('mercadolibre.com.ve')) {
          uniqueUrls.add(a.href.split('#')[0]);
        }
      }
      return Array.from(uniqueUrls);
    });

    const targetUrls = listingLinks.slice(0, safeLimit);
    console.log(
      `🔍 [Scraper Log] Enlaces públicos detectados: ${listingLinks.length} (procesando ${targetUrls.length} - límite OPSEC máx: ${MAX_ITEMS_PER_RUN}).`
    );

    for (const url of targetUrls) {
      await randomDelay(2000, 4500);
      try {
        await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
        await progressiveHumanScroll(page, 2);

        // Extracción 100% pasiva: lee DOM público y scripts de datos pre-cargados
        const extracted = await page.evaluate(() => {
          let preloadedDesc = '';
          let preloadedTitle = '';

          // Intento 1: scripts de datos pre-cargados (__PRELOADED_STATE__ o ld+json)
          try {
            const scripts = Array.from(document.querySelectorAll('script'));
            for (const s of scripts) {
              const text = s.textContent || '';
              if (text.includes('__PRELOADED_STATE__')) {
                const match = text.match(/__PRELOADED_STATE__\s*=\s*({.+?});/);
                if (match?.[1]) {
                  const state = JSON.parse(match[1]);
                  preloadedDesc = state?.initialState?.components?.description?.content || '';
                  preloadedTitle = state?.initialState?.schema?.[0]?.name || '';
                }
              }
            }
          } catch {
            // Continuar con extracción del DOM estándar
          }

          const titleEl =
            document.querySelector<HTMLElement>('h1.ui-pdp-title') ??
            document.querySelector<HTMLElement>('h1');
          const descEl =
            document.querySelector<HTMLElement>('p.ui-pdp-description__content') ??
            document.querySelector<HTMLElement>('.ui-pdp-description');
          const priceEl =
            document.querySelector<HTMLElement>('.ui-pdp-price__second-line .andes-money-amount') ??
            document.querySelector<HTMLElement>('.andes-money-amount');
          const locationEl =
            document.querySelector<HTMLElement>('.ui-vip-location__subtitle') ??
            document.querySelector<HTMLElement>('.ui-pdp-media__title');
          const sellerEl =
            document.querySelector<HTMLElement>('.ui-vip-profile-info__info-link') ??
            document.querySelector<HTMLElement>('.ui-pdp-seller__header__title');

          const imgs = Array.from(
            document.querySelectorAll<HTMLImageElement>(
              'figure.ui-pdp-gallery__figure img, .ui-pdp-gallery img, .ui-pdp-image'
            )
          )
            .map((img) => img.getAttribute('data-zoom') || img.src || '')
            .filter((src) => src.startsWith('http'))
            .slice(0, 3);

          return {
            rawTitle: preloadedTitle || titleEl?.innerText?.trim() || 'Propiedad Vacacional en Lechería',
            rawDescription: preloadedDesc || descEl?.innerText?.trim() || '',
            priceText: priceEl?.innerText?.replace(/\s+/g, ' ').trim() || 'Consultar',
            locationText: locationEl?.innerText?.trim() || 'Lechería, Anzoátegui',
            sellerName: sellerEl?.innerText?.trim() || '',
            imageUrls: imgs,
          };
        });

        // Regex sobre descripción y título para detectar teléfonos escritos por el anfitrión
        const phone = normalizeVenezuelanPhone(
          `${extracted.rawTitle} ${extracted.rawDescription} ${extracted.sellerName}`
        );

        leads.push({
          sourceUrl: url,
          rawTitle: extracted.rawTitle,
          rawDescription: extracted.rawDescription,
          priceText: extracted.priceText,
          locationText: extracted.locationText,
          sellerName: extracted.sellerName,
          phone,
          imageUrls: extracted.imageUrls,
          scrapedAt: new Date().toISOString(),
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        console.warn(`⚠️ [Scraper] Omitida publicación ${url}: ${message}`);
      }
    }
  } finally {
    await page.close();
  }

  return leads;
}

/**
 * 3 Anuncios de prueba realistas en Lechería para validar el flujo completo con --dry-run
 */
export function getDryRunLeads(): RawPropertyLead[] {
  const now = new Date().toISOString();
  return [
    {
      sourceUrl:
        'https://apartamento.mercadolibre.com.ve/MLV-901122334-alquiler-vacacional-costa-dorada-playa-lido-lecheria-_JM',
      rawTitle: 'Alquilo por días hermoso apto en Res. Costa Dorada frente a Playa Lido Lechería',
      rawDescription:
        'Trato directo con su dueña Sra. María Alejandra. Cómodo apartamento vacacional de 2 habitaciones y 2 baños para hasta 5 personas en Residencias Costa Dorada, a pasos de Playa Lido. Cuenta con planta eléctrica para áreas comunes y tanque de agua interno de 500L con hidroneumático, WiFi Fibex 200 Mbps, piscina operativa y 1 puesto de estacionamiento techado. Tarifa: $70 por noche. Contacto directo al 0414-8214590.',
      priceText: 'US$ 70 / noche',
      locationText: 'Playa Lido, Lechería, Diego Bautista Urbaneja, Anzoátegui',
      sellerName: 'María Alejandra Salazar',
      phone: normalizeVenezuelanPhone('0414-8214590'),
      imageUrls: [
        'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=800&q=80',
        'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=800&q=80',
        'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=800&q=80',
      ],
      scrapedAt: now,
    },
    {
      sourceUrl:
        'https://casa.mercadolibre.com.ve/MLV-901122335-alquiler-townhouse-casas-bote-b-con-muelle-y-planta-total-_JM',
      rawTitle: 'Alquiler vacacional Townhouse en Casas Bote B con muelle privado y planta 100%',
      rawDescription:
        'Alquilo mi townhouse familiar en Casas Bote B, El Morro Lechería. Capacidad 8 personas (3 hab, 3 baños). Incluye planta eléctrica total 100%, tanque de agua subterráneo de gran capacidad, parrillera en terraza sobre el canal, muelle propio para lancha de hasta 32 pies y seguridad 24 horas. Sin intermediarios. Precio $160 por noche. Escribir a Carlos Eduardo al +58 424-8339102.',
      priceText: 'US$ 160 / noche',
      locationText: 'Complejo Turístico El Morro, Casas Bote B, Lechería',
      sellerName: 'Carlos Eduardo Méndez',
      phone: normalizeVenezuelanPhone('+58 424-8339102'),
      imageUrls: [
        'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=800&q=80',
        'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=800&q=80',
      ],
      scrapedAt: now,
    },
    {
      sourceUrl:
        'https://apartamento.mercadolibre.com.ve/MLV-901122336-remax-alquila-penthouse-exclusivo-punta-canal-lecheria-_JM',
      rawTitle: 'RE/MAX Gold Alquila Penthouse de Lujo en Res. Punta Canal Lechería',
      rawDescription:
        'Somos agencia inmobiliaria certificada RE/MAX en Anzoátegui. Nuestro corredor inmobiliario gestiona este inmueble de 4 habitaciones. Comisión administrativa adicional. Contacto de oficina 0412-9001122.',
      priceText: 'US$ 250 / noche',
      locationText: 'Av. Américo Vespucio, Lechería, Anzoátegui',
      sellerName: 'RE/MAX Gold Anzoátegui',
      phone: normalizeVenezuelanPhone('0412-9001122'),
      imageUrls: [
        'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=800&q=80',
      ],
      scrapedAt: now,
    },
  ];
}

/**
 * Orquestador de extracción pasiva (OPSEC 100% sin sesión / incógnito).
 */
export async function scrapePropertyLeads(
  options: PipelineCliOptions
): Promise<RawPropertyLead[]> {
  if (options.dryRun) {
    console.log('🧪 [Scraper] Modo --dry-run activo: cargando 3 anuncios de prueba en Lechería...');
    return getDryRunLeads().slice(0, Math.min(options.limit, MAX_ITEMS_PER_RUN));
  }

  const safeLimit = Math.min(Math.max(options.limit, 1), MAX_ITEMS_PER_RUN);
  console.log(`🛡️ [Scraper OPSEC] Iniciando navegador incógnito efímero (Límite máx: ${safeLimit} items)...`);

  const browser = await chromium.launch({
    headless: options.headless,
  });

  const context = await browser.newContext({
    viewport: { width: 1366, height: 820 },
    locale: 'es-VE',
    userAgent:
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    extraHTTPHeaders: {
      'Accept-Language': 'es-VE,es;q=0.9',
    },
  });

  try {
    const mlLeads = await scrapeMercadoLibreLecheria(context, safeLimit, options.targetUrl);
    return mlLeads;
  } finally {
    await context.close();
    await browser.close();
  }
}
