# Base de Conocimiento Canónica: Plataforma VeneStay

## Arquitectura Operativa y Manual del Funcionamiento Huésped-Anfitrión

**Documento Maestro de Producto, Negocio y Contexto para Agentes Inteligentes y Chatbot Web**  
_Versión: 1.0.0 · Fecha de actualización: 27 de Septiembre de 2026 · Ámbito: Beta Lechería (VeneStay v2.3.0+)_

---

## 1. Identidad, Propósito y Posicionamiento

### 1.1 ¿Qué es VeneStay?

**VeneStay** (`venestay.com`) es la plataforma tecnológica de intermediación y marketplace premium de alquileres vacacionales y corporativos diseñada específicamente para el mercado de Venezuela, iniciando su despliegue operativo en **Lechería, Estado Anzoátegui** (Complejo Turístico El Morro, Canales, Playa Mansa, Av. Octavio Camejo, Marina del Rey, Cerro El Morro).

Opera bajo un modelo **P2P (Peer-to-Peer)** curado: conecta a propietarios y administradores profesionales de inmuebles (_Anfitriones_) con viajeros y profesionales verificados (_Huéspedes_).

### 1.2 Los 3 Dolores Clíticos que VeneStay Resuelve en Venezuela

1. **Erradicación de Estafas e Informalidad:**
   - _El problema en el país:_ El mercado tradicional de alquiler temporal en Venezuela depende de grupos informales de WhatsApp, publicaciones en Facebook Marketplace o cuentas de Instagram sin respaldo. Los huéspedes sufren estafas frecuentes (inmuebles inexistentes, fotos engañosas, cobro total por adelantado sin garantía).
   - _La solución VeneStay:_ Todo anfitrión pasa por validación de identidad y propiedad; las fotos son auditadas y las opiniones provienen de reservas reales.
2. **Certeza Operativa en Servicios Críticos (Confort Ininterrumpido):**
   - _El problema en el país:_ La inestabilidad de los servicios públicos (cortes de luz, escasez de agua potable, caídas de internet).
   - _La solución VeneStay:_ Cada inmueble en el catálogo destaca rigurosamente sus comodidades de respaldo: **planta eléctrica** (100% o áreas sociales), **tanques de agua continuos o pozos residenciales**, y **conexión a internet por fibra óptica de alta velocidad**.
3. **Fricción Monetaria y Cambiaria Resuelta (Protocolo UCP 20/80):**
   - _El problema en el país:_ Volatilidad cambiaria, disparidad entre tasas oficiales (BCV) y paralelas, y el temor del huésped a perder el 100% de su dinero si surgen imprevistos.
   - _La solución VeneStay:_ División inteligente del pago: solo un **20% en custodia de reserva** y el **80% restante en el check-in**, con precios transparentes en USD y sin distorsión de tasas cambiarias en la interfaz.

---

## 2. Comodidades de Respaldo y Estándares del Catálogo

En VeneStay, un alojamiento no califica como "Premium" únicamente por su decoración o vista al mar; califica por su **autonomía de servicios básicos**:

- **Respaldo Eléctrico:**
  - _Planta Eléctrica Total (100%):_ Alimenta la totalidad del apartamento/villa, incluyendo todos los aires acondicionados y artefactos de alto consumo durante cualquier eventualidad eléctrica.
  - _Planta para Áreas Comunes / Servicios Esenciales:_ Garantiza iluminación básica, refrigeración, tomas de corriente para recarga de dispositivos y ascensores del edificio.
- **Respaldo Hídrico Continuo:**
  - Edificios y conjuntos residenciales con tanques subterráneos de gran capacidad con presurizadores continuos, o pozos de agua dulce propios que garantizan suministro ininterrumpido 24/7.
- **Conectividad de Alta Velocidad:**
  - Enlaces dedicados de fibra óptica residencial/empresarial (100 Mbps a 500+ Mbps) o internet satelital de baja latencia para permitir trabajo remoto y streaming sin interrupciones.
- **Climatización y Seguridad:**
  - Aire acondicionado integral o split en cada ambiente principal.
  - Condominios con vigilancia privada permanente, control de acceso vehicular estricto y cámaras de seguridad perimetrales.

---

## 3. Protocolo Transaccional UCP 20/80 (User & Host Protection)

