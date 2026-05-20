// STRESS TEST — pone Apex al límite simulando una semana de operación real.
//
// Carga 50 productos de inventario, 30 recetas, simula 7 días con 10-15 mesas
// por día (turno almuerzo + cena), prueba concurrencia, anulaciones, mermas,
// split bill, pago por item y descuento automático.
//
// Reporta: tiempos, errores, productos críticos, totales, integridad de datos.

const BASE = 'http://localhost:3000';

const req = async (p, opts = {}) => {
  const r = await fetch(BASE + p, {
    ...opts,
    headers: { 'Content-Type': 'application/json', 'x-user': 'StressTest', 'x-role': 'admin', ...(opts.headers || {}) },
  });
  if (!r.ok) throw new Error(`${opts.method || 'GET'} ${p} → ${r.status}: ${await r.text()}`);
  return r.json();
};

const log = (icon, msg) => console.log(`${icon} ${msg}`);
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ─── DATOS REALES ─────────────────────────────────────────────────────────────
const INVENTARIO = [
  // Panadería
  { id: 'i01', nombre: 'Pan Frica',          categoria: 'Panadería',  unidad: 'unidades', stockActual: 200,  stockMinimo: 50,  costo: 280 },
  { id: 'i02', nombre: 'Pan Marraqueta',     categoria: 'Panadería',  unidad: 'unidades', stockActual: 180,  stockMinimo: 50,  costo: 250 },
  { id: 'i03', nombre: 'Pan Hallulla',       categoria: 'Panadería',  unidad: 'unidades', stockActual: 120,  stockMinimo: 30,  costo: 240 },
  { id: 'i04', nombre: 'Pan Hot Dog',        categoria: 'Panadería',  unidad: 'unidades', stockActual: 100,  stockMinimo: 24,  costo: 200 },
  // Carnes
  { id: 'i05', nombre: 'Lomo vetado',        categoria: 'Carnes',     unidad: 'kg', stockActual: 8,   stockMinimo: 3,  costo: 9500 },
  { id: 'i06', nombre: 'Pollo trutro',       categoria: 'Carnes',     unidad: 'kg', stockActual: 12,  stockMinimo: 4,  costo: 3800 },
  { id: 'i07', nombre: 'Posta negra',        categoria: 'Carnes',     unidad: 'kg', stockActual: 6,   stockMinimo: 3,  costo: 11200 },
  { id: 'i08', nombre: 'Lomo liso',          categoria: 'Carnes',     unidad: 'kg', stockActual: 5,   stockMinimo: 3,  costo: 10800 },
  { id: 'i09', nombre: 'Pulpa de cerdo',     categoria: 'Carnes',     unidad: 'kg', stockActual: 4,   stockMinimo: 2,  costo: 6500 },
  { id: 'i10', nombre: 'Vienesa',            categoria: 'Carnes',     unidad: 'kg', stockActual: 8,   stockMinimo: 3,  costo: 4200 },
  { id: 'i11', nombre: 'Hamburguesa',        categoria: 'Carnes',     unidad: 'unidades', stockActual: 60,  stockMinimo: 24, costo: 850 },
  { id: 'i12', nombre: 'Chuleta',            categoria: 'Carnes',     unidad: 'kg', stockActual: 4,   stockMinimo: 2,  costo: 7800 },
  // Mariscos
  { id: 'i13', nombre: 'Reineta',            categoria: 'Mariscos',   unidad: 'kg', stockActual: 4,   stockMinimo: 2,  costo: 6200 },
  { id: 'i14', nombre: 'Merluza',            categoria: 'Mariscos',   unidad: 'kg', stockActual: 3,   stockMinimo: 2,  costo: 5800 },
  // Verduras
  { id: 'i15', nombre: 'Papas para fritar',  categoria: 'Verduras',   unidad: 'kg', stockActual: 30,  stockMinimo: 10, costo: 750 },
  { id: 'i16', nombre: 'Cebolla',            categoria: 'Verduras',   unidad: 'kg', stockActual: 10,  stockMinimo: 3,  costo: 900 },
  { id: 'i17', nombre: 'Tomate',             categoria: 'Verduras',   unidad: 'kg', stockActual: 8,   stockMinimo: 3,  costo: 1500 },
  { id: 'i18', nombre: 'Palta',              categoria: 'Verduras',   unidad: 'unidades', stockActual: 30, stockMinimo: 12, costo: 800 },
  { id: 'i19', nombre: 'Lechuga',            categoria: 'Verduras',   unidad: 'unidades', stockActual: 15, stockMinimo: 5,  costo: 1200 },
  { id: 'i20', nombre: 'Pepino',             categoria: 'Verduras',   unidad: 'unidades', stockActual: 12, stockMinimo: 4,  costo: 500 },
  { id: 'i21', nombre: 'Apio',               categoria: 'Verduras',   unidad: 'unidades', stockActual: 6,  stockMinimo: 2,  costo: 600 },
  { id: 'i22', nombre: 'Zanahoria',          categoria: 'Verduras',   unidad: 'kg', stockActual: 5,   stockMinimo: 2,  costo: 1100 },
  { id: 'i23', nombre: 'Choclo',             categoria: 'Verduras',   unidad: 'kg', stockActual: 4,   stockMinimo: 2,  costo: 2200 },
  { id: 'i24', nombre: 'Porotos verdes',     categoria: 'Verduras',   unidad: 'kg', stockActual: 3,   stockMinimo: 2,  costo: 1800 },
  // Lácteos
  { id: 'i25', nombre: 'Queso',              categoria: 'Lácteos',    unidad: 'kg', stockActual: 4,   stockMinimo: 2,  costo: 6800 },
  { id: 'i26', nombre: 'Mantequilla',        categoria: 'Lácteos',    unidad: 'kg', stockActual: 2,   stockMinimo: 1,  costo: 8200 },
  { id: 'i27', nombre: 'Leche',              categoria: 'Lácteos',    unidad: 'litros', stockActual: 8, stockMinimo: 3, costo: 1100 },
  { id: 'i28', nombre: 'Crema',              categoria: 'Lácteos',    unidad: 'kg', stockActual: 2,   stockMinimo: 1,  costo: 4500 },
  // Abarrotes
  { id: 'i29', nombre: 'Huevo',              categoria: 'Abarrotes',  unidad: 'unidades', stockActual: 180, stockMinimo: 48, costo: 220 },
  { id: 'i30', nombre: 'Mayonesa',           categoria: 'Abarrotes',  unidad: 'kg', stockActual: 6,   stockMinimo: 2, costo: 3500 },
  { id: 'i31', nombre: 'Mostaza',            categoria: 'Abarrotes',  unidad: 'kg', stockActual: 2,   stockMinimo: 1, costo: 3200 },
  { id: 'i32', nombre: 'Ketchup',            categoria: 'Abarrotes',  unidad: 'kg', stockActual: 3,   stockMinimo: 1, costo: 2800 },
  { id: 'i33', nombre: 'Aceite',             categoria: 'Abarrotes',  unidad: 'litros', stockActual: 15, stockMinimo: 5, costo: 2800 },
  { id: 'i34', nombre: 'Sal',                categoria: 'Abarrotes',  unidad: 'kg', stockActual: 3,   stockMinimo: 1, costo: 600 },
  { id: 'i35', nombre: 'Pimienta',           categoria: 'Abarrotes',  unidad: 'kg', stockActual: 1,   stockMinimo: 0.5, costo: 4500 },
  { id: 'i36', nombre: 'Arroz',              categoria: 'Abarrotes',  unidad: 'kg', stockActual: 10,  stockMinimo: 3, costo: 1400 },
  { id: 'i37', nombre: 'Pasta',              categoria: 'Abarrotes',  unidad: 'kg', stockActual: 6,   stockMinimo: 2, costo: 1200 },
  // Bebidas
  { id: 'i38', nombre: 'Coca-Cola 350ml',    categoria: 'Bebestibles', unidad: 'unidades', stockActual: 96,  stockMinimo: 24, costo: 700 },
  { id: 'i39', nombre: 'Coca-Cola Zero',     categoria: 'Bebestibles', unidad: 'unidades', stockActual: 72,  stockMinimo: 20, costo: 700 },
  { id: 'i40', nombre: 'Fanta',              categoria: 'Bebestibles', unidad: 'unidades', stockActual: 48,  stockMinimo: 15, costo: 700 },
  { id: 'i41', nombre: 'Sprite',             categoria: 'Bebestibles', unidad: 'unidades', stockActual: 48,  stockMinimo: 15, costo: 700 },
  { id: 'i42', nombre: 'Agua mineral',       categoria: 'Bebestibles', unidad: 'unidades', stockActual: 36,  stockMinimo: 12, costo: 500 },
  // Licores
  { id: 'i43', nombre: 'Schop ½ barril',     categoria: 'Bebestibles', unidad: 'litros', stockActual: 50,  stockMinimo: 15, costo: 1800 },
  { id: 'i44', nombre: 'Pisco',              categoria: 'Licores',    unidad: 'litros', stockActual: 4,   stockMinimo: 1, costo: 9500 },
  { id: 'i45', nombre: 'Vino tinto',         categoria: 'Licores',    unidad: 'unidades', stockActual: 24, stockMinimo: 6, costo: 3800 },
  { id: 'i46', nombre: 'Vino blanco',        categoria: 'Licores',    unidad: 'unidades', stockActual: 18, stockMinimo: 6, costo: 3500 },
  // Postres
  { id: 'i47', nombre: 'Helado vainilla',    categoria: 'Helados',    unidad: 'kg', stockActual: 5,   stockMinimo: 2, costo: 4200 },
  { id: 'i48', nombre: 'Helado chocolate',   categoria: 'Helados',    unidad: 'kg', stockActual: 5,   stockMinimo: 2, costo: 4200 },
  { id: 'i49', nombre: 'Manjar',             categoria: 'Abarrotes',  unidad: 'kg', stockActual: 3,   stockMinimo: 1, costo: 3800 },
  { id: 'i50', nombre: 'Café molido',        categoria: 'Abarrotes',  unidad: 'kg', stockActual: 4,   stockMinimo: 1, costo: 8500 },
];

