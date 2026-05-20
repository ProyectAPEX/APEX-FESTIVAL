// Disponibilidad por item del menú: { [menuItemId]: false }  → no disponible
// Por defecto todo está disponible.

import { readJSON, writeJSON, storeIdFrom, appendActivity, userFrom } from '@/lib/db';

const FILE = 'availability.json';

export async function GET(req: Request) {
  const data = await readJSON<Record<string, boolean>>(FILE, {}, storeIdFrom(req));
  return Response.json(data);
}

export async function PUT(req: Request) {
  const store = storeIdFrom(req);
  const { user, role } = userFrom(req);
  const { menuItemId, available, name } = await req.json();
  const data = await readJSON<Record<string, boolean>>(FILE, {}, store);
  if (available) delete data[String(menuItemId)];
  else data[String(menuItemId)] = false;
  await writeJSON(FILE, data, store);
  await appendActivity(store, {
    user: user ? decodeURIComponent(user) : undefined, role,
    action: available ? 'item_available' : 'item_unavailable',
    detail: name || String(menuItemId),
  });
  return Response.json({ ok: true });
}
