# SPEC-WHATSAPP-VALIDATIONS-003: Endurecimiento de Validaciones End-to-End en Bot WhatsApp

> **Estado:** COMPLETADA · QA GATE PASS  
> **Fecha:** 2026-12-04  
> **Módulo:** WhatsApp Bot & Payment Intake (`functions/src/whatsapp/*`, `functions/src/services/whatsapp/*`, `functions/src/services/payments/*`)  
> **Sprint:** S05

---

## 1. Validaciones Incluidas

1. **Mini-KYC estricto por defecto (`WA_BOT_KYC_STRICT=true`):**
   - Limpia etiquetas de documento (`ci`, `c.i.`, `cedula`, `cédula`, `dni`, `id`, `rut`, `doc`, `documento`, `pasaporte`).
   - Exige **Nombre + Apellido** (2 a 5 palabras alfabéticas reales, ≥ 2 letras cada una) + **Documento válido** (`V/E/J/P`, Pasaporte o DNI 6–10 dígitos).
   - Mensajes de error específicos según lo que falte (documento vs nombre/apellido vs formato inválido).
2. **Fechas flexibles al pulsar Reservar (`STEP_4_RESULT_AND_URL`):**
   - Si no hay fechas concretas (`!customDates` o `dateRangeKey === 'flexible'`), redirige a elegir fechas exactas en lugar de asignar silenciosamente el próximo fin de semana.
3. **Bloqueo de reservas `PENDING_PAYMENT` duplicadas por mismo teléfono:**
   - Antes de crear una reserva nueva en `createWhatsAppPendingBooking`, verifica si el teléfono ya tiene una reserva `PENDING_PAYMENT` vigente y devuelve `EXISTING_PENDING_BOOKING` con su código `REF`.
4. **Comprobantes duplicados y validación de archivo (`WhatsAppPaymentIntake.ts`):**
   - Valida archivo vacío (`buffer.length === 0`) y límite de 10 MB.
   - Si la reserva ya está en `AWAITING_VERIFICATION` (ej. doble envío simultáneo), responde amablemente sin error HTTP 500.
5. **Grupos > 8 personas (`STEP_2_CAPACITY`):**
   - Detecta números > 8 e informa el límite con salida a `ASESOR`.
6. **Fechas inválidas en texto libre (`MAIN_MENU` / `STEP_1_DATES`):**
   - Si detecta intento de fecha con formato numérico o mes que falló, informa claramente el formato esperado y reglas (fecha futura, mínimo 1 noche, máximo 30 noches).
7. **Anti-bucle por fallos consecutivos (`invalidAttempts >= 3`):**
   - Al 3er error consecutivo en el mismo paso, añade sugerencia directa de escribir `ASESOR` o `MENU`.

---

## 2. Criterios de Aceptación (QA Gate)
- `npm --prefix functions run build` → `0` errores
- `npx vitest run functions/src/` → 100% PASS
- `eslint` en archivos modificados → `0` errores
