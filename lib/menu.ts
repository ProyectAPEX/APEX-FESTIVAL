// ─── MENÚ FESTIVAL — fuente única de verdad ──────────────────────────────────
// Importado desde productos.xls real de la fuente de soda (310 productos).
// Para reimportar: node scripts/import-menu.mjs

import menuJson from './menu-data.json';

export type MenuCategory = 'food' | 'drink' | 'dessert';

export interface RecipeIngredient {
  productId: string;   // id del producto en /api/inventory/products
  cantidad: number;    // cantidad consumida en la unidad del producto
}

export interface MenuItem {
  id: number;
  name: string;
  price: number;
  sub: string;
  cat: string;                 // categoría real del Excel
  category: MenuCategory;      // food / drink / dessert (para modificadores)
  code?: string;               // código interno (potencial barcode)
  favorito?: boolean;
  stockCtrl?: boolean;
  pairWith?: number[];
  recipe?: RecipeIngredient[]; // recetas se cargan vía /api/recipes
}

interface MenuData {
  cats: string[];
  items: Record<string, MenuItem[]>;
  count: number;
}

const DATA = menuJson as unknown as MenuData;

// Orden de las categorías (lo respeta la UI)
export const MENU_CATS: string[] = DATA.cats;

// MENU_DATA expone el mismo shape que el menú anterior {categoria: items[]}
export const MENU_DATA: Record<string, MenuItem[]> = DATA.items;

export const MENU_COUNT = DATA.count;

// Helpers compartidos ─────────────────────────────────────────────────────────
let _flat: MenuItem[] | null = null;
export const allMenuItems = (): MenuItem[] => {
  if (!_flat) _flat = Object.values(MENU_DATA).flat();
  return _flat;
};

const _byId = new Map<number, MenuItem>();
export const findMenuItem = (id: number): MenuItem | undefined => {
  if (_byId.size === 0) allMenuItems().forEach(i => _byId.set(i.id, i));
  return _byId.get(id);
};

// Aplica recetas guardadas a los items (devuelve copia con recipe inyectada)
export function withRecipes(recipes: Record<string, RecipeIngredient[]>): Record<string, MenuItem[]> {
  const out: Record<string, MenuItem[]> = {};
  for (const [cat, items] of Object.entries(MENU_DATA)) {
    out[cat] = items.map(it => ({ ...it, recipe: recipes[String(it.id)] || it.recipe }));
  }
  return out;
}

// Calcula food cost de un item dado los productos del inventario
export interface InventoryProductLike {
  id: string;
  costo: number;
  nombre: string;
  unidad: string;
}

export function costOf(item: MenuItem, products: InventoryProductLike[]): number {
  if (!item.recipe || item.recipe.length === 0) return 0;
  return item.recipe.reduce((sum, ing) => {
    const p = products.find(pp => pp.id === ing.productId);
    return sum + (p?.costo || 0) * ing.cantidad;
  }, 0);
}

export function marginPct(item: MenuItem, products: InventoryProductLike[]): number {
  if (!item.price) return 0;
  const c = costOf(item, products);
  if (!c) return 0;
  return ((item.price - c) / item.price) * 100;
}

// Buscador eficiente: indexado en minúsculas
let _searchIndex: { item: MenuItem; norm: string }[] | null = null;
export function searchMenu(query: string, limit = 30): MenuItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  if (!_searchIndex) {
    _searchIndex = allMenuItems().map(item => ({
      item,
      norm: (item.name + ' ' + (item.sub || '') + ' ' + (item.code || '')).toLowerCase(),
    }));
  }
  const out: MenuItem[] = [];
  for (const { item, norm } of _searchIndex) {
    if (norm.includes(q)) {
      out.push(item);
      if (out.length >= limit) break;
    }
  }
  return out;
}

// Favoritos ─ los marcados como favorito en el Excel
export function getFavoritos(): MenuItem[] {
  return allMenuItems().filter(i => i.favorito);
}

// ─── MODIFICADORES POR CATEGORÍA ─────────────────────────────────────────────
export const MODS_BY_CATEGORY: Record<MenuCategory, string[]> = {
  food: [
    'Sin cebolla', 'Sin sal', 'Sin ajo', 'Sin picante', 'Sin gluten',
    'Bien cocido', 'Término medio', 'Al punto', 'Jugoso',
    'Extra salsa', 'Sin salsa', 'Aparte',
  ],
  drink: [
    'Con hielo', 'Sin hielo', 'Muy fría', 'Al tiempo',
    'Con limón', 'Sin limón', 'Con bombilla', 'Vaso aparte',
  ],
  dessert: [
    'Sin azúcar', 'Caliente', 'Frío',
    'Con crema', 'Sin crema', 'Con manjar', 'Con chocolate',
    'Para compartir', 'Aparte',
  ],
};

