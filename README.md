# VeneStay - Alquileres Vacacionales Premium en Venezuela 🇻🇪

VeneStay es una plataforma moderna diseñada para transformar la experiencia de alquileres vacacionales en Venezuela, comenzando por **Lechería, Anzoátegui** (18 propiedades activas en catálogo). Conecta a anfitriones verificados con viajeros que buscan estancias seguras bajo un esquema de **Custodia Segura 20/80**, tanto en la Web como directamente dentro de **WhatsApp**.

---

## 🚀 ¿Qué hace VeneStay?

### 🏠 Descubrimiento y Reservas Web
- **Catálogo Verificado**: Propiedades con galería en alta resolución, badges de infraestructura clave (Planta Eléctrica, Tanque 24/7, Acceso a Playa), mapa interactivo (Google Maps) y disponibilidad real contra reservas y fechas bloqueadas.
- **Flujo Web-to-WhatsApp**: Solicitud directa en la plataforma o puente pre-estructurado a WhatsApp con el desglose 20/80 listo.
- **Reseñas Verificadas + Link Mágico (`/r/:token`)**: Los huéspedes pueden calificar su estadía sin crear cuenta ni contraseña mediante enlaces cortos de 30 días generados desde el Dashboard.

### 🤖 Asistente Conversacional & Reservas In-Chat por WhatsApp (WAHA / Meta Dual)
- **Flujo Acortado con Menús Nativos (`sendList`)**: Fechas seleccionables desde el primer mensaje (*Este fin de semana*, *Próximo fin de semana*, *Fechas exactas tocables* o texto libre), capacidad y salto inteligente de presupuesto (si hay ≤ 5 opciones libres muestra foto de inmediato; si hay > 5 ofrece filtro + *Ver todas*).
- **Reserva 20/80 dentro del Chat**: Mini-KYC estricto (Nombre, Apellido y Cédula/DNI/Pasaporte), validación anti-overbooking y bloqueo de reservas `PENDING_PAYMENT` duplicadas.
- **Selector Progresivo de Método de Pago**: Lee desde `config/venestay_payments` los métodos activos (**Pago Móvil en Bs a tasa USDT**, **Binance Pay USDT** y **Zelle USD**), calcula el monto exacto en Bolívares y permite cambiar de método con `CAMBIAR`.
- **Recepción de Comprobantes (Imagen o PDF)**: Descarga el comprobante, valida tamaño/integridad, sube a Firebase Storage, pasa la reserva a `AWAITING_VERIFICATION` y confirma con el código oficial `REF: VEN-XXXXXX` (OCR con Gemini opcional mediante `WHATSAPP_ENABLE_OCR`).
- **Control en Número Real (`BotConversationGate`)**: Allowlist *fail-closed*, deduplicación atómica (`whatsappProcessedMessages`), detección de eco SHA-256 y pausa automática de 12 horas si un asesor humano escribe en el chat (`OPERATOR_TAKEOVER` / `HUMAN_REQUESTED`), reactivable con `MENU`, `volver`, `inicio` o `0`.

### 🛠️ Dashboard Administrativo & Operación
- **Gestión de Reservas & Comprobantes**: Verificación en 1 clic con acceso directo al comprobante (`proofUrl`) y notificación híbrida al huésped (automática por WAHA/Meta o en 1 clic vía `wa.me`).
- **Generador de Recibo / Comprobante PDF**: Emisión instantánea de comprobantes vectoriales A4 (identidad Navy/Gold) en modalidad *Anticipo 20/80* o *Estadía 100% Pagada*.
- **Alertas Operativas Web → WhatsApp**: Aviso en tiempo real al equipo ante nuevas reservas o mensajes de chat web (`WhatsAppOpsAlertNotifier`).

---

## 🏗️ Estado Actual del Proyecto (Sprint S05 · Diciembre 2026)

| Área | Estado | Detalle |
| :--- | :---: | :--- |
| **Web Frontend (Vercel / `main`)** | 🟢 Producción | React 19 + Vite + FSD, catálogo verificado, Dashboard Admin, Recibo PDF y Reseñas `/r/:token`. |
| **Bot WhatsApp WAHA (Rama `qa`)** | 🟢 Validado E2E Local | Arquitectura dual (`handleWahaWebhook` / `handleMetaWebhook`), **59/59 tests en verde**, validado con WAHA WSL2 + Emulador. |
| **Cloud Functions (Firebase)** | 🟡 Parcial | `whatsappWebhook` (Twilio), triggers de reservas, KYC y correos desplegados en `gen-lang-client-0727178605`; `handleWahaWebhook` pendiente de deploy con VPS HTTPS. |
| **Pagos 20/80** | 🟡 Fase 1 Activa | Selector progresivo manual (`Pago Móvil tasa USDT`, `Binance`, `Zelle`) listo; pendiente seed de cuentas reales en `config/venestay_payments`. |

