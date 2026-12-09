# SPEC-WHATSAPP-AUTO-PDF-005: Envío Automático de Comprobante PDF de Estadía vía WAHA al Confirmar Reserva

> **Estado:** COMPLETADA · QA GATE PASS  
> **Fecha:** 2026-12-06  
> **Módulo:** WhatsApp Notifier & Booking Trigger (`functions/src/services/whatsapp/*`, `functions/src/booking.functions.ts`, `functions/src/templates/booking-pdf.ts`)  
> **Sprint:** S05

---

## 1. Objetivo

Al aprobar una reserva (`status: CONFIRMED`) desde el Dashboard Admin:
1. Generar el PDF de confirmación (`buildBookingConfirmationPDF`) de forma independiente a si el huésped tiene o no correo electrónico (`guestEmail`), soportando reservas nacidas por WhatsApp con `bookingCode` (`REF: VEN-XXXXXX`), `guestName` y desglose 20/80.
2. Agregar `sendDocumentMessage` al adaptador `WahaProvider` (`POST /api/sendFile`, base64 `application/pdf`, timeout 12s).
3. En `notifyWhatsAppBookingConfirmed`: si se provee `pdfBuffer` y el adaptador soporta `sendDocumentMessage`, enviar el archivo `VeneStay-Reserva-{REF}.pdf` con el mensaje de confirmación como `caption`; ante cualquier fallo o timeout, activar **fallback automático a `sendTextMessage`** (nunca bloqueante).

---

## 2. Criterios de Aceptación (QA Gate)
- `npm --prefix functions run build` → `0` errores
- `npx vitest run functions/src/` → 100% PASS (incluyendo tests de envío PDF + fallback a texto)
- `eslint` en archivos modificados → `0` errores
- Deploy de `onBookingStateChanged` en Firebase Cloud (`gen-lang-client-0727178605`).
