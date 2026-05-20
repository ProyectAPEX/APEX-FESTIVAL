// MEGA STRESS TEST — simula 30 días de operación intensiva.
// Carga 50 productos, 17 recetas, ~600 tickets, ~7000 movimientos.
// Tests: concurrencia, integridad, performance, alertas, edge cases.

const BASE = 'http://localhost:3000';
const t0 = Date.now();

const req = async (p, opts = {}) => {
  const r = await fetch(BASE + p, {
    ...opts,
    headers: { 'Content-Type': 'application/json', 'x-user': 'MegaSim', 'x-role': 'admin', ...(opts.headers || {}) },
  });
  if (!r.ok) throw new Error(`${opts.method || 'GET'} ${p} → ${r.status}: ${await r.text()}`);
  return r.json();
};

const log = (i, m) => console.log(`${i} ${m}`);

// ─── DATOS ────────────────────────────────────────────────────────────────────
const INVENTARIO = [
  { id: 'i01', nombre: 'Pan Frica',          categoria: 'Panadería',  unidad: 'unidades', stockActual: 500, stockMinimo: 100, costo: 280 },
  { id: 'i02', nombre: 'Pan Marraqueta',     categoria: 'Panadería',  unidad: 'unidades', stockActual: 400, stockMinimo: 100, costo: 250 },
  { id: 'i03', nombre: 'Pan Hallulla',       categoria: 'Panadería',  unidad: 'unidades', stockActual: 300, stockMinimo: 80,  costo: 240 },
  { id: 'i04', nombre: 'Pan Hot Dog',        categoria: 'Panadería',  unidad: 'unidades', stockActual: 240, stockMinimo: 50,  costo: 200 },
  { id: 'i05', nombre: 'Lomo vetado',        categoria: 'Carnes',     unidad: 'kg',       stockActual: 40,  stockMinimo: 8,   costo: 9500 },
  { id: 'i06', nombre: 'Pollo trutro',       categoria: 'Carnes',     unidad: 'kg',       stockActual: 60,  stockMinimo: 10,  costo: 3800 },
  { id: 'i07', nombre: 'Posta negra',        categoria: 'Carnes',     unidad: 'kg',       stockActual: 40,  stockMinimo: 8,   costo: 11200 },
  { id: 'i08', nombre: 'Lomo liso',          categoria: 'Carnes',     unidad: 'kg',       stockActual: 30,  stockMinimo: 6,   costo: 10800 },
  { id: 'i09', nombre: 'Pulpa de cerdo',     categoria: 'Carnes',     unidad: 'kg',       stockActual: 20,  stockMinimo: 5,   costo: 6500 },
  { id: 'i10', nombre: 'Vienesa',            categoria: 'Carnes',     unidad: 'kg',       stockActual: 40,  stockMinimo: 8,   costo: 4200 },
  { id: 'i11', nombre: 'Hamburguesa',        categoria: 'Carnes',     unidad: 'unidades', stockActual: 200, stockMinimo: 60,  costo: 850 },
  { id: 'i12', nombre: 'Chuleta',            categoria: 'Carnes',     unidad: 'kg',       stockActual: 25,  stockMinimo: 5,   costo: 7800 },
  { id: 'i13', nombre: 'Reineta',            categoria: 'Mariscos',   unidad: 'kg',       stockActual: 25,  stockMinimo: 5,   costo: 6200 },
  { id: 'i14', nombre: 'Merluza',            categoria: 'Mariscos',   unidad: 'kg',       stockActual: 20,  stockMinimo: 5,   costo: 5800 },
  { id: 'i15', nombre: 'Papas para fritar',  categoria: 'Verduras',   unidad: 'kg',       stockActual: 120, stockMinimo: 25,  costo: 750 },
  { id: 'i16', nombre: 'Cebolla',            categoria: 'Verduras',   unidad: 'kg',       stockActual: 50,  stockMinimo: 10,  costo: 900 },
  { id: 'i17', nombre: 'Tomate',             categoria: 'Verduras',   unidad: 'kg',       stockActual: 40,  stockMinimo: 10,  costo: 1500 },
  { id: 'i18', nombre: 'Palta',              categoria: 'Verduras',   unidad: 'unidades', stockActual: 100, stockMinimo: 30,  costo: 800 },
  { id: 'i19', nombre: 'Lechuga',            categoria: 'Verduras',   unidad: 'unidades', stockActual: 60,  stockMinimo: 15,  costo: 1200 },
  { id: 'i20', nombre: 'Pepino',             categoria: 'Verduras',   unidad: 'unidades', stockActual: 40,  stockMinimo: 10,  costo: 500 },
  { id: 'i21', nombre: 'Apio',               categoria: 'Verduras',   unidad: 'unidades', stockActual: 25,  stockMinimo: 5,   costo: 600 },
  { id: 'i22', nombre: 'Zanahoria',          categoria: 'Verduras',   unidad: 'kg',       stockActual: 25,  stockMinimo: 5,   costo: 1100 },
  { id: 'i23', nombre: 'Choclo',             categoria: 'Verduras',   unidad: 'kg',       stockActual: 20,  stockMinimo: 5,   costo: 2200 },
  { id: 'i24', nombre: 'Porotos verdes',     categoria: 'Verduras',   unidad: 'kg',       stockActual: 15,  stockMinimo: 4,   costo: 1800 },
  { id: 'i25', nombre: 'Queso',              categoria: 'Lácteos',    unidad: 'kg',       stockActual: 20,  stockMinimo: 5,   costo: 6800 },
  { id: 'i26', nombre: 'Mantequilla',        categoria: 'Lácteos',    unidad: 'kg',       stockActual: 12,  stockMinimo: 3,   costo: 8200 },
  { id: 'i27', nombre: 'Leche',              categoria: 'Lácteos',    unidad: 'litros',   stockActual: 35,  stockMinimo: 8,   costo: 1100 },
  { id: 'i28', nombre: 'Crema',              categoria: 'Lácteos',    unidad: 'kg',       stockActual: 10,  stockMinimo: 3,   costo: 4500 },
  { id: 'i29', nombre: 'Huevo',              categoria: 'Abarrotes',  unidad: 'unidades', stockActual: 800, stockMinimo: 150, costo: 220 },
  { id: 'i30', nombre: 'Mayonesa',           categoria: 'Abarrotes',  unidad: 'kg',       stockActual: 25,  stockMinimo: 6,   costo: 3500 },
  { id: 'i31', nombre: 'Mostaza',            categoria: 'Abarrotes',  unidad: 'kg',       stockActual: 8,   stockMinimo: 2,   costo: 3200 },
  { id: 'i32', nombre: 'Ketchup',            categoria: 'Abarrotes',  unidad: 'kg',       stockActual: 12,  stockMinimo: 3,   costo: 2800 },
  { id: 'i33', nombre: 'Aceite',             categoria: 'Abarrotes',  unidad: 'litros',   stockActual: 60,  stockMinimo: 15,  costo: 2800 },
  { id: 'i34', nombre: 'Sal',                categoria: 'Abarrotes',  unidad: 'kg',       stockActual: 15,  stockMinimo: 3,   costo: 600 },
  { id: 'i35', nombre: 'Pimienta',           categoria: 'Abarrotes',  unidad: 'kg',       stockActual: 4,   stockMinimo: 1,   costo: 4500 },
  { id: 'i36', nombre: 'Arroz',              categoria: 'Abarrotes',  unidad: 'kg',       stockActual: 50,  stockMinimo: 10,  costo: 1400 },
  { id: 'i37', nombre: 'Pasta',              categoria: 'Abarrotes',  unidad: 'kg',       stockActual: 30,  stockMinimo: 8,   costo: 1200 },
  { id: 'i38', nombre: 'Coca-Cola 350ml',    categoria: 'Bebestibles', unidad: 'unidades', stockActual: 480, stockMinimo: 100, costo: 700 },
  { id: 'i39', nombre: 'Coca-Cola Zero',     categoria: 'Bebestibles', unidad: 'unidades', stockActual: 360, stockMinimo: 80,  costo: 700 },
  { id: 'i40', nombre: 'Fanta',              categoria: 'Bebestibles', unidad: 'unidades', stockActual: 240, stockMinimo: 60,  costo: 700 },
  { id: 'i41', nombre: 'Sprite',             categoria: 'Bebestibles', unidad: 'unidades', stockActual: 240, stockMinimo: 60,  costo: 700 },
  { id: 'i42', nombre: 'Agua mineral',       categoria: 'Bebestibles', unidad: 'unidades', stockActual: 180, stockMinimo: 40,  costo: 500 },
  { id: 'i43', nombre: 'Schop ½ barril',     categoria: 'Bebestibles', unidad: 'litros',   stockActual: 250, stockMinimo: 50,  costo: 1800 },
  { id: 'i44', nombre: 'Pisco',              categoria: 'Licores',    unidad: 'litros',   stockActual: 20,  stockMinimo: 5,   costo: 9500 },
  { id: 'i45', nombre: 'Vino tinto',         categoria: 'Licores',    unidad: 'unidades', stockActual: 120, stockMinimo: 25,  costo: 3800 },
  { id: 'i46', nombre: 'Vino blanco',        categoria: 'Licores',    unidad: 'unidades', stockActual: 90,  stockMinimo: 20,  costo: 3500 },
  { id: 'i47', nombre: 'Helado vainilla',    categoria: 'Helados',    unidad: 'kg',       stockActual: 25,  stockMinimo: 5,   costo: 4200 },
  { id: 'i48', nombre: 'Helado chocolate',   categoria: 'Helados',    unidad: 'kg',       stockActual: 25,  stockMinimo: 5,   costo: 4200 },
  { id: 'i49', nombre: 'Manjar',             categoria: 'Abarrotes',  unidad: 'kg',       stockActual: 15,  stockMinimo: 4,   costo: 3800 },
  { id: 'i50', nombre: 'Café molido',        categoria: 'Abarrotes',  unidad: 'kg',       stockActual: 20,  stockMinimo: 4,   costo: 8500 },
];

