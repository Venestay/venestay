# Guia de Registro - Plantillas Interactivas Twilio Content Builder
SPEC-WHATSAPP-BOT-INTERACTIVE-003 - VeneStay WhatsApp Bot

URL: https://console.twilio.com/us1/develop/sms/content-template-builder

---

## Pasos comunes a TODAS las plantillas

1. Ir a Messaging > Content Template Builder en Twilio Console
2. Clic en "Create new template"
3. En "Template name": escribir el nombre indicado (sin espacios ni tildes)
4. Seleccionar el "Content type" indicado (Quick Reply o List Picker)
5. Completar Body, Button text e ID exactamente como se indica abajo
6. Clic en "Create" / "Save"
7. Copiar el Content SID generado (formato HXxxxxxxxxxxxxxxxxxxxxxxxxxxxx)
8. En la terminal ejecutar: npx firebase functions:secrets:set NOMBRE_VARIABLE
   y pegar el HX... cuando lo solicite.

---

## PLANTILLA 1 - Menu Principal

Template name : venestay_main_menu
Content type  : Quick Reply
Secret        : TWILIO_CS_MAIN_MENU

BODY:
Hola, {{1}}! Bienvenido a *VeneStay* - tu plataforma de alojamiento en *Lecheria, Anzoategui*

En que te podemos ayudar hoy?

Nota: {{1}} = nombre del usuario. Usar el boton "+ Add Variable" en Twilio para insertarlo.

BOTONES (agregar 3 en este orden):
| # | Button text (max 20 chars)   | ID                |
| 1 | Consultar Disponibilidad     | btn_availability  |
| 2 | Estado de Mi Reserva         | btn_booking       |
| 3 | Hablar con un Asesor         | btn_agent         |

---

## PLANTILLA 2 - Paso 1: Fechas de Estadia

Template name : venestay_step1_dates
Content type  : List Picker
Secret        : TWILIO_CS_STEP1_DATES

BODY:
Perfecto! Para que fechas estas buscando hospedaje en *Lecheria*?

Selecciona una opcion:

BUTTON LABEL (texto del boton que abre el menu desplegable):
Ver opciones de fecha

SECTION TITLE (titulo de la seccion del menu):
Selecciona tu periodo de estadia

FILAS / ROWS (agregar 3 en este orden):
| # | Row title (max 24 chars)    | Row description (max 72 chars) | Row ID          |
| 1 | Este fin de semana          | Proximos dias                  | date_weekend    |
| 2 | Proxima semana              | 3 a 5 noches                   | date_next_week  |
| 3 | Proximo mes / Flexibles     | Sin fecha fija por ahora       | date_flexible   |

---

## PLANTILLA 3 - Paso 2: Capacidad

Template name : venestay_step2_capacity
Content type  : Quick Reply
Secret        : TWILIO_CS_STEP2_CAP

BODY:
Entendido Para cuantas personas necesitas el alojamiento?

BOTONES (agregar 3 en este orden):
| # | Button text (max 20 chars)   | ID       |
| 1 | 1 a 2 Personas               | cap_1_2  |
| 2 | 3 a 4 Personas               | cap_3_4  |
| 3 | 5 a 8 Personas               | cap_5_8  |

---

## PLANTILLA 4 - Paso 3: Precios (1-2 Personas)

Template name : venestay_price_1_2_v2
Content type  : Quick Reply
Secret        : TWILIO_CS_PRICE_1_2
Content SID   : HX7d1788ba93bf2d43fc39fcb90ed225ad

BODY:
Opciones para 1 a 2 personas en Lechería:
Selecciona tu rango de precio:

BOTONES (3 botones en este orden):
| # | Button text (max 20 chars)   | ID            |
| 1 | 💵 $50 - $65                 | price_1_eco   |
| 2 | 💵 $70 - $95                 | price_1_mid   |
| 3 | 💵 $100 - $140               | price_1_high  |

---

## PLANTILLA 5 - Paso 3: Precios (3-4 Personas)

Template name : venestay_price_3_4_v2
Content type  : Quick Reply
Secret        : TWILIO_CS_PRICE_3_4
Content SID   : HXc938dd6c0c4b810a66c354dee595b578

BODY:
Opciones para 3 a 4 personas en Lechería:
Selecciona tu rango de precio:

BOTONES (3 botones en este orden):
| # | Button text (max 20 chars)   | ID            |
| 1 | 💵 $50 - $70                 | price_2_eco   |
| 2 | 💵 $75 - $95                 | price_2_mid   |
| 3 | 💵 $100 - $140               | price_2_high  |

---

## PLANTILLA 6 - Paso 3: Precios (5-8 Personas)

Template name : venestay_price_5_8_v2
Content type  : Quick Reply
Secret        : TWILIO_CS_PRICE_5_8
Content SID   : HX22c5bc78339365e53d8d26be2f9fe656

BODY:
Opciones para 5 a 8 personas en Lechería:
Selecciona tu rango de precio:

BOTONES (3 botones en este orden):
| # | Button text (max 20 chars)   | ID            |
| 1 | 💵 $65 - $95                 | price_3_eco   |
| 2 | 💵 $100 - $150               | price_3_mid   |
| 3 | 💵 $160 - $300               | price_3_high  |

---

## PLANTILLA 7 - Paso 4: Acciones Post-Resultado

Template name : venestay_result_actions_v2
Content type  : Quick Reply
Secret        : TWILIO_CS_RESULT
Content SID   : HX616d60b5aab191c6d778b40267b2e170

BODY:
¿Te gustaría hacer algo más?

BOTONES (3 botones en este orden):
| # | Button text (max 20 chars)   | ID                |
| 1 | 🏖️ Nueva Consulta            | btn_availability  |
| 2 | 👤 Hablar con Asesor         | btn_advisor       |
| 3 | 🏠 Menú Principal            | btn_menu          |

---

## SIDs Registrados (v2)

- `TWILIO_CS_MAIN_MENU`   : `HX9141115a0a1e7141aad23e26df022d80`
- `TWILIO_CS_STEP1_DATES` : `HX635c1d9532370cadc195f8064a0c9c84`
- `TWILIO_CS_STEP2_CAP`   : `HX8f98760118b80a4ac932672a1d9c4bc4`
- `TWILIO_CS_PRICE_1_2`   : `HX7d1788ba93bf2d43fc39fcb90ed225ad`
- `TWILIO_CS_PRICE_3_4`   : `HXc938dd6c0c4b810a66c354dee595b578`
- `TWILIO_CS_PRICE_5_8`   : `HX22c5bc78339365e53d8d26be2f9fe656`
- `TWILIO_CS_RESULT`      : `HX616d60b5aab191c6d778b40267b2e170`
