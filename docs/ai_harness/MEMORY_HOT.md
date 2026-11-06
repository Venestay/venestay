# MEMORY_HOT — VeneStay Agent

_Sprint: S05 — Asistente Inteligente, Onboarding 20/80 & Conversión · Actualizado: 2026-11-03 · Turno desde último re-anclaje: 4_

---

## 🔴 ACCIÓN INMEDIATA — ESTADO CONSOLIDADO AL INICIAR SESIÓN

> **El agente en cada ventana DEBE leer esta sección e iniciar con la firma de turno obligatoria de SDD v4.0.**

### 1. Último Hito Completado en S05 (2026-11-03):

- **Rediseño Visual & Contraste `ReviewCard` (`SPEC-REVIEWS-CARD-CONTRAST-001`):**
  - Reemplazado fondo semitransparente grisáceo (`bg-[#0B1120]/50`) por tarjeta blanca limpia (`bg-white border-gray-100 shadow-md`), avatar Navy (`#0b1120`) con inicial Gold (`#c5a059`), nombre en `#0b1120` y comentario de alta legibilidad (`text-[#0b1120]/85`).
- **Gestor de Reseñas Concierge WhatsApp — Opción C Fase 1 (`SPEC-REVIEWS-CONCIERGE-ADMIN-001`):**
  - Nuevo panel `ConciergeReviewsPanel.tsx` integrado en `/dashboard` (pestaña **"Reseñas WA"** en `DashboardHeader.tsx` + botón directo **★** en cada propiedad de `ListingList.tsx`).
  - Permite al Admin transcribir reseñas reales de WhatsApp en 15s (Nombre del Huésped, Fecha real de estadía, 1-5 estrellas, Comentario literal) sin crear correos ni contraseñas en Firebase Auth.
  - Sincronización automática (`syncListingReviewStats` en `review-service.ts`) de `rating` y `reviewsCount` en `listings/{listingId}` al crear o eliminar reseñas, con semáforo hacia el umbral de 3 reseñas (`MIN_REVIEWS_FOR_RATING = 3`).
  - Reglas de Firestore (`firestore.rules`) actualizadas con `isValidConciergeReview` exclusivo para `isAdmin()` y contratos listos para Fase 2 (`SPEC-REVIEWS-MAGIC-LINK-002`: Link Mágico de 1 clic por WhatsApp).
  - **QA Gate 100% PASS:** `tsc --noEmit` 0, ESLint 0, Vitest `src` 39/39 PASS, `detect.mjs` 0 issues.

- **Pipeline Visual Híbrido Gemini + Higgsfield CLI (`SPEC-HARNESS-HIGGSFIELD-WORKFLOW-001`):**
  - CLI `@higgsfield/cli` configurado y autenticado globalmente (`rodriguezzcarlose@gmail.com`, 10 créditos).
  - Guía operativa completa en `docs/ai_harness/HIGGSFIELD_HYBRID_PIPELINE.md`: estrategia de 2 fases (generación base sin costo en Gemini + post-producción quirúrgica con Topaz 4K, Bytedance Upscale, Nano Banana Relight, FLUX Outpainting y Google Veo 3.1 video).
  - Cheat sheet probado en PowerShell y matriz de optimización de créditos.
  - **QA Gate 100% PASS:** `tsc --noEmit` 0 errores.
- **Rol Técnico Higgsfield en Master Prompt (`SPEC-GOV-HIGGSFIELD-ROLE-001`):**
  - Registrado rol `3 — Técnico Multimedia (Higgsfield)` y sub-agente `🎬 Multimedia & Visual Asset Engineer` en `docs/plans/VENESTAY_AGENT_PROMPT_SDD.md`.
  - Mapeadas 9 companion skills oficiales y vinculación con `HIGGSFIELD_HYBRID_PIPELINE.md`.
- **Rediseño Editorial Story Fundador VeneStay (`SPEC-MKT-FOUNDER-STORY-FLASH-001`):**
  - Generadas 2 propuestas `2K` (`1584×2816`, `9:16`) en `public/mockups/story_fundador_venestay_v1.png` y `story_fundador_venestay_v2.png` vía `seedream_5_0_flash` + composición tipográfica vectorial (`#0b1120` Navy, `#c5a059` Gold, `#ffffff` White, Safe Zones Instagram).

- **Hito Previo (2026-10-31):**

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

