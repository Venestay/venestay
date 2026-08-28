# SPEC-WHATSAPP-BOT-INTERACTIVE-003: Integración de Botones Interactivos Nativos (Twilio Content API) con Fallback Resiliente

## Metadatos
- **ID:** `SPEC-WHATSAPP-BOT-INTERACTIVE-003`
- **Módulo:** WhatsApp Chatbot Assistant (`functions/src/whatsapp/`)
- **Sprint:** S05 — Admin Tools & Maintenance
- **Prioridad:** P1 (Alta)
- **Estado:** ✅ IMPLEMENTED — 2026-08-27
- **Dependencias:** `SPEC-WHATSAPP-BOT-001`, `SPEC-WHATSAPP-BOT-WIZARD-002`

---

## 1. Descripción del Problema & Contexto
Actualmente, el bot de WhatsApp en producción responde mediante el protocolo TwiML síncrono estándar (`<MessagingResponse><Message>...</Message></MessagingResponse>`). Aunque el motor de la máquina de estados y el simulador web (`whatsapp_bot_demo.html`) manejan botones de 4 pasos, **Meta (WhatsApp) en dispositivos móviles solo dibuja botones clicables nativos (`Quick Reply Buttons` o `List Messages`) cuando el mensaje se envía utilizando la Twilio Content API con plantillas interactivas aprobadas**.

Cuando no se utiliza la Content API, WhatsApp muestra el mensaje en formato de texto plano con emojis numerados. Para brindar una experiencia premium donde el usuario pueda presionar botones sin tipear, se requiere implementar el despacho asíncrono mediante el SDK de Twilio con soporte para componentes interactivos y un fallback automático garantizado.

---

## 2. Arquitectura & Diseño Técnico

### 2.1 Componentes Interactivos de WhatsApp vs Límite de Opciones

| Paso del Flujo | Componente de WhatsApp | Número de Opciones | Motivo Técnico |
| :--- | :--- | :--- | :--- |
| **Menú Principal (Home)** | `twilio/quick-reply` | 3 botones | `Disponibilidad`, `Mi Reserva`, `Asesor` (Respeta el límite máx de 3 de Meta). |
| **Paso 1: Fechas de Estadía** | `twilio/list-picker` (Menú desplegable) | 4 opciones | Meta prohíbe >3 botones en `quick-reply`. `list-picker` soporta hasta 10 opciones de forma elegante. |
| **Paso 2: Capacidad** | `twilio/quick-reply` | 3 botones | `1 a 2`, `3 a 4`, `5 a 8` personas (3 botones). |
| **Paso 3: Rango de Precios** | `twilio/quick-reply` | 2 botones | Opción 1 vs Opción 2 según la capacidad seleccionada. |
| **Paso 4: Ficha y URL** | `twilio/card` o `twilio/quick-reply` | 2 botones | `Nueva Consulta`, `Menú Principal` + Deep Link a la propiedad. |

---

### 2.2 Flujo de Despacho Dual con Fallback Automático

```mermaid
sequenceDiagram
    autonumber
    actor User as Huésped (WhatsApp)
    participant WH as Webhook (Cloud Function)
    participant SM as State Machine (handler.ts)
    participant Twilio as Twilio REST API
    participant DB as Firestore (Sessions & Listings)

    User->>WH: Envía mensaje / Pulsa botón
    WH->>SM: Procesa Body / ButtonPayload / ListId
    SM->>DB: Consulta sesión, listings o reservas
    SM-->>WH: Retorna BotStepResponse (contentSid, variables, fallbackText)
    
    alt Content API Habilitada (ContentSid configurado)
        WH->>Twilio: client.messages.create({ to, from, contentSid, contentVariables })
        Twilio-->>User: Mensaje Interactivo (Botones / Lista)
    else Fallback / Error en Content API
        WH-->>User: TwiML <MessagingResponse> con Texto Numerado Enriquecido
    end
```

---

### 2.3 Estructura de Datos en `types.ts`

Extensión de `BotStepResponse` para soportar tanto interactividad nativa como texto de respaldo:

```typescript
export interface BotInteractiveConfig {
  contentSid?: string;
  contentVariables?: Record<string, string>;
  interactiveType?: 'quick-reply' | 'list-picker' | 'card';
  buttons?: Array<{ id: string; title: string }>;
  listSections?: Array<{
    title: string;
    rows: Array<{ id: string; title: string; description?: string }>;
  }>;
}

export interface BotStepResponse {
  nextStep: WhatsAppStep;
  textMessage: string; // Mensaje de fallback y visualización
  mediaUrl?: string;
  interactive?: BotInteractiveConfig;
}
```

---

### 2.4 Manejo en el Webhook (`webhook.ts`)

1. Al recibir la petición POST de Twilio, se extrae el contenido proveniente de:
   - `req.body.Body` (texto escrito)
   - `req.body.ButtonPayload` (clic en botón Quick Reply)
   - `req.body.ListId` (selección en List Picker)
2. Si la respuesta contiene `interactive.contentSid` y las credenciales de Twilio están configuradas, se envía asíncronamente con `twilioClient.messages.create(...)` y se responde `200 OK` vacío (`<Response/>`).
3. Si ocurre algún error en la llamada REST a Twilio o no hay `contentSid` definido para ese paso, se responde inmediatamente con el TwiML síncrono `<MessagingResponse><Message>${textMessage}</Message></MessagingResponse>`.

---

## 3. Criterios de Aceptación (QA Gates)

- [ ] **CA-1: Soporte de Input Híbrido**: El webhook debe procesar idénticamente `ButtonPayload`, `ListId` o `Body` de texto libre sin romper la máquina de estados.
- [ ] **CA-2: Envío de Quick Replies en Menú Principal**: Cuando se dispare el menú principal, debe configurar los 3 botones interactivos (`Disponibilidad`, `Mi Reserva`, `Asesor`).
- [ ] **CA-3: Envío de List Picker en Paso 1 (Fechas)**: El Paso 1 debe estructurarse como un menú de lista con las 4 opciones de fecha para cumplir la norma de Meta (≤10 items).
- [ ] **CA-4: Fallback Garantizado**: Si Twilio REST API rechaza una petición o no se encuentra el ContentSid, el webhook debe responder con el texto formateado en menos de 2 segundos sin errores 500.
- [ ] **CA-5: Integridad de Suites de Prueba**: Todas las suites en `functions/scripts/` deben pasar al 100%.
- [ ] **CA-6: Verificación de Tipos y Linter**: `npx tsc --noEmit` y `npm run lint` deben finalizar con 0 errores.

---

## 4. Plan de Implementación

1. **Fase 1 (Tipos & Arquitectura)**: Actualizar `types.ts` con `BotInteractiveConfig`.
2. **Fase 2 (Mensajes & Configuración Interactiva)**: Crear generador de estructuras interactivas en `functions/src/whatsapp/interactive.ts` y vincular en `handler.ts`.
3. **Fase 3 (Webhook Dispatcher)**: Actualizar `functions/src/whatsapp/webhook.ts` para soportar despacho dual (Twilio REST + Fallback TwiML).
4. **Fase 4 (Pruebas Automatizadas)**: Actualizar scripts en `functions/scripts/` para validar el despacho interactivo y el mecanismo de fallback.
5. **Fase 5 (Build & Deploy)**: Compilar y redesplegar `whatsappWebhook` en Firebase.
