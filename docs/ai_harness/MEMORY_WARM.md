# MEMORY_WARM — VeneStay Agent

_Sprints Históricos y Checkpoints Consolidados (S01–S05 Fase Septiembre) · Actualizado: 2026-10-16_

## Sprints completados (resumen comprimido)

### S01 — Cimientos & Motor Transaccional · Completado Mayo 2026
Entregado: FSD arquitectura, Firebase Auth/Firestore/Storage, UCP 20/80 completo, Reviews Verificadas, Gestión de Imágenes con Drag&Drop
Decisiones clave: UCP 20/80 como contrato financiero no modificable post-conciliación · localStorage prohibido para datos de pasaporte (riesgo XSS)
Errores resueltos: ERR-LISTING-01, ERR-GIT-01

### S02 — Unificación v2.2 & Dashboard Pro · Completado Mayo 2026
Entregado: Dashboard Stepper UI + validación Zod bancaria, Comisiones 12/10/8%, Pasaporte v2.0–v2.1 (Trust Score + glow), Reserva Asíncrona Soft-Block, Resiliencia Checkout, VeneStay Local Guide deshabilitado (política estabilidad)
Decisiones clave: Cálculo de Tier centralizado en `commission.ts` (no en componentes) · IA Guide diferida a post-lanzamiento por política de privacidad/estabilidad
Errores resueltos: ERR-TSC-01, ERR-TSC-02, ERR-FORM-01, ERR-FORM-02, ERR-PROFILE-01, ERR-SYNC-01

### S03 — Soft KYC Ascendente, Notificaciones v2 & Verificación Telefónica · Completado Julio 2026
Entregado: Migración Triggers Firestore v1→v2 (`SPEC-NOTIFICATIONS-001/002`), Plantillas Email + PDF Resumen Estadía (`SPEC-EMAIL-PDF-ATTACH-001`), Fecha Nacimiento y unificación `canBook` en Checkout (`SPEC-PASSPORT-004`), Twilio WhatsApp OTP WABA oficial (`SPEC-AUTH-WHATSAPP-001`) con fallback a SMS (`SPEC-AUTH-UNIFIED-PHONE-VERIFICATION-002`), Páginas Legales Soft KYC (`SPEC-LEGAL-PAGES-001`), Dominio Custom SSL `venestay.com` (`SPEC-AUTH-DOMAIN-001`), y Consulta Pre-Reserva sin Fricción (`SPEC-CHECKOUT-SOFT-CONSULTA-001`).
Decisiones clave: Desbloqueo de login sin exigir email verificado en el modal inicial (centralizado en Mi Pasaporte y Checkout Guard) · Optimización de enrutamiento `/listing/:id` (-95.8% latencia al erradicar llamadas concurrentes a DolarApi en tarjetas).

### S04 — Impeccable UI Polish, Flujo Completo de Reseñas & Analytics · Completado Agosto 2026
Entregado: Flujo E2E de Reseñas con `cronCompleteBookings` y token de sesión (`SPEC-REVIEWS-WORKFLOW-001`), Rating Realista sin 5★ artificiales (`SPEC-LISTING-RATING-REALISTIC-001`), Polish UI/Accesibilidad WCAG 2.2 AA en Home, Listings, Dashboard, Pasaporte y Mis Viajes (`SPEC-UI-*-POLISH`), Presencia en Chat + Notificación por Email (`SPEC-CHAT-EMAIL-NOTIFICATION-PRESENCE-001`), Gestión de Calendario Anfitrión vía Token sin Auth (`SPEC-HOST-CALENDAR-RESTRICTED-001`), Exportación CSV de Usuarios (`SPEC-ADMIN-EXPORT-USERS-001`), Google Analytics GA4 con filtro de entorno (`SPEC-ANALYTICS-FIREBASE-001`) y Meta Pixel (`SPEC-META-PIXEL-001`).

