# SPEC-ASSISTANT-ONBOARDING-LOW-FRICTION-001: Asistente con Onboarding Asistido y Guía de Reserva 20/80 de Baja Carga Cognitiva

> **Estado:** ESPECIFICACIÓN TÉCNICA APROBADA · EN IMPLEMENTACIÓN  
> **Fecha:** 2026-10-11  
> **Módulo:** Asistente VeneStay Flotante & Home Concierge  
> **Sprint:** S05  
> **Autor:** Antigravity VeneStay Core Team  

---

## 1. Contexto y Justificación UX (Venezuela-First)

En Venezuela, el 90% de los usuarios gestiona alquileres vacacionales de manera manual (vía WhatsApp o Instagram) y no está habituado a la lógica de plataformas como Airbnb o Booking. Esto produce fricciones frecuentes:
1. **Temor a cobros prematuros o tarjetas de crédito:** Temen que registrarse o enviar una solicitud les cobre de inmediato o les exija tarjetas internacionales.
2. **Confusión sobre el inicio de sesión / creación de cuenta:** Olvido o resistencia a contraseñas complejas.
3. **Incertidumbre sobre los servicios del inmueble (electricidad y agua):** Necesidad de verificar presencialmente el confort antes de liquidar el saldo total.

Esta especificación resuelve estos puntos proveyendo:
1. **Módulo Independiente de Acceso en 1 Toque (`menu_auth_help`):** Explicación cálida de que solo se requiere Google o correo en 1 clic, sin tarjetas ni cobros para ingresar, con disparador directo al modal de autenticación.
2. **Guía de Reserva Didáctica en 4 Micro-Pasos (`guide_step_1` a `guide_step_4`):**
   - **Paso 1:** Solicitud 100% gratuita ($0 hoy, 24h para respuesta del anfitrión).
   - **Paso 2:** Perfil seguro en 1 clic (para que el anfitrión te conozca, sin tarjetas).
   - **Paso 3:** Anticipo del 20% en custodia protegida VeneStay (Pago Móvil, Binance USDT, Zelle) y emisión de código REF oficial.
   - **Paso 4:** Saldo del 80% liquidado en persona contra entrega de llaves tras verificar servicios (luz continua y agua).

---

## 2. Mapa de Estados (Mermaid)

```mermaid
graph TD
    A[Menú Principal del Asistente] --> B[🔑 ¿Cómo entro o creo mi cuenta?]
    A --> C[📖 ¿Cómo reservar paso a paso?]
    A --> D[⚡ Alojamientos con Planta y Agua]
    A --> E[💬 Hablar con un Asesor WhatsApp]

    subgraph Módulo Independiente: Acceso en 1 Clic
        B --> B1[Explicación: Cero tarjetas ni contraseñas difíciles]
        B1 --> B2[Micro-Mockup: Acceso con Google / Correo]
        B2 --> B3[Acción: Abrir modal de autenticación o WhatsApp]
    end

    subgraph Guía Didáctica 20/80 (4 Pasos)
        C --> C1[Paso 1: Solicitud $0 Hoy]
        C1 -->|Siguiente Paso| C2[Paso 2: Perfil Seguro en 1 Clic]
        C2 -->|Siguiente Paso| C3[Paso 3: Anticipo 20% en Custodia]
        C3 -->|Siguiente Paso| C4[Paso 4: Saldo 80% y Llaves al Llegar]
        C4 --> C5[Catálogo de Alojamientos / Asesor WA]
    end
```

---

## 3. Especificación de Componentes

### 3.1 `src/features/assistant/components/InteractiveStepMockup.tsx`
Componente React que renderiza el micro-mockup CSS animado correspondiente según la propiedad `step`:
- `'auth_help'`: Botón simulado "Continuar con Google", acceso seguro sin tarjeta ni cobro.
- `1`: Calendario con 2 noches seleccionadas, botón "Solicitud $0 Hoy".
- `2`: Perfil verificado con badge "Identidad Segura", sin tarjetas bancarias.
- `3`: Notificación "Aprobado", desglose de anticipo 20% ($30 USD), Pago Móvil / Binance, REF y PDF.
- `4`: Check-in presencial, llave `🔑`, checklist de luz continua y agua, saldo 80% en persona.

### 3.2 `src/features/assistant/services/chatAssistantEngine.ts`
- Actualizar `MAIN_MENU_QUICK_REPLIES` para incluir:
  - `{ key: 'menu_step_by_step', label: '📖 ¿Cómo reservar paso a paso?' }`
  - `{ key: 'menu_auth_help', label: '🔑 ¿Cómo inicio sesión o creo mi cuenta?' }`
- Manejar `menu_auth_help`:
  - Envía mensaje cálido y botón de acción directa `action_open_auth` (`🚀 Iniciar Sesión / Registrarme Ahora`).
- Manejar la guía de 4 pasos con botones de avance y retroceso:
  - `menu_step_by_step` / `w_guide_step_1` -> `w_guide_step_2` -> `w_guide_step_3` -> `w_guide_step_4`.
  - Navegación bidireccional limpia sin pérdida de contexto.

### 3.3 `src/features/assistant/components/FloatingAssistantWidget.tsx`
- Interceptar `action_open_auth` para invocar el disparador del modal de login (`setShowAuthModal(true)` o `openAuthModal()`).
- Renderizar `InteractiveStepMockup` dentro de la burbuja cuando el mensaje tenga la propiedad correspondiente.

---

## 4. Desglose de Tareas

- [x] **TASK-01:** Crear especificación técnica `spec_assistant_onboarding_low_friction_001.md`.
- [ ] **TASK-02:** Actualizar lógica y tipos en `chatAssistantEngine.ts`.
- [ ] **TASK-03:** Crear componente `InteractiveStepMockup.tsx`.
- [ ] **TASK-04:** Conectar en `FloatingAssistantWidget.tsx`.
- [ ] **TASK-05:** Actualizar y ejecutar suite de pruebas en Vitest (`chatAssistantEngine.test.ts`), `tsc --noEmit` y ESLint.
- [ ] **TASK-06:** Validar con Playwright E2E.
