# MEMORY_HOT — VeneStay Agent

_Sprint: S05 — Asistente Inteligente, Onboarding 20/80 & Conversión · Actualizado: 2026-10-27 · Turno desde último re-anclaje: 4_

---

## 🔴 ACCIÓN INMEDIATA — ESTADO CONSOLIDADO AL INICIAR SESIÓN

> **El agente en cada ventana DEBE leer esta sección e iniciar con la firma de turno obligatoria de SDD v4.0.**

### 1. Último Hito Completado en S05 (2026-10-24):
- **Motor de Captación de Anfitriones Guerrilla + IA (`SPEC-GROWTH-HOST-ACQUISITION-001`):**
  - Pipeline modular en `scripts/host-acquisition/` (`types.ts`, `scraper.ts`, `ai-processor.ts`, `exporter.ts`, `run-pipeline.ts`).
  - Extracción con Playwright (`launchPersistentContext`), clasificación anti-inmobiliarias + reescritura Ficha Oficial VeneStay y pitch 20/80 con Gemini `gemini-2.5-flash` (y fallback determinista local), deduplicación en `data/processed_leads.json` y generación de `output/leads_YYYY-MM-DD.csv` + `output/dashboard_YYYY-MM-DD.html` con botones `wa.me`.
  - **QA Gate 100% PASS:** Vitest 5/5 (`host-acquisition.test.ts`), `tsc --noEmit` 0, ESLint 0 y `--dry-run` validado.

### 2. Backlog Inmediato S05 (Pendientes de Cierre):
- **Flujo de Cobro 20/80 (`SPEC-CHECKOUT-PAY-001`):** Frontend OK; falta seed `config/venestay_payments` y sección 80% en `functions/src/templates/booking-pdf.ts`.
- **Evolución Conversacional Post-Aprobación:** Subida asistida de comprobante y envío de PDF por email.
- **Cola Técnica (`PEND. IMPL` / `DEPLOY`):** `SPEC-AUTH-EMAIL-OTP-001` (`SecuritySection.tsx`), Flexibilización Pago +8h (`MyTrips.tsx`), y deploy de `purgeTestBookings.ts`.

---

## Estado ahora

