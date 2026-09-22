# Guía de Implementación: WhatsApp Flows con Datepicker (Producción)

> **Documento:** Guía Oficial de Arquitectura e Implementación  
> **Proyecto:** VeneStay — Plataforma de Hospedaje en Lechería, Anzoátegui  
> **Tecnologías:** Meta WhatsApp Cloud API / Flows v5.0 • Twilio Content API • Firebase Cloud Functions  
> **Fecha:** Septiembre 2026  

---

## 1. Arquitectura de Integración End-to-End

El componente interactivo de selector de fechas nativo utiliza **WhatsApp Flows**, la tecnología oficial de Meta para formularios y pantallas interactivas dentro de WhatsApp.

```
┌─────────────────────────────────────────────────────────────────────────────────────────────┐
│ 1. Usuario en WhatsApp                                                                      │
│    Toca el botón: "🗓️ Abrir Calendario"                                                     │
└──────────────────────────────────────────────┬──────────────────────────────────────────────┘
                                               │
                                               ▼
┌─────────────────────────────────────────────────────────────────────────────────────────────┐
│ 2. Meta WhatsApp Client (iOS / Android)                                                     │
│    Despliega ventana nativa (Bottom Sheet) con Flow v5.0 (DatePicker Check-in y Check-out) │
│    El usuario elige las fechas y pulsa "Confirmar Fechas 🚀"                                │
└──────────────────────────────────────────────┬──────────────────────────────────────────────┘
                                               │
                                               ▼
┌─────────────────────────────────────────────────────────────────────────────────────────────┐
│ 3. Twilio WhatsApp Gateway                                                                  │
│    Recibe el evento interactivo con el JSON de respuesta del Flow                           │
│    Reenvía vía Webhook POST a Firebase Cloud Functions                                      │
└──────────────────────────────────────────────┬──────────────────────────────────────────────┘
                                               │
                                               ▼
┌─────────────────────────────────────────────────────────────────────────────────────────────┐
│ 4. Firebase Cloud Function (`whatsappWebhook`)                                              │
│    Lee { check_in, check_out }, calcula noches, actualiza sesión en Firestore               │
│    y responde con el Paso 2 (Huéspedes) o Paso 4 (Ficha de Inmueble)                        │
└─────────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Paso 1: Configuración en Meta Business Suite

1. Iniciar sesión en el portal de empresas: [business.facebook.com](https://business.facebook.com/).
2. Ir a **Todas las herramientas** (All Tools) ➔ **WhatsApp Manager** (Administrador de WhatsApp).
3. Seleccionar la cuenta de WhatsApp Business (WABA) de VeneStay conectada a Twilio.
4. En el menú de navegación izquierdo, seleccionar **Flows** (Flujos).
5. Hacer clic en el botón azul **Create Flow** (Crear Flujo).
   - **Flow Name:** `venestay_date_picker`
   - **Category:** `Customer Support` o `Lead Generation`

---

## 3. Paso 2: Creación del Flow en JSON v5.0

En la esquina superior derecha del editor de Meta, cambiar de vista visual a **JSON Editor**. Reemplazar todo el contenido con la siguiente definición oficial:

```json
{
  "version": "5.0",
  "screens": [
    {
      "id": "DATE_SELECTION",
      "title": "Fechas de Hospedaje",
      "data": {},
      "layout": {
        "type": "SingleColumnLayout",
        "children": [
          {
            "type": "TextHeading",
            "text": "Alojamientos en Lechería"
          },
          {
            "type": "TextCaption",
            "text": "Elige tus fechas de llegada y salida para consultar disponibilidad en tiempo real:"
          },
          {
            "type": "DatePicker",
            "name": "check_in_date",
            "label": "Fecha de Llegada (Check-in)",
            "min-date": "today"
          },
          {
            "type": "DatePicker",
            "name": "check_out_date",
            "label": "Fecha de Salida (Check-out)",
            "min-date": "today"
          },
          {
            "type": "Footer",
            "label": "Confirmar Fechas 🚀",
            "on-click-action": {
              "name": "complete",
              "payload": {
                "check_in": "${form.check_in_date}",
                "check_out": "${form.check_out_date}"
              }
            }
          }
        ]
      }
    }
  ]
}
```

### Pruebas y Publicación en Meta:
1. **Prueba Interactiva en Móvil:** Presionar el botón **Preview / Test** en Meta. Ingresar el número telefónico personal del administrador para recibir el flujo en WhatsApp y validar el selector de fecha del sistema operativo.
2. **Publicar:** Presionar el botón **Publish**.
3. **Copiar Flow ID:** Meta cambiará el estado de `DRAFT` a `PUBLISHED` y asignará un identificador numérico único:
   ```text
   FLOW_ID = 109283746192834 (Ejemplo numérico)
   ```

---

## 4. Paso 3: Vinculación en Twilio Content Template Builder

1. Ingresar a **Twilio Console** ➔ **Messaging** ➔ **Content Template Builder**.
2. Hacer clic en **Create new template**.
3. Completar los campos requeridos:
   - **Template Name:** `venestay_flows_calendar`
   - **Template Type:** Seleccionar **WhatsApp Flow**.
   - **Language:** Spanish (`es`).
4. En el diseñador del mensaje:
   - **Body:**
     ```text
     ¡Perfecto! 🗓️ Elige tus fechas de llegada y salida en Lechería para verificar disponibilidad y cotizar en tiempo real:
     ```
   - **Button Label:** `🗓️ Abrir Calendario`
   - **Flow ID:** Pegar el `FLOW_ID` obtenido en el Paso 2.
   - **Initial Screen:** `DATE_SELECTION`
5. Guardar la plantilla y enviarla para aprobación en Meta (proceso automatizado vía Twilio que toma entre 1 a 5 minutos).
6. Al ser aprobada, Twilio generará el **Content SID**:
   ```text
   CONTENT_SID = HX635c1d9532370cadc195f8064a0c9c84
   ```

---

## 5. Paso 4: Integración en Firebase Cloud Functions Backend

### A. Registro del Content SID en `functions/src/whatsapp/interactive.ts`

```typescript
export const CONTENT_SIDS = {
  MAIN_MENU: 'HX9141115a0a1e7141aad23e26df022d80',
  FLOW_CALENDAR: 'HX635c1d9532370cadc195f8064a0c9c84', // SID del Flow con Datepicker
  CAPACITY: 'HX8f98760118b80a4ac932672a1d9c4bc4',
  PRICE_1_2: 'HX7d1788ba93bf2d43fc39fcb90ed225ad',
  PRICE_3_4: 'HXc938dd6c0c4b810a66c354dee595b578',
  PRICE_5_8: 'HX22c5bc78339365e53d8d26be2f9fe656',
  RESULT: 'HX616d60b5aab191c6d778b40267b2e170'
};
```

### B. Envío del Flow desde el Bot

```typescript
// Enviar el Flow al usuario cuando selecciona "1. Consultar Disponibilidad"
await sendTwilioTemplate(fromPhone, CONTENT_SIDS.FLOW_CALENDAR, {
  flow_token: sessionId,
  flow_action_payload: { screen: 'DATE_SELECTION' }
});
```

### C. Procesamiento de la Respuesta en el Webhook (`functions/src/whatsapp/conversation.ts`)

Cuando el usuario selecciona las fechas en el Flow y pulsa "Confirmar Fechas", Twilio envía un webhook entrante con el objeto de datos:

```typescript
// Detectar si el mensaje entrante es una respuesta de WhatsApp Flow
if (req.body.ButtonPayload || req.body.InteractivePayload) {
  const payloadStr = req.body.ButtonPayload || req.body.InteractivePayload;
  try {
    const flowData = JSON.parse(payloadStr);
    
    if (flowData.check_in && flowData.check_out) {
      const checkIn = new Date(flowData.check_in);
      const checkOut = new Date(flowData.check_out);
      const nights = Math.ceil((checkOut.getTime() - checkIn.getTime()) / (1000 * 60 * 60 * 24));

      // Guardar en Firestore session
      await sessionRef.update({
        'criteria.checkIn': flowData.check_in,
        'criteria.checkOut': flowData.check_out,
        'criteria.nights': nights,
        currentStep: 'STEP_2_CAPACITY'
      });

      // Avanzar al Paso 2 (Capacidad de Huéspedes)
      return sendCapacityPrompt(fromPhone);
    }
  } catch (err) {
    logger.warn('No es un JSON de Flow, procesando como texto plano');
  }
}
```

---

## 6. Comportamiento de Contingencia (Fallback)

1. **WhatsApp Web Antiguo o Móviles No Soportados:**  
   Si el cliente tiene una versión de WhatsApp que no soporta Flows nativos, Meta automáticamente renderiza un botón con enlace web seguro oficial (`https://wa.me/flows/...`) que abre la misma pantalla en el navegador móvil sin error.
2. **Fallback por Texto Directo:**  
   El webhook mantiene la capacidad de interpretar fechas escritas por el usuario (ej: *"del 18 al 21 de septiembre"* o *"3 noches"*).

---

## 7. Checklist de Verificación para Producción

- [ ] Cuenta WABA verificada en Meta Business Manager.
- [ ] Flow `venestay_date_picker` en estado `PUBLISHED` en Meta.
- [ ] Plantilla `venestay_flows_calendar` en estado `Approved` en Twilio Console.
- [ ] Content SID registrado en `interactive.ts`.
- [ ] Webhook de Firebase compilado y desplegado con soporte para `flowData.check_in`.
- [ ] Prueba End-to-End completada desde un teléfono físico.
