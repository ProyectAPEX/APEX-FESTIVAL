// Cierre de caja Z — compara arqueo ciego vs lo esperado del turno.
// GET: devuelve los totales esperados del turno actual (desde inicio del día o del último cierre).
// POST: guarda el cierre con el arqueo, calcula diferencias y genera reporte Z.

import { readJSON, writeJSON, storeIdFrom, userFrom, appendActivity } from '@/lib/db';
import { randomBytes } from 'crypto';

const HIST = 'history.json';
const CIERRES = 'cierres.json';
const MOVS = 'movements.json';

// Calcula totales esperados desde el último cierre (o desde hoy si no hay)
async function computeExpected(storeId: string) {
  const cierres = await readJSON<any[]>(CIERRES, [], storeId);
  const ultimo = cierres.length > 0 ? cierres[cierres.length - 1].cerradoAt : 0;
  const desde = ultimo || new Date().setHours(0, 0, 0, 0);

  const hist = await readJSON<any[]>(HIST, [], storeId);
  const ventasTurno = hist.filter(h => !h.anulado && new Date(h.id ? Number(parseInt(h.id, 16) % 1e13) : 0).getTime() >= desde || (h._ts && h._ts >= desde));

  // Mejor filtrar por timestamp si está. Como _ts no se está guardando, usamos parsing simple por fecha del día
  // Tomamos el día completo de hoy hasta ahora
  const hoy = new Date().toLocaleDateString('es-CL');
  const tickets = hist.filter(h => !h.anulado && h.fecha === hoy);

  const totales = { efectivo: 0, tarjeta: 0, transferencia: 0, otro: 0, propinas: 0, total: 0 };
  for (const t of tickets) {
    if (t.metodoPago === 'dividido' && Array.isArray(t.split)) {
      for (const p of t.split) {
        const k = (p.metodo || 'otro') as keyof typeof totales;
        const v = parseInt(p.monto) || 0;
        if (k === 'efectivo' || k === 'tarjeta' || k === 'transferencia') totales[k] += v;
        else totales.otro += v;
      }
    } else {
      const k = (t.metodoPago || 'otro') as keyof typeof totales;
      if (k === 'efectivo' || k === 'tarjeta' || k === 'transferencia') totales[k] += t.total || 0;
      else totales.otro += t.total || 0;
    }
    totales.propinas += t.tip || 0;
    totales.total += t.total || 0;
  }

  // Movimientos manuales (ingresos/egresos efectivo)
  const movs = await readJSON<any[]>(MOVS, [], storeId);
  const movsHoy = movs.filter(m => !m.fecha || m.fecha === hoy);
  const ingresos = movsHoy.filter(m => m.tipo === 'ingreso').reduce((s, m) => s + (m.monto || 0), 0);
  const egresos = movsHoy.filter(m => m.tipo === 'egreso').reduce((s, m) => s + (m.monto || 0), 0);
  const efectivoEsperado = totales.efectivo + ingresos - egresos;

  return {
    desde,
    hasta: Date.now(),
    tickets: tickets.length,
    ventas: totales,
    movimientos: { ingresos, egresos },
    efectivoEsperado,
  };
}

export async function GET(req: Request) {
  const store = storeIdFrom(req);
  const expected = await computeExpected(store);
  return Response.json(expected);
}

export async function POST(req: Request) {
  const store = storeIdFrom(req);
  const { user, role } = userFrom(req);
  if (role !== 'admin' && role !== 'cajero') {
    return Response.json({ ok: false, error: 'Solo admin/cajero puede cerrar caja' }, { status: 403 });
  }
  const body = await req.json();
  const { arqueo, observaciones } = body;
  const expected = await computeExpected(store);
  const efectivoContado = Object.entries(arqueo || {}).reduce((s, [k, v]) => {
    const cantidad = parseInt(String(v)) || 0;
    const valor = parseInt(k.replace(/\D/g, '')) || 0;
    return s + cantidad * valor;
  }, 0);
  const diferencia = efectivoContado - expected.efectivoEsperado;
  const status = Math.abs(diferencia) < 100 ? 'cuadrado' : diferencia > 0 ? 'sobrante' : 'faltante';

  const cierre = {
    id: randomBytes(8).toString('hex'),
    cerradoAt: Date.now(),
    cerradoPor: user ? decodeURIComponent(user) : 'cajero',
    role,
    desde: expected.desde,
    hasta: expected.hasta,
    tickets: expected.tickets,
    ventas: expected.ventas,
    movimientos: expected.movimientos,
    efectivoEsperado: expected.efectivoEsperado,
    efectivoContado,
    diferencia,
    status,
    arqueo,
    observaciones: observaciones || '',
  };

  const cierres = await readJSON<any[]>(CIERRES, [], store);
  cierres.push(cierre);
  await writeJSON(CIERRES, cierres, store);

  await appendActivity(store, {
    user: cierre.cerradoPor, role,
    action: 'close_register',
    detail: `Cierre Z · ${expected.tickets} tickets · esperado $${expected.efectivoEsperado.toLocaleString('es-CL')} · contado $${efectivoContado.toLocaleString('es-CL')} · ${status} ${diferencia >= 0 ? '+' : ''}$${diferencia.toLocaleString('es-CL')}`,
  });

  return Response.json({ ok: true, cierre });
}
