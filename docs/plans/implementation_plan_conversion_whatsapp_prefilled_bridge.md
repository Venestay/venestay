# Plan de Implementación y Revisión Técnica: Puente Web-to-WhatsApp Estructurado & Low Friction

> **Documento:** PLAN DE IMPLEMENTACIÓN Y REVISIÓN DE AGENTE (SDD v4.0)  
> **Referencia:** `SPEC-CONVERSION-WHATSAPP-PREFILLED-BRIDGE-001`  
> **Archivo:** `docs/plans/implementation_plan_conversion_whatsapp_prefilled_bridge.md`  
> **Fecha:** 2026-10-16  
> **Sprint:** S05  
> **Objetivo:** Documento técnico estructurado para revisión y auditoría por un Agente Técnico / Revisor Senior antes y durante la ejecución.

---

## 1. Resumen Ejecutivo y Motivación

| Dimensión | Estado Actual | Estado Objetivo con esta Implementación |
| :--- | :--- | :--- |
| **Fricción de Entrada** | Formulario en `DirectRequestForm.tsx` bloquea a usuarios no autenticados (`onOpenAuth('login')`) y con Trust Score `< 25%`. | Se ofrece un botón directo y hospitalario para consultar o apartar vía WhatsApp con datos ya computados. |
| **Carga Operativa 24/7** | Usuarios escriben mensajes vacíos a WhatsApp (*"Hola, ¿está disponible?"*), obligando a soporte a preguntar fechas, inmueble y sacar cuentas a mano. | El enlace `wa.me` inyecta automáticamente título, fechas, huéspedes, desglose 20/80 y link directo. |
| **Cumplimiento Legal** | Sin empresa registrada aún (Meta Business API oficial bloqueada). | Solución 100% compliant basada en enlace `wa.me` nativo + WhatsApp Business App sin riesgo de baneo. |
| **Conversión Web** | Fuga silenciosa de prospectos. | Captura de leads de alta intención con datos estructurados y micro-copy de confianza 20/80. |

---

## 2. Mapa de Cambios y Alcance FSD

```
VeneStay/
└── src/
    ├── features/
    │   └── listings/
    │       ├── utils/
    │       │   ├── whatsappBooking.ts                  <-- [CREAR] Helper puro de generación de mensajes y URL wa.me
    │       │   └── __tests__/
    │       │       └── whatsappBooking.test.ts          <-- [CREAR] Suite completa Vitest (cobertura 100%)
    │       └── components/
    │           ├── DirectRequestForm.tsx               <-- [MODIFICAR] Añadir botón WhatsApp estructurado & flexibilizar no-auth
    │           └── BookingPanel.tsx                    <-- [MODIFICAR] Integrar CTA WhatsApp en paneles desktop/mobile
    └── shared/
        └── config/
            └── contact.ts                              <-- [VERIFICAR] Teléfono de soporte (+58 424-868-0233)
```

---

## 3. Especificación Técnica de Componentes y Funciones

### 3.1 Helper `whatsappBooking.ts`

#### Contrato TypeScript
```typescript
export interface WhatsAppBookingParams {
  listingTitle: string;
  listingCity: string;
  listingState?: string;
  listingUrl: string;
  startDate: Date | null;
  endDate: Date | null;
  guestsCount: number;
  totalNights: number;
  totalPrice: number;
  depositAmount: number;
  remainingBalance: number;
  phoneNumber?: string; // Por defecto: '584248680233'
}

/**
 * Genera el cuerpo del mensaje en texto plano optimizado para WhatsApp con formato negrita/emojis.
 */
export function buildWhatsAppBookingMessage(params: WhatsAppBookingParams): string;

/**
 * Construye la URL completa lista para ser consumida en window.open o etiquetas <a>.
 */
export function buildWhatsAppBookingUrl(params: WhatsAppBookingParams): string;
```

#### Reglas de Lógica y Casos Borde:
1. **Fechas no seleccionadas:** Si `startDate` o `endDate` son `null`, renderizar:
   `📅 Fechas: Por coordinar con el anfitrión` (evitar `Invalid Date` o `NaN`).
2. **Total de Noches:** Si `totalNights <= 0`, omitir el renglón de noches o indicar `(Estadía a convenir)`.
3. **Cálculo Financiero:** Utilizar los valores exactos provenientes de `calculatePaymentBreakdown` (depósito del 20% y saldo del 80%).
4. **Limpieza de URL:** Normalizar el número telefónico (eliminar `+`, espacios y guiones) para el formato `https://wa.me/584248680233?text=...`.
5. **Codificación:** Utilizar `encodeURIComponent` estándar para garantizar compatibilidad multiplataforma (iOS, Android, WhatsApp Web).