```text
SPRINT    : S05 (Asistente Inteligente Listing & Home)
QA_GATE   : PASS | Playwright 10/10, Vitest 25/25, TSC 0, ESLint 0 | 2026-10-16
BLOQUEANTE: ninguno
RAMA_LOCAL: qa (sincronizada localmente, 0 pushes no autorizados)
TURNO_REANCLA: 4 (SPEC-HARNESS-ROOT-RULES-SYNC-003 completada)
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
| **WebMCP Arnés Testing Playwright (`SPEC-TESTING-WEBMCP-PLAYWRIGHT-001`)** | `src/features/webmcp/*`, `tests/e2e/webmcp-playwright.spec.ts`, `WEBMCP_PLAYWRIGHT_TESTING.md` | **COMPLETADO (PASS — Playwright 4/4)**         |
| **Asistente Onboarding & Guía 20/80 (`SPEC-ASSISTANT-ONBOARDING-LOW-FRICTION-001`)** | `FloatingAssistantWidget.tsx`, `InteractiveStepMockup.tsx`, `chatAssistantEngine.ts`         | **COMPLETADO (PASS — Playwright 10/10)**       |
| **Asistente Inteligente Listing & Home (`SPEC-LISTING-SMART-ASSISTANT-001`)**   | `listingAssistantEngine.ts`, `ListingAssistantCard.tsx`, `DirectRequestForm.tsx`, `Home.tsx` | **COMPLETADO (PASS — Vitest 14/14)**           |
| **Ruta Pública Mapa Interactivo `/mapa` (`SPEC-PUBLIC-EXPLORE-MAP-ROUTE-001`)** | `PublicMapPage.tsx`, `ListingMap.tsx`, `App.tsx`, `Home.tsx`                                 | **COMPLETADO (PASS — Playwright 4/4)**         |
| **Bot WhatsApp Resiliente & SIDs v2 (`SPEC-WHATSAPP-BOT-SIDS-V2-001`)**         | `functions/src/whatsapp/*`, `public/whatsapp_bot_demo.html`                                  | **COMPLETADO (PASS EN PROD)**                  |
| **Flujo de Cobro 20/80 — VeneStay Payments (`SPEC-CHECKOUT-PAY-001`)**          | `CheckoutPage.tsx`, `venestay-config.service.ts`, `useVenestayPayments.ts`, `booking-pdf.ts` | **EN PROGRESO (frontend OK \| PDF pendiente)** |
| **Email Verification via OTP (`SPEC-AUTH-EMAIL-OTP-001`)**                      | `docs/specs/spec_auth_email_otp.md`, `SecuritySection.tsx`                                   | **SPEC CREADA / PEND. IMPL**                   |
| **Flexibilización Pago (+8h) & Limpieza Reservas (`purgeTestBookings`)**        | `MyTrips.tsx`, `purgeTestBookings.ts`, `PurgeTestBookingsModal.tsx`                          | **PEND. IMPL / PEND. DEPLOY**                  |

---

## Notas de Integración

- **Java JDK:** `C:\Program Files\Eclipse Adoptium\jdk-25.0.3.9-hotspot\bin` · **Node Functions:** `22`
- **Firebase proyecto:** `gen-lang-client-0727178605` · **Emuladores:** 8080 / 9199 / 5001 (off en cliente local)

---

## Checkpoints de Cierre (Octubre 2026 — Historial previo en `MEMORY_WARM.md`)

| Fecha | Tarea / Spec | Estado | QA | Resumen |
| :--- | :--- | :--- | :--- | :--- |
| 2026-10-27 | WebMCP Arnés Testing Playwright (`SPEC-TESTING-WEBMCP-PLAYWRIGHT-001`) | COMPLETADO | PASS | Implementado `src/features/webmcp/` (`types.ts`, `modelContext.ts`, `listing.tools.ts`), polyfill seguro en `window.modelContext`, documentación en `WEBMCP_PLAYWRIGHT_TESTING.md` y suite E2E Playwright 4/4 pasando. TSC 0, ESLint 0. |
| 2026-10-25 | Remediación Vulnerabilidades Críticas (`SPEC-SEC-CRITICAL-FIXES-001`) | COMPLETADO | PASS | Sanitización HTML en plantillas email (`chat-emails.ts`, `booking-emails.ts`), prevención de suplantación de `senderId: 'system'` en `firestore.rules` y anti-path-traversal en `getProofSignedURL`. Functions Build 0, TSC 0, ESLint 0. |
| 2026-10-25 | Instalación Skill Security Audit (`SPEC-HARNESS-SECURITY-AUDIT-SKILL-006`) | COMPLETADO | PASS | Instalado `cloudflare/security-audit-skill` (`security-audit`) en `.agents/skills/security-audit/` y registrado en `skills-lock.json`. TSC 0, ESLint 0. |
| 2026-10-24 | OPSEC Logged-Out ML + Ingestor Zero-Bot FB (`SPEC-GROWTH-OPSEC-REFACTOR-005`) | COMPLETADO | PASS | Refactorizado `scraper.ts` para modo 100% logged-out/incógnito con `MAX_ITEMS_PER_RUN = 15`. Creado `manual-ingest.ts` con Bookmarklet DevTools para Facebook sin riesgo de baneo. Vitest 6/6, TSC 0, ESLint 0. |
| 2026-10-24 | Conexión CDP a Brave Browser (`SPEC-GROWTH-SCRAPER-CDP-BRAVE-004`) | COMPLETADO | PASS | Implementado `--cdp` para conectar Playwright a Brave abierto en puerto 9222 sin disparar defensas anti-bot de MercadoLibre. Vitest 5/5, TSC 0. |
| 2026-10-24 | Pausa Interactiva y Logs ML (`SPEC-GROWTH-SCRAPER-INTERACTIVE-AUTH-003`) | COMPLETADO | PASS | Agregada pausa interactiva en consola (`readline`) para `--headed` ante `account-verification` de MercadoLibre y logging de URLs, títulos y selectores. Vitest 5/5, TSC 0. |
| 2026-10-24 | Inspección de URL y Anti-Bot ML (`SPEC-GROWTH-SCRAPER-URL-INSPECT-002`) | COMPLETADO | PASS | Agregado soporte `--url="..."`, modo `--inspect` (vuelco crudo en `output/inspect_preview.json` sin ofertas ni gasto IA) y detección de barrera `account-verification` de MercadoLibre. Vitest 5/5, TSC 0. |
| 2026-10-24 | Motor Captación Anfitriones (`SPEC-GROWTH-HOST-ACQUISITION-001`) | COMPLETADO | PASS | Implementado `scripts/host-acquisition/` (Playwright + Gemini `gemini-2.5-flash` + deduplicador + CSV + Mini-Dashboard HTML `wa.me`). Vitest 5/5, TSC 0, ESLint 0. |
| 2026-10-16 | Sincronización Reglas Raíz (`SPEC-HARNESS-ROOT-RULES-SYNC-003`) | COMPLETADO | PASS | Unificada la plantilla de Spec Atómica en `agents.md`, `GEMINI.md` y `VENESTAY_AGENT_PROMPT_SDD.md`. Eliminadas referencias obsoletas (`constants.tsx`, `geminiService.ts`, `c:/VeneStay`), priorizada la lectura rápida de `MEMORY_HOT.md` al inicio y actualizado `docs/governance/` con los 15 skills activos. |
| 2026-10-16 | Descapado de Skills y Sub-Agentes (`SPEC-HARNESS-UNCAP-SKILLS-002`) | COMPLETADO | PASS | Eliminadas plantillas contaminadas (Laravel/Livewire/FluxUI, puerto 8000, PostgreSQL/Express, `any`, sesgo anti-premium y rechazo artificial en QA) y habilitada paralelización de gates + `playwright-cli`. |
