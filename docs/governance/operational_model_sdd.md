# Modelo Operativo SDD y Asignación de Skills — VeneStay Marketplace

Este documento establece el **Modelo Operativo de Desarrollo Orientado a Especificaciones (SDD)** para VeneStay, integrando formalmente las **11 habilidades de ingeniería (.agents skills)** con los roles organizacionales. El objetivo es estructurar un flujo de trabajo sin regresiones, altamente seguro, estético y técnicamente impecable.

---

## 1. Mapeo de Skills a Roles Técnicos

Cada rol tiene asignadas habilidades específicas del directorio `.agents/skills` que rigen sus decisiones técnicas y garantizan la máxima calidad del producto.

```mermaid
graph TD
    subgraph Roles [Roles de Equipo]
        PO[Product Owner]
        UX[UX/UI Designer]
        LEAD[Lead Software Engineer]
        FE_Core[Senior FE Engineer]
        FE_UI[FE Engineer UI]
        BE[Backend Engineer]
        SRE[Security & SRE]
        QA[QA Engineer]
    end

    subgraph Skills [Skills Asignados]
        S_SEO[seo]
        S_FED[frontend-design]
        S_RBP[react-best-practices]
        S_ZOD[zod]
        S_TS[typescript-advanced-types]
        S_TW[tailwind-css-patterns]
        S_COMP[composition-patterns]
        S_NBP[nodejs-backend-patterns]
        S_NBP_SEC[nodejs-best-practices]
        S_VITE[vite]
        S_ACC[accessibility]
    end

    %% Mapeo
    UX --> S_FED
    LEAD --> S_RBP
    LEAD --> S_TS
    LEAD --> S_VITE
    FE_Core --> S_RBP
    FE_Core --> S_ZOD
    FE_Core --> S_TS
    FE_Core --> S_VITE
    FE_UI --> S_TW
    FE_UI --> S_COMP
    FE_UI --> S_SEO
    BE --> S_NBP
    BE --> S_NBP_SEC
    SRE --> S_NBP_SEC
    QA --> S_ACC
```

### Tabla Detallada de Asignación y Foco

| Rol | Skill Asignado | Foco Técnico en VeneStay |
| :--- | :--- | :--- |
| **Product Owner (PO)** | *(Estrategia de Negocio)* | Define prioridades, requisitos de conversión y aprueba los criterios de aceptación. No requiere asignación de un skill técnico de implementación. |
| **UX/UI Product Designer** | `frontend-design` | Creación de interfaces premium y pulidas (como el Pasaporte v2.2), tipografía refinada y paletas HSL consistentes. |
| **Lead Software Engineer** | `react-best-practices`, `typescript-advanced-types`, `vite` | Supervisión arquitectónica, configuración global del bundler, code reviews y decisiones core de estado. |
| **Senior Frontend Engineer** | `react-best-practices`, `zod`, `typescript-advanced-types`, `vite` | Arquitectura de hooks (`usePassportForm`), esquemas de validación estrictos, tipado avanzado y optimización de builds. |
| **Frontend Engineer (UI)** | `tailwind-css-patterns`, `composition-patterns`, `seo` | Composición de componentes, animaciones, estilos e implementación técnica de metatags y structured data. |
| **Cloud/Backend Engineer** | `nodejs-best-practices`, `nodejs-backend-patterns` | Reglas de Firebase seguras y Cloud Functions. *(Nota: Al no existir un skill nativo de Firebase, usa la base de Node.js + Firebase Docs/MCP)*. |
| **Security & SRE Specialist** | `nodejs-best-practices` | Auditoría de seguridad (sección 7), protección de secrets, validación de inputs y monitoreo de logs de Firebase. |
| **QA Automation Engineer** | `accessibility` | Auditoría de navegación por teclado, contraste HSL de colores, textos legibles por lectores de pantalla (WCAG 2.2). |

---

## 1.1 Fusión de Roles (Fase 1: Piloto 3-4 personas)

Actualmente, VeneStay opera con un equipo reducido para el lanzamiento del piloto en Lechería. Los 8 roles teóricos se condensan de la siguiente manera:

| Persona | Roles Absorbidos | Skills en Uso |
| :--- | :--- | :--- |
| **Founder / PO** | PO + PM + Estrategia SEO | Estrategia de producto, priorización de backlog. |
| **Lead Developer** | Lead + Senior FE + Backend Firebase | `react-best-practices`, `zod`, `typescript-advanced-types`, `vite`, `nodejs-best-practices` |
| **Frontend UI Developer** | FE UI + QA Básico + SEO Técnico | `tailwind-css-patterns`, `composition-patterns`, `frontend-design`, `accessibility`, `seo` |
| **Consultor SRE (Parcial)** | Seguridad + QA Automático | `nodejs-best-practices` (seguridad) |

---

## 2. Flujo de Comunicación y Ciclo de Vida SDD

De acuerdo con **AGENTS.md**, ninguna línea de código se toca sin una especificación previa. El flujo de comunicación sigue una secuencia estricta de validación y relevo de tareas:

