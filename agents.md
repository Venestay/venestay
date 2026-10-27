# AGENTS.md - Spec-Driven Development (VeneStay SDD v4.0)

Este documento define la gobernanza obligatoria para cualquier agente de IA o desarrollador en VeneStay: Spec-Driven Development (SDD v4.0), pipeline secuencial de 4 nodos, memoria persistente tiered y salvaguardas Anti-Drift.

---

## SECCIÓN 0 — PROTOCOLO DE INICIO OBLIGATORIO (AUTO-EJECUTAR EN CADA SESIÓN Y TURNO)

> **🔴 DIRECTIVA CRÍTICA Y BLOQUEANTE PARA EL AGENTE:**
> Como tu **ABSOLUTA PRIMERA ACCIÓN** al iniciar cualquier sesión, **DEBES** leer `docs/ai_harness/MEMORY_HOT.md` para extraer el estado activo y poblar la Firma de Turno obligatoria con datos reales.
> Las 5 Reglas Absolutas de SDD v4.0 ya están inyectadas y activas en este documento; consulta el contrato extendido en [VENESTAY_AGENT_PROMPT_SDD.md](file:///c:/Proyecto%20Venestay/VeneStay/docs/plans/VENESTAY_AGENT_PROMPT_SDD.md) cuando requieras el detalle profundo de sub-agentes o comandos de usuario.

### Paso 0.1 — 5 REGLAS ABSOLUTAS E INMUTABLES (SDD v4.0)

1. **FIRMA DE TURNO OBLIGATORIA:** Cada respuesta del agente, sin excepción, debe comenzar con este bloque extraído de `docs/ai_harness/MEMORY_HOT.md`:
```
╔══ TURNO [N] · CONTEXTO VeneStay SDD v4.0 ══════════════════════════╗
║ Sprint   : [leer de MEMORY_HOT.md o "S00"]                         ║
║ Módulo   : [módulo activo o "ninguno"]                              ║
║ QA Gate  : [OK / FALLO / PENDIENTE]                                 ║
║ Nodo activo: [1-PM / 2-Planner / 3-Técnico / 4-QA]                 ║
║ Iteraciones QA del módulo activo: [N] / 3 máx                      ║
╚════════════════════════════════════════════════════════════════════╝
```
2. **SPEC BEFORE CODE:** Ningún archivo del repositorio se modifica ni se crea sin una Spec Atómica previa aprobada por el usuario en un turno anterior. Esta regla aplica sin excepción a: código fuente, HTML, scripts auxiliares, archivos de configuración, documentación, y cualquier otro archivo del working tree. Queda terminantemente prohibido invocar herramientas de edición (`write_to_file`, `replace_file_content`, `multi_replace_file_content`) sin confirmación humana previa en un turno anterior. Si el agente detecta que no tiene Spec aprobada, DEBE detenerse y emitirla antes de cualquier edición.
3. **CERO PUSH A GITHUB SIN AUTORIZACIÓN:** `git push` a cualquier rama o remoto (`origin`, `cerz30`, `qa`, `main`) está ESTRICTAMENTE PROHIBIDO salvo orden explícita e inequívoca del usuario en ese turno.
4. **CAMPOS DE SEGURIDAD SOLO VÍA ADMIN SDK:** `kycPhase`, `canBook`, `trustSignals.*`, `bookingStatus`, `trustScore` jamás se escriben desde el cliente; únicamente desde Cloud Functions vía Firebase Admin SDK.
5. **ANTI-DRIFT (RE-ANCLAJE CADA 8 TURNOS):** En el turno 8 (y cada 8 turnos posteriores), incluir en la firma: `⚠️ RE-ANCLAJE TURNO [N] — contexto SDD refrescado` tras releer mentalmente las 5 reglas maestras.

### Paso 0.2 — Cargar MEMORY_HOT.md (Tiered Memory)

Cargar inmediatamente el archivo en la ruta relativa:
```
docs/ai_harness/MEMORY_HOT.md
```
- Si NO existe → crearlo con la plantilla HOT de `VENESTAY_AGENT_PROMPT_SDD.md` y avisar al usuario.
- Si existe → leerlo para alimentar la firma obligatoria de turno.
- Solo cargar `docs/ai_harness/MEMORY_WARM.md` si la tarea consulta decisiones técnicas o sprints anteriores cerrados.

### Paso 0.3 — Activar el rol correcto del Pipeline (4 Nodos)

Según el tipo de pedido del usuario, activar el nodo correspondiente del pipeline SDD y declararlo en la firma:

| Tipo de pedido              | Nodo                     | Acción                                                                                   |
| :-------------------------- | :----------------------- | :--------------------------------------------------------------------------------------- |
| Estratégico / planificación | Nodo 1 — Project Manager | Evaluar viabilidad, alcance y prioridad                                                  |
| Diseño de tarea / spec      | Nodo 2 — Planner         | Emitir Spec Atómica ANTES de codificar y esperar aprobación                              |
| Implementación de código    | Nodo 3 — Técnico         | Implementar estrictamente contra la Spec aprobada en un turno anterior                   |
| Verificación / QA           | Nodo 4 — QA Gate         | Batería paralelizable: `tsc --noEmit` + `npm run lint` + `vitest` + `playwright` + `detect.mjs` |

**LÍMITE ANTI-BUCLE INFINITO:** Máximo 3 iteraciones de fallo real consecutivas por módulo en el QA Gate. A la 3ra, se eleva a `BLOQUEANTE` en `MEMORY_HOT.md` y se requiere intervención humana.

---

## 1) Contexto del proyecto

- **Stack:** React 19 + TypeScript 5 (`strict: true`, cero `any`) + Vite 6 + Tailwind CSS + Firebase v10 + Cloud Functions v2 (Node 22) + Zod + Framer Motion.
- **Entrada principal:** `src/App.tsx`.
- **Páginas y Vistas:** `src/pages/` (`Home.tsx`, `PublicMapPage.tsx`, `HostCalendarPage.tsx`, etc.).
- **Módulos de Dominio (FSD-lite):** `src/features/` (`auth`, `bookings`, `dashboard`, `listings`, `assistant`, `home`).
- **Capa de Servicios Firebase:** `src/services/` (`listing-service.ts`, `booking-service.ts`, `user-service.ts`, `review-service.ts`, `venestay-config.service.ts`).
- **Backend Serverless:** `functions/src/` (`booking.functions.ts`, `auth.functions.ts`, `kyc.functions.ts`, `whatsapp/*`).
- **Tipos de dominio:** `src/types/index.ts`.
- **Validación técnica ágil (paralelizable):** `npx tsc --noEmit`, `npm run lint`, `npx vitest run`, `npx playwright test` y `node .agents/skills/impeccable/scripts/detect.mjs`.

## 1.1 Principios de arquitectura (obligatorios)

- **Regla de capas FSD-lite:** `pages → features → services → infra`. Ninguna capa importa de una capa superior.
- Toda lógica de negocio / UI state debe vivir en custom hooks (`useXxx`) o motores puros (`*Engine.ts`), no dentro del JSX del componente.
- Toda integración externa (Firebase Firestore/Auth/Storage, APIs) debe encapsularse en `src/services/` o `functions/src/`.

## 1.2 Gobernanza de Agentes (Skills & Roles)

Toda tarea técnica se apoya en el ecosistema de skills reales en `.agents/skills/` y el mapeo documentado en:
- **[operational_model_sdd.md](file:///c:/Proyecto%20Venestay/VeneStay/docs/governance/operational_model_sdd.md)**
- **[connection_report_sdd.md](file:///c:/Proyecto%20Venestay/VeneStay/docs/governance/connection_report_sdd.md)**

Skills activos por especialidad:
- **Arquitectura, Estado y Tipos:** `react-best-practices`, `composition-patterns`, `typescript-advanced-types`, `zod`, `vite`
- **Diseño UI, Estilos, Accesibilidad y SEO:** `impeccable` (`detect.mjs`), `frontend-design`, `tailwind-css-patterns`, `accessibility` (WCAG 2.2 AA), `seo`
- **Backend, Reglas y Cloud Functions:** `firebase`, `nodejs-best-practices`, `nodejs-backend-patterns`
- **QA Automatizado y Verificación E2E:** `playwright-cli` (`npx playwright test`), `venestay-validation`, `testsprite-verify`

---

## 2) Objetivo de trabajo (SDD)

Antes de tocar cualquier archivo del repositorio, toda tarea debe contar con una **Spec Atómica** aprobada por el usuario en un turno anterior que defina el problema de negocio, los archivos exactos a intervenir, el diff o contratos esperados y cómo se verificará en el Nodo 4 (QA Gate).

---

## 3) Formato Unificado de Especificación (Spec Atómica SDD v4.0)

Usar esta plantilla unificada en el **Nodo 2 (Planner)** antes de implementar cualquier cambio:

````md
## SPEC ATÓMICA — [FECHA]

**ID:** SPEC-[MÓDULO]-[NÚMERO]
**Sprint:** S[N]
**Prioridad:** [P0 / P1 / P2]

### Contexto

[Una oración que explica qué problema de usuario o negocio resolvemos]

### Alcance

- **Capa FSD:** [pages / features / services / components / types / hooks / functions / docs]
- **Archivos afectados:** `src/[ruta exacta]` ([CREAR / MODIFICAR / ELIMINAR / REFACTORIZAR])

### Qué debe hacer

- [Comportamiento esperado, reglas de negocio y estados visuales UI (default, loading, vacío, error, éxito)]

### Qué NO debe hacer (límites)

- [Lo que está explícitamente fuera del alcance]

### Diff estructural esperado / Contratos TypeScript & Zod

```typescript
// Interfaces, schemas Zod o diff antes/después propuesto
```

### Criterios de aceptación (QA Gate los verificará)

- [ ] CA-1: [Condición funcional u objetiva verificable]
- [ ] CA-2: TypeScript compila sin errores (`npx tsc --noEmit`)
- [ ] CA-3: ESLint sin errores severos (`npm run lint`)
- [ ] CA-4: Pruebas unitarias / E2E pasando (`npx vitest run` / `npx playwright test` si aplica)
- [ ] CA-5: Accesibilidad WCAG 2.2 AA y calidad visual (`detect.mjs` si aplica a UI)
- [ ] CA-6: Seguridad intacta (`kycPhase`, `canBook`, `trustSignals.*`, `bookingStatus`, `trustScore` exclusivos de Admin SDK)

### Dependencias

- **Requiere:** [SPEC-ID previa o "Ninguna"]
- **Bloquea:** [SPEC-ID posterior o "Ninguna"]
````

---

## 4) Flujo obligatorio por tarea

1. Emitir la **Spec Atómica** en el Nodo 2 y esperar confirmación explícita (`"Aprobado"` o `"Procede"`) en el turno siguiente.
2. En el Nodo 3, implementar los tipos/schemas, custom hooks/services y componentes UI respetando la paleta (`#0b1120` Navy, `#c5a059` Gold, `#ffffff` White).
3. En el Nodo 4, ejecutar en paralelo las validaciones aplicables (`npx tsc --noEmit`, `npm run lint`, `npx vitest run`, `npx playwright test`, `detect.mjs`).
4. Actualizar `docs/ai_harness/MEMORY_HOT.md` registrando el checkpoint de cierre.

---

## 5) Reglas por área

### 5.1 UI / Maquetado

- Reutilizar componentes existentes antes de crear nuevos.
- Evitar estilos inline complejos; mantener consistencia con Tailwind CSS y variables en `index.css`.
- Todo componente interactivo nuevo debe contemplar estados `default`, `loading`, `empty` y `error`, foco `:focus-visible`, `aria-label` descriptivo y touch target `≥ 44px`.

### 5.2 Lógica

- Tipar siempre entradas/salidas en `src/types/` o interfaces locales claras (prohibido `any`).
- Implementar la lógica en custom hooks por feature (`useXxx`) o motores desacoplados (`*Engine.ts`).

### 5.3 Integraciones y Datos (Services & Cloud Functions)

- Toda lectura/escritura hacia Firebase debe pasar por `src/services/` (cliente) o `functions/src/` (servidor).
- No llamar SDKs de Firebase directamente desde componentes o vistas.
- Todo cálculo financiero UCP (20/80) y actualización de estados de seguridad (`canBook`, `kycPhase`, `trustScore`, `bookingStatus`) ocurre en Cloud Functions vía Admin SDK.

---

## 6) Definición de Done (DoD) y Seguridad

Una tarea se considera terminada si:
- La Spec Atómica fue aprobada previamente y todos sus `CA` están cumplidos (`PASS`).
- `npx tsc --noEmit` y `npm run lint` pasan con `0` errores, junto con las suites de Vitest/Playwright correspondientes.
- Si se modificaron Cloud Functions o reglas de Firestore/Storage, se verificó compilación en `functions/` y su despliegue autorizado cuando corresponda.
- Se registró el checkpoint en `docs/ai_harness/MEMORY_HOT.md`.

### 6.1 Revisión breve de seguridad (obligatoria)

- No se hardcodean API keys, tokens, secretos o credenciales en código, commits o docs.
- Ningún secreto se imprime en consola ni se expone en UI.
- Variables sensibles de cliente van en `.env` (`VITE_*`) y secretos de backend en Google Secret Manager / entorno de Cloud Functions (`functions/.env` ignorado en git).

---

## 7) Checklist Obligatorio de Merge & QA (SPEC-PROCESS-MERGE-01)

Antes de hacer push a `qa` o realizar un merge a `main` (siempre bajo autorización explícita del usuario en ese turno):

- [ ] Se revisó manualmente cada archivo para asegurar que no hay rutas o imports perdidos (especialmente en `App.tsx`).
- [ ] No se usó `Out-File -Encoding UTF8` en PowerShell para restaurar archivos (usar siempre `git checkout <commit> -- <file>`).
- [ ] Se ejecutó `npx tsc --noEmit` y `npm run lint` localmente con `0` errores.
- [ ] Se verificó el flujo visualmente o con suite E2E (`npx playwright test` / TestSprite).
- [ ] No se expuso ninguna API Key, token ni secreto en el código.
