// Cron en proceso: backup automático cada 6 horas.
// Se dispara la primera vez que se hace `import` desde un route handler.

import { mkdir, readdir, stat, writeFile, readFile, unlink } from 'fs/promises';
import { join } from 'path';
import { randomBytes } from 'crypto';

const ROOT = join(process.cwd(), 'data');
const BACKUP_INTERVAL_MS = 6 * 60 * 60 * 1000; // 6 horas
const MIN_KEEP = 10;
const MAX_AGE_DAYS = 30;

let started = false;
let lastBackupAt = 0;

async function listStoreDirs(): Promise<string[]> {
  try {
    const entries = await readdir(ROOT, { withFileTypes: true });
    return entries.filter(e => e.isDirectory() && !e.name.startsWith('.')).map(e => e.name);
  } catch { return []; }
}

async function snapshotStore(storeId: string) {
  const files = [
    'tables.json', 'history.json', 'movements.json', 'arqueos.json',
    'inventory_products.json', 'inventory_movements.json',
    'recipes.json', 'availability.json', 'activity.json',
    'clientes.json', 'mesas_config.json',
  ];
  const out: Record<string, any> = { _meta: { storeId, createdAt: Date.now(), version: 1, auto: true } };
  for (const f of files) {
    try {
      const c = await readFile(join(ROOT, storeId, f), 'utf-8');
      out[f] = JSON.parse(c);
    } catch { out[f] = null; }
  }
  return out;
}

async function cleanOldBackups(dir: string) {
  try {
    const files = await readdir(dir);
    const items = await Promise.all(
      files.filter(f => f.endsWith('.json')).map(async f => ({
        name: f, mtime: (await stat(join(dir, f))).mtimeMs,
      }))
    );
    // Ordenar más recientes primero
    items.sort((a, b) => b.mtime - a.mtime);
    const now = Date.now();
    const maxAge = MAX_AGE_DAYS * 24 * 60 * 60 * 1000;
    for (let i = MIN_KEEP; i < items.length; i++) {
      if (now - items[i].mtime > maxAge) {
        await unlink(join(dir, items[i].name)).catch(() => {});
      }
    }
  } catch { /**/ }
}

async function runBackup() {
  const stores = await listStoreDirs();
  for (const storeId of stores) {
    const dir = join(ROOT, storeId, 'backups');
    try { await mkdir(dir, { recursive: true }); } catch { /**/ }
    const snap = await snapshotStore(storeId);
    const d = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const stamp = `${d.getFullYear()}${pad(d.getMonth()+1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`;
    const name = `auto-${stamp}-${randomBytes(2).toString('hex')}.json`;
    await writeFile(join(dir, name), JSON.stringify(snap, null, 2), 'utf-8');
    await cleanOldBackups(dir);
  }
  lastBackupAt = Date.now();
}

export function ensureAutoBackup() {
  if (started) return;
  started = true;
  // Primer backup a los 30s tras boot (no bloquear arranque)
  setTimeout(() => { runBackup().catch(() => {}); }, 30_000);
  // Luego cada 6 horas
  setInterval(() => { runBackup().catch(() => {}); }, BACKUP_INTERVAL_MS);
}

export function lastBackupTimestamp() { return lastBackupAt; }

// Para uso manual desde la UI / cron externo
export { runBackup };
