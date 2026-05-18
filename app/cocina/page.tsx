"use client";
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChefHat, Bell, CheckCircle, Clock, Wifi, WifiOff, Volume2, VolumeX } from 'lucide-react';
import Link from 'next/link';

// ─── HELPERS ────────────────────────────────────────────────────────────────
function elapsed(startTime: number) {
  const m = Math.floor((Date.now() - startTime) / 60000);
  if (m < 1) return '< 1m';
  return `${m}m`;
}

function urgencyColor(startTime: number, status: string) {
  if (status === 'listo') return { card: 'border-emerald-500/60 bg-emerald-500/5', badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30', timer: 'text-emerald-400' };
  const m = Math.floor((Date.now() - startTime) / 60000);
  if (m >= 30) return { card: 'border-red-500/80 bg-red-500/5 animate-pulse', badge: 'bg-red-500/20 text-red-300 border-red-500/30', timer: 'text-red-400' };
  if (m >= 15) return { card: 'border-orange-400/60 bg-orange-400/5', badge: 'bg-orange-400/20 text-orange-300 border-orange-400/30', timer: 'text-orange-400' };
  return { card: 'border-white/10 bg-white/[0.02]', badge: 'bg-white/10 text-white/60 border-white/10', timer: 'text-white/50' };
}

// ─── SOUND ALERT ─────────────────────────────────────────────────────────────
function playBeep() {
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain); gain.connect(ctx.destination);
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.3, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.4);
  } catch { /**/ }
}

