import { randomBytes } from 'crypto';
import { readJSON, writeJSON, storeIdFrom } from '@/lib/db';

const FILE = 'history.json';
const DEFAULT_LIMIT = 500;

let chain: Promise<unknown> = Promise.resolve();
function withLock<T>(fn: () => Promise<T>): Promise<T> {
  const next = chain.then(fn, fn);
  chain = next.catch(() => {});
  return next;
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const limitParam = url.searchParams.get('limit');
  const all = url.searchParams.get('all') === '1';
  const data = await readJSON<any[]>(FILE, [], storeIdFrom(req));
  const sorted = data.slice().reverse(); // más recientes primero
  if (all) return Response.json(sorted);
  const limit = Math.max(1, Math.min(2000, parseInt(limitParam || '') || DEFAULT_LIMIT));
  return Response.json(sorted.slice(0, limit));
}

export async function POST(req: Request) {
  const store = storeIdFrom(req);
  const entry = await req.json();
  return withLock(async () => {
    const list = await readJSON<any[]>(FILE, [], store);
    list.push({
      ...entry,
      id: randomBytes(8).toString('hex'),
      fecha: entry.fecha || new Date().toLocaleDateString('es-CL'),
      storeId: store,
    });
    await writeJSON(FILE, list, store);
    return Response.json({ ok: true });
  });
}
