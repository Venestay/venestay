# WebMCP & Testing E2E con Playwright en VeneStay

Este documento define la arquitectura, fundamentos y casos de uso de **WebMCP (Web Model Context Protocol)** en VeneStay, enfocándose en su aplicación como arnés de pruebas automatizadas y puente para agentes de navegación.

---

## 1. Fundamentos y Especificación

**WebMCP** es una adaptación del protocolo *Model Context Protocol (MCP)* promovida en el marco del **W3C Web Machine Learning Community Group**. Su objetivo principal es permitir que las aplicaciones web expongan funciones y herramientas semánticas estructuradas directamente a través del contexto del navegador (`window.modelContext` o `document.modelContext`).

### Problema Resuelto
- **Fragilidad de Selectores:** Los tests E2E y los agentes web convencionales dependen de selectores CSS (`[data-testid="..."]`, `button`, clases dinámicas de Tailwind). Un cambio estético o de refactorización visual quiebra las pruebas.
- **Coste y Alucinaciones:** Los modelos multimodales de visión son lentos, propensos a clics erróneos y consumen excesivos tokens.
- **Acceso Semántico Tipado:** Con WebMCP, los agentes y frameworks de pruebas invocan operaciones de negocio (`searchListings`, `calculateQuote20_80`) con validación de tipos JSON Schema y resultados estructurados en microsegundos.

---

## 2. Implementación en VeneStay (`src/features/webmcp/`)

La arquitectura sigue el patrón **FSD-lite** de VeneStay:

```text
src/features/webmcp/
├── types.ts              # Contratos de WebMCP (ToolDefinition, ModelContext, Schemas)
├── modelContext.ts       # Registro seguro en memoria e inyección en window.modelContext
├── tools/
│   └── listing.tools.ts  # Herramientas expuestas (calculateQuote20_80, searchListings)
└── index.ts              # Punto de entrada e inicializador initWebMCP()
```

### Herramientas Expuestas

1. `calculateQuote20_80`:
   - **Propósito:** Calcula la división del modelo financiero UCP de VeneStay (20% custodia garantizada y 80% directo al anfitrión en check-in).
   - **Parámetros:** `pricePerNight: number`, `nights: number`.
   - **Respuesta:** `{ pricePerNight, nights, subtotal, custody20, hostDirect80, currency: 'USD' }`.

2. `searchListings`:
   - **Propósito:** Filtra alojamientos disponibles según ciudad, rango de precios o palabras clave.
   - **Parámetros:** `{ query?: string, city?: string, minPrice?: number, maxPrice?: number }`.

---

## 3. Uso en Pruebas E2E con Playwright

Playwright puede interactuar con el contexto de la página a través de `page.evaluate()`, permitiendo probar la disponibilidad de herramientas y validar reglas de negocio en el entorno real del navegador:

```typescript
import { test, expect } from '@playwright/test';

test('WebMCP expone calculateQuote20_80 y calcula correctamente', async ({ page }) => {
  await page.goto('/');

  // 1. Verificar registro del contexto en window
  const isAvailable = await page.evaluate(() => typeof window.modelContext !== 'undefined');
  expect(isAvailable).toBe(true);

  // 2. Invocar herramienta de cálculo financiero 20/80
  const quote = await page.evaluate(async () => {
    return await window.modelContext?.executeTool('calculateQuote20_80', {
      pricePerNight: 100,
      nights: 4,
    });
  });

  expect(quote).toEqual({
    pricePerNight: 100,
    nights: 4,
    subtotal: 400,
    custody20: 80,
    hostDirect80: 320,
    currency: 'USD',
  });
});
```

---

## 4. Salvaguardas de Seguridad (Reglas SDD v4.0)

1. **Solo Lectura y Cálculo en Cliente:** Las herramientas expuestas en WebMCP del cliente nunca ejecutan mutaciones transaccionales ni escriben en campos restringidos (`kycPhase`, `canBook`, `trustSignals`, `bookingStatus`).
2. **Confirmación Humana Obligatoria:** Si a futuro se exponen herramientas de creación de reservas o pagos, la ejecución WebMCP debe requerir un modal o confirmación explícita de usuario en la interfaz antes de delegar la llamada a Cloud Functions con Firebase Admin SDK.
