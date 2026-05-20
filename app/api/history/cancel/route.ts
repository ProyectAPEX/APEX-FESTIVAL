// Anular una venta cobrada:
//   1. Marca el ticket como cancelado (no se borra — auditable)
//   2. Devuelve los ingredientes al inventario (revierte consumos)
//   3. Genera movimiento "ajuste" + log de actividad
//
// Solo admin (validamos por header x-role).

import { readJSON, writeJSON, storeIdFrom, userFrom, appendActivity } from '@/lib/db';
import { randomBytes } from 'crypto';

const HIST = 'history.json';
const PRODS = 'inventory_products.json';
const MOVS = 'inventory_movements.json';
const round3 = (n: number) => Math.round(n * 1000) / 1000;

export async function POST(req: Request) {
  const store = storeIdFrom(req);
  const { user, role } = userFrom(req);
  if (role !== 'admin') {
    return Response.json({ ok: false, error: 'Solo admin puede anular ventas' }, { status: 403 });
  }
  const { ticketId, motivo } = await req.json();
  if (!ticketId || !motivo) return Response.json({ ok: false, error: 'Falta ticketId o motivo' }, { status: 400 });

  // 1) Buscar y marcar como anulado
  const hist = await readJSON<any[]>(HIST, [], store);
  const idx = hist.findIndex(h => h.id === ticketId);
  if (idx < 0) return Response.json({ ok: false, error: 'Ticket no encontrado' }, { status: 404 });
  if (hist[idx].anulado) return Response.json({ ok: false, error: 'Ya estaba anulado' }, { status: 400 });

  const ticket = hist[idx];
  hist[idx] = {
    ...ticket,
    anulado: true,
    anuladoAt: Date.now(),
    anuladoPor: user ? decodeURIComponent(user) : 'admin',
    anuladoMotivo: motivo,
  };
  await writeJSON(HIST, hist, store);

  // 2) Revertir inventario — devolver ingredientes (si tenía recetas)
  const recipes = await readJSON<Record<string, any>>('recipes.json', {}, store);
  const productos = await readJSON<any[]>(PRODS, [], store);
  const movs = await readJSON<any[]>(MOVS, [], store);
  let reverted = 0;
  for (const sold of (ticket.items || [])) {
    const r = recipes[String(sold.id)];
    if (!r) continue;
    for (const ing of r) {
      const p = productos.find(pp => pp.id === ing.productId);
      if (!p) continue;
      p.stockActual = round3((p.stockActual || 0) + ing.cantidad);
      p.updatedAt = Date.now();
      movs.push({
        id: randomBytes(8).toString('hex'),
        tipo: 'ajuste',
        productoId: p.id, productoNombre: p.nombre,
        cantidad: ing.cantidad,
        costoTotal: p.costo * ing.cantidad,
        motivo: `Anulación ticket ${ticket.orderId || ticketId} — ${motivo}`,
        fecha: new Date().toLocaleDateString('es-CL'),
        hora: new Date().toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' }),
      });
      reverted++;
    }
  }
  await writeJSON(PRODS, productos, store);
  await writeJSON(MOVS, movs, store);

  // 3) Audit log
  await appendActivity(store, {
    user: user ? decodeURIComponent(user) : 'admin', role,
    action: 'void_ticket',
    detail: `${ticket.orderId || ticketId} · $${(ticket.total || 0).toLocaleString('es-CL')} · ${motivo} · ${reverted} ingredientes devueltos`,
  });

  return Response.json({ ok: true, reverted });
}
