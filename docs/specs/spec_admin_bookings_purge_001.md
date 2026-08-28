# SPEC ATÓMICA — 2026-08-26

**ID:** SPEC-ADMIN-BOOKINGS-PURGE-001  
**Sprint:** S05 — Admin Tools & Maintenance  
**Prioridad:** P1  

---

### Contexto
Actualmente, el sistema cuenta con una función básica para eliminar reservas de prueba (`purgeTestBookings.ts`), pero no existe un mecanismo unificado, seguro y en cascada para limpiar de forma completa el historial de reservas en todos sus estados (`CONFIRMED`, `COMPLETED`, `CANCELLED`, `PENDING_PAYMENT`, `PENDING_APPROVAL`, etc.) sin dejar datos huérfanos en subcolecciones (`payments`), hilos de mensajes (`messages`), fechas bloqueadas desincronizadas en el calendario de las propiedades (`listings.blockedDates`) o sesiones de reseña huérfanas (`reviewSessions`).

---

### Alcance

- **Capa FSD:** `services` + `functions` + `features` (Dashboard / Listings)
- **Archivos afectados:**
  - `functions/src/purgeBookings.ts` (CREAR / REFACTORIZAR desde `purgeTestBookings.ts`)
  - `functions/src/index.ts` (MODIFICAR para exportar la nueva Cloud Function)
  - `src/services/admin-service.ts` (MODIFICAR para invocar la nueva función con selector de alcance y filtros)
  - `src/features/dashboard/components/PurgeBookingsModal.tsx` (CREAR / REFACTORIZAR `PurgeTestBookingsModal.tsx`)
  - `src/features/dashboard/components/AdminDashboard.tsx` (MODIFICAR para integrar el disparador administrativo global)
- **Función / Componente:** `purgeBookingsHistory`, `PurgeBookingsModal`, `previewBookingsToPurge`
- **Tipo de cambio:** MODIFICAR / REFACTORIZAR

---

### Qué debe hacer

1. **Previsualización de Impacto (`previewBookingsToPurge`):**
   - Permitir al administrador consultar previamente cuántas reservas serán afectadas por listing o a nivel global.
   - Detallar el conteo por estado (`COMPLETED`, `CANCELLED`, `CONFIRMED`, `PENDING_*`).
   - Indicar cuántas fechas se liberarán en los calendarios y cuántos mensajes/pagos asociados serán purgados en cascada.

2. **Ejecución en Cascada Segura (`purgeBookingsHistory`):**
   - Exigir rol de Administrador (`context.auth.token.admin === true`).
   - Soportar dos modos de purga controlados:
     - **Por Propiedad (`listingId`):** Limpia todas las reservas de una propiedad específica.
     - **Global (Base de datos completa):** Limpia todo el historial de la plataforma (restringido a ambientes de desarrollo/pruebas o bajo confirmación explícita con palabra clave de seguridad).
   - Para cada reserva eliminada/purgada:
     - Eliminar documentos en subcolección `/bookings/{bookingId}/payments`.
     - Eliminar o desvincular mensajes en `/messages` vinculados a dicho `bookingId`.
     - Eliminar sesiones de reseña pendientes (`reviewSessions`) vinculadas al `bookingId`.
     - Calcular las fechas de check-in / check-out y removerlas del array `blockedDates` de la propiedad correspondiente en `listings`.
     - Eliminar el documento principal en `/bookings/{bookingId}` (o aplicar borrado lógico configurable).
   - Registrar la acción de auditoría en la colección `/adminActions` con timestamp, UID del admin, conteo de reservas eliminadas y fechas liberadas.

3. **Interfaz de Control Administrativo (UI):**
   - Modal con advertencia destructiva (color rojo/ámbar, resumen de impacto).
   - Exigir confirmación escribiendo la palabra `PURGAR` o el nombre de la propiedad antes de habilitar el botón de acción destructiva.
   - Feedback de progreso (`Loader2` animado y toast de confirmación con detalle).

---

### Qué NO debe hacer (límites)

