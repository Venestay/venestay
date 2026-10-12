# SPEC-ASSISTANT-VISUAL-MICRO-MOCKUPS-001: Guía Visual Interactiva por Micro-Mockups CSS en 3 Pasos

> **Estado:** ESPECIFICACIÓN TÉCNICA · PENDIENTE DE APROBACIÓN DE IMPLEMENTACIÓN  
> **Fecha:** 2026-10-11  
> **Módulo:** Asistente VeneStay Flotante & Home Concierge  
> **Sprint:** S05  
> **Autor:** Antigravity VeneStay Core Team  

---

## 1. Mapa Mental del Flujo Visual (Mermaid)

```mermaid
graph TD
    A[Usuario pulsa '📖 ¿Cómo reservar paso a paso?'] --> B[Fase 1: Elige y Solicita Gratis]
    
    subgraph Fase 1: Solicitud Sin Costo
        B --> B1[Mini-Mockup: Calendario Lechería]
        B1 --> B2[Micro-animación: Clic en 'Enviar Solicitud $0']
        B2 --> B3[Copy ultra-corto: 'Tu dinero no sale de tu bolsillo hoy']
    end
    
    B3 --> C{Navegación Táctil}
    C -->|Botón 'Siguiente Paso'| D[Fase 2: Asegura con el 20% en Custodia]
    C -->|Botón 'Ver Alojamientos'| L1[Catálogo de Lechería]
    
    subgraph Fase 2: Anticipo 20% & Mis Viajes
        D --> D1[Mini-Mockup: Notificación 'Aprobado']
        D1 --> D2[Micro-animación: Subida de Comprobante]
        D2 --> D3[Badge dinámico: REF: u7MlNGik + PDF oficial]
        D3 --> D4[Copy ultra-corto: 'Abonas el 20% a cuentas protegidas de VeneStay']
    end
    
    D4 --> E{Navegación Táctil}
    E -->|Botón 'Paso Anterior'| B
    E -->|Botón 'Siguiente Paso'| F[Fase 3: Check-in y Saldo 80% al Llegar]
    
    subgraph Fase 3: Llaves y Saldo en Destino
        F --> F1[Mini-Mockup: Entrega de Llaves 🔑]
        F1 --> F2[Micro-animación: Verificación del Inmueble]
        F2 --> F3[Badge: '80% liquidado en persona tras comprobar la casa']
    end
    
    F3 --> G{Cierre y Conversión}
    G -->|Botón '🔍 Buscar mi Alojamiento'| L1
    G -->|Botón '💬 Consultar con un Asesor'| WA[WhatsApp Oficial VeneStay]
    G -->|Botón '↩️ Menú Principal'| M[Menú Concierge]
```

---

## 2. Design System & Arquitectura de los Micro-Mockups CSS

### 2.1 Filosofía de Diseño: "Show, Don't Tell" (Cero Bloques de Texto)
- **Eliminación del texto denso:** Se erradica la lista de 6 párrafos largos. Cada paso contiene **máximo 12 a 15 palabras** de texto directo.
- **Micro-Mockups CSS Nativos (0 KB de imágenes externas):**
  - Construidos 100% con HTML5, Tailwind CSS y micro-animaciones CSS/Framer Motion.
  - Cero tiempo de carga, cero consumo de ancho de banda y renderizado nítido en pantallas retina y móviles.
  - Aspect ratio compacto (formato tarjeta 16:9 o 4:3), perfectamente encajado dentro de la burbuja del chat.

### 2.2 Especificación Visual de las 3 Macro-Fases

#### Macro-Fase 1: Miniatura de Calendario y Solicitud 100% Gratuita
- **Componente Visual:**
  - Mini-tarjeta oscura (`bg-[#070a12]`, borde dorado suave).
  - Encabezado: *"Residencia Playa Mansa · Lechería"*.
  - Mini-grilla de calendario de 7 días, con 3 días resaltados en gradiente ámbar (`12 - 14 Oct`).
  - Botón simulado con efecto de pulso o cursor virtual: `[ Solicitud 100% Gratuita · $0 ]`.
- **Copy textual:**
  > *"Selecciona tus fechas y envía tu solicitud. Tu dinero no sale de tu bolsillo hoy; el anfitrión tiene 24h para responder."*

#### Macro-Fase 2: Miniatura de Aprobación, Anticipo 20% y Emisión de REF:
- **Componente Visual:**
  - Mini-tarjeta con estado de reserva: `Estado: APROBADO ✅`.
  - Desglose financiero: `Anticipo 20%: $30 USD (Custodia VeneStay)`.
  - Simulador de subida de comprobante en `Mis Viajes` con emisión inmediata de badge verde: `REF: u7MlNGik` + icono de PDF descargado.
- **Copy textual:**
  > *"Al aprobarse, transfieres el 20% en custodia y subes el comprobante en Mis Viajes para recibir tu confirmación oficial."*

#### Macro-Fase 3: Miniatura de Check-in, Llaves y Saldo del 80%
- **Componente Visual:**
  - Mini-tarjeta con ilustración vectorial o icono dorado de llave `🔑` y casa `🏠`.
  - Badge de seguridad: `Verificación Presencial de Servicios (Luz, Agua, A/A)`.
  - Recibo de saldo: `Saldo restante (80%) pagado al anfitrión contra entrega de llaves`.
- **Copy textual:**
  > *"Pagas el 80% restante en persona el día de tu llegada, solo tras verificar que la casa está impecable y recibir tus llaves."*

---

## 3. Plan de Implementación

### Fase A: Prototipo Interactivo Aislado (Demo HTML)
- Archivo objetivo: `public/assistant_visual_steps_demo.html`.
- Permitirá validar visualmente y en el navegador:
  1. La fidelidad estética y fluidez de los 3 Micro-Mockups CSS.
  2. La transición táctil de botones (`[1/3 Siguiente]`, `[2/3 Siguiente]`, `[3/3 Final]`).
  3. El responsive design exacto en pantallas móviles (375px) y escritorio.

### Fase B: Integración en el Asistente de Producción
- Archivos objetivo:
  - `src/features/assistant/components/InteractiveStepMockup.tsx`: Componente modular React con los 3 micro-mockups.
  - `src/features/assistant/services/chatAssistantEngine.ts`: Máquina de estados navegable (`guide_step_1`, `guide_step_2`, `guide_step_3`).
  - `src/features/assistant/components/FloatingAssistantWidget.tsx`: Renderizado condicional del mockup dentro de la burbuja del bot.

### Fase C: Verificación Automatizada (Playwright E2E & Vitest)
- Pruebas unitarias en Vitest para las transiciones de estado de la guía paso a paso.
- Suite E2E de Playwright navegando los 3 pasos en el navegador real.

---

## 4. Desglose de Tareas (Task Breakdown)

- [ ] **TASK-01:** Crear el prototipo visual `public/assistant_visual_steps_demo.html` con Tailwind CSS y animación CSS nativa.
- [ ] **TASK-02:** Diseñar el componente modular `src/features/assistant/components/InteractiveStepMockup.tsx`.
- [ ] **TASK-03:** Añadir los estados `guide_step_1`, `guide_step_2`, `guide_step_3` en `chatAssistantEngine.ts`.
- [ ] **TASK-04:** Conectar los Quick Replies de avance (`w_guide_next_2`, `w_guide_next_3`, `w_guide_prev_1`, etc.).
- [ ] **TASK-05:** Validar compilación (`tsc --noEmit`), linteo (`npm run lint`) y pruebas unitarias (`npm run test`).
- [ ] **TASK-06:** Validar suite Playwright E2E `tests/e2e/floating-assistant.spec.ts`.
