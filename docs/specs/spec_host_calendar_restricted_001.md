# SPEC ATÓMICA — Acceso Restringido al Calendario de Anfitrión (Beta)

**ID:** SPEC-HOST-CALENDAR-RESTRICTED-001  
**Sprint:** S05 — Admin Tools & Maintenance  
**Fecha:** 2026-08-20  
**Prioridad:** P1  
**Estado:** PENDIENTE DE APROBACIÓN

---

## 1. Contexto

Durante la fase beta de VeneStay, todas las propiedades están registradas centralizadamente bajo la cuenta `anfitrionvenestay@venestay.com`. Los dueños/anfitriones reales no tienen acceso al dashboard administrativo y necesitan un mecanismo simple para decidir qué fechas están disponibles o bloqueadas en su propiedad.

Se requiere una URL única por propiedad con un token de acceso seguro:

```
https://venestay.com/anfitrion/calendario/:listingId?token=TOKEN_SECRETO
```

A través de este enlace, el anfitrión podrá ver y gestionar **exclusivamente** el bloqueo/desbloqueo de fechas de su inmueble, sin registrarse ni tener acceso a ninguna funcionalidad administrativa.

---

## 2. Alcance

### Capas FSD afectadas

| Capa | Archivo | Tipo de cambio |
| :--- | :------ | :------------- |
| `types` | `src/features/listings/types/index.ts` | MODIFICAR — Añadir campo `calendarAccessToken?: string` a `Listing` |
| `types` | `src/types/index.ts` | MODIFICAR — Añadir interfaz `UpdateCalendarByTokenPayload` |
| `pages` | `src/pages/HostCalendarPage.tsx` | CREAR — Vista pública dedicada, mobile-first, con validación de token |
| `services` | `src/services/listing-service.ts` | MODIFICAR — Añadir `getListingByIdAndToken()` para lectura validada |
| `functions` | `functions/src/calendar.functions.ts` | CREAR — Cloud Function HTTP `updateCalendarByToken` para mutación segura sin Auth |
| `features/dashboard` | `src/features/dashboard/components/ListingList.tsx` | MODIFICAR — Botón «Copiar enlace del anfitrión» con generación automática de token |
| `App.tsx` | `src/App.tsx` | MODIFICAR — Registrar ruta pública `/anfitrion/calendario/:id` |

---

## 3. Requerimientos Funcionales (Qué debe hacer)

### 3.1 Campo de Token por Propiedad

- Cada propiedad en Firestore almacena un campo opcional `calendarAccessToken: string`.
- El token se genera con `crypto.randomUUID()` (36 caracteres). No tiene vencimiento en esta fase beta.
- Si una propiedad **no tiene token**, el botón del panel de administración lo genera y persiste antes de copiar la URL.

### 3.2 Validación del Token en la Página del Anfitrión

Al cargar `/anfitrion/calendario/:id?token=XYZ`:

1. Se obtiene el documento de la propiedad por `id` (lectura pública, sin Auth).
2. Se compara el parámetro `token` de la URL con `listing.calendarAccessToken`.
3. **Token inválido o ausente:** Pantalla de error amigable — icono de candado, mensaje «Enlace no válido o expirado», botón para contactar a VeneStay por WhatsApp.
4. **Token válido:** Se renderiza la interfaz de gestión de calendario.

> **Nota de seguridad:** La validación en cliente es UX-first (evita llamadas innecesarias a la CF). La **validación server-side** ocurre en la Cloud Function antes de escribir en Firestore.

### 3.3 Interfaz de Gestión de Calendario

`HostCalendarPage.tsx` presenta:

- **Encabezado limpio:** Logo VeneStay + foto principal de la propiedad + nombre + ciudad.
- **Leyenda:** Disponible · Bloqueado manualmente · Reservado.
- **Calendario mensual interactivo** (lógica reutilizada de `useHostCalendar.ts`):
  - Navegación entre meses.
  - Selección de rangos de fechas.
  - Botones: **Bloquear rango** / **Desbloquear rango** / **Limpiar selección**.
