# Runbook: Despliegue de WAHA en VPS + Conexión con VeneStay

Guía operativa para levantar **WAHA (WhatsApp HTTP API)** en un VPS económico, exponerlo por HTTPS y conectarlo con las Cloud Functions `handleWahaWebhook` y `handleMetaWebhook`.

---

## 1. Requisitos del VPS
- **Especificaciones mínimas:** 2 vCPU, 2 GB RAM, 20 GB SSD, Ubuntu 24.04 LTS.
- **Proveedores recomendados (~$4–6/mes):** Hetzner (`CX22` / `CAX11`), Vultr, DigitalOcean o Contabo.
- **Puertos abiertos en Firewall:** `22` (SSH), `80` y `443` (HTTP/HTTPS para Caddy). **No** expongas el puerto `3000` públicamente.

> [!WARNING]
> **Prueba inicial con SIM secundario:** Antes de vincular el número principal (`+58 424-8680233`), vincula un número secundario de prueba para validar la descarga de imágenes en tu edición de WAHA (Core vs Plus) y verificar el flujo completo.

---

## 2. Despliegue con Docker Compose + Caddy (HTTPS)

Crea el directorio `/opt/waha` en el VPS:

```bash
mkdir -p /opt/waha && cd /opt/waha
```

### `docker-compose.yml`
```yaml
services:
  waha:
    image: devlikeapro/waha:latest
    container_name: venestay-waha
    restart: unless-stopped
    environment:
      - WHATSAPP_DEFAULT_ENGINE=NOWEB
      - WAHA_API_KEY=${WAHA_API_KEY}
      - WAHA_WEBHOOK_URL=${FIREBASE_WAHA_WEBHOOK_URL}
      - WAHA_WEBHOOK_EVENTS=message,message.any,poll.vote
      - WAHA_WEBHOOK_HMAC_KEY=${WAHA_WEBHOOK_HMAC_KEY}
      - WAHA_MEDIA_STORAGE=LOCAL
    volumes:
      - ./waha_sessions:/app/.sessions
      - ./waha_media:/app/.media
    ports:
      - "127.0.0.1:3000:3000"

  caddy:
    image: caddy:2-alpine
    container_name: venestay-caddy
    restart: unless-stopped
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./Caddyfile:/etc/caddy/Caddyfile:ro
      - ./caddy_data:/data
      - ./caddy_config:/config
    depends_on:
      - waha
```

### `Caddyfile`
Sustituye `waha.tudominio.duckdns.org` por tu dominio o subdominio DuckDNS apuntando a la IP del VPS:
```caddyfile
waha.tudominio.duckdns.org {
    reverse_proxy waha:3000
}
```

### Archivo `.env` en `/opt/waha/.env`
```env
WAHA_API_KEY=genera_una_clave_larga_aleatoria
WAHA_WEBHOOK_HMAC_KEY=genera_otro_secreto_hmac_para_webhooks
FIREBASE_WAHA_WEBHOOK_URL=https://us-central1-gen-lang-client-0727178605.cloudfunctions.net/handleWahaWebhook
```

Levanta los contenedores:
```bash
docker compose up -d
```

---

## 3. Vincular el WhatsApp por QR
1. Abre en tu navegador `https://waha.tudominio.duckdns.org/dashboard` (ingresa `WAHA_API_KEY`).
2. Inicia la sesión `default` y escanea el código QR desde **WhatsApp > Dispositivos vinculados** en el teléfono.
3. Verifica que el estado pase a `WORKING`.

---

## 4. Configurar Secretos en Firebase Cloud Functions

Antes de desplegar `handleWahaWebhook` y `handleMetaWebhook`, registra los secretos en Firebase Secret Manager:

```bash
firebase functions:secrets:set GEMINI_API_KEY
firebase functions:secrets:set WAHA_BASE_URL          # https://waha.tudominio.duckdns.org
firebase functions:secrets:set WAHA_API_KEY           # misma clave del .env del VPS
firebase functions:secrets:set WAHA_WEBHOOK_HMAC_KEY  # misma clave HMAC del .env del VPS
```

Si activas la **Vía B (Meta Cloud API v21.0)**:
```bash
firebase functions:secrets:set META_ACCESS_TOKEN
firebase functions:secrets:set META_PHONE_NUMBER_ID
firebase functions:secrets:set META_VERIFY_TOKEN
firebase functions:secrets:set META_APP_SECRET
```

---

## 5. Prueba Local con Emulador + `curl`

Con el emulador de Functions corriendo (`firebase emulators:start --only functions`):

```bash
curl -X POST http://127.0.0.1:5001/gen-lang-client-0727178605/us-central1/handleWahaWebhook \
  -H "Content-Type: application/json" \
  -d '{
    "event": "message",
    "session": "default",
    "payload": {
      "id": "test_msg_001",
      "timestamp": 1731700000,
      "from": "584141234567@c.us",
      "fromMe": false,
      "body": "Comprobante",
      "hasMedia": false
    }
  }'
```
Respuesta esperada:
- Si el remitente **no** está en `WHATSAPP_BOT_ALLOWLIST`: `200 OK` con `{"ok":true,"processed":false,"action":"IGNORED_NOT_ALLOWLISTED"}`.
- Si el remitente **sí** está en `WHATSAPP_BOT_ALLOWLIST`: `200 OK` con `{"ok":true,"processed":true,"action":"BOT_REPLIED","nextStep":"MAIN_MENU"}`.

### Variables de Entorno del Asistente (`functions/.env.local`)

```env
WHATSAPP_PROVIDER=waha
WAHA_SESSION=Default
WHATSAPP_ENABLE_OCR=false
WHATSAPP_BOT_PAUSE_HOURS=12
WHATSAPP_BOT_ALLOWLIST=+5493487346268,+543487346268,+584248680233
```

- `WHATSAPP_BOT_ALLOWLIST`: Lista de números E.164 (separados por comas) a los que el bot responde mensajes de texto (fail-closed: vacía = no responde a nadie).
- `WHATSAPP_BOT_PAUSE_HOURS`: Horas que el bot permanece en silencio en un chat cuando un operador humano escribe (`fromMe` vía `message.any`) o el huésped pide `asesor`. El huésped puede reactivar el bot escribiendo `MENU`.
- `WHATSAPP_ENABLE_OCR`: `false` por defecto (comprobantes de imagen pasan directo a Storage + `AWAITING_VERIFICATION` con flag `OCR_SKIPPED` sin consumir Gemini).