// ─── MAIN ─────────────────────────────────────────────────────────────────────
export default function CocinaPage() {
  const [tables, setTables] = useState<Record<string, any>>({});
  const [soundOn, setSoundOn] = useState(true);
  const [online, setOnline] = useState(true);
  const prevKeys = useRef<Set<string>>(new Set());
  const [now, setNow] = useState(Date.now());

  // Clock tick — updates timers every 30s
  useEffect(() => {
    const iv = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(iv);
  }, []);

  // Polling
  const fetchTables = useCallback(async () => {
    try {
      const res = await fetch('/api/tables', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      setOnline(true);

      // Detect NEW orders → beep
      const newKeys = new Set(Object.keys(data).filter(k => data[k]?.items?.length > 0));
      if (soundOn) {
        newKeys.forEach(k => {
          if (!prevKeys.current.has(k)) playBeep();
        });
      }
      prevKeys.current = newKeys;
      setTables(data);
    } catch {
      setOnline(false);
    }
  }, [soundOn]);

  useEffect(() => {
    fetchTables();
    const iv = setInterval(fetchTables, 1500);
    return () => clearInterval(iv);
  }, [fetchTables]);

  // Mark table as listo / back to cocinando
  const toggleStatus = async (tableNum: string) => {
    const t = tables[tableNum];
    if (!t) return;
    const newStatus = t.status === 'listo' ? 'cocinando' : 'listo';
    // Optimistic update
    setTables(prev => ({ ...prev, [tableNum]: { ...prev[tableNum], status: newStatus } }));
    try {
      await fetch('/api/tables', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: t.orderId, status: newStatus }),
      });
    } catch { /**/ }
  };

  const activeOrders = Object.entries(tables)
    .filter(([, t]) => t?.items?.length > 0)
    .sort((a, b) => (a[1].startTime || 0) - (b[1].startTime || 0)); // oldest first

  const pendingCount = activeOrders.filter(([, t]) => t.status !== 'listo').length;
  const listoCount   = activeOrders.filter(([, t]) => t.status === 'listo').length;

  return (
    <div className="min-h-screen bg-[#050505] text-white font-sans" style={{ fontFamily: 'Inter, sans-serif' }}>
      <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;1,300&family=Inter:wght@100;300;400;600;800&display=swap" rel="stylesheet"/>

      {/* ── HEADER ── */}
      <header className="fixed top-0 left-0 right-0 z-50 h-16 bg-black border-b border-white/5 flex items-center justify-between px-5">
        <div className="flex items-center gap-4">
          <Link href="/" className="flex items-center gap-2 mr-2">
            <div className="w-6 h-6 bg-white rounded-full flex items-center justify-center">
              <div className="w-1.5 h-1.5 bg-black rotate-45"/>
            </div>
          </Link>
          <ChefHat size={18} className="text-orange-400"/>
          <h1 className="font-serif italic text-xl tracking-tighter">Cocina.</h1>
          <div className="flex items-center gap-2 ml-2">
            <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-[8px] font-black uppercase tracking-widest rounded-full border ${online ? 'border-emerald-500/30 text-emerald-400 bg-emerald-500/10' : 'border-red-500/30 text-red-400 bg-red-500/10'}`}>
              {online ? <Wifi size={8}/> : <WifiOff size={8}/>}
              {online ? 'Live' : 'Offline'}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-4 text-[9px] font-black uppercase tracking-widest text-neutral-500">
            <span><span className="text-orange-400 text-base font-serif italic">{pendingCount}</span> pendientes</span>
            <span><span className="text-emerald-400 text-base font-serif italic">{listoCount}</span> listos</span>
          </div>
          <button onClick={() => setSoundOn(s => !s)} className={`p-2 rounded-sm border transition-all ${soundOn ? 'border-white/10 text-white/40 hover:text-white' : 'border-white/5 text-white/20'}`}>
            {soundOn ? <Volume2 size={16}/> : <VolumeX size={16}/>}
          </button>
        </div>
      </header>

      {/* ── GRID ── */}
      <main className="pt-20 pb-8 px-4 md:px-8 max-w-[1400px] mx-auto">
        {activeOrders.length === 0 && (
          <div className="flex flex-col items-center justify-center min-h-[60vh] gap-6 opacity-20">
            <ChefHat size={64} strokeWidth={1}/>
            <p className="font-serif italic text-3xl">Sin pedidos activos.</p>
            <p className="text-[10px] uppercase tracking-widest font-bold">Esperando comandas...</p>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          <AnimatePresence>
            {activeOrders.map(([num, t]) => {
              const colors = urgencyColor(t.startTime || now, t.status);
              const isListo = t.status === 'listo';
              return (
                <motion.div
                  key={num}
                  layout
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  transition={{ type: 'spring', damping: 25 }}
                  className={`border rounded-sm overflow-hidden flex flex-col transition-colors duration-700 ${colors.card}`}
                >
                  {/* Card header */}
                  <div className="flex items-start justify-between p-4 border-b border-white/5">
                    <div>
                      <div className="flex items-baseline gap-2">
                        <span className="text-[9px] uppercase font-black text-neutral-500 tracking-widest">Mesa</span>
                        <span className="font-serif italic text-4xl leading-none">{num}</span>
                      </div>
                      <p className="text-[9px] text-neutral-600 uppercase font-bold mt-1 tracking-wider">{t.waiter || 'Admin'}</p>
                      <p className="text-[8px] text-neutral-700 font-mono mt-0.5">{t.orderId}</p>
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      <span className={`flex items-center gap-1 px-2 py-1 border text-[8px] font-black uppercase rounded-sm ${colors.badge}`}>
                        {isListo ? <CheckCircle size={9}/> : <Clock size={9}/>}
                        {isListo ? 'Listo' : 'Cocinando'}
                      </span>
                      <span className={`flex items-center gap-1 text-[9px] font-bold ${colors.timer}`}>
                        <Clock size={9}/> {elapsed(t.startTime || now)}
                      </span>
                    </div>
                  </div>

                  {/* Items */}
                  <div className="flex-1 p-4 space-y-2 min-h-0">
                    {(t.items || []).map((item: any, i: number) => (
                      <div key={i} className={`flex justify-between items-center py-1.5 border-b border-white/[0.04] last:border-0 ${isListo ? 'opacity-50' : ''}`}>
                        <span className="text-[11px] font-light text-white">{item.name}</span>
                        <span className="text-[9px] text-neutral-600 font-mono ml-2 shrink-0">{item.sub || ''}</span>
                      </div>
                    ))}
                  </div>

                  {/* Action */}
                  <div className="p-4 border-t border-white/5">
                    <button
                      onClick={() => toggleStatus(num)}
                      className={`w-full py-3.5 text-[10px] font-black uppercase tracking-widest transition-all active:scale-95 rounded-sm ${
                        isListo
                          ? 'bg-white/5 text-white/40 hover:bg-white/10 border border-white/10'
                          : 'bg-emerald-500 text-black hover:bg-emerald-400'
                      }`}
                    >
                      {isListo ? '↩ Volver a Cocina' : '✓ Marcar Listo'}
                    </button>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      </main>

      <div className="fixed inset-0 pointer-events-none opacity-[0.03] z-[-1] bg-[url('https://grainy-gradients.vercel.app/noise.svg')]"/>
    </div>
  );
}