### Hitos Completados Recientemente (S05)
- `SPEC-WHATSAPP-PAYMENT-SELECTOR-004`: Selector tocable de métodos de pago (`Pago Móvil` tasa USDT / `Binance` / `Zelle`) con activación progresiva.
- `SPEC-WHATSAPP-VALIDATIONS-003`: Mini-KYC estricto, exigencia de fechas exactas al reservar desde flexibles, anti-duplicados `PENDING_PAYMENT`, manejo seguro de doble envío de comprobante, límite >8 personas y anti-bucle.
- `SPEC-WHATSAPP-UX-SHORT-FLOW-002`: Fechas directo en el 1er menú + salto adaptativo de presupuesto pensado para el catálogo de 18 propiedades.
- `SPEC-WHATSAPP-UX-QUICKWINS-001`: Ocultamiento de *Estado de Mi Reserva* por feature flag (`WA_BOT_BOOKING_LOOKUP=false`), checkout directo sin paso redundante, soporte PDF en comprobantes y reactivación flexible tras pausa.
- `SPEC-WHATSAPP-OPS-ALERTS-001..003` & `SPEC-WHATSAPP-APPROVAL-NOTIFY-002`: Alertas operativas Web → WhatsApp y notificaciones de aprobación/rechazo.
- `SPEC-DASHBOARD-INVOICE-PDF-001..005` & `SPEC-REVIEWS-MAGIC-LINK-002`: Generador de Recibo PDF y Reseñas Concierge con ruta corta `/r/:token`.

### Próximos Pasos
1. **Producción 24/7 del Bot WAHA**: Desplegar WAHA en VPS con HTTPS (`docs/runbooks/WAHA_VPS_SETUP.md`), configurar secretos en Secret Manager y desplegar `handleWahaWebhook`.
2. **Cuentas Reales & Panel de Pagos**: Cargar datos reales y tasa USDT en `config/venestay_payments` y agregar gestión rápida desde el Admin Dashboard.
3. **Fase 2 de Pagos Automáticos** *(al completar registro mercantil)*: Conectar API internacional (**Binance Pay Merchant / Stripe**) y posteriormente pasarela nacional (**Pago Móvil C2P / SyPago**) con confirmación automática por webhook.
4. **FAQs con IA opcional & Recibo PDF en WhatsApp**: Respuestas a dudas frecuentes sin salir del flujo (`WHATSAPP_ENABLE_AI_FAQ`) y envío automático del PDF al aprobar la reserva.

---

## 🛠️ Stack Tecnológico

- **Frontend**: React 19 + TypeScript + Vite (Arquitectura Feature-Sliced Design).
- **Estilos**: Tailwind CSS v4 + Motion (`framer-motion`).
- **Backend**: Firebase Cloud Functions v1/v2 (Node 22), Firestore, Firebase Auth y Storage.
- **Mensajería WhatsApp**: Arquitectura Dual **WAHA** (Docker/NOWEB) + **Meta WhatsApp Cloud API** (+ Twilio legacy en prod).
- **IA & Mapas**: Gemini API (OCR de comprobantes opcional) + Google Maps API.
- **Testing & Calidad**: Vitest (`functions/src/`), Playwright (E2E web), ESLint y TypeScript estricto.

---

## 💻 Comandos Rápidos de Desarrollo Local

```powershell
# Frontend web (http://localhost:3000)
npm run dev

# Compilar y levantar emulador de Cloud Functions (:5001)
npm --prefix functions run build
npx firebase-tools emulators:start --only functions

# Ejecutar suite de tests de WhatsApp & Pagos
npx vitest run functions/src/

# Lint + Typecheck global
npm run lint
```

### Arquitectura de Ambientes
`DEV (localhost)` → `QA (cerz30/qa)` → `PRD (origin/main → Vercel)`

---

## 🔧 Solución de Problemas

- **Google Maps (`ApiProjectMapError`)**: Verifica que **Maps JavaScript API** esté habilitada en Google Cloud Console y que la API Key permita tu dominio.
- **Carga de Imágenes (CORS)**: Verifica la configuración de `cors.json` en el bucket de Storage y las reglas de `storage.rules`.
- **WAHA Local (WSL2)**: Dashboard en `http://localhost:3002/dashboard` (sesión `Default` en estado `WORKING`) conectado al emulador `:5001` vía puente TCP `:5002`.

---

Desarrollado con pasión para elevar el estándar de hospedaje en Venezuela. 🇻🇪
