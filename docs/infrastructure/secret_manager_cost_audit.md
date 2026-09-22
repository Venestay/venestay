# Auditoría de Costos e Inventario: Google Cloud Secret Manager

> **Proyecto:** `gen-lang-client-0727178605` (VeneStay)  
> **Fecha:** 2026-09-22  
> **Costo detectado:** $0.72 USD/mes  
> **Estado:** Documentado / Pendiente ejecución de limpieza CLI  

---

## 1. Causa Raíz del Costo ($0.72 USD)

Google Cloud Secret Manager factura **$0.06 USD por versión activa de secreto al mes** (en estado `ENABLED` o `DISABLED`).
Google otorga **6 versiones gratuitas al mes** a nivel de la cuenta de facturación (`Cloud Billing Account`).

El costo de **$0.72 USD** equivale exactamente a:
$$\mathbf{12\text{ versiones activas facturables}} \times \mathbf{\$0.06\text{ USD}} = \mathbf{\$0.72\text{ USD}}$$

Ocurre cuando se facturan 12 versiones de secretos en el ciclo mensual (por ejemplo, si la cuota gratuita de 6 versiones se aplicó a otro proyecto dentro de la misma cuenta de facturación o si existieron 18 versiones de las cuales 12 excedieron la cuota).

---

## 2. Inventario Real de Secretos en Nube (Auditoría API en Vivo)

Consultado directamente contra la API de Google Secret Manager del proyecto en vivo:

| Secreto | Versiones Activas | Estado | Diagnóstico |
| :--- | :---: | :--- | :--- |
| `TWILIO_WHATSAPP_NUMBER` | **2** (`v1`, `v2`) | `ENABLED` | `v1` quedó activa tras actualizar a `v2`. |
| `SMTP_HOST` | **2** (`v1`, `v2`) | `ENABLED` | `v1` quedó activa tras reconfiguración. |
| `SMTP_USER` | **2** (`v1`, `v2`) | `ENABLED` | `v1` quedó activa tras reconfiguración. |
| `TWILIO_ACCOUNT_SID` | **1** (`v1`) | `ENABLED` | En uso por Cloud Functions WhatsApp / Auth. |
| `TWILIO_AUTH_TOKEN` | **1** (`v1`) | `ENABLED` | En uso por Cloud Functions WhatsApp / Auth. |
| `TWILIO_CONTENT_SID` | **1** (`v1`) | `ENABLED` | En uso por Cloud Functions WhatsApp OTP. |
| `SMTP_PORT` | **1** (`v1`) | `ENABLED` | En uso por Cloud Functions Custom Emails. |
| `SMTP_PASS` | **1** (`v1`) | `ENABLED` | En uso por Cloud Functions Custom Emails. |
| `firestore-send-email-SMTP_PASSWORD` | **1** (`v1`) | `ENABLED` | **Huérfano:** Remanente de la extensión de Firebase que ya no se usa. |
| `ACTION_CODE_URL` | **1** (`v1`) | `ENABLED` | **Huérfano:** No vinculado a `runWith({ secrets })`. En código se lee vía `process.env`. |

* **Total de secretos:** 10
* **Total de versiones activas:** 13

---

## 3. Plan de Mitigación a Costo Cero ($0.00 USD)

Para eliminar el cargo mensual, se deben destruir las versiones obsoletas (`DESTROYED` no genera cargos). Ejecutar los siguientes comandos en PowerShell:

### Paso 1: Destruir versiones duplicadas (v1)
```powershell
npx firebase-tools functions:secrets:destroy SMTP_HOST@1 -f
npx firebase-tools functions:secrets:destroy SMTP_USER@1 -f
npx firebase-tools functions:secrets:destroy TWILIO_WHATSAPP_NUMBER@1 -f
```

### Paso 2: Destruir secretos huérfanos que ya no se usan
```powershell
npx firebase-tools functions:secrets:destroy firestore-send-email-SMTP_PASSWORD -f
npx firebase-tools functions:secrets:destroy ACTION_CODE_URL -f
```

Tras ejecutar estos comandos, el número de versiones activas bajará a **8**, acercando el costo al umbral gratuito del Free Tier ($0.00 USD).
