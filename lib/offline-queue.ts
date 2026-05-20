"use client";
// Cola offline para escrituras POST/PATCH/PUT a /api/*.
// Si el fetch falla (offline o 5xx), se encola en IndexedDB y se reintenta
// cuando vuelve la conexión. Soporta toda la app de forma transparente.

const DB_NAME = 'apex-offline';
const STORE   = 'queue';
const VERSION = 1;

interface QueuedRequest {
  id?: number;
  url: string;
  method: string;
  headers: Record<string, string>;
  body: string;
  ts: number;
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open(DB_NAME, VERSION);
    r.onupgradeneeded = () => {
      const db = r.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true });
      }
    };
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDB();
  return new Promise<T>((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const req = fn(t.objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function enqueue(req: Omit<QueuedRequest, 'id' | 'ts'>) {
  return tx('readwrite', s => s.add({ ...req, ts: Date.now() } as any));
}

export async function dequeue(id: number) {
  return tx('readwrite', s => s.delete(id));
}

export async function getAll(): Promise<QueuedRequest[]> {
  return tx<QueuedRequest[]>('readonly', s => s.getAll() as IDBRequest<QueuedRequest[]>);
}

export async function pendingCount(): Promise<number> {
  return tx<number>('readonly', s => s.count() as IDBRequest<number>);
}

// Dispara la sincronización: intenta enviar todo lo pendiente
let _syncing = false;
export async function syncQueue(onChange?: (n: number) => void): Promise<{ ok: number; failed: number }> {
  if (_syncing) return { ok: 0, failed: 0 };
  _syncing = true;
  let ok = 0, failed = 0;
  try {
    const all = await getAll();
    for (const item of all) {
      try {
        const res = await fetch(item.url, {
          method: item.method,
          headers: item.headers,
          body: item.body,
        });
        if (res.ok) {
          if (item.id !== undefined) await dequeue(item.id);
          ok++;
        } else {
          failed++;
        }
      } catch {
        failed++;
      }
    }
  } finally {
    _syncing = false;
    if (onChange) {
      const n = await pendingCount();
      onChange(n);
    }
  }
  return { ok, failed };
}

// Hook reactivo: instala interceptor + cuenta pendientes + sync on online
export function installOfflineQueue(onChange?: (n: number) => void) {
  if (typeof window === 'undefined') return;
  const w = window as any;
  if (w.__apexQueuePatched) return;
  w.__apexQueuePatched = true;

  const orig = window.fetch.bind(window);
  window.fetch = async (input: any, init: any = {}) => {
    const url = typeof input === 'string' ? input : (input?.url || '');
    const method = (init?.method || (typeof input !== 'string' ? input?.method : 'GET') || 'GET').toUpperCase();
    const isMutation = method === 'POST' || method === 'PATCH' || method === 'PUT' || method === 'DELETE';
    const isApi = url.includes('/api/');
    // Si no es API o no es mutación: pasar directo
    if (!isApi || !isMutation) return orig(input, init);

    try {
      const res = await orig(input, init);
      // Si hubo 5xx, encolar como si fuera offline
      if (!res.ok && res.status >= 500) throw new Error('5xx');
      return res;
    } catch (e) {
      // Encolar
      try {
        const headers: Record<string, string> = {};
        const h = new Headers(init?.headers || {});
        h.forEach((v, k) => { headers[k] = v; });
        const bodyStr = typeof init?.body === 'string' ? init.body : '';
        await enqueue({ url, method, headers, body: bodyStr });
        if (onChange) {
          const n = await pendingCount();
          onChange(n);
        }
        // Devolvemos respuesta fake exitosa para no romper UI
        return new Response(JSON.stringify({ ok: true, queued: true }), {
          status: 202, headers: { 'Content-Type': 'application/json' },
        });
      } catch {
        throw e;
      }
    }
  };

  const trySync = async () => {
    if (navigator.onLine) {
      await syncQueue(onChange);
    }
  };
  window.addEventListener('online', trySync);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) trySync();
  });
  // Sync inicial + cada 15s
  trySync();
  setInterval(trySync, 15000);
}
