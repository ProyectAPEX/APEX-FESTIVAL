// Segunda simulación: día de mucha venta para activar alertas de stock.
// Continúa donde quedó simulate.mjs.

const BASE = 'http://localhost:3000';
async function req(p, opts = {}) {
  const r = await fetch(BASE + p, {
    ...opts,
    headers: { 'Content-Type': 'application/json', 'x-user': 'Sim', 'x-role': 'admin', ...(opts.headers || {}) },
  });
  if (!r.ok) throw new Error(`${opts.method || 'GET'} ${p} → ${r.status}`);
  return r.json();
}

const log = (i, m) => console.log(`${i} ${m}`);

async function cobrarMesa(num, orderId) {
  const tables = await req('/api/tables');
  const t = tables[num];
  if (!t) { log('  ⚠', `Mesa ${num} ya no existe`); return; }
  const recetas = await req('/api/recipes');
  const productos = await req('/api/inventory/products');
  let fc = 0;
  for (const sold of t.items) {
    const r = recetas[String(sold.id)];
    if (!r) continue;
    for (const ing of r) {
      const p = productos.find(pp => pp.id === ing.productId);
      if (!p) continue;
      fc += p.costo * ing.cantidad;
      await req('/api/inventory/products', { method: 'PATCH', body: JSON.stringify({ id: ing.productId, stockDelta: -ing.cantidad }) });
      await req('/api/inventory/movements', { method: 'POST', body: JSON.stringify({
        tipo: 'consumo', productoId: p.id, productoNombre: p.nombre,
        cantidad: ing.cantidad, costoTotal: p.costo * ing.cantidad, motivo: `Mesa ${num} · ${t.orderId}`,
      })});
    }
  }
  const sub = t.items.reduce((s, i) => s + i.price, 0);
  const tip = Math.round(sub * 0.10);
  const total = sub + tip;
  await req('/api/history', { method: 'POST', body: JSON.stringify({
    mesa: num, waiter: t.waiter, orderId: t.orderId, items: t.items,
    subtotal: sub, tip, total, foodCost: Math.round(fc), ganancia: Math.round(sub - fc),
    metodoPago: 'efectivo', propinaPct: 10,
    hora: new Date().toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' }),
  })});
  await req('/api/activity', { method: 'POST', body: JSON.stringify({ action: 'checkout', detail: `Mesa ${num} · $${total.toLocaleString('es-CL')}` }) });
  const rest = { ...tables }; delete rest[num];
  await req('/api/tables', { method: 'POST', body: JSON.stringify(rest) });
  log('  ✓', `Mesa ${num.padEnd(2)} cobrada — $${total.toLocaleString('es-CL')} (margen ${(((sub - fc) / sub) * 100).toFixed(0)}%)`);
}

async function abrirMesa(num, items, waiter, ageMin = 0) {
  const tables = await req('/api/tables');
  const tempBase = Date.now();
  const newTable = {
    items: items.map((it, i) => ({ ...it, tempId: tempBase + i, status: 'sent' })),
    startTime: Date.now() - ageMin * 60 * 1000,
    waiter, pax: 2,
    orderId: `APX-SIM${String(num).padStart(2, '0')}`,
    status: 'cocinando',
  };
  await req('/api/tables', { method: 'POST', body: JSON.stringify({ ...tables, [num]: newTable }) });
  log('  ✓', `Mesa ${num.padEnd(2)} abierta — ${items.length} items`);
}