| Módulo                                                                               | Archivo Objetivo                                                                               | Estado                                         |
| :----------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------- | :--------------------------------------------- |
| **Kit Marketing & Footer Instagram (`SPEC-MKT-INSTAGRAM-STUDIO-EXPORT-002`)**        | `Home.tsx`, `contact.ts`, `public/instagram_mockup_opcion_c.html`                              | **COMPLETADO (PASS — TSC 0, ESLint 0)**        |
| **WebMCP Arnés Testing Playwright (`SPEC-TESTING-WEBMCP-PLAYWRIGHT-001`)**           | `src/features/webmcp/*`, `tests/e2e/webmcp-playwright.spec.ts`, `WEBMCP_PLAYWRIGHT_TESTING.md` | **COMPLETADO (PASS — Playwright 4/4)**         |
| **Asistente Onboarding & Guía 20/80 (`SPEC-ASSISTANT-ONBOARDING-LOW-FRICTION-001`)** | `FloatingAssistantWidget.tsx`, `InteractiveStepMockup.tsx`, `chatAssistantEngine.ts`           | **COMPLETADO (PASS — Playwright 10/10)**       |
| **Asistente Inteligente Listing & Home (`SPEC-LISTING-SMART-ASSISTANT-001`)**        | `listingAssistantEngine.ts`, `ListingAssistantCard.tsx`, `DirectRequestForm.tsx`, `Home.tsx`   | **COMPLETADO (PASS — Vitest 14/14)**           |
| **Ruta Pública Mapa Interactivo `/mapa` (`SPEC-PUBLIC-EXPLORE-MAP-ROUTE-001`)**      | `PublicMapPage.tsx`, `ListingMap.tsx`, `App.tsx`, `Home.tsx`                                   | **COMPLETADO (PASS — Playwright 4/4)**         |
| **Flujo de Cobro 20/80 — VeneStay Payments (`SPEC-CHECKOUT-PAY-001`)**               | `CheckoutPage.tsx`, `venestay-config.service.ts`, `useVenestayPayments.ts`, `booking-pdf.ts`   | **EN PROGRESO (frontend OK \| PDF pendiente)** |

---

## Notas de Integración

- **Java JDK:** `C:\Program Files\Eclipse Adoptium\jdk-25.0.3.9-hotspot\bin` · **Node Functions:** `22`
- **Firebase proyecto:** `gen-lang-client-0727178605` · **DB Prod:** `ai-studio-58b68c99-e33b-41f2-9d14-cb5d47474d97`

---

## Checkpoints de Cierre (Octubre 2026 — Historial previo en `MEMORY_WARM.md`)

