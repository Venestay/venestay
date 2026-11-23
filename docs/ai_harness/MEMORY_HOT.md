# MEMORY_HOT — VeneStay Agent

_Sprint: S05 — Asistente Inteligente, Onboarding 20/80 & Conversión · Actualizado: 2026-11-22 · Turno desde último re-anclaje: 4_

---

## 🔴 ACCIÓN INMEDIATA — ESTADO CONSOLIDADO AL INICIAR SESIÓN

> **El agente en cada ventana DEBE leer esta sección e iniciar con la firma de turno obligatoria de SDD v4.0.**

### 1. Último Hito Completado en S05 (2026-11-22):

- **Integración Quirúrgica Flujo E2E Reserva + Anticipo 20% In-Chat sobre `qa` (`SPEC-WHATSAPP-E2E-MERGE-001`):**
  - Integrados los 3 bloques de `docs/runbooks/wa_bot_e2e_waha.patch` (`botFeatures.ts`, `bookingFlow.ts`, `bookingFlow.test.ts`, `WhatsAppBookingNotifier.ts`, `MetaCloudProvider.sendImageMessage`) sobre `qa`, preservando al 100% `BotConversationGate`, `sendList`, `datePicker.ts`, `sendImage` (6s) y `btn_next_option`.
  - Añadido CTA tocable **`🚀 Reservar Ahora (20%)`** (`btn_reserve_now`) en `STEP_4_RESULT_AND_URL` y flujo completo `STEP_BOOKING_BREAKDOWN` → `STEP_GUEST_DATA` (Mini-KYC) → `STEP_PAYMENT_GATEWAY` (creación `PENDING_PAYMENT` + `VEN-XXXXXX` + cuentas desde `config/venestay_payments`) → `STEP_BOOKING_COMPLETED` (hook no-bloqueante `onPaymentSubmitted` en `WhatsAppService.ts`) + kill-switch `WA_BOT_CONVERSATIONAL`.
  - **QA Gate PASS:** Functions build `0`, Root `tsc --noEmit` `0`, Vitest WhatsApp `40/40 PASS`, `0` archivos web modificados.
- **Foto Real (`sendImage` 6s timeout + fallback) & "Ver Otra Opción" (`SPEC-WHATSAPP-IMAGE-NEXT-OPTION-003`):**
  - Implementado `WahaProvider.sendImageMessage` (`POST /api/sendImage`, `AbortSignal.timeout(6000)`) y `WhatsAppService.sendPropertyCard` (caption <= 1000 chars con fallback inmediato a texto si falla o vence el timeout de 6s).
  - Agregado `searchAvailableListingsService` y navegación `btn_next_option` (`🔄 Ver otra opción`) con `shownListingIds` en sesión para recorrer todas las propiedades libres sin repetir ni reiniciar el flujo.
  - **QA Gate PASS:** Functions build 0, Root tsc 0, ESLint 0, Vitest 31/31 PASS.
- **Selector de Fechas Exactas Tocable + Disponibilidad Real (`SPEC-WHATSAPP-EXACT-DATES-002`):**
  - Creado motor puro `functions/src/whatsapp/datePicker.ts` (selector 100% tocable por Mes → Semana → Día de llegada → Noches vía `sendList`, fines de semana reales dinámicos, parser flexible de texto en español y regla hotelera `[checkIn, checkOut)`).
  - `searchListingsService` consulta `bookings` activas (`PENDING_PAYMENT`, `AWAITING_VERIFICATION`, `CONFIRMED`) + `blockedDates` en Firestore y descarta estrictamente propiedades ocupadas (si ninguna está libre, informa claramente y ofrece probar otras fechas o asesor).
  - `buildListingCardResponse` muestra fechas disponibles, noches, total estimado y desglose 20% anticipo / 80% al llegar.
  - **QA Gate PASS:** Functions build 0, Root tsc 0, ESLint 0, Vitest WhatsApp + DatePicker 30/30 PASS.