async function main() {
  console.log('\n═════════════════════════════════════════════');
  console.log('  DÍA OCUPADO — 6 mesas más, alertas de stock');
  console.log('═════════════════════════════════════════════\n');

  // Cobrar las que quedan abiertas
  console.log('▸ Cobrar mesas pendientes:\n');
  await cobrarMesa('7',  'APX-DEMO02');
  await cobrarMesa('11', 'APX-DEMO03');

  // Abrir 6 mesas nuevas con varios pedidos pesados
  console.log('\n▸ Almuerzo: 6 mesas nuevas\n');
  await abrirMesa('1', [
    { id: 444, name: 'Bife a lo pobre',     price: 8990, sub: 'Carnes' },
    { id: 444, name: 'Bife a lo pobre',     price: 8990, sub: 'Carnes' },
    { id: 494, name: 'Coca-Cola 350ml',     price: 2000, sub: 'Bebestibles' },
  ], 'Esmeralda Guzman');
  await abrirMesa('2', [
    { id: 696, name: 'Lomo a lo pobre',     price: 8990, sub: 'Carnes' },
    { id: 696, name: 'Lomo a lo pobre',     price: 8990, sub: 'Carnes' },
    { id: 494, name: 'Coca-Cola 350ml',     price: 2000, sub: 'Bebestibles' },
    { id: 494, name: 'Coca-Cola 350ml',     price: 2000, sub: 'Bebestibles' },
  ], 'Francheska Izaquita');
  await abrirMesa('4', [
    { id: 435, name: 'Chorrillana doble',   price: 15000, sub: 'Carnes' },
    { id: 494, name: 'Coca-Cola 350ml',     price: 2000, sub: 'Bebestibles' },
  ], 'Barbara Aguirre');
  await abrirMesa('5', [
    { id: 658, name: 'Pollo a lo pobre',    price: 8990, sub: 'Carnes' },
    { id: 658, name: 'Pollo a lo pobre',    price: 8990, sub: 'Carnes' },
  ], 'Sandra Flores');
  await abrirMesa('9', [
    { id: 696, name: 'Lomo a lo pobre',     price: 8990, sub: 'Carnes' },
    { id: 435, name: 'Chorrillana doble',   price: 15000, sub: 'Carnes' },
  ], 'Pia Gonzales');
  await abrirMesa('12', [
    { id: 444, name: 'Bife a lo pobre',     price: 8990, sub: 'Carnes' },
    { id: 444, name: 'Bife a lo pobre',     price: 8990, sub: 'Carnes' },
    { id: 444, name: 'Bife a lo pobre',     price: 8990, sub: 'Carnes' },
  ], 'Catalina Verdejo');

  // Cobrar todas
  console.log('\n▸ Cobrar todas las mesas del almuerzo:\n');
  for (const m of ['1', '2', '4', '5', '9', '12']) {
    await cobrarMesa(m, `APX-SIM${m.padStart(2, '0')}`);
  }

  // Resumen
  console.log('\n▸ Estado final:\n');
  const hist = await req('/api/history');
  const productos = await req('/api/inventory/products');
  const movs = await req('/api/inventory/movements');
  const acts = await req('/api/activity');
  const criticos = productos.filter(p => p.stockActual <= p.stockMinimo);

  console.log(`  Tickets cobrados:     ${hist.length}`);
  console.log(`  Total ventas turno:   $${hist.reduce((s,h)=>s+h.total,0).toLocaleString('es-CL')}`);
  console.log(`  Food cost turno:      $${hist.reduce((s,h)=>s+(h.foodCost||0),0).toLocaleString('es-CL')}`);
  console.log(`  Ganancia turno:       $${hist.reduce((s,h)=>s+(h.ganancia||0),0).toLocaleString('es-CL')}`);
  const margenT = hist.reduce((s,h)=>s+(h.subtotal||0),0);
  const ganT = hist.reduce((s,h)=>s+(h.ganancia||0),0);
  console.log(`  Margen promedio:      ${margenT > 0 ? ((ganT/margenT)*100).toFixed(1) : 0}%`);
  console.log(`  Movimientos inv:      ${movs.length}`);
  console.log(`  Eventos audit log:    ${acts.length}`);

  if (criticos.length > 0) {
    console.log(`\n  ⚠️  ${criticos.length} producto(s) en stock CRÍTICO (el banner aparecerá en la UI):\n`);
    criticos.forEach(p => {
      const sinStock = p.stockActual <= 0;
      console.log(`     ${sinStock ? '❌' : '⚠️'} ${p.nombre.padEnd(20)} ${p.stockActual} ${p.unidad} ${sinStock ? '(SIN STOCK)' : `(mín ${p.stockMinimo})`}`);
    });
  } else {
    console.log('\n  ✓ Sin productos críticos.');
  }

  // Top productos vendidos
  const counts = {};
  hist.forEach(h => h.items?.forEach(it => {
    counts[it.name] = (counts[it.name] || 0) + 1;
  }));
  console.log('\n  Top productos vendidos:');
  Object.entries(counts).sort((a,b) => b[1] - a[1]).slice(0, 5).forEach(([n, q]) => {
    console.log(`     · ${n.padEnd(25)} ${q}×`);
  });

  console.log('\n═════════════════════════════════════════════');
  console.log('  ✅ SIMULACIÓN DÍA OCUPADO COMPLETADA');
  console.log('═════════════════════════════════════════════\n');
}

main().catch(err => {
  console.error('\n❌ ERROR:', err.message, '\n');
  process.exit(1);
});
