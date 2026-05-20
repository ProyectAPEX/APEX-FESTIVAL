"use client";
import React, { useState, useEffect, useMemo, useDeferredValue } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Send, Trash2, Timer, Receipt, UserCircle2, Search, Star, AlertCircle, Plus, Minus } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useTables } from '@/lib/useTables';
import { MENU_DATA, MENU_CATS, MenuItem, modsFor, searchMenu, getFavoritos } from '@/lib/menu';
import StoreBar from '@/components/StoreBar';
import { logActivity } from '@/lib/activity';
import Link from 'next/link';

// ─── TYPES ─────────────────────────────────────────────────────────────────
interface StaffMember { id: number; name: string }
interface OrderItem extends MenuItem { tempId: number; status: 'pending' | 'sent'; nota?: string }

// ─── STAFF ─────────────────────────────────────────────────────────────────
const STAFF: StaffMember[] = [
  { id: 1, name: 'Sandra Flores' },
  { id: 2, name: 'Esmeralda Guzman' },
  { id: 3, name: 'Pia Gonzales' },
  { id: 4, name: 'Francheska Izaquita' },
  { id: 5, name: 'Catalina Verdejo' },
  { id: 6, name: 'Barbara Aguirre' },
];

// ─── TABLE BUTTON ──────────────────────────────────────────────────────────
const TableButton = React.memo(function TableButton({ tableNumber, tableId, onClick, order, startTime, waiterName, status, readyAt }: any) {
  const [elapsed, setElapsed] = useState(0);
  const [readyMin, setReadyMin] = useState(0);

  useEffect(() => {
    if (!startTime) return;
    const update = () => {
      setElapsed(Math.floor((Date.now() - startTime) / 60000));
      if (readyAt && status === 'listo') {
        setReadyMin(Math.floor((Date.now() - readyAt) / 60000));
      } else {
        setReadyMin(0);
      }
    };
    update();
    const interval = setInterval(update, 15000);
    return () => clearInterval(interval);
  }, [startTime, readyAt, status]);

  const hasOrder = order && order.length > 0;
  const isOpen   = !!startTime && !hasOrder;
  const overdueReady = status === 'listo' && readyMin >= 5;
  const getColor = () => {
    if (!hasOrder && !isOpen) return 'border-white/5 text-white/20 hover:border-white/20';
    if (isOpen) return 'border-white/30 text-white/60';
    if (status === 'entregado') return 'border-emerald-600 bg-emerald-600/20 text-emerald-400';
    if (overdueReady)           return 'border-red-400 bg-red-500/20 text-red-300 shadow-[0_0_24px_-4px_rgba(248,113,113,0.7)]';
    if (status === 'listo')     return 'border-emerald-400 bg-emerald-400/20 text-emerald-300 shadow-[0_0_20px_-4px_rgba(52,211,153,0.6)]';
    if (elapsed > 30) return 'border-red-500 bg-red-500/10 text-red-400';
    if (elapsed > 15) return 'border-orange-400 bg-orange-400/10 text-orange-300';
    return 'border-orange-400 bg-orange-400/10 text-orange-400';
  };
  const label = status === 'entregado' ? 'Entregado'
    : overdueReady ? `⚠ RETIRAR ${readyMin}m`
    : status === 'listo' ? '✓ RETIRAR'
    : isOpen ? 'Abierta' : 'Cocina';

  const isReady = status === 'listo';
  return (
    <motion.button
      whileTap={{ scale: 0.94, rotateX: 6 }}
      whileHover={{ scale: 1.02, rotateY: 2 }}
      animate={isReady ? { scale: [1, 1.025, 1] } : { scale: 1 }}
      transition={isReady
        ? { duration: 1.8, repeat: Infinity, ease: 'easeInOut' }
        : { type: 'spring', damping: 18, stiffness: 280 }}
      onClick={() => onClick(tableId ?? String(tableNumber))}
      style={{ transformStyle: 'preserve-3d' }}
      className={`relative aspect-square rounded-sm border transition-colors duration-500 flex flex-col items-center justify-center gap-1 ${getColor()}`}
    >
      {(hasOrder || isOpen) && waiterName && (
        <span className="absolute top-1.5 text-[7px] font-sans tracking-[0.15em] uppercase opacity-60 truncate w-full px-1 text-center">
          {waiterName.split(' ')[0]}
        </span>
      )}
      <span className="text-[7px] font-sans tracking-[0.3em] uppercase opacity-40">Mesa</span>
      <span className="text-3xl md:text-4xl font-serif italic leading-none">{tableNumber}</span>
      {(hasOrder || isOpen) && (
        <span className="text-[7px] font-sans font-black uppercase opacity-80">{label}</span>
      )}
      {startTime && (
        <div className="absolute bottom-1.5 flex items-center gap-1 opacity-70 font-sans text-[7px] font-bold">
          <Timer size={9} /> {elapsed}m
        </div>
      )}
    </motion.button>
  );
});

// ─── MAIN ──────────────────────────────────────────────────────────────────
interface MesaCfg { id: string; label: string; zona: string; pax: number; orden: number }

