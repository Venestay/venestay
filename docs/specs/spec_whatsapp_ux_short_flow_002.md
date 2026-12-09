# SPEC-WHATSAPP-UX-SHORT-FLOW-002: Acortamiento Inteligente del Flujo WhatsApp (Fechas en 1er Menú + Salto Adaptativo de Presupuesto)

> **Estado:** COMPLETADA · QA GATE PASS  
> **Fecha:** 2026-12-04  
> **Módulo:** WhatsApp Bot (`functions/src/whatsapp/*`, `functions/src/services/whatsapp/*`)  
> **Sprint:** S05  
> **Contexto:** Catálogo activo de 18 propiedades en Lechería.

---

## 1. Objetivo

Reducir el número de interacciones necesarias para ver fotos reales y reservar en WhatsApp, sin perder el filtro de presupuesto cuando el inventario disponible es amplio:

1. **Fechas en el Primer Menú (`MAIN_MENU` + `STEP_1_DATES` fusionados):**
   - Cuando `bookingLookupMenu === false` (default), el primer menú (`sendList`) muestra directamente las 4 opciones de fechas + `👤 Hablar con un Asesor`, ahorrando 1 paso completo desde el primer saludo.
   - También acepta texto libre de fechas (ej: `"15 al 18 dic"`) directo desde `MAIN_MENU`.
2. **Salto Inteligente de `STEP_3_PRICE` (umbral = 5 propiedades libres):**
   - Al seleccionar cantidad de personas (`STEP_2_CAPACITY`), consulta disponibilidad real (`price_all`):
     - **0 libres** (con fechas exactas): informa inmediatamente sin hacer elegir presupuesto en vano.
     - **1 a 5 libres**: salta `STEP_3_PRICE` y muestra al instante la primera propiedad con foto + botón `🔄 Ver otra opción`.
     - **> 5 libres** (ej. catálogo de 18 propiedades con amplia disponibilidad): muestra `STEP_3_PRICE` con los 3 rangos + 4ª opción `✨ Ver todas (sin filtro de precio)`.

---

## 2. Criterios de Aceptación (QA Gate)
- `npm --prefix functions run build` → `0` errores
- `npx vitest run functions/src/` → 100% PASS (incluyendo nuevos tests de menú directo con fechas y salto adaptativo ≤ 5 vs > 5 propiedades)
- `npm run lint` → `0` errores
