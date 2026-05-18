import { readJSON, writeJSON } from '@/lib/db';

const FILE = 'arqueos.json';

export async function GET() {
  const data = await readJSON(FILE, []);
  return Response.json(data);
}

export async function POST(req: Request) {
  const arqueo = await req.json();
  const list = await readJSON<any[]>(FILE, []);
  list.push({ ...arqueo, id: Date.now() });
  await writeJSON(FILE, list);
  return Response.json({ ok: true });
}
