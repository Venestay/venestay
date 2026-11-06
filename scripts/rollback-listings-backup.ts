import { initializeApp } from 'firebase/app';
import { initializeFirestore, doc, setDoc } from 'firebase/firestore';
import * as dotenv from 'dotenv';
import * as fs from 'fs';
import * as path from 'path';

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
const db = initializeFirestore(app, {}, databaseId);

export async function rollbackListings(backupFileName = 'listings_pre_sanitize_backup.json') {
  const backupPath = path.resolve('docs/backups', backupFileName);
  if (!fs.existsSync(backupPath)) {
    throw new Error(`Backup file not found at: ${backupPath}`);
  }

  const raw = fs.readFileSync(backupPath, 'utf-8');
  const data = JSON.parse(raw);
  const ids = Object.keys(data);

  console.log(`[Rollback] Restoring ${ids.length} listings from: ${backupPath}`);

  for (const id of ids) {
    const docRef = doc(db, 'listings', id);
    await setDoc(docRef, data[id]);
    console.log(`[Rollback] Restored listing ${id} -> "${data[id].title}"`);
  }

  console.log('[Rollback] Restored successfully 100% of documents to previous state.');
}

if (import.meta.url === `file://${process.argv[1].replace(/\\/g, '/')}`) {
  rollbackListings()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[Rollback Error]:', err);
      process.exit(1);
    });
}