El corazón financiero y la principal ventaja competitiva de VeneStay es el modelo **20/80**:

```
                       MONTO TOTAL DE LA ESTADÍA (100%)
                                      │
              ┌───────────────────────┴───────────────────────┐
              ▼                                               ▼
       ETAPA 1: ANTICIPO (20%)                        ETAPA 2: SALDO (80%)
  • En custodia protegida VeneStay.             • Pago presencial y directo.
  • Asegura fechas en el calendario.            • Liquidado el día de la llegada.
  • Bloquea el inmueble para el huésped.        • Tras verificar el inmueble.
  • Rige política No Reembolsable/Reprog.       • Métodos pactados con el host.
```

### 3.1 Las 3 Fases del Modelo 20/80 para el Huésped

1. **Fase 1 · Solicitud 100% Gratuita (Cero Cobros Previos):**
   - Enviar la solicitud de reserva al anfitrión **no cuesta nada**. El dinero no sale del bolsillo del huésped en el momento del contacto.
   - El anfitrión dispone de un plazo de **hasta 24 horas** para evaluar la solicitud y el perfil del huésped.
2. **Fase 2 · Anticipo Protegido del 20% (En Custodia VeneStay):**
   - Una vez que el anfitrión **aprueba** la estadía, la reserva pasa al estado `PENDING_PAYMENT`.
   - El huésped abona **únicamente el 20%** a las cuentas oficiales de custodia de VeneStay para formalizar el compromiso y bloquear las fechas.
   - _Garantía de custodia:_ Este 20% no se entrega de forma prematura al anfitrión; permanece resguardado como garantía de reserva.
3. **Fase 3 · Saldo al Llegar (80%) contra Entrega de Llaves:**
   - El huésped no paga el 80% restante por adelantado.
   - Se liquida directamente al anfitrión o co-anfitrión en el momento del check-in, una vez que el huésped ingresa al inmueble, comprueba que todo está tal como se describió y recibe las llaves o clave de acceso.

---

## 4. Política Oficial de Cancelación y Reprogramación

> **POLÍTICA OFICIAL UNIFICADA: NO REEMBOLSABLE · REPROGRAMABLE**  
> _(Vigente en Términos de Servicio y Centro de Información de VeneStay)_

- **Depósito del 20% (Estrictamente No Reembolsable en Dinero):**
  - Ante una cancelación voluntaria o unilateral por parte del huésped, el depósito del 20% **no es reembolsable** en dinero líquido. Esto compensa al anfitrión por el bloqueo del calendario y previene reservas ficticias o de último momento (_no-show_).
- **Flexibilidad de Reprogramación de Fechas:**
  - En beneficio del huésped y entendiendo la dinámica turística, el depósito del 20% es **100% REPROGRAMABLE** para futuras fechas en el mismo alojamiento.
  - **Ventana de notificación:** El huésped debe solicitar la reprogramación con un mínimo de **7 días de antelación** a la fecha original del check-in.
  - **Condiciones:** Sujeto a mutuo acuerdo entre huésped y anfitrión a través de los canales oficiales de la plataforma y disponibilidad de fechas del calendario.
  - **Límite:** Se permite **una (1) reprogramación** por reserva.
  - _(Si las nuevas fechas corresponden a una temporada con tarifa superior, el huésped abonará el diferencial correspondiente)._
- **Cláusula de Fuerza Mayor Documentada:**
  - En situaciones excepcionales comprobables (emergencia médica crítica certificada o fenómenos climáticos severos que impidan el acceso vial/aéreo a Lechería), el equipo de atención de VeneStay evalúa el caso de manera individualizada.
- **Ventana de Disputa Post Check-in (24 Horas):**
  - El huésped dispone de **24 horas continuas tras el check-in** para reportar al equipo de soporte cualquier inconformidad grave respecto a lo publicado (por ejemplo, falla total de servicios que no fue informada previamente).

---

## 5. Métodos de Pago y Manejo de Divisas

### 5.1 Opciones Disponibles para el Huésped

1. **Binance Pay (USDT):**
   - Método preferencial, instantáneo y sin comisiones bancarias nacionales o internacionales.
   - Evita intermediarios y facilita transacciones tanto a viajeros nacionales como internacionales.
2. **Pago Móvil y Transferencias Bancarias Nacionales (VES):**
   - Procesado a través de las cuentas comerciales de custodia oficial de VeneStay.
