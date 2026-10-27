# 🚀 Plan Maestro: Motor de Captación de Anfitriones "Guerrilla Scraping + IA" (Costo $0)

Este documento detalla la arquitectura operativa y el prompt técnico de implementación para construir un pipeline local de captación de propietarios en Lechería, utilizando **Playwright**, **Node.js/TypeScript** y la capa gratuita de **Google Gemini API (Google AI Studio)**.

---

## 📋 Parte 1: Estrategia Operativa Paso a Paso

### Fase 1: Fuentes de Extracción (Dónde están los dueños directos)
1. **MercadoLibre Inmuebles Venezuela:** Categoría *Alquiler Temporal / Vacacional -> Anzoátegui -> Lechería (Diego Bautista Urbaneja)*.
2. **Facebook Marketplace / Grupos Públicos:** Búsquedas con palabras clave: *"Alquiler diario Lechería"*, *"Alquiler vacacional Playa Lido"*, *"Alquiler Casas Bote"*, *"Apartamento por días Lechería"*.
3. **Filtro Anti-Inmobiliarias:** El script y el modelo de IA descartarán anuncios que contengan frases como *"Somos agencia"*, *"Corredor inmobiliario"*, *"Re/Max"*, *"Century21"*, priorizando trato directo con propietarios.

### Fase 2: Enriquecimiento con IA (El Gancho de Valor)
Por cada anuncio extraído, el motor de IA ejecutará 3 tareas automáticas:
1. **Clasificación:** Determinar si es un propietario directo o un intermediario.
2. **Reescritura Premium:** Transformar el texto desordenado del dueño en una **Ficha Oficial de VeneStay** (con el formato de alta conversión que diseñamos).
3. **Redacción del Pitch Personalizado:** Generar un mensaje de WhatsApp que cite al menos **2 atributos reales** del anuncio del propietario (ej. *"Vi tu apartamento en Costa Dorada con acceso a Playa Lido de $70..."*) y le presente los 3 pilares de VeneStay (Filtro CNE/Pasaporte, Cero Curiosos y Anticipo del 20%).

### Fase 3: Despacho Seguro (Anti-Ban de WhatsApp)
* El script generará un archivo `leads_procesados.csv` y un reporte interactivo con enlaces directos `https://wa.me/584XXXXXXXXX?text=...` ya codificados.
* **Regla de Oro Operativa:** Enviar entre **15 y 25 propuestas diarias** de forma escalonada haciendo clic en los enlaces generados. Esto mantiene una tasa de respuesta superior al 30% y evita que Meta bloquee tu línea por comportamiento automatizado agresivo.

---

## 🤖 Parte 2: Prompt para tu Agente de Desarrollo

Copia y pega el siguiente bloque directamente en tu agente (Cursor, Claude Code, Windsurf, etc.):

