import { readJSON, writeJSON, storeIdFrom } from '@/lib/db';

const FILE = 'tables.json';

let writeChain: Promise<unknown> = Promise.resolve();
function withLock<T>(fn: () => Promise<T>): Promise<T> {
  const next = writeChain.then(fn, fn);
  writeChain = next.catch(() => {});
  return next;
}

export async function GET(req: Request) {
  const store = storeIdFrom(req);
  const data = await readJSON(FILE, {}, store);
  return Response.json(data);
}

export async function POST(req: Request) {
  const store = storeIdFrom(req);
  const body = await req.json();
  return withLock(async () => {
    if (body && body.__merge && body.tables) {
      const current = await readJSON<Record<string, any>>(FILE, {}, store);
      const merged = { ...current, ...body.tables };
      Object.keys(merged).forEach(k => { if (merged[k] == null) delete merged[k]; });
      await writeJSON(FILE, merged, store);
      return Response.json({ ok: true, tables: merged });
    }
    await writeJSON(FILE, body, store);
    return Response.json({ ok: true });
  });
}

export async function PATCH(req: Request) {
  const store = storeIdFrom(req);
  const { orderId, status } = await req.json();
  return withLock(async () => {
    const tables = await readJSON<Record<string, any>>(FILE, {}, store);
    let found = false;
    Object.keys(tables).forEach(k => {
      if (tables[k]?.orderId === orderId) {
        tables[k].status = status;
        if (status === 'listo') tables[k].readyAt = Date.now();
        if (status === 'entregado') tables[k].deliveredAt = Date.now();
        found = true;
      }
    });
    if (found) await writeJSON(FILE, tables, store);
    return Response.json({ ok: found });
  });
}
