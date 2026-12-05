# SPEC-WHATSAPP-UX-QUICKWINS-001: Simplificación de Menú (Ocultar Estado de Reserva) & Mejoras UX de Pago en WhatsApp

> **Estado:** COMPLETADA · QA GATE PASS  
> **Fecha:** 2026-12-04  
> **Módulo:** WhatsApp Bot & Payment Intake (`functions/src/whatsapp/*`, `functions/src/services/whatsapp/*`, `functions/src/services/payments/*`)  
> **Sprint:** S05  
> **Capa FSD:** `functions` (0 cambios en frontend web `src/`)

---

## 1. Objetivo y Alcance

Reducir la fricción del flujo de conversación y pago en WhatsApp (WAHA) atacando los 5 puntos de mayor impacto inmediato:

1. **Ocultar "Consultar Estado de Mi Reserva" del Menú Principal** mediante un feature flag desmontable (`WA_BOT_BOOKING_LOOKUP=false` por defecto), dejando el código intacto para reactivarlo en una etapa futura.
2. **Soportar comprobantes en PDF** (además de imágenes) y responder con un mensaje claro si la reserva expiró o no existe.
3. **Enriquecer la confirmación de comprobante recibido** incluyendo el código `REF: VEN-XXXXXX` y qué ocurre después.
4. **Eliminar el paso redundante de teclear `1`** en `STEP_BOOKING_BREAKDOWN` tras pulsar `🚀 Reservar Ahora (20%)`, pasando directo a mostrar el resumen 20/80 + pedir Nombre y Cédula/Pasaporte (`STEP_GUEST_DATA`).
5. **Flexibilizar la reactivación del bot pausado (12h)** aceptando `menu`, `0`, `inicio`, `volver` y `volver al menu`.

### Fuera de alcance en esta Spec (reservado para Spec #2)
- Selector interactivo de método de pago (`Pago Móvil` con tasa BCV / `Zelle` / `Binance`).
- Respuestas a FAQs libres y recordatorio automático antes de expiración.
- Adjunto automático de Recibo PDF vía WAHA `sendFile`.

---

## 2. Especificación Técnica por Archivo

### 2.1 Feature Flag Desmontable (`functions/src/services/whatsapp/botFeatures.ts`)
- Agregar `bookingLookupMenu: parseBoolEnv(env.WA_BOT_BOOKING_LOOKUP, false)` a `WhatsAppBotFeatures`.

### 2.2 Ocultar "Estado de Mi Reserva" (`functions/src/whatsapp/interactive.ts`, `functions/src/whatsapp/handler.ts`)
- `buildMainMenuInteractive(senderName, showBookingLookup = false)` muestra 2 opciones (`btn_availability`, `btn_agent`) cuando `showBookingLookup === false`, y 3 opciones cuando es `true`.
- `getStepMessage('MAIN_MENU', session, customParam, showBookingLookup)` numera `1️⃣` Disponibilidad y `2️⃣` Asesor cuando `showBookingLookup === false`.
- En `handler.ts`, cuando `features.bookingLookupMenu === false`:
  - `MAIN_MENU`: `'1'` → `STEP_1_DATES`, `'2'` → `HUMAN_AGENT`.
  - El interceptor global de `reserva` / `btn_booking` no deriva a `LOOKUP_BOOKING`.
  - Se conserva `case 'LOOKUP_BOOKING'` intacto para futura reactivación.

### 2.3 Eliminar Paso Redundante `STEP_BOOKING_BREAKDOWN` (`functions/src/whatsapp/handler.ts`)
- Al pulsar `🚀 Reservar Ahora (20%)` en `STEP_4_RESULT_AND_URL`, guarda la sesión directamente en `STEP_GUEST_DATA` y devuelve el resumen compacto 20/80 + solicitud de Nombre Completo y Cédula/Pasaporte en un solo mensaje.
- Se mantiene `case 'STEP_BOOKING_BREAKDOWN'` como fallback defensivo.

### 2.4 Comprobantes en PDF + Aviso si Expiró + Confirmación con `REF` (`WhatsAppService.ts`, `WhatsAppPaymentIntake.ts`)
- Aceptar `mediaType === 'image'` y `mediaType === 'document'` con `mimeType === 'application/pdf'` (subido con `.pdf` y `OCR_SKIPPED`).
- Si un usuario en allowlist envía imagen/PDF sin reserva `PENDING_PAYMENT`, responder aviso claro con salida a `ASESOR` o `MENU`.
- Confirmación de comprobante recibido incluye `REF: VEN-XXXXXX`, estado y opciones de salida.

### 2.5 Reactivación Flexible tras Pausa de 12h (`WhatsAppService.ts`)
- Helper `isResumeCommand(command)` acepta `menu`, `0`, `inicio`, `volver`, `volver al menu`, `menu principal`.

---

## 3. Criterios de Aceptación (QA Gate)
- `npm --prefix functions run build` → `0` errores
- `npx tsc --noEmit` → `0` errores
- `npx vitest run functions/src/` → 100% PASS
- `npm run lint` → `0` errores