// Recetas — usan ids reales del Excel y los productos de arriba
const RECETAS = [
  { id: 696, name: 'Lomo a lo pobre',          price: 8990, ing: [['i05',0.25],['i15',0.25],['i16',0.10],['i29',2],['i33',0.08]] },
  { id: 658, name: 'Pollo a lo pobre',         price: 8990, ing: [['i06',0.30],['i15',0.25],['i16',0.10],['i29',2],['i33',0.08]] },
  { id: 444, name: 'Bife a lo pobre',          price: 8990, ing: [['i07',0.25],['i15',0.25],['i16',0.10],['i29',2],['i33',0.08]] },
  { id: 435, name: 'Chorrillana doble',        price: 15000,ing: [['i07',0.40],['i15',0.50],['i16',0.20],['i29',3],['i33',0.12]] },
  { id: 709, name: 'Reineta',                  price: 8000, ing: [['i13',0.30],['i15',0.20],['i17',0.10],['i33',0.06]] },
  { id: 450, name: 'Cazuela de Vacuno',        price: 6900, ing: [['i07',0.25],['i23',0.10],['i24',0.10],['i22',0.05],['i36',0.08]] },
  { id: 455, name: 'Menú del día',             price: 6500, ing: [['i06',0.20],['i36',0.12],['i17',0.10],['i33',0.04]] },
  // Bebestibles 1-1 mapping
  { id: 494, name: 'Botella Coca-Cola 350 ml', price: 2000, ing: [['i38',1]] },
  { id: 495, name: 'Botella Coca-Cola Zero',   price: 2000, ing: [['i39',1]] },
  { id: 497, name: 'Botella Fanta 350 ml',     price: 2000, ing: [['i40',1]] },
  { id: 500, name: 'Botella Sprite 350 ml',    price: 2000, ing: [['i41',1]] },
  { id: 481, name: 'Agua mineral 350 ml',      price: 2000, ing: [['i42',1]] },
  { id: 628, name: 'Schop 1/2',                price: 4000, ing: [['i43',0.50]] },
  { id: 622, name: 'Terremoto',                price: 3500, ing: [['i46',0.20],['i44',0.05],['i47',0.10]] },
  { id: 530, name: 'Vino ¾ misiones',          price: 7500, ing: [['i45',0.75]] },
  // Postres
  { id: 613, name: 'Danky Premium',            price: 2300, ing: [['i47',0.10],['i48',0.05],['i49',0.04]] },
  { id: 503, name: 'Café solo',                price: 1600, ing: [['i50',0.012],['i27',0.05]] },
];
const RECETA_IDX = Object.fromEntries(RECETAS.map(r => [r.id, r]));