---

### 3.2 Modificación de `DirectRequestForm.tsx`

#### Diagnóstico del punto de intervención:
- Actualmente, la función `handleSubmit` y los botones inferiores bloquean al usuario si `!user` o `trustScore < 25`.
- Se añadirá una sección de acción dual cuando el usuario no esté logueado o cuando desee una respuesta inmediata por WhatsApp:

```tsx
{/* Botón WhatsApp Estructurado */}
<a
  href={whatsAppBookingUrl}
  target="_blank"
  rel="noopener noreferrer"
  className="flex items-center justify-center gap-2.5 w-full py-3.5 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm shadow-lg shadow-emerald-900/10 transition-all active:scale-[0.98]"
  id="cta-whatsapp-booking"
>
  <MessageCircle className="w-5 h-5 text-white" />
  <span>Apartar o Consultar por WhatsApp</span>
</a>

<p className="text-[11px] text-center text-slate-500 font-medium">
  🛡️ <strong>Respaldo 20/80:</strong> Apartas con el 20% en custodia y pagas el 80% en persona al llegar.
</p>
```

---

### 3.3 Modificación de `BookingPanel.tsx`

- En el panel sticky de desktop y en el panel flotante inferior de mobile, asegurar que el usuario tenga acceso visual rápido al botón de WhatsApp estructurado cuando ya seleccionó fechas en el calendario pero no desea iniciar sesión de inmediato.

---

## 4. Matriz de Pruebas y Validación (QA Gate)

### 4.1 Suite de Pruebas Unitarias (`whatsappBooking.test.ts`)
El agente revisor debe verificar que se ejecuten y pasen las siguientes pruebas con Vitest:
- [x] **Test 1:** Formato de mensaje con fechas válidas y desglose 20/80 exacto.
- [x] **Test 2:** Formato de mensaje con fechas nulas (`null`, `null`) manejado con gracia sin errores de fecha.
- [x] **Test 3:** Generación de URL `wa.me` correctamente codificada sin espacios crudos ni caracteres rotos.
- [x] **Test 4:** Normalización correcta de números internacionales (elimina guiones y el símbolo `+`).
- [x] **Test 5:** Preservación de saltos de línea y emojis en el encode URI.

---

## 5. Checklist de Revisión para el Agente Revisor (Peer Review)

Antes de considerar concluida la implementación, el Agente Revisor debe auditar los siguientes puntos:

1. **Arquitectura y Limpieza:**
   - [ ] ¿El nuevo código sigue Feature-Sliced Design (colocado dentro de `src/features/listings/`)?
   - [ ] ¿Se evitan números mágicos o cadenas de texto quemadas (`hardcoded`), usando `CONTACT_CONFIG`?
   - [ ] ¿Está libre de tipos `any` o aserciones inseguras?

2. **Seguridad y Transaccionalidad:**
   - [ ] ¿Se mantiene intacta la regla de que los cobros en backend y el cambio de estados en base de datos siguen requiriendo validación por Cloud Functions?
   - [ ] ¿Se evita la exposición de credenciales o tokens en el código del cliente?

3. **Experiencia de Usuario (Aesthetics & UX):**
   - [ ] ¿El botón de WhatsApp utiliza una estética premium que armoniza con la paleta de colores de VeneStay (Navy / Oro / Esmeralda suave)?
   - [ ] ¿El enlace abre en nueva pestaña con `target="_blank"` y `rel="noopener noreferrer"`?
   - [ ] ¿El micro-copy del respaldo 20/80 es visible y claro?

4. **Comandos de Verificación:**
   ```bash
   # 1. Compilación TypeScript sin errores
   npm run build -- --noEmit (o npx tsc --noEmit)
   
   # 2. Pruebas unitarias
   npm test -- src/features/listings/utils/__tests__/whatsappBooking.test.ts
   
   # 3. Linting
   npm run lint
   ```

---

## 6. Plan de Contingencia y Rollback

- Dado que la solución consiste en agregar un helper utilitario y añadir un botón alternativo en componentes existentes de listings, el riesgo de regresión es mínimo.
- Si surge cualquier anomalía visual, basta con deshabilitar el botón o revertir los cambios puntuales en `DirectRequestForm.tsx` y `BookingPanel.tsx` sin afectar la lógica core de reservas existente.
