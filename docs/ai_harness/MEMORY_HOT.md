# MEMORY_HOT — VeneStay Agent

_Sprint: S00 / S05 — WhatsApp Bot Resiliente & Simulador Local · Actualizado: 2026-09-12_

---

## 🔴 ACCIÓN INMEDIATA — PRIMERA TAREA AL INICIAR SESIÓN (HANDOFF NUEVA VENTANA - TURNO 30)

> **El agente en la nueva ventana DEBE leer esta sección e iniciar con la firma de turno obligatoria de SDD v4.0.**

### Estado Consolidado al Cierre de Sesión (2026-10-11):
1. **Asistente Flotante VeneStay (`FloatingAssistantWidget.tsx` & `chatAssistantEngine.ts`):**
   - **Verificación Estricta de Servicios:** Auditadas las comodidades de cada propiedad (`hasPowerBackup`, `hasWaterBackup`) eliminando fallbacks falsos.
   - **Copy Hospitalario y Miniatura Directa:** Al presionar `⚡ Servicios de Respaldo`, emite un mensaje cálido de confort y despliega de inmediato una tarjeta con foto del alojamiento con planta eléctrica y botón `target="_blank"` que abre en nueva pestaña sin cerrar el chat.
   - **Chat 100% Botones:** Removido el input de texto libre y botón Send, sustituyéndolo por barra informativa y opciones táctiles.
   - **Guía Didáctica 20/80 Creada:** Incorporada en el menú principal (`menu_step_by_step`).
   - **Validación 100% Superada:** Vitest 23/23 PASS, `tsc --noEmit` 0 errores, ESLint 0 errores y suite E2E de Playwright (`tests/e2e/floating-assistant.spec.ts`) superada al 100% (9/9 tests PASS en 26.3s).
2. **Próxima Tarea Inmediata (Nueva Ventana):**
   - Leer la especificación técnica en `docs/specs/spec_assistant_visual_micro_mockups_001.md`.
   - Proceder con la creación del demo conceptual `public/assistant_visual_steps_demo.html` para previsualizar los **3 Micro-Mockups CSS animados** (Paso 1: Calendario $0, Paso 2: Aprobación 20% y Mis Viajes, Paso 3: Llaves y Saldo 80% en destino).

---

## Estado ahora

```text
SPRINT    : S05 (Asistente Inteligente Listing & Home)
QA_GATE   : PASS | Playwright 10/10, Vitest 25/25, TSC 0, ESLint 0 | 2026-10-11
BLOQUEANTE: ninguno
RAMA_LOCAL: qa (sincronizada localmente, 0 pushes no autorizados)
TURNO_REANCLA: 34 (SPEC-ASSISTANT-ONBOARDING-LOW-FRICTION-001 completada)
```

### Módulo Activo: Asistente Inteligente Listing & Home (`SPEC-LISTING-SMART-ASSISTANT-001`):
- **Fase 1 Completada (2026-09-25):**
  - Implementado `src/features/listings/utils/listingAssistantEngine.ts`.
  - Suite de tests unitarios `src/features/listings/utils/__tests__/listingAssistantEngine.test.ts` con 8/8 tests superados al 100% en Vitest.
- **Fase 2 Completada (2026-09-25):**
  - Creado `src/features/listings/components/ListingAssistantCard.tsx` (wizard por fases, sincronización de fechas y huéspedes, panel 20/80 y textarea reactivo).
  - Integrado en `src/features/listings/components/DirectRequestForm.tsx` en reemplazo del textarea estático.
- **Fase 3 Completada (2026-09-25):**
  - Creado `src/features/home/components/HomeAssistantModal.tsx` con las 6 preguntas clave de huéspedes, respaldo, modelo 20/80, métodos de pago (Binance, Pago Móvil, etc. sin tasas), y enlace directo a WhatsApp.
  - Integrado botón disparador en `src/pages/Home.tsx` junto al encabezado de catálogo.
  - Validación global: `tsc --noEmit` 0 errores, ESLint 0 errores, Vitest 14/14 pasando al 100%.


---

## Arquitectura de Ambientes (Aprobada por el usuario)

```text
DEV (local, npm run dev) → QA (cerz30/qa, branch en fork) → PRD (origin/main → Vercel)
```

- **`origin`** = org `Venestay/venestay` (repositorio principal, producción)
- **`cerz30`** = fork personal `cerz30/VeneStay` (entorno independiente de QA y previews)
- **Rama `qa`**: punto de integración de todas las features antes de llegar a `main`. Se pushea al fork (`cerz30`).
- **`main`**: producción limpia — Vercel despliega desde `origin/main`

---

## Incidentes documentados recientes

| ID                   | Incidente                   | Causa raíz                              | Estado            |
| -------------------- | --------------------------- | --------------------------------------- | ----------------- |
| UI-WA-FLEX-001       | Opciones Paso 3 no visibles | `flex-shrink: 1` y `overflow: hidden`   | ✅ Resuelto en qa |
| IAM-GCP-001          | Deploy functions falla      | Compute Default Service Account borrado | ✅ Resuelto       |
| ENCODING-MYTRIPS-001 | Tildes corruptas en browser | `Out-File -Encoding UTF8` en PowerShell | ✅ Resuelto en qa |
| RCA-MYTRIPS-001      | Ruta `/mis-viajes` perdida  | `--theirs` en merge App.tsx             | ✅ Resuelto       |
| PROD-LISTING-CRASH-001 | Crash en Home (images[0])   | Alta listing sin campo `images` vía MCP | ✅ Rollback inmediato (eliminado doc) |

---

## Anti-patterns críticos detectados (NUNCA REPETIR)

1. ❌ Asumir que Cloud Functions funciona de inmediato sin revisar si usa Emulador o Prod. Si falla por CORS en funciones nuevas, revisar primero si la función realmente se desplegó o si la app usa localhost.
2. ❌ `git checkout --theirs <archivo-crítico>` sin revisar manualmente rutas/imports perdidos.
3. ❌ Push a `origin/qa` sin correr `npm run lint` + verificación visual en browser.
4. ❌ Modificar código sin spec previa aprobada por el usuario, o intentar emitir spec y modificar código en el mismo turno ("drift operativo").
5. ❌ Ejecutar `git push` (a cualquier remoto o rama) sin autorización y orden explícita previa del usuario.

---

## Módulos Recientes — Estado consolidado

