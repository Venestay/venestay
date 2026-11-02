# MEMORY_HOT — VeneStay Agent

_Sprint: S05 — Asistente Inteligente, Onboarding 20/80 & Conversión · Actualizado: 2026-11-01 · Turno desde último re-anclaje: 4_

---

## 🔴 ACCIÓN INMEDIATA — ESTADO CONSOLIDADO AL INICIAR SESIÓN

> **El agente en cada ventana DEBE leer esta sección e iniciar con la firma de turno obligatoria de SDD v4.0.**

### 1. Último Hito Completado en S05 (2026-10-31):
- **Kit & Estudio de Publicación Instagram Marketing (`SPEC-MKT-INSTAGRAM-STUDIO-EXPORT-002`):**
  - Enlace oficial `@venestay` integrado en `src/shared/config/contact.ts` y footer de `src/pages/Home.tsx` (`SPEC-FOOTER-INSTAGRAM-LINK-001`).
  - Manual interactivo autosuficiente para equipo externo de marketing en `public/instagram_mockup_opcion_c.html`: selector dual auditado (**Opción C: Penthouse Vista Bahía $90** y **Opción A: Casa Bote Exclusiva $300 con Planta Eléctrica**), exportador nativo HTML5 Canvas de la Lámina #5 de Garantía en `1080×1080 PNG`, enlaces directos a las fotos originales HD de Firebase, copiado en 1 clic de Caption, Primer Comentario Fijado y Guiones DM (Viajero/Anfitrión).
  - **QA Gate 100% PASS:** `tsc --noEmit` 0, ESLint 0, Vitest `src` 39/39 PASS.

### 2. Backlog Inmediato S05 (Pendientes de Cierre):
- **Flujo de Cobro 20/80 (`SPEC-CHECKOUT-PAY-001`):** Frontend OK; falta seed `config/venestay_payments` y sección 80% en `functions/src/templates/booking-pdf.ts`.
- **Evolución Conversacional Post-Aprobación:** Subida asistida de comprobante y envío de PDF por email.
- **Cola Técnica (`PEND. IMPL` / `DEPLOY`):** `SPEC-AUTH-EMAIL-OTP-001` (`SecuritySection.tsx`), Flexibilización Pago +8h (`MyTrips.tsx`), y deploy de `purgeTestBookings.ts`.

---

## Estado ahora

