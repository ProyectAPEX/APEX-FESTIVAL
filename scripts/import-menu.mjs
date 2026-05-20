// Script de importación del Excel real de la fuente de soda.
// Genera lib/menu-data.json a partir de /Users/brunoloza/Desktop/Apex/productos.xls
// Uso: node scripts/import-menu.mjs

import xlsx from 'xlsx';
import { writeFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const SRC = '/Users/brunoloza/Desktop/Apex/productos.xls';
const OUT = join(__dirname, '..', 'lib', 'menu-data.json');

const wb = xlsx.readFile(SRC);
const sheet = wb.Sheets['Productos'];
const rows = xlsx.utils.sheet_to_json(sheet, { defval: '' });

// Mapeo categoría → tipo (food/drink/dessert)
const CAT_TYPE = {
  'Sándwiches y Comidas': 'food',
  'Platos Principales':   'food',
  'Cecinas':              'food',
  'Ensaladas':            'food',
  'Pailas y Desayunos':   'food',
  'Panadería':            'food',
  'Extras':               'food',
  'Egregados':            'food',
  'Bebidas':              'drink',
  'Licores y Destilados': 'drink',
  'Vinos':                'drink',
  'Cafés y Té':           'drink',
  'Leches y Jugos':       'drink',
  'Helados':              'dessert',
};

// Filtramos los inactivos y aplanamos
const items = rows
  .filter(r => r.Activo === 'Si' && Number(r.Precio) > 0)
  .map(r => ({
    id:        Number(r.ID),
    name:      String(r.Nombre || '').trim(),
    price:     Number(r.Precio) || 0,
    sub:       String(r['Subcategoría'] || '').trim() || String(r['Categoría'] || '').trim(),
    category:  CAT_TYPE[r['Categoría']] || 'food',
    cat:       String(r['Categoría'] || '').trim() || 'Otros',
    code:      String(r['Código'] || '').trim() || undefined,
    favorito:  r.Favorito === 'Si',
    stockCtrl: r['Control de Stock'] === 'Si',
  }))
  .filter(x => x.name && x.id);

// Ordenar: favoritos primero, luego alfabético
items.sort((a, b) => {
  if (a.favorito !== b.favorito) return a.favorito ? -1 : 1;
  return a.name.localeCompare(b.name, 'es');
});

// Agrupar por categoría
const grouped = {};
items.forEach(it => {
  if (!grouped[it.cat]) grouped[it.cat] = [];
  grouped[it.cat].push(it);
});

// Orden de categorías para la UI (más usadas primero)
const CAT_ORDER = [
  'Sándwiches y Comidas', 'Platos Principales', 'Ensaladas',
  'Pailas y Desayunos', 'Cecinas', 'Bebidas', 'Cafés y Té',
  'Leches y Jugos', 'Licores y Destilados', 'Vinos',
  'Helados', 'Panadería', 'Extras', 'Egregados',
];
const cats = CAT_ORDER.filter(c => grouped[c]);

const out = { cats, items: grouped, count: items.length };
writeFileSync(OUT, JSON.stringify(out, null, 2));

console.log('✓ Importados ' + items.length + ' productos en ' + cats.length + ' categorías');
console.log('→ ' + OUT);
cats.forEach(c => console.log('  · ' + c + ': ' + grouped[c].length));
