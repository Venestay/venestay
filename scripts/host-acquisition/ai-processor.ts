import { GoogleGenerativeAI } from '@google/generative-ai';
import { isLikelyRealEstateAgency } from './scraper.ts';
import {
  ProcessedHostLeadSchema,
  type ProcessedHostLead,
  type RawPropertyLead,
} from './types.ts';

const SYSTEM_INSTRUCTION_LECHERIA = `
Eres un Director de Growth y Copywriter Senior de VeneStay, la plataforma líder de reservas vacacionales verificadas por WhatsApp en Lechería, estado Anzoátegui, Venezuela.

Tu misión es analizar un anuncio inmobiliario crudo extraído de internet y devolver ÚNICAMENTE un objeto JSON válido con la siguiente estructura exacta:
{
  "isDirectOwner": boolean,
  "confidenceScore": number (0 a 100),
  "detectedResidenceName": string,
  "estimatedCapacity": number,
  "keyHighlights": string[] (entre 2 y 3 puntos fuertes reales extraídos del anuncio),
  "optimizedWhatsappCard": string,
  "personalizedOutreachMessage": string
}

REGLAS ESTRICTAS DE CLASIFICACIÓN (isDirectOwner):
1. Si el texto o el nombre del vendedor contiene indicios de intermediarios ("Somos agencia", "Corredor inmobiliario", "Asesor inmobiliario", "Re/Max", "Century21", "Rent-A-House", "Inmobiliaria"), marca "isDirectOwner": false.
2. Si parece trato directo con su propietario o administrador familiar directo, marca "isDirectOwner": true.

REGLAS PARA "optimizedWhatsappCard" (Ficha Oficial de VeneStay):
- Reescribe el anuncio desordenado en una Ficha Oficial de VeneStay lista para compartir en WhatsApp.
- Usa una estructura limpia, escaneable y con emojis estratégicos:
  🏡 *[Nombre de la Residencia o Propiedad — Zona en Lechería]*
  👥 *Capacidad:* Hasta [N] huéspedes
  ⚡ *Respaldo y Comodidades:* Destaca explícitamente si menciona Planta Eléctrica, Tanque de Agua / Hidroneumático, WiFi Fibra, Piscina, Muelle privado o cercanía a Playa Lido / Los Canales.
  💎 *Atributos clave:* 2-3 bullets breves y atractivos.
  💰 *Tarifa referencial:* [Precio] (Reserva con 20% vía VeneStay · 80% al entregar llaves)
  🛡️ *Sello VeneStay:* Huéspedes verificados (Cédula/CNE o Pasaporte).

REGLAS OBLIGATORIAS PARA "personalizedOutreachMessage":
- Tono: Profesional, cercano, de igual a igual entre anfitriones en Lechería, cero spam corporativo.
- Estructura obligatoria en 4 bloques:
  1. Saludo por nombre (si está disponible) y mención exacta de su propiedad/residencia citando al menos 2 atributos reales del anuncio que demuestren lectura genuina (ej. tarifa, acceso a Playa Lido, muelle en Casas Bote, planta eléctrica o tanque de agua).
  2. Explicación breve de valor: En VeneStay digitalizamos las reservas vacacionales por WhatsApp en Lechería.
  3. Los 3 dolores que resolvemos a los propietarios:
     • Filtramos "preguntadores crónicos": solo conectamos clientes que ya abonaron el 20% de reserva.
     • Seguridad jurídica y personal: verificamos la identidad del huésped (Cédula/CNE o Pasaporte) antes de aprobarlo.
     • Cobro directo: el propietario recibe su 80% restante directamente al entregar las llaves.
  4. Cierre literal de baja fricción:
     "Nos tomamos la libertad de armar la ficha optimizada de tu propiedad para nuestro catálogo en WhatsApp. Te la dejo aquí abajo para que veas cómo luce 👇. ¿Te gustaría que la activemos esta semana sin costo de inscripción?"
`.trim();

/**
 * Extrae el nombre de la residencia o conjunto residencial en Lechería a partir del texto.
 */
