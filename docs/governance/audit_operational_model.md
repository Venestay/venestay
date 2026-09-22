# Auditoría de Consistencia y Realismo — Modelo Operativo SDD

Revisión profunda del documento [operational_model_sdd.md](file:///C:/Users/rodri/.gemini/antigravity/brain/b44bfa71-d346-461a-9a4c-dd2bc8127991/operational_model_sdd.md), cruzado contra el contenido real de los 11 skills en `.agents/skills/`, la [estructura organizacional](file:///C:/Users/rodri/.gemini/antigravity/brain/b44bfa71-d346-461a-9a4c-dd2bc8127991/organizational_structure.md) y el codebase actual de VeneStay.

---

## 1. Veredicto General

| Categoría | Estado | Nota |
| :--- | :--- | :--- |
| Estructura del documento | ✅ Consistente | Secciones lógicas, flujo claro de lectura. |
| Mapeo de Skills a Roles | ⚠️ 3 desalineaciones | Ver sección 2 abajo. |
| Diagrama de secuencia SDD | ✅ Realista | Refleja correctamente el flujo Spec → Diseño → Dev → QA. |
| Plantilla de Spec | ✅ Alineada con AGENTS.md | Compatible con la sección §3 del documento de gobernanza. |
| Consistencia con Organigrama | ⚠️ 1 rol omitido | El **Lead Software Engineer** aparece en el organigrama pero no tiene skill asignado en el modelo operativo. |
| Realismo para Fase Piloto (3-4 personas) | ⚠️ Parcial | El documento asume 7 roles activos en paralelo, pero la tabla de escalabilidad dice 3-4 personas para la fase actual. Falta un mapeo de "quién cubre qué" cuando los roles se fusionan. |

---

## 2. Desalineaciones Detectadas entre Skills y Roles

### 🔴 Problema 1: `vite` asignado al Security & SRE Specialist

**En el documento (línea 60)**:
> *Security & SRE Specialist* → `vite` — "Optimización del build para evitar fugas de secrets en archivos de producción"

**Realidad del skill `vite`**:
El skill de Vite cubre configuración de `vite.config.ts`, plugins de React/Vue, SSR, migración a Rolldown (Vite 8) y optimización de builds. **No tiene contenido alguno sobre seguridad, secrets o auditoría de credenciales.** Es un skill 100% de tooling de desarrollo frontend.

> [!CAUTION]
> **Impacto**: Si el SRE se guía por este skill para temas de seguridad, no encontrará nada útil. Esto generará confusión operativa.

**Corrección recomendada**:
- Asignar `vite` al **Lead Software Engineer** o al **Senior Frontend Engineer**, ya que son quienes configuran y mantienen el pipeline de build.
- El SRE debería regirse por `nodejs-best-practices` (sección 7: Security Principles) que sí cubre: validación de inputs, gestión de secrets via env vars, headers de seguridad, rate limiting y auditoría de dependencias.

---

### 🟡 Problema 2: `nodejs-backend-patterns` y `nodejs-best-practices` para el Backend Engineer — Parcialmente relevantes

**En el documento (líneas 58-59)**:
> *Cloud/Backend Engineer* → `nodejs-backend-patterns`, `nodejs-best-practices` — "Reglas de almacenamiento y Firestore seguras, Cloud Functions eficientes"

**Realidad de ambos skills**:
- `nodejs-backend-patterns` enseña Express/Fastify con PostgreSQL, JWT, bcrypt, Redis y arquitectura por capas (Controller → Service → Repository). **No menciona Firebase, Firestore, ni Cloud Functions en ningún punto.**
- `nodejs-best-practices` es más genérico (decisiones de arquitectura, async patterns, seguridad) y sí es útil como marco mental, pero tampoco cubre Firebase específicamente.

> [!WARNING]
> **Impacto**: El Backend Engineer no tiene un skill especializado en Firebase. VeneStay usa Firebase como su **único backend** (Auth, Firestore, Storage, Cloud Functions). La ausencia de un skill de Firebase es la brecha más grande del ecosistema de habilidades.

**Corrección recomendada**:
- Mantener `nodejs-best-practices` para el Backend Engineer (los principios de seguridad y arquitectura por capas son universales).
- Reconocer formalmente que **no existe un skill `.agents` para Firebase** y que el Backend Engineer debe complementar su conocimiento con la documentación oficial de Firebase y el MCP `firebase-mcp-server` disponible en el entorno.
- Considerar la creación futura de un skill `firebase-patterns` específico para VeneStay.

---

### 🟡 Problema 3: `seo` asignado al Product Owner — Rol técnico en un rol no-técnico

**En el documento (línea 55)**:
> *Product Owner* → `seo` — "Optimización de conversión en Lechería, indexación de propiedades y metatags dinámicos en `ListingDetail.tsx`"

**Realidad del skill `seo`**:
El skill de SEO contiene código HTML puro (meta tags, JSON-LD structured data, sitemaps XML, robots.txt, hreflang), configuraciones de CSS y checklists técnicos de Lighthouse. **Es un skill de implementación técnica, no de estrategia de negocio.**

> [!NOTE]
> **Impacto**: Bajo, pero genera una expectativa incorrecta. El PO no va a escribir `<script type="application/ld+json">` ni configurar `robots.txt`. Eso lo hace un desarrollador frontend.

**Corrección recomendada**:
- El PO **define la estrategia SEO** (qué keywords priorizar, qué páginas indexar, qué contenido producir), pero no implementa el código.
- Asignar el skill `seo` al **Senior Frontend Engineer** o al **Frontend Engineer (UI)** como responsable de la implementación técnica.
- El PO puede tener una referencia informativa al skill, pero no debería ser su "herramienta de trabajo" principal.

---

## 3. Rol Omitido: Lead Software Engineer

El **Lead Software Engineer / Arquitecto** (Rol 5 en el organigrama) aparece como supervisor de los 4 ingenieros especializados, pero **no tiene ningún skill asignado** en el modelo operativo. Esto es inconsistente porque es precisamente el rol que debería tener la visión más amplia del stack.

**Corrección recomendada**:
Asignar al Lead Engineer los siguientes skills como herramientas de supervisión y revisión de código:
- `react-best-practices` (para revisar la arquitectura de hooks y componentes)
- `typescript-advanced-types` (para aprobar las decisiones de tipado)
- `vite` (para mantener la salud del pipeline de build)

---

## 4. Inconsistencia de Escalabilidad

El documento del modelo operativo asume **7 roles diferenciados trabajando en paralelo** (PO, UX, FE Core, FE UI, Backend, SRE, QA). Sin embargo, la tabla de escalabilidad del organigrama establece que en la **Fase 1 (Piloto Actual)** solo hay **3-4 personas**.

Falta un **mapa de fusión de roles** para la fase actual que indique explícitamente quién absorbe qué responsabilidades. Por ejemplo:

| Persona (Fase 1) | Roles Absorbidos | Skills que usa |
| :--- | :--- | :--- |
| **Founder / PO** | PO + PM + definición SEO estratégica | Estrategia de negocio (sin skill técnico directo) |
| **Lead Dev** | Lead + Senior FE + Backend Firebase | `react-best-practices`, `zod`, `typescript-advanced-types`, `vite`, `nodejs-best-practices` |
| **Frontend UI Dev** | FE UI + QA básico | `tailwind-css-patterns`, `composition-patterns`, `frontend-design`, `accessibility` |
| **Consultor externo (parcial)** | SRE + Seguridad (auditorías puntuales) | `nodejs-best-practices` (sección seguridad) |

> [!IMPORTANT]
> Sin esta tabla de fusión, un lector del documento podría pensar que VeneStay necesita contratar 7+ personas antes de poder operar bajo SDD, lo cual no es realista para la etapa actual del proyecto.

---

## 5. Elementos Correctos y Bien Alineados

| Aspecto | Validación |
| :--- | :--- |
| `react-best-practices` → Senior FE | ✅ Perfecto. El skill cubre hooks, memoización, lazy loading — exactamente lo que hace este rol. |
| `zod` → Senior FE | ✅ Correcto. Zod se usa extensivamente en `dashboard.schema.ts` para validación de formularios. |
| `typescript-advanced-types` → Senior FE | ✅ Correcto. Los tipos en `features/auth/types/index.ts` y `features/listings/types/index.ts` requieren tipado avanzado. |
| `tailwind-css-patterns` → FE UI | ✅ Correcto. El proyecto usa Tailwind como sistema de estilos principal con `cn()` utility. |
| `composition-patterns` → FE UI | ✅ Correcto. Los componentes del Pasaporte (`PassportHeader`, `TravelerDNA`, `SecuritySection`) usan composición modular. |
| `frontend-design` → UX Designer | ✅ Correcto. Alineado con la creación de interfaces premium y directrices estéticas. |
| `accessibility` → QA Engineer | ✅ Correcto. WCAG 2.2 es el estándar correcto para un marketplace que debe ser accesible. |
| Diagrama de secuencia SDD | ✅ Realista. El flujo PO → UX → Devs (paralelo) → QA → Aprobación refleja correctamente un sprint SDD. |
| Plantilla de Spec | ✅ Compatible con AGENTS.md §3. Incluye Objetivo, Alcance, Criterios de Aceptación y DoD. |

---

## 6. Resumen de Acciones Correctivas

| # | Acción | Prioridad | Impacto |
| :--- | :--- | :--- | :--- |
| 1 | Reasignar `vite` del SRE al Lead Engineer / Senior FE | 🔴 Alta | Elimina confusión de responsabilidades de seguridad. |
| 2 | Asignar `nodejs-best-practices` (§7 Security) al SRE | 🔴 Alta | Da al SRE herramientas reales de auditoría. |
| 3 | Reasignar `seo` del PO al Senior FE / FE UI (implementación) | 🟡 Media | Evita expectativa de implementación técnica en un rol no-técnico. |
| 4 | Asignar skills al Lead Engineer (rol actualmente huérfano) | 🟡 Media | Completa el mapeo organizacional. |
| 5 | Añadir tabla de "Fusión de Roles" para Fase 1 (3-4 personas) | 🟡 Media | Hace el documento operativamente realista para hoy. |
| 6 | Documentar la brecha de skill `firebase-patterns` | 🟢 Baja | Reconoce una limitación del ecosistema de habilidades actual. |

---

> [!TIP]
> **Veredicto final**: El documento es **sólido en su estructura y flujo de comunicación**, pero necesita **5 correcciones puntuales** para ser completamente realista y consistente con el stack técnico real de VeneStay y su tamaño de equipo actual. Ninguna de las correcciones requiere reestructurar el documento — son ajustes quirúrgicos en la tabla de mapeo y una adición de la tabla de fusión de roles.
