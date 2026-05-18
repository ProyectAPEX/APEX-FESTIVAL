"use client";
import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  TrendingUp, Wallet, ArrowUpRight, Package, Users, X,
  LayoutGrid, Receipt, Download, Trash2, Filter, Calendar,
  Plus, Sparkles, Send, Timer, Camera, QrCode, ChevronRight,
  BarChart2, Home, Lock
} from 'lucide-react';
import Link from 'next/link';
import { useTables } from '@/lib/useTables';

// ─── PIN DE ACCESO — cámbialo aquí ─────────────────────────────────────────
const ACCESS_PIN = '1234';
const SESSION_KEY = 'apex_caja_auth';

// ─── PANTALLA PIN ───────────────────────────────────────────────────────────
function PinGate({ onSuccess }: { onSuccess: () => void }) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);

  const handleDigit = (d: string) => {
    if (pin.length >= 4) return;
    const next = pin + d;
    setPin(next);
    if (next.length === 4) {
      if (next === ACCESS_PIN) {
        sessionStorage.setItem(SESSION_KEY, '1');
        onSuccess();
      } else {
        setError(true);
        setTimeout(() => { setPin(''); setError(false); }, 800);
      }
    }
  };

  const handleDelete = () => setPin(p => p.slice(0, -1));

  return (
    <div className="fixed inset-0 bg-[#050505] flex flex-col items-center justify-center gap-10 text-white">
      <Link href="/" className="absolute top-6 left-6 text-white/20 hover:text-white/60 transition-colors text-[9px] tracking-[0.4em] uppercase font-black">← Volver</Link>
      <div className="flex flex-col items-center gap-3">
        <div className="w-12 h-12 bg-white/5 rounded-full flex items-center justify-center mb-2">
          <Lock size={20} className="text-white/40"/>
        </div>
        <p className="text-[10px] tracking-[0.6em] uppercase font-black text-neutral-500">Directorio</p>
        <h1 className="font-serif italic text-4xl">Acceso Seguro.</h1>
      </div>

      {/* Puntos PIN */}
      <motion.div
        animate={error ? { x: [0, -10, 10, -10, 10, 0] } : {}}
        transition={{ duration: 0.4 }}
        className="flex gap-4"
      >
        {[0,1,2,3].map(i => (
          <div key={i} className={`w-4 h-4 rounded-full border-2 transition-all duration-150 ${i < pin.length ? 'bg-white border-white' : 'border-white/20'} ${error ? 'border-red-500 bg-red-500' : ''}`}/>
        ))}
      </motion.div>

      {/* Teclado numérico */}
      <div className="grid grid-cols-3 gap-3 w-64">
        {['1','2','3','4','5','6','7','8','9','','0','⌫'].map((d, i) => (
          <button key={i} onClick={() => d === '⌫' ? handleDelete() : d ? handleDigit(d) : null}
            className={`h-16 rounded-sm text-xl font-light transition-all active:scale-95 ${
              d === '' ? 'pointer-events-none' :
              d === '⌫' ? 'bg-white/5 text-white/40 hover:bg-white/10' :
              'bg-white/[0.06] hover:bg-white/10 text-white'
            }`}
          >{d}</button>
        ))}
      </div>
      {error && <p className="text-red-400 text-[10px] tracking-widest uppercase font-black">PIN incorrecto</p>}
    </div>
  );
}

// Html5QrcodeScanner se importa dinámicamente en el useEffect (requiere DOM)

