import { initializeApp } from 'firebase/app';
import { initializeFirestore, doc, updateDoc } from 'firebase/firestore';
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import * as dotenv from 'dotenv';

dotenv.config();

const firebaseConfig = {
  apiKey: process.env.VITE_FIREBASE_API_KEY,
  authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.VITE_FIREBASE_APP_ID,
};

const databaseId = process.env.VITE_FIREBASE_FIRESTORE_DATABASE_ID || '(default)';
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = initializeFirestore(app, {}, databaseId);

const updates: Record<string, Record<string, unknown>> = {
  'listing-1787782838575': {
    title: 'Exclusivo Townhouse con Vista a la Playa',
    beds: 5,
    updatedAt: new Date().toISOString(),
  },
  'listing-1781044306892': {
    title: 'Acogedor Apartamento con Vista al Mar en El Doral Beach, Lechería',
    updatedAt: new Date().toISOString(),
  },
  'listing-1787571536552': {
    title: 'Apartamento Vacacional en Marina del Rey, Lechería',
    updatedAt: new Date().toISOString(),
  },
  'listing-1790045715575': {
    beds: 3,
    pricePerNight: 80,
    updatedAt: new Date().toISOString(),
  },
  'listing-1790057834483': {
    maxGuests: 8,
    beds: 4,
    pricePerNight: 60,
    updatedAt: new Date().toISOString(),
  },
};

export async function applySanitization() {
  const email = process.env.E2E_TEST_EMAIL;
  const password = process.env.E2E_TEST_PASSWORD;

  if (!email || !password) {
    throw new Error('E2E_TEST_EMAIL or E2E_TEST_PASSWORD missing from .env');
  }

  console.log(`[Sanitize] Authenticating as admin (${email})...`);
  const userCredential = await signInWithEmailAndPassword(auth, email, password);
  console.log(`[Sanitize] Authenticated with UID: ${userCredential.user.uid}`);

  console.log('[Sanitize] Applying updates to Cloud Firestore...');
  for (const [id, data] of Object.entries(updates)) {
    const docRef = doc(db, 'listings', id);
    await updateDoc(docRef, data);
    console.log(`[Sanitize] Updated ${id}:`, data);
  }
  console.log('[Sanitize] All 5 documents successfully updated in Firestore.');
}

applySanitization()
  .then(() => {
    process.exit(0);
  })
  .catch((err) => {
    console.error('[Sanitize Error]:', err);
    process.exit(1);
  });