| Fecha      | Tarea / Spec                                                                               | Estado     | QA   | Resumen                                                                                                                                                                                                                                                                      |
| :--------- | :----------------------------------------------------------------------------------------- | :--------- | :--- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-11-06 | Identidad Oficial & Optimización Web (`SPEC-BRAND-OFFICIAL-ASSETS-001`)   | COMPLETADO | PASS | Generados assets oficiales en public/brand/ (isotype 5.5KB-11KB, logo 46KB). Actualizado favicon oficial (SVG data-URI) y reemplazado logo provisional en Navbar.tsx por el Isotipo Oficial exacto. TSC 0, ESLint 0, Vitest 39/39. |
| 2026-11-05 | Gitignore Assets de Marca & Fotos (`SPEC-REPO-GITIGNORE-ICONS-001`)        | COMPLETADO | PASS | Agregadas reglas `Logo e iconos/` y `._*` a `.gitignore`. Prevenidos ~18.8 MB de binarios de subirse a GitHub preservando archivos en disco local. Git status verificado. |
| 2026-11-05 | Sanitización de Catálogo Firestore & Rollback (`SPEC-DATA-CATALOG-SANITIZE-001`)           | COMPLETADO | PASS | Creado snapshot y script de rollback en docs/backups/. Actualizados en Cloud Firestore los 5 listings (títulos Title Case, camas 5 y 4, precios $80 y $60, maxGuests 8). Verificado en vivo con Playwright en Home y Detail. TSC 0, ESLint 0.                                |
| 2026-11-05 | CRO Catálogo, High-Conversion Badges & Footer (`SPEC-UI-CRO-CATALOG-001`)                  | COMPLETADO | PASS | Eliminado "No Pets" de ListingCard, inyectados Badges de Alta Conversión (Planta Eléctrica, Tanque 24/7, Acceso a Playa), corregido 'Falcón' con tilde en Navbar y renombrado enlace Footer a 'Custodia Segura 20/80'. TSC 0, ESLint 0, Playwright 18/18 PASS.               |
| 2026-11-04 | Prototipo Marketing Home Azul Marino (`SPEC-MKT-HOME-NAVY-PROTOTYPE-001`)                  | COMPLETADO | PASS | Creado clon interactivo en `public/home_navy_preview.html` con Propuesta 1 ("Mochima Yacht Club": `#0F1E36`, `#162A4A`, `#C5A059`, `#38BDF8`), switch 1A/1B/Blanco Actual y Hero Banner sin tocar `Home.tsx`. TSC 0, ESLint 0.                                               |
| 2026-11-03 | Contraste y Paleta `ReviewCard` (`SPEC-REVIEWS-CARD-CONTRAST-001`)                         | COMPLETADO | PASS | Actualizado `ReviewCard.tsx` a superficie blanca limpia (`bg-white`), tipografía `#0b1120` Navy de alto contraste y acentos `#c5a059` Gold. TSC 0, ESLint 0, detect.mjs 0.                                                                                                   |
| 2026-11-03 | Gestor Reseñas Concierge WhatsApp (`SPEC-REVIEWS-CONCIERGE-ADMIN-001`)                     | COMPLETADO | PASS | Creado `ConciergeReviewsPanel.tsx`, pestaña `Reseñas WA` en AdminDashboard, botón rápido en `ListingList.tsx`, `createConciergeReview`/`syncListingReviewStats` en `review-service.ts` y regla `isValidConciergeReview` en `firestore.rules`. TSC 0, ESLint 0, Vitest 39/39. |
| 2026-11-01 | Umbral de Reseñas en Detalle (`SPEC-LISTING-DETAIL-HIDE-LOW-REVIEWS-002`)                  | COMPLETADO | PASS | Ocultados badges de calificación y estrellas en ListingDetail, BookingPanel, DirectRequestForm, ListingReviews y Checkout cuando una propiedad tiene menos de 3 reseñas (MIN_REVIEWS_FOR_RATING = 3). TSC 0, ESLint 0, Vitest 39/39, Playwright 6/6 PASS.                    |
| 2026-11-01 | Ocultar "0 evaluaciones" en Cards (`SPEC-LISTINGS-HIDE-ZERO-REVIEWS-001`)                  | COMPLETADO | PASS | Ocultada estrella y etiqueta en ListingCard cuando la propiedad no tiene evaluaciones (hasReviews: false). En reviews.ts cardRatingText retorna vacío si reviewsCount === 0. TSC 0, ESLint 0, Vitest 39/39 PASS.                                                             |
| 2026-10-31 | Corrección PNG 1080x1080 & Wizard UX Impeccable (SPEC-MKT-INSTAGRAM-WIZARD-IMPECCABLE-003) | COMPLETADO | PASS | Corregida alineación y opacidad del Canvas 1080x1080 (cero colisiones de texto) y rediseñadas las instrucciones en un Wizard amigable de 4 pasos (Progessive Disclosure) en public/instagram_mockup_opcion_c.html. TSC 0, ESLint 0.                                          |
| 2026-10-31 | Estudio & Manual Instagram Marketing (`SPEC-MKT-INSTAGRAM-STUDIO-EXPORT-002`)              | COMPLETADO | PASS | Actualizado `public/instagram_mockup_opcion_c.html` con guía completa para marketing externo, selector Opción C ($90) / Opción A ($300), exportador PNG 1080×1080 de Lámina #5 y guiones DM. TSC 0, ESLint 0.                                                                |
| 2026-10-30 | Enlace e Ícono Instagram Footer (`SPEC-FOOTER-INSTAGRAM-LINK-001`)                         | COMPLETADO | PASS | Configurado `CONTACT_CONFIG.instagram` y renderizado botón SVG accesible en el footer de `Home.tsx`. TSC 0, ESLint 0, Vitest 39/39.                                                                                                                                          |
| 2026-10-27 | WebMCP Arnés Testing Playwright (`SPEC-TESTING-WEBMCP-PLAYWRIGHT-001`)                     | COMPLETADO | PASS | Implementado `src/features/webmcp/` (`types.ts`, `modelContext.ts`, `listing.tools.ts`), polyfill seguro en `window.modelContext`, documentación en `WEBMCP_PLAYWRIGHT_TESTING.md` y suite E2E Playwright 4/4 pasando. TSC 0, ESLint 0.                                      |
| 2026-10-25 | Remediación Vulnerabilidades Críticas (`SPEC-SEC-CRITICAL-FIXES-001`)                      | COMPLETADO | PASS | Sanitización HTML en plantillas email (`chat-emails.ts`, `booking-emails.ts`), prevención de suplantación de `senderId: 'system'` en `firestore.rules` y anti-path-traversal en `getProofSignedURL`. Functions Build 0, TSC 0, ESLint 0.                                     |
| 2026-10-25 | Instalación Skill Security Audit (`SPEC-HARNESS-SECURITY-AUDIT-SKILL-006`)                 | COMPLETADO | PASS | Instalado `cloudflare/security-audit-skill` (`security-audit`) en `.agents/skills/security-audit/` y registrado en `skills-lock.json`. TSC 0, ESLint 0.                                                                                                                      |
| 2026-10-24 | OPSEC Logged-Out ML + Ingestor Zero-Bot FB (`SPEC-GROWTH-OPSEC-REFACTOR-005`)              | COMPLETADO | PASS | Refactorizado `scraper.ts` para modo 100% logged-out/incógnito con `MAX_ITEMS_PER_RUN = 15`. Creado `manual-ingest.ts` con Bookmarklet DevTools para Facebook sin riesgo de baneo. Vitest 6/6, TSC 0, ESLint 0.                                                              |
| 2026-10-24 | Motor Captación Anfitriones (`SPEC-GROWTH-HOST-ACQUISITION-001`)                           | COMPLETADO | PASS | Implementado `scripts/host-acquisition/` (Playwright + Gemini `gemini-2.5-flash` + deduplicador + CSV + Mini-Dashboard HTML `wa.me`). Vitest 5/5, TSC 0, ESLint 0.                                                                                                           |
