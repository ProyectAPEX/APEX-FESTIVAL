import { readJSON, writeJSON, storeIdFrom } from '@/lib/db';

const FILE = 'recipes.json';

let chain: Promise<unknown> = Promise.resolve();
function withLock<T>(fn: () => Promise<T>): Promise<T> {
  const next = chain.then(fn, fn);
  chain = next.catch(() => {});
  return next;
}

export async function GET(req: Request) {
  const data = await readJSON<Record<string, any>>(FILE, {}, storeIdFrom(req));
  return Response.json(data);
}

export async function PUT(req: Request) {
  const store = storeIdFrom(req);
  const { menuItemId, recipe } = await req.json();
  return withLock(async () => {
    const all = await readJSON<Record<string, any>>(FILE, {}, store);
    if (!recipe || recipe.length === 0) {
      delete all[String(menuItemId)];
    } else {
      all[String(menuItemId)] = recipe;
    }
    await writeJSON(FILE, all, store);
    return Response.json({ ok: true });
  });
}

export async function DELETE(req: Request) {
  const store = storeIdFrom(req);
  const { menuItemId } = await req.json();
  return withLock(async () => {
    const all = await readJSON<Record<string, any>>(FILE, {}, store);
    delete all[String(menuItemId)];
    await writeJSON(FILE, all, store);
    return Response.json({ ok: true });
  });
}