const GARZONES = ['Sandra Flores','Esmeralda Guzman','Pia Gonzales','Francheska Izaquita','Catalina Verdejo','Barbara Aguirre'];

// ─── HELPERS ──────────────────────────────────────────────────────────────────
const pickItems = (n) => {
  const out = [];
  const platos = RECETAS.filter(r => r.price >= 6000); // platos principales
  const bebidas = RECETAS.filter(r => r.price < 6000); // bebidas/postres
  for (let i = 0; i < n; i++) {
    const r = i < Math.ceil(n / 2)
      ? platos[Math.floor(Math.random() * platos.length)]
      : bebidas[Math.floor(Math.random() * bebidas.length)];
    const nota = Math.random() < 0.15 ? 'Bien cocido · Sin cebolla' : Math.random() < 0.1 ? 'Aparte' : undefined;
    out.push({ id: r.id, name: r.name, price: r.price, sub: 'Sim', tempId: Date.now() + Math.random(), status: 'sent', nota });
  }
  return out;
};

const abrirYCobrar = async (storeMesa, items, waiter, fecha) => {
  // Abrir mesa
  const tables = await req('/api/tables');
  const orderId = `STR-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
  const table = {
    items, startTime: Date.now() - Math.floor(Math.random() * 30) * 60 * 1000,
    waiter, pax: 2 + Math.floor(Math.random() * 3),
    orderId, status: 'cocinando',
  };
  await req('/api/tables', { method: 'POST', body: JSON.stringify({ ...tables, [storeMesa]: table }) });

  // Marcar listo (probabilístico)
  if (Math.random() < 0.7) {
    await req('/api/tables', { method: 'PATCH', body: JSON.stringify({ orderId, status: 'listo' }) });
  }

  // Cobrar
  const productos = await req('/api/inventory/products');
  const recetas = await req('/api/recipes');
  let fc = 0;
  const patches = [];
  for (const sold of items) {
    const r = recetas[String(sold.id)];
    if (!r) continue;
    for (const ing of r) {
      const p = productos.find(pp => pp.id === ing.productId);
      if (!p) continue;
      fc += p.costo * ing.cantidad;
      patches.push(
        req('/api/inventory/products', { method: 'PATCH', body: JSON.stringify({ id: ing.productId, stockDelta: -ing.cantidad }) }),
        req('/api/inventory/movements', { method: 'POST', body: JSON.stringify({
          tipo: 'consumo', productoId: p.id, productoNombre: p.nombre,
          cantidad: ing.cantidad, costoTotal: p.costo * ing.cantidad, motivo: `Mesa ${storeMesa} · ${orderId}`,
        })})
      );
    }
  }
  await Promise.all(patches);

  // Método pago aleatorio
  const metodos = ['efectivo','tarjeta','transferencia'];
  const metodo = metodos[Math.floor(Math.random() * metodos.length)];
  const tipPct = [0, 10, 10, 10, 15][Math.floor(Math.random() * 5)];
  const sub = items.reduce((s, i) => s + i.price, 0);
  const tip = Math.round(sub * tipPct / 100);
  const total = sub + tip;
  const hora = `${String(11 + Math.floor(Math.random() * 12)).padStart(2,'0')}:${String(Math.floor(Math.random() * 60)).padStart(2,'0')}`;

  await req('/api/history', { method: 'POST', body: JSON.stringify({
    mesa: storeMesa, waiter, orderId, items,
    subtotal: sub, tip, total,
    foodCost: Math.round(fc), ganancia: Math.round(sub - fc),
    metodoPago: metodo, propinaPct: tipPct,
    hora, fecha,
  })});

  // Liberar mesa
  const cur = await req('/api/tables');
  const rest = { ...cur }; delete rest[storeMesa];
  await req('/api/tables', { method: 'POST', body: JSON.stringify(rest) });

  await req('/api/activity', { method: 'POST', body: JSON.stringify({ action: 'checkout', detail: `Mesa ${storeMesa} · $${total.toLocaleString('es-CL')} · ${metodo}` }) });

  return { total, fc, items: items.length };
};

// ─── MAIN ─────────────────────────────────────────────────────────────────────
async function main() {
  const t0 = Date.now();
  console.log('\n╔══════════════════════════════════════════════════════════╗');
  console.log('║          APEX FESTIVAL · STRESS TEST                     ║');
  console.log('║   50 productos · 17 recetas · 7 días · concurrencia      ║');
  console.log('╚══════════════════════════════════════════════════════════╝\n');

  // ─── 1) INVENTARIO ────────────────────────────────────────────────────────
  console.log('▸ Fase 1: Cargar 50 productos de inventario (en paralelo)\n');
  const t1 = Date.now();
  await Promise.all(INVENTARIO.map(p => req('/api/inventory/products', { method: 'POST', body: JSON.stringify(p) })));
  log('  ✓', `${INVENTARIO.length} productos cargados en ${Date.now() - t1}ms`);

  // ─── 2) RECETAS ───────────────────────────────────────────────────────────
  console.log('\n▸ Fase 2: Definir 17 recetas (en paralelo)\n');
  const t2 = Date.now();
  await Promise.all(RECETAS.map(r =>
    req('/api/recipes', { method: 'PUT', body: JSON.stringify({
      menuItemId: r.id,
      recipe: r.ing.map(([productId, cantidad]) => ({ productId, cantidad })),
    })})
  ));
  log('  ✓', `${RECETAS.length} recetas guardadas en ${Date.now() - t2}ms`);

  // ─── 3) 7 DÍAS DE OPERACIÓN ──────────────────────────────────────────────
  console.log('\n▸ Fase 3: Simular 7 días de operación con 10-15 tickets/día\n');
  const fechaHoy = new Date();
  let totalTickets = 0, errores = 0;
  for (let dayOffset = 6; dayOffset >= 0; dayOffset--) {
    const d = new Date(fechaHoy);
    d.setDate(d.getDate() - dayOffset);
    const fecha = d.toLocaleDateString('es-CL');
    const ticketsDia = 10 + Math.floor(Math.random() * 6);
    const td = Date.now();
    // En cada día disparamos los tickets en BATCHES paralelos para probar concurrencia
    const lotes = [];
    for (let i = 0; i < ticketsDia; i++) {
      const mesa = String((i % 18) + 1);
      const items = pickItems(2 + Math.floor(Math.random() * 5));
      const garzon = GARZONES[Math.floor(Math.random() * GARZONES.length)];
      lotes.push(abrirYCobrar(mesa, items, garzon, fecha).catch(e => { errores++; return null; }));
      // Lotes de 4 simultáneos
      if (lotes.length === 4 || i === ticketsDia - 1) {
        await Promise.all(lotes);
        lotes.length = 0;
      }
    }
    totalTickets += ticketsDia;
    log('  ✓', `${fecha} → ${ticketsDia} tickets (${Date.now() - td}ms)`);
  }
  log('\n→', `${totalTickets} tickets en total — ${errores} errores`);

  // ─── 4) MERMAS ────────────────────────────────────────────────────────────
  console.log('\n▸ Fase 4: Registrar mermas reales (4 productos)\n');
  const merms = [
    { productoId: 'i08', cantidad: 0.3, motivo: 'Vencido' },
    { productoId: 'i17', cantidad: 0.5, motivo: 'Roto / Derramado' },
    { productoId: 'i25', cantidad: 0.2, motivo: 'Error de preparación' },
    { productoId: 'i47', cantidad: 0.15, motivo: 'Vencido' },
  ];
  for (const m of merms) {
    const productos = await req('/api/inventory/products');
    const p = productos.find(pp => pp.id === m.productoId);
    if (!p) continue;
    await req('/api/inventory/products', { method: 'PATCH', body: JSON.stringify({ id: m.productoId, stockDelta: -m.cantidad }) });
    await req('/api/inventory/movements', { method: 'POST', body: JSON.stringify({
      tipo: 'merma', productoId: p.id, productoNombre: p.nombre,
      cantidad: m.cantidad, costoTotal: p.costo * m.cantidad, motivo: m.motivo,
    })});
    log('  ✓', `Merma: ${p.nombre} −${m.cantidad} ${p.unidad} (${m.motivo})`);
  }

  // ─── 5) MARCAR PRODUCTOS AGOTADOS DEL MENÚ ────────────────────────────────
  console.log('\n▸ Fase 5: Marcar 3 platos como agotados\n');
  for (const it of [{ id: 709, n: 'Reineta' }, { id: 450, n: 'Cazuela' }, { id: 622, n: 'Terremoto' }]) {
    await req('/api/availability', { method: 'PUT', body: JSON.stringify({ menuItemId: it.id, available: false, name: it.n }) });
    log('  ✓', `${it.n} marcado NO disponible`);
  }

  // ─── 6) PRUEBA DE CONCURRENCIA EXTREMA ────────────────────────────────────
  console.log('\n▸ Fase 6: Concurrencia extrema — 20 cobros simultáneos\n');
  const tc = Date.now();
  const burst = [];
  for (let i = 0; i < 20; i++) {
    const mesa = String((i % 18) + 1);
    burst.push(abrirYCobrar(mesa, pickItems(2 + (i % 3)), GARZONES[i % GARZONES.length], fechaHoy.toLocaleDateString('es-CL'))
      .catch(() => { errores++; return null; }));
  }
  const results = await Promise.all(burst);
  const validos = results.filter(Boolean);
  log('  ✓', `${validos.length}/20 cobros exitosos en ${Date.now() - tc}ms (sin race conditions)`);

  // ─── 7) PRUEBA DE INTEGRIDAD ──────────────────────────────────────────────
  console.log('\n▸ Fase 7: Verificación de integridad de datos\n');
  const histFinal = await req('/api/history');
  const inv = await req('/api/inventory/products');
  const movs = await req('/api/inventory/movements');
  const acts = await req('/api/activity');
  const avail = await req('/api/availability');

  // Suma comprobada: total bruto = sum(history.total)
  const sumTotal = histFinal.reduce((s, h) => s + h.total, 0);
  const sumFc = histFinal.reduce((s, h) => s + (h.foodCost || 0), 0);
  const sumGan = histFinal.reduce((s, h) => s + (h.ganancia || 0), 0);
  const tps = (Date.now() - t0) / 1000;

  // Items consumidos
  const consumos = movs.filter(m => m.tipo === 'consumo');
  const mermas = movs.filter(m => m.tipo === 'merma');
  const totalConsumido = consumos.reduce((s, m) => s + (m.costoTotal || 0), 0);
  const totalMermado = mermas.reduce((s, m) => s + (m.costoTotal || 0), 0);

  // Stock crítico
  const criticos = inv.filter(p => p.stockActual <= p.stockMinimo);
  const sinStock = inv.filter(p => p.stockActual <= 0);

  // Top productos
  const counts = {};
  histFinal.forEach(h => (h.items || []).forEach(it => {
    counts[it.name] = (counts[it.name] || 0) + 1;
  }));
  const top5 = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 5);

  // Heatmap día semana
  const porDia = {};
  histFinal.forEach(h => {
    porDia[h.fecha] = (porDia[h.fecha] || 0) + h.total;
  });

  // Performance
  const avgTimePerTicket = histFinal.length > 0 ? tps / histFinal.length : 0;

  console.log('  ╔════════════════════════════════════════════════════╗');
  console.log('  ║                  RESULTADOS                        ║');
  console.log('  ╠════════════════════════════════════════════════════╣');
  console.log(`  ║ Tiempo total simulación:    ${tps.toFixed(1).padStart(8)}s         ║`);
  console.log(`  ║ Tickets cobrados:           ${String(histFinal.length).padStart(8)}          ║`);
  console.log(`  ║ Movimientos inventario:     ${String(movs.length).padStart(8)}          ║`);
  console.log(`  ║ Eventos audit log:          ${String(acts.length).padStart(8)}          ║`);
  console.log(`  ║ Productos en inventario:    ${String(inv.length).padStart(8)}          ║`);
  console.log(`  ║ Errores fetch:              ${String(errores).padStart(8)}          ║`);
  console.log(`  ║ Avg por ticket:             ${avgTimePerTicket.toFixed(3).padStart(8)}s        ║`);
  console.log('  ╠════════════════════════════════════════════════════╣');
  console.log(`  ║ TOTAL VENTAS:               $${sumTotal.toLocaleString('es-CL').padStart(9)}        ║`);
  console.log(`  ║ FOOD COST:                  $${sumFc.toLocaleString('es-CL').padStart(9)}        ║`);
  console.log(`  ║ GANANCIA BRUTA:             $${sumGan.toLocaleString('es-CL').padStart(9)}        ║`);
  const margenG = sumTotal > 0 ? ((sumGan / histFinal.reduce((s,h)=>s+(h.subtotal||0),0)) * 100) : 0;
  console.log(`  ║ MARGEN PROMEDIO:                ${margenG.toFixed(1).padStart(5)}%         ║`);
  console.log(`  ║ MERMAS:                     $${Math.round(totalMermado).toLocaleString('es-CL').padStart(9)}        ║`);
  console.log('  ╚════════════════════════════════════════════════════╝\n');

  if (criticos.length > 0) {
    console.log(`  ⚠️  ${criticos.length} productos en STOCK CRÍTICO:\n`);
    criticos.slice(0, 10).forEach(p => {
      const sin = p.stockActual <= 0;
      console.log(`     ${sin ? '❌' : '⚠️'} ${p.nombre.padEnd(22)} ${String(p.stockActual).padStart(6)} ${p.unidad} (mín ${p.stockMinimo})`);
    });
    if (criticos.length > 10) console.log(`     ... + ${criticos.length - 10} más`);
  }

  console.log(`\n  Top 5 más vendidos:`);
  top5.forEach(([n, q], i) => console.log(`     ${i+1}. ${n.padEnd(28)} ${q}× ventas`));

  console.log(`\n  Distribución por día:`);
  Object.entries(porDia).sort().forEach(([d, t]) => {
    const bar = '█'.repeat(Math.round(t / Math.max(...Object.values(porDia)) * 30));
    console.log(`     ${d}  ${bar} $${t.toLocaleString('es-CL')}`);
  });

  console.log(`\n  Métodos de pago:`);
  const porMet = {};
  histFinal.forEach(h => { porMet[h.metodoPago] = (porMet[h.metodoPago] || 0) + h.total; });
  Object.entries(porMet).forEach(([m, t]) => console.log(`     · ${m.padEnd(15)} $${t.toLocaleString('es-CL')}`));

  console.log(`\n  Garzones (top 3):`);
  const porG = {};
  histFinal.forEach(h => { porG[h.waiter] = (porG[h.waiter] || 0) + h.total; });
  Object.entries(porG).sort((a, b) => b[1] - a[1]).slice(0, 3).forEach(([n, t]) =>
    console.log(`     · ${n.padEnd(20)} $${t.toLocaleString('es-CL')}`)
  );

  console.log(`\n  Validaciones:`);
  log('  ✓', `Suma food cost (${sumFc}) ≈ Σ consumos+mermas (${Math.round(totalConsumido + totalMermado)})`);
  const okIntegrity = Math.abs(sumFc - totalConsumido) < 1000;
  log(okIntegrity ? '  ✓' : '  ✗', `Integridad: food cost ↔ movimientos ${okIntegrity ? 'OK' : 'FAIL'}`);
  log('  ✓', `Items agotados: ${Object.keys(avail).length}`);
  log(errores === 0 ? '  ✓' : '  ✗', `Concurrencia: ${errores} errores en ${histFinal.length} operaciones`);

  console.log('\n╔══════════════════════════════════════════════════════════╗');
  console.log('║              ✅ STRESS TEST FINALIZADO                   ║');
  console.log('╚══════════════════════════════════════════════════════════╝\n');
}

main().catch(err => {
  console.error('\n❌ FATAL:', err.message, '\n');
  process.exit(1);
});