const RECETAS = [
  { id: 696, name: 'Lomo a lo pobre',          price: 8990,  ing: [['i05',0.25],['i15',0.25],['i16',0.10],['i29',2],['i33',0.08]] },
  { id: 658, name: 'Pollo a lo pobre',         price: 8990,  ing: [['i06',0.30],['i15',0.25],['i16',0.10],['i29',2],['i33',0.08]] },
  { id: 444, name: 'Bife a lo pobre',          price: 8990,  ing: [['i07',0.25],['i15',0.25],['i16',0.10],['i29',2],['i33',0.08]] },
  { id: 435, name: 'Chorrillana doble',        price: 15000, ing: [['i07',0.40],['i15',0.50],['i16',0.20],['i29',3],['i33',0.12]] },
  { id: 709, name: 'Reineta',                  price: 8000,  ing: [['i13',0.30],['i15',0.20],['i17',0.10],['i33',0.06]] },
  { id: 450, name: 'Cazuela de Vacuno',        price: 6900,  ing: [['i07',0.25],['i23',0.10],['i24',0.10],['i22',0.05],['i36',0.08]] },
  { id: 455, name: 'Menú del día',             price: 6500,  ing: [['i06',0.20],['i36',0.12],['i17',0.10],['i33',0.04]] },
  { id: 494, name: 'Botella Coca-Cola 350 ml', price: 2000,  ing: [['i38',1]] },
  { id: 495, name: 'Botella Coca-Cola Zero',   price: 2000,  ing: [['i39',1]] },
  { id: 497, name: 'Botella Fanta 350 ml',     price: 2000,  ing: [['i40',1]] },
  { id: 500, name: 'Botella Sprite 350 ml',    price: 2000,  ing: [['i41',1]] },
  { id: 481, name: 'Agua mineral 350 ml',      price: 2000,  ing: [['i42',1]] },
  { id: 628, name: 'Schop 1/2',                price: 4000,  ing: [['i43',0.50]] },
  { id: 622, name: 'Terremoto',                price: 3500,  ing: [['i46',0.20],['i44',0.05],['i47',0.10]] },
  { id: 530, name: 'Vino ¾ misiones',          price: 7500,  ing: [['i45',0.75]] },
  { id: 613, name: 'Danky Premium',            price: 2300,  ing: [['i47',0.10],['i48',0.05],['i49',0.04]] },
  { id: 503, name: 'Café solo',                price: 1600,  ing: [['i50',0.012],['i27',0.05]] },
];