- **Menú Nativo Desplegable `sendList` en WAHA 2026.10.1 (`SPEC-WHATSAPP-WAHA-SENDLIST-001`):**
  - Reemplazado `sendPoll` (encuestas) por `POST /api/sendList` (menú nativo *"Ver opciones"* con título + descripción, costo \$0 en WAHA 2026.10.1) en `WahaProvider` y `WhatsAppService`, con fallback automático a texto.
  - Extracción de `selectedRowId` desde `_data.message.listResponseMessage.singleSelectReply.selectedRowId` + respaldo por primera línea de `title\ndescription` en `BotConversationGate`.
  - **QA Gate PASS:** Functions build 0, Root tsc 0, ESLint 0, Vitest WhatsApp 26/26 PASS.
- **Menú Guiado Tocable en WAHA Core con Polls (`SPEC-WHATSAPP-WAHA-POLLS-001`):**
  - Implementado `WahaProvider.sendPollMessage` (`POST /api/sendPoll`, `multipleAnswers: false`) y parseo de `poll.vote` (formatos anidado `{ poll, vote }` y plano `{ sender, selectedOptions }`, ignorando votos vacíos y soportando `@lid`).
  - `BotConversationGate` persiste `lastPollOptionMap` (`title → id`) y registra el hash de `poll.name` para evitar falsos `OPERATOR_TAKEOVER`.
  - `WhatsAppService` despacha encuestas nativas en pasos interactivos (`MAIN_MENU`, `STEP_1_DATES`, `STEP_2_CAPACITY`, `STEP_3_PRICE`), ficha de texto + Poll de cierre en `STEP_4_RESULT_AND_URL`, y fallback automático a texto si `sendPoll` falla.
  - **QA Gate PASS:** Functions build 0, Root tsc 0, ESLint 0, Vitest WhatsApp 25/25 PASS (`whatsapp-dual.test.ts` 8 + `whatsapp-bot.test.ts` 17).
- **Asistente VeneStay en WAHA + Allowlist + Pausa Humana + OCR Skip (`SPEC-WHATSAPP-WAHA-ASSISTANT-001` v2):**
  - Integrado `processWhatsAppMessage` (`functions/src/whatsapp/handler.ts`) en `WhatsAppService` para el canal **WAHA**, con `BotConversationGate` (`functions/src/services/whatsapp/BotConversationGate.ts`).
  - **Seguridad en número real:** allowlist E.164 fail-closed (`WHATSAPP_BOT_ALLOWLIST`), detección de eco del bot (`lastBotReplyHash` / `recentBotReplyHashes` / `source=api`) y pausa automática de `12h` (`OPERATOR_TAKEOVER` vía `message.any` `fromMe` o `HUMAN_REQUESTED` al pedir `asesor`), reactivable con `MENU`.
  - **OCR de Gemini en pausa por defecto:** `WHATSAPP_ENABLE_OCR=false` en `WhatsAppPaymentIntake` → los comprobantes de imagen se suben a Storage y pasan a `AWAITING_VERIFICATION` con flag `OCR_SKIPPED` sin llamar a Gemini.
  - **QA Gate PASS:** `npm --prefix functions run build` 0, `npx tsc --noEmit` 0, ESLint 0, Vitest WhatsApp 21/21 PASS (`whatsapp-dual.test.ts` 8 + `whatsapp-bot.test.ts` 13).
