import { readJSON, writeJSON } from '@/lib/db';

const FILE = 'tables.json';

export async function GET() {
  const data = await readJSON(FILE, {});
  return Response.json(data);
}

export async function POST(req: Request) {
  const body = await req.json();
  await writeJSON(FILE, body);
  return Response.json({ ok: true });
}

// PATCH: actualiza solo el status de una mesa por orderId (scanner QR)
export async function PATCH(req: Request) {
  const { orderId, status } = await req.json();
  const tables = await readJSON<Record<string, any>>(FILE, {});
  let found = false;
  Object.keys(tables).forEach(k => {
    if (tables[k].orderId === orderId) {
      tables[k].status = status;
      found = true;
    }
  });
  if (found) await writeJSON(FILE, tables);
  return Response.json({ ok: found });
}