```mermaid
sequenceDiagram
    autonumber
    actor PO as Product Owner / PM
    actor UX as UX Designer
    actor DEV_FE as FE Core / UI Devs
    actor DEV_BE as Backend Dev
    actor QA as QA Engineer

    Note over PO: 1. Redacción de Spec
    PO->>UX: Entrega de Spec base (Alcance y Objetivos)
    Note over UX: 2. Diseño de Experiencia
    UX-->>PO: Prototipo Figma & Guía Visual (frontend-design)
    UX->>DEV_FE: Entrega de Diseños y Spec actualizada
    UX->>DEV_BE: Requerimientos de datos (campos nuevos)
    
    rect rgb(20, 30, 45)
        Note over DEV_FE, DEV_BE: 3. Desarrollo Paralelo (SDD)
        DEV_FE->>DEV_FE: Maquetado Pill & States (composition-patterns)
        DEV_BE->>DEV_BE: Reglas de Storage & Firestore (nodejs-best-practices)
        DEV_FE->>DEV_FE: Conexión con Custom Hooks (react-best-practices)
    end

    DEV_FE->>QA: Envío de Rama / PR con Criterios de Aceptación aprobados
    Note over QA: 4. Validación de Calidad
    QA->>QA: Auditoría WCAG 2.2 (accessibility) & Manual Testing
    QA-->>PO: Aprobación / Firma de Spec (Listo para Producción)
```

---

## 3. Matriz de Tareas y Canales de Comunicación

Para garantizar la sinergia, se establecen canales específicos y responsabilidades diarias en base a la metodología SDD.

### A. Tareas Diarias por Rol (Bajo SDD)

1.  **Product Owner & Project Manager**:
    *   *Tarea*: Crear y priorizar las Specs en el repositorio en base al backlog (ej: **Sprint C.5: Pago Móvil Pro**).
    *   *Herramienta*: `Backlog Boards` en GitHub.
2.  **UX Designer**:
    *   *Tarea*: Diseñar los estados interactivos (Default, Carga, Vacío, Éxito y Error) antes del desarrollo.
    *   *Regla*: No entregar pantallas "estáticas" sin definir el comportamiento visual ante la latencia de Firebase.
3.  **Senior Frontend Engineer**:
    *   *Tarea*: Crear la lógica encapsulada en custom hooks (`src/features/xxx/hooks/`) y tipar rigurosamente los contratos con el Backend.
    *   *Regla*: Rechazar código que contenga estilos en línea complejos o mezclas de lógica pesada en el JSX.
4.  **Frontend Engineer (UI)**:
    *   *Tarea*: Implementar los componentes y estilar con Tailwind o Vanilla CSS basándose estrictamente en las variables globales de `index.css`.
5.  **Cloud/Backend Engineer**:
    *   *Tarea*: Desarrollar e implementar los cambios de base de datos y esquemas de validación de almacenamiento.
6.  **Security & SRE**:
    *   *Tarea*: Monitorear la integridad del build y auditar los accesos de administración.
7.  **QA Engineer**:
    *   *Tarea*: Probar la Spec contra el checklist de aceptación, verificar navegabilidad accesible y firmar el Done.

### B. Canales de Comunicación Formales

*   **Daily Sync (15 min)**: Discusión enfocada exclusivamente en:
    1. ¿Qué spec terminé ayer?
    2. ¿Qué spec comienzo hoy?
    3. ¿Tengo algún bloqueo de diseño o de base de datos?
*   **PR Review System (GitHub Pull Requests)**:
    *   Los desarrolladores UI solicitan revisión al Senior FE (Core) para asegurar patrones de composición.
    *   El Backend Engineer y el SRE revisan toda modificación a las reglas de Firebase (`storage.rules`).
    *   QA debe dar el visto bueno (aprobación) de accesibilidad y tests funcionales antes de hacer merge a `main`.

---

## 4. Plantilla de Especificación (Spec) Requerida para VeneStay

Cada tarea o ticket de desarrollo en el tablero de trabajo debe redactarse en base a esta plantilla antes de ser asignada:

```markdown
## Spec: [Código de Tarea] - [Nombre de la Funcionalidad]

### 1. Objetivo de Negocio
*Como* [Rol de usuario, ej: Anfitrión de Lechería],
*quiero* [acción a realizar, ej: ingresar mi Banco y Teléfono de Pago Móvil],
*para* [beneficio directo, ej: que los huéspedes puedan pagarme al instante de forma automática].

### 2. Alcance (Foco y Límites)
*   **Incluye**: [ej: Campos de banco, número de teléfono validado, selector de cédula].
*   **No incluye**: [ej: Integración directa con pasarela de API bancaria nacional].

### 3. Criterios de Aceptación (Checklist de QA)
- [ ] El modal abre sin lag visual y con animación premium.
- [ ] Los campos son validados estrictamente por Zod en tiempo real.
- [ ] Se restringe el envío si falta algún campo obligatorio.
- [ ] Cumple con las pautas de accesibilidad (contraste y navegación por teclado).
- [ ] La acción queda registrada en la auditoría del sistema (si aplica).

### 4. Definición de Done (DoD)
- [ ] Código revisado y aprobado por Senior FE / Backend.
- [ ] Linting correcto (`npm run lint` sin advertencias).
- [ ] Sincronizado en ambos repositorios oficiales (`Venestay/venestay` y `cerz30/VeneStay`).
```

Con esta arquitectura organizativa y procedimental, VeneStay asegura un desarrollo limpio, escalable y digno de un marketplace de clase mundial.
