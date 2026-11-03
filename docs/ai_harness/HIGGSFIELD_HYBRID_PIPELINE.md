# HIGGSFIELD_HYBRID_PIPELINE — Pipeline Visual Híbrido VeneStay

> **Código de Especificación:** `SPEC-HARNESS-HIGGSFIELD-WORKFLOW-001`  
> **Área:** AI Harness / Multimedia & Marketing Asset Pipeline  
> **Integración:** Google Gemini / Nano Banana (Generación Base) + Higgsfield CLI (Post-Producción & Retoque)

---

## 1. Filosofía del Pipeline Híbrido

Para maximizar la calidad gráfica y optimizar el consumo de créditos (10 créditos en plan Free), VeneStay adopta una estrategia desacoplada de dos fases:

```mermaid
flowchart TD
    subgraph Fase 1: Generación Base (Gemini / Nano Banana)
        A["Prompt Conceptual / Descripción Listing"] --> B["Generación local / sin costo de créditos"]
        B --> C["Curación y selección del mejor render .png"]
    end

    subgraph Fase 2: Post-Producción Quirúrgica (Higgsfield CLI)
        C --> D{"¿Qué mejora requiere?"}
        D -->|Baja resolución / Ruido| E["Topaz / Bytedance Upscale (2K / 4K)"]
        D -->|Iluminación deficiente| F["Nano Banana Relight (Golden Hour / Atardecer)"]
        D -->|Formato cuadrado a banner| G["FLUX Outpaint (Expansión a 16:9)"]
        D -->|Animación / Recorrido| H["Google Veo 3.1 / Kling Image-to-Video"]
    end

    E --> I["Activo Final HD (Publicación / Listing / Marketing)"]
    F --> I
    G --> I
    H --> I
```

---

## 2. Catálogo de Modelos y Parámetros

### 2.1 Reescalado Ultra-HD y Nitidez

#### A. Topaz Image (`topaz_image`)
Modelo líder de la industria para eliminación de artefactos de IA, restauración de rostros y nitidez fotográfica.
- **Parámetros principales:**
  - `--image <ruta_local.png>`: Archivo de entrada (se sube automáticamente).
  - `--output-width <int>` & `--output-height <int>`: Resolución de salida (ej. 3840 y 2160 para 4K).
  - `--variant <string>`: `High Fidelity V2`, `Standard V2`, `Low Resolution V2`, `Text Refine` (para imágenes con texto).
  - `--face-enhancement <bool>`: `true` para perfeccionar rostros de anfitriones o huéspedes.
  - `--sharpen <float>`: De `0` a `1` (recomendado: `0.2` a `0.4`).
  - `--denoise <float>`: De `0` a `1` (recomendado: `0.1` a `0.3`).

#### B. Bytedance Upscale (`bytedance_image_upscale`)
Reescalado rápido y liviano para assets estándar de catálogo.
- **Parámetros:**
  - `--image <ruta_local.png>`
  - `--resolution`: `2k` o `4k` (default: `4k`).
  - `--remove-bg`: `true` / `false`.

---

### 2.2 Re-iluminación y Clima (`nano_banana_2_relight`)
Modifica la atmósfera lumínica de un espacio sin alterar su arquitectura o mobiliario base.
- **Parámetros:**
  - `--image <ruta_local.png>`
  - `--prompt "<descripción_de_luz>"`:
    - *Ejemplo atardecer:* `"warm golden hour sunset lighting cast through large glass windows, soft shadows, warm interior glow"`
    - *Ejemplo nocturno:* `"cozy twilight lighting, ambient warm spotlights on terrace, pool illuminated with turquoise lights"`

---

### 2.3 Expansión de Encuadre / Outpainting (`flux_2_pro_outpaint`)
Convierte tomas cuadradas (1:1 de Instagram) en banners horizontales (16:9) o verticales (9:16 para Stories/Reels).
- **Parámetros:**
  - `--image <ruta_local.png>`
  - `--prompt "<descripción_del_entorno_extendido>"`: Describir qué elementos deben poblar el espacio adicional.

---

### 2.4 Animación a Video (`veo3_1` / `kling3_0_turbo`)
Transforma fotos fijas de alojamientos en recorridos cinemáticos de alta retención para redes sociales o el hero de la web.
- **Modelos:**
  - `veo3_1`: Google Veo 3.1 (fotorrealismo arquitectónico extremo y física de fluidos como piscinas o mar).
  - `kling3_0_turbo`: Movimientos de cámara dinámicos, paneos y transiciones rápidas.
- **Parámetros:**
  - `--image <ruta_local.png>`
  - `--prompt "<movimiento_de_camara>"`: (ej. `"slow cinematic forward dolly shot moving towards the infinity pool with Caribbean sea in the background"`)

---

## 3. Guía de Comandos Rápidos (PowerShell Cheat Sheet)

```powershell
# 0. Verificar saldo y workspace activo
higgsfield account status
higgsfield workspace list

# 1. Consultar costo estimado antes de ejecutar (¡Recomendado!)
higgsfield generate cost topaz_image --image ./local.png --output-width 3840 --output-height 2160
higgsfield generate cost nano_banana_2_relight --image ./local.png --prompt "golden hour light"

# 2. Reescalar a 4K con Topaz (High Fidelity)
higgsfield generate create topaz_image `
  --image ./public/mockups/casa_bote_raw.png `
  --output-width 3840 `
  --output-height 2160 `
  --variant "High Fidelity V2" `
  --face-enhancement false

# 3. Re-iluminar escena a Golden Hour
higgsfield generate create nano_banana_2_relight `
  --image ./public/mockups/penthouse_raw.png `
  --prompt "luxurious sunset ambient, golden light reflecting on polished marble floor"

# 4. Outpainting a formato Banner
higgsfield generate create flux_2_pro_outpaint `
  --image ./public/mockups/terraza_1_1.png `
  --prompt "extend panoramic sea view and luxury outdoor lounge furniture to both sides"

# 5. Generar clip de video de 5 segundos con Google Veo 3.1
higgsfield generate create veo3_1 `
  --image ./public/mockups/piscina_hd.png `
  --prompt "drone slowly ascending over infinity pool revealing turquoise sea at sunrise"
```

---

## 4. Matriz de Créditos y Optimización de la Cuenta Free (10 Créditos)

| Operación | Costo Aprox. | Con tus 10 créditos puedes hacer… |
| :--- | :--- | :--- |
| **Generación Base (Gemini/Nano Banana)** | **0 créditos** | **Ilimitado** (cuota local/Gemini) |
| **Pruebas rápidas (`z_image`)** | 0.15 créditos | ~66 imágenes |
| **Generación directa (`gpt_image_2_5`)** | 0.25 créditos | 40 imágenes de alta calidad |
| **Topaz / Bytedance 4K Upscale** | 1.00 crédito | 10 imágenes reescaladas a nivel editorial |
| **Nano Banana Relight** | 1.50 créditos | 6 re-iluminaciones completas |
| **Clip Cinematográfico Veo / Kling** | 2.50 – 4.00 créditos | 2 a 4 clips de video promocionales |

> [!TIP]
> **Regla de Oro VeneStay:** No gastes créditos de Higgsfield para "probar ideas". Genera 5-10 variantes con Gemini/Nano Banana, selecciona la mejor, y solo pásala a Higgsfield para el toque final de producción (4K / Relight / Video).

