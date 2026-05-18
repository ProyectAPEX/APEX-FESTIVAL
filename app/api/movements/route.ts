import { readJSON, writeJSON } from '@/lib/db';

const FILE = 'movements.json';

export async function GET() {
  const data = await readJSON(FILE, []);
  return Response.json(data);
}

export async function POST(req: Request) {
  const movement = await req.json();
  const list = await readJSON<any[]>(FILE, []);
  list.push({ ...movement, id: Date.now() });
  await writeJSON(FILE, list);
  return Response.json({ ok: true });
}