- **Fechas pasadas:** Deshabilitadas (zona horaria Caracas UTC-4), no seleccionables.

### 3.4 Protección de Reservas Activas

Fechas con reservas en estado `CONFIRMED`, `AWAITING_VERIFICATION`, `PENDING_PAYMENT` o `PENDING_APPROVAL`:

- Se muestran como **Reservadas** (inhabilitadas para selección).
- Tooltip: «Fecha con reserva activa — no modificable».
- **No pueden ser desbloqueadas** bajo ninguna circunstancia por el anfitrión.

### 3.5 Escritura Segura — Cloud Function `updateCalendarByToken`

La Cloud Function HTTP (2nd Gen, us-central1) es el **único punto de escritura** de esta feature:

1. Recibe `{ listingId, token, blockedDates }`.
2. Valida el schema con Zod (Sección 6).
3. Lee el listing con Admin SDK.
4. Verifica `listing.calendarAccessToken === token`.
5. Válido → escribe `blockedDates` con `updateDoc`.
6. Inválido → responde `403 Forbidden`.

> **Razón de la CF:** El anfitrión no está autenticado en Firebase Auth. La CF resuelve la escritura de forma segura sin exponer el Admin SDK al cliente ni relajar las reglas de Firestore.

### 3.6 Herramienta para el Administrador

En `ListingList.tsx`, cada tarjeta agrega el botón **«Copiar enlace del anfitrión»** (icono `Link2`):

1. Si `listing.calendarAccessToken` existe → construye y copia la URL.
2. Si **no** existe → genera token con `crypto.randomUUID()`, lo persiste con `updateDoc`, luego copia la URL.
3. Toast: «✅ Enlace copiado para [Nombre de propiedad]».

---

## 4. Límites (Qué NO debe hacer)

- **NO** permite editar título, descripción, precio, fotos ni reglas de la propiedad.
- **NO** expone información personal de huéspedes (nombres, emails, teléfonos).
- **NO** permite cancelar ni alterar reservas en la colección `bookings`.
- **NO** requiere autenticación en Firebase Auth.
- **NO** muestra ningún enlace al dashboard administrativo (`/dashboard`, `/admin/*`).
- **NO** permite al anfitrión ver ni regenerar su propio token (sólo el admin puede hacerlo).

---

## 5. Tipos TypeScript Requeridos

```typescript
// src/features/listings/types/index.ts  &  src/types/index.ts

export interface Listing {
  // ... campos existentes sin modificar ...
  calendarAccessToken?: string; // Token UUID para acceso público a gestión de calendario
}

// src/types/index.ts
export interface UpdateCalendarByTokenPayload {
  listingId: string;
  token: string;
  blockedDates: string[]; // Formato ISO: 'YYYY-MM-DD'
}
```

---

## 6. Schema Zod Requerido

```typescript
// En: functions/src/calendar.functions.ts (validación server-side)
// Y:  src/features/dashboard/hooks/useHostCalendarByToken.ts (validación client-side)

import { z } from 'zod';

export const updateCalendarByTokenSchema = z.object({
  listingId: z.string().min(1, 'ID de propiedad requerido'),
  token:     z.string().min(16, 'Token de acceso inválido'),
  blockedDates: z
    .array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Formato YYYY-MM-DD requerido'))
    .max(730, 'Máximo 730 fechas bloqueables (2 años)'),
});
```

---

## 7. Reglas de Firestore

La regla de lectura pública actual permite que `HostCalendarPage` consulte el documento sin autenticación:

```javascript
match /listings/{listingId} {
  allow read, list: if true; // ✅ Lectura pública — OK para validar token en cliente
  allow update: if (isAdmin() || isOwnerOfListing(listingId)) && isValidListing(incoming());
}
```

> ✅ **No se requieren cambios en `firestore.rules`**. La Cloud Function usa Admin SDK (bypass de reglas) para la escritura.

---

## 8. Criterios de Aceptación (QA Gate)

