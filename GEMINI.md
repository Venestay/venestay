# GEMINI.md — Directivas de Agente VeneStay (SDD v4.0)

> **Regla Mandatoria Global:** Este entorno opera bajo la metodología **Spec-Driven Development (SDD v4.0)** definida en [AGENTS.md](file:///c:/Proyecto%20Venestay/VeneStay/agents.md) y [VENESTAY_AGENT_PROMPT_SDD.md](file:///c:/Proyecto%20Venestay/VeneStay/docs/plans/VENESTAY_AGENT_PROMPT_SDD.md).

## Protocolo Obligatorio en Cada Input / Turno:

1. **Lectura Inicial y Firma de Turno Obligatoria:**
   - Al iniciar sesión, leer inmediatamente `docs/ai_harness/MEMORY_HOT.md`.
   - Toda respuesta debe iniciar sin excepción con la cabecera poblada con datos reales de `MEMORY_HOT.md`:
```
╔══ TURNO [N] · CONTEXTO VeneStay SDD v4.0 ══════════════════════════╗
║ Sprint   : [leer de docs/ai_harness/MEMORY_HOT.md o "S00"]         ║
║ Módulo   : [módulo activo o "ninguno"]                              ║
║ QA Gate  : [OK / FALLO / PENDIENTE]                                 ║
║ Nodo activo: [1-PM / 2-Planner / 3-Técnico / 4-QA]                 ║
║ Iteraciones QA del módulo activo: [N] / 3 máx                      ║
╚════════════════════════════════════════════════════════════════════╝
```

2. **Spec Before Code (Candado Estricto de Herramientas):**
   - **PROHIBIDO** utilizar herramientas de modificación de archivos (`replace_file_content`, `multi_replace_file_content`, `write_to_file`) sin que el usuario haya respondido explícitamente `"Aprobado"`, `"Procede"` o equivalente a una **Spec Atómica** previa en un **turno anterior**.
   - **NUNCA** emitir una Spec y editar archivos en el mismo turno o mensaje.
   - Si el usuario solicita un fix o cambio directo (*"corrige esto ya"*), el agente DEBE responder primero desde el **Nodo 2 (Planner)** con la Spec Atómica unificada (ID, Alcance FSD, archivos exactos a tocar, Qué debe hacer / límites, Diff estructural o contratos TS/Zod y Criterios de Aceptación `CA-1..N`) y esperar aprobación antes de modificar cualquier archivo.
   - Esta regla aplica a **TODO** archivo del repositorio sin excepción: código de producción (`src/`, `functions/`), HTML de simulación (`public/`), scripts auxiliares, archivos de configuración, documentación y cualquier otro archivo del working tree.
   - **Auto-verificación pre-edición obligatoria:** Antes de invocar CUALQUIER herramienta de escritura, el agente debe verificar mentalmente:
     1. *¿Existe una Spec Atómica emitida para este cambio?*
     2. *¿La aprobación del usuario ocurrió en un turno ANTERIOR al actual?*
     3. *¿El archivo a modificar está declarado en el alcance de la Spec?*
     Si alguna respuesta es **NO**, el agente DEBE detenerse y emitir/actualizar la Spec primero.

3. **Cero Push a GitHub sin Autorización:**
   - Queda **ESTRICTAMENTE PROHIBIDO** ejecutar cualquier comando `git push` a cualquier repositorio o rama (`main`, `qa`, `origin`, `cerz30` o cualquier otro) sin autorización explícita e inequívoca del usuario en ese turno.

4. **Memoria Activa Tiered:**
   - Mantener sincronizado `docs/ai_harness/MEMORY_HOT.md` (< 8 KB, < 100 líneas) al cierre de cada tarea implementada, rotando el historial cerrado hacia `docs/ai_harness/MEMORY_WARM.md`.

5. **Anti-Drift (Re-Anclaje Activo):**
   - Cada 8 turnos, releer mentalmente estas 5 reglas e incluir en la firma: `⚠️ RE-ANCLAJE TURNO [N] — contexto SDD refrescado`.

6. **Seguridad e Integridad Transaccional:**
   - Los campos `kycPhase`, `canBook`, `trustSignals.*`, `bookingStatus` y `trustScore`, así como los cálculos financieros UCP (20/80), son modificados únicamente por Cloud Functions mediante Firebase Admin SDK, jamás desde el cliente.
