"use client";
import React, { useEffect, useState } from 'react';
import { AlertTriangle, X, ChevronUp } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { usePathname } from 'next/navigation';

interface Product {
  id: string; nombre: string; unidad: string;
  stockActual: number; stockMinimo: number;
}

// Alerta de stock crítico — chip compacto en esquina inferior derecha.
// Expandible al hacer click, descartable individualmente.
// No tapa el header ni los botones de acción de cada página.
export default function StockAlertBanner() {
  const pathname = usePathname() || '/';
  const [criticos, setCriticos] = useState<Product[]>([]);
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);
  const [collapsedGlobal, setCollapsedGlobal] = useState(true);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    try {
      const d = sessionStorage.getItem('apex_stock_dismissed');
      if (d) setDismissedIds(JSON.parse(d));
      // Recordar si el usuario eligió "colapsar" en esta sesión
      const c = sessionStorage.getItem('apex_stock_collapsed');
      if (c !== null) setCollapsedGlobal(c === '1');
    } catch { /**/ }
  }, []);

  useEffect(() => {
    // No mostrar en garzones, landing ni offline
    if (pathname === '/' || pathname.startsWith('/garzones') || pathname === '/offline') {
      setHidden(true);
      return;
    }
    setHidden(false);
    const load = async () => {
      try {
        const r = await fetch('/api/inventory/products', { cache: 'no-store' });
        if (!r.ok) return;
        const list = await r.json() as Product[];
        const crit = list.filter(p => p.stockActual <= p.stockMinimo);
        setCriticos(crit);
      } catch { /**/ }
    };
    load();
    const iv = setInterval(load, 20000);
    return () => clearInterval(iv);
  }, [pathname]);

  const visibles = criticos.filter(c => !dismissedIds.includes(c.id));
  if (hidden || visibles.length === 0) return null;

  const dismiss = (id: string) => {
    const next = [...dismissedIds, id];
    setDismissedIds(next);
    try { sessionStorage.setItem('apex_stock_dismissed', JSON.stringify(next)); } catch { /**/ }
  };

  const setCollapsed = (v: boolean) => {
    setCollapsedGlobal(v);
    try { sessionStorage.setItem('apex_stock_collapsed', v ? '1' : '0'); } catch { /**/ }
  };

  const sinStock = visibles.filter(c => c.stockActual <= 0);
  const isCrit = sinStock.length > 0;
  const accent = isCrit ? 'red' : 'orange';

  return (
    <AnimatePresence>
      {collapsedGlobal ? (
        // ─── CHIP COMPACTO ────────────────────────────────────────────────
        <motion.button
          key="chip"
          initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }}
          onClick={() => setCollapsed(false)}
          className={`fixed bottom-4 right-4 z-[80] pointer-events-auto group
            flex items-center gap-2 px-3 py-2 backdrop-blur-xl border shadow-2xl
            transition-all active:scale-95 hover:scale-105
            ${isCrit ? 'border-red-500/40 bg-red-500/15 hover:bg-red-500/25' : 'border-orange-400/40 bg-orange-400/15 hover:bg-orange-400/25'}`}
          style={{ borderRadius: 2 }}
        >
          <motion.div
            animate={{ rotate: [0, -10, 10, -10, 0] }}
            transition={{ duration: 1.4, repeat: Infinity, repeatDelay: 4 }}
          >
            <AlertTriangle size={14} className={isCrit ? 'text-red-400' : 'text-orange-400'}/>
          </motion.div>
          <span className={`text-[10px] font-black uppercase tracking-widest ${isCrit ? 'text-red-300' : 'text-orange-300'}`}>
            {visibles.length} {isCrit ? 'sin stock' : 'bajo stock'}
          </span>
          <ChevronUp size={11} className={`opacity-50 group-hover:opacity-100 transition-opacity ${isCrit ? 'text-red-400' : 'text-orange-400'}`}/>
        </motion.button>
      ) : (
        // ─── PANEL EXPANDIDO ─────────────────────────────────────────────
        <motion.div
          key="panel"
          initial={{ opacity: 0, y: 20, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 20, scale: 0.95 }}
          transition={{ type: 'spring', damping: 24 }}
          className="fixed bottom-4 right-4 z-[80] max-w-xs w-[calc(100vw-2rem)] sm:w-80 pointer-events-auto"
        >
          <div className={`border ${isCrit ? 'border-red-500/40 bg-red-500/10' : 'border-orange-400/40 bg-orange-400/10'} backdrop-blur-xl shadow-2xl`}>
            {/* Header */}
            <div className="flex items-center gap-2 px-3 py-2 border-b border-white/5">
              <AlertTriangle size={14} className={`${accent === 'red' ? 'text-red-400' : 'text-orange-400'} shrink-0`}/>
              <div className="flex-1 min-w-0">
                <p className={`text-[10px] font-black uppercase tracking-widest ${isCrit ? 'text-red-300' : 'text-orange-300'} truncate`}>
                  {isCrit ? `${sinStock.length} sin stock` : `${visibles.length} bajo stock`}
                </p>
                <p className="text-[8px] text-white/50 truncate">Revisar inventario</p>
              </div>
              <button
                onClick={() => setCollapsed(true)}
                title="Minimizar"
                className="text-white/40 hover:text-white p-1 transition-colors"
              >
                <X size={13}/>
              </button>
            </div>

            {/* Lista */}
            <div className="max-h-56 overflow-y-auto p-2 space-y-1">
              {visibles.slice(0, 8).map(c => (
                <div key={c.id} className="flex items-center justify-between gap-2 py-1.5 px-2 bg-black/30 text-[10px] rounded-[2px]">
                  <div className="min-w-0 flex-1">
                    <p className="text-white truncate text-[11px]">{c.nombre}</p>
                    <p className={`text-[9px] ${c.stockActual <= 0 ? 'text-red-300' : 'text-orange-300'}`}>
                      {c.stockActual} / mín {c.stockMinimo} {c.unidad}
                    </p>
                  </div>
                  <button
                    onClick={() => dismiss(c.id)}
                    title="Ocultar este producto"
                    className="text-white/30 hover:text-white p-1 shrink-0 transition-colors"
                  >
                    <X size={11}/>
                  </button>
                </div>
              ))}
              {visibles.length > 8 && (
                <p className="text-[9px] text-neutral-400 italic text-center pt-1">+ {visibles.length - 8} más</p>
              )}
            </div>

            {/* Footer: acciones */}
            <div className="flex items-center justify-between gap-2 px-3 py-2 border-t border-white/5 text-[8px] uppercase tracking-widest font-bold">
              <button
                onClick={() => {
                  // descartar todos en esta sesión
                  const all = visibles.map(v => v.id);
                  const next = [...new Set([...dismissedIds, ...all])];
                  setDismissedIds(next);
                  try { sessionStorage.setItem('apex_stock_dismissed', JSON.stringify(next)); } catch { /**/ }
                }}
                className="text-white/40 hover:text-white transition-colors"
              >
                Ocultar todo
              </button>
              <button
                onClick={() => setCollapsed(true)}
                className={`${isCrit ? 'text-red-400' : 'text-orange-400'} hover:underline`}
              >
                Minimizar
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
