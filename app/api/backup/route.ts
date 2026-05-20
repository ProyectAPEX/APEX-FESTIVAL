// API de backup: lista, crea y descarga snapshots de data/{storeId}/.
// Cada backup es un JSON consolidado con todos los archivos de la sucursal.
// GET             → lista de backups disponibles
// POST            → crear nuevo backup
// GET ?download=N → descargar el backup N
// GET ?get=latest → trae el último backup en JSON

import { readFile, writeFile, mkdir, readdir, stat } from 'fs/promises';
import { join } from 'path';
import { randomBytes } from 'crypto';
import { readJSON, storeIdFrom } from '@/lib/db';
import { ensureAutoBackup, lastBackupTimestamp } from '@/lib/auto-backup';

// Iniciar el cron de auto-backup la primera vez que se accede al módulo
ensureAutoBackup();

const ROOT = join(process.cwd(), 'data');

async function ensureBackupDir(storeId: string) {
  const dir = join(ROOT, storeId, 'backups');
  try { await mkdir(dir, { recursive: true }); } catch { /**/ }
  return dir;
}

async function snapshotData(storeId: string) {
  const files = [
    'tables.json', 'history.json', 'movements.json', 'arqueos.json',
    'inventory_products.json', 'inventory_movements.json',
    'recipes.json', 'availability.json', 'activity.json',
    'clientes.json', 'mesas_config.json',
  ];
  const out: Record<string, any> = {
    _meta: { storeId, createdAt: Date.now(), version: 1 },
  };
  for (const f of files) {
    try {
      const c = await readFile(join(ROOT, storeId, f), 'utf-8');
      out[f] = JSON.parse(c);
    } catch { out[f] = null; }
  }
  return out;
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const storeId = storeIdFrom(req);
  const dir = await ensureBackupDir(storeId);

  // Descargar un backup específico
  const download = url.searchParams.get('download');
  if (download) {
    try {
      const path = join(dir, download);
      // Validar que el archivo esté DENTRO del dir (sin path traversal)
      if (!path.startsWith(dir)) return new Response('Forbidden', { status: 403 });
      const content = await readFile(path, 'utf-8');
      return new Response(content, {
        headers: {
          'Content-Type': 'application/json',
          'Content-Disposition': `attachment; filename="${download}"`,
        },
      });
    } catch {
      return Response.json({ ok: false, error: 'Backup no encontrado' }, { status: 404 });
    }
  }

  // Snapshot actual (sin guardar) — para descarga express
  if (url.searchParams.get('get') === 'latest') {
    const snap = await snapshotData(storeId);
    return Response.json(snap);
  }

  // Lista de backups
  try {
    const files = await readdir(dir);
    const items = await Promise.all(
      files
        .filter(f => f.endsWith('.json'))
        .map(async f => {
          const s = await stat(join(dir, f));
          return {
            name: f,
            size: s.size,
            createdAt: s.birthtimeMs || s.mtimeMs,
            auto: f.startsWith('auto-'),
          };
        })
    );
    items.sort((a, b) => b.createdAt - a.createdAt);
    return Response.json({ items, lastAuto: lastBackupTimestamp() });
  } catch {
    return Response.json({ items: [], lastAuto: lastBackupTimestamp() });
  }
}

export async function POST(req: Request) {
  const storeId = storeIdFrom(req);
  const dir = await ensureBackupDir(storeId);
  const snap = await snapshotData(storeId);
  // Filename: backup-YYYY-MM-DD-HH-MM-SS.json
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = `${d.getFullYear()}${pad(d.getMonth()+1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
  const name = `backup-${stamp}-${randomBytes(2).toString('hex')}.json`;
  await writeFile(join(dir, name), JSON.stringify(snap, null, 2), 'utf-8');
  return Response.json({ ok: true, name });
}

// Limpieza: borrar backups > 30 días (mantener mínimo 10 más recientes)
export async function DELETE(req: Request) {
  const storeId = storeIdFrom(req);
  const dir = await ensureBackupDir(storeId);
  const url = new URL(req.url);
  const name = url.searchParams.get('name');
  if (name) {
    // borrar específico
    try {
      const path = join(dir, name);
      if (!path.startsWith(dir)) return new Response('Forbidden', { status: 403 });
      const { unlink } = await import('fs/promises');
      await unlink(path);
      return Response.json({ ok: true });
    } catch {
      return Response.json({ ok: false }, { status: 404 });
    }
  }
  return Response.json({ ok: false, error: 'Falta name' }, { status: 400 });
}
