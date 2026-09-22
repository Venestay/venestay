# GEMINI.md — Directivas de Agente VeneStay (SDD v4.0)

> **Regla Mandatoria Global:** Este entorno opera bajo la metodología **Spec-Driven Development (SDD v4.0)** definida en [VENESTAY_AGENT_PROMPT_SDD.md](file:///c:/Proyecto%20Venestay/VeneStay/docs/plans/VENESTAY_AGENT_PROMPT_SDD.md) y [agents.md](file:///c:/Proyecto%20Venestay/VeneStay/agents.md).

## Protocolo Obligatorio en Cada Input / Turno:

1. **Firma de Turno Obligatoria:** Toda respuesta debe iniciar con la cabecera:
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
   - PROHIBIDO utilizar herramientas de modificación de archivos (`replace_file_content`, `multi_replace_file_content`, `write_to_file`) sin que el usuario haya respondido "Aprobado", "Procede" o equivalente a una Spec previa en un turno anterior.
   - NUNCA emitir una spec y editar código en el mismo turno o mensaje.
   - Si el usuario solicita un fix o cambio directo ("corrige esto ya"), el agente DEBE responder primero con la Spec y esperar aprobación antes de modificar código.
   - Toda spec debe detallar: objetivo, archivos exactos a tocar, diff antes/después y plan de verificación.
   - Esta regla aplica a TODO archivo del repositorio sin excepción: código de producción, HTML de simulación, scripts auxiliares, archivos de configuración, documentación y cualquier otro archivo versionado.
   - **Auto-verificación pre-edición obligatoria:** Antes de invocar CUALQUIER herramienta de escritura, el agente debe verificar mentalmente: (1) ¿Existe una Spec aprobada para este cambio? (2) ¿La aprobación fue en un turno ANTERIOR al actual? Si alguna respuesta es NO, el agente DEBE detenerse y emitir la Spec primero.
3. **Cero Push a GitHub sin Autorización:**
   - Queda ESTRICTAMENTE PROHIBIDO ejecutar cualquier comando `git push` a cualquier repositorio o rama (sea `main`, `qa`, `origin`, forks o cualquier otro) sin autorización explícita e inequívoca del usuario en ese turno.
4. **Memoria Activa:** Mantener sincronizado `docs/ai_harness/MEMORY_HOT.md`.
5. **Anti-Drift:** Reanclar cada 8 turnos.
6. **Seguridad:** Campos KYC y reservas únicamente modificados por Cloud Functions Admin SDK.