- **Arquitectura Dual WhatsApp (WAHA / Meta) + Prueba E2E en vivo (`SPEC-WHATSAPP-DUAL-ADAPTER-OCR-002`, `LID-003`, `FIELDVALUE-004`, `NULLBODY-005`):**
  - Implementado Patrón Adaptador (`WahaProvider`, `MetaCloudProvider`), `WhatsAppService`, `WhatsAppPaymentIntake`, `PaymentVisionOCR` (Gemini 2.5 Flash) y endpoints `handleWahaWebhook` / `handleMetaWebhook`.
  - Levantado **WAHA** en WSL2 (`Ubuntu-24.04`, `/home/cerz/waha/docker-compose.yml`, dashboard en `http://localhost:3002/dashboard`, sesión `Default` vinculada vía QR).
  - Resueltos en vivo: identificación `@lid` (`remoteJidAlt` + `/api/{session}/lids`), `FieldValue`/`getStorage` modulares de `firebase-admin` v11, y campos `null` (`body: null`) en imágenes sin texto.
  - **Prueba E2E Emulador PASS:** envío real de comprobante MercadoPago desde número de prueba allowlisted → descarga de media → Storage (`proofUrl`) → fallback no bloqueante ante HTTP 402 de Gemini (`OCR_FAILED` por créditos agotados en AI Studio) → subcolección `payments` → reserva en `AWAITING_VERIFICATION` + respuesta en WhatsApp.
  - **Runbook:** `docs/runbooks/WAHA_VPS_SETUP.md` · **Local (gitignored):** `functions/.secret.local`, `functions/.env.local`.
- **Generador de Comprobante / Recibo de Estadía PDF en Dashboard (`SPEC-DASHBOARD-INVOICE-PDF-001`..`005`):**
  - Nueva pestaña **"Recibo PDF"** en `DashboardHeader.tsx` y `AdminDashboard.tsx` (`StayReceiptGeneratorPanel.tsx` + `buildStayReceiptPdf.ts`).
  - Permite emitir y descargar instantáneamente comprobantes en PDF (formato vectorial A4 Navy/Gold sin RIF fiscal con logo oficial `/brand/isotype.png` + `VeneStay`) en dos modalidades: **Reserva con Anticipo Acordado** (ej. caso estándar: Alojamiento $600 + Limpieza $30 = $630, Anticipo $90, Saldo al ingresar $540) y **Estadía 100% Pagada (20% + 80% liquidado, Saldo $0.00)** para soporte de empresas/viáticos.
  - Salto de línea automático en títulos largos de propiedades, tildes completas en español, eliminación de `"ANTICIPO VERIFICADO POR CONCIERGE VENESTAY"`, botón de carga rápida del caso Glenda Bates y botón para copiar el resumen formateado para WhatsApp.
  - **QA Gate 100% PASS:** `tsc --noEmit` 0, ESLint 0, Vitest 5/5 PASS, `detect.mjs` 0 issues.
- **Link Mágico de Reseña sin Login & Ruta Corta `/r/:token` — Opción C Fase 2 (`SPEC-REVIEWS-MAGIC-LINK-002` + `SPEC-REVIEWS-SHORT-URL-003`):**
  - Agregado botón **"Copiar Link para Huésped"** en `ConciergeReviewsPanel.tsx` que requiere únicamente tener la propiedad seleccionada en el selector superior.
  - Implementado `createMagicLinkReviewSession` en `src/services/review-service.ts` con código corto de 6 caracteres (`reviewSessions/{shortCode}`, 30 días de vigencia) y ruta corta nativa `/r/:token` (`ReviewShortLinkRedirect.tsx` + `App.tsx`) que redirige automáticamente a `/listing/:id?review=:token`.
  - Actualizado `ReviewForm.tsx` con campo editable **"Tu Nombre"** y validación amigable (5 caracteres mínimo de comentario) para que el huésped evalúe sin login ni registro.
  - Auto-scroll suave a `#listing-reviews-section` en `ListingReviews.tsx` al abrir el link y sincronización automática de `rating` / `reviewsCount` del listing.
  - Reglas de Firestore (`firestore.rules`) actualizadas y desplegadas en Cloud Firestore (`gen-lang-client-0727178605`).
  - **QA Gate 100% PASS:** `tsc --noEmit` 0, ESLint 0, Vitest `src` 39/39 PASS, `detect.mjs` 0 issues.
- **Rediseño Visual & Contraste `ReviewCard` (`SPEC-REVIEWS-CARD-CONTRAST-001`):**
  - Reemplazado fondo semitransparente grisáceo (`bg-[#0B1120]/50`) por tarjeta blanca limpia (`bg-white border-gray-100 shadow-md`), avatar Navy (`#0b1120`) con inicial Gold (`#c5a059`), nombre en `#0b1120` y comentario de alta legibilidad (`text-[#0b1120]/85`).
