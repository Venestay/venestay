# SPEC-CONVERSION-WHATSAPP-PREFILLED-BRIDGE-001: Puente Web-to-WhatsApp Estructurado con Desglose 20/80 & Reducción de Fricción en Solicitud

> **Estado:** ESPECIFICACIÓN APROBADA · LISTA PARA IMPLEMENTACIÓN  
> **Fecha:** 2026-10-16  
> **Módulo:** Conversión Listings & Puente WhatsApp Asistido  
> **Sprint:** S05  
> **Autor:** Antigravity VeneStay Core Team  

---

## 1. Contexto, Diagnóstico y Justificación de Negocio

### 1.1 El Problema Operativo y de Conversión
1. **Fuga sistemática de la Web a WhatsApp:** Los usuarios visitan la web, exploran alojamientos, pero abandonan el flujo de reserva al llegar al checkout o solicitud de reserva.
2. **Causa raíz en la Web:** En `DirectRequestForm.tsx`, el formulario exige:
   - Inicio de sesión obligatorio (`onOpenAuth('login')`).
   - Nivel de confianza mínimo (`trustScore >= 25%`), bloqueando de entrada a usuarios nuevos.
   - Mensaje manual obligatorio de al menos 20 caracteres.
3. **Sobrecarga de atención 24/7:** Al no poder concretar en la web, los usuarios van a WhatsApp con mensajes vacíos (*"Hola, ¿está disponible?"*), obligando al equipo fundador a preguntar manualmente fechas, número de huéspedes, apartamento de interés y calcular presupuestos a cualquier hora del día y la noche.
4. **Limitación Legal:** La empresa aún no cuenta con registro mercantil definitivo, lo cual impide verificar una cuenta de **Meta WhatsApp Cloud API oficial** (requisito de RIF/incorporación para templates y bots no supervisados), generando riesgo de baneo si se usan APIs no oficiales no controladas.

---

## 2. Solución Estratégica en 2 Frentes

```mermaid
graph TD
    A[Usuario navega Listing en Web] --> B{¿Está logueado?}
    B -->|Sí / Confiado| C[Flujo Nativo: Solicitud $0 Hoy]
    B -->|No / Desconfiado / Prefiere Chat| D[Botón: 'Consultar / Apartar por WhatsApp']
    D --> E[Helper buildWhatsAppBookingUrl]
    E --> F[WhatsApp se abre con Mensaje 100% Pre-Estructurado]
    F --> G[Equipo recibe: Inmueble + Fechas + Personas + Monto 20/80 + Link]
    G --> H[Respuesta en 1 Clic con Atajo /2080 o Datos de Pago Móvil]
```

### 2.1 Frente A: Puente Web-to-WhatsApp Estructurado (Frontend)
- Eliminar el bloqueo forzoso: si el usuario no tiene cuenta o prefiere WhatsApp, la web le ofrece un botón claro y hospitalario: **«Apartar / Consultar por WhatsApp (Datos Listos)»**.
- El enlace genera una URL hacia `wa.me/584248680233` con el mensaje completamente pre-redactado:
  - Título y zona del inmueble.
  - Fechas de Check-in y Check-out (o *"Fechas por coordinar"* si aún no marcó el calendario).
  - Cantidad de huéspedes.
  - Precio total estimado y desglose 20/80 (Anticipo 20% en custodia y saldo 80% en persona).
  - Enlace directo a la propiedad (`window.location.href`).
- Debajo del botón, micro-copy de confianza:
  > *«🔒 Respaldo VeneStay: Apartas con el 20% en custodia y pagas el 80% restante en persona al recibir la llave.»*

### 2.2 Frente B: Playbook Operativo WhatsApp Business (Sin Registro de Empresa)
Permite gestionar la atención 24/7 de forma semi-automatizada usando la app gratuita **WhatsApp Business**:
1. **Mensaje de Ausencia Automático 24/7:** Responde en segundos fuera de horario redirigiendo a la web para agilizar.
2. **Respuestas Rápidas (`/quickreplies`):** Atajos de teclado en el celular para liquidar dudas en 5 segundos (`/2080`, `/pago`, `/servicios`).

---

## 3. Especificación Técnica FSD (Feature-Sliced Design)

### 3.1 Nuevo Helper: `src/features/listings/utils/whatsappBooking.ts`
Función pura con cobertura de pruebas unitarias:

```typescript
export interface WhatsAppBookingParams {
  listingTitle: string;
  listingCity: string;
  listingState?: string;
  listingUrl: string;
  startDate: Date | null;
  endDate: Date | null;
  guestsCount: number;
  totalNights: number;
  totalPrice: number;
  depositAmount: number;
  remainingBalance: number;
  supportPhone?: string; // Por defecto CONTACT_CONFIG.whatsapp.support.display / url
}

export function buildWhatsAppBookingMessage(params: WhatsAppBookingParams): string;
export function buildWhatsAppBookingUrl(params: WhatsAppBookingParams): string;
```

### 3.2 Modificación en `DirectRequestForm.tsx`
- Si `!user`, en lugar de bloquear el formulario con un error rojo o forzar modal intrusivo:
  - Renderizar el botón primario de WhatsApp pre-llenado con estilo corporativo verde/dorado:
    `Apartar por WhatsApp con estos datos (Respaldo 20/80)`
  - Mantener enlace secundario discreto: `O inicia sesión con Google en 1 clic`.
- Aliviar la restricción de Trust Score para consultas preliminares y permitir mensaje opcional.

### 3.3 Modificación en `BookingPanel.tsx`
- En el panel de precio fijo de desktop y en el bottom sheet de mobile, incorporar el botón alternativo de WhatsApp estructurado con las fechas seleccionadas en el calendario.

---

## 4. Playbook de Copys Operativos (WhatsApp Business App)

### 4.1 Mensaje Pre-cargado que recibe el equipo (Generado por la Web)
```text
¡Hola VeneStay! 🇻🇪
Quiero consultar la disponibilidad de este alojamiento:

🏡 *Propiedad:* Apartamento Moderno en Altamira
📍 *Ubicación:* Chacao, Caracas
📅 *Fechas:* 24 oct 2026 → 28 oct 2026 (4 noches)
👥 *Huéspedes:* 2 personas
💰 *Total Estadía:* $240
🛡️ *Esquema 20/80:*
   • Anticipo para apartar (20% en custodia): $48
   • Saldo al llegar en persona (80%): $192

🔗 *Ver alojamiento:* https://venestay.com/listing/abc-123
```

### 4.2 Mensaje de Ausencia Automático 24/7 (Configurable en WhatsApp Business)
> *«¡Hola! Gracias por contactar a VeneStay 🇻🇪.*  
> *Recibimos tu solicitud. Si nos enviaste la ficha pre-llenada desde la web, un asesor verificará la disponibilidad con el anfitrión de inmediato.*  
> *Para consultar detalles de planta eléctrica, tanque de agua o ver más opciones, entra a: https://venestay.com*  
> *¡Te responderemos a la mayor brevedad posible!»*

### 4.3 Respuestas Rápidas para el Celular (`/quickreplies`)

| Atajo | Propósito | Mensaje Configurado |
| :--- | :--- | :--- |
| `/2080` | Explicar esquema seguro | *«En VeneStay tu dinero está protegido: solo pagas un 20% de anticipo para congelar la fecha (en custodia de VeneStay). El 80% restante lo cancelas en persona al recibir las llaves y constatar que el apartamento cuenta con luz y agua continuas 🛡️.»* |
| `/pago` | Cuentas autorizadas | *«Para confirmar tu anticipo del 20% disponemos de: 📱 Pago Móvil Banesco / Mercantil (Tasa BCV del día), 💵 Zelle, o 🟡 Binance Pay USDT. ¿Cuál método prefieres para enviarte los datos?»* |
| `/servicios` | Respaldo luz y agua | *«Todos los inmuebles certificados en VeneStay cuentan con respaldo garantizado (planta eléctrica operativa y tanque de agua de alta capacidad). Puedes verificar las especificaciones técnicas en la ficha del inmueble en nuestra web ⚡💧.»* |

---

## 5. Criterios de Aceptación (QA Gate)

- [ ] **CA-1:** La función `buildWhatsAppBookingUrl` genera un enlace `https://wa.me/...` válido, con URI encode estándar y sin caracteres corruptos en móviles y desktop.
- [ ] **CA-2:** Si el usuario no ha seleccionado fechas en el calendario, el mensaje indica con elegancia `📅 Fechas: Por coordinar con el anfitrión` en vez de arrojar `NaN` o fechas inválidas.
- [ ] **CA-3:** Los montos del 20% y 80% coinciden con la matemática de `calculatePaymentBreakdown`.
- [ ] **CA-4:** Un usuario visitante (no autenticado) puede pulsar el botón de WhatsApp y saltar directamente a la conversación con la información cargada sin bloqueos de login ni de Trust Score.
- [ ] **CA-5:** Suite de pruebas unitarias en `src/features/listings/utils/__tests__/whatsappBooking.test.ts` con resultado 100% PASS en Vitest y 0 advertencias de compilación TypeScript.
