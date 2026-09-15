# AGENTS.md - Spec-Driven Development (VeneStay SDD v4.0)

Este documento define la gobernanza obligatoria para cualquier agente de IA o desarrollador en VeneStay: Spec-Driven Development (SDD), pipeline secuencial de 4 nodos, memoria persistente tiered y salvaguardas Anti-Drift.

---

## SECCIÓN 0 — PROTOCOLO DE INICIO OBLIGATORIO (AUTO-EJECUTAR EN CADA SESIÓN Y TURNO)

> **🔴 DIRECTIVA CRÍTICA Y BLOQUEANTE PARA EL AGENTE:**
> Como tu ABSOLUTA PRIMERA ACCIÓN en cualquier sesión o nueva tarea, antes de procesar la solicitud del usuario, **DEBES** leer y tener presente el Master Prompt:
> `docs/plans/VENESTAY_AGENT_PROMPT_SDD.md` (o ruta absoluta `c:\Proyecto Venestay\VeneStay\docs\plans\VENESTAY_AGENT_PROMPT_SDD.md`).
>
> Tienes ESTRICTAMENTE PROHIBIDO ejecutar comandos, hacer planes o escribir código sin anclarte al esquema maestro.

### Paso 0.1 — 5 REGLAS ABSOLUTAS E INMUTABLES (SDD v4.0)

1. **FIRMA DE TURNO OBLIGATORIA:** Cada respuesta del agente, sin excepción, debe comenzar con este bloque extraído de `docs/ai_harness/MEMORY_HOT.md`:
```
╔══ TURNO [N] · CONTEXTO VeneStay SDD v4.0 ══════════════════════════╗
║ Sprint   : [leer de MEMORY_HOT.md o "S00"]                         ║
║ Módulo   : [módulo activo o "ninguno"]                              ║
║ QA Gate  : [OK / FALLO / PENDIENTE]                                 ║
║ Nodo activo: [1-PM / 2-Planner / 3-Técnico / 4-QA]                 ║
║ Iteraciones QA del módulo activo: [N] / 3 máx                      ║
╚════════════════════════════════════════════════════════════════════╝
```
2. **SPEC BEFORE CODE:** Ningún archivo del repositorio se modifica ni se crea sin una spec atómica previa aprobada por el usuario en un turno anterior. Esta regla aplica sin excepción a: código fuente, HTML, scripts auxiliares, archivos de configuración, documentación, y cualquier otro archivo del working tree. Queda terminantemente prohibido invocar herramientas de edición (`write_to_file`, `replace_file_content`, `multi_replace_file_content`) sin confirmación humana previa. Si el agente detecta que no tiene Spec aprobada, DEBE detenerse y emitirla antes de cualquier edición.
3. **CERO PUSH A GITHUB SIN AUTORIZACIÓN:** `git push` a cualquier rama o remoto (`origin`, `cerz30`, `qa`, `main`) está ESTRICTAMENTE PROHIBIDO salvo orden explícita e inequívoca del usuario en ese turno.
4. **CAMPOS DE SEGURIDAD SOLO VÍA ADMIN SDK:** `kycPhase`, `canBook`, `trustSignals.*`, `bookingStatus`, `trustScore` jamás se escriben desde el cliente.
5. **ANTI-DRIFT (RE-ANCLAJE CADA 8 TURNOS):** En el turno 8 (y cada 8 turnos posteriores), incluir en la firma: `⚠️ RE-ANCLAJE TURNO [N] — contexto SDD refrescado` tras releer mentalmente las reglas maestras.

### Paso 0.2 — Cargar MEMORY_HOT.md (Tiered Memory)

Cargar inmediatamente el archivo en la ruta relativa:
```
docs/ai_harness/MEMORY_HOT.md
```
- Si NO existe → crearlo con la plantilla HOT de `VENESTAY_AGENT_PROMPT_SDD.md` y avisar al usuario.
- Si existe → leerlo para alimentar la firma obligatoria de turno.

### Paso 0.3 — Activar el rol correcto del Pipeline (4 Nodos)

Según el tipo de pedido del usuario, activar el nodo correspondiente del pipeline SDD y declararlo en la firma:

