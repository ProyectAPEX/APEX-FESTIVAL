// Base de datos persistente — escrituras ATÓMICAS y por sucursal.
//
// Para garantizar que no haya corrupción ante crash o concurrencia:
//   1. writeJSON escribe a un archivo temporal y hace rename (POSIX atomic)
//   2. Mutex por archivo en proceso evita pisadas concurrentes
//   3. Cada sucursal vive aislada en data/{storeId}/...

import { readFile, writeFile, mkdir, rename } from 'fs/promises';
import { join } from 'path';
import { randomBytes } from 'crypto';

const DATA_ROOT = join(process.cwd(), 'data');

function safeStore(storeId: string | null | undefined): string {
  const s = (storeId || 'default').toLowerCase().replace(/[^a-z0-9_-]/g, '');
  return s || 'default';
}

export function storeIdFrom(req: Request): string {
  const h = req.headers.get('x-store');
  return safeStore(h);
}

export function userFrom(req: Request): { user?: string; role?: string } {
  const u = req.headers.get('x-user') || undefined;
  const r = req.headers.get('x-role') || undefined;
  return { user: u, role: r };
}

async function ensureDir(storeId: string) {
  const dir = join(DATA_ROOT, storeId);
  try { await mkdir(dir, { recursive: true }); } catch { /**/ }
  return dir;
}

// ─── MUTEX POR ARCHIVO ────────────────────────────────────────────────────────
const locks = new Map<string, Promise<unknown>>();
function withFileLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const prev = locks.get(key) || Promise.resolve();
  const next = prev.then(fn, fn);
  locks.set(key, next.catch(() => {}));
  return next;
}

export async function readJSON<T>(file: string, defaultVal: T, storeId: string = 'default'): Promise<T> {
  const dir = await ensureDir(safeStore(storeId));
  const path = join(dir, file);
  try {
    const content = await readFile(path, 'utf-8');
    return JSON.parse(content) as T;
  } catch {
    return defaultVal;
  }
}

// Escritura ATÓMICA: write tmp + rename (POSIX)
export async function writeJSON(file: string, data: unknown, storeId: string = 'default'): Promise<void> {
  const dir = await ensureDir(safeStore(storeId));
  const finalPath = join(dir, file);
  await withFileLock(finalPath, async () => {
    const tmp = join(dir, `.${file}.${randomBytes(4).toString('hex')}.tmp`);
    const content = JSON.stringify(data, null, 2);
    await writeFile(tmp, content, 'utf-8');
    await rename(tmp, finalPath); // o existe el viejo o el nuevo
  });
}

// ─── STORES ───────────────────────────────────────────────────────────────────
export interface Store { id: string; name: string; address?: string; createdAt: number }

export async function readStores(): Promise<Store[]> {
  try {
    const c = await readFile(join(DATA_ROOT, 'stores.json'), 'utf-8');
    return JSON.parse(c);
  } catch {
    const fallback: Store[] = [{ id: 'default', name: 'Festival — Casa Central', createdAt: Date.now() }];
    try {
      await mkdir(DATA_ROOT, { recursive: true });
      await writeFile(join(DATA_ROOT, 'stores.json'), JSON.stringify(fallback, null, 2), 'utf-8');
    } catch { /**/ }
    return fallback;
  }
}

export async function writeStores(stores: Store[]): Promise<void> {
  await mkdir(DATA_ROOT, { recursive: true });
  const tmp = join(DATA_ROOT, `.stores.${randomBytes(4).toString('hex')}.tmp`);
  await writeFile(tmp, JSON.stringify(stores, null, 2), 'utf-8');
  await rename(tmp, join(DATA_ROOT, 'stores.json'));
}

// ─── ACTIVITY LOG ─────────────────────────────────────────────────────────────
export interface ActivityEntry {
  id: string;   // UUID — único garantizado
  ts: number;
  storeId: string;
  user?: string;
  role?: string;
  action: string;
  detail?: string;
}

const LOG_FILE = 'activity.json';
const MAX_LOG_ENTRIES = 2000;

// Mutex de activity log
let activityChain: Promise<unknown> = Promise.resolve();
export async function appendActivity(storeId: string, entry: Omit<ActivityEntry, 'id' | 'ts' | 'storeId'>): Promise<void> {
  const next = activityChain.then(async () => {
    const list = await readJSON<ActivityEntry[]>(LOG_FILE, [], storeId);
    list.push({ id: randomBytes(8).toString('hex'), ts: Date.now(), storeId, ...entry });
    if (list.length > MAX_LOG_ENTRIES) list.splice(0, list.length - MAX_LOG_ENTRIES);
    await writeJSON(LOG_FILE, list, storeId);
  });
  activityChain = next.catch(() => {});
  return next;
}

export async function readActivity(storeId: string, limit = 300): Promise<ActivityEntry[]> {
  const list = await readJSON<ActivityEntry[]>(LOG_FILE, [], storeId);
  return list.slice(-limit).reverse();
}