- [ ] **CA-1:** Al ingresar a `/anfitrion/calendario/:id?token=TOKEN_VALIDO`, se renderiza la vista con nombre, foto y calendario de la propiedad.
- [ ] **CA-2:** Al ingresar con token incorrecto o ausente, se muestra pantalla de «Acceso no autorizado» sin exponer ningún dato del calendario.
- [ ] **CA-3:** El anfitrión puede seleccionar un rango de fechas disponibles, pulsar «Bloquear», y los cambios persisten en `blockedDates` en Firestore.
- [ ] **CA-4:** El anfitrión puede seleccionar fechas previamente bloqueadas manualmente y desbloquearlas.
- [ ] **CA-5:** Las fechas con reservas activas muestran estado «Reservado» y no admiten desbloqueo.
- [ ] **CA-6:** En `/admin/mis-propiedades`, el botón «Copiar enlace del anfitrión» genera la URL completa con token y muestra toast de confirmación.
- [ ] **CA-7:** Si la propiedad no tiene token, el botón del admin lo genera automáticamente, lo persiste en Firestore y copia la URL.
- [ ] **CA-8:** La CF `updateCalendarByToken` devuelve `403` con token inválido y `200` con token válido.
- [ ] **CA-9:** Compilación TypeScript limpia: `npx tsc --noEmit` → 0 errores.
- [ ] **CA-10:** Lint limpio: `npm run lint` → 0 errores severos.
- [ ] **CA-11:** Interfaz 100% operativa en móviles (touch targets ≥ 44px, contraste ≥ 4.5:1, responsiva).
- [ ] **CA-12:** Fechas pasadas (zona horaria Caracas UTC-4) deshabilitadas y no seleccionables.

---

## 9. Plan de Implementación — Orden para el Nodo 3

1. **Tipos** → `calendarAccessToken` en `Listing` + `UpdateCalendarByTokenPayload` en `src/types/`.
2. **Cloud Function** → `functions/src/calendar.functions.ts` con `updateCalendarByToken` + exportar en `functions/src/index.ts`.
3. **Servicio** → `getListingByIdAndToken()` en `listing-service.ts`.
4. **Hook** → `src/features/dashboard/hooks/useHostCalendarByToken.ts` (adaptación de `useHostCalendar` para contexto sin Auth).
5. **Página** → `src/pages/HostCalendarPage.tsx` (pantalla de error + encabezado + calendario).
6. **Ruta** → `/anfitrion/calendario/:id` en `App.tsx` (ruta pública, sin `ProtectedRoute`).
7. **Admin UI** → Botón «Copiar enlace del anfitrión» en `ListingList.tsx`.
8. **Deploy** → `firebase deploy --only functions` para activar la CF.

---

## 10. Dependencias

| Tipo | Detalle |
| :--- | :------ |
| Componentes reutilizados | `HostCalendarManager.tsx`, `useHostCalendar.ts` |
| Servicios existentes | `listing-service.ts` (lectura), `booking-service.ts` (fechas reservadas) |
| Nueva Cloud Function | `functions/src/calendar.functions.ts` — exportar en `functions/src/index.ts` |
| Requiere deploy obligatorio | `firebase deploy --only functions` al cerrar el módulo |
| Bloquea | Ningún módulo activo |

---

## 11. Decisiones Técnicas Registradas

| Decisión | Alternativa descartada | Motivo | Sprint |
| :------- | :--------------------- | :----- | :----- |
| CF para escritura anónima | Regla Firestore permisiva sin Auth | Expone `blockedDates` de otras propiedades; viola principio de mínimo privilegio | S05 |
| Token sin vencimiento en Beta | JWT con TTL | Reduce fricción operativa; el admin controla revocación manual | S05 |
| Validación doble (cliente + CF) | Solo CF | El cliente da feedback inmediato antes de la llamada HTTP, mejorando UX offline | S05 |
| `crypto.randomUUID()` para el token | `nanoid` o `uuid` library | Disponible en Node.js 18+ sin dependencias externas | S05 |
