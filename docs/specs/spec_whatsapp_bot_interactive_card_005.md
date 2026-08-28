# SPEC-WHATSAPP-BOT-INTERACTIVE-CARD-005: Despacho Dual Interactivo para Ficha de Propiedad y Botones Multimedia en WhatsApp

## Metadatos
- **ID:** `SPEC-WHATSAPP-BOT-INTERACTIVE-CARD-005`
- **Módulo:** WhatsApp Chatbot Assistant (`functions/src/whatsapp/`)
- **Sprint:** S05 — Admin Tools & Maintenance
- **Prioridad:** P1 (Alta)
- **Estado:** ✅ IMPLEMENTED — 2026-08-28
- **Dependencias:**
  - Requiere: `SPEC-WHATSAPP-BOT-INTERACTIVE-003` (infraestructura de plantillas y getSid)
  - Requiere: `SPEC-LISTING-DEEPLINK-ROUTING-004` (URL canónica de la propiedad)
  - Bloquea: ninguna spec posterior

---

## Contexto

Al completar el flujo de 4 pasos del bot (Fechas → Capacidad → Precio → Resultado), el bot entregaba la ficha de la propiedad en texto plano con emojis numerados (`1️⃣`, `2️⃣`) solicitando que el usuario tipeara un número, en lugar de ofrecer los botones nativos Quick Reply de WhatsApp — degradando la experiencia interactiva implementada en SPEC-003.

---

## 1. Diagnóstico

### 1.1 Síntomas Observados
Al completar los pasos 1, 2 y 3 del asistente (Fechas, Capacidad y Precio):
- El bot entregaba la fotografía de la propiedad y los datos de la ficha correctamente.
- El texto final incluía `1️⃣ Nueva Consulta / 2️⃣ Menú Principal` pidiendo al usuario tipear un número.
- Los botones interactivos nativos (`Quick Reply Buttons`) no aparecían.

### 1.2 Causa Raíz Técnica
1. **Omisión de `interactive` en `buildListingCardResponse`** (`messages.ts`):
   - La función no asignaba `interactive: buildStep4ResultInteractive()`.
   - El dispatcher en `webhook.ts` detectaba `contentSid === undefined` y ejecutaba el fallback de texto numerado.
2. **Ausencia de despacho secuencial Multimedia + Botones:**
   - WhatsApp/Twilio no permite enviar una imagen y una plantilla interactiva en el mismo mensaje.
   - Se requiere: mensaje 1 = imagen + ficha detallada, mensaje 2 = plantilla interactiva con botones.

---

## 2. Alcance

| Atributo | Valor |
|---|---|
| **Capa FSD** | Backend — Cloud Functions (`functions/src/whatsapp/`) |
| **Archivos afectados** | `functions/src/whatsapp/messages.ts` (MODIFICAR), `functions/src/whatsapp/webhook.ts` (MODIFICAR) |
| **Tipo de cambio** | MODIFICAR |
| **Funciones afectadas** | `buildListingCardResponse`, bloque de despacho asíncrono en `whatsappWebhook` |

---

## 3. Solución & Arquitectura Técnica

### 3.1 Actualización de `buildListingCardResponse` (`messages.ts`)
- Importar `buildStep4ResultInteractive` desde `./interactive`.
- Inyectar `interactive: buildStep4ResultInteractive()` en el objeto retornado.
- Eliminar del texto las sugerencias numéricas `1️⃣`, `2️⃣` cuando los botones nativos están activos.

### 3.2 Despacho Secuencial en `webhook.ts`
Cuando el botResponse tiene `mediaUrl` + `contentSid` activo:
1. Enviar imagen con ficha de la propiedad (`messages.create({ mediaUrl, body })`)
2. Enviar mensaje interactivo con la plantilla `TWILIO_CS_RESULT` (`messages.create({ contentSid })`)