- **Gestor de Reseñas Concierge WhatsApp — Opción C Fase 1 (`SPEC-REVIEWS-CONCIERGE-ADMIN-001`):**
  - Nuevo panel `ConciergeReviewsPanel.tsx` integrado en `/dashboard` (pestaña **"Reseñas WA"** en `DashboardHeader.tsx` + botón directo **★** en cada propiedad de `ListingList.tsx`).
  - Permite al Admin transcribir reseñas reales de WhatsApp en 15s (Nombre del Huésped, Fecha real de estadía, 1-5 estrellas, Comentario literal) sin crear correos ni contraseñas en Firebase Auth.
  - Sincronización automática (`syncListingReviewStats` en `review-service.ts`) de `rating` y `reviewsCount` en `listings/{listingId}` al crear o eliminar reseñas, con semáforo hacia el umbral de 3 reseñas (`MIN_REVIEWS_FOR_RATING = 3`).

### 2. Backlog Inmediato S05 (Pendientes de Cierre):

- **Próximo Foco (Siguiente Conversación):**
  1. Validar en vivo **Foto Real (`sendImage`) + "Ver otra opción"** (`SPEC-WHATSAPP-IMAGE-NEXT-OPTION-003`).
  2. Integrar **FAQs conciliadas + respaldo opcional con Gemini** (`WHATSAPP_ENABLE_AI_FAQ`) para preguntas libres fuera del menú.
  3. **Salida a Producción 24/7:** deploy de `handleWahaWebhook` + WAHA en VPS (o migración a `MetaCloudProvider` + WhatsApp Flows `DatePicker` con número dedicado).
- **WAHA / OCR:** Recargar créditos/billing en AI Studio (`GEMINI_API_KEY`) si se quiere activar lectura OCR real o AI FAQ; `booking.functions.ts:263` tiene un `admin.firestore.FieldValue.serverTimestamp()` heredado pendiente de migrar a import modular.
- **Flujo de Cobro 20/80 (`SPEC-CHECKOUT-PAY-001`):** Frontend OK; falta seed `config/venestay_payments` y sección 80% en `functions/src/templates/booking-pdf.ts`.
- **Evolución Conversacional Post-Aprobación:** Subida asistida de comprobante y envío de PDF por email.
- **Cola Técnica (`PEND. IMPL` / `DEPLOY`):** `SPEC-AUTH-EMAIL-OTP-001` (`SecuritySection.tsx`), Flexibilización Pago +8h (`MyTrips.tsx`), y deploy de `purgeTestBookings.ts`.

---

## Estado ahora

```text
SPRINT    : S05 (Asistente Inteligente WhatsApp WAHA & Conversión)
QA_GATE   : PASS | Functions tsc 0, Root tsc 0, ESLint 0, Vitest WhatsApp 40/40 PASS | 2026-11-22
BLOQUEANTE: ninguno (Cloud deploy pendiente de Secret Manager + URL pública WAHA/VPS)
RAMA_LOCAL: qa (respaldo en cerz30/backup/s05-whatsapp-waha-2026-11-20; 0 pushes no autorizados)
TURNO_REANCLA: 20
```

---

## Arquitectura de Ambientes

`DEV (localhost:3000) → QA (cerz30/qa, fork) → PRD (origin/main → Vercel)`

- **`origin`**: `Venestay/venestay` (producción, despliega en Vercel desde `main`).
- **`cerz30`**: `cerz30/VeneStay` (fork de QA e integración previa en rama `qa`).

---

## Incidentes documentados recientes