| Módulo                                          | Archivo Objetivo                                     | Estado                            |
| :---------------------------------------------- | :--------------------------------------------------- | :-------------------------------- |
| **Handover a Asesor Humano wa.me (SPEC-WHATSAPP-BOT-ADVISOR-HANDOVER-001) (P1)** | functions/src/whatsapp/handler.ts, whatsapp_bot_demo.html | **COMPLETADO (PASS)** |
| **Referencia Real de Reserva REF: (SPEC-WHATSAPP-BOT-REF-FORMAT-001) (P1)** | functions/src/whatsapp/services.ts, handler.ts, whatsapp_bot_demo.html | **COMPLETADO (PASS)** |
| **Alineación Visual & Copy Bot WhatsApp (SPEC-WHATSAPP-BOT-UI-ALIGN-001) (P1)** | functions/src/whatsapp/messages.ts, handler.ts | **COMPLETADO (PASS EN PROD)** |
| **WhatsApp Bot Firestore Rules & Scheduler (SPEC-WHATSAPP-BOT-F5-001) (P1)** | firestore.rules, functions/src/whatsapp/scheduler.ts | **COMPLETADO (PASS)** |
| **WhatsApp Bot Listings, Badges & Booking Lookup (SPEC-WHATSAPP-BOT-F3-001) (P1)** | functions/src/whatsapp/services.ts, messages.ts, handler.ts | **COMPLETADO (PASS)** |
| **WhatsApp Bot State Machine & TTL (SPEC-WHATSAPP-BOT-F2-001) (P1)** | functions/src/whatsapp/handler.ts, webhook.ts | **COMPLETADO (PASS)** |
| **WhatsApp Bot Webhook & Twilio Auth (SPEC-WHATSAPP-BOT-F1-001) (P1)** | functions/src/whatsapp/* | **COMPLETADO (PASS)** |
| **Reseñas y Rating Realista (SPEC-LISTING-RATING-REALISTIC-001) (P1)** | reviews.ts, ListingDetail.tsx, BookingPanel.tsx, DirectRequestForm.tsx, ListingCard.tsx, ListingReviews.tsx, CheckoutPage.tsx, AdminDashboard.tsx, ListingList.tsx | **COMPLETADO (PASS)** |
| **Integración Google Analytics (SPEC-ANALYTICS-FIREBASE-001) (P1)** | docs/specs/spec_analytics_firebase_001.md, firebase.ts, useAnalytics.ts, CheckoutPage.tsx, useListingDetail.ts, Home.tsx, ProfileSettings.tsx | **COMPLETADO (PASS)** |
| **Exportar Usuarios CSV (SPEC-ADMIN-EXPORT-USERS-001) (P2)** | auth.functions.ts, KYCAuditPanel.tsx | **COMPLETADO (PASS)** |
| **Dominio Custom Autenticación & SSL Proxy (SPEC-AUTH-DOMAIN-001) (P0)** | vercel.json, VITE_FIREBASE_AUTH_DOMAIN | **COMPLETADO (PASS EN PROD)** |
| **Páginas Legales Soft KYC & Enlaces UI (SPEC-LEGAL-PAGES-001) (P1)** | PrivacyPolicyPage.tsx, TermsPage.tsx, App.tsx, AuthModal.tsx, Home.tsx | **COMPLETADO (PASS)** |
| **Flujo de Cobro 20/80 — VeneStay Payments (SPEC-CHECKOUT-PAY-001) (P1)** | CheckoutPage.tsx, venestay-config.service.ts, useVenestayPayments.ts, firestore.rules, booking-pdf.ts | **EN PROGRESO (frontend OK \| PDF pendiente)** |
| **Placeholder Avatar en Perfil & Pasaporte (SPEC-PASSPORT-AVATAR-PLACEHOLDER-001) (P1)** | auth-service.ts, UserProfileSetup.tsx, PassportHeader.tsx, Navbar.tsx, ListingList.tsx | **COMPLETADO (PASS)** |
| **Email Verification via OTP (P1)**             | docs/specs/spec_auth_email_otp.md, SecuritySection.tsx | **SPEC CREADA / PEND. IMPL**    |
| **Twilio WhatsApp OTP Integration (P1)**        | functions/src/auth.functions.ts, package.json, local-server | **COMPLETADO (WABA TEMPLATE ACTIVADA)**   |
| **Chat Badge Mis Viajes (P1)**                  | MyTrips.tsx                                          | **COMPLETADO**                    |
| **Flexibilización Pago (+8h) (P1)**             | MyTrips.tsx                                          | **SPEC CREADA / PEND. IMPL**      |
| **KYC Loop & Auth Modal Redirect (P1)**         | ProfileSettings.tsx, ListingDetail.tsx               | **COMPLETADO**                    |
| **Herramienta Limpieza Reservas (P1)**          | purgeTestBookings.ts, PurgeTestBookingsModal.tsx     | **CÓDIGO LISTO / DEPLOY FALLIDO** |
| **Fix Host Email Notification (P0)**            | functions/src/booking.functions.ts, templates/       | **COMPLETADO**                    |
| **Email Notifications & Secure Stay Flow (P0)** | functions/src/\*, useCheckout.ts, booking-service.ts | **COMPLETADO**                    |
| **Badge Ocupación Realista (SPEC-LISTINGS-DEMAND-BADGE-001) (P2)** | ListingCard.tsx | **COMPLETADO (PASS)** |
| **Optimización UX Móvil ListingDetail (SPEC-LISTING-MOBILE-UX-001) (P2)** | BookingPanel.tsx | **COMPLETADO (PASS)** |
| **Flujo Completo de Reseñas (SPEC-REVIEWS-WORKFLOW-001) (P1)** | booking.functions.ts, booking-emails.ts, review-service.ts, useListingDetail.ts, MyTrips.tsx, bookings/types/index.ts | **COMPLETADO — PASS (cronCompleteBookings DESPLEGADA 2026-07-24)** |
| **Optimización Login KYC (SPEC-AUTH-LOGIN-FRICTION-001) (P1)** | useAuthForm.ts, AuthModal.tsx | **COMPLETADO (PASS)** |
| **SPEC-AUTH-MODAL-OPTIMIZATION (P0)**           | AuthModal.tsx, useAuthForm.ts, auth.schema.ts        | **COMPLETADO**                    |

---

## Notas de Integración

- **Java JDK:** `C:\Program Files\Eclipse Adoptium\jdk-25.0.3.9-hotspot\bin`
- **Firebase proyecto:** `gen-lang-client-0727178605`
- **Versión de Node Functions:** Ajustada a `22` en package.json (ya no es `>=24`).
- **Emuladores:** Firestore:8080, Storage:9199, Functions: 5001 (Actualmente NO configurados explícitamente en el cliente app local).
- **`npm run dev`:** Corre en `localhost:3000`
- **Vercel:** Despliega automáticamente desde `origin/main` — NO desde `qa`

---

## Checkpoints de Cierre (registro por tarea)

> El agente DEBE añadir una entrada aquí al cerrar cada tarea con código producido.
> Usar la plantilla en `./docs/ai_harness/MEMORY_CHECKPOINT_TEMPLATE.md`.

| 2026-10-11 | Asistente con Onboarding Asistido y Guía 20/80 de Baja Carga Cognitiva (SPEC-ASSISTANT-ONBOARDING-LOW-FRICTION-001) | COMPLETADO | PASS | Implementado módulo independiente de ayuda para iniciar sesión en 1 clic ('menu_auth_help') y reformulada la guía paso a paso a 4 micro-etapas asistidas con Micro-Mockups CSS animados (InteractiveStepMockup.tsx). Paso 1: Solicitud $0 Hoy; Paso 2: Tu Perfil Seguro en 1 Clic (Google/correo sin tarjetas); Paso 3: Anticipo 20% en Custodia (Pago Móvil/Binance y REF); Paso 4: Llaves y Saldo 80% al llegar tras verificar luz continua y agua. Conectado disparador de AuthModal directo en el Asistente Flotante. Vitest 25/25 PASS, tsc --noEmit 0 errores, ESLint 0 errores y Playwright E2E suite superada al 100% (10/10 tests PASS en 28.5s). |
| 2026-10-11 | Guía Paso a Paso 20/80, Ficha Amigable de Respaldo y Target Blank (SPEC-ASSISTANT-STEPBYSTEP-FRIENDLY-CARDS-002) | COMPLETADO | PASS | Refactorizada la respuesta de '⚡ Servicios de Respaldo' erradicando todo copy burocrático ('3 de 18') y sustituyéndolo por un copy cálido de hospitalidad y la miniatura interactiva inmediata de un alojamiento con planta eléctrica. Añadido 'target="_blank"' y 'rel="noopener noreferrer"' en tarjetas para abrir en nueva pestaña sin cerrar el asistente. Incorporada la opción '📖 ¿Cómo reservar paso a paso?' detallando los 6 pasos para concretar el 20% y liquidar el 80% al llegar. Verificado con Vitest (23/23 PASS), tsc (0 errores), ESLint (0 errores) y Playwright CLI suite tests/e2e/floating-assistant.spec.ts superada al 100% (9/9 PASS). |
| 2026-10-11 | Verificación Estricta Planta Eléctrica y Chat 100% Botones (SPEC-ASSISTANT-VERIFIED-AMENITIES-BUTTONS-001) | COMPLETADO | PASS | Auditoría en tiempo real de comodidades en el Asistente: implementadas funciones hasPowerBackup y hasWaterBackup sin fallbacks falsos. El botón '⚡ Servicios de Respaldo' reporta el conteo real de propiedades con planta eléctrica y permite filtrarlas con w_filter_power. Eliminado el input de texto libre en FloatingAssistantWidget sustituyéndolo por pie informativo y navegación táctil de alta conversión. Consulta de reserva guiada con enlace directo a Mis Viajes y WhatsApp. 22/22 tests unitarios pasando al 100%, tsc 0 errores, ESLint 0 errores. |
| 2026-10-10 | Rollback de Emergencia Listing Firebase (PROD-LISTING-CRASH-001) | COMPLETADO | PASS | Ejecutado rollback inmediato tras detección de crash en Home (TypeError reading '0' por ausencia de array images). Eliminado el documento listings/listing-1791637500000 de Firestore vía MCP (confirmado 404 Not Found). Producción restaurada al 100%. Fotos editadas permanecen seguras en local (docs/Fotos propiedad editadas/). |
| 2026-09-25 | Asistente Inteligente de Listing y Home (SPEC-LISTING-SMART-ASSISTANT-001) | COMPLETADO | PASS | Implementado Asistente VeneStay en 3 fases: 1) Engine lógico desacoplado (listingAssistantEngine.ts) con 8/8 tests Vitest. 2) Wizard de 3 fases en DirectRequestForm (motivo, acompañantes con auto-sincronización, fechas con sugerencias en calendario y mensaje formal >50 car.). 3) Modal Asistente VeneStay en Home con 6 preguntas esenciales, métodos de pago sin tasas (Binance, Pago Móvil, etc.) y WhatsApp direct. Validado tsc 0 errores, ESLint 0 errores, Vitest 14/14 pass. Próximo sprint: Evolución conversacional post-aprobación (subir comprobante y PDF por email). |
| 2026-09-22 | Auditoría Costos Google Secret Manager ($0.72) (SPEC-DOCS-SECRET-MANAGER-COST-AUDIT-001) | COMPLETADO | PASS | Identificada causa del costo mensual ($0.06/versión * 12). Auditoría en vivo de API arrojó 10 secretos (13 versiones activas) con 3 versiones duplicadas por rotación y 2 secretos huérfanos (`firestore-send-email-SMTP_PASSWORD`, `ACTION_CODE_URL`). Creado reporte y comandos de saneamiento en `docs/infrastructure/secret_manager_cost_audit.md`. |
| 2026-09-22 | Ruta Pública Mapa Interactivo /mapa y Botón Compartir (SPEC-PUBLIC-EXPLORE-MAP-ROUTE-001) | COMPLETADO | PASS | Creada la página pública `src/pages/PublicMapPage.tsx` con rutas `/mapa` y `/map` en `App.tsx`. Centrado panorámico en Lechería (`lat: 10.2030, lng: -64.6880`, `zoom: 14`) con pastillas de precio interactivas (`$XX`) y recuadro emergente `InfoWindow`. Header superior con marca VeneStay, contador en vivo de inventario, botón nativo Compartir (`navigator.share` / `clipboard`) y botón al catálogo. Añadido botón flotante *"Ver en Mapa"* en `Home.tsx`. Verificado con `tsc` (0 errores), ESLint (0 errores) y suites Playwright superadas al 100% (4/4 tests pass). |
| 2026-09-22 | Recuadro Emergente InfoWindow con Enlace a Propiedad (SPEC-LISTING-MAP-PRICE-POPUP-001) | COMPLETADO | PASS | Implementado recuadro emergente anclado al marcador seleccionado (`InfoWindow` de `@react-google-maps/api`) en `ListingMap.tsx`. Al pulsar el precio, despliega miniatura fotográfica, badge de disponibilidad/actual, precio por noche y título interactivo con enlace `href="/listing/:id"` y `target="_blank"` para abrir la propiedad en una nueva pestaña sin perder el contexto. Verificado con `tsc` (0 errores), ESLint (0 errores) y suite Playwright `tests/e2e/listing-map-properties.spec.ts` superada al 100% (2/2 tests pass). |
| 2026-09-22 | Mapa Listings con Vecindario y Zoom Dinámico (SPEC-LISTING-MAP-ALL-PROPERTIES-PRICES-001) | COMPLETADO | PASS | Implementada visualización de propiedades publicadas con coordenadas en Google Maps desde el detalle de listing. Adaptabilidad de zoom: zoom >= 14 muestra pastillas SVG con precios ($XX), zoom < 14 muestra pines compactos minimalistas. Clic en marcador despliega tarjeta flotante con vista previa y enlace a ficha. Cero costo adicional en Google Cloud Blaze (0 llamadas a Places/Geocoding API, 0 llamadas adicionales de Map Load por zoom). Suite Playwright tests/e2e/listing-map-properties.spec.ts ejecutada y superada al 100% (2/2 tests pass). |
| 2026-09-22 | Blindaje Edición Fotográfica en .gitignore (SPEC-GITIGNORE-PHOTO-EDITING-001) | COMPLETADO | PASS | Añadidas reglas a `.gitignore` para excluir carpetas de fotos inmobiliarias (`docs/Fotos propiedad/`, `docs/Fotos propiedad editadas/`, `docs/Fotos*/`, `.tempmediaStorage/`), proyectos de Photoshop/Affinity/GIMP (`*.psd`, `*.psb`, `*.afphoto`, `*.afdesign`, `*.xcf`), catálogos y metadatos de Lightroom/Capture One/Camera Raw (`*.lrcat*`, `*.xmp`, `.captureone/`, `*.cos`, `*.cop`), formatos RAW de cámara (`*.raw`, `*.dng`, `*.cr2`, `*.cr3`, `*.nef`, `*.arw`, etc.) y exportaciones maestras TIFF/HDR (`*.tif`, `*.tiff`, `*.hdr`, `*.exr`). Verificado con `git status` y `git check-ignore -v`. |
| 2026-09-13 | Conexión Content SIDs v2 y Despliegue Bot WhatsApp (SPEC-WHATSAPP-BOT-SIDS-V2-001) | COMPLETADO | PASS | Conectados los 4 nuevos Content SIDs v2 (`HX7d1788ba93bf2d43fc39fcb90ed225ad`, `HXc938dd6c0c4b810a66c354dee595b578`, `HX22c5bc78339365e53d8d26be2f9fe656`, `HX616d60b5aab191c6d778b40267b2e170`) en `interactive.ts`, `public/whatsapp_bot_demo.html` y `twilio_content_templates_setup.md`. 4/4 suites de pruebas pasan al 100%, compilación TypeScript 0 errores y Cloud Function `whatsappWebhook` redesplegada exitosamente en producción (Job ID: 1789314929472). Health check 200 OK. |
| 2026-09-12 | Sincronización Backend Cloud Functions Bot WhatsApp (SPEC-WHATSAPP-BOT-BACKEND-SYNC-001) | COMPLETADO | PASS | Trasladados los 3 rangos de precio por capacidad ($50-$300 USD) sin etiquetas de ubicación en `services.ts`, `interactive.ts` y `handler.ts`. Menú post-resultado con opción 2 a Asesor directo. Flujo de consulta de reserva amigable con orientación de correo y Mis Viajes en `messages.ts` y `handler.ts`. 4/4 suites de pruebas pasan al 100%, compilación exitosa y Cloud Function `whatsappWebhook` redesplegada exitosamente en producción en Firebase (Job ID: 1789240429548). |
| 2026-09-12 | Blindaje Raíz de Gobernanza SDD & Git Push (SPEC-SDD-SPEC-BEFORE-CODE-ENFORCEMENT-001) | COMPLETADO | PASS | Reforzadas directivas en GEMINI.md, agents.md, MEMORY_HOT.md y .cursorrules: 1) Prohibido modificar archivos sin spec previa aprobada por el usuario en turno anterior (freno de mano de herramientas). 2) Prohibición estricta de git push a cualquier rama o remoto sin autorización explícita previa del usuario. |
| 2026-09-11 | Edición Fotográfica Inmobiliaria Premium (SPEC-PHOTO-EDITING-REAL-ESTATE-001) | COMPLETADO | PASS | Dirección y edición de 12 fotos de propiedad con Image Prompt Engineer: 1) Master con sábanas y cortinas blancas y técnica window-pull. 2) Habitaciones secundarias con sábanas blancas hoteleras, caminos arena y cortinas de lino serenas. 3) Balcón con sombras rescatadas, mar turquesa y cielo despejado. 4) Sala y concepto abierto con coherencia cromática absoluta (lino crema y acentos navy). 5) Piscina con cables aéreos eliminados y agua cristalina. 6) Churuata y exteriores con rango dinámico balanceado. Exportadas en `docs/Fotos propiedad editadas/`. |

| 2026-09-10 | Simulador Local Interactivo WhatsApp Bot (SPEC-WHATSAPP-BOT-DEMO-SIMULATOR-001) | COMPLETADO | PASS | Actualizado `public/whatsapp_bot_demo.html` con la versión final del bot: 1) Paso 1 con 3 fechas guiadas. 2) Fichas realistas sin BCV ni calificaciones y con comodidades reales de Firestore. 3) Cero duplicados en cierre. 4) Catálogo de 7 plantillas oficiales de Twilio Content Builder con SIDs y preview. 5) Inventario real de Lechería. 6) Toggle interactivo entre modo botones y modo fallback texto TwiML. Activo en `http://localhost:3000/whatsapp_bot_demo.html`. |