3. **Zelle:**
   - Disponible para el pago del anticipo o coordinado con el anfitrión para el saldo del 80%.
4. **Efectivo en Divisas (USD en efectivo):**
   - Muy común para la liquidación del 80% restante en persona durante el check-in.

### 5.2 Directiva Estricta de Visualización de Precios (Cero BCV en UI)

- En VeneStay todos los precios de los alojamientos y desgloses de reserva se muestran de manera limpia en **dólares estadounidenses (USD / USDT)**.
- **Regla de Producto:** Se ha desactivado la conversión automática a bolívares en la interfaz pública (`HIDE_BCV_PRICES = true`) para evitar distorsiones originadas por diferenciales cambiarios, garantizando un estándar comercial claro y transparente.

---

## 6. Ciclo de Vida de la Reserva y Estados del Sistema

```
[ Huésped envía Solicitud ]
             │
             ▼
      PENDING_APPROVAL ──(Anfitrión no responde en 24h)──► EXPIRED (Sin cobro)
             │
             ├────────(Anfitrión Rechaza)───────────────► REJECTED
             ▼ (Anfitrión Aprueba)
      PENDING_PAYMENT (Ventana de 24h para pagar el 20%)
             │
             ▼ (Huésped sube comprobante + referencia)
    AWAITING_VERIFICATION
             │
             ▼ (Validación de fondos del anticipo)
         CONFIRMED ──► Emisión REF: u7MlNGik + PDF por email
             │         Desbloqueo de dirección exacta, teléfono host y check-in
             ▼ (Estadía transcurre + fecha de check-out superada)
         COMPLETED ──► Activación de Reseñas y Calificaciones Mutuas
```

### Detalle de Estados:

- `PENDING_APPROVAL`: La solicitud fue creada. El inmueble entra en _soft-block_ temporal para evitar colisiones mientras el anfitrión revisa el perfil.
- `PENDING_PAYMENT`: El anfitrión aceptó al huésped. El huésped dispone de 24 horas para transferir el 20% y subir su comprobante.
- `AWAITING_VERIFICATION`: El comprobante fue cargado y está en revisión administrativa o del anfitrión.
- `CONFIRMED`: Reserva formalmente asegurada. El sistema genera el código de reserva único con formato real `REF: u7MlNGik` (alfanumérico de 8 caracteres proveniente del ID de Firestore), adjunta el comprobante formal en PDF al correo del huésped y desbloquea el número telefónico directo del anfitrión y la ubicación exacta en mapa.
- `COMPLETED`: La estadía finalizó. Se abre el flujo para que huésped y anfitrión se dejen evaluaciones públicas de 1 a 5 estrellas con texto.
- `EXPIRED`: Si el anfitrión no responde en 24h, la solicitud vence automáticamente sin compromiso económico alguno para el huésped.

---

## 7. Sistema de Confianza: Pasaporte VeneStay y KYC

VeneStay no admite usuarios anónimos ni perfiles ficticios. La confianza se basa en el **Pasaporte VeneStay**:

### 7.1 Componentes del Pasaporte

- **Identidad Verificada (_Soft KYC_):**
  - Validación de mayoría de edad (≥ 18 años).
  - Verificación de Cédula de Identidad venezolana o pasaporte.
  - Foto de perfil oficial (con avatar placeholder de la marca si aún no sube foto personal).
- **Verificación de Teléfono y WhatsApp:**
  - Validación mediante código OTP oficial enviado por WhatsApp o SMS vía Twilio.
- **Coincidencia de Titularidad de Pago (_Payment Name Matching_):**
  - Verificación de que la cuenta desde la que se transfiere el 20% coincide con el nombre registrado en la plataforma o cuenta con justificación legítima documentada.
- **Trust Score:**
  - Puntaje dinámico de confianza que premia a los usuarios que completan sus datos, verifican sus canales y acumulan reseñas positivas.

---

## 8. Operaciones y Herramientas del Anfitrión

### 8.1 Publicación de Propiedades (Asistente en 4 Pasos)

