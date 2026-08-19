# Informe Técnico y Arquitectura: Bot Asistido de WhatsApp para VeneStay

**ID:** SPEC-WHATSAPP-BOT-001
**Sprint:** S05 / S06
**Prioridad:** P1
**Mercado Objetivo:** Lechería, Anzoátegui, Venezuela
**Versión:** 3.0 (Mejoras P0/P1/P2 post-análisis de spec — 2026-08-17)
**Elaborado por:** División de Ingeniería de IA — Antigravity / VeneStay SDD v4.0

---

## ⚠️ Restricciones de Seguridad No Negociables (Regla Absoluta 4 SDD)

> Estas restricciones **DEBEN** verificarse en el QA Gate antes de cualquier despliegue.

1. **El bot NUNCA escribe en la colección `bookings`**. Solo efectúa lecturas mediante Admin SDK.
2. **`bookingStatus`, `kycPhase`, `canBook`, `trustSignals`** son campos de escritura exclusiva de Cloud Functions vía Admin SDK. El webhook del bot no puede emitir escrituras sobre estos campos bajo ninguna circunstancia.
3. **`whatsapp_sessions/{phoneNumber}`** solo es accesible mediante el Admin SDK de la Cloud Function. Ningún cliente puede leer ni escribir sesiones de WhatsApp directamente.
4. **Lookup de reservas por `phoneNumber`**: la Cloud Function verifica que el `phoneNumber` de la sesión coincida con el `guestPhone` del documento `bookings/{bookingId}` antes de devolver datos. Sin esta verificación, cualquier número podría consultar reservas ajenas.

---

## 1. Resumen Ejecutivo

El objetivo es implementar un **bot de WhatsApp interactivo con flujo guiado/asistido (estilo bancario y de baja fricción)** para VeneStay. Este asistente atiende directamente a viajeros y prospectos interesados en hospedajes en **Lechería**, permitiéndoles:

- Encontrar propiedades en **2 pasos de filtrado** (Capacidad → Rango de Precios).
- Recibir fichas enriquecidas con **deep links UTM** para reservar mediante el protocolo 20%/80% (Pago Móvil / USDT).
- Consultar el estado de reservas existentes (`#VEN-XXXX`) de forma segura.
- Solicitar transferencia a un asesor humano con SLA garantizado.

El flujo fue validado en el prototipo interactivo `public/whatsapp_bot_demo.html` y reducido de 4 a **3 pasos directos** para minimizar la tasa de abandono.

---

## 2. Máquina de Estados — Flujo Completo (Incluyendo Fallbacks)

```mermaid
flowchart TD
    Start([Usuario inicia chat]) --> LoadSession{Sesión en Firestore}
    LoadSession -->|TTL expirado o sesión nueva| Menu[MAIN_MENU]
    LoadSession -->|Sesión activa menor a 24h| Resume[Retomar desde step guardado]
    Resume --> Menu

    Menu -->|Opción 1| Step1[STEP_1_CAPACITY]
    Menu -->|Opción 2| BookingLookup[LOOKUP_BOOKING]
    Menu -->|Opción 3| HumanAgent[HUMAN_AGENT]

    Step1 -->|1-2 Personas| Step2[STEP_2_PRICE]
    Step1 -->|3-4 Personas| Step2
    Step1 -->|5-8 Personas| Step2

    Step2 --> QueryFS{Query Firestore listings}
    QueryFS -->|Timeout o Error| ErrorMsg[Error amigable + reintentar]
    QueryFS -->|0 resultados| Fallback[Alternativas en zona cercana]
    QueryFS -->|1 o mas resultados| Step3[STEP_3_RESULT_AND_URL]
    ErrorMsg --> Menu
    Fallback --> Step3

    Step3 --> AfterResult{Nueva consulta?}
    AfterResult -->|Nueva Busqueda| Step1
    AfterResult -->|Menu Principal| Menu

    BookingLookup --> VerifyPhone{phoneNumber == guestPhone?}
    VerifyPhone -->|No coincide| DenyAccess[No se encontro reserva para este numero]
    VerifyPhone -->|Coincide| ShowBooking[Ficha + anfitrion + GPS]
    ShowBooking --> Menu
    DenyAccess --> Menu
```

---

## 3. Detalle de Pantallas y Mensajería Interactiva

> **Restricción Meta Cloud API:** Botones `quick_reply` máx. **20 chars**. Ítems de `interactive_list` máx. **24 chars**. Todos los textos de esta spec respetan estos límites.

### A. Menú Principal (`MAIN_MENU`)

**Mensaje de bienvenida:**

> "👋 ¡Hola! Bienvenido al asistente de **VeneStay**. 📍 Tenemos inventario verificado en **Lechería**."

**Botones (≤ 20 chars cada uno):**

