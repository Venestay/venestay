# MEMORY_HOT — VeneStay Agent

_Sprint: S05 — Asistente Inteligente, Onboarding 20/80 & Conversión · Actualizado: 2026-11-10 · Turno desde último re-anclaje: 3_

---

## 🔴 ACCIÓN INMEDIATA — ESTADO CONSOLIDADO AL INICIAR SESIÓN

> **El agente en cada ventana DEBE leer esta sección e iniciar con la firma de turno obligatoria de SDD v4.0.**

### 1. Último Hito Completado en S05 (2026-11-16):

- **Generador de Comprobante / Recibo de Estadía PDF en Dashboard (`SPEC-DASHBOARD-INVOICE-PDF-001`..`005`):**
  - Nueva pestaña **"Recibo PDF"** en `DashboardHeader.tsx` y `AdminDashboard.tsx` (`StayReceiptGeneratorPanel.tsx` + `buildStayReceiptPdf.ts`).
  - Permite emitir y descargar instantáneamente comprobantes en PDF (formato vectorial A4 Navy/Gold sin RIF fiscal con logo oficial `/brand/isotype.png` + `VeneStay`) en dos modalidades: **Reserva con Anticipo Acordado** (ej. caso real Glenda Bates C.I. 8879802: Alojamiento $600 + Limpieza $30 = $630, Anticipo $90, Saldo al ingresar $540) y **Estadía 100% Pagada (20% + 80% liquidado, Saldo $0.00)** para soporte de empresas/viáticos.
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

- **Flujo de Cobro 20/80 (`SPEC-CHECKOUT-PAY-001`):** Frontend OK; falta seed `config/venestay_payments` y sección 80% en `functions/src/templates/booking-pdf.ts`.
- **Evolución Conversacional Post-Aprobación:** Subida asistida de comprobante y envío de PDF por email.
- **Cola Técnica (`PEND. IMPL` / `DEPLOY`):** `SPEC-AUTH-EMAIL-OTP-001` (`SecuritySection.tsx`), Flexibilización Pago +8h (`MyTrips.tsx`), y deploy de `purgeTestBookings.ts`.

---

## Estado ahora

```text
SPRINT    : S05 (Asistente Inteligente Listing & Home)
QA_GATE   : PASS | Functions tsc 0, Root tsc 0, ESLint 0, Vitest 46/46 | 2026-11-16
BLOQUEANTE: ninguno
RAMA_LOCAL: qa (sincronizada localmente, 0 pushes no autorizados)
TURNO_REANCLA: 6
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

---

## Checkpoints de Cierre (Noviembre 2026 — Historial previo en `MEMORY_WARM.md`)

| Fecha      | Tarea / Spec                                                                                 | Estado     | QA   | Resumen                                                                                                                                                                                                                                   |
| :--------- | :------------------------------------------------------------------------------------------- | :--------- | :--- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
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
