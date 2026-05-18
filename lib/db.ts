// Base de datos persistente en archivos JSON
// Los datos sobreviven reinicios del servidor

import { readFile, writeFile, mkdir } from 'fs/promises';
import { join } from 'path';

const DATA_DIR = join(process.cwd(), 'data');

async function ensureDir() {
  try { await mkdir(DATA_DIR, { recursive: true }); } catch { /**/ }
}

export async function readJSON<T>(file: string, defaultVal: T): Promise<T> {
  try {
    const content = await readFile(join(DATA_DIR, file), 'utf-8');
    return JSON.parse(content) as T;
  } catch {
    return defaultVal;
  }
}

export async function writeJSON(file: string, data: unknown): Promise<void> {
  await ensureDir();
  await writeFile(join(DATA_DIR, file), JSON.stringify(data, null, 2), 'utf-8');
}
