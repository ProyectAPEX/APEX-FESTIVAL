import { readJSON, writeJSON } from '@/lib/db';

const FILE = 'inventory_products.json';

export async function GET() {
  const data = await readJSON(FILE, []);
  return Response.json(data);
}

export async function POST(req: Request) {
  const product = await req.json();
  const list = await readJSON<any[]>(FILE, []);
  const existing = list.findIndex(p => p.id === product.id);
  if (existing >= 0) {
    list[existing] = { ...list[existing], ...product, updatedAt: Date.now() };
  } else {
    list.push({ ...product, id: product.id || Date.now().toString(), updatedAt: Date.now() });
  }
  await writeJSON(FILE, list);
  return Response.json({ ok: true });
}

export async function PATCH(req: Request) {
  const { id, stockDelta, stockActual } = await req.json();
  const list = await readJSON<any[]>(FILE, []);
  const idx = list.findIndex(p => p.id === id);
  if (idx < 0) return Response.json({ ok: false });
  if (stockDelta !== undefined) list[idx].stockActual = (list[idx].stockActual || 0) + stockDelta;
  if (stockActual !== undefined) list[idx].stockActual = stockActual;
  list[idx].updatedAt = Date.now();
  await writeJSON(FILE, list);
  return Response.json({ ok: true });
}

export async function DELETE(req: Request) {
  const { id } = await req.json();
  const list = await readJSON<any[]>(FILE, []);
  await writeJSON(FILE, list.filter(p => p.id !== id));
  return Response.json({ ok: true });
}