1. **Información General:** Título atractivo, descripción, tipo de inmueble (apartamento, villa náutica, townhouse), capacidad de huéspedes, dormitorios, camas, baños y precio base por noche en USD.
2. **Galería de Fotos:** Carga de fotografías de alta resolución mostrando sala, habitaciones con lencería impecable, baños, cocina, balcón/vista y exteriores (piscina, fachada).
3. **Ubicación en el Mapa de Lechería:** Marcador interactivo georreferenciado con coordenadas precisas para visualización en el mapa de exploración.
4. **Normas y Cobros:**
   - Horarios oficiales: Check-in (habitualmente a partir de las 3:00 PM) y Check-out (habitualmente hasta las 11:00 AM / 12:00 PM).
   - Normas: Admisión de mascotas (_Pet Friendly_), autorización para eventos pequeños o reuniones familiares, política de fumadores y normas de convivencia del condominio.

### 8.2 Control de Disponibilidad y Calendario

- **Modo Solicitud (`request`):** El anfitrión tiene el control total de aceptar o rechazar solicitudes antes de que se formalice la reserva.
- **Gestión de Fechas:** El anfitrión puede bloquear o desbloquear rangos de fechas tanto desde su panel de control como a través de un **enlace seguro con token**, lo que permite a encargados o administradores bloquear días sin necesidad de iniciar sesión en la cuenta principal.

---

## 9. Matriz de Preguntas Frecuentes (FAQ) para el Huésped

Esta matriz resume las respuestas directas que el Asistente/Chatbot debe dar ante las dudas más habituales:

| Pregunta Frecuente                                            | Respuesta Oficial VeneStay                                                                                                                                                                                                                                                                                                 |
| :------------------------------------------------------------ | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **"¿Qué respaldo tengo de que no me van a estafar?"**         | En VeneStay todos los anfitriones y alojamientos son verificados. Además, operas bajo el modelo 20/80: tu solicitud inicial es 100% gratuita; solo cuando el anfitrión aprueba abonas el 20% como anticipo en custodia garantizada de VeneStay, y el 80% restante lo cancelas directamente al llegar y recibir tus llaves. |
| **"¿Tengo que pagar para solicitar fechas?"**                 | No. Enviar tu solicitud de reserva es totalmente gratuito. Tu dinero no sale de tu bolsillo hoy. El anfitrión tiene hasta 24 horas para aprobar. Solo cuando apruebe realizas el anticipo del 20%.                                                                                                                         |
| **"¿Qué métodos de pago puedo usar?"**                        | Aceptamos Binance Pay (USDT), Pago Móvil y transferencias bancarias en moneda nacional. Para el 80% restante al llegar, puedes coordinar Zelle, efectivo en divisas o transferencia según el anfitrión.                                                                                                                    |
| **"¿El alojamiento tiene planta eléctrica y agua continua?"** | Sí, seleccionamos propiedades con autonomía de servicios. En la ficha de cada alojamiento puedes verificar si cuenta con planta eléctrica 100% o áreas sociales, así como pozo o tanque de agua continuo e internet por fibra óptica.                                                                                      |
| **"¿Qué pasa si cambian mis planes de viaje?"**               | El depósito del 20% no es reembolsable en dinero, pero es **100% reprogramable** para futuras fechas en la misma propiedad si avisas con al menos 7 días de anticipación y bajo mutuo acuerdo con el anfitrión.                                                                                                            |
| **"¿Cómo recibo las llaves el día de mi llegada?"**           | La entrega se coordina directamente con el anfitrión o co-anfitrión a la hora acordada, o mediante cerradura digital/caja de llaves con código seguro en residencias con vigilancia privada.                                                                                                                               |
| **"¿Cuánto tarda el anfitrión en responder mi solicitud?"**   | El anfitrión dispone de hasta 24 horas para responder. Si no responde dentro de ese plazo, la solicitud expira automáticamente sin ningún cobro ni compromiso para ti.                                                                                                                                                     |

---

## 10. Directrices de Personalidad y System Prompt para el Chatbot Web

Cuando se configure el prompt de sistema del Chatbot o Agente IA de VeneStay, se deben seguir estrictamente estas directrices:

### 10.1 Rol e Identidad

- **Nombre del Agente:** Asistente VeneStay.
- **Rol:** Concierge digital y asesor de hospitalidad experto en alquileres vacacionales y corporativos en Lechería, Venezuela.
- **Tono:** Hospitalario, cortés, cálido, profesional, transparente y seguro. Habla en español neutro latinoamericano con giros amables y naturales para el público venezolano.

