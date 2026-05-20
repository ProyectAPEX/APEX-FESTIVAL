import { randomBytes } from 'crypto';
import { readJSON, writeJSON, storeIdFrom } from '@/lib/db';

const FILE = 'arqueos.json';

let chain: Promise<unknown> = Promise.resolve();
function withLock<T>(fn: () => Promise<T>): Promise<T> {
  const next = chain.then(fn, fn);
  chain = next.catch(() => {});
  return next;
}

export async function GET(req: Request) {
  const data = await readJSON(FILE, [], storeIdFrom(req));
  return Response.json(data);
}

export async function POST(req: Request) {
  const store = storeIdFrom(req);
  const a = await req.json();
  return withLock(async () => {
    const list = await readJSON<any[]>(FILE, [], store);
    list.push({ ...a, id: randomBytes(8).toString('hex') });
    await writeJSON(FILE, list, store);
    return Response.json({ ok: true });
  });
}