### S05 (Bloques Cerrados Ago–Sep 2026) — Bot WhatsApp Resiliente, Mapas Interactivos & Asistente Fase 1–3
Entregado: Máquina de estados Bot WhatsApp Twilio en 4 pasos guiados por botones con Content SIDs v2 (`SPEC-WHATSAPP-BOT-SIDS-V2-001`), auto-recuperación asíncrona ante error `63027` (`SPEC-WHATSAPP-BOT-RESILIENT-001`), handover a asesor humano y referencia `REF:` real, simulador interactivo `public/whatsapp_bot_demo.html`, Mapa de Vecindario con pastillas de precio y `InfoWindow` + Ruta Pública `/mapa` (`SPEC-PUBLIC-EXPLORE-MAP-ROUTE-001`), Auditoría de costos Secret Manager (`SPEC-DOCS-SECRET-MANAGER-COST-AUDIT-001`), y Fases 1–3 del Asistente Inteligente de Listing y Home (`SPEC-LISTING-SMART-ASSISTANT-001`).

---

## Decisiones técnicas activas (afectan código futuro)
| Decisión | Justificación resumida | Sprint | Afecta |
|:---|:---|:---|:---|
| No usar localStorage para datos de pasaporte | Riesgo XSS + datos sensibles KYC → solo Firestore | S01 | auth, passport |
| Cálculo financiero solo en Cloud Functions | Montos nunca en cliente — integridad UCP | S01 | bookings, checkout |
| Cálculo de Tier en `commission.ts` centralizado | Evitar discrepancias matemáticas entre Dashboard y Checkout | S02 | dashboard, checkout |
| `loyaltyStats` solo escribible por admin SDK | Blindaje Firestore — cliente no puede modificar comisión | S02 | firestore.rules, auth |
| IA Guide deshabilitada bajo comentarios | Código preservado para post-lanzamiento sin regresión de estabilidad | S02 | ListingDetail |
| Login sin bloqueo por email no verificado | Reduce fricción de entrada (`SPEC-AUTH-LOGIN-FRICTION-001`); validación diferida a Pasaporte/Checkout | S03 | AuthModal, useAuthForm |
| Filtro de entorno en Google Analytics (GA4) | `localhost` no envía eventos a producción; usa `[DEV Mock Analytics]` en consola | S04 | useAnalytics, firebase.ts |
| Rating realista (`getListingReviewSummary`) | Propiedades con 0 reseñas muestran `★ Nuevo` (≤30d) o `★ 0 reseñas`; prohibido hardcodear 5.0★ | S04 | reviews.ts, ListingCard, ListingDetail |
| Resiliencia Bot WhatsApp ante error 63027 | Si falla plantilla interactiva de Meta/Twilio, el webhook responde o despacha fallback texto sin duplicar mensajes | S05 | functions/src/whatsapp/ |
| Mapas con precios sin llamadas extra a Geocoding | Coordenadas leídas del documento de propiedad; zoom ≥14 muestra pastillas `$XX`, zoom <14 muestra pines compactos (0 costo extra Blaze) | S05 | ListingMap.tsx, PublicMapPage.tsx |
| Blindaje `.gitignore` de activos fotográficos | Exclusión obligatoria de RAWs, PSDs, catálogos Lightroom y carpetas `docs/Fotos*` para no inflar el repo | S05 | .gitignore |

---