```text
SPRINT    : S05 (Asistente Inteligente Listing & Home)
QA_GATE   : PASS | Playwright 10/10, Vitest 39/39, TSC 0, ESLint 0 | 2026-10-31
BLOQUEANTE: ninguno
RAMA_LOCAL: qa (sincronizada localmente, 0 pushes no autorizados)
TURNO_REANCLA: 2 (Re-anclaje ejecutado en Turno 8)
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

## Módulos Activos y Recientes del Sprint S05

| Módulo                                                                          | Archivo Objetivo                                                                             | Estado                                         |
| :------------------------------------------------------------------------------ | :------------------------------------------------------------------------------------------- | :--------------------------------------------- |
| **Kit Marketing & Footer Instagram (`SPEC-MKT-INSTAGRAM-STUDIO-EXPORT-002`)**   | `Home.tsx`, `contact.ts`, `public/instagram_mockup_opcion_c.html`                            | **COMPLETADO (PASS — TSC 0, ESLint 0)**        |
| **WebMCP Arnés Testing Playwright (`SPEC-TESTING-WEBMCP-PLAYWRIGHT-001`)**      | `src/features/webmcp/*`, `tests/e2e/webmcp-playwright.spec.ts`, `WEBMCP_PLAYWRIGHT_TESTING.md` | **COMPLETADO (PASS — Playwright 4/4)**         |
| **Asistente Onboarding & Guía 20/80 (`SPEC-ASSISTANT-ONBOARDING-LOW-FRICTION-001`)** | `FloatingAssistantWidget.tsx`, `InteractiveStepMockup.tsx`, `chatAssistantEngine.ts`    | **COMPLETADO (PASS — Playwright 10/10)**       |
| **Asistente Inteligente Listing & Home (`SPEC-LISTING-SMART-ASSISTANT-001`)**   | `listingAssistantEngine.ts`, `ListingAssistantCard.tsx`, `DirectRequestForm.tsx`, `Home.tsx` | **COMPLETADO (PASS — Vitest 14/14)**           |
| **Ruta Pública Mapa Interactivo `/mapa` (`SPEC-PUBLIC-EXPLORE-MAP-ROUTE-001`)** | `PublicMapPage.tsx`, `ListingMap.tsx`, `App.tsx`, `Home.tsx`                                 | **COMPLETADO (PASS — Playwright 4/4)**         |
| **Flujo de Cobro 20/80 — VeneStay Payments (`SPEC-CHECKOUT-PAY-001`)**          | `CheckoutPage.tsx`, `venestay-config.service.ts`, `useVenestayPayments.ts`, `booking-pdf.ts` | **EN PROGRESO (frontend OK \| PDF pendiente)** |

---

## Notas de Integración

- **Java JDK:** `C:\Program Files\Eclipse Adoptium\jdk-25.0.3.9-hotspot\bin` · **Node Functions:** `22`
- **Firebase proyecto:** `gen-lang-client-0727178605` · **DB Prod:** `ai-studio-58b68c99-e33b-41f2-9d14-cb5d47474d97`

---

## Checkpoints de Cierre (Octubre 2026 — Historial previo en `MEMORY_WARM.md`)

| Fecha | Tarea / Spec | Estado | QA | Resumen |
| :--- | :--- | :--- | :--- | :--- |
| 2026-11-01 | Umbral de Reseñas en Detalle (`SPEC-LISTING-DETAIL-HIDE-LOW-REVIEWS-002`) | COMPLETADO | PASS | Ocultados badges de calificación y estrellas en ListingDetail, BookingPanel, DirectRequestForm, ListingReviews y Checkout cuando una propiedad tiene menos de 3 reseñas (MIN_REVIEWS_FOR_RATING = 3). TSC 0, ESLint 0, Vitest 39/39, Playwright 6/6 PASS. |
| 2026-11-01 | Ocultar "0 evaluaciones" en Cards (`SPEC-LISTINGS-HIDE-ZERO-REVIEWS-001`) | COMPLETADO | PASS | Ocultada estrella y etiqueta en ListingCard cuando la propiedad no tiene evaluaciones (hasReviews: false). En reviews.ts cardRatingText retorna vacío si reviewsCount === 0. TSC 0, ESLint 0, Vitest 39/39 PASS. |
| 2026-10-31 | Corrección PNG 1080x1080 & Wizard UX Impeccable (SPEC-MKT-INSTAGRAM-WIZARD-IMPECCABLE-003) | COMPLETADO | PASS | Corregida alineación y opacidad del Canvas 1080x1080 (cero colisiones de texto) y rediseñadas las instrucciones en un Wizard amigable de 4 pasos (Progessive Disclosure) en public/instagram_mockup_opcion_c.html. TSC 0, ESLint 0. |
| 2026-10-31 | Estudio & Manual Instagram Marketing (`SPEC-MKT-INSTAGRAM-STUDIO-EXPORT-002`) | COMPLETADO | PASS | Actualizado `public/instagram_mockup_opcion_c.html` con guía completa para marketing externo, selector Opción C ($90) / Opción A ($300), exportador PNG 1080×1080 de Lámina #5 y guiones DM. TSC 0, ESLint 0. |
| 2026-10-30 | Enlace e Ícono Instagram Footer (`SPEC-FOOTER-INSTAGRAM-LINK-001`) | COMPLETADO | PASS | Configurado `CONTACT_CONFIG.instagram` y renderizado botón SVG accesible en el footer de `Home.tsx`. TSC 0, ESLint 0, Vitest 39/39. |
| 2026-10-27 | WebMCP Arnés Testing Playwright (`SPEC-TESTING-WEBMCP-PLAYWRIGHT-001`) | COMPLETADO | PASS | Implementado `src/features/webmcp/` (`types.ts`, `modelContext.ts`, `listing.tools.ts`), polyfill seguro en `window.modelContext`, documentación en `WEBMCP_PLAYWRIGHT_TESTING.md` y suite E2E Playwright 4/4 pasando. TSC 0, ESLint 0. |
| 2026-10-25 | Remediación Vulnerabilidades Críticas (`SPEC-SEC-CRITICAL-FIXES-001`) | COMPLETADO | PASS | Sanitización HTML en plantillas email (`chat-emails.ts`, `booking-emails.ts`), prevención de suplantación de `senderId: 'system'` en `firestore.rules` y anti-path-traversal en `getProofSignedURL`. Functions Build 0, TSC 0, ESLint 0. |
| 2026-10-25 | Instalación Skill Security Audit (`SPEC-HARNESS-SECURITY-AUDIT-SKILL-006`) | COMPLETADO | PASS | Instalado `cloudflare/security-audit-skill` (`security-audit`) en `.agents/skills/security-audit/` y registrado en `skills-lock.json`. TSC 0, ESLint 0. |
| 2026-10-24 | OPSEC Logged-Out ML + Ingestor Zero-Bot FB (`SPEC-GROWTH-OPSEC-REFACTOR-005`) | COMPLETADO | PASS | Refactorizado `scraper.ts` para modo 100% logged-out/incógnito con `MAX_ITEMS_PER_RUN = 15`. Creado `manual-ingest.ts` con Bookmarklet DevTools para Facebook sin riesgo de baneo. Vitest 6/6, TSC 0, ESLint 0. |
| 2026-10-24 | Motor Captación Anfitriones (`SPEC-GROWTH-HOST-ACQUISITION-001`) | COMPLETADO | PASS | Implementado `scripts/host-acquisition/` (Playwright + Gemini `gemini-2.5-flash` + deduplicador + CSV + Mini-Dashboard HTML `wa.me`). Vitest 5/5, TSC 0, ESLint 0. |
