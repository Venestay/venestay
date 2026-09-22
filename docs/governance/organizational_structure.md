# Diagrama Organizacional y Estructura de Equipo — VeneStay Marketplace

Para llevar **VeneStay** a un nivel de producción premium y sostener su expansión comercial (empezando por el piloto de Lechería), se requiere una estructura de equipo ágil, multidisciplinar y altamente especializada en el stack técnico del proyecto (**React 19 + TypeScript + Firebase**). 

Este documento define la estructura organizacional recomendada, los roles clave, sus responsabilidades específicas dentro del codebase actual y cómo se organizan en células de trabajo (squads).

---

## 1. Organigrama Funcional (Mermaid)

```mermaid
graph TD
    %% Dirección y Liderazgo
    PO[Product Owner / Founder] --> PM[Project Manager / Scrum Master]
    
    %% Gestión y Operaciones
    PM --> UX[UX/UI Product Designer]
    PM --> QA[QA Automation Engineer]
    
    %% Célula de Ingeniería
    PM --> LD[Lead Software Engineer]
    
    %% Especialidades Técnicas
    LD --> FE1[Senior Frontend Engineer - React 19 / Core]
    LD --> FE2[Frontend Engineer - UI / Micro-animations]
    LD --> BE[Cloud/Backend Engineer - Firebase / Security]
    LD --> SE[Security / SRE Specialist]

    %% Estructura de Clases / Flujos
    subgraph Frontend [Célula de Experiencia de Usuario]
        FE1
        FE2
    end

    subgraph Backend [Célula de Datos y Seguridad]
        BE
        SE
    end

    %% Enlaces de Integración
    UX -.-> FE2
    QA -.-> FE1
    QA -.-> BE
```

---

## 2. Roles, Responsabilidades y Alineación con VeneStay

A continuación, se detalla qué hace cada rol y qué archivos o módulos del repositorio actual están bajo su responsabilidad directa:

### A. Dirección y Diseño

#### 1. Product Owner (PO) / Founder
*   **Visión**: Define el rumbo estratégico de la plataforma (ej. lanzamiento prioritario en Lechería, validación KYC rigurosa para confianza en Venezuela).
*   **Negocio**: Modera el sistema de comisiones locales y define qué métodos de pago (Zelle, Binance Pay, Pago Móvil) son prioritarios.
*   **Gobernanza**: Define los niveles de acceso administrativo y políticas de moderación.

#### 2. UX/UI Product Designer
*   **Misión**: Diseñar interfaces premium, limpias y altamente estéticas (evitando la "estética genérica de IA") y garantizando la coherencia de marca.
*   **Foco en VeneStay**:
    *   Optimizar los 4 pasos del formulario de creación de propiedades (`StepGeneral.tsx`, `StepLocation.tsx`, `StepPhotos.tsx`, `StepPayments.tsx`).
    *   Diseñar el flujo interactivo y los estados visuales (carga, éxito, error) del **Pasaporte VeneStay** y el área de carga de documentos KYC.
*   **Entregables**: Prototipos en Figma, especificaciones de animaciones (usando Tailwind o Vanilla CSS).

---

### B. Gestión y Calidad (QA)