## Errores resueltos — índice histórico
| ID | Módulo | Resolución en una línea |
|:---|:---|:---|
| ERR-LISTING-01 | ListingDetail.tsx | JSX huérfano `};` en useEffect — verificar balance de llaves antes de replace masivo |
| ERR-GIT-01 | Git workflow | `git checkout -- .` prohibido sin `git stash` previo — pérdida de cambios v0.9.5 |
| ERR-TSC-01 | FloatingChatProps | Desync de interfaz TSC — leer definición del componente antes de instanciarlo |
| ERR-TSC-02 | ZodError | Uso de `.errors` incorrecto — validar propiedades de tipos externos antes de acceder |
| ERR-FORM-01 | ListingForm | Truncamiento de campos en refactor — Field Mapping obligatorio antes de fragmentar monolito |
| ERR-FORM-02 | ListingForm | Pérdida de iconos de métodos de pago — paridad UX incluye layout e iconografía, no solo datos |
| ERR-PROFILE-01 | ListingDetail | Skeleton loader infinito en perfil anfitrión — `useEffect` de fetching con `finally` obligatorio |
| ERR-SYNC-01 | Agent output | Say-do gap — no reportar acción como completada hasta confirmación de tool call exitoso |
| UI-WA-FLEX-001 | whatsapp_bot_demo.html | Opciones Paso 3 ocultas por `flex-shrink: 1` y `overflow: hidden` — corregido en contenedor flex |
| IAM-GCP-001 | Cloud Functions Deploy | Fallo de deploy por Compute Default Service Account borrado — restaurado en IAM GCP |
| ENCODING-MYTRIPS-001 | MyTrips.tsx | Tildes corruptas por usar `Out-File -Encoding UTF8` en PowerShell — usar siempre `git checkout <commit> -- <file>` |
| RCA-MYTRIPS-001 | App.tsx | Ruta `/mis-viajes` perdida tras `git checkout --theirs` — resolver conflictos en `App.tsx` siempre manualmente |
| PROD-LISTING-CRASH-001 | Home.tsx / Firestore | Crash `images[0]` por documento creado vía MCP sin array `images` — rollback inmediato del doc huérfano |

---

## Checkpoints Históricos Rotados desde MEMORY_HOT (2026-06-12 a 2026-09-25)