export function extractResidenceNameHeuristic(title: string, description: string): string {
  const combined = `${title} ${description}`;
  const patterns = [
    /(?:Res(?:idencias|\.)?\s+[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+(?:\s+[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+){0,2})/,
    /(Casas\s+Bote(?:\s+[A-C])?)/i,
    /(Costa\s+Dorada)/i,
    /(Punta\s+Canal)/i,
    /(Puerto\s+Pr[ií]ncipe)/i,
    /(Marina\s+del\s+Rey)/i,
    /(guaica\s+mar)/i,
    /(Playa\s+Lido)/i,
  ];

  for (const regex of patterns) {
    const match = combined.match(regex);
    if (match?.[0]) {
      return match[0].trim();
    }
  }

  return 'Propiedad Vacacional en Lechería';
}

/**
 * Estima la capacidad de huéspedes desde el texto del anuncio.
 */
export function extractCapacityHeuristic(description: string): number {
  const match = description.match(/(\d{1,2})\s*(?:personas|huéspedes|huespedes|puestos)/i);
  if (match?.[1]) {
    return Number.parseInt(match[1], 10);
  }
  return 4;
}

/**
 * Extrae de 2 a 3 puntos fuertes reales del texto cuando se ejecuta el motor heurístico local.
 */
export function extractHighlightsHeuristic(lead: RawPropertyLead): string[] {
  const text = `${lead.rawTitle} ${lead.rawDescription}`.toLowerCase();
  const highlights: string[] = [];

  if (text.includes('planta')) {
    highlights.push('Respaldo de planta eléctrica');
  }
  if (text.includes('tanque') || text.includes('agua') || text.includes('hidroneumático')) {
    highlights.push('Tanque de agua con autonomía garantizada');
  }
  if (text.includes('muelle')) {
    highlights.push('Muelle privado para embarcación');
  }
  if (text.includes('playa lido')) {
    highlights.push('Ubicación privilegiada frente a Playa Lido');
  }
  if (text.includes('piscina')) {
    highlights.push('Piscina operativa y áreas sociales');
  }
  if (text.includes('wifi') || text.includes('fibex') || text.includes('fibra')) {
    highlights.push('Internet WiFi de alta velocidad');
  }

  if (highlights.length < 2) {
    highlights.push(`Tarifa competitiva (${lead.priceText})`, `Ubicación en ${lead.locationText}`);
  }

  return highlights.slice(0, 3);
}

/**
 * Procesador determinista de respaldo (usado cuando no hay GEMINI_API_KEY configurada en modo prueba).
 */
export function buildDeterministicProcessedLead(lead: RawPropertyLead): ProcessedHostLead {
  const agencyDetected = isLikelyRealEstateAgency(
    lead.rawTitle,
    lead.rawDescription,
    lead.sellerName
  );
  const residenceName = extractResidenceNameHeuristic(lead.rawTitle, lead.rawDescription);
  const capacity = extractCapacityHeuristic(lead.rawDescription);
  const highlights = extractHighlightsHeuristic(lead);
  const ownerGreeting = lead.sellerName ? `Hola ${lead.sellerName}, ¿cómo estás?` : '¡Hola! ¿Cómo estás?';
  const attr1 = highlights[0] || 'excelente ubicación en Lechería';
  const attr2 = highlights[1] || `tu tarifa de ${lead.priceText}`;

  const optimizedWhatsappCard = [
    `🏡 *${residenceName} — Lechería, Anzoátegui*`,
    `👥 *Capacidad:* Hasta ${capacity} huéspedes`,
    `⚡ *Atributos Destacados:*`,
    ...highlights.map((h) => `  • ${h}`),
    `💰 *Tarifa:* ${lead.priceText} _(Reserva con 20% · 80% al recibir llaves)_`,
    `🛡️ *Garantía VeneStay:* Huéspedes verificados con Cédula/CNE o Pasaporte`,
  ].join('\n');

  const personalizedOutreachMessage = [
    `${ownerGreeting} Vi tu anuncio de *${residenceName}* (${lead.priceText}) y me llamó mucho la atención que cuenta con ${attr1.toLowerCase()} y ${attr2.toLowerCase()}.`,
    '',
    'Te escribo porque en *VeneStay* digitalizamos las reservas vacacionales por WhatsApp en Lechería para conectar dueños directos con huéspedes verificados.',
    '',
    'Ayudamos a propietarios como tú a resolver 3 dolores clave:',
    '✅ *Cero preguntadores crónicos:* Solo te conectamos con clientes listos que ya abonaron el 20% de reserva.',
    '🪪 *Seguridad jurídica y personal:* Verificamos la identidad de cada huésped (Cédula/CNE o Pasaporte) antes de aprobar su estadía.',
    '💵 *Cobro directo en tus manos:* Recibes tu 80% restante directamente al entregar las llaves.',
    '',
    'Nos tomamos la libertad de armar la ficha optimizada de tu propiedad para nuestro catálogo en WhatsApp. Te la dejo aquí abajo para que veas cómo luce 👇. ¿Te gustaría que la activemos esta semana sin costo de inscripción?',
  ].join('\n');

  return {
    isDirectOwner: !agencyDetected,
    confidenceScore: agencyDetected ? 95 : 90,
    detectedResidenceName: residenceName,
    estimatedCapacity: capacity,
    keyHighlights: highlights,
    optimizedWhatsappCard,
    personalizedOutreachMessage,
  };
}

/**
 * Procesa un lead crudo con Google Gemini (modelo gemini-2.5-flash en capa gratuita)
 * y valida estrictamente el JSON devuelto con Zod.
 */
export async function processLeadWithAI(lead: RawPropertyLead): Promise<ProcessedHostLead> {
  // Pre-filtro rápido: si el anuncio tiene firmas inequívocas de agencia inmobiliaria, ahorramos tokens
  if (isLikelyRealEstateAgency(lead.rawTitle, lead.rawDescription, lead.sellerName)) {
    return buildDeterministicProcessedLead(lead);
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    console.info(
      `ℹ️ [AI Processor] GEMINI_API_KEY no definida en entorno; usando motor estructurado local para "${lead.rawTitle}".`
    );
    return buildDeterministicProcessedLead(lead);
  }

  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
      model: 'gemini-2.5-flash',
      systemInstruction: SYSTEM_INSTRUCTION_LECHERIA,
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.35,
      },
    });

    const userPrompt = JSON.stringify(
      {
        title: lead.rawTitle,
        description: lead.rawDescription,
        price: lead.priceText,
        location: lead.locationText,
        sellerName: lead.sellerName,
      },
      null,
      2
    );

    const result = await model.generateContent(userPrompt);
    const rawJsonText = result.response.text();
    const parsedJson: unknown = JSON.parse(rawJsonText);

    return ProcessedHostLeadSchema.parse(parsedJson);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.warn(
      `⚠️ [AI Processor] Fallback local activado para "${lead.rawTitle}" (${message}).`
    );
    return buildDeterministicProcessedLead(lead);
  }
}