- **NO** ejecutarse desde el cliente sin pasar por Cloud Function (`Admin SDK`).
- **NO** permitir que un usuario regular (huésped o anfitrión no-admin) acceda o invoque esta función.
- **NO** dejar documentos huérfanos en `messages`, `payments` o fechas bloqueadas "fantasmas" en `listings`.
- **NO** eliminar las propiedades (`listings`) ni las cuentas de usuario (`users`), únicamente el historial transaccional de reservas y sus datos satélites.

---

### Tipos requeridos (`src/types/` o `src/services/admin-service.ts`)

```typescript
export type PurgeScope = 'SINGLE_LISTING' | 'GLOBAL_ALL';

export type BookingStatusFilter = 'ALL' | 'ONLY_CANCELLED' | 'ONLY_TEST' | 'COMPLETED_AND_CANCELLED';

export interface BookingPurgeItemPreview {
  bookingId: string;
  listingId: string;
  guestName: string;
  status: string;
  checkIn: string;
  checkOut: string;
  totalPrice?: number;
  hasPayments: boolean;
  messageCount: number;
}

export interface PurgePreviewResponse {
  totalBookings: number;
  byStatus: Record<string, number>;
  totalReleasedDates: number;
  totalMessagesAffected: number;
  bookings: BookingPurgeItemPreview[];
}

export interface PurgeExecutionPayload {
  scope: PurgeScope;
  listingId?: string;
  statusFilter: BookingStatusFilter;
  confirmationPhrase: string; // ej: "PURGAR"
}

export interface PurgeExecutionResult {
  success: boolean;
  deletedBookingsCount: number;
  deletedPaymentsCount: number;
  deletedMessagesCount: number;
  releasedDatesCount: number;
}
```

---

### Schema Zod requerido

```typescript
import { z } from 'zod';

export const purgeExecutionSchema = z.object({
  scope: z.enum(['SINGLE_LISTING', 'GLOBAL_ALL']),
  listingId: z.string().optional(),
  statusFilter: z.enum(['ALL', 'ONLY_CANCELLED', 'ONLY_TEST', 'COMPLETED_AND_CANCELLED']),
  confirmationPhrase: z.literal('PURGAR', {
    errorMap: () => ({ message: 'Debes escribir exactamente "PURGAR" para confirmar.' }),
  }),
}).refine((data) => {
  if (data.scope === 'SINGLE_LISTING' && !data.listingId) {
    return false;
  }
  return true;
}, {
  message: 'El listingId es obligatorio cuando el alcance es SINGLE_LISTING',
  path: ['listingId'],
});
```

---

### Criterios de Aceptación (QA Gate los verificará)

- [ ] **CA-1:** La Cloud Function `previewBookingsToPurge` devuelve el desglose exacto de reservas a eliminar sin alterar ningún dato en Firestore.
- [ ] **CA-2:** La Cloud Function `purgeBookingsHistory` rechaza llamadas no autenticadas o de usuarios sin `admin: true` arrojando error `permission-denied`.
- [ ] **CA-3:** Al ejecutar la purga por listing o global, todos los documentos de `bookings` seleccionados y sus subcolecciones `payments` se eliminan por completo.
- [ ] **CA-4:** Los mensajes en `/messages` vinculados a los `bookingId` purgados son eliminados (evitando chats huérfanos).
- [ ] **CA-5:** Las fechas de las reservas purgadas son removidas del array `blockedDates` de los `listings` respectivos, dejando el calendario libre para nuevas reservas.
- [ ] **CA-6:** La acción queda registrada en `/adminActions` con el UID del administrador, número de reservas eliminadas y timestamp.
- [ ] **CA-7:** El frontend (`PurgeBookingsModal.tsx`) valida el input con el schema Zod y desactiva el botón hasta que se escriba `"PURGAR"`.
- [ ] **CA-8:** TypeScript compila sin errores (`tsc --noEmit`).
- [ ] **CA-9:** ESLint pasa sin errores severos (`npm run lint`).

---

### Dependencias

- **Requiere:** Roles de administrador en Custom Claims / Auth.
- **Bloquea:** Ninguna tarea activa.
