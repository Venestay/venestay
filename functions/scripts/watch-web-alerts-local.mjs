#!/usr/bin/env node
/**
 * Puente Dev Local: Cloud Firestore (onSnapshot) -> WAHA local (:3002)
 * SPEC-WHATSAPP-OPS-ALERTS-002
 *
 * Uso:
 *   npm --prefix functions run build
 *   npm --prefix functions run watch:ops-alerts
 *
 * Escucha en tiempo real nuevas solicitudes de reserva (`PENDING_APPROVAL`)
 * y primeros mensajes de chat web (`messages` de tipo `text`) creados DESPUÉS
 * de iniciar el proceso, reutilizando exactamente la misma lógica compilada
 * de `WhatsAppOpsAlertNotifier`.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const functionsRoot = path.resolve(__dirname, '..');

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return false;
  const content = fs.readFileSync(filePath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (key && !(key in process.env)) {
      process.env[key] = value;
    }
  }
  return true;
}

// 1. Cargar variables locales (sin imprimir secretos en consola)
loadEnvFile(path.join(functionsRoot, '.env.local'));
loadEnvFile(path.join(functionsRoot, '.secret.local'));

process.env.FUNCTIONS_EMULATOR = 'true';
process.env.GCLOUD_PROJECT ||= 'gen-lang-client-0727178605';
process.env.GOOGLE_CLOUD_PROJECT ||= 'gen-lang-client-0727178605';

// 2. Verificar que exista el build compilado
const dbModulePath = path.join(functionsRoot, 'lib', 'config', 'db.js');
const notifierModulePath = path.join(
  functionsRoot,
  'lib',
  'services',
  'whatsapp',
  'WhatsAppOpsAlertNotifier.js'
);

if (!fs.existsSync(dbModulePath) || !fs.existsSync(notifierModulePath)) {
  console.error(
    '❌ Falta compilar functions. Ejecuta primero: npm --prefix functions run build'
  );
  process.exit(1);
}

const { FieldValue } = await import('firebase-admin/firestore');
const { db, DATABASE_ID } = await import(pathToFileURL(dbModulePath).href);
const {
  notifyOpsNewBookingRequest,
  notifyOpsNewWebChatMessage,
  parseOpsAlertPhones,
} = await import(pathToFileURL(notifierModulePath).href);

const recipients = parseOpsAlertPhones(process.env.WA_OPS_ALERT_PHONES);
const alertsEnabled =
  (process.env.WA_OPS_ALERTS_ENABLED || '').trim().toLowerCase() === 'true';

console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
console.log('🚀 VeneStay Dev Bridge — Alertas Web -> WhatsApp (WAHA)');
console.log(`   Proyecto GCP : ${process.env.GCLOUD_PROJECT}`);
console.log(`   Firestore DB : ${DATABASE_ID}`);
console.log(`   Alertas ON   : ${alertsEnabled ? 'SI' : 'NO (revisa WA_OPS_ALERTS_ENABLED)'}`);
console.log(`   Destinatarios: ${recipients.length} número(s) configurado(s)`);
console.log(`   WAHA Config  : ${process.env.WAHA_BASE_URL ? 'OK' : 'FALTANTE'} (sesión: ${process.env.WAHA_SESSION || 'default'})`);
console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

if (!alertsEnabled || recipients.length === 0 || !process.env.WAHA_BASE_URL || !process.env.WAHA_API_KEY) {
  console.warn(
    '⚠️  Configuración incompleta en functions/.env.local o functions/.secret.local. Las alertas podrían omitirse.'
  );
}

async function handleNewBooking(docSnap) {
  const bookingId = docSnap.id;
  const booking = docSnap.data();

  if (booking.status !== 'PENDING_APPROVAL') return;
  if (booking.whatsappOpsRequestNotifiedAt) {
    console.log(`[booking:${bookingId}] Ya notificada previamente. Omitida.`);
    return;
  }

  let listingTitle;
  try {
    if (booking.listingId) {
      const listingSnap = await db.collection('listings').doc(booking.listingId).get();
      const listing = listingSnap.data();
      if (typeof listing?.title === 'string') listingTitle = listing.title;
    }
  } catch (err) {
    console.warn(`[booking:${bookingId}] No se pudo leer listing:`, err instanceof Error ? err.message : err);
  }

  let guestName =
    typeof booking.guestName === 'string' && booking.guestName.trim()
      ? booking.guestName
      : undefined;
  if (!guestName && booking.guestId) {
    try {
      const guestSnap = await db.collection('users').doc(booking.guestId).get();
      const guestData = guestSnap.data();
      if (typeof guestData?.displayName === 'string' && guestData.displayName.trim()) {
        guestName = guestData.displayName;
      }
    } catch {
      // fallback a Huésped Web
    }
  }

  const res = await notifyOpsNewBookingRequest({
    bookingId,
    bookingCode: typeof booking.bookingCode === 'string' ? booking.bookingCode : undefined,
    guestName,
    guestMessage: typeof booking.guestMessage === 'string' ? booking.guestMessage : undefined,
    listingTitle,
    startDate: typeof booking.startDate === 'string' ? booking.startDate : undefined,
    endDate: typeof booking.endDate === 'string' ? booking.endDate : undefined,
    guests: typeof booking.guests === 'number' ? booking.guests : undefined,
    totalPrice:
      typeof booking.totalAmount === 'number'
        ? booking.totalAmount
        : typeof booking.totalPrice === 'number'
          ? booking.totalPrice
          : undefined,
    appBaseUrl: typeof booking.appBaseUrl === 'string' ? booking.appBaseUrl : undefined,
  });

  if (res.sent) {
    await docSnap.ref.update({ whatsappOpsRequestNotifiedAt: FieldValue.serverTimestamp() });
    console.log(
      `✅ [booking:${bookingId}] Alerta enviada por ${res.provider} a ${res.sentTo.length} destinatario(s).`
    );
  } else {
    console.warn(`⚠️  [booking:${bookingId}] No enviada (motivo: ${res.reason}).`);
  }
}

async function handleNewChatMessage(docSnap) {
  const messageId = docSnap.id;
  const message = docSnap.data();

  if (message.type !== 'text' || message.senderId === 'system') return;
  if (!message.text || !message.bookingId) return;
  if (message.whatsappOpsNotifiedAt) {
    console.log(`[chat:${messageId}] Ya notificado previamente. Omitido.`);
    return;
  }

  const bookingId = message.bookingId;
  const senderId = message.senderId;

  // Regla: solo primer mensaje de texto del remitente en ese hilo
  const previousSnap = await db
    .collection('messages')
    .where('bookingId', '==', bookingId)
    .where('senderId', '==', senderId)
    .where('type', '==', 'text')
    .get();

  if (previousSnap.size > 1) {
    console.log(`[chat:${messageId}] No es el primer mensaje de ${senderId} en ${bookingId}. Omitido.`);
    return;
  }

  const bookingSnap = await db.collection('bookings').doc(bookingId).get();
  if (!bookingSnap.exists) {
    console.warn(`[chat:${messageId}] Booking ${bookingId} no encontrado.`);
    return;
  }
  const booking = bookingSnap.data();

  let recipientId;
  if (senderId === booking.guestId) {
    recipientId = booking.ownerId;
  } else if (senderId === booking.ownerId) {
    recipientId = booking.guestId;
  } else {
    console.warn(`[chat:${messageId}] Remitente no pertenece al booking ${bookingId}. Omitido.`);
    return;
  }

  const recipientSnap = await db.collection('users').doc(recipientId).get();
  if (!recipientSnap.exists) {
    console.warn(`[chat:${messageId}] Destinatario ${recipientId} no encontrado.`);
    return;
  }
  const recipient = recipientSnap.data();

  if (recipient.onlineAt) {
    const onlineAtMs =
      typeof recipient.onlineAt.toMillis === 'function'
        ? recipient.onlineAt.toMillis()
        : new Date(recipient.onlineAt).getTime();
    const secondsSinceOnline = (Date.now() - onlineAtMs) / 1000;
    if (secondsSinceOnline < 60) {
      console.log(
        `ℹ️  [chat:${messageId}] Destinatario ${recipientId} estuvo online hace ${secondsSinceOnline.toFixed(1)}s (<60s). Omitido.`
      );
      return;
    }
  }

  const [listingSnap, senderSnap] = await Promise.all([
    db.collection('listings').doc(booking.listingId).get(),
    db.collection('users').doc(senderId).get(),
  ]);
  const listingTitle = listingSnap.data()?.title || 'la propiedad';
  const senderName = senderSnap.data()?.displayName || message.senderName || 'Alguien';
  const recipientName = recipient.displayName || 'Usuario';

  const res = await notifyOpsNewWebChatMessage({
    bookingId,
    bookingCode: typeof booking.bookingCode === 'string' ? booking.bookingCode : undefined,
    senderName,
    recipientName,
    listingTitle,
    messageText: message.text,
    appBaseUrl: typeof booking.appBaseUrl === 'string' ? booking.appBaseUrl : undefined,
  });

  if (res.sent) {
    await docSnap.ref.update({ whatsappOpsNotifiedAt: FieldValue.serverTimestamp() });
    console.log(
      `✅ [chat:${messageId}] Alerta enviada por ${res.provider} a ${res.sentTo.length} destinatario(s) (booking ${bookingId}).`
    );
  } else {
    console.warn(`⚠️  [chat:${messageId}] No enviada (motivo: ${res.reason}).`);
  }
}

let bookingsInitialized = false;
let messagesInitialized = false;
const seenBookings = new Set();
const seenMessages = new Set();

const unsubBookings = db
  .collection('bookings')
  .where('status', '==', 'PENDING_APPROVAL')
  .onSnapshot(
    (snapshot) => {
      if (!bookingsInitialized) {
        snapshot.docs.forEach((doc) => seenBookings.add(doc.id));
        bookingsInitialized = true;
        console.log(
          `📡 Escuchando nuevas reservas PENDING_APPROVAL (${seenBookings.size} existentes ignoradas).`
        );
        return;
      }

      for (const change of snapshot.docChanges()) {
        if (change.type === 'added' && !seenBookings.has(change.doc.id)) {
          seenBookings.add(change.doc.id);
          handleNewBooking(change.doc).catch((err) => {
            console.error(`[booking:${change.doc.id}] Error inesperado:`, err);
          });
        }
      }
    },
    (err) => {
      console.error('❌ Error en listener de bookings (verifica credenciales ADC):', err.message);
    }
  );

const unsubMessages = db
  .collection('messages')
  .where('type', '==', 'text')
  .onSnapshot(
    (snapshot) => {
      if (!messagesInitialized) {
        snapshot.docs.forEach((doc) => seenMessages.add(doc.id));
        messagesInitialized = true;
        console.log(
          `📡 Escuchando nuevos mensajes de chat web (${seenMessages.size} existentes ignorados).`
        );
        return;
      }

      for (const change of snapshot.docChanges()) {
        if (change.type === 'added' && !seenMessages.has(change.doc.id)) {
          seenMessages.add(change.doc.id);
          handleNewChatMessage(change.doc).catch((err) => {
            console.error(`[chat:${change.doc.id}] Error inesperado:`, err);
          });
        }
      }
    },
    (err) => {
      console.error('❌ Error en listener de messages (verifica credenciales ADC):', err.message);
    }
  );

function shutdown() {
  console.log('\n🛑 Deteniendo puente de alertas locales...');
  unsubBookings();
  unsubMessages();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
