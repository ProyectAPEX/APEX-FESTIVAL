import { storeIdFrom, userFrom, readActivity, appendActivity } from '@/lib/db';

export async function GET(req: Request) {
  const store = storeIdFrom(req);
  const list = await readActivity(store);
  return Response.json(list);
}

export async function POST(req: Request) {
  const store = storeIdFrom(req);
  const { user: hUser, role: hRole } = userFrom(req);
  const { action, detail, user, role } = await req.json();
  if (!action) return Response.json({ ok: false }, { status: 400 });
  await appendActivity(store, {
    action: String(action),
    detail: detail ? String(detail) : undefined,
    user: hUser || user,
    role: hRole || role,
  });
  return Response.json({ ok: true });
}