| 2026-09-10 | Ficha Realista & Fix Doble Despacho Bot WhatsApp (SPEC-WHATSAPP-BOT-REALISTIC-CARD-001) | COMPLETADO | PASS | Replicado para todas las propiedades publicadas: 1) Eliminada tasa oficial BCV del precio. 2) Eliminada calificación no realista. 3) Sustituida sección de garantías por comodidades reales leídas directamente de Firestore (`formatRealAmenities`). 4) Corregido bug de doble despacho en fallback asíncrono de `webhook.ts`. 4/4 suites de tests al 100%, compilación exitosa y Cloud Function `whatsappWebhook` redesplegada exitosamente en producción en Firebase. |

| 2026-09-10 | Simplificación Paso 1 Fechas Bot WhatsApp (SPEC-WHATSAPP-BOT-STEP1-SIMPLIFIED-001) | COMPLETADO | PASS | Simplificado el Paso 1 de fechas a 3 opciones 100% interactivas y guiadas (Este fin de semana, Próxima semana, Fechas flexibles), eliminando la entrada libre de texto `date_custom` y añadiendo compatibilidad defensiva. Suites de tests pasando al 100%, compilación TypeScript 0 errores y Cloud Function `whatsappWebhook` redesplegada exitosamente en producción en Firebase. |

