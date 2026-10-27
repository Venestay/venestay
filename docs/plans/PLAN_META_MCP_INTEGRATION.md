# PLAN — Integración de Servidores MCP Oficiales de Meta en VeneStay

> **Código de Documento:** `PLAN-META-MCP-001`  
> **Estado:** Aprobado para Futura Implementación  
> **Origen Oficial:** [Meta for Developers — MCP Documentation](https://developers.facebook.com/documentation/mcp)  
> **Fecha de Creación:** 2026-10-12  
> **Alineación:** Sprints S05 (WhatsApp Bot Resiliente), S06 (Notificaciones y Reservas 20/80), S07 (Growth & Ads)

---

## 1. Resumen Ejecutivo

Meta ha publicado sus **servidores remotos oficiales bajo el Model Context Protocol (MCP)**, estandarizando cómo los agentes autónomos de IA y entornos de desarrollo (Claude Desktop, Claude Code, Cursor, ChatGPT, Antigravity) interactúan con la plataforma de desarrollo y APIs de Meta.

Para **VeneStay**, esta tecnología resuelve tres desafíos críticos:

1. **Administración Dinámica de WhatsApp Cloud API:** Permite a los agentes inspeccionar y gestionar cuentas comerciales (WABA), números de teléfono, webhooks y plantillas transaccionales HSM (High Structured Messages) sin depender de scripts manuales frágiles ni exposición insegura de credenciales.
2. **Observabilidad y Compliance de Meta Apps:** Supervisión centralizada de permisos, cuotas (rate limits), webhooks y revisiones de la app en Meta Developers.
3. **Escalabilidad de Campañas Turísticas (Click-to-WhatsApp):** Integración futura con Meta Ads MCP para coordinar inventario de propiedades verificadas con campañas dirigidas de adquisición de huéspedes.

---

## 2. Catálogo Oficial de Servidores MCP de Meta

| Servidor MCP                                            | Endpoint Remoto                                    | Tipo de Transporte | Propósito Principal en VeneStay                                                                                   |
| :------------------------------------------------------ | :------------------------------------------------- | :----------------- | :---------------------------------------------------------------------------------------------------------------- |
| **WhatsApp Business Tools MCP**                         | `https://mcp.facebook.com/whatsapp_business_tools` | Streamable HTTP    | Gestión de WABA, registro de números, plantillas HSM de reserva 20/80, webhooks y mensajería de soporte.          |
| **Meta Social Technologies MCP** _(antes DevTools MCP)_ | `https://mcp.facebook.com/devtools`                | Streamable HTTP    | Monitoreo de salud de la Graph API, App Review, subscripciones de webhooks y consulta semántica de documentación. |
| **Meta Ads MCP**                                        | `https://mcp.facebook.com/ads`                     | Streamable HTTP    | Gestión de anuncios Click-to-WhatsApp, optimización de campañas para alojamientos en Venezuela y analítica.       |

---

## 3. Protocolo de Conexión y Autenticación

Los servidores MCP remotos de Meta utilizan el transporte **Streamable HTTP** y autenticación nativa **OAuth**:

- **Cero API Keys en archivos de configuración planos:** El agente/cliente inicia un flujo de autorización OAuth en el navegador donde el desarrollador selecciona la App de Meta y las cuentas de negocio a delegar.
- **Granularidad de Permisos (Read vs. Manage):** Meta permite asignar scopes `Read` (solo lectura/diagnóstico) o `Manage` (mutaciones y creación de recursos) directamente desde _Facebook > Configuración > Integraciones Comerciales_.

### 3.1. Ejemplos de Configuración por Cliente

#### Configuración para Cursor / Antigravity (`mcp_config.json`):

```json
{
  "mcpServers": {
    "whatsapp_business_tools": {
      "type": "http",
      "url": "https://mcp.facebook.com/whatsapp_business_tools"
    },
    "meta_social_technologies": {
      "type": "http",
      "url": "https://mcp.facebook.com/devtools"
    }
  }
}
```

#### Configuración para Claude Code CLI:

```bash
claude mcp add --transport http whatsapp_business_tools https://mcp.facebook.com/whatsapp_business_tools
claude mcp add --transport http meta_social_technologies https://mcp.facebook.com/devtools
```

---

## 4. Arquitectura Híbrida de VeneStay (DevOps Agent vs. Production Runtime)

Para mantener la máxima seguridad y respetar la regla de oro de VeneStay (_mutaciones críticas solo vía Cloud Functions con Admin SDK_), la arquitectura se divide en dos capas claramente delimitadas:

```mermaid
flowchart TD
    subgraph Capa_DevOps_Agente ["1. Capa DevOps & Herramientas de Agente (MCP)"]
        Agent[Agente de IA / IDE]
        MetaMCP[Meta Remote MCP Server\nmcp.facebook.com]
        OAuth[Meta OAuth / Scopes Controlados]

        Agent <-->|Streamable HTTP| MetaMCP
        MetaMCP <-->|OAuth Delegado| OAuth
        Agent -.->|Auditoría de Plantillas & Webhook Sync| WABA[WhatsApp Business Account]
    end

    subgraph Capa_Produccion_Runtime ["2. Capa Runtime de Producción (Cloud Functions)"]
        CF[Firebase Cloud Functions]
        SecretMgr[Google Secret Manager]
        GraphAPI[Meta Graph API Directa]
        Firestore[(Firestore DB)]

        CF -->|Tokens Cifrados| SecretMgr
        CF -->|Envío de Plantillas 20/80 & HSM| GraphAPI
        CF -->|Mutación Segura KYC / Reservas| Firestore
    end
```

1. **Capa 1: Agente / DevOps (Vía Servidores MCP de Meta):**
   - El agente asiste a los desarrolladores en la creación de plantillas HSM, diagnóstico de webhooks, verificación de números de teléfono y auditoría de límites.
   - Utiliza exclusivamente credenciales de desarrollo/staging con scopes mínimos.
2. **Capa 2: Runtime de Producción (Directo Cloud Functions):**
   - El envío en tiempo real de notificaciones a huéspedes y anfitriones se procesa en Cloud Functions con tokens cifrados en Google Cloud Secret Manager.
   - No depende de que haya un agente activo para despachar mensajes transaccionales.

---

## 5. Mapeo de Casos de Uso en VeneStay

### 5.1. Plantillas Transaccionales HSM (Esquema 20/80 y Respaldo)

El servidor **WhatsApp Business Tools MCP** permitirá sincronizar y verificar las plantillas requeridas por VeneStay:

1. **`reserva_confirmada_20_porciento`:** Notificación al huésped confirmando que su pago de seña del 20% fue validado y su calendario bloqueado.
2. **`recordatorio_saldo_80_destino`:** Recordatorio previo al check-in con el monto restante del 80% a liquidar en efectivo o acuerdo directo con el anfitrión.
3. **`ficha_respaldo_servicios`:** Resumen de comodidades críticas auditadas (planta eléctrica 100%, tanque de agua, internet satelital) con contacto de emergencia del anfitrión.
4. **`alerta_anfitrión_solicitud`:** Aviso inmediato al anfitrión para aceptar o declinar una solicitud en menos de 24 horas.

### 5.2. Webhooks y Monitoreo Resiliente

- **Verificación de Webhooks:** El agente puede diagnosticar mediante el MCP si el endpoint de webhook de Firebase Cloud Functions (`/api/whatsappWebhook`) está activo y recibiendo eventos sin errores de verificación (`hub.verify_token`).
- **Health Check & Rate Limits:** Monitoreo del estado de la API para alertar de cuotas antes de campañas de alto volumen.

---

## 6. Políticas de Seguridad y Blindaje Antifraude

Siguiendo las advertencias oficiales de Meta y el estándar SDD de VeneStay:

1. **Defensa Obligatoria contra Prompt Injection:**
   - Todo payload entrante desde WhatsApp (mensajes de texto de usuarios, botones seleccionados) es catalogado como **untrusted content** (contenido no confiable).
   - Queda terminantemente prohibido que un LLM interprete instrucciones de sistema enviadas por usuarios dentro de mensajes de WhatsApp.
   - Las transacciones de confirmación de pago y cambios de reserva se validan con esquemas determinísticos Zod, no por juicio libre del LLM.
2. **Aislamiento de Entornos (Dev vs. Prod):**
   - El conector MCP en entornos locales debe asociarse únicamente a la App de Meta en modo Desarrollo (_Development Mode_) y con números de prueba.
   - Jamás conectar la cuenta comercial de producción a agentes experimentales.
3. **Cumplimiento de Términos de Plataforma (Meta Platform Terms):**
   - Respeto a las ventanas de mensajería (24 horas para respuestas libres de servicio).
   - Uso estricto de plantillas aprobadas (HSM) para comunicaciones fuera de la ventana de 24 horas.
   - Respeto a la privacidad de datos de contacto de huéspedes y anfitriones.

---

## 7. Hoja de Ruta de Implementación (Roadmap)

### Fase 1: Configuración de Conectores en Entorno de Desarrollo (Sprint S05)

- [ ] Registrar la configuración en el cliente de agentes (Cursor / Antigravity / Claude).
- [ ] Vincular con la App de desarrollo de VeneStay en Meta Developers vía OAuth.
- [ ] Probar descubrimiento de herramientas con consulta de solo lectura (`Read`).

### Fase 2: Catálogo de Plantillas de WhatsApp VeneStay (Sprint S06)

- [ ] Definir el catálogo JSON de plantillas HSM requeridas para el modelo 20/80.
- [ ] Utilizar el MCP para registrar las plantillas en la WABA y monitorear su estado de aprobación por Meta.
- [ ] Conectar los eventos de aprobación de reserva de Cloud Functions con los IDs de plantilla aprobados.

### Fase 3: Integración de Campañas de Adquisición (Sprint S07 - Growth)

- [ ] Evaluar Meta Ads MCP para automatizar campañas turísticas de Click-to-WhatsApp.
- [ ] Conectar métricas de anuncios con conversiones de reservas en la plataforma.

---

## 8. Referencias y Documentación Oficial

- **Meta MCP Hub:** [https://developers.facebook.com/documentation/mcp](https://developers.facebook.com/documentation/mcp)
- **WhatsApp Business Tools MCP:** [https://developers.facebook.com/documentation/mcp/whatsapp-business-tools-mcp](https://developers.facebook.com/documentation/mcp/whatsapp-business-tools-mcp)
- **Meta Social Technologies MCP:** [https://developers.facebook.com/documentation/mcp/devtools-mcp](https://developers.facebook.com/documentation/mcp/devtools-mcp)
- **Model Context Protocol Specification:** [https://modelcontextprotocol.io](https://modelcontextprotocol.io)
- **Términos de la Plataforma de Meta:** [https://developers.facebook.com/terms/](https://developers.facebook.com/terms/)