// ─── DATOS ─────────────────────────────────────────────────────────────────
const MENU_DATA: Record<string, { id: number; name: string; price: number; sub: string }[]> = {
  "Platos Principales": [
    { id: 455, name: 'Menú del día', price: 6500, sub: 'Menús' },
    { id: 696, name: 'Lomo a lo pobre', price: 8990, sub: 'Carnes' },
    { id: 658, name: 'Pollo a lo pobre', price: 8990, sub: 'Carnes' },
    { id: 444, name: 'Bife a lo pobre', price: 8990, sub: 'Carnes' },
    { id: 450, name: 'Cazuela de Vacuno', price: 6900, sub: 'Guisos' },
    { id: 435, name: 'Chorrillana doble', price: 15000, sub: 'Chorrillanas' },
    { id: 709, name: 'Reineta', price: 8000, sub: 'Pescados' },
  ],
  "Bebestibles": [
    { id: 494, name: 'Coca-Cola 350ml', price: 2000, sub: 'Gaseosas' },
    { id: 628, name: 'Schop 1/2', price: 4000, sub: 'Alcohol' },
    { id: 530, name: 'Vino ¾ misiones', price: 7500, sub: 'Vinos' },
    { id: 707, name: 'Vino Tarapacá G.R.', price: 7500, sub: 'Vinos' },
    { id: 622, name: 'Terremoto', price: 3500, sub: 'Tragos' },
  ],
  "Postres y Cafés": [
    { id: 613, name: 'Danky Premium', price: 2300, sub: 'Helados' },
    { id: 503, name: 'Café solo', price: 1600, sub: 'Calientes' },
  ]
};

const TOP_PRODUCTOS = [
  { name: 'Lomo a lo pobre', qty: 45 },
  { name: 'Schop 1/2', qty: 38 },
  { name: 'Chorrillana Doble', qty: 12 },
];

// ─── MAIN ──────────────────────────────────────────────────────────────────
export default function ApexAdminCaja() {
  const [authed, setAuthed] = useState(false);
  useEffect(() => {
    if (sessionStorage.getItem(SESSION_KEY) === '1') setAuthed(true);
  }, []);
  if (!authed) return <PinGate onSuccess={() => setAuthed(true)} />;

  return <CajaContent />;
}

