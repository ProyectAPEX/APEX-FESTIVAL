// Clientes regulares + cuenta corriente (fiado).
// Estructura: { id, nombre, telefono?, deuda, pagosTotales, comprasTotales, createdAt, ultimoMovimiento? }

import { readJSON, writeJSON, storeIdFrom, userFrom, appendActivity } from '@/lib/db';
import { randomBytes } from 'crypto';

const FILE = 'clientes.json';

let chain: Promise<unknown> = Promise.resolve();
function withLock<T>(fn: () => Promise<T>): Promise<T> {
  const next = chain.then(fn, fn);
  chain = next.catch(() => {});
  return next;
}

export async function GET(req: Request) {
  const data = await readJSON<any[]>(FILE, [], storeIdFrom(req));
  return Response.json(data);
}

export async function POST(req: Request) {
  const store = storeIdFrom(req);
  const { user, role } = userFrom(req);
  const b = await req.json();
  return withLock(async () => {
    const list = await readJSON<any[]>(FILE, [], store);
    const nombre = String(b.nombre || '').trim();
    if (!nombre) return Response.json({ ok: false, error: 'Nombre requerido' }, { status: 400 });

    // ¿Existe ya por nombre?
    const existing = list.find(c => c.nombre.toLowerCase() === nombre.toLowerCase());
    if (existing) return Response.json({ ok: true, cliente: existing, existed: true });

    const cliente = {
      id: randomBytes(8).toString('hex'),
      nombre,
      telefono: b.telefono || '',
      deuda: 0,
      pagosTotales: 0,
      comprasTotales: 0,
      createdAt: Date.now(),
    };
    list.push(cliente);
    await writeJSON(FILE, list, store);
    await appendActivity(store, { user: user ? decodeURIComponent(user) : undefined, role, action: 'cliente_create', detail: nombre });
    return Response.json({ ok: true, cliente });
  });
}

// PATCH: actualizar deuda (cargo o pago) o datos
export async function PATCH(req: Request) {
  const store = storeIdFrom(req);
  const { user, role } = userFrom(req);
  const b = await req.json();
  return withLock(async () => {
    const list = await readJSON<any[]>(FILE, [], store);
    const idx = list.findIndex(c => c.id === b.id);
    if (idx < 0) return Response.json({ ok: false, error: 'Cliente no encontrado' }, { status: 404 });
    const c = list[idx];
    if (b.cargo !== undefined) {       // fiado +
      c.deuda += b.cargo;
      c.comprasTotales += b.cargo;
      c.ultimoMovimiento = Date.now();
      await appendActivity(store, { user: user ? decodeURIComponent(user) : undefined, role, action: 'cliente_charge', detail: `${c.nombre} +$${b.cargo.toLocaleString('es-CL')} (${b.detalle || ''})` });
    }
    if (b.pago !== undefined) {        // pago a cuenta
      c.deuda = Math.max(0, c.deuda - b.pago);
      c.pagosTotales += b.pago;
      c.ultimoMovimiento = Date.now();
      await appendActivity(store, { user: user ? decodeURIComponent(user) : undefined, role, action: 'cliente_payment', detail: `${c.nombre} -$${b.pago.toLocaleString('es-CL')}` });
    }
    if (b.nombre !== undefined)   c.nombre = String(b.nombre).trim();
    if (b.telefono !== undefined) c.telefono = String(b.telefono).trim();
    await writeJSON(FILE, list, store);
    return Response.json({ ok: true, cliente: c });
  });
}

export async function DELETE(req: Request) {
  const store = storeIdFrom(req);
  const { user, role } = userFrom(req);
  if (role !== 'admin') return Response.json({ ok: false }, { status: 403 });
  const { id } = await req.json();
  return withLock(async () => {
    const list = await readJSON<any[]>(FILE, [], store);
    const c = list.find(x => x.id === id);
    if (!c) return Response.json({ ok: false }, { status: 404 });
    if (c.deuda > 0) return Response.json({ ok: false, error: 'Cliente con deuda — no se puede eliminar' }, { status: 400 });
    await writeJSON(FILE, list.filter(x => x.id !== id), store);
    await appendActivity(store, { user: user ? decodeURIComponent(user) : undefined, role, action: 'cliente_delete', detail: c.nombre });
    return Response.json({ ok: true });
  });
}
