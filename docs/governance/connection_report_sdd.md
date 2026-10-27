# Reporte de Conexión: Estructura, Skills y Modelo SDD v4.0

Este documento certifica la sincronización entre los documentos de gobernanza técnica del proyecto VeneStay, garantizando que los agentes de IA y desarrolladores operen sin contradicciones ni pérdida de contexto.

## 1. Documentos Sincronizados

1. **[AGENTS.md](file:///c:/Proyecto%20Venestay/VeneStay/agents.md)**: Establece el flujo Spec-Driven Development (SDD v4.0), las 5 Reglas Absolutas, la lectura inicial de `MEMORY_HOT.md`, la plantilla unificada de Spec Atómica y el Definition of Done.
2. **[GEMINI.md](file:///c:/Proyecto%20Venestay/VeneStay/GEMINI.md)**: Directivas globales inyectadas por Antigravity con el candado estricto *Spec Before Code* y prohibición de `git push` sin autorización.
3. **[VENESTAY_AGENT_PROMPT_SDD.md](file:///c:/Proyecto%20Venestay/VeneStay/docs/plans/VENESTAY_AGENT_PROMPT_SDD.md)**: Contrato maestro del pipeline secuencial de 4 nodos, memoria tiered (`MEMORY_HOT.md` / `MEMORY_WARM.md`) y sub-agentes saneados.
4. **[operational_model_sdd.md](file:///c:/Proyecto%20Venestay/VeneStay/docs/governance/operational_model_sdd.md)**: Mapea las 15 habilidades (`.agents/skills/`) a los roles y nodos del equipo.

## 2. Capacidades y Skills Activos Desbloqueados

* **Seguridad Backend & Firebase Nativo**: Integración de los skills `firebase`, `nodejs-best-practices`, `nodejs-backend-patterns` y `zod` para proteger credenciales, auditar reglas de Firestore/Storage y asegurar que los campos sensibles (`canBook`, `kycPhase`, `trustSignals.*`, `bookingStatus`, `trustScore`) solo se modifiquen vía Admin SDK en Cloud Functions v2 (Node 22).
* **Calidad Visual Impeccable (Hospitalidad Premium)**: Integración de `impeccable` (con su auditor automático `detect.mjs`), `frontend-design`, `tailwind-css-patterns`, `composition-patterns` y `accessibility` (WCAG 2.2 AA).
* **QA Gate Paralelizable y E2E Real**: Incorporación de `playwright-cli` (`npx playwright test` en `localhost:3000`), `venestay-validation` y `testsprite-verify`, permitiendo ejecutar validaciones estáticas y unitarias (`tsc --noEmit`, `npm run lint`, `npx vitest run`) en paralelo sin bloqueos artificiales.

---
*Gobernanza SDD v4.0 de VeneStay: Consolidada, Sin Fricción y Lista para Producción.*