export default function GarzonesTerminal() {
  const { tables: tableOrders, setTables: saveState } = useTables();
  const [activeTable, setActiveTable] = useState<string | null>(null);
  const [step, setStep] = useState<'map' | 'tipo' | 'pax' | 'waiter' | 'menu'>('map');
  const [tipoPedido, setTipoPedido] = useState<'salon' | 'llevar' | 'delivery'>('salon');
  const [clienteNombre, setClienteNombre] = useState('');
  const [notasCliente, setNotasCliente] = useState('');
  const [zonaActiva, setZonaActiva] = useState<string>('Todas');

  // Plano de mesas
  const [mesas, setMesas] = useState<MesaCfg[]>([]);
  useEffect(() => {
    fetch('/api/mesas-config', { cache: 'no-store' }).then(r => r.json()).then(setMesas).catch(() => {});
  }, []);

  // Disponibilidad (se acabó) — carga periódica
  const [unavailable, setUnavailable] = useState<Record<string, boolean>>({});
  useEffect(() => {
    const load = () => fetch('/api/availability', { cache: 'no-store' })
      .then(r => r.json()).then(setUnavailable).catch(() => {});
    load();
    const iv = setInterval(load, 10000);
    return () => clearInterval(iv);
  }, []);

  const [tempPax, setTempPax] = useState<number>(1);
  const [activeCategory, setActiveCategory] = useState<string>(MENU_CATS[0] || 'Sándwiches y Comidas');
  const [searchQ, setSearchQ] = useState('');
  const deferredSearch = useDeferredValue(searchQ);
  const favoritos = useMemo(() => getFavoritos(), []);
  const searchResults = useMemo(
    () => deferredSearch.trim() ? searchMenu(deferredSearch, 40) : [],
    [deferredSearch]
  );
  // Solo render del listado activo — clave para no saturar con 310 items.
  // Filtra los que tienen availability = false (se acabó).
  const baseList: MenuItem[] = deferredSearch.trim()
    ? searchResults
    : activeCategory === '★ Favoritos'
      ? favoritos
      : (MENU_DATA[activeCategory] || []);
  const visibleItems = baseList.filter(it => unavailable[String(it.id)] !== false);
  const [suggestedItems, setSuggestedItems] = useState<number[]>([]);
  const [isSending, setIsSending] = useState(false);
  const [printTicket, setPrintTicket] = useState<any>(null);

  // Modificadores — contextuales por categoría/subcategoría
  const [modItem, setModItem] = useState<MenuItem | null>(null);
  const [modSel, setModSel] = useState<string[]>([]);
  const [modNote, setModNote] = useState('');
  const [modQty, setModQty] = useState(1);
  const currentMods = modItem ? modsFor(modItem) : [];

  const openModifier = (item: MenuItem) => { setModItem(item); setModSel([]); setModNote(''); setModQty(1); };
  const confirmModifier = (skipMods = false) => {
    if (!modItem) return;
    const nota = skipMods ? undefined : [...modSel, ...(modNote.trim() ? [modNote.trim()] : [])].join(' · ') || undefined;
    // Agregamos N items con la misma config
    for (let i = 0; i < modQty; i++) {
      addToOrder({ ...modItem, nota } as any);
    }
    setModItem(null);
  };

  const handleTableClick = (num: string) => {
    setActiveTable(num);
    if (tableOrders[num]) setStep('menu');
    else setStep('tipo');
  };

  // Flujo para nuevo pedido "llevar" / "delivery" — no requiere mesa real
  const startTakeout = (tipo: 'llevar' | 'delivery') => {
    const tempId = `T-${Date.now().toString(36).toUpperCase().slice(-4)}`;
    setActiveTable(tempId);
    setTipoPedido(tipo);
    setStep('waiter');
  };

  const confirmPax = (p: number) => { setTempPax(p); setStep('waiter'); };

  const confirmWaiter = (w: StaffMember) => {
    const key = String(activeTable);
    const newState = {
      ...tableOrders,
      [key]: {
        items: [],
        startTime: Date.now(),
        waiter: w.name,
        pax: tempPax,
        orderId: `APX-${Math.random().toString(36).substring(2, 8).toUpperCase()}`,
        status: 'pendiente',
        tipoPedido,
        clienteNombre: clienteNombre || undefined,
        notasCliente: notasCliente || undefined,
      }
    };
    saveState(newState);
    setStep('menu');
  };

  const addToOrder = (item: any) => {
    const key = String(activeTable);
    const existing = tableOrders[key];
    if (!existing) return;
    const newState = {
      ...tableOrders,
      [key]: {
        ...existing,
        items: [...existing.items, { ...item, tempId: Date.now() + Math.random(), status: 'pending' as const }]
      }
    };
    saveState(newState);
    if (item.pairWith) {
      setSuggestedItems(item.pairWith);
      setTimeout(() => setSuggestedItems([]), 6000);
    }
  };

  const removeItem = (tempId: number) => {
    const key = String(activeTable);
    const t = tableOrders[key];
    if (!t) return;
    saveState({ ...tableOrders, [key]: { ...t, items: t.items.filter((i: any) => i.tempId !== tempId) } });
  };

  const sendToKitchen = async () => {
    if (isSending) return;
    const key = String(activeTable);
    const current = tableOrders[key];
    if (!current || !current.items.some((i: any) => i.status === 'pending')) return;
    setIsSending(true);

    // 1) Persistir primero — cocina recibe la orden sí o sí
    const pendingItems = current.items.filter((i: any) => i.status === 'pending');
    const newState = {
      ...tableOrders,
      [key]: {
        ...current,
        status: 'cocinando',
        items: current.items.map((i: any) => ({ ...i, status: 'sent' as const }))
      }
    };
    await saveState(newState);

    // 2) Preparar ticket de impresión con SOLO los items nuevos
    setPrintTicket({
      mesa: activeTable,
      waiter: current.waiter,
      pax: current.pax,
      orderId: current.orderId,
      items: pendingItems,
      total: pendingItems.reduce((s: number, i: any) => s + i.price, 0),
      hora: new Date().toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' }),
      fecha: new Date().toLocaleDateString('es-CL'),
      tipoPedido: current.tipoPedido,
      clienteNombre: current.clienteNombre,
      notasCliente: current.notasCliente,
    });

    // 3) Imprimir
    setTimeout(() => {
      try { window.print(); } catch { /**/ }
      setIsSending(false);
      setActiveTable(null);
      setStep('map');
      setTimeout(() => setPrintTicket(null), 800);
    }, 400);
  };

  const currentOrder = activeTable ? (tableOrders[String(activeTable)]?.items || []) : [];
  const pendingItems = currentOrder.filter((i: any) => i.status === 'pending');
  const sentItems = currentOrder.filter((i: any) => i.status === 'sent');
  const totalPending = pendingItems.reduce((acc: number, item: any) => acc + item.price, 0);
  const totalOrder = currentOrder.reduce((acc: number, item: any) => acc + item.price, 0);
  const currentTableData = activeTable ? tableOrders[String(activeTable)] : null;

  return (
    <div className="fixed inset-0 bg-[#050505] text-white font-sans overflow-hidden flex flex-col">
      <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;1,300&family=Inter:wght@100;300;400;600;900&display=swap" rel="stylesheet" />

      {/* ─── PANTALLA VISUAL (oculta al imprimir) ─────────────────────────── */}
      <div className="print:hidden flex flex-col h-full w-full">
        <header className="h-14 border-b border-white/5 flex items-center justify-between px-4 bg-black/50 backdrop-blur-xl z-50 shrink-0">
          <a href="/" className="flex items-center gap-3 group">
            <div className="w-8 h-8 bg-white rounded-full flex items-center justify-center group-hover:scale-110 transition-transform">
              <div className="w-2 h-2 bg-black rotate-45" />
            </div>
            <h2 className="font-serif italic text-xl leading-none">Festival.</h2>
          </a>
          <div className="flex items-center gap-2">
            <StoreBar compact/>
            <span className="text-[8px] font-black uppercase tracking-widest text-emerald-500 flex items-center gap-1.5">
              <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" /> En vivo
            </span>
          </div>
        </header>

        <main className="flex-1 relative overflow-hidden flex">
          {/* Mapa de mesas */}
          <section className={`flex-1 p-4 md:p-8 flex flex-col bg-[#070707] transition-all duration-700 ${step !== 'map' ? 'blur-xl opacity-10' : ''} overflow-y-auto`}>
            <div className="w-full max-w-5xl mx-auto relative z-10 flex-1 flex flex-col">
              <h2 className="hidden md:block text-6xl font-serif italic text-white/5 mb-3 pointer-events-none uppercase text-center">Floor Map</h2>

              {/* Botones de tipo de pedido: para llevar / delivery */}
              <div className="flex gap-2 mb-3 justify-center">
                <button onClick={() => startTakeout('llevar')}
                  className="px-3 py-2 text-[9px] font-black uppercase tracking-widest border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10 active:scale-95">
                  🥡 Para Llevar
                </button>
                <button onClick={() => startTakeout('delivery')}
                  className="px-3 py-2 text-[9px] font-black uppercase tracking-widest border border-blue-500/30 text-blue-400 hover:bg-blue-500/10 active:scale-95">
                  🛵 Delivery
                </button>
              </div>

              {/* Filtro por zona */}
              {mesas.length > 0 && (() => {
                const zonas = Array.from(new Set(mesas.map(m => m.zona)));
                if (zonas.length <= 1) return null;
                return (
                  <div className="flex gap-1 mb-3 overflow-x-auto justify-center">
                    <button onClick={() => setZonaActiva('Todas')}
                      className={`shrink-0 px-3 py-1.5 text-[9px] font-black uppercase tracking-widest border ${zonaActiva === 'Todas' ? 'bg-white text-black border-white' : 'border-white/10 text-white/40'}`}>
                      Todas
                    </button>
                    {zonas.map(z => (
                      <button key={z} onClick={() => setZonaActiva(z)}
                        className={`shrink-0 px-3 py-1.5 text-[9px] font-black uppercase tracking-widest border ${zonaActiva === z ? 'bg-white text-black border-white' : 'border-white/10 text-white/40'}`}>
                        {z}
                      </button>
                    ))}
                  </div>
                );
              })()}

              <p className="md:hidden text-[9px] text-neutral-700 uppercase tracking-widest font-bold text-center mb-3">Toca una mesa para abrir pedido</p>

              <div className="grid grid-cols-3 md:grid-cols-6 gap-2 md:gap-4 flex-1 content-start" style={{ perspective: 1200 }}>
                {mesas
                  .filter(m => zonaActiva === 'Todas' || m.zona === zonaActiva)
                  .sort((a, b) => a.orden - b.orden)
                  .map(m => (
                    <TableButton
                      key={m.id}
                      tableNumber={m.label}
                      tableId={m.id}
                      onClick={handleTableClick}
                      order={tableOrders[m.id]?.items}
                      startTime={tableOrders[m.id]?.startTime}
                      waiterName={tableOrders[m.id]?.waiter}
                      status={tableOrders[m.id]?.status}
                      readyAt={tableOrders[m.id]?.readyAt}
                    />
                  ))}
                {mesas.length === 0 && (
                  <p className="col-span-full text-center text-neutral-600 italic py-12">
                    Sin mesas configuradas. Configura el plano en <Link href="/admin/mesas" className="underline">/admin/mesas</Link>.
                  </p>
                )}
              </div>
            </div>
          </section>

          <AnimatePresence>
            {/* TIPO DE PEDIDO */}
            {step === 'tipo' && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[100] bg-black/95 backdrop-blur-3xl flex items-center justify-center p-6">
                <button onClick={() => setStep('map')} className="absolute top-6 left-6 p-3 border border-white/10 text-white/40 active:bg-white active:text-black"><X size={20} /></button>
                <div className="w-full max-w-md text-center">
                  <p className="text-[10px] tracking-[0.5em] text-neutral-500 uppercase font-black mb-6">Mesa {activeTable} · Tipo de pedido</p>
                  <div className="grid grid-cols-1 gap-3 mb-4">
                    <button onClick={() => { setTipoPedido('salon'); setStep('pax'); }}
                      className="p-6 border border-white/10 hover:bg-white hover:text-black transition-all flex items-center gap-4 text-left">
                      <span className="text-3xl">🍽️</span>
                      <div className="flex-1">
                        <p className="font-serif italic text-2xl">Salón</p>
                        <p className="text-[9px] uppercase tracking-widest opacity-60">Atender en mesa</p>
                      </div>
                    </button>
                    <button onClick={() => { setTipoPedido('llevar'); setStep('waiter'); }}
                      className="p-6 border border-white/10 hover:bg-emerald-500/10 hover:border-emerald-500 transition-all flex items-center gap-4 text-left">
                      <span className="text-3xl">🥡</span>
                      <div className="flex-1">
                        <p className="font-serif italic text-2xl">Para llevar</p>
                        <p className="text-[9px] uppercase tracking-widest opacity-60">Take away</p>
                      </div>
                    </button>
                    <button onClick={() => { setTipoPedido('delivery'); setStep('waiter'); }}
                      className="p-6 border border-white/10 hover:bg-blue-500/10 hover:border-blue-500 transition-all flex items-center gap-4 text-left">
                      <span className="text-3xl">🛵</span>
                      <div className="flex-1">
                        <p className="font-serif italic text-2xl">Delivery</p>
                        <p className="text-[9px] uppercase tracking-widest opacity-60">A domicilio</p>
                      </div>
                    </button>
                  </div>
                </div>
              </motion.div>
            )}

            {/* PAX (solo salón) */}
            {step === 'pax' && (
              <PaxSelector
                tableNumber={activeTable}
                onClose={() => setStep('tipo')}
                onConfirm={confirmPax}
              />
            )}

            {/* WAITER */}
            {step === 'waiter' && (
              <motion.div initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} className="fixed inset-0 z-[110] bg-[#050505] flex flex-col items-center justify-start p-6 overflow-y-auto">
                <button onClick={() => setStep(tipoPedido === 'salon' ? 'pax' : 'tipo')} className="absolute top-6 left-6 p-3 border border-white/10 text-white/40 active:bg-white active:text-black"><X size={20} /></button>
                <div className="w-full max-w-md text-center my-8">
                  {/* Nombre y notas (opcional) */}
                  {(tipoPedido === 'llevar' || tipoPedido === 'delivery') && (
                    <div className="mb-6 text-left">
                      <p className="text-[9px] tracking-[0.4em] text-emerald-400 uppercase font-black mb-3 text-center">
                        {tipoPedido === 'llevar' ? '🥡 Para Llevar' : '🛵 Delivery'}
                      </p>
                      <label className="text-[8px] uppercase font-black text-neutral-500 tracking-widest block mb-1">Nombre del cliente</label>
                      <input value={clienteNombre} onChange={e => setClienteNombre(e.target.value)} autoFocus
                        placeholder="Juan Pérez"
                        className="w-full bg-transparent border-b border-white/10 py-3 outline-none text-[13px] text-white mb-3"/>
                    </div>
                  )}

                  {/* Notas / Alergias siempre opcionales */}
                  <details className="mb-6 border border-white/5 p-3 text-left">
                    <summary className="text-[9px] uppercase font-black tracking-widest text-neutral-500 cursor-pointer">⚠ Alergias / Notas especiales</summary>
                    <input value={notasCliente} onChange={e => setNotasCliente(e.target.value)}
                      placeholder="Ej: alergia a maní, sin gluten, cliente apurado..."
                      className="w-full mt-3 bg-transparent border-b border-white/10 py-2 outline-none text-[11px] text-white"/>
                    <div className="flex flex-wrap gap-1 mt-2">
                      {['Sin gluten','Sin lactosa','Alergia maní','Cliente apurado','Cumpleaños','VIP'].map(t => (
                        <button key={t} onClick={() => setNotasCliente(t)} type="button"
                          className="px-2 py-1 text-[8px] font-black uppercase border border-white/10 text-white/40">{t}</button>
                      ))}
                    </div>
                  </details>

                  <p className="text-[10px] tracking-[0.5em] text-neutral-500 uppercase font-black mb-6">Identifique Garzón</p>
                  <div className="grid grid-cols-2 gap-3">
                    {STAFF.map(s => (
                      <button key={s.id} onClick={() => confirmWaiter(s)}
                        disabled={(tipoPedido === 'llevar' || tipoPedido === 'delivery') && !clienteNombre.trim()}
                        className="p-5 border border-white/10 active:border-white active:bg-white/5 flex flex-col items-center gap-2 transition-all disabled:opacity-30">
                        <UserCircle2 size={24} className="opacity-40" />
                        <span className="text-[10px] tracking-widest uppercase font-black text-center leading-tight">{s.name}</span>
                      </button>
                    ))}
                  </div>
                  {(tipoPedido === 'llevar' || tipoPedido === 'delivery') && !clienteNombre.trim() && (
                    <p className="text-[9px] text-orange-400 uppercase tracking-widest mt-3">Ingresa nombre del cliente primero</p>
                  )}
                </div>
              </motion.div>
            )}

            {/* MENU — optimizado móvil */}
            {step === 'menu' && (
              <motion.section initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="fixed inset-0 z-[120] bg-[#050505] flex flex-col">
                {/* Header */}
                <div className="h-14 bg-black border-b border-white/5 flex items-center justify-between px-3 shrink-0">
                  <button onClick={() => setStep('map')} className="p-2 border border-white/10 rounded-full"><X size={18} /></button>
                  <div className="text-center">
                    <p className="text-[9px] text-neutral-600 uppercase font-bold tracking-widest">Mesa {activeTable} · {currentTableData?.waiter?.split(' ')[0]}</p>
                    <p className="font-serif italic text-lg leading-none">Servicio.</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[8px] text-neutral-600 uppercase font-bold">{pendingItems.length} nuevo{pendingItems.length !== 1 ? 's' : ''}</p>
                    <p className="font-serif italic text-base leading-none">${totalOrder.toLocaleString('es-CL')}</p>
                  </div>
                </div>

                {/* Search bar */}
                <div className="border-b border-white/5 bg-black shrink-0 px-3 py-2 flex items-center gap-2">
                  <Search size={13} className="text-white/30 shrink-0" />
                  <input
                    type="text"
                    value={searchQ}
                    onChange={e => setSearchQ(e.target.value)}
                    placeholder="Buscar plato, código..."
                    className="flex-1 bg-transparent outline-none text-[12px] text-white placeholder-white/20"
                  />
                  {searchQ && (
                    <button onClick={() => setSearchQ('')} className="text-white/30 active:text-white">
                      <X size={14} />
                    </button>
                  )}
                </div>

                {/* Tabs categorías */}
                {!searchQ.trim() && (
                  <div className="flex border-b border-white/5 bg-black shrink-0 overflow-x-auto">
                    <button onClick={() => setActiveCategory('★ Favoritos')}
                      className={`shrink-0 px-4 py-3 text-[9px] font-black uppercase tracking-widest border-b-2 transition-all flex items-center gap-1 ${activeCategory === '★ Favoritos' ? 'border-emerald-400 text-emerald-400' : 'border-transparent text-white/30'}`}>
                      <Star size={10} fill={activeCategory === '★ Favoritos' ? 'currentColor' : 'none'} /> Favoritos
                    </button>
                    {MENU_CATS.map(cat => (
                      <button key={cat} onClick={() => setActiveCategory(cat)}
                        className={`shrink-0 px-4 py-3 text-[9px] font-black uppercase tracking-widest border-b-2 transition-all ${activeCategory === cat ? 'border-white text-white' : 'border-transparent text-white/30'}`}>
                        {cat.length > 14 ? cat.split(' ')[0] : cat}
                      </button>
                    ))}
                  </div>
                )}

                {/* Productos */}
                <div className="flex-1 overflow-y-auto">
                  <AnimatePresence>
                    {isSending && (
                      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="fixed inset-0 z-[300] bg-white flex flex-col items-center justify-center gap-6 text-black">
                        <Receipt size={80} className="animate-bounce" />
                        <p className="font-black uppercase tracking-[0.8em]">Imprimiendo a cocina...</p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                  {searchQ.trim() && visibleItems.length === 0 && (
                    <p className="text-center py-12 text-neutral-600 italic">Sin resultados para "{searchQ}"</p>
                  )}
                  {visibleItems.map((item) => {
                    const isSuggested = suggestedItems.includes(item.id);
                    const inOrder = pendingItems.filter((i: any) => i.id === item.id).length;
                    return (
                      <button key={item.id} onClick={() => openModifier(item)}
                        className={`w-full flex justify-between items-center p-4 border-b border-white/[0.04] active:bg-white/[0.08] transition-all text-left ${isSuggested ? 'bg-orange-400/5' : ''}`}>
                        <div className="flex-1">
                          <p className="text-[9px] text-neutral-500 uppercase font-bold mb-0.5">{item.sub}</p>
                          <p className="text-base font-light">{item.name}</p>
                          {isSuggested && <p className="text-[8px] text-orange-400 font-black uppercase mt-0.5">🍷 Recomendado</p>}
                        </div>
                        <div className="flex items-center gap-3 ml-4 shrink-0">
                          {inOrder > 0 && (
                            <span className="w-6 h-6 bg-emerald-500 text-black rounded-full text-[10px] font-black flex items-center justify-center">{inOrder}</span>
                          )}
                          <span className="font-serif italic text-lg text-white">${item.price.toLocaleString('es-CL')}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Bottom bar */}
                <div className="shrink-0 bg-black border-t border-white/10">
                  {/* Items ya enviados (compactos, opacidad) */}
                  {sentItems.length > 0 && (
                    <div className="px-4 py-1.5 border-b border-white/5 max-h-16 overflow-y-auto">
                      <p className="text-[7px] uppercase tracking-widest text-neutral-600 font-bold mb-0.5">YA EN COCINA</p>
                      <div className="text-[10px] text-neutral-500 leading-tight">
                        {sentItems.map((i: any) => i.name).join(' · ')}
                      </div>
                    </div>
                  )}
                  {/* Items pendientes */}
                  {pendingItems.length > 0 && (
                    <div className="px-3 py-2 border-b border-white/5 max-h-32 overflow-y-auto space-y-1">
                      {pendingItems.map((item: any) => (
                        <div key={item.tempId} className="flex justify-between items-start py-0.5">
                          <div className="flex-1 min-w-0">
                            <span className="text-[11px] uppercase font-bold text-emerald-400">{item.name}</span>
                            {item.nota && <p className="text-[8px] text-orange-400/80 font-bold leading-tight">{item.nota}</p>}
                          </div>
                          <button onClick={() => removeItem(item.tempId)} className="text-red-500 ml-3 p-1 active:bg-red-500/20"><Trash2 size={12} /></button>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="flex items-center gap-3 p-3">
                    <div className="flex-1">
                      <p className="text-[8px] text-neutral-600 uppercase font-bold">{pendingItems.length} a enviar · {currentOrder.length} totales</p>
                      <p className="font-serif italic text-2xl leading-none text-white">${totalPending.toLocaleString('es-CL')}</p>
                    </div>
                    <button onClick={sendToKitchen} disabled={pendingItems.length === 0 || isSending}
                      className="flex items-center gap-2 bg-emerald-500 text-black px-6 py-4 text-[10px] font-black uppercase tracking-widest active:scale-95 disabled:opacity-30 disabled:bg-white/20 disabled:text-white/40 transition-all shrink-0">
                      <Send size={14} /> Imprimir
                    </button>
                  </div>
                </div>
              </motion.section>
            )}
          </AnimatePresence>
        </main>
      </div>

      {/* ─── TICKET DE IMPRESIÓN (HP / Epson 80mm) ─────────────────────────── */}
      {printTicket && (
        <div className="hidden print:block bg-white text-black p-2 w-[80mm] font-mono">
          <div className="text-center border-b-2 border-black border-dashed pb-3 mb-3">
            <h1 className="text-2xl font-black uppercase tracking-tight">FESTIVAL</h1>
            <p className="text-[10px]">COMANDA · MMXXVI</p>
            <p className="text-[10px]">{printTicket.fecha} · {printTicket.hora}</p>
            {printTicket.tipoPedido === 'llevar' && (
              <p className="font-black text-lg mt-1 bg-black text-white py-1">🥡 PARA LLEVAR</p>
            )}
            {printTicket.tipoPedido === 'delivery' && (
              <p className="font-black text-lg mt-1 bg-black text-white py-1">🛵 DELIVERY</p>
            )}
          </div>

          <div className="mb-3 text-[12px] leading-tight">
            {(!printTicket.tipoPedido || printTicket.tipoPedido === 'salon') && (
              <>
                <div className="flex justify-between"><span>MESA:</span><span className="font-black text-2xl leading-none">{printTicket.mesa}</span></div>
                <div className="flex justify-between"><span>PERSONAS:</span><span className="font-bold">{printTicket.pax}</span></div>
              </>
            )}
            {printTicket.clienteNombre && (
              <div className="flex justify-between"><span>CLIENTE:</span><span className="font-black text-base">{printTicket.clienteNombre.toUpperCase()}</span></div>
            )}
            <div className="flex justify-between"><span>GARZÓN:</span><span className="font-bold">{printTicket.waiter}</span></div>
            <div className="flex justify-between"><span>ID:</span><span className="font-bold">{printTicket.orderId}</span></div>
          </div>

          {printTicket.notasCliente && (
            <div className="border-2 border-black p-2 mb-3 text-center">
              <p className="text-[10px] uppercase font-bold mb-1">⚠ ATENCIÓN</p>
              <p className="font-black text-[13px] uppercase">{printTicket.notasCliente}</p>
            </div>
          )}

          <div className="border-t-2 border-b-2 border-black border-dashed py-2 mb-3">
            <p className="font-black text-[12px] mb-1 uppercase">PRODUCCIÓN COCINA</p>
            {printTicket.items.map((item: any, i: number) => (
              <div key={i} className="mb-1.5">
                <div className="flex justify-between font-bold text-[13px]">
                  <span>1x {item.name.toUpperCase()}</span>
                  <span>${item.price.toLocaleString('es-CL')}</span>
                </div>
                {item.nota && <p className="text-[11px] pl-3 italic">→ {item.nota}</p>}
              </div>
            ))}
          </div>

          <div className="flex justify-between font-black text-[14px] mb-3">
            <span>TOTAL TICKET</span>
            <span>${printTicket.total.toLocaleString('es-CL')}</span>
          </div>

          <div className="text-center border-t border-black border-dashed pt-3">
            <p className="font-bold text-[9px] mb-2 uppercase">Escanear para entregar</p>
            <div className="flex justify-center">
              <QRCodeSVG value={printTicket.orderId} size={120} level="H" includeMargin />
            </div>
            <p className="font-mono text-[9px] mt-2">{printTicket.orderId}</p>
          </div>

          <p className="text-center text-[9px] mt-3 opacity-60">*** APEX TERMINAL ***</p>
        </div>
      )}

      {/* ── MODAL MODIFICADORES ── */}
      <AnimatePresence>
        {modItem && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[500] flex items-end justify-center bg-black/95 backdrop-blur-xl">
            <motion.div initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'spring', damping: 30 }}
              className="bg-[#0A0A0A] border border-white/10 p-6 w-full md:max-w-lg relative rounded-t-2xl">
              <button onClick={() => setModItem(null)} className="absolute top-5 right-5 text-neutral-500"><X size={20} /></button>
              <p className="text-[9px] tracking-[0.5em] text-neutral-500 uppercase font-bold mb-0.5">Modificadores</p>
              <h3 className="font-serif italic text-2xl mb-1">{modItem.name}</h3>
              <p className="text-[9px] text-neutral-600 font-mono mb-5">${modItem.price.toLocaleString('es-CL')} c/u</p>

              {/* Stepper de cantidad */}
              <div className="flex items-center justify-between mb-5 p-3 border border-white/10 bg-white/[0.02]">
                <span className="text-[10px] uppercase font-black tracking-widest text-neutral-400">Cantidad</span>
                <div className="flex items-center gap-3">
                  <button onClick={() => setModQty(q => Math.max(1, q - 1))}
                    className="w-10 h-10 border border-white/10 text-white hover:bg-white/5 active:scale-95 flex items-center justify-center transition-all">
                    <Minus size={14}/>
                  </button>
                  <span className="font-serif italic text-3xl w-12 text-center">{modQty}</span>
                  <button onClick={() => setModQty(q => Math.min(99, q + 1))}
                    className="w-10 h-10 border border-white/10 text-white hover:bg-white/5 active:scale-95 flex items-center justify-center transition-all">
                    <Plus size={14}/>
                  </button>
                </div>
              </div>

              {/* Atajos rápidos */}
              <div className="grid grid-cols-6 gap-1 mb-5">
                {[1, 2, 3, 4, 5, 6].map(n => (
                  <button key={n} onClick={() => setModQty(n)}
                    className={`py-2 text-[10px] font-black transition-all active:scale-95 ${modQty === n ? 'bg-white text-black' : 'border border-white/10 text-white/40 hover:text-white'}`}>
                    {n}×
                  </button>
                ))}
              </div>

              {currentMods.length > 0 && (
                <>
                  <p className="text-[8px] uppercase tracking-widest text-neutral-500 font-black mb-2">Opciones</p>
                  <div className="flex flex-wrap gap-2 mb-5">
                    {currentMods.map(m => (
                      <button key={m} onClick={() => setModSel(s => s.includes(m) ? s.filter(x => x !== m) : [...s, m])}
                        className={`px-3 py-2 text-[9px] font-black uppercase border transition-all active:scale-95 ${modSel.includes(m) ? 'bg-white text-black border-white' : 'border-white/10 text-white/40'}`}>{m}</button>
                    ))}
                  </div>
                </>
              )}

              <input type="text" value={modNote} onChange={e => setModNote(e.target.value)}
                placeholder="Nota personalizada..."
                className="w-full bg-transparent border-b border-white/10 py-3 outline-none text-[11px] text-white placeholder-white/20 focus:border-white transition-colors mb-5" />

              {/* Total preview */}
              <div className="flex justify-between items-center mb-5 px-1">
                <span className="text-[10px] uppercase tracking-widest text-neutral-500 font-bold">Total {modQty} × {modItem.name.split(' ').slice(0, 2).join(' ')}</span>
                <span className="font-serif italic text-2xl text-white">${(modItem.price * modQty).toLocaleString('es-CL')}</span>
              </div>

              <div className="flex gap-3">
                <button onClick={() => confirmModifier(true)}
                  className="flex-1 py-4 border border-white/10 text-[10px] font-black uppercase tracking-widest text-white/50 active:bg-white/5 transition-all">
                  Sin modificar
                </button>
                <button onClick={() => confirmModifier(false)}
                  className="flex-1 py-4 bg-emerald-500 text-black text-[10px] font-black uppercase tracking-widest active:scale-95 transition-all">
                  + Agregar {modQty}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <style jsx global>{`
        @media print {
          @page { margin: 0; size: 80mm auto; }
          body { background: white !important; color: black !important; }
          .print\\:hidden { display: none !important; }
        }
        * { -webkit-tap-highlight-color: transparent; }
      `}</style>
    </div>
  );
}

// ─── SELECTOR DE PAX CON TECLADO NUMÉRICO ────────────────────────────────────
function PaxSelector({ tableNumber, onClose, onConfirm }: { tableNumber: string | null; onClose: () => void; onConfirm: (n: number) => void }) {
  const [pax, setPax] = useState<string>('');
  const QUICK = [1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20];

  const handleDigit = (d: string) => {
    if (pax.length >= 3) return; // máx 999
    setPax(p => p + d);
  };
  const handleDel = () => setPax(p => p.slice(0, -1));
  const handleConfirm = () => {
    const n = parseInt(pax) || 0;
    if (n > 0 && n <= 99) onConfirm(n);
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[100] bg-black/95 backdrop-blur-3xl flex items-center justify-center p-6 overflow-y-auto">
      <button onClick={onClose} className="absolute top-6 left-6 p-3 border border-white/10 text-white/40 active:bg-white active:text-black"><X size={20} /></button>
      <div className="w-full max-w-md text-center my-8">
        <p className="text-[10px] tracking-[0.5em] text-neutral-500 uppercase font-black mb-3">¿Cuántas personas en Mesa {tableNumber}?</p>

        {/* Display */}
        <div className="my-6">
          <p className="font-serif italic text-7xl md:text-8xl text-white leading-none">
            {pax || '—'}
          </p>
          {pax && parseInt(pax) > 0 && (
            <p className="text-[10px] uppercase tracking-widest text-emerald-400 mt-2 font-bold">
              {parseInt(pax) === 1 ? 'Persona' : 'Personas'}
            </p>
          )}
        </div>

        {/* Atajos rápidos */}
        <div className="grid grid-cols-6 gap-1.5 mb-5">
          {QUICK.map(n => (
            <button key={n} onClick={() => { setPax(String(n)); }}
              className={`py-3 border text-[12px] font-black transition-all active:scale-95 ${pax === String(n) ? 'bg-white text-black border-white' : 'border-white/10 text-white/50 hover:text-white'}`}>
              {n}
            </button>
          ))}
        </div>

        {/* Teclado numérico */}
        <div className="grid grid-cols-3 gap-2 mb-5">
          {['1','2','3','4','5','6','7','8','9','C','0','⌫'].map(d => (
            <button key={d}
              onClick={() => d === '⌫' ? handleDel() : d === 'C' ? setPax('') : handleDigit(d)}
              className={`h-14 text-2xl font-light transition-all active:scale-95 ${
                d === 'C' ? 'bg-white/5 text-orange-400 hover:bg-orange-400/10' :
                d === '⌫' ? 'bg-white/5 text-white/40 hover:bg-white/10' :
                'bg-white/[0.06] hover:bg-white/10 text-white'
              }`}>{d}</button>
          ))}
        </div>

        <button onClick={handleConfirm} disabled={!pax || parseInt(pax) <= 0}
          className="w-full py-5 bg-emerald-500 text-black text-[11px] font-black uppercase tracking-[0.5em] active:scale-95 disabled:opacity-30 disabled:bg-white/10 disabled:text-white/30 transition-all">
          Confirmar
        </button>
      </div>
    </motion.div>
  );
}