function CajaContent() {
  const { tables: syncedTables, setTables } = useTables();
  const [view, setView] = useState<'ventas' | 'mapa' | 'ia' | 'staff' | 'historial'>('ventas');
  const [showMovModal, setShowMovModal]   = useState(false);
  const [showArqueoModal, setShowArqueoModal] = useState(false);
  const [showManualOrder, setShowManualOrder] = useState(false);
  const [showCerrarCaja, setShowCerrarCaja]   = useState(false);
  const [showScanner, setShowScanner]     = useState(false);

  const [manualStep, setManualStep]       = useState<1|2>(1);
  const [manualTable, setManualTable]     = useState<number|null>(null);
  const [manualCategory, setManualCategory] = useState('Platos Principales');
  const [manualItems, setManualItems]     = useState<any[]>([]);

  const [selectedMapTable, setSelectedMapTable] = useState<string|null>(null);

  // Modificadores
  const MODS = ['Sin cebolla','Sin sal','Sin ajo','Bien cocido','Término medio','Al punto','Extra salsa','Sin picante','Sin gluten','Aparte'];
  const [modItem, setModItem]     = useState<any>(null); // ítem pendiente de modificar
  const [modSel, setModSel]       = useState<string[]>([]);
  const [modNote, setModNote]     = useState('');
  const openModifier = (item: any) => { setModItem(item); setModSel([]); setModNote(''); };
  const confirmModifier = () => {
    if (!modItem) return;
    const nota = [...modSel, ...(modNote.trim() ? [modNote.trim()] : [])].join(' · ');
    addManualItem({ ...modItem, nota: nota || undefined });
    setModItem(null);
  };
  const [tipPct, setTipPct]               = useState(10);

  // Historial
  const [historial, setHistorial] = useState<any[]>([]);
  const [histFiltro, setHistFiltro] = useState<'hoy'|'semana'|'todo'>('hoy');
  const fetchHistorial = useCallback(async () => {
    try {
      const res = await fetch('/api/history', { cache: 'no-store' });
      if (res.ok) setHistorial(await res.json());
    } catch { /**/ }
  }, []);
  useEffect(() => { fetchHistorial(); }, [fetchHistorial]);
  useEffect(() => { if (view === 'historial') fetchHistorial(); }, [view, fetchHistorial]);

  const [movConcepto, setMovConcepto]     = useState('');
  const [movMonto, setMovMonto]           = useState('');
  const [movTipo, setMovTipo]             = useState<'ingreso'|'egreso'>('ingreso');

  const [arqueo, setArqueo] = useState({ b20:'', b10:'', b5:'', b2:'', b1:'', m500:'', m100:'', m50:'' });

  // Scanner QR — import dinámico, cámara trasera directa para móvil
  const [scanMsg, setScanMsg] = useState('');
  useEffect(() => {
    if (!showScanner) return;
    let html5Qrcode: any;
    let scanned = false;
    import('html5-qrcode').then(({ Html5Qrcode }) => {
      html5Qrcode = new Html5Qrcode("reader");
      const onSuccess = async (decoded: string) => {
        if (scanned) return;
        scanned = true;
        const orderId = decoded.trim();
        const res = await fetch('/api/tables', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ orderId, status: 'entregado' }),
        });
        const data = await res.json();
        if (data.ok) {
          setScanMsg('✓ Entregado');
          // Forzar refresh inmediato del estado local
          const fresh = await fetch('/api/tables', { cache: 'no-store' });
          if (fresh.ok) setTables(await fresh.json());
        } else {
          setScanMsg(`✗ No encontrado: ${orderId}`);
        }
        setTimeout(() => {
          html5Qrcode.stop().catch(() => {}).finally(() => { setShowScanner(false); setScanMsg(''); });
        }, 1200);
      };

      html5Qrcode.start(
        { facingMode: { exact: "environment" } },
        { fps: 5, qrbox: { width: 200, height: 200 }, aspectRatio: 1.0, disableFlip: false },
        onSuccess,
        () => {}
      ).catch(() => {
        // iOS no siempre acepta "exact", reintenta sin exact
        html5Qrcode.start(
          { facingMode: "environment" },
          { fps: 5, qrbox: { width: 200, height: 200 }, aspectRatio: 1.0 },
          onSuccess,
          () => {}
        ).catch(() => {});
      });
    });
    return () => {
      try { if (html5Qrcode) html5Qrcode.stop().catch(() => {}); } catch { /**/ }
    };
  }, [showScanner, setTables]);

  // Métricas
  const { totalVentasTurno, mesasActivas, totalPersonas, comandaList, staffPerformance } = useMemo(() => {
    let total = 0, personas = 0;
    const list: any[] = [];
    const perf: Record<string,number> = {};
    Object.entries(syncedTables).forEach(([num, t]: any) => {
      const mesaTotal = t.items?.reduce((s: number, i: any) => s + i.price, 0) || 0;
      if (t.items?.length > 0) {
        total += mesaTotal; personas += (t.pax || 2);
        if (t.waiter) perf[t.waiter] = (perf[t.waiter] || 0) + mesaTotal;
        list.push({
          id: t.orderId || `APX-${num}`,
          hora: new Date(t.startTime || Date.now()).toLocaleTimeString('es-CL', { hour:'2-digit', minute:'2-digit' }),
          mesa: num, waiter: t.waiter || 'Admin',
          total: mesaTotal, items: t.items || [],
          status: t.status || 'cocinando'
        });
      }
    });
    return { totalVentasTurno: total, mesasActivas: list.length, totalPersonas: personas, comandaList: list, staffPerformance: perf };
  }, [syncedTables]);

  const promedioVenta  = mesasActivas > 0 ? totalVentasTurno / mesasActivas  : 0;
  const promedioPersona = totalPersonas > 0 ? totalVentasTurno / totalPersonas : 0;

  // Checkout con método de pago
  const [checkoutData, setCheckoutData] = useState<{ tableId: string; subtotal: number; tip: number; total: number } | null>(null);
  const [payMethod, setPayMethod] = useState<'efectivo'|'tarjeta'|'transferencia'>('efectivo');
  const [cashReceived, setCashReceived] = useState('');
  // Split bill
  const [splitMode, setSplitMode] = useState(false);
  const [splitN, setSplitN] = useState(2);
  type SplitPart = { metodo: 'efectivo'|'tarjeta'|'transferencia'; monto: string };
  const [splitParts, setSplitParts] = useState<SplitPart[]>([]);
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
    setSplitMode(false);
    setSplitN(2);
    setSplitParts([]);
  };

  const confirmCheckout = async () => {
    if (!checkoutData) return;
    const { tableId, subtotal, tip, total } = checkoutData;
    const t = syncedTables[tableId];
    await fetch('/api/history', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mesa: tableId,
        waiter: t?.waiter || 'Admin',
        orderId: t?.orderId,
        items: t?.items || [],
        subtotal, tip, total,
        metodoPago: splitMode ? 'dividido' : payMethod,
        propinaPct: tipPct,
        split: splitMode ? splitParts : null,
      }),
    });
    const n = { ...syncedTables }; delete n[tableId];
    await setTables(n);
    setCheckoutData(null);
    setSelectedMapTable(null);
  };

  const checkoutTable = (id: string) => openCheckout(id);

  // Pedido manual
  const [printOrder, setPrintOrder] = useState<any>(null);
  const addManualItem    = (item: any) => setManualItems(p => [...p, { ...item, tempId: Math.random(), status:'sent' }]);
  const removeManualItem = (tid: number) => setManualItems(p => p.filter(i => i.tempId !== tid));
  const confirmManualOrder = async () => {
    if (!manualTable || !manualItems.length) return;
    const ex = syncedTables[manualTable];
    const orderId = ex?.orderId || `MAN-${Math.random().toString(36).substr(2,4).toUpperCase()}`;
    const newTables = { ...syncedTables, [manualTable]: {
      items: [...(ex?.items || []), ...manualItems],
      startTime: ex?.startTime || Date.now(),
      waiter: ex?.waiter || 'Administración',
      orderId,
      status: 'cocinando'
    }};
    await setTables(newTables);
    setPrintOrder({ mesa: manualTable, orderId, items: manualItems, waiter: 'Administración' });
    setShowManualOrder(false); setManualStep(1); setManualTable(null); setManualItems([]); setManualCategory('Platos Principales');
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
            { id:'ventas',   icon:<Wallet size={18}/>,    label:'Ventas / Caja' },
            { id:'mapa',     icon:<LayoutGrid size={18}/>, label:'Mapeo Mesas' },
            { id:'historial',icon:<Calendar size={18}/>,  label:'Historial' },
            { id:'ia',       icon:<TrendingUp size={18}/>, label:'Análisis IA' },
            { id:'staff',    icon:<Users size={18}/>,      label:'Staff ROI' },
          ] as const).map(({ id, icon, label }) => (
            <button key={id} onClick={() => setView(id)}
              className={`flex items-center gap-4 w-full p-4 rounded-sm transition-all ${view===id ? 'bg-white/5 text-white' : 'text-white/20 hover:text-white'}`}
            >
              {icon}<span className="text-[9px] tracking-widest uppercase font-black">{label}</span>
            </button>
          ))}
        </nav>
        <button onClick={() => setShowScanner(true)} className="p-4 bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 rounded-sm flex items-center gap-3 hover:bg-emerald-500 hover:text-black transition-all mb-4">
          <Camera size={18}/><span className="text-[9px] font-black uppercase tracking-widest">Scanner Cocina</span>
        </button>
        <div className="pt-8 border-t border-white/5 opacity-20">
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
          <div className="flex gap-3">
            <Link href="/admin/reporte" className="flex items-center gap-2 px-6 py-3 border border-white/10 text-[9px] font-bold uppercase tracking-widest hover:bg-white/5 transition-all">
              <Download size={14}/> Reporte PDF
            </Link>
            <button onClick={() => setShowCerrarCaja(true)} className="flex items-center gap-2 px-6 py-3 bg-white text-black text-[9px] font-black uppercase tracking-widest active:scale-95 hover:bg-neutral-200 transition-all">
              <Receipt size={14}/> Cerrar Caja
            </button>
          </div>
        </header>

        {/* ── STATS ── */}
        {/* Desktop: 5 columnas | Mobile: 2x2 + total abajo */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-px mb-4 md:mb-12 border border-white/5 bg-white/[0.02] p-px mx-3 md:mx-0 mt-3 md:mt-0">
          <StatCardMini label="Mesas" val={mesasActivas} sub="Activas"/>
          <StatCardMini label="Ticket" val={`$${Math.round(promedioVenta).toLocaleString('es-CL')}`} sub="Promedio"/>
          <StatCardMini label="Pax" val={totalPersonas} sub="Personas"/>
          <StatCardMini label="x Persona" val={`$${Math.round(promedioPersona).toLocaleString('es-CL')}`} sub="Promedio"/>
          <div className="col-span-2 md:col-span-1">
            <StatCardMini label="Total Turno" val={`$${totalVentasTurno.toLocaleString('es-CL')}`} sub="Total Neto" highlight/>
          </div>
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
          <button onClick={() => setShowScanner(true)} className="shrink-0 flex items-center gap-1.5 px-3 py-2 border border-white/10 text-[9px] text-white/50 font-black uppercase tracking-wider">
            <Camera size={11}/> Scanner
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

          {/* ── IA ── */}
          {view === 'ia' && (
            <motion.div key="ia" className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-8 px-3 md:px-0">
              <div className="p-6 md:p-10 border border-white/5 bg-white/[0.02]">
                <div className="flex items-center gap-3 mb-8"><Package size={16} className="text-neutral-500"/><p className="text-[10px] tracking-[0.4em] text-neutral-500 uppercase font-black">Star Products</p></div>
                <div className="space-y-6">
                  {TOP_PRODUCTOS.map((p, i) => (
                    <div key={i} className="flex justify-between items-center">
                      <div><p className="text-[11px] uppercase tracking-widest font-black text-white">{p.name}</p><p className="text-[8px] text-neutral-600 uppercase">Efficiency Ranking</p></div>
                      <div className="flex items-center gap-3"><span className="font-serif italic text-lg">{p.qty} uds</span><ArrowUpRight size={14} className="text-emerald-500"/></div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="p-6 md:p-10 border border-white/5 bg-white/[0.01]">
                <h3 className="text-[10px] font-black uppercase tracking-[0.3em] mb-8 flex items-center gap-2"><Sparkles size={14}/> Analítica Predictiva</h3>
                <p className="text-xs text-neutral-500 leading-relaxed uppercase tracking-widest">El sistema detecta un aumento del 20% en pedidos de Lomo. Sugerencia: Reforzar estación de carnes.</p>
              </div>
            </motion.div>
          )}

          {/* ── HISTORIAL ── */}
          {view === 'historial' && (() => {
            const hoy = new Date().toLocaleDateString('es-CL');
            const hace7 = new Date(Date.now() - 7*24*60*60*1000).toLocaleDateString('es-CL');
            const filtered = historial.filter(h => {
              if (histFiltro === 'hoy')    return h.fecha === hoy;
              if (histFiltro === 'semana') return h.fecha >= hace7;
              return true;
            }).sort((a,b) => (b.id||0) - (a.id||0));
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
                    <div key={h.id||i} className="border-b border-white/[0.03] hover:bg-white/[0.01] transition-colors">
                      {/* Mobile */}
                      <div className="md:hidden p-4">
                        <div className="flex justify-between items-start mb-2">
                          <div>
                            <p className="text-[10px] font-black uppercase tracking-widest text-white">Mesa {h.mesa} · {h.waiter||'Admin'}</p>
                            <p className="text-[9px] text-neutral-600 font-mono">{h.orderId} · {h.fecha} {h.hora||''}</p>
                          </div>
                          <span className={`text-[8px] font-black uppercase px-2 py-0.5 rounded-sm ${
                            h.metodoPago==='efectivo'   ? 'bg-emerald-500/10 text-emerald-400' :
                            h.metodoPago==='tarjeta'    ? 'bg-blue-500/10 text-blue-400' :
                            h.metodoPago==='transferencia' ? 'bg-purple-500/10 text-purple-400' :
                            'bg-white/5 text-white/30'
                          }`}>{h.metodoPago||'—'}</span>
                        </div>
                        <div className="flex justify-between items-end">
                          <p className="text-[9px] text-neutral-600">{h.items?.length||0} items · propina {h.propinaPct||0}%</p>
                          <p className="font-serif italic text-xl text-white">${(h.total||0).toLocaleString('es-CL')}</p>
                        </div>
                      </div>
                      {/* Desktop */}
                      <div className="hidden md:grid grid-cols-7 items-center px-8 py-5 text-[11px]">
                        <span className="font-mono text-white/50">{h.orderId||'—'}</span>
                        <span className="text-neutral-500">{h.fecha}</span>
                        <span className="text-neutral-500">{h.hora||''}</span>
                        <span className="font-serif italic text-lg text-white">Mesa {h.mesa||'—'}</span>
                        <span className="uppercase tracking-widest text-neutral-400 font-bold text-[9px]">{h.waiter||'Admin'}</span>
                        <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-sm w-fit ${
                          h.metodoPago==='efectivo'   ? 'bg-emerald-500/10 text-emerald-400' :
                          h.metodoPago==='tarjeta'    ? 'bg-blue-500/10 text-blue-400' :
                          h.metodoPago==='transferencia' ? 'bg-purple-500/10 text-purple-400' :
                          'bg-white/5 text-white/30'
                        }`}>{h.metodoPago||'—'}</span>
                        <span className="font-serif italic text-2xl text-white text-right">${(h.total||0).toLocaleString('es-CL')}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>
            );
          })()}

          {/* ── STAFF ── */}
          {view === 'staff' && (
            <motion.div key="staff" className="bg-white/[0.01] border border-white/5 p-6 md:p-12 mx-3 md:mx-0">
              <div className="flex items-center gap-3 mb-8"><Users size={16} className="text-neutral-500"/><p className="text-[10px] tracking-[0.4em] text-neutral-500 uppercase font-black">Staff ROI</p></div>
              <div className="space-y-4">
                {Object.entries(staffPerformance).sort((a,b)=>(b[1] as number)-(a[1] as number)).map(([name, total], i) => (
                  <div key={i} className="flex justify-between items-center py-4 border-b border-white/5">
                    <div>
                      <p className="text-[11px] uppercase font-black tracking-widest text-white">{name}</p>
                      <p className="text-[8px] text-neutral-600 uppercase">Generated Revenue</p>
                    </div>
                    <span className="font-serif italic text-xl text-white">${(total as number).toLocaleString('es-CL')}</span>
                  </div>
                ))}
                {Object.keys(staffPerformance).length === 0 && <p className="text-neutral-700 text-center italic text-sm py-8">Esperando datos...</p>}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* ═══════════════════════════════════════════════════════════════════
          MODALES (bottom-sheet en móvil, centrado en desktop)
      ═══════════════════════════════════════════════════════════════════ */}

      {/* Scanner */}
      <AnimatePresence>
        {showScanner && (
          <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }} className="fixed inset-0 z-[200] bg-black/98 flex items-end md:items-center justify-center p-0 md:p-6">
            <div className="bg-[#0A0A0A] border border-white/10 p-8 w-full md:max-w-lg relative text-center rounded-t-2xl md:rounded-none">
              <button onClick={() => setShowScanner(false)} className="absolute top-5 right-5 text-neutral-500"><X size={20}/></button>
              <QrCode size={36} className="mx-auto mb-4 text-emerald-500"/>
              <h2 className="text-2xl md:text-3xl font-serif italic mb-2">Validación Cocina.</h2>
              <p className="text-[9px] tracking-[0.4em] text-neutral-500 uppercase mb-6">Escanea el QR de la comanda</p>
              {scanMsg ? (
                <div className={`py-8 text-center text-xl font-black ${scanMsg.startsWith('✓') ? 'text-emerald-400' : 'text-red-400'}`}>
                  {scanMsg}
                </div>
              ) : (
                <div id="reader" className="w-full overflow-hidden rounded-sm" style={{ minHeight: 260 }}/>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Detalle mesa */}
      <AnimatePresence>
        {selectedMapTable && mapTableData && (
          <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }} className="fixed inset-0 z-[200] flex items-end md:items-center justify-center bg-black/95 backdrop-blur-xl">
            <motion.div initial={{ y:'100%' }} animate={{ y:0 }} exit={{ y:'100%' }} transition={{ type:'spring', damping:30 }}
              className="bg-[#0A0A0A] border border-white/10 w-full md:max-w-lg relative rounded-t-2xl md:rounded-none overflow-hidden"
            >
              <div className="p-6 md:p-10 border-b border-white/5">
                <button onClick={() => setSelectedMapTable(null)} className="absolute top-5 right-5 text-neutral-600"><X size={20}/></button>
                <p className="text-[9px] tracking-[0.5em] text-neutral-500 uppercase font-bold mb-1">Detalle</p>
                <h2 className="font-serif text-4xl md:text-5xl italic">Mesa {selectedMapTable}.</h2>
                <p className="text-[10px] text-neutral-500 uppercase tracking-widest mt-1 font-bold">{mapTableData.waiter}</p>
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
                  {/* Category tabs — mobile horizontal, desktop vertical sidebar */}
                  <div className="md:w-16 border-b md:border-b-0 md:border-r border-white/5 flex md:flex-col flex-row overflow-x-auto md:overflow-visible py-3 md:py-8 px-3 md:px-0 items-center gap-4 md:gap-12 bg-black shrink-0">
                    {Object.keys(MENU_DATA).map(cat => (
                      <button key={cat} onClick={() => setManualCategory(cat)}
                        className={`shrink-0 transition-all font-black uppercase ${manualCategory===cat ? 'text-white' : 'text-white/20'}`}
                        style={{ fontSize:'9px', letterSpacing:'0.3em' }}
                      >{cat.split(' ')[0]}</button>
                    ))}
                  </div>
                  {/* Items */}
                  <div className="flex-1 overflow-y-auto p-4 md:p-8 space-y-2">
                    {MENU_DATA[manualCategory]?.map(item => (
                      <button key={item.id} onClick={() => openModifier(item)}
                        className="w-full flex justify-between items-center p-4 md:p-6 border border-white/5 active:bg-white/[0.04] hover:border-white/20 text-left transition-all"
                      >
                        <div>
                          <p className="text-[9px] text-neutral-500 uppercase font-bold mb-0.5">{item.sub}</p>
                          <p className="text-sm font-light">{item.name}</p>
                        </div>
                        <span className="font-serif italic text-neutral-400 text-base ml-3 shrink-0">${item.price.toLocaleString('es-CL')}</span>
                      </button>
                    ))}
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
                {MODS.map(m => (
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
                {checkoutData.tip > 0 && (
                  <div className="flex justify-between text-[11px] text-neutral-500 uppercase font-bold">
                    <span>Propina ({tipPct}%)</span><span className="font-serif italic text-white text-lg">+${checkoutData.tip.toLocaleString('es-CL')}</span>
                  </div>
                )}
                <div className="flex justify-between pt-3 border-t border-white/10">
                  <span className="text-sm uppercase font-black text-white">Total</span>
                  <span className="font-serif italic text-3xl text-white">${checkoutData.total.toLocaleString('es-CL')}</span>
                </div>
              </div>

              {/* Toggle split */}
              <div className="flex items-center justify-between mb-5 p-3 border border-white/5 bg-white/[0.02]">
                <span className="text-[10px] uppercase font-black tracking-widest text-white/60">Dividir cuenta</span>
                <button onClick={() => {
                  const next = !splitMode;
                  setSplitMode(next);
                  if (next) initSplit(splitN, checkoutData.total);
                }} className={`w-12 h-6 rounded-full transition-all relative ${splitMode ? 'bg-white' : 'bg-white/10'}`}>
                  <span className={`absolute top-1 w-4 h-4 rounded-full transition-all ${splitMode ? 'bg-black left-7' : 'bg-white/40 left-1'}`}/>
                </button>
              </div>

              {!splitMode ? (
                <>
                  {/* Método de pago — pago único */}
                  <p className="text-[9px] tracking-widest text-neutral-500 uppercase font-bold mb-3">Método de pago</p>
                  <div className="grid grid-cols-3 gap-2 mb-5">
                    {(['efectivo','tarjeta','transferencia'] as const).map(m => (
                      <button key={m} onClick={() => setPayMethod(m)}
                        className={`py-4 border text-[9px] font-black uppercase tracking-wider transition-all active:scale-95 ${
                          payMethod===m ? 'bg-white text-black border-white' : 'border-white/10 text-white/40 hover:border-white/30'
                        }`}
                      >
                        {m==='efectivo' ? '💵 Efectivo' : m==='tarjeta' ? '💳 Tarjeta' : '📲 Transfer'}
                      </button>
                    ))}
                  </div>
                  {/* Vuelto */}
                  {payMethod === 'efectivo' && (
                    <div className="mb-5">
                      <input type="number" inputMode="numeric" value={cashReceived} onChange={e => setCashReceived(e.target.value)}
                        placeholder="Efectivo recibido $"
                        className="w-full bg-transparent border-b border-white/10 py-3 outline-none text-center font-serif text-3xl italic text-white focus:border-white transition-colors"
                      />
                      {cashReceived && parseInt(cashReceived) >= checkoutData.total && (
                        <p className="mt-2 text-emerald-400 font-black text-sm tracking-widest">
                          Vuelto: ${(parseInt(cashReceived) - checkoutData.total).toLocaleString('es-CL')}
                        </p>
                      )}
                      {cashReceived && parseInt(cashReceived) < checkoutData.total && (
                        <p className="mt-2 text-red-400 font-black text-sm tracking-widest">
                          Faltan: ${(checkoutData.total - parseInt(cashReceived)).toLocaleString('es-CL')}
                        </p>
                      )}
                    </div>
                  )}
                  <button onClick={confirmCheckout}
                    disabled={payMethod==='efectivo' && !!cashReceived && parseInt(cashReceived) < checkoutData.total}
                    className="w-full py-5 bg-white text-black text-[11px] font-black uppercase tracking-[0.5em] active:scale-95 transition-all disabled:opacity-30"
                  >
                    Confirmar Cobro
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

      {/* Cerrar Caja */}
      <AnimatePresence>
        {showCerrarCaja && (
          <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }} className="fixed inset-0 z-[100] flex items-end md:items-center justify-center bg-black/95 backdrop-blur-xl">
            <motion.div initial={{ y:'100%' }} animate={{ y:0 }} exit={{ y:'100%' }} transition={{ type:'spring', damping:30 }}
              className="bg-[#0A0A0A] border border-white/10 p-8 md:p-16 w-full md:max-w-md text-center relative rounded-t-2xl md:rounded-none"
            >
              <button onClick={() => setShowCerrarCaja(false)} className="absolute top-5 right-5 text-neutral-500"><X size={22}/></button>
              <h2 className="font-serif text-3xl md:text-5xl mb-4 md:mb-6 italic">Cerrar Caja.</h2>
              <p className="text-[10px] text-neutral-500 uppercase tracking-widest leading-relaxed mb-8 md:mb-12 font-bold">
                ¿Confirmas el cierre?<br/>
                <span className="text-white text-lg font-serif italic">${totalVentasTurno.toLocaleString('es-CL')}</span> en ventas totales.
              </p>
              <div className="flex gap-3">
                <button onClick={() => setShowCerrarCaja(false)} className="flex-1 py-4 border border-white/10 text-[10px] font-black uppercase tracking-widest hover:bg-white/5">Cancelar</button>
                <button onClick={async () => {
                  await fetch('/api/history', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ total: totalVentasTurno, mesas: mesasActivas, comandas: comandaList }),
                  });
                  await setTables({});
                  setShowCerrarCaja(false);
                }} className="flex-1 py-4 bg-white text-black text-[10px] font-black uppercase tracking-widest active:scale-95">
                  Confirmar
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="fixed inset-0 pointer-events-none opacity-[0.03] z-[-1] bg-[url('https://grainy-gradients.vercel.app/noise.svg')]"/>
      <style jsx global>{`* { -webkit-tap-highlight-color: transparent; } @media print { .no-print { display: none !important; } .print-ticket { display: block !important; } } .print-ticket { display: none; }`}</style>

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

function StatCardMini({ label, val, sub, highlight }: { label:string; val:string|number; sub:string; highlight?:boolean }) {
  return (
    <div className={`p-4 md:p-8 border border-white/5 flex flex-col items-center justify-center text-center ${highlight ? 'bg-white text-black' : ''}`}>
      <p className={`text-[7px] md:text-[8px] tracking-[0.3em] uppercase font-black mb-1 ${highlight ? 'text-black/40' : 'text-neutral-500'}`}>{label}</p>
      <h4 className="text-xl md:text-3xl font-light tracking-tighter mb-0.5">{val}</h4>
      <p className={`text-[7px] md:text-[8px] uppercase font-bold tracking-widest ${highlight ? 'text-black/60' : 'text-neutral-700'}`}>{sub}</p>
    </div>
  );
}