| Fecha | Tarea / Spec | Estado | QA | Resumen |
| :--- | :--- | :--- | :--- | :--- |
| 2026-09-25 | Asistente Inteligente de Listing y Home (`SPEC-LISTING-SMART-ASSISTANT-001`) | COMPLETADO | PASS | Engine lógico `listingAssistantEngine.ts` (8/8 tests), Wizard 3 fases en `DirectRequestForm.tsx` (`ListingAssistantCard.tsx`), y `HomeAssistantModal.tsx` en `Home.tsx`. Vitest 14/14 PASS, TSC 0, ESLint 0. |
| 2026-09-22 | Auditoría Costos Google Secret Manager (`SPEC-DOCS-SECRET-MANAGER-COST-AUDIT-001`) | COMPLETADO | PASS | Identificadas 13 versiones activas ($0.72/mes) y 2 secretos huérfanos. Documentado en `docs/infrastructure/secret_manager_cost_audit.md`. |
| 2026-09-22 | Ruta Pública Mapa Interactivo `/mapa` (`SPEC-PUBLIC-EXPLORE-MAP-ROUTE-001`) | COMPLETADO | PASS | Creada `PublicMapPage.tsx` centrada en Lechería con pastillas de precio, `InfoWindow`, botón compartir y acceso desde `Home.tsx`. Playwright 4/4 PASS. |
| 2026-09-22 | Recuadro Emergente InfoWindow en Mapa (`SPEC-LISTING-MAP-PRICE-POPUP-001`) | COMPLETADO | PASS | `InfoWindow` en `ListingMap.tsx` con foto, precio y enlace `target="_blank"` a `/listing/:id`. Playwright 2/2 PASS. |
| 2026-09-22 | Mapa Listings con Vecindario y Zoom Dinámico (`SPEC-LISTING-MAP-ALL-PROPERTIES-PRICES-001`) | COMPLETADO | PASS | Pastillas SVG con precios en zoom ≥14 y pines compactos en zoom <14 sin costos adicionales en Google Cloud Blaze. |
| 2026-09-22 | Blindaje Edición Fotográfica en `.gitignore` (`SPEC-GITIGNORE-PHOTO-EDITING-001`) | COMPLETADO | PASS | Excluidas carpetas `docs/Fotos*`, `.tempmediaStorage/` y formatos PSD/RAW/Lightroom/TIFF. |
| 2026-09-13 | Conexión Content SIDs v2 Bot WhatsApp (`SPEC-WHATSAPP-BOT-SIDS-V2-001`) | COMPLETADO | PASS | Conectados los 4 Content SIDs v2 en `interactive.ts` y `whatsapp_bot_demo.html`. Cloud Function `whatsappWebhook` desplegada en prod. |
| 2026-09-12 | Sincronización Backend Bot WhatsApp (`SPEC-WHATSAPP-BOT-BACKEND-SYNC-001`) | COMPLETADO | PASS | Rangos de precio por capacidad ($50-$300 USD), menú post-resultado a Asesor y consulta de reserva amigable en `services.ts`, `interactive.ts` y `handler.ts`. |
| 2026-09-12 | Blindaje Raíz Gobernanza SDD & Git Push (`SPEC-SDD-SPEC-BEFORE-CODE-ENFORCEMENT-001`) | COMPLETADO | PASS | Reforzados candados Spec Before Code y prohibición de `git push` sin orden explícita en `GEMINI.md`, `AGENTS.md` y `.cursorrules`. |
| 2026-09-11 | Edición Fotográfica Inmobiliaria Premium (`SPEC-PHOTO-EDITING-REAL-ESTATE-001`) | COMPLETADO | PASS | Dirección y edición de 12 fotos exportadas en `docs/Fotos propiedad editadas/`. |
| 2026-09-10 | Simulador Local Interactivo WhatsApp Bot (`SPEC-WHATSAPP-BOT-DEMO-SIMULATOR-001`) | COMPLETADO | PASS | Actualizado `public/whatsapp_bot_demo.html` con inventario real de Lechería y toggle botones/TwiML. |
| 2026-09-10 | Ficha Realista & Fix Doble Despacho Bot WhatsApp (`SPEC-WHATSAPP-BOT-REALISTIC-CARD-001`) | COMPLETADO | PASS | Eliminada tasa BCV y rating ficticio en fichas del bot; comodidades reales de Firestore (`formatRealAmenities`) y fix de doble despacho en `webhook.ts`. |
| 2026-09-10 | Simplificación Paso 1 Fechas Bot WhatsApp (`SPEC-WHATSAPP-BOT-STEP1-SIMPLIFIED-001`) | COMPLETADO | PASS | Paso 1 simplificado a 3 opciones guiadas por botones eliminando `date_custom`. |
| 2026-09-10 | Bot WhatsApp Resiliente & Sincronización SDD v4.0 (`SPEC-WHATSAPP-BOT-RESILIENT-001`) | COMPLETADO | PASS | Auto-recuperación asíncrona ante error `63027` de Meta/Twilio en `webhook.ts` y prioridad a `ButtonPayload`/`ListId`. |
| 2026-08-27 | Rediseño Wizard 4 Pasos Bot WhatsApp (`SPEC-WHATSAPP-BOT-WIZARD-002` & `UI-ALIGN-001`) | COMPLETADO | PASS | Flujo guiado en 4 pasos (Fechas, Capacidad, Rango de Precios, Ficha recomendada) y alineación visual con `whatsapp_bot_demo.html`. |
| 2026-08-26 | Reseñas y Rating Realista (`SPEC-LISTING-RATING-REALISTIC-001`) | COMPLETADO | PASS | Centralizado `getListingReviewSummary` en `src/features/listings/utils/reviews.ts` eliminando 5★ por defecto. |
| 2026-08-24 | Gestión de Calendario Anfitrión (`SPEC-HOST-CALENDAR-RESTRICTED-001`) | COMPLETADO | PASS | Cloud Function `updateCalendarByToken`, hook `useHostCalendarByToken` y `HostCalendarPage.tsx`. |
| 2026-08-18 | Bug Fix Host Profile Display (`SPEC-HOST-PROFILE-001-A + 001-B`) | COMPLETADO | PASS | Parche de datos `hostName`/`hostAvatar` en Firestore y prioridad a `profileData?.displayName` en UI. |
| 2026-08-14 | Botón Flotante WhatsApp Home & Hero Hide (`SPEC-HOME-HERO-WHATSAPP-003`) | COMPLETADO | PASS | Botón flotante Pill en esquina inferior derecha y ocultación limpia del Hero Banner en `Home.tsx`. |
| 2026-07-29 | Integración Google Analytics GA4 & Filtro Entornos (`SPEC-ANALYTICS-FIREBASE-001` / `ENV-FILTER-001`) | COMPLETADO | PASS | GA4 integrado con `useAnalytics.ts` y filtro para no contaminar producción desde `localhost`. |
| 2026-07-28 | Guardado Perfil de Usuario & Biografía Anfitrión (`SPEC-AUTH-PROFILE-SAVE-FIX-001` / `BIO-PATCH-001`) | COMPLETADO | PASS | Sanitizado payload en `UserProfileSetup.tsx` y soporte bivalente `bio`/`about` en `HostContactCard.tsx`. |
| 2026-07-27 | Meta Pixel Integration (`SPEC-META-PIXEL-001`) | COMPLETADO | PASS | Script Meta Pixel (`1334924345232150`) integrado en `index.html`. |
| 2026-07-25/26 | Impeccable UI Polish Suite (`SPEC-UI-HOME/LISTING/DASHBOARD/PASSPORT/MYTRIPS-POLISH`) | COMPLETADO | PASS | 0 hallazgos en `detect.mjs`, contraste WCAG 2.2 AA corregido, touch targets ≥44px y remoción de `TransactionalEngine` en Pasaporte. |
| 2026-07-25 | Chat Email Notification + Presence (`SPEC-CHAT-EMAIL-NOTIFICATION-PRESENCE-001`) | COMPLETADO | PASS | Desplegada `onChatMessageCreated` (2nd Gen) y heartbeat `usePresence()` en `App.tsx`. |
| 2026-07-25 | Bloqueo/Desbloqueo Calendario Anfitrión (`SPEC-HOST-CALENDAR-UNBLOCK-PAST-DATES-001`) | COMPLETADO | PASS | Inhabilitadas fechas pasadas (Caracas TZ) y botón "Desbloquear Rango". |
| 2026-07-24 | Exportar Usuarios CSV (`SPEC-ADMIN-EXPORT-USERS-001`) | COMPLETADO | PASS | Exportación paginada en `KYCAuditPanel.tsx` vía Cloud Function en `auth.functions.ts`. |
| 2026-07-23 | Flujo Completo de Reseñas (`SPEC-REVIEWS-WORKFLOW-001`) & UX Móvil ListingDetail (`SPEC-LISTING-MOBILE-UX-001`) | COMPLETADO | PASS | Estado `COMPLETED`, `cronCompleteBookings`, token de reseña en `MyTrips.tsx` y tarjeta 20/80 móvil en `BookingPanel.tsx`. |
| 2026-07-21/23 | Timeout Pago 24h (`SPEC-BOOKING-TIMEOUT-24H`), Subida Pagos MyTrips y SMS Principal (`PhoneVerificationCard`) | COMPLETADO | PASS | Ampliado timeout de auto-cancelación a 24h y configurado SMS como método principal en verificación telefónica. |
| 2026-07-12/17 | Dominio Custom `venestay.com`, Consulta Soft P2P, Páginas Legales, Twilio WABA OTP y Placeholder Avatar | COMPLETADO | PASS | Proxy SSL `/__/auth/:path*` en `vercel.json`, `PrivacyPolicyPage.tsx`, `TermsPage.tsx`, `sendWhatsAppOTP` en vivo y avatar oficial sin `pravatar.cc`. |
| 2026-06-12/07-04 | Optimización Red Listings (-95.8%), Login KYC sin Fricción, Plantillas Email SMTP/PDF, Pasaporte Fecha Nacimiento y Ecosistema SDD | COMPLETADO | PASS | Consolidación de base transaccional y migración de triggers Firestore v1→v2. |
