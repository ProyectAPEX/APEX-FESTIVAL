// Configuración del plano de mesas: número, zona, nombre, capacidad.
// Si el archivo no existe → se genera default 18 mesas en "Salón".

import { readJSON, writeJSON, storeIdFrom, userFrom, appendActivity } from '@/lib/db';

const FILE = 'mesas_config.json';

interface MesaCfg { id: string; label: string; zona: string; pax: number; orden: number }

function defaultMesas(): MesaCfg[] {
  return Array.from({ length: 18 }, (_, i) => ({
    id: String(i + 1),
    label: String(i + 1),
    zona: 'Salón',
    pax: 4,
    orden: i,
  }));
}

export async function GET(req: Request) {
  const store = storeIdFrom(req);
  const data = await readJSON<MesaCfg[]>(FILE, [], store);
  if (data.length === 0) {
    const def = defaultMesas();
    await writeJSON(FILE, def, store);
    return Response.json(def);
  }
  return Response.json(data);
}

// Reemplaza la configuración completa (con validación)
export async function PUT(req: Request) {
  const store = storeIdFrom(req);
  const { user, role } = userFrom(req);
  if (role !== 'admin') return Response.json({ ok: false }, { status: 403 });
  const body = await req.json() as MesaCfg[];
  if (!Array.isArray(body) || body.length === 0) return Response.json({ ok: false, error: 'Plano vacío' }, { status: 400 });
  // Dedup ids + saneamiento
  const seen = new Set();
  const clean = body
    .filter(m => m.id && !seen.has(m.id) && seen.add(m.id))
    .map((m, i) => ({
      id: String(m.id),
      label: String(m.label || m.id),
      zona: String(m.zona || 'Salón'),
      pax: Math.max(1, parseInt(String(m.pax)) || 4),
      orden: m.orden ?? i,
    }));
  await writeJSON(FILE, clean, store);
  await appendActivity(store, { user: user ? decodeURIComponent(user) : undefined, role, action: 'mesas_update', detail: `${clean.length} mesas configuradas` });
  return Response.json({ ok: true, mesas: clean });
}
