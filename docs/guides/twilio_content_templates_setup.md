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

FILAS / ROWS (agregar 4 en este orden):
| # | Row title (max 24 chars)    | Row description (max 72 chars) | Row ID          |
| 1 | Este fin de semana          | Proximos dias                  | date_weekend    |
| 2 | Proxima semana              | 3 a 5 noches                   | date_next_week  |
| 3 | Proximo mes / Flexibles     | Sin fecha fija por ahora       | date_flexible   |
| 4 | Ingresar fechas exactas     | Ej: 15/09 al 20/09             | date_custom     |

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

Template name : venestay_price_1_2
Content type  : Quick Reply
Secret        : TWILIO_CS_PRICE_1_2

BODY:
Aqui tienes las opciones disponibles para *1 a 2 personas* en Lecheria

Selecciona el rango de precio que prefieres:

BOTONES (agregar 2 en este orden):
| # | Button text (max 20 chars)   | ID           |
| 1 | $40-$55 Casco Central        | price_1_eco  |
| 2 | $60-$80 Frente al Mar        | price_1_mid  |

---

## PLANTILLA 5 - Paso 3: Precios (3-4 Personas)

Template name : venestay_price_3_4
Content type  : Quick Reply
Secret        : TWILIO_CS_PRICE_3_4

BODY:
Aqui tienes las opciones disponibles para *3 a 4 personas* en Lecheria

Selecciona el rango de precio que prefieres:

BOTONES (agregar 2 en este orden):
| # | Button text (max 20 chars)   | ID           |
| 1 | $75-$95 Puerto Bahia         | price_2_mid  |
| 2 | $100-$130 El Morro Lux       | price_2_lux  |

---

## PLANTILLA 6 - Paso 3: Precios (5-8 Personas)

Template name : venestay_price_5_8
Content type  : Quick Reply
Secret        : TWILIO_CS_PRICE_5_8

BODY:
Aqui tienes las opciones disponibles para *5 a 8 personas* en Lecheria

Selecciona el rango de precio que prefieres:

NOTA: Los precios largos no caben en 20 chars. Usar nombres cortos en el boton.

BOTONES (agregar 2 en este orden):
| # | Button text (max 20 chars)   | ID            |
| 1 | Muelle Privado               | price_3_mid   |
| 2 | Penthouse Luxury             | price_3_high  |

---

## PLANTILLA 7 - Paso 4: Acciones Post-Resultado

Template name : venestay_result_actions
Content type  : Quick Reply
Secret        : TWILIO_CS_RESULT

BODY:
Te gustaria hacer algo mas?

BOTONES (agregar 2 en este orden):
| # | Button text (max 20 chars)   | ID                |
| 1 | Nueva Consulta               | btn_availability  |
| 2 | Menu Principal               | btn_menu          |

---

## Comandos Firebase (ejecutar en orden)

npx firebase functions:secrets:set TWILIO_CS_MAIN_MENU
npx firebase functions:secrets:set TWILIO_CS_STEP1_DATES
npx firebase functions:secrets:set TWILIO_CS_STEP2_CAP
npx firebase functions:secrets:set TWILIO_CS_PRICE_1_2
npx firebase functions:secrets:set TWILIO_CS_PRICE_3_4
npx firebase functions:secrets:set TWILIO_CS_PRICE_5_8
npx firebase functions:secrets:set TWILIO_CS_RESULT

## Redeploy final

npx firebase deploy --only functions:whatsappWebhook

NOTA: Puedes activar las plantillas de una en una sin interrumpir el servicio.