// Mods específicos por subcategoría / categoría real del Excel
const MODS_BY_SUB: Record<string, string[]> = {
  // Excel cats
  'Vinos':                ['Decantar', 'Tibio', 'Bien frío', 'Por copa', 'Para botella', 'Aparte'],
  'Licores y Destilados': ['Solo', 'Con hielo', 'Con bebida', 'Doble', 'Aparte'],
  'Bebidas':              ['Con hielo', 'Sin hielo', 'Vaso aparte', 'Sin bombilla'],
  'Cafés y Té':           ['Sin azúcar', 'Con leche', 'Sin leche', 'Doble', 'Descafeinado', 'Endulzante'],
  'Leches y Jugos':       ['Con hielo', 'Sin hielo', 'Bien frío', 'Para llevar'],
  'Helados':              ['Con manjar', 'Con chocolate', 'Sin lluvia', 'Para llevar', 'Con crema'],
  'Cecinas':              ['Caliente', 'Frío', 'Aparte', 'Sin ají'],
  'Ensaladas':            ['Sin cebolla', 'Sin tomate', 'Sin sal', 'Aliño aparte'],
  'Pailas y Desayunos':   ['Sin sal', 'Bien cocido', 'Aparte'],
  'Panadería':            ['Tostado', 'Sin tostar', 'Caliente'],
  'Sándwiches y Comidas': ['Sin cebolla', 'Sin tomate', 'Sin mayo', 'Sin palta', 'Sin picante', 'Bien tostado', 'Extra queso', 'Aparte'],
  'Platos Principales':   ['Bien cocido', 'Término medio', 'Al punto', 'Sin sal', 'Sin picante', 'Aparte'],
  'Extras':               ['Aparte', 'Caliente'],
  // Old subcat keys (compatibilidad)
  Tragos:       ['Sin alcohol', 'Doble', 'Con hielo', 'Sin hielo', 'Aparte'],
  Cervezas:     ['Bien helada', 'Con limón', 'Sin espuma', 'Vaso aparte'],
  Pescados:     ['Bien cocido', 'Sin sal', 'Sin limón', 'Extra limón', 'Aparte'],
  Carnes:       ['Bien cocido', 'Término medio', 'Al punto', 'Jugoso', 'Sin sal', 'Aparte'],
  Chorrillanas: ['Sin cebolla', 'Sin ají', 'Extra huevo', 'Aparte'],
  Guisos:       ['Sin sal', 'Sin picante', 'Extra caldo', 'Aparte'],
};

export function modsFor(item: MenuItem): string[] {
  return (
    MODS_BY_SUB[item.sub] ||
    MODS_BY_SUB[item.cat] ||
    MODS_BY_CATEGORY[item.category] ||
    []
  );
}

// ─── ESTACIONES DE COCINA ─────────────────────────────────────────────────────
// Cada plato se enruta a una estación. La cocina puede filtrar lo suyo.
export type Station = 'cocina' | 'bar' | 'postre' | 'cafetera';

const STATION_BY_CAT: Record<string, Station> = {
  'Sándwiches y Comidas': 'cocina',
  'Platos Principales':   'cocina',
  'Ensaladas':            'cocina',
  'Pailas y Desayunos':   'cocina',
  'Cecinas':              'cocina',
  'Panadería':            'cocina',
  'Extras':               'cocina',
  'Egregados':            'cocina',
  'Bebidas':              'bar',
  'Licores y Destilados': 'bar',
  'Vinos':                'bar',
  'Leches y Jugos':       'bar',
  'Cafés y Té':           'cafetera',
  'Helados':              'postre',
};

export function stationOf(item: MenuItem | { cat?: string; category?: string }): Station {
  return STATION_BY_CAT[(item as any).cat || ''] ||
    (item.category === 'drink' ? 'bar' : item.category === 'dessert' ? 'postre' : 'cocina');
}

export const STATIONS: { id: Station; label: string; icon: string }[] = [
  { id: 'cocina',   label: 'Cocina',   icon: '🍳' },
  { id: 'bar',      label: 'Bar',      icon: '🍺' },
  { id: 'cafetera', label: 'Cafetera', icon: '☕' },
  { id: 'postre',   label: 'Postres',  icon: '🍨' },
];