| ID Botón           | Texto visible           | Chars |
| :----------------- | :---------------------- | :---- |
| `btn_availability` | `🏖️ Ver Disponibilidad` | 20 ✅ |
| `btn_booking`      | `📅 Mi Reserva`         | 13 ✅ |
| `btn_agent`        | `👤 Hablar con Asesor`  | 20 ✅ |

---

### B. Paso 1: Filtro de Capacidad (`STEP_1_CAPACITY`)

**Mensaje:** `"👥 Paso 1/2 — ¿Para cuántas personas?"`

**List Items (≤ 24 chars):**

| ID Item   | Texto               | Chars |
| :-------- | :------------------ | :---- |
| `cap_1_2` | `👤 1 a 2 personas` | 17 ✅ |
| `cap_3_4` | `👨‍👩‍👧 3 a 4 personas` | 17 ✅ |
| `cap_5_8` | `🎉 5 a 8 personas` | 17 ✅ |

---

### C. Paso 2: Filtro por Rango de Presupuesto (`STEP_2_PRICE`)

Dinámico según `capacityKey`. Textos ajustados al límite de 24 chars de Meta:

| `capacityKey` | ID Rango       | Texto (≤ 24 chars)      | Listing en BD |
| :------------ | :------------- | :---------------------- | :------------ |
| `1-2`         | `price_1_eco`  | `🏷️ $40-55/noche Casco` | `lec-101`     |
| `1-2`         | `price_1_mid`  | `🏷️ $60-80/noche Mar`   | `lec-102`     |
| `3-4`         | `price_2_mid`  | `🏷️ $75-95 Pto Bahía`   | `lec-201`     |
| `3-4`         | `price_2_lux`  | `🏷️ $100-130 El Morro`  | `lec-202`     |
| `5-8`         | `price_3_mid`  | `🏷️ $130-160 Muelle`    | `lec-301`     |
| `5-8`         | `price_3_high` | `🏷️ $180-240 Penthouse` | `lec-302`     |

---

### D. Paso 3: Ficha en BD y Entrega de Enlace (`STEP_3_RESULT_AND_URL`)

**Query Firestore (lectura Admin SDK, solo):**

```
db.collection('listings')
  .where('city', '==', 'Lechería')
  .where('status', '==', 'active')
  .where('maxGuests', '>=', capacityMin)
  .where('pricePerNight', '>=', priceMin)
  .where('pricePerNight', '<=', priceMax)
  .orderBy('rating', 'desc')
  .limit(1)
```

**Manejo de resultados:**

| Resultado              | Acción del bot                                                                                                                |
| :--------------------- | :---------------------------------------------------------------------------------------------------------------------------- |
| ≥ 1 coincidencia       | Ficha enriquecida + deep link UTM                                                                                             |
| 0 coincidencias        | _"No encontré coincidencia exacta, pero tengo esta opción cercana:"_ → listing de zona adyacente                              |
| Error / timeout (> 3s) | _"⏳ Ocurrió un problema consultando el inventario. Intenta nuevamente o habla con un asesor."_ → botones reintentar y asesor |

**Tarjeta Enriquecida (Media + Text Message):**

- 📷 Foto de portada (`imageUrl` del listing).
- 🏷️ Título y sector de Lechería.
- 💵 Precio USD/noche + nota tasa BCV.
- ⚡ Badges de confianza venezolana: **Planta 100% / Pozo / Fibra** (condicionales según `amenities[]`).
- ⭐ Rating y cantidad de reseñas.

**Deep Link con parámetros UTM — integración GA4 activa (SPEC-ANALYTICS-FIREBASE-001):**

```
https://venestay.com/listings/[slug]?id=[listingId]
  &utm_source=whatsapp
  &utm_medium=bot
  &utm_campaign=lecheria-bot
  &utm_content=[capacityKey]-[priceRangeId]
```

**Mensaje de cierre:**

> "💡 _Abre el enlace para ver fotos, calendario y pagar el anticipo del 20% vía Pago Móvil o USDT._"

---

### E. Consulta de Reserva Existente (`LOOKUP_BOOKING`)

**Flujo de verificación de identidad (P0 — obligatorio):**

1. Cloud Function extrae `phoneNumber` del mensaje entrante de Meta/Twilio.
2. Consulta `bookings` con `where('guestPhone', '==', phoneNumber)` vía Admin SDK.
3. Sin coincidencia → _"No se encontró una reserva asociada a este número."_
4. Con coincidencia → devuelve ficha (sin exponer datos sensibles no verificados del anfitrión).

**Ficha de respuesta:**

```
📄 Estado de tu Reserva:

• Código:      #VEN-XXXX
• Estado:      🟢 Confirmada (Anticipo 20% en Custodia)
• Alojamiento: [Nombre del listing]
• Check-in:    [Fecha]
• Anfitrión:   [Nombre] ([Teléfono verificado])
• 📍 Ubicación: [Google Maps link]
```

