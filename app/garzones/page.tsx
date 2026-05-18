"use client";
import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Loader2, X, Send, Trash2, Timer, Utensils, CheckCircle, Users, UserCircle2, Receipt } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useTables } from '@/lib/useTables';

// ─── TYPES ─────────────────────────────────────────────────────────────────
interface StaffMember { id: number; name: string }
interface MenuItem { id: number; name: string; price: number; sub: string; category: string; pairWith?: number[] }
interface OrderItem extends MenuItem { tempId: number; status: 'pending' | 'sent' }
// Agregamos status a la mesa para el tracking de cocina
interface TableData { items: OrderItem[]; startTime: number; waiter: string; pax: number; orderId: string; status?: 'cocinando' | 'listo' | 'entregado' }

// ─── DATA (Original) ────────────────────────────────────────────────────────
const STAFF: StaffMember[] = [
  { id: 1, name: "Sandra Flores" },
  { id: 2, name: "Esmeralda Guzman" },
  { id: 3, name: "Pia Gonzales" },
  { id: 4, name: "Francheska Izaquita" },
  { id: 5, name: "Catalina Verdejo" },
  { id: 6, name: "Barbara Aguirre" },
];

const MENU_DATA: Record<string, MenuItem[]> = {
  "Platos Principales": [
    { id: 455, name: 'Menú del día', price: 6500, sub: 'Menús', category: 'food' },
    { id: 696, name: 'Lomo a lo pobre', price: 8990, sub: 'Carnes', category: 'food', pairWith: [530, 707] },
    { id: 658, name: 'Pollo a lo pobre', price: 8990, sub: 'Carnes', category: 'food' },
    { id: 444, name: 'Bife a lo pobre', price: 8990, sub: 'Carnes', category: 'food', pairWith: [530, 707] },
    { id: 450, name: 'Cazuela de Vacuno', price: 6900, sub: 'Guisos', category: 'food' },
    { id: 435, name: 'Chorrillana doble', price: 15000, sub: 'Chorrillanas', category: 'food', pairWith: [628] },
    { id: 709, name: 'Reineta', price: 8000, sub: 'Pescados', category: 'food' },
  ],
  "Bebestibles": [
    { id: 494, name: 'Coca-Cola 350ml', price: 2000, sub: 'Gaseosas', category: 'drink' },
    { id: 628, name: 'Schop 1/2', price: 4000, sub: 'Alcohol', category: 'drink' },
    { id: 530, name: 'Vino ¾ misiones', price: 7500, sub: 'Vinos', category: 'drink' },
    { id: 707, name: 'Vino Tarapacá G.R.', price: 7500, sub: 'Vinos', category: 'drink' },
    { id: 622, name: 'Terremoto', price: 3500, sub: 'Tragos', category: 'drink' },
  ],
  "Postres y Cafés": [
    { id: 613, name: 'Danky Premium', price: 2300, sub: 'Helados', category: 'dessert' },
    { id: 503, name: 'Café solo', price: 1600, sub: 'Calientes', category: 'dessert' },
  ]
};

// ─── TABLE BUTTON ──────────────────────────────────────────────────────────
const TableButton = React.memo(function TableButton({ tableNumber, onClick, order, startTime, waiterName, status }: any) {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (!startTime) return;
    const update = () => setElapsed(Math.floor((Date.now() - startTime) / 60000));
    update();
    const interval = setInterval(update, 15000);
    return () => clearInterval(interval);
  }, [startTime]);

  const hasOrder = order && order.length > 0;
  const getHeatColor = () => {
    if (!hasOrder) return 'border-white/5 text-white/20 hover:border-white/20';
    if (status === 'entregado') return 'border-emerald-600 bg-emerald-600/20 text-emerald-400';
    if (elapsed > 40) return 'border-red-500 bg-red-500/10 text-red-500';
    if (elapsed > 20) return 'border-orange-400 bg-orange-400/10 text-orange-400';
    return 'border-orange-400 bg-orange-400/10 text-orange-400';
  };
  const statusLabel = status === 'entregado' ? 'Listo' : 'Cocina';

  return (
    <motion.button
      whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
      onClick={() => onClick(tableNumber)}
      className={`relative aspect-square md:h-28 rounded-sm border transition-all duration-700 flex flex-col items-center justify-center gap-1 ${getHeatColor()}`}
    >
      {hasOrder && waiterName && (
        <span className="absolute top-2 text-[7px] font-sans tracking-[0.2em] uppercase opacity-60 truncate w-full px-2 text-center">
          {waiterName.split(' ')[0]}
        </span>
      )}
      <span className="text-[8px] font-sans tracking-[0.3em] uppercase opacity-40">Studio</span>
      <span className="text-4xl font-serif italic leading-none">{tableNumber}</span>
      {hasOrder && (
        <span className="text-[7px] font-sans font-black uppercase opacity-70">{statusLabel}</span>
      )}
      {startTime && (
        <div className="absolute bottom-2 flex items-center gap-1 opacity-60 font-sans text-[8px] font-bold">
          <Timer size={10} /> {elapsed}m
        </div>
      )}
    </motion.button>
  );
});

