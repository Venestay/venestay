# SPEC-WHATSAPP-PAYMENT-SELECTOR-004: Selector Progresivo de Método de Pago en WhatsApp (Pago Móvil Tasa USDT / Binance / Zelle)

> **Estado:** COMPLETADA · QA GATE PASS  
> **Fecha:** 2026-12-04  
> **Módulo:** WhatsApp Bot Checkout (`functions/src/whatsapp/*`, `functions/src/services/whatsapp/*`)  
> **Sprint:** S05

---

## 1. Objetivo

Reemplazar el bloque monolítico de cuentas bancarias en `STEP_PAYMENT_GATEWAY` por un **selector interactivo tocable (`sendList`)** que:
1. Lee progresivamente desde `config/venestay_payments` en Firestore qué métodos están activos (`enabled`) y sus datos (cuenta bancaria común, Binance email/ID, Zelle, y **tasa USDT** para Pago Móvil).
2. Muestra solo los métodos habilitados en un menú limpio (`pay_pago_movil`, `pay_binance`, `pay_zelle`).
3. Al elegir un método, muestra **solo los datos de ese método** en formato limpio y fácil de copiar en celular:
   - **Pago Móvil:** calcula y muestra el **monto exacto en Bolívares** (`deposit20 * usdtRateBs`) si `usdtRateBs > 0`, junto con Banco, Cédula/RIF, Teléfono y Titular.
   - **Binance Pay:** muestra monto en **USDT**, Email y/o Binance ID y Titular.
   - **Zelle:** muestra monto en **USD**, Correo, Titular y recordatorio de concepto seguro.
4. Permite cambiar de método tocando o escribiendo `cambiar` / `pago movil` / `binance` / `zelle` en cualquier momento antes de enviar la captura o PDF.
5. Deja lista la estructura (`PaymentMethodKey`) para enchufar métodos automáticos en Fase 2 (`stripe_checkout`, `binance_pay_api`, `c2p_api`) sin reescribir el flujo.

---

## 2. Criterios de Aceptación (QA Gate)
- `npm --prefix functions run build` → `0` errores
- `npx vitest run functions/src/` → 100% PASS
- `eslint` en archivos modificados → `0` errores