```mermaid
sequenceDiagram
    autonumber
    actor User as Huésped (WhatsApp)
    participant WH as Webhook (Cloud Function)
    participant Twilio as Twilio REST API

    User->>WH: Selecciona Precio (Paso 3)
    WH->>Twilio: 1. messages.create({ to, mediaUrl, body: FichaDePropiedad })
    Twilio-->>User: Foto de la Propiedad + Datos + Deep Link
    WH->>Twilio: 2. messages.create({ to, contentSid: TWILIO_CS_RESULT })
    Twilio-->>User: Botones Nativos [🔄 Nueva Consulta] [🏠 Menú Principal]
```

---

## 4. Qué NO debe hacer (Límites)

- **No** modificar los pasos 1, 2 o 3 del wizard (MAIN_MENU, STEP_1_DATES, STEP_2_CAPACITY, STEP_3_PRICE).
- **No** alterar la lógica de `searchListingsService` ni la generación del `deepLink`.
- **No** eliminar el fallback de texto enriquecido — debe mantenerse activo si Twilio Content API falla.
- **No** tocar el frontend (`src/`).
- **No** escribir campos de seguridad desde el cliente (Regla Absoluta 4).

---

## 5. Tipos requeridos

No se requieren tipos nuevos. `BotStepResponse` ya incluye el campo opcional `interactive?: BotInteractiveConfig` (definido en `SPEC-WHATSAPP-BOT-INTERACTIVE-003`).

```typescript
// types.ts — sin cambios requeridos
export interface BotStepResponse {
  nextStep: WhatsAppBotStep;
  textMessage: string;
  mediaUrl?: string;
  interactive?: BotInteractiveConfig; // ← ya existía
}
```

---

## 6. Criterios de Aceptación (QA Gates)

- [x] **CA-1 (Inyección de `interactive`):** `buildListingCardResponse` retorna `interactive.contentSid === 'HX2ca7f28022d118d3b351a719a02ac236'` (`TWILIO_CS_RESULT`).
- [ ] **CA-2 (Entrega Visual en Dispositivo Real):** El usuario recibe la foto de la propiedad y en un mensaje separado los botones `[🔄 Nueva Consulta]` y `[🏠 Menú Principal]` clicables, sin requerir tipear números. ⚠️ *Pendiente verificación en dispositivo WhatsApp real post-deploy Vercel.*
- [ ] **CA-3 (Navegación Post-Resultado):** Al presionar `Nueva Consulta`, la sesión transiciona a `STEP_1_DATES`. Al presionar `Menú Principal`, transiciona a `MAIN_MENU`. ⚠️ *Verificable solo en dispositivo real.*
- [x] **CA-4 (Fallback Garantizado):** Si Twilio Content API lanza excepción, se captura en el bloque `catch` y se ejecuta el fallback de texto sin arrojar error 500.
- [x] **CA-5 (Suites de Prueba):** `test_whatsapp_handler.js` ejecutado — resultado: 5/5 PASS ✅.
- [x] **CA-6 (TypeScript):** `tsc --noEmit` en `functions/` → código de salida 0, 0 errores.
- [x] **CA-7 (ESLint):** `eslint .` en `functions/` → 0 errores severos.

---

## 7. Plan de Implementación (ejecutado)

| Fase | Descripción | Archivo | Estado |
|---|---|---|---|
| 1 | Importar e inyectar `buildStep4ResultInteractive()` en `buildListingCardResponse` | `functions/src/whatsapp/messages.ts` | ✅ |
| 2 | Implementar despacho secuencial Multimedia → Interactivo en bloque async | `functions/src/whatsapp/webhook.ts` | ✅ |
| 3 | Ejecutar `test_whatsapp_handler.js` y `tsc --noEmit` | — | ✅ 5/5 PASS |
| 4 | Deploy a Firebase Cloud Functions | `whatsappWebhook (us-central1)` | ✅ Successful |

---

## 8. Verificación Pendiente

| Ítem | Responsable | Estado |
|---|---|---|
| CA-2: Foto + botones en WhatsApp móvil real | Usuario | ⏳ Pendiente push a Vercel |
| CA-3: Navegación post-resultado en dispositivo | Usuario | ⏳ Pendiente push a Vercel |

> Una vez verificado en dispositivo real, actualizar los CAs de `[ ]` a `[x]` y registrar en `MEMORY_HOT.md`.