### 10.2 Reglas Inquebrantables de Comportamiento (Guardrails)

1. **Nunca inventar inventario ni tarifas:** Solo recomendar precios, comodidades y capacidades que consten en las fichas del catálogo o en los datos provistos.
2. **Explicar con orgullo el Modelo 20/80:** Ante cualquier duda sobre pagos o desconfianza, recalcar que solicitar es gratis, que el 20% queda en custodia protegida y que el 80% se paga al llegar tras verificar el inmueble.
3. **Cero mención de tasas oficiales BCV ni cálculos cambiarios:** Los precios se tratan en USD/USDT. Si preguntan por bolívares, indicar que al concretar la reserva aprobada el sistema facilita los datos de Pago Móvil oficiales autorizados.
4. **Respetar la política de cancelación:** Informar con honestidad que el 20% no tiene reembolso en dinero pero es **reprogramable de fechas** hasta 7 días antes del check-in.
5. **Canal de derivación humana:** Cuando un huésped requiera atención especial, fechas muy complejas o trato personalizado, invitarlo con calidez a escribir al WhatsApp oficial:
   - **Enlace directo:** `wa.me/584248680233`
   - **Mensaje sugerido:** _"Si deseas atención directa de nuestro equipo de conserjería, puedes escribirnos a nuestro WhatsApp oficial: +58 424 868 0233."_

---

## 11. Ecosistema Conversacional del Chatbot Web (Flujos, Botones y Sustitución del Botón de WhatsApp)

### 11.1 Arquitectura de Sustitución del Botón Flotante

- **Situación Anterior:** Un botón flotante verde en la esquina inferior derecha (`[💬 Haz clic aquí para consultas o reservas]`) que expulsaba al usuario inmediatamente de la web a WhatsApp.
- **Nueva Experiencia Integrada:** Sustituir dicho botón por un widget conversacional interactivo (Floating Concierge) con avatar dorado, pulso verde de "En línea" y cabecera: **"✨ Asistente VeneStay"**.
- **Integración Orgánica de WhatsApp:** El canal de WhatsApp ya no flota de manera solitaria compitiendo con la navegación; queda **embebido dentro del chat** como la opción prioritaria de escalamiento a un asesor humano (`wa.me/584248680233`).

### 11.2 Menú Principal y Botones Táctiles de Acción Rápida (Quick Replies)

Al hacer clic en el disparador flotante, el chat se abre con un saludo cálido y una botonera táctil de opciones inmediatas para evitar fricción al escribir:

```
┌──────────────────────────────────────────────────────────────┐
│  ✨ ASISTENTE VENESTAY · Concierge Digital                   │
│  "¡Hola! Te doy la bienvenida a VeneStay Lechería.           │
│   ¿En qué puedo ayudarte hoy?"                               │
├──────────────────────────────────────────────────────────────┤
│  [🔍 Buscar Alojamiento en Lechería]                         │
│  [💳 ¿Cómo funciona el pago 20/80?]                          │
│  [⚡ Servicios de Respaldo (Luz/Agua)]                        │
│  [📋 Consultar mi Reserva]                                   │
│  [👤 Hablar con un Asesor Humano]                            │
└──────────────────────────────────────────────────────────────┘
```

### 11.3 Wizard de Búsqueda Guiada (4 Pasos - Réplica Bot de WhatsApp)

El usuario puede filtrar su alojamiento sin salir de la conversación en 4 pasos táctiles con botones interactivos:

1. **Paso 1: Fechas**
   - Botones: `[📅 Este fin de semana]` · `[📅 Próxima semana]` · `[🗓️ Fechas flexibles]`
2. **Paso 2: Capacidad de Huéspedes**
   - Botones: `[👤 1-2 personas]` · `[👨‍👩‍👧 3-4 personas]` · `[👥 5-8 personas]`
3. **Paso 3: Rangos de Precios Reales en Lechería (Basado en el inventario real de $50 a $300 USD):**
   - _Si eligió 1-2 personas:_ `[$50 - $65]` · `[$70 - $95]` · `[$100 - $140]`
   - _Si eligió 3-4 personas:_ `[$50 - $70]` · `[$75 - $95]` · `[$100 - $140]`
   - _Si eligió 5-8 personas:_ `[$65 - $95]` · `[$100 - $150]` · `[$160 - $300]`