const GARZONES = ['Sandra Flores','Esmeralda Guzman','Pia Gonzales','Francheska Izaquita','Catalina Verdejo','Barbara Aguirre'];

const pickItems = (n) => {
  const out = [];
  const platos = RECETAS.filter(r => r.price >= 6000);
  const bebidas = RECETAS.filter(r => r.price < 6000);
  // Distribución realista: ~60% platos, ~40% bebidas/postres, agrupando misma persona pide bebidas iguales
  for (let i = 0; i < n; i++) {
    const r = i < Math.ceil(n * 0.55)
      ? platos[Math.floor(Math.random() * platos.length)]
      : bebidas[Math.floor(Math.random() * bebidas.length)];
    const nota = Math.random() < 0.12 ? 'Bien cocido · Sin cebolla' : Math.random() < 0.08 ? 'Aparte' : undefined;
    out.push({ id: r.id, name: r.name, price: r.price, sub: 'Sim', tempId: Date.now() + Math.random() * 1000, status: 'sent', nota });
  }
  return out;
};

const cobrarTicket = async (mesa, items, waiter, fecha, horaOffset) => {
  const tables = await req('/api/tables');
  const orderId = Math.random().toString(36).substring(2, 10).toUpperCase();
  const table = {
    items, startTime: Date.now() - Math.floor(Math.random() * 30) * 60 * 1000,
    waiter, pax: 1 + Math.floor(Math.random() * 6),
    orderId, status: 'cocinando',
  };
  await req('/api/tables', { method: 'POST', body: JSON.stringify({ ...tables, [mesa]: table }) });

  const productos = await req('/api/inventory/products');
  const recetas = await req('/api/recipes');
  let fc = 0;
  const ops = [];
  for (const sold of items) {
    const r = recetas[String(sold.id)];
    if (!r) continue;
    for (const ing of r) {
      const p = productos.find(pp => pp.id === ing.productId);
      if (!p) continue;
      fc += p.costo * ing.cantidad;
      ops.push(
        req('/api/inventory/products', { method: 'PATCH', body: JSON.stringify({ id: ing.productId, stockDelta: -ing.cantidad }) }),
        req('/api/inventory/movements', { method: 'POST', body: JSON.stringify({
          tipo: 'consumo', productoId: p.id, productoNombre: p.nombre,
          cantidad: ing.cantidad, costoTotal: p.costo * ing.cantidad, motivo: `Mesa ${mesa} · ${orderId}`,
        })})
      );
    }
  }
  await Promise.all(ops);

  const metodos = ['efectivo','tarjeta','transferencia'];
  const metodo = metodos[Math.floor(Math.random() * metodos.length)];
  const tipPct = [0, 10, 10, 10, 10, 15, 15][Math.floor(Math.random() * 7)];
  const sub = items.reduce((s, i) => s + i.price, 0);
  const tip = Math.round(sub * tipPct / 100);
  const total = sub + tip;
  const hora = `${String(11 + (horaOffset % 12)).padStart(2,'0')}:${String(Math.floor(Math.random() * 60)).padStart(2,'0')}`;

  await req('/api/history', { method: 'POST', body: JSON.stringify({
    mesa, waiter, orderId, items,
    subtotal: sub, tip, total,
    foodCost: Math.round(fc), ganancia: Math.round(sub - fc),
    metodoPago: metodo, propinaPct: tipPct,
    hora, fecha,
  })});

  // Liberar mesa
  const cur = await req('/api/tables');
  const rest = { ...cur }; delete rest[mesa];
  await req('/api/tables', { method: 'POST', body: JSON.stringify(rest) });

  await req('/api/activity', { method: 'POST', body: JSON.stringify({ action: 'checkout', detail: `M${mesa} · $${total.toLocaleString('es-CL')}` }) });

  return total;
};