| ID                     | Incidente                   | Causa raíz                              | Estado                                |
| :--------------------- | :-------------------------- | :-------------------------------------- | :------------------------------------ |
| PROD-LISTING-CRASH-001 | Crash en Home (`images[0]`) | Alta listing sin campo `images` vía MCP | ✅ Rollback inmediato (eliminado doc) |
| UI-WA-FLEX-001         | Opciones Paso 3 no visibles | `flex-shrink: 1` y `overflow: hidden`   | ✅ Resuelto en `qa`                   |
| IAM-GCP-001            | Deploy functions falla      | Compute Default Service Account borrado | ✅ Resuelto                           |
| ENCODING-MYTRIPS-001   | Tildes corruptas en browser | `Out-File -Encoding UTF8` en PowerShell | ✅ Resuelto en `qa`                   |
| RCA-MYTRIPS-001        | Ruta `/mis-viajes` perdida  | `--theirs` en merge `App.tsx`           | ✅ Resuelto                           |

---

## Anti-patterns críticos detectados (NUNCA REPETIR)

1. ❌ Asumir que Cloud Functions funciona sin revisar si usa Emulador o Prod (verificar deploy ante errores CORS).
2. ❌ `git checkout --theirs <archivo-crítico>` sin revisar manualmente rutas/imports perdidos.
3. ❌ Push a `cerz30/qa` o `origin` sin correr `npm run lint` + verificación visual en browser.
4. ❌ Modificar cualquier archivo sin spec previa aprobada en un turno anterior ("drift operativo").
5. ❌ Ejecutar `git push` (a cualquier remoto o rama) sin autorización explícita del usuario en ese turno.

---

## Notas de Integración

- **Java JDK:** `C:\Program Files\Eclipse Adoptium\jdk-25.0.3.9-hotspot\bin` · **Node Functions:** `22`
- **Firebase proyecto:** `gen-lang-client-0727178605` · **DB Prod:** `ai-studio-58b68c99-e33b-41f2-9d14-cb5d47474d97`
- **WAHA Local (WSL2 `Ubuntu-24.04`):** `/home/cerz/waha/docker-compose.yml` · puerto `3002` · sesión `Default` · credenciales en `.env` local del contenedor.

---

## Checkpoints de Cierre (Noviembre 2026 — Historial previo en `MEMORY_WARM.md`)

