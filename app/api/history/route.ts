import { readJSON, writeJSON } from '@/lib/db';

const FILE = 'history.json';

export async function GET() {
  const data = await readJSON(FILE, []);
  return Response.json(data);
}

export async function POST(req: Request) {
  const entry = await req.json();
  const list = await readJSON<any[]>(FILE, []);
  list.push({ ...entry, id: Date.now(), fecha: new Date().toLocaleDateString('es-CL') });
  await writeJSON(FILE, list);
  return Response.json({ ok: true });
}
