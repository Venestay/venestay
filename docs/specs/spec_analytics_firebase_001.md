# SPEC ATÓMICA — 2026-07-28

**ID:** SPEC-ANALYTICS-FIREBASE-001
**Sprint:** S05
**Prioridad:** P1

---

### Contexto

El proyecto VeneStay ha activado Google Analytics 4 (GA4) en la consola de Firebase. Se requiere integrar el SDK de Firebase Analytics (`firebase/analytics`) en el cliente web para medir el comportamiento de los usuarios, la tasa de conversión en el proceso de reserva 20/80, el embudo de captación de anfitriones y la interacción con los canales de soporte (WhatsApp y Chat).

---

### Alcance

- **Capa FSD:** `shared` / `services` / `hooks` / `lib`
- **Archivos afectados:** 
  1. `src/lib/firebase.ts` (Inicialización condicional de Firebase Analytics con `isSupported()`)
  2. `src/shared/hooks/useAnalytics.ts` (Refactorización e integración del logger real con `logEvent`)
  3. `src/features/bookings/components/checkout/CheckoutPage.tsx` (Evento `begin_checkout` y `purchase`)
  4. `src/features/listings/components/ListingDetail.tsx` (Evento `view_item`)
- **Tipo de cambio:** MODIFICAR

---

### Qué debe hacer

1. Exportar la instancia `analytics` en `src/lib/firebase.ts` inicializada de manera asíncrona y segura mediante `isSupported()` para prevenir errores en entornos SSR o donde Analytics no esté disponible.
2. Refactorizar `useAnalytics.ts` para proveer la función `trackEvent(eventName, eventParams)` y procesar automáticamente los clics con atributo `data-analytics`.
3. Disparar los eventos estándar recomendados de GA4:
   - `view_item`: Al cargar el detalle de una propiedad en `ListingDetail.tsx` (con parámetros `item_id`, `item_name`, `price`, `currency`).
   - `begin_checkout`: Al ingresar al Checkout 20/80 en `CheckoutPage.tsx`.
   - `purchase`: Al completar exitosamente una reserva (con parámetro `transaction_id`, `value`, `currency`).
   - `whatsapp_cta_click`: Al pulsar botones de soporte/registro por WhatsApp (con `cta_type` y `location`).
4. Soportar ejecución en desarrollo sin lanzar excepciones si `analytics` es `null`.

---

### Qué NO debe hacer (límites)

- NO enviar información personal identificable (PII) como cédula de identidad, contraseñas o números telefónicos crudos en los parámetros de Analytics.
- NO bloquear la carga del sitio o el render de componentes si Firebase Analytics falla o es bloqueado por un ad-blocker.
- NO alterar la firma de exportación de `firebase.ts` existente para Auth, Firestore o Storage.

---

### Tipos requeridos

```typescript
// En src/types/analytics.ts (o tipos locales en useAnalytics.ts)
export type AnalyticsEventName = 
  | 'view_item'
  | 'begin_checkout'
  | 'purchase'
  | 'whatsapp_cta_click'
  | 'host_register_click'
  | 'kyc_phase_completed';

export interface AnalyticsEventParams {
  item_id?: string;
  item_name?: string;
  price?: number;
  currency?: string;
  transaction_id?: string;
  value?: number;
  cta_type?: string;
  location?: string;
  [key: string]: unknown;
}
```

---

### Schema Zod requerido

N/A (No involucra input directo de formulario de usuario hacia Firestore).

---

### Criterios de aceptación (QA Gate los verificará)

- [ ] CA-1: `src/lib/firebase.ts` exporta `analytics` inicializado asíncronamente con `isSupported()` sin romper el build en Vite.
- [ ] CA-2: `useAnalytics.ts` intercepta los clics `data-analytics` y llama a `logEvent` si Analytics está activo.
- [ ] CA-3: Navegar a `ListingDetail.tsx` no genera errores en consola y registra el evento `view_item` si la conexión a Firebase está activa.
- [ ] CA-4: Completar una reserva en `CheckoutPage.tsx` no se interrumpe si la llamada a Analytics falla (fail-safe).
- [ ] CA-5: TypeScript compila sin errores (`npx tsc --noEmit`).
- [ ] CA-6: ESLint pasa sin errores severos (`npm run lint`).

---

### Dependencias

- Requiere: Ninguna
- Bloquea: Reportes de analítica y conversión en producción