| Fecha      | Tarea / Spec                                                                                 | Estado     | QA   | Resumen                                                                                                                                                                                                                                   |
| :--------- | :------------------------------------------------------------------------------------------- | :--------- | :--- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-11-23 | Endurecimiento `.gitignore` & Sanitización Pre-Push (`SPEC-REPO-GITIGNORE-HARDEN-001`)       | COMPLETADO | PASS | Endurecido `.gitignore` (`.env.*`, `!.env.example`, `*.secret*`, `*firebase-adminsdk*.json`, `*.pem`, `*.key`, `*.patch`), sanitizadas credenciales locales en docs y validado push limpio a `cerz30/qa`.                                |
| 2026-11-23 | Prototipo HTML Kit Visual de Captación de Anfitriones (`SPEC-MKT-HOST-KIT-HTML-001`)         | COMPLETADO | PASS | Creados `public/host_acquisition_kit_preview.html` (3 vistas: Dossier PDF A4 imprimible, Estado WhatsApp 9:16 + storyboard Higgsfield 35s, y 3 guiones 1-a-1 personalizables/copiables auditados con `ig-human`) y `public/brand/host-kit-hero.png`. TSC 0, 0 cambios en `src/`/`functions/`. |
| 2026-11-22 | Instalación Suite Instagram Agent Skills (`SPEC-AGENTS-INSTAGRAM-SKILL-001`)                 | COMPLETADO | PASS | Instalados los 13 skills `ig-*` en `.agents/skills/`, adaptadas rutas `~/.claude/instagram/*` → `docs/marketing/instagram-*.md`, creado `docs/marketing/instagram-voice.md` para VeneStay. `py_compile` 6/6 OK, TSC 0, ESLint 0.            |
| 2026-11-22 | Integración Flujo E2E Reserva + Anticipo 20% In-Chat (`SPEC-WHATSAPP-E2E-MERGE-001`)         | COMPLETADO | PASS | Merge quirúrgico de `bookingFlow.ts`, `botFeatures.ts`, `WhatsAppBookingNotifier.ts`, CTA `btn_reserve_now` y hook `onPaymentSubmitted` sobre `qa` conservando `BotConversationGate`, `sendList`, `datePicker.ts` y `sendImage`. Build 0, TSC 0, ESLint 0, Vitest 40/40. |
| 2026-11-19 | Foto Real `sendImage` (6s + fallback) & "Ver Otra Opción" (`SPEC-WHATSAPP-IMAGE-NEXT-OPTION-003`) | COMPLETADO | PASS | `WahaProvider.sendImageMessage` (timeout 6s + protección caption <=1000 + fallback texto), `searchAvailableListingsService` y `btn_next_option` con `shownListingIds`. Build 0, TSC 0, ESLint 0, Vitest 31/31.                           |
| 2026-11-19 | Fechas Exactas Tocables + Disponibilidad Real (`SPEC-WHATSAPP-EXACT-DATES-002`)              | COMPLETADO | PASS | Motor `datePicker.ts` (Mes→Semana→Día→Noches tocable + texto libre + `[checkIn, checkOut)`), filtro real contra `bookings` y `blockedDates`, cotización total + 20/80 en ficha. Build 0, TSC 0, ESLint 0, Vitest 30/30.                    |
| 2026-11-19 | Menú Nativo Desplegable `sendList` en WAHA (`SPEC-WHATSAPP-WAHA-SENDLIST-001`)               | COMPLETADO | PASS | Reemplazo de Polls por `POST /api/sendList` ("Ver opciones", costo \$0 en WAHA 2026.10.1), extracción `selectedRowId` + fallback texto. E2E live verificado. Build 0, TSC 0, ESLint 0, Vitest 26/26.                                       |
| 2026-11-18 | Polls Tocables + Fix `Timestamp` Modular (`SPEC-WHATSAPP-WAHA-POLLS-001`, `TIMESTAMP-002`)   | COMPLETADO | PASS | `sendPoll` + `poll.vote` (anidado/plano/`@lid`) y migración `Timestamp` modular en `handler.ts`/`scheduler.ts`. Build 0, Vitest 25/25.                                                                                                    |
| 2026-11-18 | Asistente VeneStay en WAHA + Gate (`SPEC-WHATSAPP-WAHA-ASSISTANT-001` v2)                    | COMPLETADO | PASS | Conectado `processWhatsAppMessage` a `WhatsAppService` con `BotConversationGate` (allowlist fail-closed, pausa 12h por `fromMe` operador o `asesor`, eco SHA-256) y `WHATSAPP_ENABLE_OCR=false` (`OCR_SKIPPED`). Build 0, TSC 0, ESLint 0, Vitest 21/21. |
| 2026-11-18 | WAHA WSL2 + Prueba E2E Live (`SPEC-WHATSAPP-WAHA-LID-003`..`NULLBODY-005`)                  | COMPLETADO | PASS | Docker + WAHA en WSL2 (`:3002`), sesión `Default` vinculada, resolución `@lid`, `FieldValue` modular y `body: null`. E2E real MercadoPago → Storage → `AWAITING_VERIFICATION` con fallback 402 Gemini. Build 0, Vitest 8/8.          |
| 2026-11-16 | Generador Recibo/Comprobante PDF en Dashboard (`SPEC-DASHBOARD-INVOICE-PDF-001`)             | COMPLETADO | PASS | Pestaña `Recibo PDF` en `AdminDashboard`, `StayReceiptGeneratorPanel.tsx` y `buildStayReceiptPdf.ts` (modos Anticipo Acordado y 100% Pagado, caso Glenda Bates $600+$30=$630 / $90 / $540, copia WhatsApp). TSC 0, ESLint 0, Vitest 4/4. |
| 2026-11-16 | Arquitectura Dual WhatsApp WAHA/Meta & OCR Gemini (`SPEC-WHATSAPP-DUAL-ADAPTER-OCR-002`)     | COMPLETADO | PASS | Implementado Patrón Adaptador (`WahaProvider`, `MetaCloudProvider`), `WhatsAppService`, `WhatsAppPaymentIntake` (cuota < 3 en tx, Storage, deduplicación `paymentReferences`), `PaymentVisionOCR` (Gemini 2.5 Flash) y endpoints v2. Build 0, TSC 0, ESLint 0, Vitest 46/46. |
| 2026-11-10 | Eliminación Botones Debug Admin en Detalle (`SPEC-LISTINGS-REMOVE-DEBUG-BUTTONS-001`)        | COMPLETADO | PASS | Removidos botones 'Limpiar Calendario' y 'Purgar Pruebas' de `ListingDetail.tsx`, modal `PurgeTestBookingsModal`, estados y funciones asociadas. Limpieza de imports huérfanos. TSC 0, ESLint 0, Vitest 39/39, detect.mjs 0.              |
| 2026-11-10 | Rediseño Light UI & Copy `ReviewForm` (`SPEC-REVIEWS-FORM-LIGHT-UI-004` / `005`)             | COMPLETADO | PASS | Actualizado `ReviewForm.tsx` a tarjeta blanca limpia (`bg-white`), textos `#0b1120` Navy, copy institucional `Evaluación de Estadía Verificada` y botón Navy/Gold. TSC 0, detect.mjs 0.                                                     |
| 2026-11-10 | Link Mágico de Reseña sin Login (`SPEC-REVIEWS-MAGIC-LINK-002`)                              | COMPLETADO | PASS | Botón `Copiar Link para Huésped` en `ConciergeReviewsPanel.tsx`, `createMagicLinkReviewSession` (`/r/:token`) en `review-service.ts`, campo de nombre en `ReviewForm.tsx`, auto-scroll en `ListingReviews.tsx` y `firestore.rules`.      |
| 2026-11-07 | Laboratorio 9 Paletas Home + Borde Miniatura Azul Claro (`SPEC-MKT-HOME-NAVY-PROTOTYPE-002`) | COMPLETADO | PASS | Actualizado `public/home_navy_preview.html` con las 3 variantes de fondo azul más oscuro + borde de miniatura en azul claro (`2A Sky #38BDF8`, `2B Hielo #60A5FA`, `2C Cian #22D3EE`) conmutables en botones. TSC 0.                      |
| 2026-11-06 | Identidad Oficial & Optimización Web (`SPEC-BRAND-OFFICIAL-ASSETS-001`)                      | COMPLETADO | PASS | Generados assets oficiales en `public/brand/` (`isotype` 5.5KB-11KB, `logo` 46KB). Actualizado favicon oficial (SVG data-URI) y reemplazado logo provisional en `Navbar.tsx`. TSC 0, ESLint 0, Vitest 39/39.                              |
| 2026-11-05 | Gitignore Assets de Marca & Fotos (`SPEC-REPO-GITIGNORE-ICONS-001`)                          | COMPLETADO | PASS | Agregadas reglas `Logo e iconos/` y `._*` a `.gitignore`. Prevenidos ~18.8 MB de binarios de subirse a GitHub preservando archivos en disco local.                                                                                        |
| 2026-11-05 | Sanitización de Catálogo Firestore & Rollback (`SPEC-DATA-CATALOG-SANITIZE-001`)             | COMPLETADO | PASS | Snapshot y script de rollback en `docs/backups/`. Actualizados en Cloud Firestore los 5 listings (títulos Title Case, camas 5 y 4, precios $80 y $60, maxGuests 8). TSC 0, ESLint 0.                                                      |
| 2026-11-05 | CRO Catálogo, High-Conversion Badges & Footer (`SPEC-UI-CRO-CATALOG-001`)                    | COMPLETADO | PASS | Eliminado "No Pets" de `ListingCard`, inyectados Badges de Alta Conversión (Planta Eléctrica, Tanque 24/7, Acceso a Playa), corregido 'Falcón' en `Navbar` y enlace Footer 'Custodia Segura 20/80'. TSC 0, ESLint 0, Playwright 18/18.    |
