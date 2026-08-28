# SPEC-LISTING-DEEPLINK-ROUTING-004: Normalización de Enlaces Profundos (Deep Links) y Compatibilidad de Rutas Singular/Plural con Parámetros UTM

## Metadatos
- **ID:** `SPEC-LISTING-DEEPLINK-ROUTING-004`
- **Módulos:** 
  - Frontend Routing & Detalle: `src/App.tsx`, `src/features/listings/hooks/useListingDetail.ts`, `src/services/listing-service.ts`
  - WhatsApp Bot DeepLink Generator: `functions/src/whatsapp/services.ts`
- **Sprint:** S05 — Admin Tools & Maintenance
- **Prioridad:** P0 (Crítica — Enlaces de WhatsApp a la web fallan en producción)
- **Estado:** PROPOSED (Esperando revisión y aprobación del usuario)
- **Dependencias:** `SPEC-WHATSAPP-BOT-INTERACTIVE-003`

---

## 1. Descripción del Problema & Diagnóstico

### 1.1 Síntomas Observados
Al hacer clic en los enlaces de propiedades generados por el bot de WhatsApp (ej: `https://venestay.com/listings/exclusivo-town-house-vista-a-a-playa?id=listing-1787782838575&utm_source=whatsapp...`):
1. El usuario aterriza en una **pantalla en blanco** (`blank page`) sin contenido ni error visible.
2. La prueba automatizada de Playwright (`TEST 1`) confirmó:
   - `HTTP Status: 200`
   - `Title: VeneStay | Alquileres Premium en Lechería & Venezuela`
   - `Contenido renderizado: [VACÍO]`

### 1.2 Causa Raíz Técnica
1. **Discrepancia de Rutas en React Router (`App.tsx`):**
   - La aplicación solo tiene registrada la ruta en **singular**: `<Route path="/listing/:id" element={<ListingDetail />} />`.
   - El bot construye la URL en **plural**: `https://venestay.com/listings/:slug?id=...`.
   - React Router no encuentra una ruta que coincida con `/listings/...` y renderiza el fallback vacío de rutas no coincidentes.
2. **Resolución de Identificador en `useListingDetail.ts`:**
   - El hook actual lee `const { id } = useParams<{ id: string }>();` y consulta Firestore directamente con ese valor (`getListingById(id)`).
   - Cuando la URL contiene un slug legible (ej: `exclusivo-town-house-vista-a-a-playa`) y el ID real viene en el query parameter `?id=listing-1787782838575`, el hook intenta buscar un documento con el ID del slug, fallando silenciosamente.
3. **Dominio Canónico:**
   - El bot genera `https://venestay.com/...`, el cual produce un redireccionamiento HTTP 307 hacia el dominio canónico de producción `https://www.venestay.com/...`.

---

## 2. Solución Propuesta & Arquitectura Técnica

### 2.1 Mapeo de Rutas en `src/App.tsx`
Se agregan rutas de compatibilidad tanto para `/listing/:id` como para `/listings/:id` y `/listings/:slug`:

```tsx
// Soporte dual: singular y plural
<Route path="/listing/:id" element={<ListingDetail />} />
<Route path="/listings/:id" element={<ListingDetail />} />
```

### 2.2 Resolución Resiliente de ID en `src/features/listings/hooks/useListingDetail.ts`
El hook debe implementar una cascada de resolución de 3 niveles:
1. **Nivel 1 (Query Param):** Si existe `searchParams.get('id')`, usarlo como ID prioritario.
2. **Nivel 2 (Direct ID / Param):** Si `id` de `useParams` comienza con `listing-` o coincide con un ID de documento Firestore, usarlo.
3. **Nivel 3 (Slug Lookup Fallback):** Si `id` es un slug textual, consultar Firestore por el campo `slug` o extraer el ID si viene embebido.

```typescript
// Cascada de resolución
const paramId = id;
const queryId = searchParams.get('id');
const targetId = queryId || paramId;
```

### 2.3 Normalización de URLs en el Bot (`functions/src/whatsapp/services.ts`)
Actualizar la función `buildDeepLink` para generar URLs canónicas con `www` y la ruta directa `/listing/${listingId}` manteniendo los parámetros UTM:

```typescript
export function buildDeepLink(
  listingId: string,
  slug: string,
  capacityKey: string,
  priceRangeId: string
): string {
  return `https://www.venestay.com/listing/${encodeURIComponent(
    listingId
  )}?utm_source=whatsapp&utm_medium=bot&utm_campaign=lecheria-bot&utm_content=${encodeURIComponent(
    capacityKey
  )}-${encodeURIComponent(priceRangeId)}`;
}
```

---

## 3. Criterios de Aceptación (QA Gates)

- [ ] **CA-1 (Ruta Plural `/listings/`):** Al navegar a `https://www.venestay.com/listings/cualquier-slug?id=listing-1787782838575`, la página debe cargar la propiedad completa (título, fotos, precio, calendario).
- [ ] **CA-2 (Ruta Singular `/listing/`):** Al navegar a `https://www.venestay.com/listing/listing-1787782838575`, la página debe cargar idénticamente sin errores.
- [ ] **CA-3 (Preservación de UTMs):** Los parámetros `utm_source`, `utm_medium`, `utm_campaign` y `utm_content` no deben interferir con la carga de la propiedad ni provocar re-renders infinitos.
- [ ] **CA-4 (Generación en Bot):** `buildDeepLink` en el backend debe generar URLs con formato `https://www.venestay.com/listing/...`.
- [ ] **CA-5 (Pruebas Automatizadas Playwright):** Ejecución de suite Playwright verificando HTTP 200 y renderizado del DOM de la propiedad para ambos formatos de URL.

---

## 4. Plan de Implementación

1. **Fase 1 (Frontend Routing):** Editar `src/App.tsx` para agregar la ruta `/listings/:id`.
2. **Fase 2 (Frontend Hook):** Actualizar `src/features/listings/hooks/useListingDetail.ts` con la cascada de resolución (`searchParams.get('id') || id`).
3. **Fase 3 (Backend Bot Services):** Actualizar `functions/src/whatsapp/services.ts` en `buildDeepLink` con el dominio canónico `www` y ruta `/listing/`.
4. **Fase 4 (Playwright Verification):** Ejecutar prueba e2e con Playwright para ambas URLs y verificar contenido en vivo.
5. **Fase 5 (Deploy Backend & Frontend):** Desplegar Cloud Function y verificar en producción.
