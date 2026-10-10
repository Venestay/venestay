# SPEC-LISTING-SMART-ASSISTANT-001: Asistente Inteligente Interactivo de Listing y Concierge Guiado VeneStay

> **Estado:** APROBADA (En espera de inicio Fase 1)  
> **Fecha:** 2026-09-25  
> **Sprint:** S05  
> **Prioridad:** P1  
> **Metodología:** SDD v4.0 (Spec-Driven Development)  

---

## 1. Visión y Diagnóstico del Problema

### 1.1 Estado Actual
En la ficha del alojamiento (`DirectRequestForm.tsx` dentro de `BookingPanel.tsx`), el usuario encuentra un campo `<textarea>` estático con la etiqueta:
> *"Mensaje al Anfitrión (Mín. 20 caracteres)"*

Este componente genera tres fricciones críticas:
1. **Fricción cognitiva y abandono:** Usuarios que desean reservar pero se bloquean ante el requerimiento de redactar 20 caracteres formales en frío.
2. **Dudas locales sin resolver antes de reservar:** En Venezuela, los viajeros tienen dudas indispensables (planta eléctrica 100%, tanque de agua, normas de invitados, estacionamiento, política 20/80) que hoy no pueden aclarar sin comprometer fechas y emitir una solicitud formal de reserva.
3. **Desasistencia:** La interfaz se siente transaccional y rígida en lugar de transmitir la calidez y seguridad de un Concierge de hospitalidad.

### 1.2 Objetivo
Reemplazar el cajón de mensaje tradicional por un **Asistente Inteligente Guiado** (inspirado en la agilidad y efectividad del Bot de WhatsApp de VeneStay):
- Resuelve al instante dudas clave de la propiedad con datos reales de Firestore.
- Explica el flujo de alquiler sin tecnicismos en 3 pasos simples.
- Ofrece un **Generador de Presentación Inteligente en 2 clics** (motivo + acompañantes) que auto-redacta un mensaje cálido de >45 caracteres editable por el huésped.
- Operación 100% libre sin login para interactuar y consultar, solicitando autenticación únicamente al momento de confirmar el envío de la reserva sin perder datos.
- Desacople modular para extender este concierge al `Home` en la Fase 3.

---

## 2. Plan Maestro de Fases y Testing

```
┌────────────────────────────────────────────────────────────────────────┐
│               PLAN MAESTRO POR FASES (SPEC-LISTING-SMART-ASSISTANT-001)│
├────────────────────────────────────────────────────────────────────────┤
│ 🔹 FASE 1: Motor de Respuestas y Generador de Mensaje (Core Engine)    │
│    • Lógica pura desacoplada: listingAssistantEngine.ts                │
│    • Mapeo dinámico de comodidades y reglas reales de Firestore.       │
│    • Suite de Tests Unitarios: Vitest (100% pass).                     │
├────────────────────────────────────────────────────────────────────────┤
│ 🔹 FASE 2: UI en Listing (ListingAssistantCard & DirectRequestForm)    │
│    • Componente interactivo ListingAssistantCard.tsx                   │
│    • Reemplazo del textarea frío en DirectRequestForm.tsx.             │
│    • Modo Asistente (Pills + Respuestas) ↔ Modo Mensaje Editado.       │
│    • Suite de Pruebas E2E: Playwright (listing-assistant.spec.ts).    │
├────────────────────────────────────────────────────────────────────────┤
│ 🔹 FASE 3: Concierge Guiado en Home (HomeConciergeModal / Floating)    │
│    • Preguntas frecuentes generales (VeneStay, 20/80, USDT/VES, zonas) │
│    • Componente flotante / accesible en Home.tsx.                      │
│    • Pruebas de integración visual y E2E.                             │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Especificación Detallada por Fases

---

### 🔹 FASE 1: Motor del Asistente y Generador de Mensaje (Core Engine)

#### 3.1.1 Archivos a Implementar
- `src/features/listings/utils/listingAssistantEngine.ts` (Nuevo)
- `src/features/listings/utils/__tests__/listingAssistantEngine.test.ts` (Nuevo)

#### 3.1.2 Especificación de Tipos y Métodos
```typescript
export type AssistantTopic = 'power' | 'water' | 'parking' | 'rules' | 'process' | 'payment';

export type TripReason = 'vacation' | 'work' | 'family' | 'event' | 'rest';
export type CompanionType = 'solo' | 'couple' | 'friends' | 'family';

export interface AssistantAnswer {
  topic: AssistantTopic;
  title: string;
  badge: string;
  text: string;
  highlight?: string;
}

