import { readJSON, writeJSON, storeIdFrom } from '@/lib/db';

const FILE = 'inventory_products.json';

let chain: Promise<unknown> = Promise.resolve();
function withLock<T>(fn: () => Promise<T>): Promise<T> {
  const next = chain.then(fn, fn);
  chain = next.catch(() => {});
  return next;
}

export async function GET(req: Request) {
  const data = await readJSON(FILE, [], storeIdFrom(req));
  return Response.json(data);
}

export async function POST(req: Request) {
  const store = storeIdFrom(req);
  const product = await req.json();
  return withLock(async () => {
    const list = await readJSON<any[]>(FILE, [], store);
    let idx = list.findIndex(p => p.id === product.id);
    if (idx < 0 && product.barcode) {
      idx = list.findIndex(p => p.barcode && p.barcode === product.barcode);
    }
    if (idx >= 0) {
      list[idx] = { ...list[idx], ...product, id: list[idx].id, updatedAt: Date.now() };
    } else {
      list.push({ ...product, id: product.id || Date.now().toString(), updatedAt: Date.now() });
    }
    await writeJSON(FILE, list, store);
    return Response.json({ ok: true });
  });
}

// Redondeo a 3 decimales para evitar 5.800000000000001
const round3 = (n: number) => Math.round(n * 1000) / 1000;

export async function PATCH(req: Request) {
  const store = storeIdFrom(req);
  const { id, stockDelta, stockActual } = await req.json();
  return withLock(async () => {
    const list = await readJSON<any[]>(FILE, [], store);
    const idx = list.findIndex(p => p.id === id);
    if (idx < 0) return Response.json({ ok: false });
    if (stockDelta !== undefined) list[idx].stockActual = round3(Math.max(0, (list[idx].stockActual || 0) + stockDelta));
    if (stockActual !== undefined) list[idx].stockActual = round3(Math.max(0, stockActual));
    list[idx].updatedAt = Date.now();
    await writeJSON(FILE, list, store);
    return Response.json({ ok: true });
  });
}

export async function DELETE(req: Request) {
  const store = storeIdFrom(req);
  const { id } = await req.json();
  return withLock(async () => {
    const list = await readJSON<any[]>(FILE, [], store);
    await writeJSON(FILE, list.filter(p => p.id !== id), store);
    return Response.json({ ok: true });
  });
}