// ─── MAIN COMPONENT ────────────────────────────────────────────────────────
export default function ApexTerminalGarzones() {
  const { tables: tableOrders, setTables: saveState } = useTables();
  const [activeTable, setActiveTable] = useState<number | null>(null);
  const [terminalStep, setTerminalStep] = useState<'map' | 'pax' | 'waiter' | 'menu'>('map');

  const [tempPax, setTempPax] = useState<number>(1);
  const [tempWaiter, setTempWaiter] = useState<StaffMember | null>(null);

  const [activeCategory, setActiveCategory] = useState("Platos Principales");
  const [suggestedItems, setSuggestedItems] = useState<number[]>([]);
  const [isSending, setIsSending] = useState(false);

  // Modificadores
  const MODS = ['Sin cebolla','Sin sal','Sin ajo','Bien cocido','Término medio','Al punto','Extra salsa','Sin picante','Sin gluten','Aparte'];
  const [modItem, setModItem]   = useState<MenuItem|null>(null);
  const [modSel, setModSel]     = useState<string[]>([]);
  const [modNote, setModNote]   = useState('');
  const openModifier = (item: MenuItem) => { setModItem(item); setModSel([]); setModNote(''); };
  const confirmModifier = (skipMods = false) => {
    if (!modItem) return;
    const nota = skipMods ? undefined : [...modSel, ...(modNote.trim() ? [modNote.trim()] : [])].join(' · ') || undefined;
    addToOrder({ ...modItem, nota } as any);
    setModItem(null);
  };

  const handleTableClick = (num: number) => {
    setActiveTable(num);
    if (tableOrders[String(num)]) {
      setTerminalStep('menu');
    } else {
      setTerminalStep('pax');
    }
  };

  const confirmPax = (p: number) => {
    setTempPax(p);
    setTerminalStep('waiter');
  };

  const confirmWaiter = (w: StaffMember) => {
    setTempWaiter(w);
    const key = String(activeTable);
    const newState = {
      ...tableOrders,
      [key]: {
        items: [],
        startTime: Date.now(),
        waiter: w.name,
        pax: tempPax,
        orderId: `APX-${Math.random().toString(36).substr(2, 6).toUpperCase()}`,
        status: 'cocinando' as const
      }
    };
    saveState(newState);
    setTerminalStep('menu');
  };

  const addToOrder = (item: MenuItem) => {
    const key = String(activeTable);
    const existing = tableOrders[key];
    const newState = {
      ...tableOrders,
      [key]: {
        ...existing,
        items: [...existing.items, { ...item, tempId: Math.random(), status: 'pending' as const }]
      }
    };
    saveState(newState);
    if (item.pairWith) {
      setSuggestedItems(item.pairWith);
      setTimeout(() => setSuggestedItems([]), 6000);
    }
  };

  const sendToKitchen = () => {
    setIsSending(true);
    
    setTimeout(() => {
      window.print(); // Impresión automática modo Kiosko
      
      const key = String(activeTable);
      const newState = {
        ...tableOrders,
        [key]: {
          ...tableOrders[key],
          status: 'cocinando' as const,
          items: tableOrders[key].items.map(i => ({ ...i, status: 'sent' as const }))
        }
      };
      saveState(newState);
      setIsSending(false);
      setActiveTable(null);
      setTerminalStep('map');
      setTempWaiter(null);
    }, 1000);
  };

  const currentOrder = activeTable ? (tableOrders[String(activeTable)]?.items || []) : [];
  const totalOrder = currentOrder.reduce((acc, item) => acc + item.price, 0);
  const currentTableData = activeTable ? tableOrders[String(activeTable)] : null;

  return (
    <div className="fixed inset-0 bg-[#050505] text-white font-sans overflow-hidden flex flex-col">
      <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;1,300&family=Inter:wght@100;300;400;600;900&display=swap" rel="stylesheet" />

      {/* ─── PANTALLA VISUAL (Oculta al imprimir) ────────────────────────── */}
      <div className="print:hidden flex flex-col h-full w-full">
          <header className="h-14 md:h-20 border-b border-white/5 flex items-center justify-between px-4 md:px-12 bg-black/50 backdrop-blur-xl z-50 shrink-0">
            <a href="/" className="flex items-center gap-3 md:gap-6 group">
              <div className="w-8 h-8 md:w-10 md:h-10 bg-white rounded-full flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                <div className="w-2 h-2 md:w-3 md:h-3 bg-black rotate-45" />
              </div>
              <div>
                <h2 className="font-serif italic text-lg md:text-2xl leading-none">Festival.</h2>
                <p className="hidden md:block text-[7px] tracking-[0.4em] uppercase text-neutral-500 mt-1 font-sans">Multi-User Command Station</p>
              </div>
            </a>
            <div className="flex items-center gap-2 md:gap-4">
              <span className="text-[8px] font-black uppercase tracking-widest text-emerald-500 flex items-center gap-1.5">
                <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse"/> En vivo
              </span>
            </div>
          </header>

          <main className="flex-1 relative overflow-hidden flex">
            <section className={`flex-1 p-4 md:p-12 flex flex-col items-center justify-center bg-[#070707] transition-all duration-1000 ${terminalStep !== 'map' ? 'blur-2xl opacity-20 scale-110' : ''} overflow-y-auto`}>
               <div className="absolute inset-0 opacity-[0.03] pointer-events-none bg-[url('https://grainy-gradients.vercel.app/noise.svg')]" />
               <div className="w-full max-w-5xl relative z-10">
                  <h2 className="hidden md:block text-8xl font-serif italic text-white/5 mb-8 pointer-events-none uppercase">Floor Map</h2>
                  <p className="md:hidden text-[9px] text-neutral-700 uppercase tracking-widest font-bold text-center mb-4">Toca una mesa para abrir pedido</p>
                  <div className="grid grid-cols-3 md:grid-cols-6 gap-2 md:gap-5">
                    {Array.from({ length: 18 }, (_, i) => i + 1).map(num => (
                      <TableButton
                        key={num}
                        tableNumber={num}
                        onClick={handleTableClick}
                        order={tableOrders[String(num)]?.items}
                        startTime={tableOrders[String(num)]?.startTime}
                        waiterName={tableOrders[String(num)]?.waiter}
                        status={tableOrders[String(num)]?.status}
                      />
                    ))}
                  </div>
                </div>
            </section>

            <AnimatePresence>
              {terminalStep === 'pax' && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[100] bg-black/90 backdrop-blur-3xl flex items-center justify-center p-6">
                   <button onClick={() => setTerminalStep('map')} className="absolute top-6 left-6 p-3 border border-white/10 text-white/40 hover:text-white transition-all"><X size={20}/></button>
                   <div className="w-full max-w-2xl text-center">
                      <p className="text-[10px] tracking-[0.8em] text-neutral-500 uppercase font-black mb-12">¿Gente en Mesa {activeTable}?</p>
                      <div className="grid grid-cols-3 gap-4">
                        {[1, 2, 3, 4, 5, 6, 8, 10, 12].map(p => (
                          <button key={p} onClick={() => confirmPax(p)} className="py-10 border border-white/5 text-4xl font-serif italic hover:bg-white hover:text-black transition-all">{p}</button>
                        ))}
                      </div>
                   </div>
                </motion.div>
              )}

              {terminalStep === 'waiter' && (
                <motion.div initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} className="fixed inset-0 z-[110] bg-[#050505] flex flex-col items-center justify-center p-6">
                    <button onClick={() => setTerminalStep('pax')} className="absolute top-6 left-6 p-3 border border-white/10 text-white/40 hover:text-white transition-all"><X size={20}/></button>
                    <p className="text-[10px] tracking-[0.8em] text-neutral-500 uppercase font-black mb-20">Identifique Garzón</p>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-3 w-full max-w-4xl">
                       {STAFF.map(s => (
                         <button key={s.id} onClick={() => confirmWaiter(s)} className="p-8 border border-white/10 hover:border-white flex flex-col items-center gap-4 transition-all">
                            <UserCircle2 size={32} className="opacity-40" />
                            <span className="text-[10px] tracking-widest uppercase font-black">{s.name}</span>
                         </button>
                       ))}
                    </div>
                </motion.div>
              )}

              {terminalStep === 'menu' && (
                <motion.section initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="fixed inset-0 z-[120] bg-[#050505] flex flex-col">

                  {/* ── DESKTOP LAYOUT ─────────────────────────────────────── */}
                  <div className="hidden md:flex h-full">
                    {/* Sidebar categorías */}
                    <div className="w-28 border-r border-white/5 flex flex-col py-12 items-center gap-20 bg-black shrink-0">
                      <button onClick={() => setTerminalStep('map')} className="p-5 rounded-full border border-white/10 hover:bg-white hover:text-black transition-all"><X size={24}/></button>
                      {Object.keys(MENU_DATA).map(cat => (
                        <button key={cat} onClick={() => setActiveCategory(cat)} className={`text-[10px] tracking-[0.5em] uppercase font-black transition-all ${activeCategory === cat ? 'text-white' : 'text-white/20'}`} style={{ writingMode: 'vertical-lr', transform: 'rotate(180deg)' }}>{cat}</button>
                      ))}
                    </div>
                    {/* Menu items */}
                    <div className="flex-1 p-16 overflow-y-auto">
                      <header className="mb-20 border-b border-white/5 pb-12">
                        <p className="text-[10px] tracking-[0.8em] text-neutral-600 uppercase font-bold mb-4">Mesa {activeTable} · {currentTableData?.orderId}</p>
                        <h3 className="text-8xl font-serif italic text-white">Servicio.</h3>
                      </header>
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pb-20">
                        {(MENU_DATA[activeCategory] || []).map((item) => {
                          const isSuggested = suggestedItems.includes(item.id);
                          return (
                            <motion.button key={item.id} whileHover={{ x: 10 }} onClick={() => openModifier(item)}
                              className={`flex justify-between items-center p-12 border transition-all duration-500 ${isSuggested ? 'border-orange-400/50 bg-orange-400/5' : 'border-white/5 hover:border-white/20'}`}
                            >
                              <div className="text-left">
                                <span className="text-[8px] tracking-[0.3em] text-neutral-500 uppercase font-bold block mb-2">{item.sub}</span>
                                <span className="text-2xl font-light tracking-tight">{item.name}</span>
                              </div>
                              <span className="text-2xl font-serif italic">${item.price.toLocaleString('es-CL')}</span>
                            </motion.button>
                          );
                        })}
                      </div>
                    </div>
                    {/* Order panel */}
                    <div className="w-[450px] bg-black border-l border-white/5 flex flex-col p-12 relative overflow-hidden shrink-0">
                      <AnimatePresence>
                        {isSending && (
                          <motion.div initial={{ y:"100%" }} animate={{ y:0 }} className="absolute inset-0 bg-white z-[200] flex flex-col items-center justify-center gap-10 text-black text-center px-12">
                            <Receipt size={120} className="animate-bounce"/>
                            <p className="font-black uppercase tracking-[1em]">ENVIANDO COMANDA</p>
                          </motion.div>
                        )}
                      </AnimatePresence>
                      <p className="text-[9px] tracking-[0.4em] text-neutral-500 uppercase font-bold mb-8">La Comanda</p>
                      <div className="flex-1 overflow-y-auto space-y-6">
                        {currentOrder.filter(i => i.status === 'sent').map(item => (
                          <div key={item.tempId} className="flex justify-between opacity-40">
                            <span className="text-[11px] uppercase font-bold text-white">{item.name}</span>
                            <span className="font-serif italic text-sm">${item.price.toLocaleString('es-CL')}</span>
                          </div>
                        ))}
                        {currentOrder.filter(i => i.status === 'pending').length > 0 && (
                          <div className="space-y-4">
                            <p className="text-[8px] tracking-[0.4em] text-emerald-500 uppercase font-bold border-b border-emerald-500/20 pb-2">Nuevos</p>
                            {currentOrder.filter(i => i.status === 'pending').map(item => (
                              <div key={item.tempId} className="flex justify-between items-start">
                                <div>
                                  <span className="text-[12px] uppercase font-black text-white">{item.name}</span>
                                  {(item as any).nota && <p className="text-[9px] text-orange-400/80 font-bold mt-0.5">{(item as any).nota}</p>}
                                </div>
                                <button onClick={() => { const ns = { ...tableOrders, [String(activeTable)]: { ...tableOrders[String(activeTable)], items: currentOrder.filter(i2 => i2.tempId !== item.tempId) } }; saveState(ns); }} className="text-red-500 ml-4 mt-0.5"><Trash2 size={14}/></button>
                              </div>
                            ))}
                          </div>
                        )}
                        {currentOrder.length === 0 && <p className="text-neutral-700 italic text-sm text-center py-8">Sin pedidos</p>}
                      </div>
                      <footer className="mt-auto pt-10 border-t border-white/5 space-y-8">
                        <div className="flex justify-between items-end">
                          <span className="text-[10px] tracking-[0.4em] uppercase text-neutral-600 font-black">Total</span>
                          <span className="text-6xl font-serif italic text-white">${totalOrder.toLocaleString('es-CL')}</span>
                        </div>
                        <button onClick={sendToKitchen} disabled={!currentOrder.some(i => i.status==='pending') || isSending} className="w-full py-8 bg-white text-black text-[11px] tracking-[0.8em] font-black uppercase flex items-center justify-center gap-4 active:scale-95 disabled:opacity-30">
                          <Send size={16}/> GENERAR COMANDA
                        </button>
                      </footer>
                    </div>
                  </div>

                  {/* ── MOBILE LAYOUT ──────────────────────────────────────── */}
                  <div className="flex md:hidden flex-col h-full">
                    {/* Mobile header */}
                    <div className="h-14 bg-black border-b border-white/5 flex items-center justify-between px-4 shrink-0">
                      <button onClick={() => setTerminalStep('map')} className="p-2 border border-white/10 rounded-full"><X size={18}/></button>
                      <div className="text-center">
                        <p className="text-[9px] text-neutral-600 uppercase font-bold tracking-widest">Mesa {activeTable}</p>
                        <p className="font-serif italic text-lg leading-none">Servicio.</p>
                      </div>
                      <div className="text-right">
                        <p className="text-[8px] text-neutral-600 uppercase font-bold">{currentOrder.filter(i=>i.status==='pending').length} nuevo{currentOrder.filter(i=>i.status==='pending').length!==1?'s':''}</p>
                        <p className="font-serif italic text-base leading-none">${totalOrder.toLocaleString('es-CL')}</p>
                      </div>
                    </div>

                    {/* Category tabs — scroll horizontal */}
                    <div className="flex border-b border-white/5 bg-black shrink-0 overflow-x-auto">
                      {Object.keys(MENU_DATA).map(cat => (
                        <button key={cat} onClick={() => setActiveCategory(cat)}
                          className={`shrink-0 px-5 py-3 text-[9px] font-black uppercase tracking-widest border-b-2 transition-all ${activeCategory===cat ? 'border-white text-white' : 'border-transparent text-white/30'}`}
                        >
                          {cat === 'Platos Principales' ? 'Platos' : cat === 'Postres y Cafés' ? 'Postres' : cat}
                        </button>
                      ))}
                    </div>

                    {/* Product list — scrollable */}
                    <div className="flex-1 overflow-y-auto">
                      <AnimatePresence>
                        {isSending && (
                          <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }} className="fixed inset-0 z-[300] bg-white flex flex-col items-center justify-center gap-6 text-black">
                            <Receipt size={80} className="animate-bounce"/>
                            <p className="font-black uppercase tracking-[0.8em]">Enviando...</p>
                          </motion.div>
                        )}
                      </AnimatePresence>
                      {(MENU_DATA[activeCategory] || []).map((item) => {
                        const isSuggested = suggestedItems.includes(item.id);
                        const inOrder = currentOrder.filter(i=>i.status==='pending' && i.id===item.id).length;
                        return (
                          <button key={item.id} onClick={() => openModifier(item)}
                            className={`w-full flex justify-between items-center p-4 border-b border-white/[0.04] active:bg-white/[0.05] transition-all text-left ${isSuggested ? 'bg-orange-400/5' : ''}`}
                          >
                            <div className="flex-1">
                              <p className="text-[9px] text-neutral-500 uppercase font-bold mb-0.5">{item.sub}</p>
                              <p className="text-base font-light">{item.name}</p>
                              {isSuggested && <p className="text-[8px] text-orange-400 font-black uppercase mt-0.5">Recomendado</p>}
                            </div>
                            <div className="flex items-center gap-3 ml-4 shrink-0">
                              {inOrder > 0 && (
                                <span className="w-5 h-5 bg-white text-black rounded-full text-[9px] font-black flex items-center justify-center">{inOrder}</span>
                              )}
                              <span className="font-serif italic text-lg text-white">${item.price.toLocaleString('es-CL')}</span>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {/* Bottom bar fija */}
                    <div className="shrink-0 bg-black border-t border-white/10">
                      {/* Pedidos pendientes (compacto) */}
                      {currentOrder.filter(i=>i.status==='pending').length > 0 && (
                        <div className="px-4 py-2 border-b border-white/5 max-h-24 overflow-y-auto">
                          {currentOrder.filter(i=>i.status==='pending').map(item => (
                            <div key={item.tempId} className="flex justify-between items-center py-0.5">
                              <span className="text-[10px] uppercase font-bold text-emerald-400">{item.name}</span>
                              <button onClick={() => { const ns = { ...tableOrders, [String(activeTable)]: { ...tableOrders[String(activeTable)], items: currentOrder.filter(i2=>i2.tempId!==item.tempId) } }; saveState(ns); }} className="text-red-500 ml-3 p-1"><Trash2 size={12}/></button>
                            </div>
                          ))}
                        </div>
                      )}
                      {/* Botón enviar */}
                      <div className="flex items-center gap-3 p-3">
                        <div className="flex-1">
                          <p className="text-[8px] text-neutral-600 uppercase font-bold">{currentOrder.length} items totales</p>
                          <p className="font-serif italic text-2xl leading-none text-white">${totalOrder.toLocaleString('es-CL')}</p>
                        </div>
                        <button onClick={sendToKitchen} disabled={!currentOrder.some(i=>i.status==='pending') || isSending}
                          className="flex items-center gap-2 bg-white text-black px-6 py-4 text-[10px] font-black uppercase tracking-widest active:scale-95 disabled:opacity-30 transition-all shrink-0"
                        >
                          <Send size={14}/> Enviar
                        </button>
                      </div>
                    </div>
                  </div>
                </motion.section>
              )}
            </AnimatePresence>
          </main>
      </div>

      {/* ─── TICKET DE IMPRESIÓN (PIOLA PARA LA HP) ────────────────────────── */}
      <div className="hidden print:block bg-white text-black p-2 w-[80mm] font-mono text-[10px]">
        <div className="text-center border-b border-dashed border-black pb-4 mb-4">
          <h1 className="text-xl font-bold uppercase tracking-tighter">FESTIVAL</h1>
          <p>MMXXVI APEX TERMINAL</p>
          <p suppressHydrationWarning>{new Date().toLocaleString('es-CL')}</p>
        </div>

        <div className="mb-4 space-y-1">
          <div className="flex justify-between"><span>STUDIO:</span> <span className="font-bold">{activeTable}</span></div>
          <div className="flex justify-between"><span>GARZON:</span> <span className="font-bold">{currentTableData?.waiter}</span></div>
          <div className="flex justify-between"><span>PERSONAS:</span> <span className="font-bold">{currentTableData?.pax}</span></div>
          <div className="flex justify-between"><span>ID PEDIDO:</span> <span className="font-bold">{currentTableData?.orderId}</span></div>
        </div>

        <div className="border-b border-dashed border-black mb-4 pb-2">
          <p className="font-bold mb-2">ORDEN DE PRODUCCIÓN:</p>
          {currentOrder.filter(i => i.status === 'pending').map((item: any) => (
            <div key={item.tempId} className="flex justify-between mb-1 text-[11px]">
              <span>1x {item.name.toUpperCase()}</span>
              <span>${item.price.toLocaleString('es-CL')}</span>
            </div>
          ))}
        </div>

        <div className="text-center flex flex-col items-center gap-3">
          <p className="font-bold text-[8px] tracking-widest opacity-60">ESCANEÉ PARA COMPLETAR EN COCINA</p>
          {currentTableData?.orderId && (
            <QRCodeSVG 
              value={currentTableData.orderId} 
              size={140}
              level={"H"}
              includeMargin={true}
            />
          )}
          <p className="font-bold text-lg mt-2 border-t border-black pt-2 w-full">TOTAL: ${totalOrder.toLocaleString('es-CL')}</p>
        </div>
        
        <div className="mt-8 text-center opacity-40 text-[8px]">
          <p>*** SISTEMA DE GESTIÓN APEX ***</p>
        </div>
      </div>

      {/* ── MODAL MODIFICADORES ── */}
      <AnimatePresence>
        {modItem && (
          <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }} className="fixed inset-0 z-[500] flex items-end justify-center bg-black/95 backdrop-blur-xl">
            <motion.div initial={{ y:'100%' }} animate={{ y:0 }} exit={{ y:'100%' }} transition={{ type:'spring', damping:30 }}
              className="bg-[#0A0A0A] border border-white/10 p-6 md:p-10 w-full md:max-w-lg relative rounded-t-2xl"
            >
              <button onClick={() => setModItem(null)} className="absolute top-5 right-5 text-neutral-500"><X size={20}/></button>
              <p className="text-[9px] tracking-[0.5em] text-neutral-500 uppercase font-bold mb-0.5">Modificadores</p>
              <h3 className="font-serif italic text-2xl mb-1">{modItem.name}</h3>
              <p className="text-[9px] text-neutral-600 font-mono mb-5">${modItem.price.toLocaleString('es-CL')}</p>

              <div className="flex flex-wrap gap-2 mb-5">
                {MODS.map(m => (
                  <button key={m} onClick={() => setModSel(s => s.includes(m) ? s.filter(x=>x!==m) : [...s,m])}
                    className={`px-3 py-2 text-[9px] font-black uppercase border transition-all active:scale-95 ${
                      modSel.includes(m) ? 'bg-white text-black border-white' : 'border-white/10 text-white/40 hover:border-white/30'
                    }`}
                  >{m}</button>
                ))}
              </div>

              <input
                type="text" value={modNote} onChange={e => setModNote(e.target.value)}
                placeholder="Nota personalizada..."
                className="w-full bg-transparent border-b border-white/10 py-3 outline-none text-[11px] text-white placeholder-white/20 focus:border-white transition-colors mb-6"
              />

              <div className="flex gap-3">
                <button onClick={() => confirmModifier(true)}
                  className="flex-1 py-4 border border-white/10 text-[10px] font-black uppercase tracking-widest text-white/50 hover:bg-white/5 transition-all">
                  Sin modificar
                </button>
                <button onClick={() => confirmModifier(false)}
                  className="flex-1 py-4 bg-white text-black text-[10px] font-black uppercase tracking-widest active:scale-95 transition-all">
                  + Agregar
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <style jsx global>{`
        @media print {
          @page { margin: 0; size: auto; }
          body { background: white !important; color: black !important; }
          .print\:hidden { display: none !important; }
        }
      `}</style>
    </div>
  );
}