export function getListingAssistantAnswer(listing: Listing, topic: AssistantTopic): AssistantAnswer;
export function buildGuestPresentation(params: {
  tripReason: TripReason;
  companions: CompanionType;
  listingTitle?: string;
  startDate?: Date | null;
  endDate?: Date | null;
}): string;
```

#### 3.1.3 Lógica de Detección de Comodidades
1. **`power` (Planta Eléctrica):**
   - Inspecciona `listing.amenities` buscando: `planta eléctrica`, `generador`, `electricidad continua`.
   - Si existe: *"✅ Este alojamiento cuenta con planta eléctrica para garantizar tu confort continuo."*
   - Si no está explícito: *"ℹ️ El anfitrión no ha registrado planta eléctrica propia. Te recomendamos consultar detalles adicionales al confirmar la reserva."*
2. **`water` (Tanque de Agua / Pozo):**
   - Inspecciona `tanque`, `pozo`, `agua constante`.
   - Responde con el estatus de reserva de agua del inmueble.
3. **`process` (¿Cómo alquilar?):**
   - Paso 1: Selecciona fechas y viajeros.
   - Paso 2: Envía la solicitud (sin pagos inmediatos).
   - Paso 3: El anfitrión aprueba en <24h y abonas solo el 20% en custodia protegida VeneStay.
4. **`payment` (Modelo 20/80):**
   - Detalla que el 20% es el anticipo de reserva protegido y el 80% restante se paga al llegar al alojamiento.

#### 3.1.4 Criterio de Aceptación y Testing Fase 1
- **Test Runner:** `npx vitest run src/features/listings/utils/__tests__/listingAssistantEngine.test.ts`
- **Casos de prueba obligatorios:**
  1. `buildGuestPresentation` debe generar un string de longitud >= 40 caracteres para cualquier combinación de motivo y acompañantes (superando con holgura el mínimo de 20).
  2. `getListingAssistantAnswer` con `power` debe retornar afirmativo cuando el listado incluya amenidades afines.
  3. `getListingAssistantAnswer` con `rules` debe respetar `listing.houseRules` o fallback seguro.
  4. 0 errores en compilación TypeScript (`tsc --noEmit`).

---

### 🔹 FASE 2: Interfaz en Listing (`ListingAssistantCard.tsx` & `DirectRequestForm.tsx`)

#### 3.2.1 Archivos a Implementar / Modificar
- `src/features/listings/components/ListingAssistantCard.tsx` (Nuevo)
- `src/features/listings/components/DirectRequestForm.tsx` (Modificación)
- `tests/e2e/listing-assistant.spec.ts` (Nuevo)

#### 3.2.2 Diseño de Componente `ListingAssistantCard` (Wizard Conversacional por 3 Fases)
1. **Encabezado Concierge:**
   - Avatar Concierge VeneStay con halo dorado/azul.
   - Indicador de estado: punto verde parpadeante `En línea · Respuestas inmediatas`.
   - Copy de cabecera: *"Asistente VeneStay · Te ayudo a preparar tu solicitud"*.
2. **Barra de Acciones Enfocada (2 Acciones Únicas):**
   - `✍️ Preparar mi mensaje (Paso a paso)` (Botón principal destacado dorado).
   - `🔑 ¿Cómo alquilar & 20%?` (Botón secundario de ayuda que despliega explicación concisa del flujo gratuito + custodia 20% + saldo 80% al llegar).
   - *Nota de diseño:* Se eliminan los botones redundantes anteriores para evitar sobrecarga visual.
3. **Flujo Wizard Asistido por 3 Fases (Estilo Bot de WhatsApp):**
   - **Fase 1 (Motivo):** Pregunta *"¿Cuál es el motivo principal de tu estadía?"* con opciones táctiles (`🏖️ Vacaciones`, `💼 Trabajo`, `👨‍👩‍👧 Familiar`, `💆 Relax`). Al seleccionar avanza al paso 2.
   - **Fase 2 (Acompañantes & Capacidad):** Pregunta *"¿Quiénes te acompañan?"* adaptada a la capacidad del listing (`1 a maxGuests`):
     - Opciones: `1 Viajero (Solo)`, `2 Viajeros (En pareja)`, `3-4 Viajeros (Familia)`, `5-6 Viajeros (Grupo)`.
     - **Auto-sincronización:** Al elegir, actualiza automáticamente el contador de huéspedes superior de la tarjeta.
     - Botón de retroceso para volver al paso 1. Al seleccionar avanza al paso 3.
   - **Fase 3 (Fechas y Sugerencias):** Pregunta *"¿Para qué fechas estás planificando tu llegada?"*
     - Opciones: `📅 Este fin de semana`, `📅 Próxima semana`, `📅 Próximo mes`, `🗓️ Elegiré arriba`.
     - **Auto-selección:** Al elegir una sugerencia, se autoseleccionan las fechas en el calendario superior de la tarjeta y se recalcula el desglose financiero en tiempo real.
4. **Caja de Mensaje Editado:**
   - Inyección automática del mensaje formal y cálido compilado con las 3 respuestas (>50 caracteres).
   - Contador dinámico en verde (`Válido ✅`).
   - El huésped puede editarlo libremente, añadir notas o pulsar *"Limpiar mensaje"*.

#### 3.2.3 Manejo de Sesión (Auth Frictionless)
- El usuario puede interactuar con el bot, consultar la ayuda y autoseleccionar fechas y huéspedes sin haber iniciado sesión.
- Al hacer clic en *"Solicitar Reserva de forma segura"*, si `user === null`:
  - Se ejecuta `onOpenAuth('login')`.
  - El estado local del mensaje, fechas y huéspedes **permanece intacto** en la memoria del formulario para que al loguearse se concrete la solicitud en 1 solo clic.

#### 3.2.4 Criterio de Aceptación y Testing Fase 2
- **Linter & Types:** `npm run lint` sin errores ni warnings críticos.
- **E2E Playwright (`tests/e2e/listing-assistant.spec.ts`):**
  1. Carga de `/listing/:id`.
  2. Verificación de renderizado de `ListingAssistantCard` con sus dos acciones principales.
  3. Clic en `🔑 ¿Cómo alquilar & 20%?`: despliega la explicación clara del modelo 20/80.
  4. Clic en `✍️ Preparar mi mensaje`:
     - Paso 1: clic en motivo -> avanza al Paso 2.
     - Paso 2: clic en acompañantes -> auto-sincroniza el contador de huéspedes de arriba y avanza al Paso 3.
     - Paso 3: clic en sugerencia de fechas -> auto-selecciona fechas arriba, recalcula precios y genera el texto final.
  5. Verificación de que el textarea contiene el texto generado (>20 caracteres), el estado de validación es verde y el botón de submit queda listo.

---

### 🔹 FASE 3: Concierge Guía en Home (`HomeConciergeModal.tsx`)

#### 3.3.1 Archivos a Implementar / Modificar
- `src/features/home/components/HomeConciergeModal.tsx` (Nuevo)
- `src/pages/Home.tsx` (Modificación)
- `tests/e2e/home-concierge.spec.ts` (Nuevo)

#### 3.3.2 Funcionalidad del Concierge en Home
- Diseñado para usuarios nuevos que aterrizan en la plataforma y tienen dudas generales de funcionamiento:
  - *"¿Qué es VeneStay y cómo me protege?"*
  - *"¿Cómo funciona el pago 20/80?"*
  - *"¿Qué métodos de pago puedo usar (USDT, Pago Móvil, Zelle, Efectivo)?"*
  - *"¿Dónde están ubicadas las propiedades?"*
  - *"¿Cómo hablar con un asesor humano en WhatsApp?"*
- Interfaz modal elegante / Drawer lateral con diseño oscuro/dorado de VeneStay.

#### 3.3.3 Testing Fase 3
- Suite Playwright verificando apertura, interacción con las categorías de ayuda y cierre sin afectar el renderizado de los listings en el Home.

---

## 4. Matriz de QA Gates

| Puerta | Comando | Criterio de Éxito |
| :--- | :--- | :--- |
| **G1: Tipado y Linting** | `npm run lint` | 0 errores TypeScript (`tsc --noEmit`), 0 errores ESLint. |
| **G2: Tests Unitarios** | `npx vitest run src/features/listings/utils/__tests__/listingAssistantEngine.test.ts` | 100% de tests unitarios pasando. |
| **G3: Tests E2E** | `npx playwright test tests/e2e/listing-assistant.spec.ts` | Flujo de asistencia y generación de mensaje verificado en Chromium. |
| **G4: Inspección Visual** | Verificación en `localhost:3000` | UI responsiva y armónica en viewport móvil y desktop. |

---

## 5. Control de Cambios y Gobernanza

- **Push a remotos:** Prohibido hasta autorización explícita del usuario.
- **Ejecución:** Se implementará fase por fase. Al terminar cada fase se presentará el reporte de testing antes de iniciar la siguiente.

---

## 6. Roadmap Futuro (Siguiente Sprint): Automatización Post-Aprobación y Cierre de Reserva

Para el siguiente sprint, se planifica evolucionar el Asistente VeneStay hacia un flujo de **Comercio Conversacional Integral**:
1. **Fase A · Notificación y Subida de Comprobante:**  
   Una vez que el anfitrión aprueba la solicitud (`status: PENDING_PAYMENT`), el asistente guía al huésped para seleccionar su método (Binance USDT, Pago Móvil, etc.) y cargar su comprobante de pago del 20% de forma asistida directamente en el chat/asistente.
2. **Fase B · Confirmación y Entrega de PDF:**  
   Al verificarse el comprobante, el asistente emite el código de confirmación final `REF: VEN-XXXXXX`, desbloquea la dirección exacta y teléfono del anfitrión, y despacha automáticamente el PDF oficial de la reserva adjunto a su correo electrónico.