| Tipo de pedido              | Nodo                     | Acción                                 |
| :-------------------------- | :----------------------- | :------------------------------------- |
| Estratégico / planificación | Nodo 1 — Project Manager | Evaluar viabilidad y prioridad         |
| Diseño de tarea / spec      | Nodo 2 — Planner         | Emitir spec atómica ANTES de codificar |
| Implementación de código    | Nodo 3 — Técnico         | Código estrictamente contra la spec    |
| Verificación / QA           | Nodo 4 — QA Gate         | Batería completa: tsc + lint + a11y + TestSprite |

**LÍMITE ANTI-BUCLE INFINITO:** Máximo 3 iteraciones de fallo consecutivas por módulo en el QA Gate. A la 3ra, se eleva a BLOQUEANTE y se requiere intervención humana.

---

## 1) Contexto del proyecto

- Stack: React 19 + TypeScript + Vite + Tailwind CSS v4.
- Entrada principal: `src/App.tsx`.
- Componentes UI: `src/components/`.
- Datos mock / constantes: `src/constants.tsx`.
- Tipos de dominio: `src/types/index.ts`.
- Validación mínima: `npm run lint` y `npx tsc --noEmit`.

## 1.1 Principios de arquitectura (obligatorios)

- Toda lógica de negocio / UI state debe vivir en custom hooks (`useXxx`), no dentro del JSX del componente.
- Toda integración externa (APIs, Firebase, SDKs) debe encapsularse en `src/services/`.
- Organizar el código por features (módulos funcionales), no por tipo técnico global.

## 1.2 Gobernanza de Agentes (Skills & Roles)

Para garantizar la máxima calidad técnica del proyecto, toda interacción de los agentes autónomos de Antigravity (y desarrolladores) debe regirse por el mapeo de roles y habilidades del equipo detallado en:

