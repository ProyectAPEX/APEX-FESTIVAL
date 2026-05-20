"use client";
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  TrendingUp, Wallet, Package, Users, X,
  LayoutGrid, Receipt, Download, Trash2, Filter, Calendar,
  Plus, Sparkles, Send, Timer, Search, Ban, BarChart2
} from 'lucide-react';
import StoreBar from '@/components/StoreBar';
import Link from 'next/link';
import { useTables } from '@/lib/useTables';
import { MENU_DATA, MENU_CATS, allMenuItems, RecipeIngredient, InventoryProductLike, modsFor, searchMenu, getFavoritos } from '@/lib/menu';
import { logActivity } from '@/lib/activity';

// PIN gate y autenticación viven en RouteGuard (lib/auth-context).
// MENU_DATA viene desde @/lib/menu (fuente única de verdad)

// ─── MAIN ──────────────────────────────────────────────────────────────────
export default function ApexAdminCaja() {
  return <CajaContent />;
}

function CajaContent() {
  const { tables: syncedTables, setTables } = useTables();
  const [view, setView] = useState<'ventas' | 'mapa' | 'ia' | 'staff' | 'historial' | 'actividad'>('ventas');
  // Actividad
  const [activity, setActivity] = useState<any[]>([]);
  const fetchActivity = useCallback(async () => {
    try { const r = await fetch('/api/activity', { cache: 'no-store' }); if (r.ok) setActivity(await r.json()); } catch { /**/ }
  }, []);
  useEffect(() => { if (view === 'actividad') fetchActivity(); }, [view, fetchActivity]);
  const [showMovModal, setShowMovModal]   = useState(false);
  const [showArqueoModal, setShowArqueoModal] = useState(false);
  const [showManualOrder, setShowManualOrder] = useState(false);
  const [showCerrarCaja, setShowCerrarCaja]   = useState(false);
  const [manualStep, setManualStep]       = useState<1|2>(1);
  const [manualTable, setManualTable]     = useState<number|null>(null);
  const [manualCategory, setManualCategory] = useState<string>(MENU_CATS[0] || 'Sándwiches y Comidas');
  const [manualSearch, setManualSearch] = useState('');
  const [manualItems, setManualItems]     = useState<any[]>([]);

  const [selectedMapTable, setSelectedMapTable] = useState<string|null>(null);

  // Modificadores — contextuales por categoría/subcategoría
  const [modItem, setModItem]     = useState<any>(null);
  const [modSel, setModSel]       = useState<string[]>([]);
  const [modNote, setModNote]     = useState('');
  const currentMods = modItem ? modsFor(modItem) : [];
  const openModifier = (item: any) => { setModItem(item); setModSel([]); setModNote(''); };
  const confirmModifier = () => {
    if (!modItem) return;
    const nota = [...modSel, ...(modNote.trim() ? [modNote.trim()] : [])].join(' · ');
    addManualItem({ ...modItem, nota: nota || undefined });
    setModItem(null);
  };
  const [tipPct, setTipPct]               = useState(10);

  // Inventario + recetas (para food cost y descuento automático)
  const [inventory, setInventory] = useState<InventoryProductLike[]>([]);
  const [recipes, setRecipes]     = useState<Record<string, RecipeIngredient[]>>({});
  const fetchInventory = useCallback(async () => {
    const [p, r] = await Promise.all([
      fetch('/api/inventory/products', { cache: 'no-store' }).then(r => r.json()).catch(() => []),
      fetch('/api/recipes',             { cache: 'no-store' }).then(r => r.json()).catch(() => ({})),
    ]);
    setInventory(p); setRecipes(r || {});
  }, []);
  useEffect(() => {
    fetchInventory();
    const iv = setInterval(fetchInventory, 30000);
    return () => clearInterval(iv);
  }, [fetchInventory]);

  const menuWithRecipes = useMemo(() => {
    const out: typeof MENU_DATA = {};
    for (const [cat, list] of Object.entries(MENU_DATA)) {
      out[cat] = list.map(it => ({ ...it, recipe: recipes[String(it.id)] || it.recipe }));
    }
    return out;
  }, [recipes]);

  // Historial
  const [historial, setHistorial] = useState<any[]>([]);
  const [histFiltro, setHistFiltro] = useState<'hoy'|'semana'|'todo'>('hoy');
  const [histSearch, setHistSearch] = useState('');
  // Anular venta
  const [cancelTarget, setCancelTarget] = useState<any | null>(null);
  const [cancelMotivo, setCancelMotivo] = useState('');
  const fetchHistorial = useCallback(async () => {
    try {
      // Cargamos todo para que Staff ROI y métricas sean correctas
      const res = await fetch('/api/history?all=1', { cache: 'no-store' });
      if (res.ok) setHistorial(await res.json());
    } catch { /**/ }
  }, []);
  useEffect(() => { fetchHistorial(); }, [fetchHistorial]);
  useEffect(() => { if (view === 'historial') fetchHistorial(); }, [view, fetchHistorial]);

  const [movConcepto, setMovConcepto]     = useState('');
  const [movMonto, setMovMonto]           = useState('');
  const [movTipo, setMovTipo]             = useState<'ingreso'|'egreso'>('ingreso');

  const [arqueo, setArqueo] = useState({ b20:'', b10:'', b5:'', b2:'', b1:'', m500:'', m100:'', m50:'' });

  // Métricas (con food cost para margen del turno)
  // staffPerformance ahora viene del HISTORIAL (ventas cerradas) + mesas activas
  const { totalVentasTurno, mesasActivas, totalPersonas, comandaList, staffPerformance, foodCostTurno } = useMemo(() => {
    let total = 0, personas = 0, fc = 0;
    const list: any[] = [];
    const perf: Record<string, { total: number; mesas: number; propinas: number }> = {};

    // Sumar HISTORIAL (ventas ya cobradas → ROI real)
    historial.forEach((h: any) => {
      const w = h.waiter || 'Admin';
      perf[w] ??= { total: 0, mesas: 0, propinas: 0 };
      perf[w].total += (h.subtotal || h.total) || 0;
      perf[w].mesas += 1;
      perf[w].propinas += h.tip || 0;
    });

    // Mesas abiertas
    Object.entries(syncedTables).forEach(([num, t]: any) => {
      const mesaTotal = t.items?.reduce((s: number, i: any) => s + i.price, 0) || 0;
      const mesaFc = (t.items || []).reduce((s: number, sold: any) => {
        const menuItem = allMenuItems().find(m => m.id === sold.id);
        if (!menuItem) return s;
        const recipe = recipes[String(menuItem.id)] || menuItem.recipe || [];
        return s + recipe.reduce((ss, ing) => {
          const prod = inventory.find(p => p.id === ing.productId);
          return ss + ((prod?.costo || 0) * ing.cantidad);
        }, 0);
      }, 0);
      if (t.items?.length > 0) {
        total += mesaTotal; personas += (t.pax || 2); fc += mesaFc;
        // sumar al ROI mientras está abierta también
        if (t.waiter) {
          perf[t.waiter] ??= { total: 0, mesas: 0, propinas: 0 };
          perf[t.waiter].total += mesaTotal;
        }
        list.push({
          id: t.orderId || `APX-${num}`,
          hora: new Date(t.startTime || Date.now()).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' }),
          mesa: num, waiter: t.waiter || 'Admin',
          total: mesaTotal, items: t.items || [],
          foodCost: Math.round(mesaFc),
          ganancia: Math.round(mesaTotal - mesaFc),
          status: t.status || 'cocinando',
        });
      }
    });
    return { totalVentasTurno: total, mesasActivas: list.length, totalPersonas: personas, comandaList: list, staffPerformance: perf, foodCostTurno: fc };
  }, [syncedTables, recipes, inventory, historial]);

  const promedioVenta  = mesasActivas > 0 ? totalVentasTurno / mesasActivas  : 0;
  const promedioPersona = totalPersonas > 0 ? totalVentasTurno / totalPersonas : 0;

  // Checkout con método de pago
  const [checkoutData, setCheckoutData] = useState<{ tableId: string; subtotal: number; tip: number; total: number } | null>(null);
  const [payMethod, setPayMethod] = useState<'efectivo'|'tarjeta'|'transferencia'|'fiado'>('efectivo');
  const [cashReceived, setCashReceived] = useState('');
  const [tipCustom, setTipCustom] = useState('');
  // Descuento
  const [discPct, setDiscPct] = useState('');
  const [discAmt, setDiscAmt] = useState('');
  const [discReason, setDiscReason] = useState('');
  // Fiado
  const [fiadoCliente, setFiadoCliente] = useState<any | null>(null);
  const [fiadoSearch, setFiadoSearch] = useState('');
  const [clientes, setClientes] = useState<any[]>([]);
  useEffect(() => {
    fetch('/api/clientes', { cache: 'no-store' }).then(r => r.json()).then(setClientes).catch(() => {});
  }, [checkoutData]);
  // Recibo para imprimir
  const [printReceipt, setPrintReceipt] = useState<any | null>(null);
  // Split bill (3 modos)
  type SplitMode = 'none' | 'even' | 'byItem';
  const [splitMode, setSplitMode] = useState<SplitMode>('none');
  const [splitN, setSplitN] = useState(2);
  type SplitPart = { metodo: 'efectivo'|'tarjeta'|'transferencia'; monto: string };
  const [splitParts, setSplitParts] = useState<SplitPart[]>([]);
  const [paidItemIds, setPaidItemIds] = useState<Set<number>>(new Set());

  const initSplit = (n: number, total: number) => {
    const base = Math.floor(total / n);
    const resto = total - base * (n - 1);
    setSplitParts(Array.from({ length: n }, (_, i) => ({ metodo: 'efectivo', monto: String(i === n-1 ? resto : base) })));
  };
  const splitTotal = splitParts.reduce((s, p) => s + (parseInt(p.monto)||0), 0);

  const openCheckout = (id: string) => {
    const t = syncedTables[id];
    const sub = t?.items?.reduce((s: number, i: any) => s + i.price, 0) || 0;
    const tip = Math.round(sub * tipPct / 100);
    setCheckoutData({ tableId: id, subtotal: sub, tip, total: sub + tip });
    setPayMethod('efectivo');
    setCashReceived('');
    setTipCustom('');
    setDiscPct(''); setDiscAmt(''); setDiscReason('');
    setFiadoCliente(null); setFiadoSearch('');
    setSplitMode('none');
    setSplitN(2);
    setSplitParts([]);
    setPaidItemIds(new Set());
  };

  // Total con descuento aplicado
  const checkoutTotals = useMemo(() => {
    if (!checkoutData) return null;
    const sub = checkoutData.subtotal;
    const pct = parseFloat(discPct) || 0;
    const amt = parseInt(discAmt) || 0;
    const descMonto = Math.min(sub, Math.round(sub * pct / 100) + amt);
    const subConDesc = Math.max(0, sub - descMonto);
    const tip = Math.round(subConDesc * tipPct / 100);
    const total = subConDesc + tip;
    return { sub, descMonto, subConDesc, tip, total };
  }, [checkoutData, discPct, discAmt, tipPct]);

  const confirmCheckout = async () => {
    if (!checkoutData || !checkoutTotals) return;
    const { tableId } = checkoutData;
    const { sub: subtotal, descMonto, subConDesc, tip, total } = checkoutTotals;
    const t = syncedTables[tableId];
    const items = t?.items || [];

    // Si es fiado, cargar al cliente
    if (payMethod === 'fiado') {
      if (!fiadoCliente) { alert('Selecciona o crea un cliente para fiar'); return; }
      await fetch('/api/clientes', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: fiadoCliente.id, cargo: total, detalle: `Mesa ${tableId} · ${t?.orderId || ''}` }),
      });
    }

    // 1) Calcular food cost de la mesa con recetas vigentes
    let foodCost = 0;
    const consumos: { productId: string; productName: string; cantidad: number; costoTotal: number }[] = [];
    items.forEach((sold: any) => {
      const menuItem = allMenuItems().find(m => m.id === sold.id);
      if (!menuItem) return;
      const recipe = recipes[String(menuItem.id)] || menuItem.recipe || [];
      recipe.forEach(ing => {
        const prod = inventory.find(p => p.id === ing.productId);
        if (!prod) return;
        const c = prod.costo * ing.cantidad;
        foodCost += c;
        consumos.push({ productId: prod.id, productName: prod.nombre, cantidad: ing.cantidad, costoTotal: c });
      });
    });

    // 2) Guardar venta en historial (con food cost, ganancia y descuento)
    const hora = new Date().toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' });
    await fetch('/api/history', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mesa: tableId,
        waiter: t?.waiter || 'Admin',
        orderId: t?.orderId,
        items,
        subtotal: subConDesc,
        subtotalOriginal: subtotal,
        descuento: descMonto,
        descuentoMotivo: descMonto > 0 ? discReason || 'Sin motivo' : undefined,
        tip, total,
        foodCost: Math.round(foodCost),
        ganancia: Math.round(subConDesc - foodCost),
        metodoPago: splitMode !== 'none' ? 'dividido' : payMethod,
        propinaPct: tipPct,
        split: splitMode !== 'none' ? splitParts : null,
        cliente: fiadoCliente ? { id: fiadoCliente.id, nombre: fiadoCliente.nombre } : undefined,
        hora,
      }),
    });

    // 3) Descontar inventario y registrar movimientos de consumo
    await Promise.all(consumos.map(async c => {
      await fetch('/api/inventory/products', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: c.productId, stockDelta: -c.cantidad }),
      });
      await fetch('/api/inventory/movements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tipo: 'consumo',
          productoId: c.productId,
          productoNombre: c.productName,
          cantidad: c.cantidad,
          costoTotal: c.costoTotal,
          motivo: `Mesa ${tableId} · ${t?.orderId || ''}`,
        }),
      });
    }));

    // 4) Liberar la mesa + imprimir recibo
    const n = { ...syncedTables }; delete n[tableId];
    await setTables(n);
    // Preparar recibo
    setPrintReceipt({
      mesa: tableId, orderId: t?.orderId, waiter: t?.waiter,
      items, subtotal, descMonto, descReason: discReason, subConDesc,
      tipPct, tip, total, payMethod,
      cliente: fiadoCliente?.nombre,
      cashReceived: parseInt(cashReceived) || 0,
      vuelto: payMethod === 'efectivo' && cashReceived ? Math.max(0, parseInt(cashReceived) - total) : 0,
      hora, fecha: new Date().toLocaleDateString('es-CL'),
    });
    setCheckoutData(null);
    setSelectedMapTable(null);
    fetchInventory();
    fetchHistorial();
    logActivity('checkout', `Mesa ${tableId} · ${t?.orderId || ''} · $${total.toLocaleString('es-CL')} · ${splitMode !== 'none' ? 'dividido' : payMethod}${descMonto > 0 ? ` · desc $${descMonto.toLocaleString('es-CL')}` : ''}`);
    // Disparar impresión
    setTimeout(() => {
      try { window.print(); } catch { /**/ }
      setTimeout(() => setPrintReceipt(null), 1500);
    }, 300);
  };

  const checkoutTable = (id: string) => openCheckout(id);

  // Pedido manual
  const [printOrder, setPrintOrder] = useState<any>(null);
  const addManualItem    = (item: any) => setManualItems(p => [...p, { ...item, tempId: Math.random(), status:'sent' }]);
  const removeManualItem = (tid: number) => setManualItems(p => p.filter(i => i.tempId !== tid));
  const confirmManualOrder = async () => {
    if (!manualTable || !manualItems.length) return;
    const ex = syncedTables[manualTable];
    const orderId = ex?.orderId || `MAN-${Math.random().toString(36).substring(2,6).toUpperCase()}`;
    const newTables = { ...syncedTables, [manualTable]: {
      items: [...(ex?.items || []), ...manualItems],
      startTime: ex?.startTime || Date.now(),
      waiter: ex?.waiter || 'Administración',
      orderId,
      status: 'cocinando'
    }};
    await setTables(newTables);
    setPrintOrder({ mesa: manualTable, orderId, items: manualItems, waiter: 'Administración' });
    setShowManualOrder(false); setManualStep(1); setManualTable(null); setManualItems([]); setManualCategory(MENU_CATS[0] || 'Sándwiches y Comidas'); setManualSearch('');
    setTimeout(() => { if (typeof window !== 'undefined') window.print(); setTimeout(() => setPrintOrder(null), 1500); }, 400);
  };

  // Movimiento
  const saveMovimiento = async () => {
    await fetch('/api/movements', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ concepto: movConcepto, monto: parseInt(movMonto)||0, tipo: movTipo, hora: new Date().toLocaleTimeString('es-CL',{hour:'2-digit',minute:'2-digit'}) }),
    });
    setMovConcepto(''); setMovMonto(''); setShowMovModal(false);
  };

  // Arqueo
  const totalArqueo =
    (parseInt(arqueo.b20)||0)*20000 + (parseInt(arqueo.b10)||0)*10000 +
    (parseInt(arqueo.b5)||0)*5000   + (parseInt(arqueo.b2)||0)*2000   +
    (parseInt(arqueo.b1)||0)*1000   + (parseInt(arqueo.m500)||0)*500  +
    (parseInt(arqueo.m100)||0)*100  + (parseInt(arqueo.m50)||0)*50;

  const saveArqueo = async () => {
    await fetch('/api/arqueos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ total: totalArqueo, detalle: arqueo, hora: new Date().toLocaleTimeString('es-CL',{hour:'2-digit',minute:'2-digit'}) }),
    });
    setArqueo({ b20:'', b10:'', b5:'', b2:'', b1:'', m500:'', m100:'', m50:'' });
    setShowArqueoModal(false);
  };

  // Detalle mesa
  const mapTableData  = selectedMapTable ? syncedTables[selectedMapTable] : null;
  const mapTableItems = mapTableData?.items || [];
  const mapSubtotal   = mapTableItems.reduce((s: number, i: any) => s + i.price, 0);
  const mapTip        = Math.round(mapSubtotal * tipPct / 100);
  const mapTotal      = mapSubtotal + mapTip;

  const openManualOrder = () => { setShowManualOrder(true); setManualStep(1); setManualItems([]); setManualTable(null); };

  // ─── ATAJOS DE TECLADO ───────────────────────────────────────────────────
  // F1 — pedido manual · F2 — nuevo movimiento · F3 — arqueo · F4 — cerrar caja
  // ESC — cerrar cualquier modal · Ctrl+B — backup
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Ignorar si está tipeando en un input/textarea
      const tag = (e.target as HTMLElement)?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') {
        if (e.key !== 'Escape') return;
      }
      if (e.key === 'Escape') {
        setShowManualOrder(false); setShowMovModal(false); setShowArqueoModal(false);
        setShowCerrarCaja(false); setCheckoutData(null); setCancelTarget(null);
        setSelectedMapTable(null); setModItem(null);
      } else if (e.key === 'F1') { e.preventDefault(); openManualOrder(); }
      else if (e.key === 'F2') { e.preventDefault(); setShowMovModal(true); }
      else if (e.key === 'F3') { e.preventDefault(); setShowArqueoModal(true); }
      else if (e.key === 'F4') { e.preventDefault(); setShowCerrarCaja(true); }
      else if (e.key === 'F5') { e.preventDefault(); fetchHistorial(); fetchInventory(); }
      else if ((e.ctrlKey || e.metaKey) && e.key === 'b') { e.preventDefault(); fetch('/api/backup', { method: 'POST' }); }
      // Atajos de vista
      else if ((e.ctrlKey || e.metaKey) && e.key === '1') { e.preventDefault(); setView('ventas'); }
      else if ((e.ctrlKey || e.metaKey) && e.key === '2') { e.preventDefault(); setView('mapa'); }
      else if ((e.ctrlKey || e.metaKey) && e.key === '3') { e.preventDefault(); setView('historial'); }
      else if ((e.ctrlKey || e.metaKey) && e.key === '4') { e.preventDefault(); setView('ia'); }
      else if ((e.ctrlKey || e.metaKey) && e.key === '5') { e.preventDefault(); setView('staff'); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fetchHistorial, fetchInventory]);

  // ─── RENDER ───────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-[#050505] text-white font-sans selection:bg-white selection:text-black">
      <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;1,300&family=Inter:wght@100;300;400;600;800&display=swap" rel="stylesheet"/>

      {/* ═══════════════════════════════════════════════════════════════════
          DESKTOP SIDEBAR  (oculto en móvil)
      ═══════════════════════════════════════════════════════════════════ */}
      <aside className="hidden md:flex fixed left-0 top-0 h-full w-64 border-r border-white/5 bg-black z-[60] flex-col py-8 px-6">
        <Link href="/" className="mb-16 flex items-center gap-3 group">
          <div className="w-8 h-8 bg-white rounded-full flex items-center justify-center group-hover:scale-110 transition-transform">
            <div className="w-2 h-2 bg-black rotate-45"/>
          </div>
          <span className="font-serif italic text-2xl tracking-tighter">Festival.</span>
        </Link>
        <nav className="space-y-2 flex-1">
          {([
            { id:'ventas',     icon:<Wallet size={18}/>,    label:'Ventas / Caja' },
            { id:'mapa',       icon:<LayoutGrid size={18}/>, label:'Mapeo Mesas' },
            { id:'historial',  icon:<Calendar size={18}/>,  label:'Historial' },
            { id:'ia',         icon:<TrendingUp size={18}/>, label:'Análisis IA' },
            { id:'staff',      icon:<Users size={18}/>,      label:'Staff ROI' },
            { id:'actividad',  icon:<Sparkles size={18}/>,   label:'Actividad' },
          ] as const).map(({ id, icon, label }) => (
            <button key={id} onClick={() => setView(id)}
              className={`flex items-center gap-4 w-full p-4 rounded-sm transition-all ${view===id ? 'bg-white/5 text-white' : 'text-white/20 hover:text-white'}`}
            >
              {icon}<span className="text-[9px] tracking-widest uppercase font-black">{label}</span>
            </button>
          ))}
          <div className="border-t border-white/5 my-3"/>
          <Link href="/admin/clientes" className="flex items-center gap-4 w-full p-4 rounded-sm text-white/20 hover:text-white transition-all">
            <Users size={18}/><span className="text-[9px] tracking-widest uppercase font-black">Clientes / Fiado</span>
          </Link>
          <Link href="/admin/mesas" className="flex items-center gap-4 w-full p-4 rounded-sm text-white/20 hover:text-white transition-all">
            <LayoutGrid size={18}/><span className="text-[9px] tracking-widest uppercase font-black">Plano Mesas</span>
          </Link>
          <Link href="/admin/backup" className="flex items-center gap-4 w-full p-4 rounded-sm text-white/20 hover:text-white transition-all">
            <Filter size={18}/><span className="text-[9px] tracking-widest uppercase font-black">Respaldos</span>
          </Link>
        </nav>
        <div className="pt-4 border-t border-white/5 mt-4">
          <p className="text-[7px] uppercase tracking-widest text-neutral-600 font-bold mb-2">Atajos teclado</p>
          <div className="grid grid-cols-2 gap-1 text-[8px] text-neutral-500">
            <span>F1 Pedido</span>
            <span>F2 Mov.</span>
            <span>F3 Arqueo</span>
            <span>F4 Cierre Z</span>
            <span>F5 Refresh</span>
            <span>⌘B Backup</span>
            <span>⌘1-5 Vista</span>
            <span>ESC Cerrar</span>
          </div>
        </div>
        <div className="pt-4 border-t border-white/5 opacity-20">
          <p className="text-[7px] uppercase tracking-widest text-center">Version Elite 2.0</p>
        </div>
      </aside>

      {/* ═══════════════════════════════════════════════════════════════════
          MOBILE TOP HEADER  (oculto en desktop)
      ═══════════════════════════════════════════════════════════════════ */}
      <header className="md:hidden fixed top-0 left-0 right-0 z-[60] h-14 bg-black border-b border-white/5 flex items-center justify-between px-4">
        <Link href="/" className="flex items-center gap-2">
          <div className="w-6 h-6 bg-white rounded-full flex items-center justify-center">
            <div className="w-1.5 h-1.5 bg-black rotate-45"/>
          </div>
          <span className="font-serif italic text-lg tracking-tighter">Festival.</span>
        </Link>
        <div className="flex items-center gap-2">
          <StoreBar compact/>
          <button onClick={openManualOrder} className="flex items-center gap-1.5 bg-white text-black px-3 py-1.5 text-[9px] font-black uppercase tracking-widest">
            <Plus size={11}/> Pedido
          </button>
          <button onClick={() => setShowCerrarCaja(true)} className="flex items-center gap-1.5 border border-white/10 px-3 py-1.5 text-[9px] font-black uppercase tracking-widest text-white/60">
            <Receipt size={11}/> Cerrar
          </button>
        </div>
      </header>

      {/* ═══════════════════════════════════════════════════════════════════
          MOBILE BOTTOM NAV  (oculto en desktop)
      ═══════════════════════════════════════════════════════════════════ */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-[60] h-16 bg-black border-t border-white/5 flex items-center justify-around">
        {([
          { id:'ventas',   icon:<Wallet size={20}/>,    label:'Caja' },
          { id:'mapa',     icon:<LayoutGrid size={20}/>, label:'Mesas' },
          { id:'historial',icon:<Calendar size={20}/>,  label:'Historial' },
          { id:'ia',       icon:<BarChart2 size={20}/>,  label:'Análisis' },
          { id:'staff',    icon:<Users size={20}/>,      label:'Staff' },
        ] as const).map(({ id, icon, label }) => (
          <button key={id} onClick={() => setView(id)} className={`flex flex-col items-center gap-1 px-4 transition-all ${view===id ? 'text-white' : 'text-white/25'}`}>
            {icon}
            <span className="text-[8px] uppercase font-black tracking-widest">{label}</span>
          </button>
        ))}
      </nav>

      {/* ═══════════════════════════════════════════════════════════════════
          MAIN CONTENT
      ═══════════════════════════════════════════════════════════════════ */}
      <main className="md:pl-64 pt-14 md:pt-0 pb-20 md:pb-0 p-0 md:p-12 max-w-[1600px] mx-auto">

        {/* Desktop header */}
        <header className="hidden md:flex mb-12 flex-col lg:flex-row justify-between items-start lg:items-end gap-6">
          <div>
            <p className="text-[10px] tracking-[0.5em] text-neutral-500 uppercase font-bold mb-2">Operational Command</p>
            <h1 className="text-5xl md:text-7xl font-serif italic">Administración.</h1>
          </div>
          <div className="flex gap-3 items-center">
            <StoreBar/>
            <Link href="/admin/reporte" className="flex items-center gap-2 px-6 py-3 border border-white/10 text-[9px] font-bold uppercase tracking-widest hover:bg-white/5 transition-all">
              <Download size={14}/> Reporte PDF
            </Link>
            <button onClick={() => setShowCerrarCaja(true)} className="flex items-center gap-2 px-6 py-3 bg-white text-black text-[9px] font-black uppercase tracking-widest active:scale-95 hover:bg-neutral-200 transition-all">
              <Receipt size={14}/> Cerrar Caja
            </button>
          </div>
        </header>

        {/* ── STATS ── */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-px mb-2 md:mb-3 border border-white/5 bg-white/[0.02] p-px mx-3 md:mx-0 mt-3 md:mt-0">
          <StatCardMini label="Mesas" val={mesasActivas} sub="Activas"/>
          <StatCardMini label="Ticket" val={`$${Math.round(promedioVenta).toLocaleString('es-CL')}`} sub="Promedio"/>
          <StatCardMini label="Pax" val={totalPersonas} sub="Personas"/>
          <StatCardMini label="x Persona" val={`$${Math.round(promedioPersona).toLocaleString('es-CL')}`} sub="Por comensal"/>
        </div>
        {/* Food cost row */}
        <div className="grid grid-cols-3 gap-px mb-4 md:mb-12 border border-white/5 bg-white/[0.02] p-px mx-3 md:mx-0">
          <StatCardMini label="Venta turno" val={`$${totalVentasTurno.toLocaleString('es-CL')}`} sub="Total bruto"/>
          <StatCardMini label="Food cost" val={`$${Math.round(foodCostTurno).toLocaleString('es-CL')}`} sub="Costo recetas"/>
          <StatCardMini
            label="Ganancia"
            val={`$${Math.round(totalVentasTurno - foodCostTurno).toLocaleString('es-CL')}`}
            sub={`${totalVentasTurno > 0 ? (((totalVentasTurno - foodCostTurno) / totalVentasTurno) * 100).toFixed(0) : 0}% margen`}
            highlight
          />
        </div>

        {/* ── FILTROS — solo desktop ── */}
        <div className="hidden md:flex flex-wrap gap-4 mb-10 p-6 bg-white/[0.01] border border-white/5">
          <div suppressHydrationWarning className="flex items-center gap-2 px-4 py-2 border border-white/10 text-[9px] text-neutral-500 uppercase font-bold cursor-pointer hover:bg-white/5"><Calendar size={12}/> {new Date().toLocaleDateString('es-CL')}</div>
          <div className="flex items-center gap-2 px-4 py-2 border border-white/10 text-[9px] text-neutral-500 uppercase font-bold cursor-pointer hover:bg-white/5"><Filter size={12}/> Turno Diario</div>
          <div className="flex items-center gap-2 px-4 py-2 border border-white/10 text-[9px] text-neutral-500 uppercase font-bold cursor-pointer hover:bg-white/5"><Users size={12}/> Todos los Garzones</div>
          <div className="ml-auto flex gap-3">
            <button onClick={openManualOrder} className="flex items-center gap-2 px-5 py-2 bg-white text-black text-[8px] font-black uppercase tracking-widest hover:bg-neutral-200 transition-all">
              <Plus size={12}/> Pedido Manual
            </button>
            <button onClick={() => setShowMovModal(true)} className="px-5 py-2 bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 text-[8px] font-black uppercase tracking-widest hover:bg-emerald-500 hover:text-black transition-all">Nuevo Movimiento</button>
            <button onClick={() => setShowArqueoModal(true)} className="px-5 py-2 border border-white/10 text-[8px] font-black uppercase tracking-widest hover:bg-white hover:text-black transition-all">Arqueo Ciego</button>
          </div>
        </div>

        {/* ── ACCIONES RÁPIDAS — solo móvil ── */}
        <div className="md:hidden flex gap-2 px-3 pb-3 overflow-x-auto">
          <button onClick={() => setShowMovModal(true)} className="shrink-0 flex items-center gap-1.5 px-3 py-2 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[9px] font-black uppercase tracking-wider">
            <Plus size={11}/> Movimiento
          </button>
          <button onClick={() => setShowArqueoModal(true)} className="shrink-0 px-3 py-2 border border-white/10 text-[9px] text-white/50 font-black uppercase tracking-wider">
            Arqueo
          </button>
        </div>

        {/* ══ VISTAS ══════════════════════════════════════════════════════ */}
        <AnimatePresence mode="wait">

          {/* ── VENTAS ── */}
          {view === 'ventas' && (
            <motion.div key="ventas" initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }}>

              {/* DESKTOP: tabla */}
              <div className="hidden md:block bg-white/[0.01] border border-white/5 overflow-hidden min-h-[500px]">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/5 text-[9px] tracking-widest text-neutral-500 uppercase font-black bg-white/[0.02]">
                      <th className="py-6 px-8">ID Pedido</th>
                      <th className="py-6 px-8">Hora</th>
                      <th className="py-6 px-8 text-center">Estado</th>
                      <th className="py-6 px-8 text-center">Mesa</th>
                      <th className="py-6 px-8">Garzón</th>
                      <th className="py-6 px-8 text-center">Items</th>
                      <th className="py-6 px-8 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {comandaList.map((c) => (
                      <tr key={c.id} className="border-b border-white/[0.02] hover:bg-white/[0.01] transition-colors group cursor-pointer" onClick={() => { setSelectedMapTable(c.mesa); setView('mapa'); }}>
                        <td className="py-8 px-8 font-mono text-[10px] text-white font-bold">{c.id}</td>
                        <td className="py-8 px-8 text-neutral-500 text-[11px]">{c.hora}</td>
                        <td className="py-8 px-8 text-center">
                          <span className={`px-3 py-1 border text-[8px] font-black uppercase tracking-widest rounded-sm ${c.status==='entregado' || c.status==='listo' ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' : 'bg-orange-500/10 text-orange-400 border-orange-500/20'}`}>
                            {c.status==='entregado' ? 'Entregado' : c.status==='listo' ? 'Listo' : 'Cocinando'}
                          </span>
                        </td>
                        <td className="py-8 px-8 text-center font-serif text-xl italic">{c.mesa}</td>
                        <td className="py-8 px-8 text-neutral-400 uppercase tracking-widest font-bold text-[9px]">{c.waiter}</td>
                        <td className="py-8 px-8 text-center text-neutral-500 text-[11px]">{c.items.length}</td>
                        <td className="py-8 px-8 text-right font-serif text-2xl italic">
                          <div className="flex items-center justify-end gap-6">
                            ${c.total.toLocaleString('es-CL')}
                            <button onClick={(e) => { e.stopPropagation(); openCheckout(c.mesa); }} className="p-2 text-red-900 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-all"><Trash2 size={14}/></button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {comandaList.length === 0 && (
                      <tr><td colSpan={7} className="py-32 text-center opacity-10 font-serif text-3xl italic">No hay registros hoy.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* MOBILE: tarjetas */}
              <div className="md:hidden space-y-2 px-3">
                {comandaList.length === 0 && (
                  <p className="text-center text-neutral-700 italic py-20 text-sm">Sin registros hoy.</p>
                )}
                {comandaList.map((c) => (
                  <div key={c.id}
                    onClick={() => { setSelectedMapTable(c.mesa); setView('mapa'); }}
                    className="bg-white/[0.02] border border-white/5 p-4 active:bg-white/[0.05] cursor-pointer"
                  >
                    <div className="flex justify-between items-start mb-3">
                      <div>
                        <p className="text-[11px] font-black uppercase tracking-widest text-white">{c.waiter}</p>
                        <p className="text-[10px] text-neutral-600 font-mono">{c.id} · {c.hora}</p>
                      </div>
                      <span className={`px-2 py-1 text-[8px] font-black uppercase rounded-sm ${c.status==='entregado' ? 'bg-emerald-500/20 text-emerald-400' : c.status==='listo' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-orange-500/10 text-orange-400'}`}>
                        {c.status==='entregado' ? 'Entregado' : c.status==='listo' ? 'Listo' : 'Cocinando'}
                      </span>
                    </div>
                    <div className="flex justify-between items-end">
                      <div className="flex items-baseline gap-2">
                        <span className="font-serif italic text-4xl leading-none">{c.mesa}</span>
                        <span className="text-[10px] text-neutral-600">{c.items.length} items</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-serif italic text-xl text-white">${c.total.toLocaleString('es-CL')}</span>
                        <button onClick={(e) => { e.stopPropagation(); openCheckout(c.mesa); }} className="p-2 text-red-900 active:text-red-500"><Trash2 size={14}/></button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {/* ── MAPA ── */}
          {view === 'mapa' && (
            <motion.div key="mapa" initial={{ opacity:0, scale:0.98 }} animate={{ opacity:1, scale:1 }}
              className="p-3 md:p-12 border border-white/5 bg-white/[0.01] mx-3 md:mx-0 flex flex-col items-center"
            >
              <h3 className="text-xl md:text-3xl font-serif italic mb-1 text-white/20">Planta Live</h3>
              <p className="text-[9px] text-neutral-600 uppercase tracking-widest mb-4 md:mb-12 font-sans font-bold">Toca una mesa para ver el detalle</p>
              <div className="grid grid-cols-3 md:grid-cols-6 gap-2 md:gap-4 w-full max-w-4xl">
                {Array.from({ length:18 }, (_,i) => i+1).map(num => {
                  const table = syncedTables[num];
                  const isOccupied = table?.items?.length > 0;
                  const isEntregado = table?.status === 'entregado';
                  const isReady = table?.status === 'listo' || isEntregado;
                  const elapsed = table?.startTime ? Math.floor((Date.now()-table.startTime)/60000) : 0;
                  let cls = 'border-white/5 text-white/20';
                  if (isOccupied) cls = isEntregado
                    ? 'bg-emerald-600/80 border-emerald-600 text-white cursor-pointer'
                    : isReady
                    ? 'bg-emerald-600/80 border-emerald-600 text-white cursor-pointer'
                    : 'bg-orange-500/80 border-orange-500 text-white cursor-pointer animate-pulse';
                  return (
                    <motion.div key={num} whileTap={{ scale: isOccupied ? 0.94 : 1 }}
                      onClick={() => isOccupied && setSelectedMapTable(String(num))}
                      className={`aspect-square border flex flex-col items-center justify-center gap-0.5 transition-all duration-700 relative ${cls}`}
                    >
                      <span className="text-[6px] md:text-[7px] uppercase font-black font-sans">Mesa</span>
                      <span className="text-xl md:text-2xl font-serif italic leading-none">{num}</span>
                      {isOccupied && (
                        <>
                          <span className="text-[5px] md:text-[6px] uppercase font-bold font-sans opacity-80">{isEntregado ? 'ENTREGADO' : isReady ? 'LISTO' : 'COCINA'}</span>
                          <div suppressHydrationWarning className="absolute bottom-1 flex items-center gap-0.5 opacity-70">
                            <Timer size={6}/><span suppressHydrationWarning className="text-[5px] md:text-[6px] font-bold font-sans">{elapsed}m</span>
                          </div>
                        </>
                      )}
                    </motion.div>
                  );
                })}
              </div>
            </motion.div>
          )}

          {/* ── ANÁLISIS DE MARGEN ── */}
          {view === 'ia' && (() => {
            const itemsAnalysis = allMenuItems()
              .map(it => {
                const recipe = recipes[String(it.id)] || it.recipe || [];
                const c = recipe.reduce((s, ing) => {
                  const p = inventory.find(p => p.id === ing.productId);
                  return s + ((p?.costo || 0) * ing.cantidad);
                }, 0);
                return { ...it, cost: c, margin: it.price > 0 ? ((it.price - c) / it.price) * 100 : 0, hasRecipe: recipe.length > 0 };
              })
              .filter(x => x.hasRecipe)
              .sort((a, b) => b.margin - a.margin);

            const topMargin = itemsAnalysis.slice(0, 5);
            const worstMargin = [...itemsAnalysis].reverse().slice(0, 5);

            return (
              <motion.div key="ia" className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-8 px-3 md:px-0">
                <div className="p-6 md:p-10 border border-white/5 bg-white/[0.02]">
                  <div className="flex items-center gap-3 mb-6">
                    <Package size={16} className="text-emerald-400"/>
                    <p className="text-[10px] tracking-[0.4em] text-emerald-400 uppercase font-black">Mejores Márgenes</p>
                  </div>
                  <div className="space-y-4">
                    {topMargin.map((p, i) => (
                      <div key={p.id} className="flex justify-between items-center">
                        <div>
                          <p className="text-[11px] uppercase tracking-widest font-black text-white">{p.name}</p>
                          <p className="text-[8px] text-neutral-600 uppercase">${p.price.toLocaleString('es-CL')} · costo ${Math.round(p.cost).toLocaleString('es-CL')}</p>
                        </div>
                        <span className="font-serif italic text-2xl text-emerald-400">{p.margin.toFixed(0)}%</span>
                      </div>
                    ))}
                    {topMargin.length === 0 && <p className="text-neutral-700 italic text-sm">Define recetas en Inventario para ver análisis.</p>}
                  </div>
                </div>

                <div className="p-6 md:p-10 border border-white/5 bg-white/[0.01]">
                  <div className="flex items-center gap-3 mb-6">
                    <Sparkles size={14} className="text-red-400"/>
                    <h3 className="text-[10px] tracking-[0.4em] text-red-400 uppercase font-black">A Revisar</h3>
                  </div>
                  <div className="space-y-4">
                    {worstMargin.map(p => (
                      <div key={p.id} className="flex justify-between items-center">
                        <div>
                          <p className="text-[11px] uppercase tracking-widest font-black text-white">{p.name}</p>
                          <p className="text-[8px] text-neutral-600 uppercase">${p.price.toLocaleString('es-CL')} · costo ${Math.round(p.cost).toLocaleString('es-CL')}</p>
                        </div>
                        <span className={`font-serif italic text-2xl ${p.margin < 30 ? 'text-red-400' : 'text-orange-400'}`}>{p.margin.toFixed(0)}%</span>
                      </div>
                    ))}
                    {worstMargin.length === 0 && <p className="text-neutral-700 italic text-sm">Sin datos.</p>}
                  </div>
                </div>
              </motion.div>
            );
          })()}

          {/* ── HISTORIAL ── */}
          {view === 'historial' && (() => {
            const hoy = new Date().toLocaleDateString('es-CL');
            const hace7 = new Date(Date.now() - 7*24*60*60*1000).toLocaleDateString('es-CL');
            const q = histSearch.trim().toLowerCase();
            const filtered = historial.filter(h => {
              if (histFiltro === 'hoy')    return h.fecha === hoy;
              if (histFiltro === 'semana') return h.fecha >= hace7;
              return true;
            }).filter(h => {
              if (!q) return true;
              return (
                String(h.mesa || '').toLowerCase().includes(q) ||
                (h.waiter || '').toLowerCase().includes(q) ||
                (h.orderId || '').toLowerCase().includes(q) ||
                String(h.total || '').includes(q) ||
                (h.metodoPago || '').includes(q) ||
                (h.cliente?.nombre || '').toLowerCase().includes(q)
              );
            }).sort((a,b) => String(b.id||'').localeCompare(String(a.id||'')));
            const totalFiltrado = filtered.reduce((s,h) => s + (h.total||0), 0);
            const porMetodo: Record<string,number> = {};
            filtered.forEach(h => { if (h.metodoPago) porMetodo[h.metodoPago] = (porMetodo[h.metodoPago]||0) + (h.total||0); });
            return (
              <motion.div key="historial" initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }} className="px-3 md:px-0">
                {/* Filtros */}
                <div className="flex gap-2 mb-6">
                  {(['hoy','semana','todo'] as const).map(f => (
                    <button key={f} onClick={() => setHistFiltro(f)}
                      className={`px-4 py-2 text-[9px] font-black uppercase tracking-widest border transition-all ${histFiltro===f ? 'bg-white text-black border-white' : 'border-white/10 text-white/40 hover:border-white/30'}`}
                    >{f==='hoy'?'Hoy':f==='semana'?'Últimos 7 días':'Todo'}</button>
                  ))}
                  <button onClick={fetchHistorial} className="ml-auto px-4 py-2 text-[9px] font-black uppercase tracking-widest border border-white/10 text-white/40 hover:border-white/30 transition-all">↻ Actualizar</button>
                </div>

                {/* Buscador */}
                <div className="flex items-center gap-2 mb-6 border border-white/10 px-3 py-2 bg-white/[0.02]">
                  <Search size={13} className="text-white/30"/>
                  <input value={histSearch} onChange={e => setHistSearch(e.target.value)}
                    placeholder="Buscar mesa, garzón, ID, método, cliente, monto..."
                    className="flex-1 bg-transparent outline-none text-[11px] text-white placeholder-white/20"/>
                  {histSearch && <button onClick={() => setHistSearch('')} className="text-white/30 hover:text-white"><X size={12}/></button>}
                </div>

                {/* Resumen por método */}
                {Object.keys(porMetodo).length > 0 && (
                  <div className="grid grid-cols-3 gap-px mb-6 border border-white/5 bg-white/[0.02] p-px">
                    {(['efectivo','tarjeta','transferencia'] as const).map(m => (
                      <div key={m} className="p-4 md:p-6 text-center bg-[#050505]">
                        <p className="text-[8px] uppercase font-black tracking-widest text-neutral-500 mb-1">
                          {m==='efectivo'?'💵 Efectivo':m==='tarjeta'?'💳 Tarjeta':'📲 Transfer'}
                        </p>
                        <p className="font-serif italic text-xl md:text-2xl text-white">${(porMetodo[m]||0).toLocaleString('es-CL')}</p>
                      </div>
                    ))}
                  </div>
                )}

                {/* Total período */}
                <div className="flex justify-between items-center mb-6 px-1">
                  <p className="text-[10px] uppercase font-black tracking-widest text-neutral-500">{filtered.length} transacciones</p>
                  <p className="font-serif italic text-2xl md:text-3xl text-white">${totalFiltrado.toLocaleString('es-CL')}</p>
                </div>

                {/* Lista */}
                <div className="bg-white/[0.01] border border-white/5 overflow-hidden">
                  {filtered.length === 0 && (
                    <p className="text-center py-20 text-neutral-700 italic text-sm">Sin registros para este período.</p>
                  )}
                  {filtered.map((h, i) => (
                    <div key={`${h.id||''}-${i}`} className={`border-b border-white/[0.03] hover:bg-white/[0.01] transition-colors ${h.anulado ? 'opacity-50 bg-red-500/[0.03]' : ''}`}>
                      {/* Mobile */}
                      <div className="md:hidden p-4">
                        <div className="flex justify-between items-start mb-2">
                          <div className="min-w-0">
                            <p className="text-[10px] font-black uppercase tracking-widest text-white flex items-center gap-2">
                              {h.anulado && <span className="text-red-400 bg-red-500/10 px-1.5 py-0.5 text-[8px]">ANULADA</span>}
                              Mesa {h.mesa} · {h.waiter||'Admin'}
                            </p>
                            <p className="text-[9px] text-neutral-600 font-mono">{h.orderId} · {h.fecha} {h.hora||''}</p>
                            {h.descuento > 0 && <p className="text-[9px] text-red-400">−${h.descuento.toLocaleString('es-CL')} {h.descuentoMotivo}</p>}
                            {h.cliente && <p className="text-[9px] text-amber-400">📒 {h.cliente.nombre}</p>}
                            {h.anuladoMotivo && <p className="text-[9px] text-red-400">Motivo: {h.anuladoMotivo}</p>}
                          </div>
                          <span className={`text-[8px] font-black uppercase px-2 py-0.5 rounded-sm shrink-0 ${
                            h.metodoPago==='efectivo'   ? 'bg-emerald-500/10 text-emerald-400' :
                            h.metodoPago==='tarjeta'    ? 'bg-blue-500/10 text-blue-400' :
                            h.metodoPago==='transferencia' ? 'bg-purple-500/10 text-purple-400' :
                            h.metodoPago==='fiado'      ? 'bg-amber-500/10 text-amber-400' :
                            'bg-white/5 text-white/30'
                          }`}>{h.metodoPago||'—'}</span>
                        </div>
                        <div className="flex justify-between items-end">
                          <p className="text-[9px] text-neutral-600">{h.items?.length||0} items · propina {h.propinaPct||0}%</p>
                          <div className="flex items-center gap-3">
                            <p className={`font-serif italic text-xl ${h.anulado ? 'line-through text-white/30' : 'text-white'}`}>${(h.total||0).toLocaleString('es-CL')}</p>
                            {!h.anulado && (
                              <button onClick={() => { setCancelTarget(h); setCancelMotivo(''); }}
                                className="text-red-900 active:text-red-400 p-1" title="Anular">
                                <Ban size={14}/>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                      {/* Desktop */}
                      <div className="hidden md:grid grid-cols-[1fr_80px_60px_80px_140px_100px_140px_40px] items-center gap-3 px-6 py-4 text-[11px]">
                        <span className="font-mono text-white/50 truncate">
                          {h.anulado && <span className="text-red-400 bg-red-500/10 px-1.5 py-0.5 text-[8px] mr-2">ANULADA</span>}
                          {h.orderId||'—'}
                        </span>
                        <span className="text-neutral-500">{h.fecha}</span>
                        <span className="text-neutral-500">{h.hora||''}</span>
                        <span className="font-serif italic text-lg text-white">Mesa {h.mesa||'—'}</span>
                        <span className="uppercase tracking-widest text-neutral-400 font-bold text-[9px] truncate">{h.waiter||'Admin'}</span>
                        <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-sm w-fit ${
                          h.metodoPago==='efectivo'   ? 'bg-emerald-500/10 text-emerald-400' :
                          h.metodoPago==='tarjeta'    ? 'bg-blue-500/10 text-blue-400' :
                          h.metodoPago==='transferencia' ? 'bg-purple-500/10 text-purple-400' :
                          h.metodoPago==='fiado'      ? 'bg-amber-500/10 text-amber-400' :
                          'bg-white/5 text-white/30'
                        }`}>{h.metodoPago||'—'}</span>
                        <span className={`font-serif italic text-xl text-right ${h.anulado ? 'line-through text-white/30' : 'text-white'}`}>${(h.total||0).toLocaleString('es-CL')}</span>
                        {!h.anulado ? (
                          <button onClick={() => { setCancelTarget(h); setCancelMotivo(''); }}
                            className="text-red-900 hover:text-red-400 transition-all" title="Anular venta">
                            <Ban size={14}/>
                          </button>
                        ) : <span/>}
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>
            );
          })()}

          {/* ── STAFF ── */}
          {view === 'staff' && (() => {
            const sorted = Object.entries(staffPerformance).sort((a, b) => (b[1] as any).total - (a[1] as any).total);
            const maxTotal = sorted.length > 0 ? (sorted[0][1] as any).total : 0;
            const totalStaff = sorted.reduce((s, [, d]) => s + (d as any).total, 0);
            return (
              <motion.div key="staff" className="bg-white/[0.01] border border-white/5 p-6 md:p-12 mx-3 md:mx-0">
                <div className="flex items-center justify-between mb-8">
                  <div className="flex items-center gap-3">
                    <Users size={16} className="text-neutral-500"/>
                    <p className="text-[10px] tracking-[0.4em] text-neutral-500 uppercase font-black">Staff ROI · Rendimiento histórico</p>
                  </div>
                  <button onClick={fetchHistorial} className="text-[8px] uppercase tracking-widest text-white/40 hover:text-white border border-white/10 px-3 py-1">↻ Actualizar</button>
                </div>
                <div className="space-y-3">
                  {sorted.map(([name, d]: any, i: number) => {
                    const promedio = d.mesas > 0 ? d.total / d.mesas : 0;
                    const pct = maxTotal > 0 ? (d.total / maxTotal) * 100 : 0;
                    return (
                      <div key={`${name}-${i}`} className="p-4 md:p-5 border border-white/[0.05] bg-white/[0.01]">
                        <div className="flex items-start justify-between gap-4 mb-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <span className={`text-[10px] font-black w-7 h-7 flex items-center justify-center rounded-full ${i === 0 ? 'bg-emerald-500 text-black' : i === 1 ? 'bg-white/20 text-white' : 'bg-white/5 text-white/40'}`}>{i + 1}</span>
                            <div className="min-w-0">
                              <p className="text-[12px] uppercase font-black tracking-widest text-white truncate">{name}</p>
                              <p className="text-[9px] text-neutral-500 mt-0.5">{d.mesas} mesas · prom ${Math.round(promedio).toLocaleString('es-CL')} · propinas ${Math.round(d.propinas || 0).toLocaleString('es-CL')}</p>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="font-serif italic text-2xl text-white">${Math.round(d.total).toLocaleString('es-CL')}</p>
                            <p className="text-[8px] text-neutral-600 uppercase">Generado</p>
                          </div>
                        </div>
                        <div className="h-1 bg-white/5 rounded-full overflow-hidden">
                          <div className={`h-full transition-all duration-700 ${i === 0 ? 'bg-emerald-400' : 'bg-white/40'}`} style={{ width: `${pct}%` }}/>
                        </div>
                      </div>
                    );
                  })}
                  {sorted.length === 0 && <p className="text-neutral-700 text-center italic text-sm py-12">Esperando primeras ventas para mostrar ROI…</p>}
                  {sorted.length > 0 && (
                    <p className="text-[10px] text-neutral-500 text-center mt-4">
                      Total equipo: <span className="text-white font-bold">${Math.round(totalStaff).toLocaleString('es-CL')}</span> · {sorted.length} garzones activos
                    </p>
                  )}
                </div>
              </motion.div>
            );
          })()}

          {/* ── CONSOLIDADO MULTI-SUCURSAL ── */}
          {/* ── ACTIVIDAD ── */}
          {view === 'actividad' && (
            <motion.div key="actividad" initial={{ opacity:0 }} animate={{ opacity:1 }} className="px-3 md:px-0">
              <div className="flex items-center justify-between mb-4">
                <p className="text-[10px] uppercase tracking-widest font-black text-neutral-500">Audit Log · últimos {activity.length} eventos</p>
                <button onClick={fetchActivity} className="px-3 py-1 text-[8px] font-black uppercase tracking-widest border border-white/10 text-white/40 hover:text-white">↻ Actualizar</button>
              </div>
              {activity.length === 0 && <p className="text-center py-16 text-neutral-700 italic">Sin actividad registrada</p>}
              <div className="space-y-1">
                {activity.map((a: any, idx: number) => (
                  <div key={`${a.id}-${idx}`} className="border border-white/[0.04] bg-white/[0.01] px-4 py-3 flex items-center gap-3">
                    <span className={`text-[8px] font-black uppercase px-2 py-0.5 border rounded-sm ${
                      a.action.startsWith('login') || a.action === 'logout'
                        ? 'border-blue-500/30 text-blue-400 bg-blue-500/5'
                      : a.action === 'checkout'
                        ? 'border-emerald-500/30 text-emerald-400 bg-emerald-500/5'
                      : a.action.includes('cancel') || a.action.includes('failed')
                        ? 'border-red-500/30 text-red-400 bg-red-500/5'
                      : 'border-white/10 text-white/50'
                    }`}>{a.action}</span>
                    <div className="flex-1 min-w-0">
                      {a.detail && <p className="text-[11px] text-white truncate">{a.detail}</p>}
                      <p className="text-[9px] text-neutral-600">
                        {a.user || 'Sistema'}
                        {a.role && <span className="text-neutral-700"> · {a.role}</span>}
                      </p>
                    </div>
                    <p className="text-[9px] text-neutral-600 font-mono shrink-0">
                      {new Date(a.ts).toLocaleString('es-CL', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })}
                    </p>
                  </div>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* ═══════════════════════════════════════════════════════════════════
          MODALES (bottom-sheet en móvil, centrado en desktop)
      ═══════════════════════════════════════════════════════════════════ */}

      {/* Scanner QR ahora vive en /cocina — la caja no escanea. */}

      {/* Detalle mesa */}
      <AnimatePresence>
        {selectedMapTable && mapTableData && (
          <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }} className="fixed inset-0 z-[200] flex items-end md:items-center justify-center bg-black/95 backdrop-blur-xl">
            <motion.div initial={{ y:'100%' }} animate={{ y:0 }} exit={{ y:'100%' }} transition={{ type:'spring', damping:30 }}
              className="bg-[#0A0A0A] border border-white/10 w-full md:max-w-lg relative rounded-t-2xl md:rounded-none overflow-hidden"
            >
              <div className="p-6 md:p-10 border-b border-white/5">
                <button onClick={() => setSelectedMapTable(null)} className="absolute top-5 right-5 text-neutral-600"><X size={20}/></button>
                <p className="text-[9px] tracking-[0.5em] text-neutral-500 uppercase font-bold mb-1">
                  {mapTableData.tipoPedido === 'llevar' ? '🥡 Para Llevar' : mapTableData.tipoPedido === 'delivery' ? '🛵 Delivery' : 'Detalle'}
                </p>
                <h2 className="font-serif text-4xl md:text-5xl italic">
                  {mapTableData.tipoPedido && mapTableData.tipoPedido !== 'salon' ? (mapTableData.clienteNombre || `#${selectedMapTable}`) : `Mesa ${selectedMapTable}`}.
                </h2>
                <p className="text-[10px] text-neutral-500 uppercase tracking-widest mt-1 font-bold">{mapTableData.waiter}</p>
                {mapTableData.notasCliente && (
                  <p className="text-[10px] text-yellow-300 bg-yellow-500/10 border border-yellow-500/30 px-2 py-1 mt-2 uppercase font-bold">⚠ {mapTableData.notasCliente}</p>
                )}
              </div>
              <div className="p-6 md:p-10 max-h-48 md:max-h-64 overflow-y-auto space-y-3">
                {mapTableItems.length === 0 && <p className="text-neutral-600 italic text-sm text-center py-4">Sin items.</p>}
                {mapTableItems.map((item: any, i: number) => (
                  <div key={i} className="flex justify-between items-center">
                    <div>
                      <p className="text-[11px] uppercase font-bold tracking-widest text-white">{item.name}</p>
                      <p className="text-[9px] text-neutral-600 uppercase font-bold">{item.status==='sent' ? <span className="text-emerald-600">Enviado</span> : <span className="text-orange-500">Pendiente</span>}</p>
                    </div>
                    <span className="font-serif italic text-white">${item.price.toLocaleString('es-CL')}</span>
                  </div>
                ))}
              </div>
              <div className="p-6 md:p-10 border-t border-white/5 space-y-3">
                <div className="flex justify-between text-[11px] text-neutral-500 uppercase font-bold">
                  <span>Subtotal</span><span className="font-serif italic text-white text-lg">${mapSubtotal.toLocaleString('es-CL')}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-neutral-500 uppercase font-bold">Propina</span>
                  <div className="flex gap-2">
                    {[0,10,15].map(pct => (
                      <button key={pct} onClick={() => setTipPct(pct)} className={`px-3 py-1.5 text-[9px] font-black uppercase border transition-all ${tipPct===pct ? 'bg-white text-black border-white' : 'border-white/10 text-neutral-500'}`}>{pct}%</button>
                    ))}
                  </div>
                </div>
                {tipPct > 0 && (
                  <div className="flex justify-between text-[11px] text-neutral-500 uppercase font-bold">
                    <span>Propina ({tipPct}%)</span><span className="font-serif italic text-white text-lg">+${mapTip.toLocaleString('es-CL')}</span>
                  </div>
                )}
                <div className="flex justify-between pt-3 border-t border-white/5">
                  <span className="text-sm uppercase font-black text-white">Total</span>
                  <span className="font-serif italic text-white text-3xl">${mapTotal.toLocaleString('es-CL')}</span>
                </div>
                <button onClick={() => openCheckout(selectedMapTable)} className="w-full py-4 md:py-5 bg-white text-black text-[10px] font-black uppercase tracking-[0.5em] active:scale-95 transition-all mt-1">
                  Cobrar Mesa
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Pedido manual */}
      <AnimatePresence>
        {showManualOrder && (
          <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }} className="fixed inset-0 z-[200] flex items-end md:items-center justify-center bg-black/95 backdrop-blur-xl">
            <motion.div initial={{ y:'100%' }} animate={{ y:0 }} exit={{ y:'100%' }} transition={{ type:'spring', damping:30 }}
              className="bg-[#0A0A0A] border border-white/10 w-full md:max-w-3xl relative flex flex-col rounded-t-2xl md:rounded-none"
              style={{ maxHeight: '92vh' }}
            >
              <div className="p-5 md:p-10 border-b border-white/5 shrink-0 flex items-center justify-between">
                <div>
                  <p className="text-[9px] tracking-[0.5em] text-neutral-500 uppercase font-bold mb-0.5">
                    {manualStep===1 ? '01. Seleccionar Mesa' : `02. Mesa ${manualTable} — Agregar Items`}
                  </p>
                  <h2 className="font-serif text-3xl md:text-4xl italic">Pedido Manual.</h2>
                </div>
                <button onClick={() => setShowManualOrder(false)} className="text-neutral-600 hover:text-white ml-4"><X size={20}/></button>
              </div>

              {manualStep === 1 && (
                <div className="p-5 md:p-10 overflow-y-auto">
                  <p className="text-[9px] text-neutral-500 uppercase font-bold tracking-widest mb-4">Elige la mesa:</p>
                  <div className="grid grid-cols-6 gap-2 md:gap-3">
                    {Array.from({ length:18 }, (_,i) => i+1).map(num => {
                      const occupied = syncedTables[num]?.items?.length > 0;
                      return (
                        <button key={num} onClick={() => { setManualTable(num); setManualStep(2); }}
                          className={`aspect-square border flex flex-col items-center justify-center transition-all active:scale-95 ${occupied ? 'border-orange-400/50 bg-orange-400/5 text-orange-400' : 'border-white/10 text-white/40 active:border-white active:text-white'}`}
                        >
                          <span className="text-[6px] uppercase font-black">Mesa</span>
                          <span className="text-lg md:text-xl font-serif italic">{num}</span>
                          {occupied && <span className="text-[5px] uppercase font-bold opacity-60">Activa</span>}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {manualStep === 2 && (
                <div className="flex flex-col md:flex-row flex-1 overflow-hidden">
                  {/* Sidebar: categorías */}
                  <div className="md:w-44 border-b md:border-b-0 md:border-r border-white/5 flex md:flex-col flex-row overflow-x-auto md:overflow-y-auto py-2 md:py-4 px-2 md:px-2 items-center md:items-stretch gap-1 bg-black shrink-0 md:max-h-none max-h-14">
                    <button onClick={() => { setManualCategory('★ Favoritos'); setManualSearch(''); }}
                      className={`shrink-0 px-3 py-2 text-[9px] tracking-[0.2em] font-black uppercase transition-all whitespace-nowrap ${manualCategory==='★ Favoritos' ? 'bg-emerald-500/10 text-emerald-400' : 'text-white/30'}`}>
                      ★ Favoritos
                    </button>
                    {MENU_CATS.map(cat => (
                      <button key={cat} onClick={() => { setManualCategory(cat); setManualSearch(''); }}
                        className={`shrink-0 px-3 py-2 text-[9px] tracking-[0.15em] font-black uppercase transition-all whitespace-nowrap text-left ${manualCategory===cat ? 'bg-white/5 text-white' : 'text-white/30'}`}>
                        {cat}
                      </button>
                    ))}
                  </div>
                  {/* Buscador + Items */}
                  <div className="flex-1 flex flex-col overflow-hidden">
                    <div className="border-b border-white/5 px-3 py-2 flex items-center gap-2 shrink-0">
                      <input
                        type="text" value={manualSearch}
                        onChange={e => setManualSearch(e.target.value)}
                        placeholder="Buscar producto, código..."
                        className="flex-1 bg-transparent outline-none text-[12px] text-white placeholder-white/20"
                      />
                      {manualSearch && (
                        <button onClick={() => setManualSearch('')} className="text-white/30"><X size={14}/></button>
                      )}
                    </div>
                    <div className="flex-1 overflow-y-auto p-3 md:p-4 space-y-1">
                      {(() => {
                        const list = manualSearch.trim()
                          ? searchMenu(manualSearch, 40)
                          : manualCategory === '★ Favoritos'
                            ? getFavoritos()
                            : (menuWithRecipes[manualCategory] || []);
                        if (list.length === 0) return <p className="text-center py-12 text-neutral-700 italic">{manualSearch ? `Sin resultados para "${manualSearch}"` : 'Sin productos'}</p>;
                        return list.map(item => (
                          <button key={item.id} onClick={() => openModifier(item)}
                            className="w-full flex justify-between items-center p-3 border border-white/5 active:bg-white/[0.04] hover:border-white/20 text-left transition-all"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="text-[9px] text-neutral-500 uppercase font-bold mb-0.5 truncate">{item.sub || item.cat}</p>
                              <p className="text-sm font-light truncate">{item.name}</p>
                            </div>
                            <span className="font-serif italic text-neutral-300 text-base ml-3 shrink-0">${item.price.toLocaleString('es-CL')}</span>
                          </button>
                        ));
                      })()}
                    </div>
                  </div>
                  {/* Order summary */}
                  <div className="md:w-64 border-t md:border-t-0 md:border-l border-white/5 flex flex-col p-4 md:p-8 bg-black shrink-0 max-h-48 md:max-h-none">
                    <p className="text-[9px] tracking-[0.4em] text-neutral-500 uppercase font-bold mb-3">Selección</p>
                    <div className="flex-1 overflow-y-auto space-y-2 min-h-0">
                      {manualItems.length === 0 && <p className="text-neutral-700 italic text-xs text-center py-2">Sin items</p>}
                      {manualItems.map((item) => (
                        <div key={item.tempId} className="flex justify-between items-start gap-1">
                          <div className="min-w-0">
                            <p className="text-[10px] uppercase font-bold text-white truncate">{item.name}</p>
                            {item.nota && <p className="text-[8px] text-orange-400/80 font-bold leading-tight">{item.nota}</p>}
                          </div>
                          <button onClick={() => removeManualItem(item.tempId)} className="text-red-900 active:text-red-500 p-1 shrink-0"><Trash2 size={12}/></button>
                        </div>
                      ))}
                    </div>
                    {manualItems.length > 0 && (
                      <div className="pt-3 border-t border-white/5 mt-2">
                        <div className="flex justify-between mb-3">
                          <span className="text-[10px] uppercase font-bold text-neutral-500">Total</span>
                          <span className="font-serif italic text-lg">${manualItems.reduce((s,i)=>s+i.price,0).toLocaleString('es-CL')}</span>
                        </div>
                        <button onClick={confirmManualOrder} className="w-full py-3 bg-white text-black text-[9px] font-black uppercase tracking-widest active:scale-95 flex items-center justify-center gap-2">
                          <Send size={11}/> Confirmar
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── MODAL MODIFICADORES ── */}
      <AnimatePresence>
        {modItem && (
          <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }} className="fixed inset-0 z-[400] flex items-end justify-center bg-black/95 backdrop-blur-xl">
            <motion.div initial={{ y:'100%' }} animate={{ y:0 }} exit={{ y:'100%' }} transition={{ type:'spring', damping:30 }}
              className="bg-[#0A0A0A] border border-white/10 p-6 md:p-10 w-full md:max-w-lg relative rounded-t-2xl"
            >
              <button onClick={() => setModItem(null)} className="absolute top-5 right-5 text-neutral-500"><X size={20}/></button>
              <p className="text-[9px] tracking-[0.5em] text-neutral-500 uppercase font-bold mb-0.5">Modificadores</p>
              <h3 className="font-serif italic text-2xl mb-1">{modItem.name}</h3>
              <p className="text-[9px] text-neutral-600 font-mono mb-5">${modItem.price.toLocaleString('es-CL')}</p>

              {/* Quick mods */}
              <div className="flex flex-wrap gap-2 mb-5">
                {currentMods.map(m => (
                  <button key={m} onClick={() => setModSel(s => s.includes(m) ? s.filter(x=>x!==m) : [...s,m])}
                    className={`px-3 py-2 text-[9px] font-black uppercase border transition-all active:scale-95 ${
                      modSel.includes(m) ? 'bg-white text-black border-white' : 'border-white/10 text-white/40 hover:border-white/30'
                    }`}
                  >{m}</button>
                ))}
              </div>

              {/* Nota libre */}
              <input
                type="text" value={modNote} onChange={e => setModNote(e.target.value)}
                placeholder="Nota personalizada..."
                className="w-full bg-transparent border-b border-white/10 py-3 outline-none text-[11px] text-white placeholder-white/20 focus:border-white transition-colors mb-6"
              />

              <div className="flex gap-3">
                <button onClick={() => { addManualItem(modItem); setModItem(null); }}
                  className="flex-1 py-4 border border-white/10 text-[10px] font-black uppercase tracking-widest text-white/50 hover:bg-white/5 transition-all">
                  Sin modificar
                </button>
                <button onClick={confirmModifier}
                  className="flex-1 py-4 bg-white text-black text-[10px] font-black uppercase tracking-widest active:scale-95 transition-all">
                  + Agregar
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Movimiento */}
      <AnimatePresence>
        {showMovModal && (
          <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }} className="fixed inset-0 z-[100] flex items-end md:items-center justify-center bg-black/95 backdrop-blur-xl">
            <motion.div initial={{ y:'100%' }} animate={{ y:0 }} exit={{ y:'100%' }} transition={{ type:'spring', damping:30 }}
              className="bg-[#0A0A0A] border border-white/10 p-8 md:p-16 w-full md:max-w-xl text-center relative rounded-t-2xl md:rounded-none"
            >
              <button onClick={() => setShowMovModal(false)} className="absolute top-5 right-5 text-neutral-500"><X size={22}/></button>
              <h2 className="font-serif text-3xl md:text-5xl mb-8 md:mb-12 italic">Registro de Caja.</h2>
              <div className="space-y-6">
                <input type="text" value={movConcepto} onChange={e => setMovConcepto(e.target.value)}
                  placeholder="CONCEPTO" className="w-full bg-transparent border-b border-white/10 py-3 outline-none text-center tracking-[0.3em] focus:border-white text-[11px] uppercase font-bold text-white"/>
                <div className="flex gap-3">
                  <button onClick={() => setMovTipo('ingreso')} className={`flex-1 py-4 border text-[10px] font-black tracking-[0.2em] uppercase ${movTipo==='ingreso' ? 'border-emerald-500 bg-emerald-500/10 text-emerald-500' : 'border-emerald-500/20 text-emerald-500/40'}`}>Ingreso (+)</button>
                  <button onClick={() => setMovTipo('egreso')}  className={`flex-1 py-4 border text-[10px] font-black tracking-[0.2em] uppercase ${movTipo==='egreso'  ? 'border-red-500 bg-red-500/10 text-red-500'     : 'border-red-500/20 text-red-500/40'}`}>Egreso (-)</button>
                </div>
                <input type="number" value={movMonto} onChange={e => setMovMonto(e.target.value)}
                  placeholder="MONTO $" className="w-full bg-transparent border-b border-white/10 py-4 outline-none text-center font-serif text-5xl md:text-6xl italic text-white" inputMode="numeric"/>
                <button onClick={saveMovimiento} disabled={!movConcepto||!movMonto}
                  className="w-full py-6 bg-white text-black text-[11px] font-black tracking-[0.8em] uppercase disabled:opacity-30 active:scale-95 transition-all">
                  Guardar en Libro
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Arqueo */}
      <AnimatePresence>
        {showArqueoModal && (
          <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }} className="fixed inset-0 z-[100] flex items-end md:items-center justify-center bg-black/95 backdrop-blur-xl">
            <motion.div initial={{ y:'100%' }} animate={{ y:0 }} exit={{ y:'100%' }} transition={{ type:'spring', damping:30 }}
              className="bg-[#0A0A0A] border border-white/10 p-6 md:p-16 w-full md:max-w-xl relative rounded-t-2xl md:rounded-none overflow-y-auto"
              style={{ maxHeight:'92vh' }}
            >
              <button onClick={() => setShowArqueoModal(false)} className="absolute top-5 right-5 text-neutral-500"><X size={22}/></button>
              <h2 className="font-serif text-3xl md:text-5xl mb-2 italic text-center">Arqueo Ciego.</h2>
              <p className="text-[9px] text-neutral-500 uppercase tracking-widest text-center mb-6 font-bold">Cantidades por denominación</p>
              <div className="grid grid-cols-2 gap-3 mb-6">
                {[
                  { key:'b20', label:'$20.000' }, { key:'b10', label:'$10.000' },
                  { key:'b5',  label:'$5.000'  }, { key:'b2',  label:'$2.000'  },
                  { key:'b1',  label:'$1.000'  }, { key:'m500',label:'$500'    },
                  { key:'m100',label:'$100'    }, { key:'m50', label:'$50'     },
                ].map(({ key, label }) => (
                  <div key={key} className="flex flex-col gap-1">
                    <label className="text-[8px] uppercase font-black text-neutral-500 tracking-widest">{label}</label>
                    <input type="number" min="0" inputMode="numeric"
                      value={(arqueo as any)[key]} onChange={e => setArqueo(p => ({ ...p, [key]: e.target.value }))}
                      placeholder="0" className="bg-transparent border-b border-white/10 py-2 outline-none text-center font-serif text-xl md:text-2xl italic text-white focus:border-white transition-colors"/>
                  </div>
                ))}
              </div>
              <div className="flex justify-between items-center mb-5 p-4 border border-white/5 bg-white/[0.02]">
                <span className="text-[10px] uppercase font-black text-neutral-400 tracking-widest">Total</span>
                <span className="font-serif italic text-3xl md:text-4xl text-white">${totalArqueo.toLocaleString('es-CL')}</span>
              </div>
              <button onClick={saveArqueo} className="w-full py-5 bg-white text-black text-[11px] font-black tracking-[0.5em] uppercase active:scale-95 transition-all">
                Guardar Arqueo
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── MODAL COBRO MESA ── */}
      <AnimatePresence>
        {checkoutData && (
          <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }} className="fixed inset-0 z-[300] flex items-end md:items-center justify-center bg-black/95 backdrop-blur-xl">
            <motion.div initial={{ y:'100%' }} animate={{ y:0 }} exit={{ y:'100%' }} transition={{ type:'spring', damping:30 }}
              className="bg-[#0A0A0A] border border-white/10 p-8 md:p-14 w-full md:max-w-md text-center relative rounded-t-2xl md:rounded-none"
            >
              <button onClick={() => setCheckoutData(null)} className="absolute top-5 right-5 text-neutral-500"><X size={22}/></button>
              <p className="text-[9px] tracking-[0.5em] text-neutral-500 uppercase font-bold mb-1">Cobro</p>
              <h2 className="font-serif text-4xl md:text-5xl italic mb-8">Mesa {checkoutData.tableId}.</h2>

              {/* Resumen */}
              <div className="space-y-2 text-left mb-8">
                <div className="flex justify-between text-[11px] text-neutral-500 uppercase font-bold">
                  <span>Subtotal</span><span className="font-serif italic text-white text-lg">${checkoutData.subtotal.toLocaleString('es-CL')}</span>
                </div>
                {checkoutTotals && checkoutTotals.descMonto > 0 && (
                  <div className="flex justify-between text-[11px] text-red-400 uppercase font-bold">
                    <span>Descuento {discReason ? `(${discReason})` : ''}</span>
                    <span className="font-serif italic text-lg">−${checkoutTotals.descMonto.toLocaleString('es-CL')}</span>
                  </div>
                )}
                {checkoutTotals && checkoutTotals.tip > 0 && (
                  <div className="flex justify-between text-[11px] text-neutral-500 uppercase font-bold">
                    <span>Propina ({tipPct}%)</span><span className="font-serif italic text-white text-lg">+${checkoutTotals.tip.toLocaleString('es-CL')}</span>
                  </div>
                )}
                <div className="flex justify-between pt-3 border-t border-white/10">
                  <span className="text-sm uppercase font-black text-white">Total</span>
                  <span className="font-serif italic text-3xl text-white">${(checkoutTotals?.total ?? checkoutData.total).toLocaleString('es-CL')}</span>
                </div>
              </div>

              {/* Descuento */}
              <details className="mb-4 border border-white/5 p-3" open={(checkoutTotals?.descMonto ?? 0) > 0 || !!discReason}>
                <summary className="text-[10px] uppercase font-black tracking-widest text-neutral-400 cursor-pointer flex items-center justify-between">
                  <span>🎁 Aplicar descuento</span>
                  {checkoutTotals && checkoutTotals.descMonto > 0 && <span className="text-red-400">−${checkoutTotals.descMonto.toLocaleString('es-CL')}</span>}
                </summary>
                <div className="grid grid-cols-2 gap-3 mt-3">
                  <div>
                    <label className="text-[8px] uppercase font-black text-neutral-500 tracking-widest block mb-1">Por porcentaje</label>
                    <div className="flex items-center gap-1">
                      <input type="number" placeholder="0" value={discPct} onChange={e => setDiscPct(e.target.value)}
                        className="flex-1 bg-transparent border-b border-white/10 py-2 outline-none text-center font-mono text-white"/>
                      <span className="text-white/40 text-sm">%</span>
                    </div>
                  </div>
                  <div>
                    <label className="text-[8px] uppercase font-black text-neutral-500 tracking-widest block mb-1">Por monto fijo</label>
                    <div className="flex items-center gap-1">
                      <span className="text-white/40 text-sm">$</span>
                      <input type="number" placeholder="0" value={discAmt} onChange={e => setDiscAmt(e.target.value)}
                        className="flex-1 bg-transparent border-b border-white/10 py-2 outline-none text-center font-mono text-white"/>
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1 mt-3">
                  {['Cortesía','Cliente VIP','2x1','Empleado','Cumpleaños','Promo'].map(r => (
                    <button key={r} onClick={() => setDiscReason(r)}
                      className={`px-2 py-1 text-[8px] font-black uppercase border transition-all ${discReason === r ? 'bg-white text-black border-white' : 'border-white/10 text-white/40'}`}>{r}</button>
                  ))}
                  <input type="text" placeholder="Otro motivo" value={discReason} onChange={e => setDiscReason(e.target.value)}
                    className="flex-1 min-w-[100px] bg-transparent border-b border-white/10 px-2 py-1 outline-none text-[10px] text-white placeholder-white/30"/>
                </div>
              </details>

              {/* Selector modo de cobro */}
              <div className="grid grid-cols-3 gap-1 mb-5 p-1 bg-white/[0.03] border border-white/5">
                {([
                  { id: 'none',   label: '👤 Único'   },
                  { id: 'even',   label: '➗ Partes iguales' },
                  { id: 'byItem', label: '📋 Por item' },
                ] as { id: SplitMode; label: string }[]).map(m => (
                  <button key={m.id}
                    onClick={() => {
                      setSplitMode(m.id);
                      if (m.id === 'even') initSplit(splitN, checkoutData.total);
                      if (m.id === 'byItem') setPaidItemIds(new Set());
                    }}
                    className={`py-2 text-[9px] font-black uppercase tracking-widest transition-all ${splitMode === m.id ? 'bg-white text-black' : 'text-white/40 hover:text-white'}`}>
                    {m.label}
                  </button>
                ))}
              </div>

              {/* Propina personalizada — siempre visible */}
              <div className="mb-4 flex items-center justify-between text-[10px]">
                <span className="text-neutral-500 uppercase font-bold">Propina personalizada</span>
                <div className="flex items-center gap-2">
                  <input type="number" inputMode="numeric" placeholder="0" value={tipCustom}
                    onChange={e => { setTipCustom(e.target.value); const v = parseInt(e.target.value)||0; setTipPct(v); }}
                    className="w-16 bg-transparent border-b border-white/10 py-1 outline-none text-center text-white font-mono"/>
                  <span className="text-white/40">%</span>
                </div>
              </div>

              {splitMode === 'none' ? (
                <>
                  {/* Método de pago — pago único */}
                  <p className="text-[9px] tracking-widest text-neutral-500 uppercase font-bold mb-3">Método de pago</p>
                  <div className="grid grid-cols-2 gap-2 mb-3">
                    {(['efectivo','tarjeta','transferencia','fiado'] as const).map(m => (
                      <button key={m} onClick={() => setPayMethod(m)}
                        className={`py-3 border text-[9px] font-black uppercase tracking-wider transition-all active:scale-95 ${
                          payMethod===m ? 'bg-white text-black border-white' : 'border-white/10 text-white/40 hover:border-white/30'
                        }`}
                      >
                        {m==='efectivo' ? '💵 Efectivo' : m==='tarjeta' ? '💳 Tarjeta' : m==='transferencia' ? '📲 Transfer' : '📒 Fiado'}
                      </button>
                    ))}
                  </div>
                  {/* Fiado: seleccionar cliente */}
                  {payMethod === 'fiado' && (
                    <div className="mb-4 p-3 border border-amber-500/30 bg-amber-500/5">
                      <p className="text-[9px] uppercase font-black tracking-widest text-amber-400 mb-2">Cliente a fiar</p>
                      {fiadoCliente ? (
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-[11px] font-bold text-white">{fiadoCliente.nombre}</p>
                            <p className="text-[9px] text-amber-400">Deuda actual: ${(fiadoCliente.deuda || 0).toLocaleString('es-CL')}</p>
                          </div>
                          <button onClick={() => setFiadoCliente(null)} className="text-white/40 hover:text-white"><X size={14}/></button>
                        </div>
                      ) : (
                        <>
                          <input type="text" value={fiadoSearch} onChange={e => setFiadoSearch(e.target.value)}
                            placeholder="Buscar o crear cliente..."
                            className="w-full bg-transparent border-b border-white/10 py-2 outline-none text-[11px] text-white"/>
                          <div className="space-y-1 max-h-32 overflow-y-auto mt-2">
                            {clientes.filter(c => c.nombre.toLowerCase().includes(fiadoSearch.toLowerCase())).slice(0, 5).map((c: any) => (
                              <button key={c.id} onClick={() => setFiadoCliente(c)}
                                className="w-full text-left p-2 border border-white/5 hover:border-white/20 text-[10px]">
                                {c.nombre} {c.deuda > 0 && <span className="text-amber-400">· debe ${c.deuda.toLocaleString('es-CL')}</span>}
                              </button>
                            ))}
                            {fiadoSearch && !clientes.find(c => c.nombre.toLowerCase() === fiadoSearch.toLowerCase()) && (
                              <button onClick={async () => {
                                const res = await fetch('/api/clientes', {
                                  method: 'POST', headers: { 'Content-Type': 'application/json' },
                                  body: JSON.stringify({ nombre: fiadoSearch })
                                });
                                const d = await res.json();
                                if (d.ok) { setFiadoCliente(d.cliente); setClientes(cs => [...cs, d.cliente]); }
                              }}
                                className="w-full p-2 text-[10px] border border-dashed border-amber-500/40 text-amber-400">
                                + Crear cliente "{fiadoSearch}"
                              </button>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  )}
                  {/* Vuelto */}
                  {payMethod === 'efectivo' && checkoutTotals && (
                    <div className="mb-5">
                      <input type="number" inputMode="numeric" value={cashReceived} onChange={e => setCashReceived(e.target.value)}
                        placeholder="Efectivo recibido $"
                        className="w-full bg-transparent border-b border-white/10 py-3 outline-none text-center font-serif text-3xl italic text-white focus:border-white transition-colors"
                      />
                      {cashReceived && parseInt(cashReceived) >= checkoutTotals.total && (
                        <p className="mt-2 text-emerald-400 font-black text-sm tracking-widest">
                          Vuelto: ${(parseInt(cashReceived) - checkoutTotals.total).toLocaleString('es-CL')}
                        </p>
                      )}
                      {cashReceived && parseInt(cashReceived) < checkoutTotals.total && (
                        <p className="mt-2 text-red-400 font-black text-sm tracking-widest">
                          Faltan: ${(checkoutTotals.total - parseInt(cashReceived)).toLocaleString('es-CL')}
                        </p>
                      )}
                    </div>
                  )}
                  <button onClick={confirmCheckout}
                    disabled={(payMethod==='efectivo' && !!cashReceived && checkoutTotals && parseInt(cashReceived) < checkoutTotals.total) || (payMethod === 'fiado' && !fiadoCliente)}
                    className="w-full py-5 bg-white text-black text-[11px] font-black uppercase tracking-[0.5em] active:scale-95 transition-all disabled:opacity-30"
                  >
                    {payMethod === 'fiado' ? 'Cargar a Cuenta' : 'Confirmar Cobro'}
                  </button>
                </>
              ) : splitMode === 'byItem' ? (
                <>
                  {/* Pago por item */}
                  <p className="text-[9px] tracking-widest text-neutral-500 uppercase font-bold mb-3">Toca los items que se pagan ahora</p>
                  <div className="space-y-1 mb-4 max-h-56 overflow-y-auto">
                    {(syncedTables[checkoutData.tableId]?.items || []).map((it: any, idx: number) => {
                      const isPaid = paidItemIds.has(it.tempId ?? idx);
                      return (
                        <button key={it.tempId ?? idx}
                          onClick={() => setPaidItemIds(s => {
                            const n = new Set(s); const k = it.tempId ?? idx;
                            if (n.has(k)) n.delete(k); else n.add(k);
                            return n;
                          })}
                          className={`w-full text-left p-3 border flex justify-between items-center transition-all ${isPaid ? 'border-emerald-500/40 bg-emerald-500/10' : 'border-white/10 hover:border-white/20'}`}>
                          <div className="flex items-center gap-2">
                            <div className={`w-4 h-4 rounded-sm border flex items-center justify-center ${isPaid ? 'bg-emerald-500 border-emerald-500 text-black' : 'border-white/20'}`}>
                              {isPaid && <span className="text-[10px]">✓</span>}
                            </div>
                            <span className="text-[11px] text-white">{it.name}</span>
                          </div>
                          <span className="font-serif italic text-base">${(it.price||0).toLocaleString('es-CL')}</span>
                        </button>
                      );
                    })}
                  </div>
                  {(() => {
                    const items = syncedTables[checkoutData.tableId]?.items || [];
                    const selSub = items.reduce((s: number, it: any, idx: number) => paidItemIds.has(it.tempId ?? idx) ? s + (it.price||0) : s, 0);
                    const selTip = Math.round(selSub * tipPct / 100);
                    const selTotal = selSub + selTip;
                    return (
                      <div className="p-3 border border-white/10 bg-white/[0.02] mb-4 text-[11px] space-y-1">
                        <div className="flex justify-between"><span className="text-neutral-500 uppercase font-bold">A cobrar</span><span className="font-serif italic text-2xl text-white">${selTotal.toLocaleString('es-CL')}</span></div>
                        <div className="text-[9px] text-neutral-600">Subtotal ${selSub.toLocaleString('es-CL')} + propina ${selTip.toLocaleString('es-CL')}</div>
                      </div>
                    );
                  })()}
                  <div className="grid grid-cols-3 gap-2 mb-4">
                    {(['efectivo','tarjeta','transferencia'] as const).map(m => (
                      <button key={m} onClick={() => setPayMethod(m)}
                        className={`py-3 border text-[9px] font-black uppercase tracking-wider transition-all ${payMethod===m ? 'bg-white text-black border-white' : 'border-white/10 text-white/40'}`}>
                        {m==='efectivo' ? '💵' : m==='tarjeta' ? '💳' : '📲'} {m}
                      </button>
                    ))}
                  </div>
                  <button onClick={() => {
                    // Cobrar SOLO los items seleccionados — modifica la mesa en lugar de cerrarla
                    const items = syncedTables[checkoutData.tableId]?.items || [];
                    const paid = items.filter((it: any, idx: number) => paidItemIds.has(it.tempId ?? idx));
                    const rest = items.filter((it: any, idx: number) => !paidItemIds.has(it.tempId ?? idx));
                    if (paid.length === 0) return;
                    const sub = paid.reduce((s: number, i: any) => s + (i.price||0), 0);
                    const tip = Math.round(sub * tipPct / 100);
                    const total = sub + tip;
                    const t = syncedTables[checkoutData.tableId];
                    // history
                    fetch('/api/history', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        mesa: checkoutData.tableId, waiter: t?.waiter || 'Admin',
                        orderId: t?.orderId, items: paid,
                        subtotal: sub, tip, total,
                        metodoPago: payMethod, propinaPct: tipPct,
                        hora: new Date().toLocaleTimeString('es-CL', { hour:'2-digit', minute:'2-digit' }),
                      }),
                    });
                    // Si quedan items, actualizar mesa; si no, liberar
                    if (rest.length === 0) {
                      const n = { ...syncedTables }; delete n[checkoutData.tableId];
                      setTables(n);
                    } else {
                      setTables({ ...syncedTables, [checkoutData.tableId]: { ...t, items: rest } });
                    }
                    setCheckoutData(null);
                    setSelectedMapTable(null);
                  }}
                  disabled={paidItemIds.size === 0}
                  className="w-full py-5 bg-emerald-500 text-black text-[11px] font-black uppercase tracking-[0.4em] active:scale-95 transition-all disabled:opacity-30">
                    Cobrar selección
                  </button>
                </>
              ) : (
                <>
                  {/* Número de personas */}
                  <div className="flex items-center justify-between mb-4">
                    <span className="text-[9px] uppercase font-black tracking-widest text-neutral-500">Personas</span>
                    <div className="flex items-center gap-3">
                      <button onClick={() => { const n = Math.max(2, splitN-1); setSplitN(n); initSplit(n, checkoutData.total); }}
                        className="w-8 h-8 border border-white/10 text-white/60 hover:border-white/30 transition-all text-lg font-light">−</button>
                      <span className="font-serif italic text-2xl w-6 text-center">{splitN}</span>
                      <button onClick={() => { const n = Math.min(10, splitN+1); setSplitN(n); initSplit(n, checkoutData.total); }}
                        className="w-8 h-8 border border-white/10 text-white/60 hover:border-white/30 transition-all text-lg font-light">+</button>
                    </div>
                  </div>

                  {/* Partes */}
                  <div className="space-y-3 mb-5 max-h-60 overflow-y-auto">
                    {splitParts.map((p, i) => (
                      <div key={i} className="flex items-center gap-2 p-3 border border-white/5 bg-white/[0.02]">
                        <span className="text-[9px] font-black text-neutral-500 uppercase w-14 shrink-0">P. {i+1}</span>
                        <input
                          type="number" inputMode="numeric"
                          value={p.monto}
                          onChange={e => setSplitParts(ps => ps.map((x,j) => j===i ? { ...x, monto: e.target.value } : x))}
                          className="flex-1 bg-transparent border-b border-white/10 py-1 outline-none text-center font-serif text-xl italic text-white focus:border-white transition-colors min-w-0"
                        />
                        <span className="text-[8px] text-neutral-600 shrink-0">$</span>
                        <div className="flex gap-1 shrink-0">
                          {(['efectivo','tarjeta','transferencia'] as const).map(m => (
                            <button key={m}
                              onClick={() => setSplitParts(ps => ps.map((x,j) => j===i ? { ...x, metodo: m } : x))}
                              className={`px-1.5 py-1 text-[7px] font-black uppercase border transition-all ${p.metodo===m ? 'bg-white text-black border-white' : 'border-white/10 text-white/30'}`}
                              title={m}
                            >{m==='efectivo'?'💵':m==='tarjeta'?'💳':'📲'}</button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Diferencia */}
                  <div className={`flex justify-between items-center mb-5 px-1 text-[10px] font-black uppercase tracking-widest ${Math.abs(splitTotal - checkoutData.total) < 2 ? 'text-emerald-400' : 'text-orange-400'}`}>
                    <span>Asignado</span>
                    <span>${splitTotal.toLocaleString('es-CL')} / ${checkoutData.total.toLocaleString('es-CL')}</span>
                  </div>

                  <button onClick={confirmCheckout}
                    disabled={Math.abs(splitTotal - checkoutData.total) > 50}
                    className="w-full py-5 bg-white text-black text-[11px] font-black uppercase tracking-[0.5em] active:scale-95 transition-all disabled:opacity-30"
                  >
                    Confirmar Cobro Dividido
                  </button>
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Cierre de Caja Z */}
      <AnimatePresence>
        {showCerrarCaja && (
          <CierreZModal onClose={() => setShowCerrarCaja(false)} mesasActivas={mesasActivas}/>
        )}
      </AnimatePresence>

      {/* Modal anular venta */}
      <AnimatePresence>
        {cancelTarget && (
          <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }} className="fixed inset-0 z-[400] flex items-center justify-center bg-black/95 backdrop-blur-xl p-6">
            <motion.div initial={{ y:30, opacity:0 }} animate={{ y:0, opacity:1 }} exit={{ y:30, opacity:0 }}
              className="bg-[#0A0A0A] border border-red-500/30 w-full max-w-md p-8 relative">
              <button onClick={() => setCancelTarget(null)} className="absolute top-5 right-5 text-neutral-500"><X size={20}/></button>
              <Ban size={24} className="text-red-400 mb-3"/>
              <p className="text-[9px] tracking-[0.5em] text-red-400 uppercase font-bold mb-0.5">Anular venta</p>
              <h2 className="font-serif italic text-2xl mb-3">¿Anular ticket?</h2>
              <div className="border border-white/10 bg-white/[0.02] p-3 mb-4 text-[11px]">
                <p>Mesa <span className="font-bold">{cancelTarget.mesa}</span> · {cancelTarget.fecha} {cancelTarget.hora}</p>
                <p className="text-neutral-500">{cancelTarget.orderId} · {cancelTarget.waiter}</p>
                <p className="font-serif italic text-2xl text-white mt-1">${(cancelTarget.total || 0).toLocaleString('es-CL')}</p>
              </div>
              <p className="text-[10px] text-neutral-500 mb-2">El stock de ingredientes se devolverá automáticamente al inventario.</p>
              <p className="text-[10px] uppercase tracking-widest font-black text-neutral-400 mb-2">Motivo (obligatorio)</p>
              <div className="flex flex-wrap gap-1 mb-3">
                {['Error de cobro', 'Cliente arrepentido', 'Plato mal preparado', 'Duplicado', 'Otro'].map(m => (
                  <button key={m} onClick={() => setCancelMotivo(m)}
                    className={`px-2 py-1 text-[8px] font-black uppercase border ${cancelMotivo === m ? 'bg-white text-black border-white' : 'border-white/10 text-white/40'}`}>{m}</button>
                ))}
              </div>
              <input type="text" value={cancelMotivo} onChange={e => setCancelMotivo(e.target.value)}
                placeholder="Detalle del motivo..."
                className="w-full bg-transparent border-b border-white/10 py-2 outline-none text-[11px] text-white mb-5"/>
              <div className="flex gap-3">
                <button onClick={() => setCancelTarget(null)} className="flex-1 py-3 border border-white/10 text-[10px] font-black uppercase tracking-widest hover:bg-white/5">Cancelar</button>
                <button onClick={async () => {
                  if (!cancelMotivo.trim()) { alert('Indica un motivo'); return; }
                  const res = await fetch('/api/history/cancel', {
                    method: 'POST', headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ ticketId: cancelTarget.id, motivo: cancelMotivo.trim() }),
                  });
                  const d = await res.json();
                  if (d.ok) {
                    setCancelTarget(null); setCancelMotivo('');
                    await fetchHistorial();
                    await fetchInventory();
                  } else {
                    alert(d.error || 'Error');
                  }
                }} disabled={!cancelMotivo.trim()}
                  className="flex-1 py-3 bg-red-500 text-white text-[10px] font-black uppercase tracking-widest active:scale-95 disabled:opacity-30">
                  Anular Venta
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="fixed inset-0 pointer-events-none opacity-[0.03] z-[-1] bg-[url('https://grainy-gradients.vercel.app/noise.svg')]"/>
      <style jsx global>{`* { -webkit-tap-highlight-color: transparent; } @media print { .no-print { display: none !important; } .print-ticket { display: block !important; } } .print-ticket { display: none; }`}</style>

      {/* Recibo cliente al cobrar */}
      {printReceipt && (
        <div className="print-ticket fixed inset-0 z-[9999] bg-white text-black flex items-center justify-center">
          <div className="w-[80mm] font-mono text-[11px] p-3">
            <div className="text-center border-b-2 border-dashed border-black pb-3 mb-3">
              <p className="font-black text-xl uppercase tracking-tight">FESTIVAL</p>
              <p className="text-[9px]">BOLETA INTERNA · MMXXVI</p>
              <p className="text-[9px]" suppressHydrationWarning>{printReceipt.fecha} · {printReceipt.hora}</p>
            </div>
            <div className="mb-3 space-y-0.5 text-[10px]">
              <div className="flex justify-between"><span>MESA:</span><span className="font-bold">{printReceipt.mesa}</span></div>
              <div className="flex justify-between"><span>GARZÓN:</span><span className="font-bold">{printReceipt.waiter}</span></div>
              <div className="flex justify-between"><span>ID:</span><span className="font-bold">{printReceipt.orderId}</span></div>
              {printReceipt.cliente && <div className="flex justify-between"><span>CLIENTE:</span><span className="font-bold">{printReceipt.cliente}</span></div>}
            </div>
            <div className="border-t border-b border-dashed border-black py-2 mb-2">
              {printReceipt.items.map((it: any, i: number) => (
                <div key={i} className="flex justify-between text-[11px] mb-0.5">
                  <span>1× {it.name}</span>
                  <span>${it.price.toLocaleString('es-CL')}</span>
                </div>
              ))}
            </div>
            <div className="space-y-0.5 text-[11px]">
              <div className="flex justify-between"><span>Subtotal</span><span>${printReceipt.subtotal.toLocaleString('es-CL')}</span></div>
              {printReceipt.descMonto > 0 && (
                <div className="flex justify-between"><span>Descuento{printReceipt.descReason ? ` (${printReceipt.descReason})` : ''}</span><span>−${printReceipt.descMonto.toLocaleString('es-CL')}</span></div>
              )}
              {printReceipt.tip > 0 && (
                <div className="flex justify-between"><span>Propina ({printReceipt.tipPct}%)</span><span>${printReceipt.tip.toLocaleString('es-CL')}</span></div>
              )}
            </div>
            <div className="flex justify-between font-black text-[14px] border-t-2 border-black mt-2 pt-2">
              <span>TOTAL</span><span>${printReceipt.total.toLocaleString('es-CL')}</span>
            </div>
            <div className="mt-2 text-[10px] space-y-0.5">
              <div className="flex justify-between"><span>Pago</span><span className="font-bold uppercase">{printReceipt.payMethod}</span></div>
              {printReceipt.payMethod === 'efectivo' && printReceipt.cashReceived > 0 && (
                <>
                  <div className="flex justify-between"><span>Recibido</span><span>${printReceipt.cashReceived.toLocaleString('es-CL')}</span></div>
                  <div className="flex justify-between font-bold"><span>Vuelto</span><span>${printReceipt.vuelto.toLocaleString('es-CL')}</span></div>
                </>
              )}
            </div>
            <p className="text-center text-[9px] mt-4 opacity-70">¡Gracias por tu visita!</p>
            <p className="text-center text-[8px] mt-1 opacity-50">FUENTE DE SODA FESTIVAL</p>
          </div>
        </div>
      )}

      {/* Ticket impresión pedido manual */}
      {printOrder && (
        <div className="print-ticket fixed inset-0 z-[9999] bg-white text-black flex items-center justify-center">
          <div className="w-[80mm] font-mono text-[11px] p-4">
            <div className="text-center border-b border-dashed border-black pb-3 mb-3">
              <p className="font-black text-lg uppercase tracking-widest">FESTIVAL</p>
              <p className="text-[9px]">MMXXVI · APEX TERMINAL</p>
              <p suppressHydrationWarning className="text-[9px]">{new Date().toLocaleString('es-CL')}</p>
            </div>
            <div className="mb-3 space-y-1">
              <div className="flex justify-between"><span>STUDIO:</span><span className="font-bold">{printOrder.mesa}</span></div>
              <div className="flex justify-between"><span>GARZÓN:</span><span className="font-bold">{printOrder.waiter}</span></div>
              <div className="flex justify-between"><span>ID:</span><span className="font-bold">{printOrder.orderId}</span></div>
            </div>
            <div className="border-t border-dashed border-black pt-3 mb-3 space-y-1">
              {printOrder.items.map((item: any, i: number) => (
                <div key={i} className="flex justify-between">
                  <span>{item.name}</span>
                  <span>${item.price.toLocaleString('es-CL')}</span>
                </div>
              ))}
            </div>
            <div className="flex justify-between font-black border-t border-black pt-2 mb-4">
              <span>TOTAL</span>
              <span>${printOrder.items.reduce((s: number, i: any) => s + i.price, 0).toLocaleString('es-CL')}</span>
            </div>
            <div className="flex justify-center">
              <QRCodeSVG value={printOrder.orderId} size={120} bgColor="#ffffff" fgColor="#000000"/>
            </div>
            <p className="text-center text-[8px] mt-2 opacity-60">Escanear para marcar entregado</p>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── MODAL CIERRE Z ─────────────────────────────────────────────────────────
function CierreZModal({ onClose, mesasActivas }: { onClose: () => void; mesasActivas: number }) {
  const [expected, setExpected] = useState<any | null>(null);
  const [arqueo, setArqueo] = useState({ b20: '', b10: '', b5: '', b2: '', b1: '', m500: '', m100: '', m50: '' });
  const [obs, setObs] = useState('');
  const [step, setStep] = useState<'load' | 'arqueo' | 'result' | 'confirm'>('load');
  const [result, setResult] = useState<any | null>(null);

  useEffect(() => {
    fetch('/api/cierre', { cache: 'no-store' }).then(r => r.json()).then(d => { setExpected(d); setStep('arqueo'); });
  }, []);

  const denoms = [
    { key: 'b20', label: '$20.000', val: 20000 }, { key: 'b10', label: '$10.000', val: 10000 },
    { key: 'b5',  label: '$5.000',  val: 5000 },  { key: 'b2',  label: '$2.000',  val: 2000 },
    { key: 'b1',  label: '$1.000',  val: 1000 },  { key: 'm500',label: '$500',    val: 500 },
    { key: 'm100',label: '$100',    val: 100 },   { key: 'm50', label: '$50',     val: 50 },
  ];
  const totalArqueo = denoms.reduce((s, d) => s + (parseInt((arqueo as any)[d.key]) || 0) * d.val, 0);

  const cerrar = async () => {
    const res = await fetch('/api/cierre', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ arqueo, observaciones: obs }),
    });
    const data = await res.json();
    if (data.ok) {
      setResult(data.cierre);
      setStep('result');
      setTimeout(() => { try { window.print(); } catch { /**/ } }, 400);
    } else {
      alert(data.error || 'Error');
    }
  };

  if (!expected || step === 'load') return (
    <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }} className="fixed inset-0 z-[200] flex items-center justify-center bg-black/95 backdrop-blur-xl">
      <p className="text-white/40 animate-pulse">Calculando cierre…</p>
    </motion.div>
  );

  const diferencia = totalArqueo - expected.efectivoEsperado;
  const status = Math.abs(diferencia) < 100 ? 'cuadrado' : diferencia > 0 ? 'sobrante' : 'faltante';
  const colorStatus = status === 'cuadrado' ? 'text-emerald-400' : status === 'sobrante' ? 'text-blue-400' : 'text-red-400';

  return (
    <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }} className="fixed inset-0 z-[200] flex items-center justify-center bg-black/95 backdrop-blur-xl p-3 print:hidden">
      <motion.div initial={{ y:30, opacity:0 }} animate={{ y:0, opacity:1 }} exit={{ y:30, opacity:0 }} transition={{ type:'spring', damping:28 }}
        className="bg-[#0A0A0A] border border-white/10 w-full md:max-w-2xl relative overflow-hidden" style={{ maxHeight: '92vh', display: 'flex', flexDirection: 'column' }}>
        <div className="p-6 md:p-8 border-b border-white/5 flex items-center justify-between">
          <div>
            <p className="text-[9px] tracking-[0.5em] text-neutral-500 uppercase font-bold mb-0.5">Cierre Z</p>
            <h2 className="font-serif italic text-3xl md:text-4xl">Cerrar Caja.</h2>
          </div>
          <button onClick={onClose} className="text-neutral-500 hover:text-white"><X size={22}/></button>
        </div>

        <div className="p-6 md:p-8 overflow-y-auto flex-1">
          {step === 'arqueo' && (
            <>
              {/* Esperado del turno */}
              <div className="grid grid-cols-2 md:grid-cols-3 gap-px border border-white/5 bg-white/[0.02] p-px mb-5">
                <div className="p-3 text-center bg-[#0a0a0a]">
                  <p className="text-[8px] uppercase font-black text-neutral-500 tracking-widest">Tickets</p>
                  <p className="font-serif italic text-2xl">{expected.tickets}</p>
                </div>
                <div className="p-3 text-center bg-[#0a0a0a]">
                  <p className="text-[8px] uppercase font-black text-emerald-400 tracking-widest">Efectivo</p>
                  <p className="font-serif italic text-2xl text-emerald-400">${expected.ventas.efectivo.toLocaleString('es-CL')}</p>
                </div>
                <div className="p-3 text-center bg-[#0a0a0a]">
                  <p className="text-[8px] uppercase font-black text-blue-400 tracking-widest">Tarjeta</p>
                  <p className="font-serif italic text-2xl text-blue-400">${expected.ventas.tarjeta.toLocaleString('es-CL')}</p>
                </div>
                <div className="p-3 text-center bg-[#0a0a0a]">
                  <p className="text-[8px] uppercase font-black text-purple-400 tracking-widest">Transferencia</p>
                  <p className="font-serif italic text-2xl text-purple-400">${expected.ventas.transferencia.toLocaleString('es-CL')}</p>
                </div>
                <div className="p-3 text-center bg-[#0a0a0a]">
                  <p className="text-[8px] uppercase font-black text-neutral-500 tracking-widest">Propinas</p>
                  <p className="font-serif italic text-2xl">${expected.ventas.propinas.toLocaleString('es-CL')}</p>
                </div>
                <div className="p-3 text-center bg-white text-black">
                  <p className="text-[8px] uppercase font-black tracking-widest text-black/50">Total turno</p>
                  <p className="font-serif italic text-2xl">${expected.ventas.total.toLocaleString('es-CL')}</p>
                </div>
              </div>

              {expected.movimientos.ingresos > 0 || expected.movimientos.egresos > 0 ? (
                <div className="text-[10px] text-neutral-500 mb-4">
                  Ingresos manuales: +${expected.movimientos.ingresos.toLocaleString('es-CL')} ·
                  Egresos: −${expected.movimientos.egresos.toLocaleString('es-CL')}
                </div>
              ) : null}

              {mesasActivas > 0 && (
                <p className="text-[10px] text-orange-400 mb-4 uppercase tracking-widest font-bold">
                  ⚠ {mesasActivas} mesa{mesasActivas !== 1 ? 's' : ''} aún abierta{mesasActivas !== 1 ? 's' : ''}
                </p>
              )}

              <p className="text-[10px] uppercase tracking-widest font-black text-white mb-3">Cuenta el efectivo en caja</p>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-4">
                {denoms.map(d => (
                  <div key={d.key} className="border border-white/10 p-2">
                    <label className="text-[8px] uppercase font-black text-neutral-500 tracking-widest block mb-1">{d.label}</label>
                    <input type="number" min="0" value={(arqueo as any)[d.key]}
                      onChange={e => setArqueo(p => ({ ...p, [d.key]: e.target.value }))}
                      placeholder="0"
                      className="w-full bg-transparent border-b border-white/10 py-1 outline-none text-center font-serif text-xl italic text-white focus:border-white"/>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-3 gap-px border border-white/5 bg-white/[0.02] p-px mb-4">
                <div className="p-3 text-center bg-[#0a0a0a]">
                  <p className="text-[8px] uppercase font-black text-neutral-500 tracking-widest">Esperado</p>
                  <p className="font-serif italic text-xl">${expected.efectivoEsperado.toLocaleString('es-CL')}</p>
                </div>
                <div className="p-3 text-center bg-[#0a0a0a]">
                  <p className="text-[8px] uppercase font-black text-neutral-500 tracking-widest">Contado</p>
                  <p className="font-serif italic text-xl">${totalArqueo.toLocaleString('es-CL')}</p>
                </div>
                <div className="p-3 text-center bg-[#0a0a0a]">
                  <p className={`text-[8px] uppercase font-black tracking-widest ${colorStatus}`}>{status}</p>
                  <p className={`font-serif italic text-xl ${colorStatus}`}>{diferencia >= 0 ? '+' : ''}${diferencia.toLocaleString('es-CL')}</p>
                </div>
              </div>

              <input type="text" value={obs} onChange={e => setObs(e.target.value)}
                placeholder="Observaciones (opcional)"
                className="w-full bg-transparent border-b border-white/10 py-3 outline-none text-[11px] text-white mb-4"/>

              <button onClick={cerrar}
                className="w-full py-4 bg-white text-black text-[10px] font-black uppercase tracking-[0.5em] active:scale-95 transition-all">
                Cerrar Caja y Generar Reporte Z
              </button>
            </>
          )}

          {step === 'result' && result && (
            <>
              <div className={`p-6 mb-4 border ${result.status === 'cuadrado' ? 'border-emerald-500/30 bg-emerald-500/5' : result.status === 'sobrante' ? 'border-blue-500/30 bg-blue-500/5' : 'border-red-500/30 bg-red-500/5'} text-center`}>
                <p className={`text-[10px] uppercase tracking-[0.5em] font-black mb-2 ${result.status === 'cuadrado' ? 'text-emerald-400' : result.status === 'sobrante' ? 'text-blue-400' : 'text-red-400'}`}>
                  {result.status === 'cuadrado' ? '✓ Caja cuadrada' : result.status === 'sobrante' ? '↑ Sobrante' : '↓ Faltante'}
                </p>
                <p className="font-serif italic text-4xl">{result.diferencia >= 0 ? '+' : ''}${result.diferencia.toLocaleString('es-CL')}</p>
              </div>
              <p className="text-[9px] text-neutral-500 uppercase text-center mb-4">Cierre guardado · imprimiendo reporte…</p>
              <button onClick={onClose} className="w-full py-3 bg-white text-black text-[10px] font-black uppercase tracking-widest">Cerrar</button>
            </>
          )}
        </div>
      </motion.div>

      {/* Versión imprimible del reporte Z */}
      {step === 'result' && result && (
        <div className="hidden print:block bg-white text-black p-4 w-[80mm] font-mono text-[10px]">
          <div className="text-center border-b-2 border-dashed border-black pb-2 mb-3">
            <p className="font-black text-lg uppercase">FESTIVAL</p>
            <p className="text-[9px]">REPORTE Z · CIERRE DE CAJA</p>
            <p className="text-[9px]" suppressHydrationWarning>{new Date().toLocaleString('es-CL')}</p>
            <p className="text-[9px]">Por: {result.cerradoPor}</p>
          </div>
          <div className="mb-2 space-y-0.5">
            <div className="flex justify-between"><span>Tickets:</span><span className="font-bold">{result.tickets}</span></div>
            <div className="flex justify-between"><span>Total ventas:</span><span className="font-bold">${result.ventas.total.toLocaleString('es-CL')}</span></div>
          </div>
          <div className="border-t border-dashed border-black pt-2 mb-2 space-y-0.5">
            <p className="font-bold mb-1">VENTAS POR MÉTODO:</p>
            <div className="flex justify-between"><span>Efectivo:</span><span>${result.ventas.efectivo.toLocaleString('es-CL')}</span></div>
            <div className="flex justify-between"><span>Tarjeta:</span><span>${result.ventas.tarjeta.toLocaleString('es-CL')}</span></div>
            <div className="flex justify-between"><span>Transferencia:</span><span>${result.ventas.transferencia.toLocaleString('es-CL')}</span></div>
            <div className="flex justify-between"><span>Propinas:</span><span>${result.ventas.propinas.toLocaleString('es-CL')}</span></div>
          </div>
          <div className="border-t border-dashed border-black pt-2 mb-2 space-y-0.5">
            <p className="font-bold mb-1">ARQUEO EFECTIVO:</p>
            <div className="flex justify-between"><span>Esperado:</span><span>${result.efectivoEsperado.toLocaleString('es-CL')}</span></div>
            <div className="flex justify-between"><span>Contado:</span><span>${result.efectivoContado.toLocaleString('es-CL')}</span></div>
            <div className="flex justify-between font-black text-[12px] pt-1 border-t border-black"><span>{result.status.toUpperCase()}:</span><span>{result.diferencia >= 0 ? '+' : ''}${result.diferencia.toLocaleString('es-CL')}</span></div>
          </div>
          {result.observaciones && <p className="text-[9px] italic mt-2 border-t border-dashed border-black pt-2">Obs: {result.observaciones}</p>}
          <p className="text-center text-[8px] mt-3 opacity-60">*** APEX TERMINAL ***</p>
        </div>
      )}
    </motion.div>
  );
}

function StatCardMini({ label, val, sub, highlight }: { label:string; val:string|number; sub:string; highlight?:boolean }) {
  return (
    <div className={`p-4 md:p-8 border border-white/5 flex flex-col items-center justify-center text-center ${highlight ? 'bg-white text-black' : ''}`}>
      <p className={`text-[7px] md:text-[8px] tracking-[0.3em] uppercase font-black mb-1 ${highlight ? 'text-black/40' : 'text-neutral-500'}`}>{label}</p>
      <h4 className="text-xl md:text-3xl font-light tracking-tighter mb-0.5">{val}</h4>
      <p className={`text-[7px] md:text-[8px] uppercase font-bold tracking-widest ${highlight ? 'text-black/60' : 'text-neutral-700'}`}>{sub}</p>
    </div>
  );
}