---

### F. Asesor Humano (`HUMAN_AGENT`)

- Notificación interna al equipo de operaciones (email / Telegram vía `AlertService`).
- Respuesta al usuario:
  > "🛎️ Transferimos tu conversación al equipo de **Soporte VeneStay**. Un asesor te contactará en menos de 5 minutos."
- La sesión queda en `HUMAN_AGENT` hasta reseteo manual por el asesor o hasta que el usuario envíe `menu`.

---

## 4. Manejo de Entrada de Texto Libre (Parser Híbrido)

| Patrón detectado                         | Acción                                                     |
| :--------------------------------------- | :--------------------------------------------------------- |
| `MENU` / `HOLA` / `INICIO` / `0`         | `stepMainMenu()`                                           |
| `RESERVA` / `VEN-` / `#VEN`              | `showBookingLookup()`                                      |
| `ASESOR` / `HUMANO` / `SOPORTE` / `HELP` | `showAdvisor()`                                            |
| Número `1` ó `2`                         | `chooseCapacity('1-2')`                                    |
| Número `3` ó `4`                         | `chooseCapacity('3-4')`                                    |
| Número `5` al `8`                        | `chooseCapacity('5-8')`                                    |
| Sin coincidencia                         | _"Para ayudarte, selecciona una opción:"_ + menú principal |

---

## 5. Stack Tecnológico y Arquitectura Backend

| Componente                 | Elección                                                 | Justificación                                 |
| :------------------------- | :------------------------------------------------------- | :-------------------------------------------- |
| **WhatsApp API**           | Meta WhatsApp Cloud API / Twilio                         | Twilio SDK ya en `functions/package.json`     |
| **Backend / Webhook**      | Firebase Cloud Functions (Node.js 22 / TypeScript)       | Serverless, mismo proyecto Firebase           |
| **Persistencia de Sesión** | Firestore `whatsapp_sessions/{phoneNumber}`              | TTL nativo + Admin SDK exclusivo              |
| **Limpieza de sesiones**   | Cloud Scheduler — `purgeExpiredWASessions` (cron diario) | Evita acumulación de documentos expirados     |
| **Parser de mensajes**     | Regex + Button ID + Fallback intención                   | Tolerancia a texto libre y botones nativos    |
| **Tracking conversiones**  | Parámetros UTM en deep links → GA4                       | SPEC-ANALYTICS-FIREBASE-001 ya activo en prod |

```mermaid
flowchart TD
    WA_User([Usuario WhatsApp]) <--> MetaCloud[Meta WhatsApp Cloud API / Twilio]
    MetaCloud <--> Webhook[Cloud Function: /whatsappWebhook]

    subgraph Firebase Backend
        Webhook <--> SessionHandler[Session Handler y State Machine]
        SessionHandler <--> SessionDB[(Firestore: whatsapp_sessions)]
        SessionHandler -->|Lectura Admin SDK| ListingService[(Firestore: listings)]
        SessionHandler -->|Lectura Admin SDK| BookingService[(Firestore: bookings)]
        SessionHandler --> AlertService[Notificacion: Email / Telegram]
        PurgeScheduler[Cloud Scheduler: purgeExpiredWASessions] --> SessionDB
    end
```

---

## 6. Modelo de Datos en Firestore

### `whatsapp_sessions/{phoneNumber}`

```typescript
export interface WhatsAppSessionDoc {
  phoneNumber: string;
  currentStep:
    | 'MAIN_MENU'
    | 'STEP_1_CAPACITY'
    | 'STEP_2_PRICE'
    | 'STEP_3_RESULT_AND_URL'
    | 'LOOKUP_BOOKING'
    | 'HUMAN_AGENT';
  city: 'Lechería';
  criteria: {
    capacityKey?: '1-2' | '3-4' | '5-8';
    selectedPriceRange?: string; // ej. "price_1_eco"
    matchedListingId?: string; // ej. "lec-101"
    /**
     * Snapshot inmutable del listing al momento de la consulta.
     * Evita inconsistencias si precio/disponibilidad cambia
     * antes de que el usuario abra el link.
     */
    listingSnapshot?: {
      title: string;
      priceUsd: number;
      zone: string;
      url: string;
    };
  };
  lastInteractionAt: FirebaseFirestore.Timestamp;
  /**
   * TTL 24h — ventana de servicio de Meta WhatsApp API.
   * Cloud Scheduler purga documentos donde expiresAt < now().
   * Al expirar: la siguiente interacción crea sesión nueva y resetea a MAIN_MENU.
   */
  expiresAt: FirebaseFirestore.Timestamp;
}
```

**Regla Firestore requerida** (añadir a `firestore.rules`):