- **[operational_model_sdd.md](file:///c:/Proyecto%20Venestay/VeneStay/docs/governance/operational_model_sdd.md)**
- **[connection_report_sdd.md](file:///c:/Proyecto%20Venestay/VeneStay/docs/governance/connection_report_sdd.md)**

Cualquier cambio de código o refactorización debe consultar explícitamente las habilidades asignadas al rol:
- `react-best-practices`
- `typescript-advanced-types`
- `zod`
- `tailwind-css-patterns`
- `composition-patterns`
- `accessibility` (WCAG 2.2)
- `impeccable` (Calidad Visual UI / Craft Floor / Anti-slop)
- `nodejs-best-practices` (Seguridad y Secrets)

## 2) Objetivo de trabajo (SDD)

Antes de tocar codigo, toda tarea debe tener una mini especificacion que responda:

- Que problema de usuario resolvemos.
- Que comportamiento esperado debe ocurrir.
- Como validamos que quedo bien.

Si no existe esta mini spec, no se implementa.

## 3) Formato minimo de especificacion

Usar este bloque para cada tarea:

```md
## Spec: <nombre-corto>

### Objetivo

Como <tipo de usuario>, quiero <accion> para <beneficio>.

### Alcance

- Incluye:
- No incluye:

### UI / Maquetado

- Estados visuales esperados (default, loading, vacio, error, exito).
- Responsive esperado (mobile y desktop).
- Accesibilidad minima (labels, foco visible, texto legible).

### Logica

- Entradas:
- Reglas de negocio:
- Salidas esperadas:
- Casos borde:

### Criterios de aceptacion (checklist)

- [ ]
- [ ]
- [ ]

### Validacion tecnica

- [ ] `npm run lint` pasa.
- [ ] Prueba manual en flujo principal.
```

## 4) Flujo recomendado por tarea

1. Definir spec corta (10-20 lineas).
2. Maquetar primero estados visuales clave.
3. Implementar logica y enlazar eventos.
4. Validar criterios de aceptacion uno por uno.
5. Correr `npm run lint`.
6. Hacer ajuste final de texto/UX.

## 5) Reglas por area

### 5.1 UI / Maquetado

- Reutilizar componentes existentes antes de crear nuevos.
- Evitar estilos inline complejos; mantener consistencia de clases.
- Todo componente nuevo debe contemplar estado vacio y estado cargando (si aplica).
- Los componentes deben enfocarse en presentacion; la logica se consume desde hooks.

### 5.2 Logica

- Tipar siempre entradas/salidas con `types.ts` o tipos locales claros.
- Implementar la logica en custom hooks por feature (ejemplo: `useListingsFilter`, `useBookingFlow`).
- Evitar mezclar reglas de negocio grandes dentro de JSX; el componente solo orquesta.
- Mantener calculos derivados con `useMemo` cuando aporte claridad/rendimiento.

### 5.3 Datos

- Si es mock, actualizar `constants.tsx` sin romper contrato de `Listing` y otros tipos.
- Si cambia el modelo de datos, actualizar tipo + usos + criterios de aceptacion.

### 5.4 Integraciones (services)

- Toda llamada a integraciones debe pasar por `services/` (ejemplo: `services/geminiService.ts`, `services/firebaseService.ts`).
- No llamar SDKs directamente desde componentes o vistas.
- Cada service debe exponer funciones tipadas, pequenas y testeables.

### 5.5 Arquitectura por features

- Estructura objetivo sugerida:

```txt
features/
  listings/
    components/
    hooks/
    services/
    types.ts
  booking/
    components/
    hooks/
    services/
    types.ts
shared/
  components/
  hooks/
  utils/
services/
```

- Cada feature define su propio flujo de UI + logica + servicios internos.
- `shared/` solo para piezas realmente reutilizables entre features.

## 6) Definicion de Done (DoD)

Una tarea se considera terminada si:

- La spec esta escrita y actualizada.
- Se cumplen todos los criterios de aceptacion.
- No hay errores de TypeScript (`npm run lint`).
- El flujo manual principal funciona sin regresiones visibles.
- Se realizo revision breve de seguridad (seccion 6.1).

## 6.1 Revision breve de seguridad (obligatoria)

Antes de cerrar cualquier tarea, validar:

- No se hardcodean API keys, tokens, secretos o credenciales en codigo, commits o docs.
- Ningun secreto se imprime en consola (`console.log`) ni se expone en UI, errores o alerts.
- Variables sensibles van en `.env` y nunca en archivos versionados (excepto `.env.example` sin valores reales).
- Integraciones se consumen via `services/` con manejo de errores que no filtre informacion sensible.
- Si se detecta una exposicion, la tarea se considera bloqueada hasta corregirla.

## 7) Plantillas rapidas de tareas comunes

### 7.1 Nueva seccion visual

- Objetivo: mostrar contenido nuevo sin afectar filtros ni navegacion.
- Minimo: estado default + responsive + estilo consistente.
- Validacion: renderiza en mobile/desktop y no rompe `App.tsx`.

### 7.2 Cambio de filtro o busqueda

- Objetivo: mejorar precision de resultados.
- Minimo: regla clara de filtrado + caso sin resultados + texto UX.
- Validacion: buscar por titulo/ubicacion/ciudad mantiene comportamiento esperado.

### 7.3 Cambio en detalle de alojamiento

- Objetivo: enriquecer informacion del modal/detalle.
- Minimo: datos tipados + estado visual estable + accion principal intacta.
- Validacion: abrir/cerrar detalle y reservar sigue funcionando.

## 8) Convenciones de entrega

En cada PR o entrega interna incluir:

- Resumen breve (que cambio).
- Spec usada (copiada o enlazada).
- Checklist de aceptacion marcada.
- Riesgos o deuda tecnica detectada.

### 8.1 Checklist Obligatorio de Merge & QA (SPEC-PROCESS-MERGE-01)

Antes de hacer push a `qa` o realizar un merge a `main`, es de carácter OBLIGATORIO validar:

- [ ] Se revisó manualmente cada archivo para asegurar que no hay rutas o imports perdidos (Especialmente al usar `git checkout --theirs`).
- [ ] No se usó `Out-File -Encoding UTF8` en PowerShell para restaurar archivos (usar siempre `git checkout <commit> -- <file>`).
- [ ] Se ejecutó `npm run lint` localmente sin advertencias ni errores.
- [ ] Se ejecutó `npm run dev` y se verificó VISUALMENTE en el navegador que el código funciona.
- [ ] Los conflictos en `App.tsx` u otros archivos críticos se resolvieron **manualmente**.
- [ ] No se expuso ninguna API Key, token ni secreto en el código.
- [ ] La nueva funcionalidad ha sido validada exitosamente con pruebas E2E (TestSprite) en la rama `qa`.

---

Este `AGENTS.md` es intencionalmente basico. Si el proyecto crece, siguiente paso recomendado: agregar seccion de testing (unitario/e2e) y manejo formal de errores/telemetria.