| 2026-09-10 | Bot WhatsApp Resiliente & Sincronización SDD v4.0 (SPEC-WHATSAPP-BOT-RESILIENT-001) | COMPLETADO | PASS | Push exitoso a `cerz30/qa` (commit `31b6355`). Implementado auto-recuperación asíncrona ante código `63027` de Meta/Twilio en `webhook.ts`, prioridad a clics de botones (`ButtonPayload`/`ListId`) en `handler.ts`, y suites de tests pasando al 100%. Sincronizada la gobernanza de SDD v4.0 en `agents.md`, `GEMINI.md`, `.cursorrules` y `docs/governance/`. Memoria viva lista para relevo de ventana limpia. |

| 2026-08-27 | Rediseño Wizard 4 Pasos Bot WhatsApp (SPEC-WHATSAPP-BOT-WIZARD-002) | COMPLETADO | PASS | Reestructurado el flujo del bot a Wizard interactivo guiado por botones: Paso 1 (Fechas & Calendario con filtro por blockedDates), Paso 2 (Capacidad 1-2, 3-4, 5-8 personas), Paso 3 (Rango de Precios dinámico), Paso 4 (Ficha recomendada con copy limpio `Esta es la propiedad disponible que coincide con tu búsqueda` eliminando tecnicismos). Opción 3 de bienvenida ajustada a estándar `Hablar con un Asesor` sin 'Humano'. Actualizado el simulador interactivo `public/whatsapp_bot_demo.html` y la State Machine en `functions/src/whatsapp/`. 4/4 suites de pruebas pasan al 100%, `tsc --noEmit` con 0 errores, ESLint 0 errores y Cloud Function `whatsappWebhook` redesplegada exitosamente en producción en Firebase. |
| 2026-08-27 | Alineación Visual & Copy Bot WhatsApp (SPEC-WHATSAPP-BOT-UI-ALIGN-001) | COMPLETADO | PASS | Alineada la máquina de estados, menús interactivos, fichas de listings con badges venezolanos, deep links UTM, entrega de reservas y atención de asesor en `functions/src/whatsapp/messages.ts` y `handler.ts` con el prototipo de referencia `public/whatsapp_bot_demo.html`. Las 4 suites de pruebas pasan al 100% (`test_whatsapp_webhook.js`, `test_whatsapp_handler.js`, `test_whatsapp_services.js`, `test_whatsapp_scheduler.js`), `tsc --noEmit` con 0 errores, ESLint con 0 errores severos y Cloud Function `whatsappWebhook` redesplegada exitosamente en producción en Firebase. |
| 2026-08-26 | Reseñas y Rating Realista (SPEC-LISTING-RATING-REALISTIC-001) | COMPLETADO | PASS | Implementada lógica centralizada `getListingReviewSummary` en `src/features/listings/utils/reviews.ts`. Propiedades con 0 reseñas muestran `★ Nuevo` si son nuevas (<= 30 días) o `★ 0 reseñas` / `★ 0 evaluaciones` si no son nuevas. Se eliminó la calificación ficticia de 5 estrellas por defecto en `ListingDetail.tsx`, `BookingPanel.tsx`, `DirectRequestForm.tsx`, `ListingCard.tsx`, `ListingReviews.tsx`, `CheckoutPage.tsx`, `AdminDashboard.tsx` y `ListingList.tsx`. Verificado con `tsc` (0 errores) y `lint` (0 errores). |
| 2026-08-24 | Gestión de Calendario Anfitrión (SPEC-HOST-CALENDAR-RESTRICTED-001) | COMPLETADO | PASS | Implementado `updateCalendarByToken` cloud function, `useHostCalendarByToken` hook, y `HostCalendarPage.tsx` para acceso sin Auth vía token. Añadido botón en Admin UI. Verificado `tsc` (0 errores) y `lint` (0 errores). |
| 2026-08-18 | Bug Fix Host Profile Display (SPEC-HOST-PROFILE-001-A + 001-B) | COMPLETADO | PASS | Parche de datos en Firestore: `hostName:"Luis Zabala"` y `hostAvatar` con URL real aplicados a los 4 listings (`listing-1778769400229`, `listing-1779549166840`, `listing-1780275845612`, `listing-1780872174378`). Corrección de código en `AdminDashboard.tsx`, `ListingList.tsx` y `HostContactCard.tsx` para usar `profileData?.displayName` sobre `user?.displayName` y fallback defensivo `!== 'Admin'`. Verificado `tsc` (0 errores) y `lint` (0 errores severos). |
| 2026-08-14 | Botón Flotante WhatsApp Home & Hero Hide (SPEC-HOME-HERO-WHATSAPP-003) | COMPLETADO | PASS | Implementado botón flotante Pill en esquina inferior derecha (`fixed bottom-6 right-4 sm:bottom-8 sm:right-8 z-50`) con animación deslizante de entrada de derecha a izquierda en Home, mensaje precargado en 1era persona (`¡Hola! Me gustaría recibir información y asistencia para reservar una propiedad en VeneStay.`) y ocultación limpia del Hero Banner. Verificado `tsc` (0 errores) y `npm run lint` (0 errores). |
| 2026-07-29 | Filtro Entornos Analytics (SPEC-ANALYTICS-ENV-FILTER-001) | COMPLETADO | PASS | Push exitoso a `cerz30/qa` y `cerz30/main` (`9e8dd91`). Localhost deshabilitado de enviar eventos a GA4 prod, con fallback amigable en consola `[DEV Mock Analytics]`. Validado `tsc` (0 errores) y `lint` (0 errores). |
| 2026-07-29 | Integración Google Analytics (SPEC-ANALYTICS-FIREBASE-001) & Auditoría QA | COMPLETADO | PASS | Push exitoso a `cerz30/qa` (`55c3693`). Omitidos del commit los scripts auxiliares de prueba (`list_users.js`, `test_booking.js`, `patch_complete_bookings.js`, `analytics.spec.ts`). Validado `tsc` (0 errores) y `lint` (0 errores). |
| 2026-07-28 | Parche Biografía Anfitrión (SPEC-HOST-CARD-BIO-PATCH-001) | COMPLETADO | PASS | Módulo cerrado y verificado (`tsc` 0 errores, `lint` 0 errores). Añadido soporte bivalente `bio`/`about`, biografía fallback de respaldo para propiedades sin perfil y formateo de idiomas con comas en `HostContactCard.tsx`. |
| 2026-07-28 | Guardado Perfil de Usuario (SPEC-AUTH-PROFILE-SAVE-FIX-001) | COMPLETADO | PASS | Módulo cerrado y verificado (`tsc` 0 errores, `lint` 0 errores). Removida sobreescritura forzada de `displayName` en `AuthContext.tsx`, sanitizado payload de `updateDoc` en `UserProfileSetup.tsx` omitiendo llaves protegidas de Firestore e igualados campos `bio` y `about`. |
| 2026-07-27 | Meta Pixel Integration (SPEC-META-PIXEL-001) | COMPLETADO | PASS | Módulo cerrado y verificado (`tsc` 0 errores, `lint` 0 errores). Script y tag de Meta Pixel (`ID: 1334924345232150`) añadidos a `index.html`. |
| 2026-07-26 | Contraste & Hover Reseña Mis Viajes (SPEC-UI-MYTRIPS-POLISH-002) | COMPLETADO | PASS | Módulo cerrado y verificado (`detect.mjs` 0 hallazgos, `tsc` 0 errores, `lint` 0 errores). Corregido contraste de badge "Estadía Finalizada" a dorado oscuro (#8a6d29), mejorada visibilidad de REF, fechas y totales, e implementada animación hover de estrella dorada rellena en botón "Dejar Reseña". |
| 2026-07-26 | Polish UI & Accesibilidad Mis Viajes (SPEC-UI-MYTRIPS-POLISH-001) | COMPLETADO | PASS | Módulo cerrado y verificado (`detect.mjs` 0 hallazgos, `tsc` 0 errores, `lint` 0 errores). Reemplazado color hexadecimal quemado por `text-brand-gold`/`text-amber-600`, añadido `aria-label` y foco visible en botón header, y garantizado touch target ≥44px en tarjetas móviles. |
| 2026-07-26 | Remoción Métodos de Pago & Polish UI Pasaporte (SPEC-UI-PASSPORT-POLISH-001) | COMPLETADO | PASS | Módulo cerrado y verificado (`tsc` 0 errores, `lint` 0 errores). Removida la sección TransactionalEngine y PaymentMethodModal de ProfileSettings.tsx. Condicionalizado badge "Anfitrión Verificado" a rol host y corregida animación de guardar en UserProfileSetup.tsx. |
| 2026-07-25 | Dashboard UI Polish (SPEC-UI-DASHBOARD-POLISH-001) | COMPLETADO | PASS | Módulo cerrado y verificado (`detect.mjs` 0 advertencias, `tsc` 0 errores). Reemplazados spinners caseros por Loader2 en AdminDashboard.tsx y KYCAuditPanel.tsx y mejorado contraste en ListingForm.tsx. |
| 2026-07-25 | Listings Map Polish (SPEC-UI-LISTING-POLISH-001) | COMPLETADO | PASS | Módulo cerrado y verificado (`detect.mjs` 0 advertencias, `tsc` 0 errores). Reemplazado `animate-bounce` por `animate-pulse` en ListingMap.tsx. |
| 2026-07-25 | Home Page UI Polish (SPEC-UI-HOME-POLISH-001) | COMPLETADO | PASS | Módulo cerrado y verificado (`detect.mjs` 0 advertencias, `tsc` 0 errores, `lint` 0 errores). Corregido contraste de color en CTA primario (`text-[#0b1120]`), adaptado Hero responsive (`min-h-[65vh]`) y eliminado código sobrante. |
| 2026-07-25 | Chat Email Notification + Presence (SPEC-CHAT-EMAIL-NOTIFICATION-PRESENCE-001) | COMPLETADO | PASS | Desplegada Cloud Function onChatMessageCreated (us-central1, 2nd Gen). Heartbeat de presencia usePresence() activo en App.tsx. Verificar manualmente enviando mensaje desde huésped/anfitrión y confirmar llegada de email. |
| 2026-07-25 | Bloqueo/Desbloqueo Calendario Anfitrión (SPEC-HOST-CALENDAR-UNBLOCK-PAST-DATES-001) | COMPLETADO | PASS | Módulo cerrado y verificado (`tsc` 0 errores, `lint` 0 errores). Inhabilitadas fechas pasadas en horario Caracas y añadido botón "Desbloquear Rango" granular. |
| 2026-07-25 | Redirección de Sesión Reseña Mis Viajes (SPEC-MYTRIPS-REVIEW-LINK-001) | COMPLETADO | PASS | Implementado handleReviewClick en MyTrips con búsqueda asíncrona del reviewToken y Loader2 state. |
| 2026-07-24 | Animación Botones Mis Viajes (SPEC-MYTRIPS-HOVER-ANIM-001) | COMPLETADO | PASS | Módulo cerrado y verificado. Igualada la fluidez del hover en botones Chat y Dejar Reseña con el botón Ver Resumen. |
| 2026-07-24 | Exportar Usuarios CSV (SPEC-ADMIN-EXPORT-USERS-001) | COMPLETADO | PASS | Módulo cerrado y verificado. Botón implementado en Admin Dashboard (KYCAuditPanel) con Cloud Function paginada para administradores. |
| 2026-07-23 | Optimización UX Móvil ListingDetail (SPEC-LISTING-MOBILE-UX-001) | COMPLETADO | PASS | Módulo cerrado y verificado. Eliminados controles redundantes en sección 04 móvil y reemplazados por tarjeta informativa del modelo de pago 20%/80%. |
| 2026-07-23 | Flujo Completo de Reseñas (SPEC-REVIEWS-WORKFLOW-001) | COMPLETADO | PASS | Módulo cerrado y verificado (`tsc` 0 errores en frontend y functions). Implementados tipos COMPLETED, getPendingReviewSessionByToken, hook URL listener (?review=id), botón en MyTrips, cronCompleteBookings y trigger Cloud Function. |
| 2026-07-23 | Badge Ocupación Realista (SPEC-LISTINGS-DEMAND-BADGE-001) | COMPLETADO | PASS | Módulo cerrado y verificado. Badge "Muy solicitado" renderiza condicionalmente si la ocupación proyectada a 30 días es ≥50%. |
| 2026-07-23 | Verificación Telefónica (Cambio a SMS Principal) | COMPLETADO | PASS | Módulo cerrado y verificado (`tsc` 0 errores, linter 0 errores). Componente renombrado a PhoneVerificationCard y SMS configurado como principal. |
| 2026-07-21 | Ampliación Timeout Pago (SPEC-BOOKING-TIMEOUT-24H) | COMPLETADO | PASS | Módulo cerrado y verificado (`tsc` 0 errores, `lint` 0 errores). Transición de auto-cancelación ampliada a 24h. |
| 2026-07-21 | Subida de Pagos Mis Viajes (MyTrips) | COMPLETADO | PASS | Prueba local de envío de comprobantes de pago por parte del usuario y verificación de subcolección `payments`. |
| 2026-07-17 | Integración de QA a Main | COMPLETADO | PASS | Push exitoso desde rama `qa` a `main` en repositorio fork (`cerz30/main`) y producción (`origin/main`). Incluye unificación de UX a Verificación Telefónica con fallback automático a SMS (`SPEC-AUTH-UNIFIED-PHONE-VERIFICATION-002`) y consulta pre-reserva sin fricción (`SPEC-CHECKOUT-SOFT-CONSULTA-001`). Vercel desplegando en producción. |
| 2026-07-14 | Integración a Main & Dominio Custom Autenticación (`venestay.com`) | COMPLETADO | PASS | Push exitoso a `main` en repositorios `cerz30/VeneStay` y `Venestay/venestay`. Regla de reescritura en `vercel.json` (`/__/auth/:path*`) y `VITE_FIREBASE_AUTH_DOMAIN=venestay.com` verificados en producción con candado SSL sin alertas de seguridad. |
| 2026-07-14 | Consulta y Pago sin Fricción + Modal P2P (SPEC-CHECKOUT-SOFT-CONSULTA-001) | COMPLETADO | PASS (`tsc` 0 errores, `Vitest` 3/3, `Playwright` 2/2, `run-validation.cjs` 12 PASS) | Módulo validado autónomamente en terminal y E2E sin regresiones. Listo para merge a rama `qa` o continuar con siguientes tareas en S05. |
| 2026-07-14 | Páginas Legales Soft KYC & Enlaces UI (SPEC-LEGAL-PAGES-001) | COMPLETADO | PASS (`tsc --noEmit` 0 errores, linter 0 warnings en nuevos archivos) | Módulo cerrado y verificado en producción `main`. Listo para continuar con siguientes prioridades de S05. |
| 2026-07-13 | Twilio WhatsApp OTP Integration (SPEC-AUTH-WHATSAPP-001) | COMPLETADO | PASS | Despliegue en vivo en Firebase Cloud Functions (`us-central1`) de `sendWhatsAppOTP` y `confirmWhatsAppOTP` usando la plantilla oficial WABA (`HXed4fa6e39943eb13205dfca6a0c05da3`). Blindaje 100% de `functions/.env` verificado en `.gitignore`. |
| 2026-07-12 | Placeholder Avatar en Perfil & Pasaporte (SPEC-PASSPORT-AVATAR-PLACEHOLDER-001) | COMPLETADO | PASS | Se eliminó el fallback aleatorio a pravatar.cc al crear perfiles e interfaces y se implementó el placeholder premium oficial en Perfil, Pasaporte y Navbar. Verificar visualmente en browser o continuar con tareas de S05. |
| 2026-07-08 | Flujo de Cobro 20/80 — VeneStay Payments (SPEC-CHECKOUT-PAY-001 v2.0) | EN PROGRESO | PARCIAL (tsc OK, lint en curso) | 1) Ejecutar `node scripts/seed-venestay-payments.js` para crear `config/venestay_payments` en Firestore. 2) Modificar `functions/src/templates/booking-pdf.ts` para incluir sección "INSTRUCCIONES PARA EL PAGO DEL SALDO (80%)". 3) Verificación manual en `localhost:3000`. Código de referencia en `docs/plans/spec_checkout_payment_venestay_future.md`. |
| 2026-07-04 | Integración de QA a Main | COMPLETADO | PASS | Push exitoso desde rama qa a main en repositorio fork (`cerz30/main`) con optimizaciones de rendimiento y UX en login. |
| 2026-07-04 | Optimización Enrutamiento & Red Listings (SPEC-PERF-LISTING-OPTIMIZATION-001) | COMPLETADO | PASS | Tiempo de enrutamiento reducido en un 95.8% (de 1,787 ms a 74 ms) al navegar directo a /listing/:id. Se erradicó el 100% de las peticiones HTTP concurrentes a DolarApi desde las tarjetas. |
| 2026-07-04 | Optimización Login KYC (SPEC-AUTH-LOGIN-FRICTION-001) | COMPLETADO | PASS | Se eliminó el bloqueo de correo no verificado en el modal al iniciar sesión, permitiendo acceso directo a la app. La verificación se mantiene centralizada en Mi Pasaporte y Checkout Guard. |
| 2026-07-02 | Integración de QA a Main | COMPLETADO | PASS | Push exitoso desde fork personal (`cerz30/qa`) a producción (`origin/main` y `cerz30/main`). Vercel desplegando en producción. |
| 2026-07-01 | Email Verification via OTP (SPEC-AUTH-EMAIL-OTP-001) | PLANIFICADO | N/A | Spec guardada en `docs/specs/spec_auth_email_otp.md`. Pendiente activar Nodo 3 para implementar Cloud Functions (`sendEmailOTP` / `confirmEmailOTP`) y componente UI (`EmailVerificationCard`). |
| 2026-07-01 | Twilio WhatsApp OTP Setup (SPEC-AUTH-WHATSAPP-001) | COMPLETADO | PASS | 1) Conectar teléfono de prueba ('join <keyword>') al Sandbox Twilio (+14155238886). 2) Probar validación de número y recepción del código OTP en Pasaporte / KYC. |
| 2026-06-30 | Twilio WhatsApp OTP Setup (SPEC-AUTH-WHATSAPP-001) | PLANIFICADO | N/A | El usuario creó cuenta Twilio Sandbox (+14155238886). Pendiente: 1) Conectar teléfono de prueba ('join <keyword>'). 2) Configurar 3 secretos en Firebase CLI (`TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_WHATSAPP_NUMBER`). 3) Activar Nodo 3 para implementar librería `twilio` en `auth.functions.ts` y desplegar. |
| 2026-06-27 | Fix Validaciones QA (G3 & G12) | COMPLETADO | PASS | Continuar con Estrategia de Auditoría Playwright. |
| 2026-06-27 | Estrategia de Auditoría Global Playwright | PLANIFICADO | N/A | Elegir Opción A (Iterativa) u Opción B (Masiva) para ejecutar las suites. |
| 2026-06-27 | Chat Badge Mis Viajes (SPEC-MYTRIPS-CHAT-BADGE-001) | COMPLETADO | PASS | Verificar visualmente en el browser el badge rojo en la tarjeta de reserva del huésped. |
| 2026-06-25 | Fecha Nacimiento & KYC Checkout Unificación (SPEC-PASSPORT-004 / SPEC-CHECKOUT-CANBOOK-UNIFY) | COMPLETADO | PASS | Pruebas visuales en vivo exitosas en Checkout. Flujo desbloqueado. |
| 2026-06-23 | Playwright E2E: Passport Auth | COMPLETADO | PASS | Módulo de pruebas E2E configurado y pasando exitosamente. |
| 2026-06-23 | Fix SMTP Secrets (SPEC-AUTH-MAILER-001) | COMPLETADO | PASS | Probar manualmente el reenvío de correo (Despliegue COMPLETADO). |
| 2026-06-23 | KYC (Auth) - Plantillas de Correo Premium | COMPLETADO | PASS | Configurar secrets de SMTP en Google Secret Manager y desplegar funciones. Realizar pruebas manuales de registro y reset de password. |
| 2026-06-23 | Fix Bug: AuthModal State Reset | COMPLETADO | OK | Se corrigió el bug donde AuthModal retenía el estado de unverifiedEmailWarning al reabrirse. |
| 2026-06-22 | Push a Github QA | COMPLETADO | PASS | Push exitoso a cerz30 qa con la Fase 1 de KYC y validaciones de Auth. |
| 2026-06-22 | Ejecución de VeneStay Validation Skill | COMPLETADO | PASS | Continuar con revisión de módulo solicitado u optimización de código. |
| 2026-06-21 | Ajustes PDF: Badge y Normas (SPEC-PDF-RULES-LAYOUT) | COMPLETADO | OK | Implementado en booking-pdf.ts y probado sin errores. |
| 2026-06-21 | Restricciones en Checkout (Pago Pendiente) y Tiempo de Pago (SPEC-CHECKOUT-PAYMENT-RESTRICTION) | COMPLETADO | OK | Validaciones de compilación y lint exitosas. |
| 2026-06-21 | Restringir Checkout en Modo Solicitud (SPEC-CHECKOUT-REQUEST-BLOCK) | COMPLETADO | OK | Validaciones de compilación completadas exitosamente. |
| 2026-06-21 | Omitir Modal KYC en Pago de Reserva de Prueba (SPEC-DASHBOARD-002) | COMPLETADO | OK | Validaciones de compilación y lint completadas. Pruebas manuales locales. |
| 2026-06-20 | Spec: Ocultar Datos Anfitrión en Checkout (Futuro) | PLANIFICADO | PENDIENTE | Documentado en `docs/plans/spec_checkout_payment_venestay_future.md` |
| 2026-06-20 | Visualización de Huéspedes en Miniaturas (SPEC-LISTINGS-001) | COMPLETADO | OK | Pruebas manuales locales por parte del usuario. |
| 2026-06-20 | Corrección de Tipos en kyc.functions.ts | COMPLETADO | OK | Ninguna. Errores de linting de TypeScript resueltos. |
| 2026-06-19 | Implementación de Mensajes Rápidos del Anfitrión (Quick Replies) | COMPLETADO | OK | Pruebas manuales en el entorno local para el panel de administración. |
| 2026-06-19 | Implementación de TravelerDNA & Umbrales de Checkout | COMPLETADO | OK | Validaciones exitosas, listo para pruebas locales en el navegador. |
| 2026-06-19 | Despliegue de Cloud Functions | COMPLETADO | OK | Ejecutar npm audit fix para resolver G9 y re-validar rama. |
| 2026-06-18 | Planificación Soft KYC (CNE) Seguro | COMPLETADO | PENDIENTE | Ejecutar Specs Atómicas (SPEC-AUTH-KYC-001 a 004) en la próxima sesión. |
| 2026-06-18 | Fix URLs Plantillas Email (SPEC-EMAIL-URL-FIX-001) | COMPLETADO | OK | Desplegar functions: `firebase deploy --only functions`. |
| 2026-06-18 | Pausa de Sesión (Pruebas pendientes) | COMPLETADO | OK | Se continuará con las pruebas manuales de los correos y PDF adjunto en otra conversación. |
| 2026-06-18 | PDF Resumen Estadía Email Confirmado (SPEC-EMAIL-PDF-ATTACH-001) | COMPLETADO | OK | (Manual) Verificar en el flujo de confirmación que el huésped recibe un email con un PDF adjunto del resumen de la estadía. |
| 2026-06-18 | Fix Triggers Email Pago (SPEC-EMAIL-TRIGGERS-FIX-001) | COMPLETADO | OK | Prueba manual en localhost:3000: aprobar reserva, subir pago, verificar pago. Verificar que llegan los 3 correos faltantes. |
| 2026-06-18 | Documentación de Plantillas de Email y Flujo Huésped | COMPLETADO | OK | Proceder con la validación manual del correo del huésped en el entorno local. |
| 2026-06-18 | Migración Triggers Firestore v1→v2 (SPEC-NOTIFICATIONS-001/002) | COMPLETADO | OK | Realizar prueba en vivo: hacer reserva en localhost:3000 y verificar que llegan los correos. |
| 2026-06-17 | Optimización de Imágenes (.tempmediaStorage) | COMPLETADO | OK | Integrar las imágenes optimizadas en el listado de la propiedad. |
| 2026-06-16 | Pausa de Sesión (Despliegue a QA local) | COMPLETADO | OK | Se continuará con el flujo de pruebas de notificaciones en otra conversación. |
| 2026-06-16 | Conexión DEV a Nube (Desactivar Emulador Local) | COMPLETADO | OK | Reiniciar npm run dev y desplegar functions. |
| 2026-06-16 | Resolución de crash interno del emulador de Firestore | COMPLETADO | OK | Proceder con validaciones de publicación local. |
| 2026-06-14 | Registro Image Prompt Engineer (VENESTAY_AGENT_PROMPT_SDD) | COMPLETADO | OK | Utilizar el agente cuando se requiera optimización o edición de imágenes de listings. |
| 2026-06-14 | Habilitación Emuladores Firebase (SPEC-INFRA-001 v2) | COMPLETADO | PENDIENTE | Levantar `firebase emulators:start` y probar flujo de notificaciones. |
| 2026-06-13 | KYC Loop & Redirección Reservas (ProfileSettings) | COMPLETADO | OK | Implementar la Spec de Flexibilización de Pagos. |
| 2026-06-13 | Spec: Flexibilización de Pagos a +8h | PLANIFICADO | PENDIENTE | Ejecutar implementación técnica en MyTrips.tsx. |
| 2026-06-12 | Mejora del Ecosistema de Agentes (IMPL-AGENTS-S05-01) | COMPLETADO | OK | Ninguna. Ecosistema de agentes y validaciones completamente operativo. |
| 2026-06-12 | Corrección QA Gate (Dependencias G3, G8, G9) | COMPLETADO | OK | Proceder a integrar qa a main. |
| 2026-06-12 | Permisos Firestore Pasaporte (cerz@venestay.com) | COMPLETADO | OK | Copiar reglas a consola Firebase. |
| 2026-06-12 | Permisos Firestore Pasaporte (cerz@venestay.com) | COMPLETADO | OK | Copiar reglas a consola Firebase. |
