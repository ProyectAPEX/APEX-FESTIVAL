import { readJSON, writeJSON } from '@/lib/db';

const FILE = 'inventory_movements.json';

export async function GET() {
  const data = await readJSON(FILE, []);
  return Response.json(data);
}

export async function POST(req: Request) {
  const movement = await req.json();
  const list = await readJSON<any[]>(FILE, []);
  list.push({
    ...movement,
    id: Date.now(),
    fecha: new Date().toLocaleDateString('es-CL'),
    hora: new Date().toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' }),
  });
  await writeJSON(FILE, list);
  return Response.json({ ok: true });
}