#### 3. Project Manager / Scrum Master
*   **Misión**: Eliminar bloqueos de los desarrolladores, organizar los sprints (usando los Sprints definidos en [implementation_plan_phase_c.md](file:///c:/VeneStay/docs/implementation_plan_phase_c.md)) y velar por el cumplimiento del documento [AGENTS.md](file:///c:/VeneStay/docs/AGENTS.md) (especificaciones cortas y definición de Done).
*   **Métricas**: Velocidad del equipo, tasa de fallos en producción y cumplimiento de fechas de lanzamiento del piloto.

#### 4. QA Automation Engineer (Alineación con el skill `accessibility`)
*   **Misión**: Asegurar la integridad técnica de cada despliegue, previniendo crashes críticos y validando la accesibilidad (WCAG 2.2).
*   **Foco en VeneStay**:
    *   Crear pruebas automáticas (E2E) para el flujo de reserva (`CheckoutPage.tsx`) y el formulario de propiedades.
    *   Verificar la compatibilidad del Pasaporte en navegadores móviles (responsividad extrema).
    *   Validar que ningún error de TypeScript bloquee el build (`npm run lint`).

---

### C. Ingeniería de Software

#### 5. Lead Software Engineer / Arquitecto
*   **Misión**: Definir y hacer cumplir los estándares de arquitectura, realizar revisiones de código (Code Reviews) y liderar las decisiones difíciles de base de datos.
*   **Foco en VeneStay**:
    *   Supervisar la modularidad y escalabilidad del proyecto (ej. empaquetado de componentes compartidos, optimización de bundles con `React.lazy`).
    *   Velar por la no-exposición de secretos en el codebase.

#### 6. Senior Frontend Engineer (Core & Lógica)
*   **Misión**: Desarrollar la lógica de negocio pesada, el estado global, e integraciones con servicios web.
*   **Responsable de**:
    *   Hooks personalizados globales como `usePassportForm.ts` y `useListingValidation.ts`.
    *   Manejo de estados con React 19 y la correcta tipificación del dominio en `types/index.ts`.
    *   Optimización de Zod para la coerción de tipos numéricos (precios, capacidades).

#### 7. Frontend Engineer (UI & Interacción)
*   **Misión**: Traducir los diseños premium a código HTML/CSS/TS fluido, interactivo y lleno de micro-animations.
*   **Responsable de**:
    *   Modales y componentes de UI visualmente impactantes (`ImageModal.tsx`, `PassportHeader.tsx`, `TravelerDNA.tsx`).
    *   Manejo de transiciones suaves, efectos de hover y esqueletos de carga elegantes (`Skeleton`).

#### 8. Cloud/Backend Engineer (Firebase Specialist)
*   **Misión**: Diseñar bases de datos NoSQL ultra eficientes en Firestore, escribir Cloud Functions seguras y robustecer las reglas de Firebase Storage.
*   **Responsable de**:
    *   `storage.rules` and `firestore.rules`.
    *   Scripts administrativos críticos de manipulación del SDK (`promote-admin.js`).
    *   Optimización de lecturas y escrituras en Firestore para reducir costos operativos.

#### 9. Security & SRE Specialist
*   **Misión**: Blindar la infraestructura de ataques externos, gestionar los secretos de producción, y auditar el sistema.
*   **Responsable de**:
    *   La colección `admin_logs` en Firestore para auditoría forense de las acciones del Super Admin.
    *   Gestión de accesos y rotación de llaves de Firebase (`serviceAccountKey.json`).
    *   Garantizar que se cumplan las normativas de protección de datos (especialmente en la carga de documentos de identidad de la Fase C).

---

## 3. Modelo de Operación: Células de Trabajo (Squads)

Para evitar silos y agilizar el desarrollo, se recomienda dividir al equipo en **2 Squads temporales** enfocados en objetivos de producto concretos:

### 🚀 Squad 1: "Trust & Safety" (Seguridad y Pasaporte)
*   **Objetivo**: Finalizar la Fase C (Carga de KYC, Validación por Admin, Trust Score e Identidad).
*   **Integrantes**: 
    *   *Cloud/Backend Engineer* (Líder del Squad)
    *   *Senior Frontend Engineer* (Lógica de formularios)
    *   *Security/SRE Specialist* (Auditoría de logs)
    *   *UX Designer* (Diseño de la dropzone e interfaz de auditoría)

### 🏡 Squad 2: "Growth & Listings" (Conversión y Publicación)
*   **Objetivo**: Implementar la Estandarización de Propiedades v2 (Airbnb/Booking style, Sprints 5 al 8) y optimizar el motor de pagos.
*   **Integrantes**:
    *   *Senior Frontend Engineer* (Líder de arquitectura de componentes)
    *   *Frontend Engineer* (UI & Micro-animaciones)
    *   *QA Automation Engineer* (Validación de pasos y accesibilidad)
    *   *Product Owner* (Definición de reglas de cancelación y desglose de tarifas)

---

## 4. Plan de Escalabilidad de Equipo (Fases de Crecimiento)

No todos los roles se necesitan a tiempo completo desde el día uno. Aquí se propone una escala de contratación inteligente:

| Fase de Proyecto | Tamaño de Equipo | Roles Activos | Objetivo Principal |
| :--- | :--- | :--- | :--- |
| **Fase 1: Piloto (Actual)** | 3 - 4 personas | PO, PM/QA (compartido), Lead Dev, Frontend UI. | Cerrar Pasaporte, subir primeras 100 propiedades de Lechería, habilitar Pago Móvil/Zelle manual. |
| **Fase 2: Lanzamiento Regional** | 5 - 6 personas | Se suma: Backend Firebase dedicado, UX Designer a tiempo parcial. | Automatización del KYC, pasarela de pago semiautomatizada, auditoría administrativa avanzada. |
| **Fase 3: Escalamiento Nacional** | 8+ personas | Se suma: SRE Specialist full-time, QA Automation dedicado, 2do Frontend. | Integración de múltiples ciudades, transacciones 100% integradas, panel de control administrativo multi-rol y alta disponibilidad. |
