"use client";
import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { Wifi, WifiOff, Clock, ChefHat } from 'lucide-react';
import { findMenuItem, stationOf, STATIONS, Station } from '@/lib/menu';

// Pantalla TV — pensada para colgar en cocina. Letra grande, alto contraste.
// Cards autoescalables según cantidad de mesas activas.

function elapsed(start: number) {
  const m = Math.floor((Date.now() - start) / 60000);
  if (m < 1) return '<1m';
  return `${m}m`;
}

export default function CocinaTVPage() {
  const [tables, setTables] = useState<Record<string, any>>({});
  const [online, setOnline] = useState(true);
  const [now, setNow] = useState(Date.now());
  const [activeStation, setActiveStation] = useState<Station | 'all'>('all');

  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(tick);
  }, []);

  const fetchTables = useCallback(async () => {
    try {
      const r = await fetch('/api/tables', { cache: 'no-store' });
      if (r.ok) { setTables(await r.json()); setOnline(true); }
    } catch { setOnline(false); }
  }, []);

  useEffect(() => {
    fetchTables();
    const iv = setInterval(fetchTables, 1500);
    return () => clearInterval(iv);
  }, [fetchTables]);

  useEffect(() => {
    try {
      const st = localStorage.getItem('apex_tv_station');
      if (st) setActiveStation(st as any);
    } catch { /**/ }
  }, []);
  useEffect(() => { try { localStorage.setItem('apex_tv_station', activeStation); } catch { /**/ } }, [activeStation]);

  const orders = useMemo(() => {
    const all = Object.entries(tables).filter(([, t]: any) =>
      Array.isArray(t?.items) && t.items.some((i: any) => i.status === 'sent') && t.status !== 'entregado'
    );
    if (activeStation === 'all') {
      return all.sort((a: any, b: any) => (a[1].startTime || 0) - (b[1].startTime || 0));
    }
    return all
      .map(([num, t]: any) => {
        const stationItems = (t.items || []).filter((it: any) => {
          if (it.status !== 'sent') return false;
          const mi = findMenuItem(it.id);
          if (!mi) return activeStation === 'cocina';
          return stationOf(mi) === activeStation;
        });
        return [num, { ...t, items: stationItems }] as [string, any];
      })
      .filter(([, t]: any) => t.items.length > 0)
      .sort((a: any, b: any) => (a[1].startTime || 0) - (b[1].startTime || 0));
  }, [tables, activeStation]);

  // Auto-tamaño de cards según cantidad
  const cols = orders.length <= 2 ? 1 : orders.length <= 4 ? 2 : orders.length <= 9 ? 3 : 4;
  const colsClass = cols === 1 ? 'grid-cols-1' : cols === 2 ? 'grid-cols-2' : cols === 3 ? 'grid-cols-3' : 'grid-cols-4';

  return (
    <div className="fixed inset-0 bg-black text-white overflow-hidden flex flex-col" style={{ fontFamily: 'Inter, sans-serif' }}>
      <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;1,300&family=Inter:wght@100;300;400;600;800&display=swap" rel="stylesheet"/>

      {/* Header */}
      <header className="h-16 bg-black/90 border-b border-white/10 flex items-center justify-between px-6 shrink-0">
        <div className="flex items-center gap-4">
          <ChefHat size={28} className="text-orange-400"/>
          <h1 className="font-serif italic text-3xl tracking-tighter">Cocina TV.</h1>
          <span className={`inline-flex items-center gap-2 px-3 py-1 text-[11px] font-black uppercase tracking-widest border ${online ? 'border-emerald-500/40 text-emerald-400 bg-emerald-500/10' : 'border-red-500/40 text-red-400 bg-red-500/10'}`}>
            {online ? <Wifi size={12}/> : <WifiOff size={12}/>}
            {online ? 'Live' : 'Offline'}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setActiveStation('all')}
            className={`px-4 py-2 text-[10px] font-black uppercase tracking-widest ${activeStation === 'all' ? 'bg-white text-black' : 'border border-white/10 text-white/40'}`}>
            Todas
          </button>
          {STATIONS.map(s => (
            <button key={s.id} onClick={() => setActiveStation(s.id)}
              className={`px-4 py-2 text-[10px] font-black uppercase tracking-widest flex items-center gap-2 ${activeStation === s.id ? 'bg-white text-black' : 'border border-white/10 text-white/40'}`}>
              <span>{s.icon}</span>{s.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-6 text-[12px] font-black uppercase tracking-widest text-neutral-400">
          <span><span className="text-orange-400 text-3xl font-serif italic">{orders.length}</span> activas</span>
          <span suppressHydrationWarning className="font-mono">{new Date().toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' })}</span>
        </div>
      </header>

      <main className="flex-1 p-4 overflow-hidden">
        {orders.length === 0 && (
          <div className="h-full flex flex-col items-center justify-center gap-8 opacity-30">
            <ChefHat size={120} strokeWidth={1}/>
            <p className="font-serif italic text-6xl">Sin pedidos activos.</p>
            <p className="text-lg uppercase tracking-[0.5em] font-bold">Esperando comandas…</p>
          </div>
        )}

        <div className={`grid ${colsClass} gap-4 h-full auto-rows-fr`}>
          {orders.map(([num, t]: any, idx) => {
            const start = t.startTime || now;
            const m = Math.floor((now - start) / 60000);
            const isReady = t.status === 'listo';
            const tier = isReady ? 'ready' : m >= 25 ? 'critical' : m >= 12 ? 'warn' : 'fresh';
            const colors = {
              ready:    { card: 'bg-emerald-500/15 border-emerald-500', title: 'text-emerald-300', timer: 'text-emerald-400' },
              critical: { card: 'bg-red-500/20 border-red-500 animate-pulse', title: 'text-red-300', timer: 'text-red-400' },
              warn:     { card: 'bg-orange-400/15 border-orange-400', title: 'text-orange-300', timer: 'text-orange-400' },
              fresh:    { card: 'bg-white/[0.03] border-white/15', title: 'text-white', timer: 'text-white/70' },
            }[tier];

            // Tamaño del nombre según cantidad de cards
            const titleSize = cols === 1 ? 'text-7xl' : cols === 2 ? 'text-5xl' : cols === 3 ? 'text-4xl' : 'text-3xl';
            const itemSize  = cols === 1 ? 'text-3xl' : cols === 2 ? 'text-2xl' : cols === 3 ? 'text-xl'  : 'text-lg';

            return (
              <div key={num} className={`border-2 p-5 flex flex-col h-full overflow-hidden ${colors.card}`}>
                <div className="flex items-baseline justify-between mb-3 gap-2">
                  <div className="min-w-0 flex-1">
                    {t.tipoPedido === 'llevar' && (
                      <p className="text-[12px] uppercase font-black bg-emerald-500/30 text-emerald-200 px-3 py-1 mb-2 inline-block border border-emerald-500">🥡 PARA LLEVAR</p>
                    )}
                    {t.tipoPedido === 'delivery' && (
                      <p className="text-[12px] uppercase font-black bg-blue-500/30 text-blue-200 px-3 py-1 mb-2 inline-block border border-blue-500">🛵 DELIVERY</p>
                    )}
                    {(!t.tipoPedido || t.tipoPedido === 'salon') ? (
                      <>
                        <p className="text-[10px] uppercase font-black tracking-[0.4em] text-neutral-500">Mesa</p>
                        <p className={`font-serif italic leading-none ${titleSize} ${colors.title}`}>{num}</p>
                      </>
                    ) : (
                      <p className={`font-serif italic leading-tight ${titleSize} ${colors.title}`}>
                        {t.clienteNombre || `#${String(num).slice(-4)}`}
                      </p>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    <p className={`flex items-center gap-2 font-black uppercase tracking-widest ${colors.timer} text-2xl`}>
                      <Clock size={20}/> {elapsed(start)}
                    </p>
                    <p className="text-[10px] text-neutral-500 uppercase tracking-widest mt-1">{t.waiter || 'Admin'}</p>
                    {isReady && <p className="text-[10px] text-emerald-400 uppercase tracking-widest mt-1 font-black">✓ LISTO</p>}
                    {tier === 'critical' && <p className="text-[10px] text-red-400 uppercase tracking-widest mt-1 font-black">⚠ URGENTE</p>}
                  </div>
                </div>
                {t.notasCliente && (
                  <div className="mb-2 px-3 py-2 bg-yellow-500/30 border-2 border-yellow-500 text-yellow-100 text-base uppercase tracking-widest font-black animate-pulse">
                    ⚠ {t.notasCliente}
                  </div>
                )}
                <div className="flex-1 overflow-y-auto space-y-2 border-t border-white/10 pt-3">
                  {(t.items || []).filter((it: any) => it.status === 'sent').map((it: any, i: number) => (
                    <div key={i} className={`${itemSize} font-light text-white flex flex-col leading-tight`}>
                      <span>• {it.name}</span>
                      {it.nota && <span className="text-orange-300 text-sm font-bold pl-4 -mt-0.5">→ {it.nota}</span>}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </main>

      <style jsx global>{`
        body { background: black; overflow: hidden; cursor: none; }
        @media (prefers-color-scheme: dark) { body { background: black; } }
      `}</style>
    </div>
  );
}