// ─── REABASTECER PRODUCTOS ────────────────────────────────────────────────────
const reabastecer = async (factor = 0.5) => {
  const ps = await req('/api/inventory/products');
  for (const p of ps) {
    if (p.stockActual < p.stockMinimo * 1.5) {
      const restockAmt = Math.ceil(p.stockMinimo * 3 * factor);
      await req('/api/inventory/products', { method: 'PATCH', body: JSON.stringify({ id: p.id, stockDelta: restockAmt }) });
      await req('/api/inventory/movements', { method: 'POST', body: JSON.stringify({
        tipo: 'compra', productoId: p.id, productoNombre: p.nombre,
        cantidad: restockAmt, costoTotal: p.costo * restockAmt, motivo: 'Reabastecimiento semanal',
      })});
    }
  }
};

// ─── MAIN ─────────────────────────────────────────────────────────────────────
async function main() {
  console.log('\n╔════════════════════════════════════════════════════════════════╗');
  console.log('║       MEGA STRESS TEST · 30 DÍAS DE OPERACIÓN INTENSA          ║');
  console.log('║   50 productos · 17 recetas · ~600 tickets · ~7000 movs       ║');
  console.log('╚════════════════════════════════════════════════════════════════╝\n');

  // Cargar inventario
  console.log('▸ Fase 1: Inventario inicial (50 productos)\n');
  const t1 = Date.now();
  await Promise.all(INVENTARIO.map(p => req('/api/inventory/products', { method: 'POST', body: JSON.stringify(p) })));
  log('  ✓', `${INVENTARIO.length} productos en ${Date.now() - t1}ms`);

  // Cargar recetas
  console.log('\n▸ Fase 2: Recetas (17)\n');
  const t2 = Date.now();
  await Promise.all(RECETAS.map(r =>
    req('/api/recipes', { method: 'PUT', body: JSON.stringify({
      menuItemId: r.id,
      recipe: r.ing.map(([productId, cantidad]) => ({ productId, cantidad })),
    })})
  ));
  log('  ✓', `${RECETAS.length} recetas en ${Date.now() - t2}ms`);

  // 30 días de operación
  console.log('\n▸ Fase 3: Operación día tras día (30 días)\n');
  const hoy = new Date();
  let totalTickets = 0, totalVentas = 0, errores = 0;
  const tFase3 = Date.now();

  for (let dayOffset = 29; dayOffset >= 0; dayOffset--) {
    const d = new Date(hoy);
    d.setDate(d.getDate() - dayOffset);
    const fecha = d.toLocaleDateString('es-CL');
    const dow = d.getDay(); // 0=domingo
    // Días pico viernes/sábado, menos domingo
    const baseTickets = dow === 5 || dow === 6 ? 28 : dow === 0 ? 12 : 20;
    const ticketsDia = baseTickets + Math.floor(Math.random() * 6);

    const td = Date.now();
    let ventasDia = 0;

    // Tickets en lotes paralelos de 5
    const lotes = [];
    for (let i = 0; i < ticketsDia; i++) {
      const mesa = String((i % 18) + 1);
      const items = pickItems(2 + Math.floor(Math.random() * 5));
      const garzon = GARZONES[Math.floor(Math.random() * GARZONES.length)];
      lotes.push(
        cobrarTicket(mesa, items, garzon, fecha, i % 12)
          .then(t => { ventasDia += t; })
          .catch(() => { errores++; })
      );
      if (lotes.length === 5 || i === ticketsDia - 1) {
        await Promise.all(lotes);
        lotes.length = 0;
      }
    }
    totalTickets += ticketsDia;
    totalVentas += ventasDia;

    // Reabastecimiento semanal (cada 7 días)
    if (dayOffset > 0 && dayOffset % 7 === 0) {
      await reabastecer(0.6);
      log('  ↻', `${fecha} reabastecimiento semanal`);
    }

    const tps = ((Date.now() - td) / 1000).toFixed(1);
    log('  ✓', `${fecha} (${['D','L','M','M','J','V','S'][dow]}) → ${ticketsDia} tickets · $${ventasDia.toLocaleString('es-CL').padStart(9)} · ${tps}s`);
  }
  log('\n→', `30 días · ${totalTickets} tickets · $${totalVentas.toLocaleString('es-CL')} · ${errores} errores · ${((Date.now() - tFase3) / 1000).toFixed(1)}s`);

  // Mermas
  console.log('\n▸ Fase 4: Mermas y eventos especiales\n');
  for (let i = 0; i < 8; i++) {
    const ps = await req('/api/inventory/products');
    const p = ps[Math.floor(Math.random() * ps.length)];
    const cantidad = Math.round((p.stockActual * 0.02) * 100) / 100;
    if (cantidad <= 0) continue;
    await req('/api/inventory/products', { method: 'PATCH', body: JSON.stringify({ id: p.id, stockDelta: -cantidad }) });
    await req('/api/inventory/movements', { method: 'POST', body: JSON.stringify({
      tipo: 'merma', productoId: p.id, productoNombre: p.nombre,
      cantidad, costoTotal: p.costo * cantidad, motivo: 'Vencido',
    })});
  }
  log('  ✓', '8 mermas registradas');

  // Concurrencia EXTREMA: 50 cobros paralelos
  console.log('\n▸ Fase 5: Concurrencia EXTREMA — 50 cobros paralelos\n');
  const tc = Date.now();
  const burst = [];
  const fechaH = hoy.toLocaleDateString('es-CL');
  for (let i = 0; i < 50; i++) {
    burst.push(
      cobrarTicket(String((i % 18) + 1), pickItems(2 + (i % 3)), GARZONES[i % GARZONES.length], fechaH, i % 12)
        .catch(() => { errores++; })
    );
  }
  await Promise.all(burst);
  log('  ✓', `50 cobros en ${((Date.now() - tc) / 1000).toFixed(1)}s — ${errores} errores acumulados`);

  // Validación final
  console.log('\n▸ Fase 6: Validación de integridad\n');
  const histF = await req('/api/history');
  const invF = await req('/api/inventory/products');
  const movsF = await req('/api/inventory/movements');
  const actsF = await req('/api/activity');

  const sumBruto = histF.reduce((s, h) => s + h.total, 0);
  const sumSub = histF.reduce((s, h) => s + (h.subtotal || h.total), 0);
  const sumFc = histF.reduce((s, h) => s + (h.foodCost || 0), 0);
  const sumGan = histF.reduce((s, h) => s + (h.ganancia || 0), 0);
  const sumPropina = histF.reduce((s, h) => s + (h.tip || 0), 0);

  const consumos = movsF.filter(m => m.tipo === 'consumo');
  const mermas = movsF.filter(m => m.tipo === 'merma');
  const compras = movsF.filter(m => m.tipo === 'compra');
  const sumConsumos = consumos.reduce((s, m) => s + (m.costoTotal || 0), 0);
  const sumMermas = mermas.reduce((s, m) => s + (m.costoTotal || 0), 0);
  const sumCompras = compras.reduce((s, m) => s + (m.costoTotal || 0), 0);

  const criticos = invF.filter(p => p.stockActual <= p.stockMinimo);
  const sinStock = invF.filter(p => p.stockActual <= 0);

  // IDs únicos check (causa del bug original)
  const ids = histF.map(h => h.id);
  const idsUnicos = new Set(ids).size;
  const idsCols = ids.length - idsUnicos;

  // Top
  const counts = {};
  histF.forEach(h => (h.items || []).forEach(it => {
    counts[it.name] = (counts[it.name] || 0) + 1;
  }));
  const top10 = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 10);

  // Por día (heatmap data)
  const porDia = {};
  histF.forEach(h => { porDia[h.fecha] = (porDia[h.fecha] || 0) + h.total; });

  // Por garzón
  const porG = {};
  histF.forEach(h => {
    porG[h.waiter] ??= { total: 0, mesas: 0 };
    porG[h.waiter].total += h.subtotal || h.total;
    porG[h.waiter].mesas += 1;
  });

  // Por método
  const porMet = {};
  histF.forEach(h => { porMet[h.metodoPago] = (porMet[h.metodoPago] || 0) + h.total; });

  const tFinal = (Date.now() - t0) / 1000;
  const margen = sumSub > 0 ? (sumGan / sumSub) * 100 : 0;

  console.log('  ╔══════════════════════════════════════════════════════════════╗');
  console.log('  ║                  RESULTADOS DEL MEGA TEST                    ║');
  console.log('  ╠══════════════════════════════════════════════════════════════╣');
  console.log(`  ║ Tiempo total:               ${tFinal.toFixed(1).padStart(10)}s              ║`);
  console.log(`  ║ Tickets cobrados:           ${String(histF.length).padStart(10)}                ║`);
  console.log(`  ║ Movimientos inventario:     ${String(movsF.length).padStart(10)}                ║`);
  console.log(`  ║ Eventos audit log:          ${String(actsF.length).padStart(10)}                ║`);
  console.log(`  ║ Tickets/segundo (avg):      ${(histF.length / tFinal).toFixed(2).padStart(10)}                ║`);
  console.log(`  ║ Errores acumulados:         ${String(errores).padStart(10)}                ║`);
  console.log(`  ║ IDs duplicados:             ${String(idsCols).padStart(10)}                ║`);
  console.log('  ╠══════════════════════════════════════════════════════════════╣');
  console.log(`  ║ VENTAS BRUTAS:              $${sumBruto.toLocaleString('es-CL').padStart(11)}              ║`);
  console.log(`  ║ VENTAS NETAS (sin tip):     $${sumSub.toLocaleString('es-CL').padStart(11)}              ║`);
  console.log(`  ║ FOOD COST:                  $${sumFc.toLocaleString('es-CL').padStart(11)}              ║`);
  console.log(`  ║ GANANCIA NETA:              $${sumGan.toLocaleString('es-CL').padStart(11)}              ║`);
  console.log(`  ║ PROPINAS GENERADAS:         $${sumPropina.toLocaleString('es-CL').padStart(11)}              ║`);
  console.log(`  ║ MARGEN PROMEDIO:                 ${margen.toFixed(1).padStart(6)}%                 ║`);
  console.log(`  ║ COMPRAS (reabasto):         $${Math.round(sumCompras).toLocaleString('es-CL').padStart(11)}              ║`);
  console.log(`  ║ MERMAS:                     $${Math.round(sumMermas).toLocaleString('es-CL').padStart(11)}              ║`);
  console.log('  ╚══════════════════════════════════════════════════════════════╝\n');

  console.log(`  Validación integridad:`);
  log('  ✓', `food cost ($${sumFc.toLocaleString('es-CL')}) ≈ consumos ($${Math.round(sumConsumos).toLocaleString('es-CL')})`);
  const diffFc = Math.abs(sumFc - sumConsumos);
  log(diffFc < sumFc * 0.02 ? '  ✓' : '  ✗', `Diferencia: $${diffFc.toLocaleString('es-CL')} (< 2% tolerable)`);
  log(idsCols === 0 ? '  ✓' : '  ✗', `IDs únicos: ${idsUnicos}/${ids.length}`);
  log(errores === 0 ? '  ✓' : '  ⚠', `Errores: ${errores}`);

  console.log(`\n  Stock crítico actual: ${criticos.length} producto(s) (${sinStock.length} en cero)\n`);
  criticos.slice(0, 8).forEach(p => {
    const sin = p.stockActual <= 0;
    console.log(`     ${sin ? '❌' : '⚠️'} ${p.nombre.padEnd(22)} ${String(p.stockActual).padStart(7)} ${p.unidad} (mín ${p.stockMinimo})`);
  });
  if (criticos.length > 8) console.log(`     ... + ${criticos.length - 8} más`);

  console.log(`\n  Top 10 productos más vendidos:`);
  top10.forEach(([n, q], i) => console.log(`     ${String(i+1).padStart(2)}. ${n.padEnd(28)} ${String(q).padStart(4)}× ventas`));

  console.log(`\n  Métodos de pago:`);
  Object.entries(porMet).sort((a,b) => b[1] - a[1]).forEach(([m, t]) => {
    const pct = (t / sumBruto * 100).toFixed(1);
    console.log(`     · ${m.padEnd(14)} $${t.toLocaleString('es-CL').padStart(10)}  (${pct}%)`);
  });

  console.log(`\n  Garzones (ranking):`);
  Object.entries(porG).sort((a, b) => b[1].total - a[1].total).forEach(([n, d]) =>
    console.log(`     · ${n.padEnd(22)} ${String(d.mesas).padStart(3)} mesas · $${Math.round(d.total).toLocaleString('es-CL')}`)
  );

  console.log(`\n  Ventas por día (últimos 10):`);
  const fechas = Object.keys(porDia).sort((a, b) => {
    const pa = a.split('/').map(Number); const pb = b.split('/').map(Number);
    return new Date(pa[2], pa[1]-1, pa[0]) - new Date(pb[2], pb[1]-1, pb[0]);
  });
  const lastFechas = fechas.slice(-10);
  const max = Math.max(...lastFechas.map(f => porDia[f]));
  lastFechas.forEach(f => {
    const bar = '█'.repeat(Math.round((porDia[f] / max) * 26));
    console.log(`     ${f}  ${bar.padEnd(28)} $${porDia[f].toLocaleString('es-CL')}`);
  });

  console.log('\n╔════════════════════════════════════════════════════════════════╗');
  console.log('║                  ✅ MEGA STRESS TEST FINALIZADO                ║');
  console.log('╚════════════════════════════════════════════════════════════════╝\n');
}

main().catch(err => {
  console.error('\n❌ FATAL:', err.message, '\n');
  console.error(err.stack);
  process.exit(1);
});