```javascript
// whatsapp_sessions: solo Admin SDK puede leer/escribir.
// Ningún cliente tiene acceso directo.
match /whatsapp_sessions/{phoneNumber} {
  allow read, write: if false;
}
```

---

## 7. Ventana de Servicio de 24h y Templates de Re-engagement

Meta WhatsApp Cloud API solo permite mensajes iniciados por el negocio mediante **templates pre-aprobados** si han pasado más de 24h desde el último mensaje del usuario.

| Escenario                     | Solución                                                                                                |
| :---------------------------- | :------------------------------------------------------------------------------------------------------ |
| Usuario respondió en < 24h    | Mensajes libres (sin restricción de template)                                                           |
| Usuario no respondió en > 24h | Usar template aprobado: `venestay_reengagement_v1`                                                      |
| Contenido del template        | _"¡Hola! 👋 ¿Seguiste buscando hospedaje en Lechería? Aquí estamos. {{1}}"_ + Botón: `Retomar búsqueda` |

> **Acción requerida (Fase 1):** Solicitar aprobación del template `venestay_reengagement_v1` en Meta Business Suite **antes** del primer despliegue a producción.

---

## 8. Criterios de Aceptación — QA Gate (SPEC-WHATSAPP-BOT-001)

- [ ] **CA-1:** El webhook responde `200 OK` al challenge de verificación de Meta con el token de `functions/.env`.
- [ ] **CA-2:** Una sesión nueva (sin documento en `whatsapp_sessions`) recibe el `MAIN_MENU` correctamente.
- [ ] **CA-3:** Una sesión expirada (TTL > 24h) es tratada como nueva: resetea a `MAIN_MENU` y crea un documento de sesión fresco.
- [ ] **CA-4:** La query con `capacityKey='1-2'` y `priceRange='price_1_eco'` retorna `lec-101` o la alternativa más cercana disponible.
- [ ] **CA-5:** Un `phoneNumber` sin coincidencia en `bookings.guestPhone` recibe respuesta de "no encontrada" sin exponer datos de otras reservas.
- [ ] **CA-6:** Los deep links generados incluyen todos los parámetros UTM: `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`.
- [ ] **CA-7:** Un error de Firestore (simulado con timeout) retorna el mensaje amigable con botones de reintento y asesor. La sesión no queda en estado inválido.
- [ ] **CA-8:** El bot **no realiza escrituras** en la colección `bookings` bajo ningún flujo (verificado en `firestore.rules` y revisión de código del handler).
- [ ] **CA-9:** Todos los textos de botones `quick_reply` ≤ 20 chars y de `list` items ≤ 24 chars.
- [ ] **CA-10:** `tsc --noEmit` con código de salida `0`. `eslint .` sin errores severos.
- [ ] **CA-11:** Texto libre `"menu"` activa `stepMainMenu()`. Texto `"3"` activa `chooseCapacity('3-4')`.

---

## 9. Fases de Implementación en Producción (Plan SDD)

| Fase  | Tarea                                                                                             | Archivo destino                                          | Dependencia          | Criterio de Done                                                                     |
| :---- | :------------------------------------------------------------------------------------------------ | :------------------------------------------------------- | :------------------- | :----------------------------------------------------------------------------------- |
| **1** | Endpoint webhook + validación firma SHA256 + challenge handler + solicitud template re-engagement | `functions/src/whatsapp/webhook.ts`                      | Ninguna              | CA-1 ✅ · Template `venestay_reengagement_v1` enviado a Meta                         |
| **2** | State Machine Handler: transiciones de sesión + TTL + parser híbrido                              | `functions/src/whatsapp/handler.ts`                      | Fase 1 desplegada    | CA-2, CA-3, CA-11 ✅                                                                 |
| **3** | Constructores de payloads interactivos Meta/Twilio (botones, listas, media)                       | `functions/src/whatsapp/messages.ts`                     | Fase 2 tests pasando | CA-9 ✅                                                                              |
| **4** | Integración Firestore: listings query + booking lookup + deep links UTM + listingSnapshot         | `functions/src/whatsapp/services.ts`                     | Fase 3 lista         | CA-4, CA-5, CA-6, CA-7, CA-8 ✅                                                      |
| **5** | Reglas Firestore + Cloud Scheduler `purgeExpiredWASessions` + deploy completo                     | `firestore.rules`, `functions/src/whatsapp/scheduler.ts` | Fase 4 completa      | CA-10 ✅ · `firebase deploy --only functions,firestore:rules` confirmado en terminal |

> **Regla SDD:** Ninguna fase comienza sin que la anterior haya superado su criterio de done. Si una fase acumula **3 iteraciones de fallo** en el QA Gate → elevar a `BLOQUEANTE` en `MEMORY_HOT.md` y solicitar intervención humana.
