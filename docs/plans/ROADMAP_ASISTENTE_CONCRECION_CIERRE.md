# ROADMAP PRÓXIMO SPRINT: ASISTENTE DE CONCRECIÓN Y CIERRE DE RESERVA

> **Documento:** Roadmap Técnico y de Producto  
> **Sprint Objetivo:** S06  
> **Proyecto:** VeneStay (Alquileres Vacacionales en Lechería, Venezuela)  
> **Módulo:** Evolución Conversacional del Asistente VeneStay (Comercio Integral)  
> **Metodología:** SDD v4.0 (Spec-Driven Development)  

---

## 1. Visión y Propósito del Roadmap

En el Sprint S05 se implementó exitosamente el **Asistente VeneStay** en la ficha del alojamiento y en el Home, eliminando la fricción de entrada y guiando al huésped para solicitar su reserva en 3 pasos simples.

El objetivo del **Sprint S06** es completar el ciclo de conversión: **transformar el Asistente en el canal central donde el huésped concreta, paga el 20% de anticipo y recibe sus credenciales oficiales de estadía**, sin tener que navegar por pantallas confusas o formularios desasistidos.

---

## 2. Flujo Integral por Fases del Huésped

```
┌────────────────────────────────────────────────────────────────────────┐
│         CICLO DE CONCRECIÓN CONVERSACIONAL (SPRINT S06)                │
├────────────────────────────────────────────────────────────────────────┤
│ 🔹 FASE A · Aprobación del Anfitrión y Selección de Método             │
│    • El anfitrión aprueba la solicitud en <24h (status: PENDING_PAYMENT)│
│    • El Asistente despierta proactivamente con copy cálido:           │
│      «¡Buenas noticias! Tu estadía fue aprobada por el anfitrión.»     │
│    • Selector táctil de método: Binance (USDT), Pago Móvil, etc.       │
│    • Despliegue de datos de cuenta / dirección de depósito.            │
├────────────────────────────────────────────────────────────────────────┤
│ 🔹 FASE B · Carga Guiada del Comprobante (Voucher 20%)                 │
│    • El huésped adjunta su comprobante directamente en el Asistente.   │
│    • Previsualización inmediata de imagen/PDF y número de referencia.  │
│    • Subida a Firebase Storage (subcolección bookings/:id/payments).   │
│    • Transición automática a status: AWAITING_VERIFICATION.            │
├────────────────────────────────────────────────────────────────────────┤
│ 🔹 FASE C · Confirmación Oficial, PDF por Email y Acceso al Inmueble   │
│    • Emisión del código único: REF: VEN-XXXXXX.                        │
│    • Cloud Function despacha el PDF oficial adjunto al email.          │
│    • El Asistente desbloquea en vivo:                                  │
│      - Dirección exacta y pin de Google Maps.                          │
│      - Teléfono directo y WhatsApp del anfitrión.                      │
│      - Instrucciones de llegada (check-in / cerradura digital).        │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Especificación Detallada de las Fases del Sprint S06

---

### 🔹 FASE A: Notificación de Aprobación y Selección de Método

#### 3.1 Experiencia de Usuario (UX)
1. **Disparador:** El anfitrión presiona "Aprobar Reserva" desde su panel. El documento de reserva cambia a `status: 'PENDING_PAYMENT'`.
2. **Activación del Asistente:** Al ingresar a la web (Home o Mis Viajes), el Asistente saluda con badge dorado:
   > *«¡Tu solicitud para [Título del Listing] fue aprobada! Tienes tus fechas reservadas. Para asegurar tu llegada, abona el 20% de anticipo ($XX USDT / equivalente) antes de que venza el plazo de 24 horas.»*
3. **Selector de Método de Pago:**
   - Botón: `🟡 Binance (USDT)` → Muestra ID de Binance / dirección sin tecnicismos de redes.
   - Botón: `🔵 Pago Móvil / Transferencia` → Muestra banco, cédula/RIF y teléfono del escrow oficial.
   - Botón: `🟢 Zelle / Efectivo` → Muestra instrucciones autorizadas según el inmueble.
   - *(Estricto cumplimiento: Cero mención de tasas BCV ni redes blockchain complejas).*

---

### 🔹 FASE B: Carga Guiada del Comprobante (Voucher 20%)

#### 3.2 Experiencia de Usuario (UX) y Lógica de Archivos
1. **Área de Carga en el Asistente:**
   - Botón táctil: `📎 Adjuntar comprobante de pago`.
   - Soporte para cámara en móvil, galería de fotos o PDF.
   - Campo opcional: *Número de referencia o confirmación (últimos 4-6 dígitos)*.
2. **Validación y Almacenamiento:**
   - Compresión en cliente mediante `browser-image-compression` para garantizar subidas ultrarrápidas incluso con conexiones lentas en Venezuela.
   - Guardado seguro en `storage: payments/{bookingId}/{timestamp}_{filename}`.
   - Creación del registro en Firestore:
     ```typescript
     interface BookingPaymentDoc {
       bookingId: string;
       amount: number;
       currency: 'USDT' | 'VES' | 'USD';
       paymentMethod: 'binance' | 'pago_movil' | 'zelle' | 'cash';
       reference: string;
       voucherUrl: string;
       status: 'PENDING_REVIEW';
       uploadedAt: Timestamp;
     }
     ```
3. **Feedback Inmediato:** El asistente muestra mensaje de tranquilidad:
   > *«Comprobante recibido con éxito ✅. Nuestro equipo y el anfitrión están validando los fondos. Te notificaremos en minutos.»*

---

### 🔹 FASE C: Confirmación Final, Despacho de PDF y Desbloqueo de Acceso

#### 3.3 Experiencia de Usuario (UX) y Backend
1. **Transición a `status: 'CONFIRMED'`:**
   - La verificación (automática o administrativa) confirma la acreditación del 20%.
2. **Generación y Despacho del PDF Adjunto:**
   - Trigger Cloud Function (`functions/src/booking.functions.ts` y plantilla `booking-pdf.ts`).
   - El email enviado al huésped incluye:
     - Asunto: `¡Reserva Confirmada en Lechería! Ref: VEN-XXXXXX`
     - Archivo PDF adjunto de alta fidelidad con: desglose pagado (20%), saldo pendiente al llegar (80%), normas del condominio y comprobante formal.
3. **Desbloqueo en el Asistente:**
   - La tarjeta del Asistente cambia a modo **"Estadía Confirmada"**:
     - Despliega botón: `📍 Ver ubicación exacta en Google Maps`.
     - Despliega botón: `📞 Contactar a tu anfitrión por WhatsApp`.
     - Recordatorio claro: *«Recuerda que el 80% restante ($XX) se cancela directamente al llegar tras recibir las llaves.»*

---

## 4. Componentes y Módulos a Crear / Extender

| Archivo / Módulo | Tipo | Responsabilidad en S06 |
| :--- | :---: | :--- |
| `src/features/bookings/components/AssistantBookingFulfillment.tsx` | Nuevo | Componente conversacional de cobro, subida de voucher y confirmación. |
| `src/features/home/components/HomeAssistantModal.tsx` | Extensión | Reconoce si el usuario autenticado tiene reservas pendientes de pago y prioriza el flujo de concreción. |
| `src/services/payment-voucher.service.ts` | Nuevo | Lógica de compresión de imagen, subida a Firebase Storage y actualización de estados en Firestore. |
| `functions/src/templates/booking-pdf.ts` | Modificación | Asegurar que el PDF adjunto incluya claramente la sección *"INSTRUCCIONES PARA EL PAGO DEL SALDO RESTANTE (80%)"*. |
| `tests/e2e/assistant-booking-fulfillment.spec.ts` | Nuevo | Suite Playwright E2E que valida la subida de comprobante y confirmación. |

---

## 5. Criterios de Aceptación y QA Gates para S06

1. **Gate 1 (UX Frictionless):** El huésped puede completar el pago del 20% y subir su comprobante en menos de 60 segundos dentro del Asistente sin salir a páginas externas.
2. **Gate 2 (Seguridad & Storage):** El archivo del comprobante solo puede ser leído por el huésped, el anfitrión y el administrador según `firestore.rules` y `storage.rules`.
3. **Gate 3 (Garantía de Correo & PDF):** Verificación de que el correo de confirmación llega a la bandeja de entrada con el PDF descargable adjunto.
4. **Gate 4 (Regla de Copy):** Cero mención a tasas BCV; métodos de pago presentados de forma amigable (Binance USDT, Pago Móvil, Zelle/Efectivo).

---

## 6. Gobernanza y Control de Versiones

- Este roadmap queda fijado como la guía oficial para el **Sprint S06**.
- No se iniciará desarrollo de código de S06 hasta la apertura formal del sprint y aprobación de las specs atómicas correspondientes.
