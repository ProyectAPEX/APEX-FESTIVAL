// Simulación end-to-end del sistema con datos reales de fuente de soda.
// Crea inventario, recetas, mesas, pedidos, marca listos, cobra, verifica stock.
// Uso: node scripts/simulate.mjs

const BASE = 'http://localhost:3000';

async function req(path, opts = {}) {
  const url = BASE + path;
  const headers = {
    'Content-Type': 'application/json',
    'x-user': 'Simulador',
    'x-role': 'admin',
    ...(opts.headers || {}),
  };
  const res = await fetch(url, { ...opts, headers });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`${opts.method || 'GET'} ${path} → ${res.status}: ${txt}`);
  }
  return res.json();
}

const log = (icon, msg) => console.log(`${icon} ${msg}`);

async function main() {
  console.log('\n═══════════════════════════════════════════');
  console.log('  SIMULACIÓN APEX FESTIVAL — FUENTE DE SODA');
  console.log('═══════════════════════════════════════════\n');

  // ─── 1) CREAR PRODUCTOS REALES DE INVENTARIO ─────────────────────────────
  console.log('▸ Paso 1: Cargar inventario inicial (compra de la semana)\n');
  const productos = [
    { id: 'p001', nombre: 'Pan Frica',        categoria: 'Panadería', unidad: 'unidades', stockActual: 80,   stockMinimo: 30,  costo: 280,    proveedor: 'Frica' },
    { id: 'p002', nombre: 'Pan Marraqueta',   categoria: 'Panadería', unidad: 'unidades', stockActual: 60,   stockMinimo: 25,  costo: 250,    proveedor: 'Frica' },
    { id: 'p003', nombre: 'Lomo vetado',      categoria: 'Carnes',    unidad: 'kg',       stockActual: 5,    stockMinimo: 3,   costo: 9500,   proveedor: 'Carnicería Soto' },
    { id: 'p004', nombre: 'Pollo trutro',     categoria: 'Carnes',    unidad: 'kg',       stockActual: 8,    stockMinimo: 4,   costo: 3800,   proveedor: 'Carnicería Soto' },
    { id: 'p005', nombre: 'Posta negra',      categoria: 'Carnes',    unidad: 'kg',       stockActual: 4,    stockMinimo: 3,   costo: 11200,  proveedor: 'Carnicería Soto' },
    { id: 'p006', nombre: 'Papas para fritar',categoria: 'Verduras',  unidad: 'kg',       stockActual: 15,   stockMinimo: 5,   costo: 750,    proveedor: 'Mercado' },
    { id: 'p007', nombre: 'Cebolla',          categoria: 'Verduras',  unidad: 'kg',       stockActual: 6,    stockMinimo: 2,   costo: 900,    proveedor: 'Mercado' },
    { id: 'p008', nombre: 'Tomate',           categoria: 'Verduras',  unidad: 'kg',       stockActual: 4,    stockMinimo: 2,   costo: 1500,   proveedor: 'Mercado' },
    { id: 'p009', nombre: 'Palta',            categoria: 'Verduras',  unidad: 'unidades', stockActual: 12,   stockMinimo: 6,   costo: 800,    proveedor: 'Mercado' },
    { id: 'p010', nombre: 'Mayonesa',         categoria: 'Abarrotes', unidad: 'kg',       stockActual: 3,    stockMinimo: 1,   costo: 3500,   proveedor: 'Hellmann' },
    { id: 'p011', nombre: 'Queso',            categoria: 'Lácteos',   unidad: 'kg',       stockActual: 2,    stockMinimo: 1,   costo: 6800,   proveedor: 'Soprole' },
    { id: 'p012', nombre: 'Huevo',            categoria: 'Abarrotes', unidad: 'unidades', stockActual: 60,   stockMinimo: 24,  costo: 220,    proveedor: 'Cordillera' },
    { id: 'p013', nombre: 'Aceite',           categoria: 'Abarrotes', unidad: 'litros',   stockActual: 8,    stockMinimo: 3,   costo: 2800,   proveedor: 'Coprona' },
    { id: 'p014', nombre: 'Coca-Cola 350ml',  categoria: 'Bebestibles', unidad: 'unidades', stockActual: 36, stockMinimo: 12,  costo: 700,    proveedor: 'Embonor' },
    { id: 'p015', nombre: 'Schop ½ barril',   categoria: 'Bebestibles', unidad: 'litros', stockActual: 40,   stockMinimo: 15,  costo: 1800,   proveedor: 'CCU' },
  ];
  for (const p of productos) {
    await req('/api/inventory/products', { method: 'POST', body: JSON.stringify(p) });
    log('  ✓', `${p.nombre.padEnd(20)} stock=${String(p.stockActual).padEnd(4)} costo=$${p.costo}/${p.unidad}`);
  }
  log('\n→', `${productos.length} productos cargados en inventario`);

  // ─── 2) DEFINIR RECETAS DE PLATOS DEL MENÚ ───────────────────────────────
  console.log('\n▸ Paso 2: Definir recetas para platos del menú\n');
  const recetas = [
    { id: 696, nombre: 'Lomo a lo pobre', recipe: [
      { productId: 'p003', cantidad: 0.250 }, // 250g lomo
      { productId: 'p006', cantidad: 0.250 }, // 250g papas
      { productId: 'p007', cantidad: 0.100 }, // 100g cebolla
      { productId: 'p012', cantidad: 2 },     // 2 huevos
      { productId: 'p013', cantidad: 0.080 }, // 80ml aceite
    ]},
    { id: 658, nombre: 'Pollo a lo pobre', recipe: [
      { productId: 'p004', cantidad: 0.300 }, // 300g pollo
      { productId: 'p006', cantidad: 0.250 },
      { productId: 'p007', cantidad: 0.100 },
      { productId: 'p012', cantidad: 2 },
      { productId: 'p013', cantidad: 0.080 },
    ]},
    { id: 444, nombre: 'Bife a lo pobre', recipe: [
      { productId: 'p005', cantidad: 0.250 }, // 250g posta
      { productId: 'p006', cantidad: 0.250 },
      { productId: 'p007', cantidad: 0.100 },
      { productId: 'p012', cantidad: 2 },
      { productId: 'p013', cantidad: 0.080 },
    ]},
    { id: 435, nombre: 'Chorrillana doble', recipe: [
      { productId: 'p005', cantidad: 0.400 },
      { productId: 'p006', cantidad: 0.500 },
      { productId: 'p007', cantidad: 0.200 },
      { productId: 'p012', cantidad: 3 },
      { productId: 'p013', cantidad: 0.120 },
    ]},
    { id: 494, nombre: 'Botella Coca-Cola 350 ml', recipe: [
      { productId: 'p014', cantidad: 1 },
    ]},
  ];
  for (const r of recetas) {
    await req('/api/recipes', { method: 'PUT', body: JSON.stringify({ menuItemId: r.id, recipe: r.recipe }) });
    log('  ✓', `${r.nombre.padEnd(30)} ${r.recipe.length} ingredientes`);
  }

  // ─── 3) ABRIR MESAS Y TOMAR PEDIDOS ──────────────────────────────────────
  console.log('\n▸ Paso 3: Garzones toman pedidos\n');
  const now = Date.now();
  const tables = {
    '3': {
      items: [
        { id: 696, name: 'Lomo a lo pobre',     price: 8990, tempId: 1, status: 'sent', sub: 'Carnes' },
        { id: 696, name: 'Lomo a lo pobre',     price: 8990, tempId: 2, status: 'sent', sub: 'Carnes', nota: 'Bien cocido · Sin cebolla' },
        { id: 494, name: 'Coca-Cola 350ml',     price: 2000, tempId: 3, status: 'sent', sub: 'Bebestibles' },
        { id: 494, name: 'Coca-Cola 350ml',     price: 2000, tempId: 4, status: 'sent', sub: 'Bebestibles' },
      ],
      startTime: now - 18 * 60 * 1000, // hace 18 min
      waiter: 'Sandra Flores', pax: 2,
      orderId: 'APX-DEMO01', status: 'cocinando',
    },
    '7': {
      items: [
        { id: 435, name: 'Chorrillana doble',   price: 15000, tempId: 5, status: 'sent', sub: 'Carnes' },
        { id: 494, name: 'Coca-Cola 350ml',     price: 2000, tempId: 6, status: 'sent', sub: 'Bebestibles' },
      ],
      startTime: now - 28 * 60 * 1000, // hace 28 min — entrará en warn
      waiter: 'Pia Gonzales', pax: 4,
      orderId: 'APX-DEMO02', status: 'cocinando',
    },
    '11': {
      items: [
        { id: 658, name: 'Pollo a lo pobre',    price: 8990, tempId: 7, status: 'sent', sub: 'Carnes' },
        { id: 444, name: 'Bife a lo pobre',     price: 8990, tempId: 8, status: 'sent', sub: 'Carnes', nota: 'Término medio' },
      ],
      startTime: now - 6 * 60 * 1000, // hace 6 min
      waiter: 'Catalina Verdejo', pax: 2,
      orderId: 'APX-DEMO03', status: 'cocinando',
    },
  };
  await req('/api/tables', { method: 'POST', body: JSON.stringify(tables) });
  for (const [n, t] of Object.entries(tables)) {
    const total = t.items.reduce((s, i) => s + i.price, 0);
    log('  ✓', `Mesa ${n.padEnd(2)} · ${t.waiter.padEnd(20)} · ${t.items.length} items · $${total.toLocaleString('es-CL')}`);
  }

  // ─── 4) COCINA MARCA UNO LISTO ───────────────────────────────────────────
  console.log('\n▸ Paso 4: Cocina marca Mesa 7 como LISTO\n');
  await req('/api/tables', { method: 'PATCH', body: JSON.stringify({ orderId: 'APX-DEMO02', status: 'listo' }) });
  log('  ✓', 'Mesa 7 → listo (readyAt registrado)');
  await req('/api/activity', { method: 'POST', body: JSON.stringify({ action: 'mark_ready', detail: 'Mesa 7' }) });

  // ─── 5) COBRAR MESA 3 — VERIFICAR DESCUENTO AUTOMÁTICO ───────────────────
  console.log('\n▸ Paso 5: Caja cobra Mesa 3 (descuento auto de inventario)\n');
  // Stock antes
  const productosAntes = await req('/api/inventory/products');
  const stockAntes = Object.fromEntries(productosAntes.map(p => [p.id, p.stockActual]));

  // Simulamos lo que hace la app: por cada item, busca su receta y descuenta
  const recetasAll = await req('/api/recipes');
  const mesa3 = tables['3'];
  let foodCostMesa3 = 0;
  for (const sold of mesa3.items) {
    const recipe = recetasAll[String(sold.id)];
    if (!recipe) continue;
    for (const ing of recipe) {
      const p = productosAntes.find(pp => pp.id === ing.productId);
      if (!p) continue;
      foodCostMesa3 += p.costo * ing.cantidad;
      await req('/api/inventory/products', { method: 'PATCH', body: JSON.stringify({ id: ing.productId, stockDelta: -ing.cantidad }) });
      await req('/api/inventory/movements', { method: 'POST', body: JSON.stringify({
        tipo: 'consumo', productoId: p.id, productoNombre: p.nombre,
        cantidad: ing.cantidad, costoTotal: p.costo * ing.cantidad, motivo: 'Mesa 3 · APX-DEMO01',
      })});
    }
  }
  const subtotal3 = mesa3.items.reduce((s, i) => s + i.price, 0);
  const tip3 = Math.round(subtotal3 * 0.10);
  const total3 = subtotal3 + tip3;
  await req('/api/history', { method: 'POST', body: JSON.stringify({
    mesa: '3', waiter: mesa3.waiter, orderId: mesa3.orderId,
    items: mesa3.items, subtotal: subtotal3, tip: tip3, total: total3,
    foodCost: Math.round(foodCostMesa3), ganancia: Math.round(subtotal3 - foodCostMesa3),
    metodoPago: 'efectivo', propinaPct: 10,
    hora: new Date().toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' }),
  })});
  await req('/api/activity', { method: 'POST', body: JSON.stringify({ action: 'checkout', detail: `Mesa 3 · $${total3.toLocaleString('es-CL')} · efectivo` }) });
  // Liberar mesa
  const rest = { ...tables }; delete rest['3'];
  await req('/api/tables', { method: 'POST', body: JSON.stringify(rest) });
  log('  ✓', `Subtotal: $${subtotal3.toLocaleString('es-CL')}`);
  log('  ✓', `Propina (10%): $${tip3.toLocaleString('es-CL')}`);
  log('  ✓', `Total cobrado: $${total3.toLocaleString('es-CL')}`);
  log('  ✓', `Food cost: $${Math.round(foodCostMesa3).toLocaleString('es-CL')}`);
  log('  ✓', `Ganancia neta: $${Math.round(subtotal3 - foodCostMesa3).toLocaleString('es-CL')} (margen ${(((subtotal3 - foodCostMesa3) / subtotal3) * 100).toFixed(0)}%)`);

  // Stock después
  const productosDespues = await req('/api/inventory/products');
  console.log('\n▸ Paso 6: Verificación de stock descontado\n');
  for (const p of productosDespues) {
    if (stockAntes[p.id] !== p.stockActual) {
      const diff = +(stockAntes[p.id] - p.stockActual).toFixed(3);
      const critico = p.stockActual <= p.stockMinimo ? ' ⚠️ BAJO STOCK' : '';
      log('  ↓', `${p.nombre.padEnd(20)} ${stockAntes[p.id]} → ${p.stockActual} ${p.unidad} (−${diff})${critico}`);
    }
  }

  // ─── 7) MARCAR UN PRODUCTO COMO AGOTADO ──────────────────────────────────
  console.log('\n▸ Paso 7: Marcamos "Reineta" como agotada\n');
  await req('/api/availability', { method: 'PUT', body: JSON.stringify({ menuItemId: 709, available: false, name: 'Reineta' }) });
  log('  ✓', 'Reineta marcada NO disponible — los garzones no la verán');

  // ─── 8) RESUMEN ──────────────────────────────────────────────────────────
  console.log('\n▸ Paso 8: Estado final del sistema\n');
  const mesasActuales = await req('/api/tables');
  const histAll = await req('/api/history');
  const movAll = await req('/api/inventory/movements');
  const actAll = await req('/api/activity');
  const productosCriticos = productosDespues.filter(p => p.stockActual <= p.stockMinimo);

  console.log(`  Mesas activas:        ${Object.keys(mesasActuales).length}`);
  console.log(`  Tickets cobrados:     ${histAll.length}`);
  console.log(`  Movimientos inv:      ${movAll.length}`);
  console.log(`  Eventos audit log:    ${actAll.length}`);
  console.log(`  Productos críticos:   ${productosCriticos.length}`);
  console.log(`  Total turno:          $${histAll.reduce((s, h) => s + h.total, 0).toLocaleString('es-CL')}`);
  console.log(`  Food cost turno:      $${histAll.reduce((s, h) => s + (h.foodCost || 0), 0).toLocaleString('es-CL')}`);
  console.log(`  Ganancia turno:       $${histAll.reduce((s, h) => s + (h.ganancia || 0), 0).toLocaleString('es-CL')}`);

  if (productosCriticos.length > 0) {
    console.log('\n  ⚠️  Productos en stock crítico:');
    productosCriticos.forEach(p => console.log(`     · ${p.nombre} → ${p.stockActual} / mín ${p.stockMinimo} ${p.unidad}`));
  }

  console.log('\n═══════════════════════════════════════════');
  console.log('  ✅ SIMULACIÓN COMPLETADA SIN ERRORES');
  console.log('═══════════════════════════════════════════\n');
}

main().catch(err => {
  console.error('\n❌ ERROR EN SIMULACIÓN:\n', err.message, '\n');
  process.exit(1);
});