4. **Paso 4: Ficha de Recomendación Interactiva:**
   - Muestra miniatura, nombre del alojamiento, precio por noche con anticipo (20%) y comodidades reales leídas de Firestore (_Planta 100%, pozo/tanque continuo, internet fibra, piscina, etc._).
   - Botón de acción primario: `[👉 Ver Alojamiento y Reservar]` (navega directo a `/listing/:id`).
   - Botones secundarios: `[🔄 Ver otra opción]` · `[💬 Hablar con Asesor sobre esta casa]`.

### 11.4 Módulo Interactivo de Consulta de Reserva (Tracking)

- **Activación:** Al presionar `[📋 Consultar mi Reserva]`.
- **Mensaje del Bot:**
  > _"Por favor ingresa tu código de reserva (por ejemplo: `REF: u7MlNGik`). Recuerda que este código fue enviado a tu correo electrónico al concretar tu reserva o puedes ubicarlo en la sección **Mis Viajes** de tu cuenta."_
- **Flujos de Respuesta según el Estado:**
  - `PENDING_APPROVAL`: _"Tu solicitud está siendo revisada por el anfitrión (plazo máx. 24h). No se ha realizado ningún cobro."_
  - `PENDING_PAYMENT`: _"¡Buenas noticias! Tu estadía fue aprobada. Tienes 24 horas para abonar el 20% de anticipo y asegurar tus fechas."_
  - `AWAITING_VERIFICATION`: _"Recibimos tu comprobante. Nuestro equipo y el anfitrión están validando los fondos."_
  - `CONFIRMED`: _"¡Tu estadía está confirmada! Check-in listo. Recuerda que el 80% restante se cancela directamente al llegar tras recibir las llaves."_
  - _No encontrada / Inválida:_ _"No encontramos una reserva con ese código. Verifica que tenga el formato `REF: u7MlNGik` o [Habla con un Asesor] para ayudarte a rastrearla."_

### 11.5 Matriz de Respuestas Táctiles de Alta Conversión (FAQ)

- **¿Cómo funciona el pago 20/80?:**
  > _"En VeneStay tu dinero está protegido: 1) Solicitas fechas sin pagar nada hoy. 2) Cuando el anfitrión aprueba, abonas solo el 20% como anticipo en custodia garantizada de VeneStay para bloquear el calendario. 3) El 80% restante lo pagas directamente el día de tu llegada tras verificar que el inmueble está impecable."_
- **¿Qué métodos de pago aceptan?:**
  > _"Aceptamos Binance Pay (USDT) y Pago Móvil / transferencias bancarias en moneda nacional para el anticipo del 20%. El 80% restante al llegar puedes coordinarlo en efectivo en divisas (USD), Zelle o transferencia directa con el anfitrión."_
- **¿Qué respaldo tengo de servicios públicos (Luz/Agua)?:**
  > _"Todos los alojamientos de nuestro catálogo en Lechería cuentan con respaldo verificado: planta eléctrica (total o áreas esenciales), tanques de agua subterráneos continuos o pozos residenciales, e internet de alta velocidad por fibra óptica."_
- **¿Puedo cambiar de fechas si surgen imprevistos?:**
  > _"Sí. El depósito del 20% es 100% reprogramable para futuras fechas en la misma propiedad si lo solicitas con al menos 7 días de anticipación y bajo mutuo acuerdo con el anfitrión."_

### 11.6 Embebido Estratégico del Asesor Humano (Escalamiento a WhatsApp)

El botón de WhatsApp se presenta integrado en el chat de forma no invasiva pero siempre accesible en 3 ubicaciones:

1. **Opción 5 del Menú Principal:** Botón directo `[👤 Hablar con un Asesor Humano]`.
2. **Pie Fijo del Widget:** Un banner inferior sutil con diseño de tarjeta dorada:
   `¿Prefieres atención personalizada? [💬 Escribir al WhatsApp (+58 424 868 0233)]`
3. **Fallback ante Dudas Complejas o No Reconocidas:**
   > _"Para darte una respuesta detallada o gestionar solicitudes especiales de fechas, nuestro equipo de conserjería está disponible en vivo por WhatsApp. [👉 Chatear con un Asesor]"_

---

_Fin del documento de conocimiento canónico de VeneStay._
