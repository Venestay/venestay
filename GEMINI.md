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

2. **Spec Before Code:** Sin spec aprobada no se produce código de producción.
3. **Memoria Activa:** Mantener sincronizado `docs/ai_harness/MEMORY_HOT.md`.
4. **Anti-Drift:** Reanclar cada 8 turnos.
5. **Seguridad:** Campos KYC y reservas únicamente modificados por Cloud Functions Admin SDK.
