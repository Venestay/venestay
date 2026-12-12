import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const functionsRoot = path.resolve(process.cwd(), 'functions');
const functionsRequire = createRequire(path.join(functionsRoot, 'package.json'));
const dbModulePath = path.join(functionsRoot, 'lib', 'config', 'db.js');

if (!fs.existsSync(dbModulePath)) {
  console.error('❌ Falta compilar functions. Ejecuta primero: npm --prefix functions run build');
  process.exit(1);
}

process.env.GCLOUD_PROJECT ||= 'gen-lang-client-0727178605';
process.env.GOOGLE_CLOUD_PROJECT ||= 'gen-lang-client-0727178605';

const { FieldValue } = functionsRequire('firebase-admin/firestore');
const { db, DATABASE_ID } = await import(pathToFileURL(dbModulePath).href);

const args = process.argv.slice(2);
const isApply = args.includes('--apply');
const rollbackArg = args.find((a) => a.startsWith('--rollback='));
const rollbackFile = rollbackArg ? rollbackArg.slice('--rollback='.length) : null;
const isDryRun = args.includes('--dry-run') || (!isApply && !rollbackFile);

function slugifyListingTitle(title, fallback = 'propiedad') {
  const normalized = String(title || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-')
    .slice(0, 96)
    .replace(/-+$/g, '');

  return normalized || fallback;
}

async function runRollback(snapshotPath) {
  const resolved = path.resolve(process.cwd(), snapshotPath);
  if (!fs.existsSync(resolved)) {
    throw new Error(`No existe el archivo snapshot: ${resolved}`);
  }
  const snapshot = JSON.parse(fs.readFileSync(resolved, 'utf8'));
  console.log(`[Rollback] DB: ${DATABASE_ID} | Snapshot: ${snapshotPath}`);

  let restored = 0;
  for (const item of snapshot.items || []) {
    const ref = db.collection('listings').doc(item.id);
    if (item.previousSlug === null || item.previousSlug === undefined) {
      await ref.update({ slug: FieldValue.delete() });
    } else {
      await ref.update({ slug: item.previousSlug });
    }
    restored += 1;
    console.log(`[Rollback] ${item.id} -> slug=${item.previousSlug ?? '(eliminado)'}`);
  }
  console.log(`[Rollback] Completado: ${restored} documentos restaurados.`);
}

async function runBackfill() {
  const snap = await db.collection('listings').get();
  const docs = snap.docs
    .map((d) => ({ id: d.id, data: d.data() }))
    .sort((a, b) => a.id.localeCompare(b.id));

  const usedSlugs = new Set();
  for (const item of docs) {
    if (typeof item.data.slug === 'string' && item.data.slug.trim()) {
      usedSlugs.add(item.data.slug.trim().toLowerCase());
    }
  }

  const plan = [];
  for (const item of docs) {
    const existingSlug =
      typeof item.data.slug === 'string' && item.data.slug.trim()
        ? item.data.slug.trim().toLowerCase()
        : null;

    if (existingSlug) {
      plan.push({
        id: item.id,
        title: String(item.data.title || ''),
        previousSlug: existingSlug,
        nextSlug: existingSlug,
        action: 'KEEP',
      });
      continue;
    }

    const base = slugifyListingTitle(item.data.title || item.id);
    let candidate = base;
    let suffix = 2;
    while (usedSlugs.has(candidate)) {
      candidate = `${base}-${suffix}`;
      suffix += 1;
    }
    usedSlugs.add(candidate);

    plan.push({
      id: item.id,
      title: String(item.data.title || ''),
      previousSlug: null,
      nextSlug: candidate,
      action: 'SET',
    });
  }

  console.log(`\n[SlugBackfill] Modo: ${isApply ? 'APPLY' : 'DRY-RUN'} | DB: ${DATABASE_ID} | Total listings: ${plan.length}`);
  for (const row of plan) {
    console.log(`  [${row.action}] ${row.id} | "${row.title}" => /listing/${row.nextSlug}`);
  }

  const toUpdate = plan.filter((r) => r.action === 'SET');
  if (isDryRun) {
    console.log(`\n[SlugBackfill] Dry-run completo. Pendientes por actualizar: ${toUpdate.length}`);
    return;
  }

  const backupsDir = path.resolve(process.cwd(), 'docs', 'backups');
  fs.mkdirSync(backupsDir, { recursive: true });
  const ts = new Date().toISOString().replace(/[:.]/g, '-');
  const snapshotPath = path.join(backupsDir, `listings-slug-pre-migration-${ts}.json`);

  fs.writeFileSync(
    snapshotPath,
    JSON.stringify(
      {
        createdAt: new Date().toISOString(),
        databaseId: DATABASE_ID,
        totalListings: plan.length,
        items: plan.map((r) => ({
          id: r.id,
          title: r.title,
          previousSlug: r.previousSlug,
          nextSlug: r.nextSlug,
        })),
      },
      null,
      2
    ),
    'utf8'
  );
  console.log(`\n[SlugBackfill] Snapshot de rollback guardado en: ${snapshotPath}`);

  let updated = 0;
  for (const row of toUpdate) {
    await db.collection('listings').doc(row.id).update({ slug: row.nextSlug });
    updated += 1;
  }

  console.log(`[SlugBackfill] Migración completada: ${updated} documentos actualizados.`);
}

try {
  if (rollbackFile) {
    await runRollback(rollbackFile);
  } else {
    await runBackfill();
  }
  process.exit(0);
} catch (err) {
  console.error('[SlugBackfill] ERROR:', err);
  process.exit(1);
}