```text
### ROL Y OBJETIVO
Actúa como un Ingeniero Senior de Automatización, Web Scraping y Growth Engineering en Node.js y TypeScript. 
Ya tengo Playwright instalado en mi entorno local. Tu objetivo es construir un módulo independiente llamado `host-acquisition-engine` dentro de mi proyecto VeneStay para automatizar la captación de propietarios de inmuebles vacacionales en Lechería, Venezuela, con costo operativo $0.

---

### ARQUITECTURA DEL MÓDULO A IMPLEMENTAR

Crea la carpeta `scripts/host-acquisition/` con la siguiente estructura modular:
1. `scraper.ts`: Motor de extracción con Playwright.
2. `ai-processor.ts`: Integración con Google Gemini API (`@google/generative-ai` - modelo `gemini-2.5-flash` en su capa gratuita).
3. `exporter.ts`: Generador de archivo CSV/JSON y enlaces `wa.me` listos para un clic.
4. `run-pipeline.ts`: Orquestador CLI principal.

---

### ESPECIFICACIONES TÉCNICAS POR ARCHIVO

#### 1. `scraper.ts` (Playwright Stealth & Extracción)
- Configura Playwright utilizando un contexto persistente (`launchPersistentContext`) para reutilizar cookies de sesión y evitar captchas o logins repetitivos.
- Implementa retardos humanos aleatorios (`randomDelay(2000, 5000)`) y scroll progresivo para cargar elementos lazy-load.
- Crea adaptadores para extraer listados de alquiler temporal en "Lechería, Anzoátegui" (comenzando por MercadoLibre Venezuela Inmuebles y estructura preparada para Facebook Marketplace).
- Por cada propiedad, extrae la siguiente interfaz `RawPropertyLead`:
  - `sourceUrl`: string
  - `rawTitle`: string
  - `rawDescription`: string
  - `priceText`: string
  - `locationText`: string
  - `sellerName`: string (si está visible)
  - `phone`: string (normalizado a formato internacional `+58...` si está disponible en el anuncio o descripción)
  - `imageUrls`: string[] (las primeras 3 fotos)
  - `scrapedAt`: string (ISO Date)

#### 2. `ai-processor.ts` (Transformación e Hiperpersonalización con Gemini)
- Conecta con la API de Gemini usando `process.env.GEMINI_API_KEY`.
- Implementa una función `processLeadWithAI(lead: RawPropertyLead)` que devuelva un JSON estricto (`responseMimeType: "application/json"`) con la siguiente estructura:
  ```typescript
  interface ProcessedHostLead {
    isDirectOwner: boolean; // false si detecta que es una inmobiliaria o corredor
    confidenceScore: number; // 0 a 100
    detectedResidenceName: string; // Ej: "Res. Costa Dorada", "Casas Bote", etc.
    estimatedCapacity: number;
    keyHighlights: string[]; // 2 o 3 puntos fuertes reales extraídos del texto
    optimizedWhatsappCard: string; // La ficha del inmueble reescrita con el formato comercial de VeneStay (con emojis, estructura limpia y profesional)
    personalizedOutreachMessage: string; // Mensaje de primer contacto para el dueño
  }
  ```
- **Reglas del System Prompt para `personalizedOutreachMessage`:**
  - Tono: Profesional, cercano, de igual a igual, sin parecer spam corporativo.
  - Estructura obligatoria del mensaje:
    1. Saludo por nombre (si existe) y mención exacta de su propiedad/residencia y un atributo real que demuestre que leímos su anuncio.
    2. Explicación breve de valor: En VeneStay digitalizamos las reservas por WhatsApp en Lechería.
    3. Mencionar los 3 dolores que resolvemos:
       - Filtramos "preguntadores crónicos": solo conectamos clientes que ya abonaron el 20% de reserva.
       - Seguridad jurídica/personal: verificamos la identidad del huésped (Cédula/CNE o Pasaporte) antes de aprobarlo.
       - El propietario cobra su 80% restante directamente al entregar las llaves.
    4. Cierre de baja fricción: "Nos tomamos la libertad de armar la ficha optimizada de tu propiedad para nuestro catálogo en WhatsApp. Te la dejo aquí abajo para que veas cómo luce 👇. ¿Te gustaría que la activemos esta semana sin costo de inscripción?"

#### 3. `exporter.ts` (Deduplicación y Generador One-Click WhatsApp)
- Mantén un archivo local `data/processed_leads.json` para deduplicar por `sourceUrl` o `phone` y nunca procesar ni contactar dos veces al mismo propietario.
- Si `isDirectOwner === true`, genera un enlace `waLink`:
  `https://wa.me/${cleanPhone}?text=${encodeURIComponent(personalizedOutreachMessage + "\n\n" + optimizedWhatsappCard)}`
- Exporta el lote diario en dos formatos dentro de la carpeta `output/`:
  1. `leads_YYYY-MM-DD.csv`: Para control en Google Sheets / Excel.
  2. `dashboard_YYYY-MM-DD.html`: Una página HTML local muy simple y limpia que muestre una tabla con las fotos del inmueble, la ficha generada y un botón verde `[📲 Enviar Propuesta por WhatsApp]` que abra directamente el `waLink`.

#### 4. Seguridad y Buenas Prácticas
- Asegúrate de leer las credenciales exclusivamente desde `.env` (`GEMINI_API_KEY`).
- Agrega `data/`, `output/` y `.playwright-session/` al `.gitignore` para no subir datos sensibles ni sesiones al repositorio (cumpliendo con las auditorías de Gitleaks y Trivy).
- Incluye un comando en `package.json`: `"scrape:hosts": "tsx scripts/host-acquisition/run-pipeline.ts"`.

---

### ENTREGABLES PASO A PASO
1. Primero, muestra las interfaces TypeScript y la configuración de dependencias necesarias (`@google/generative-ai`, `dotenv`, `tsx`).
2. Luego, implementa `ai-processor.ts` con el prompt del sistema perfectamente calibrado para Lechería.
3. Implementa `scraper.ts` y `exporter.ts` (incluyendo el generador del mini-dashboard HTML para despacho rápido).
4. Finalmente, entrega `run-pipeline.ts` con un modo `--dry-run` que permita probar el flujo con 3 anuncios de prueba antes de ejecutar una extracción completa.
```

---

## 💡 Por qué este diseño funciona tan bien en la práctica

1. **El Mini-Dashboard HTML (`dashboard_YYYY-MM-DD.html`):** En lugar de copiar y pegar textos desde una terminal o un Excel incómodo, al terminar de correr el script se te abrirá un archivo HTML en tu navegador con las fotos del apartamento que encontró Playwright, el mensaje redactado por la IA y un botón verde de **"Enviar por WhatsApp"**. Solo revisas en 5 segundos, haces clic y se abre tu WhatsApp listo para presionar *Enviar*.
2. **Protección de tu Número:** Al ser *Human-in-the-loop* (el script hace el 99% del trabajo sucio y tú das el clic final de envío en WhatsApp), tu cuenta nunca será marcada como bot de spam por Meta.
3. **Deduplicación Automática:** El archivo local `processed_leads.json` actúa como memoria para que mañana, cuando vuelvas a correr el comando, ignore los anuncios que ya revisaste hoy y solo gaste tokens de IA en propiedades nuevas.