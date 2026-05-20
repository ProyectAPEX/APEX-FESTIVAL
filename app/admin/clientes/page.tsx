"use client";
import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Link from 'next/link';
import { ArrowLeft, Plus, Phone, AlertCircle, Trash2, X, DollarSign, History } from 'lucide-react';

interface Cliente { id: string; nombre: string; telefono?: string; deuda: number; pagosTotales: number; comprasTotales: number; createdAt: number; ultimoMovimiento?: number }

export default function ClientesPage() {
  const [list, setList] = useState<Cliente[]>([]);
  const [search, setSearch] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [payTarget, setPayTarget] = useState<Cliente | null>(null);
  const [payMonto, setPayMonto] = useState('');

  const load = useCallback(async () => {
    const r = await fetch('/api/clientes', { cache: 'no-store' });
    if (r.ok) setList(await r.json());
  }, []);
  useEffect(() => { load(); }, [load]);

  const filtered = list.filter(c =>
    !search || c.nombre.toLowerCase().includes(search.toLowerCase()) || (c.telefono || '').includes(search)
  ).sort((a, b) => b.deuda - a.deuda);

  const totalDeuda = list.reduce((s, c) => s + c.deuda, 0);
  const conDeuda = list.filter(c => c.deuda > 0).length;

  const crear = async () => {
    if (!newName.trim()) return;
    await fetch('/api/clientes', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nombre: newName.trim(), telefono: newPhone.trim() }),
    });
    setNewName(''); setNewPhone(''); setShowNew(false);
    await load();
  };

  const cobrarDeuda = async () => {
    if (!payTarget) return;
    const monto = parseInt(payMonto) || 0;
    if (monto <= 0) return;
    await fetch('/api/clientes', {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: payTarget.id, pago: monto }),
    });
    setPayTarget(null); setPayMonto('');
    await load();
  };

  return (
    <div className="min-h-screen bg-[#050505] text-white" style={{ fontFamily: 'Inter, sans-serif' }}>
      <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;1,300&family=Inter:wght@100;300;400;600;800&display=swap" rel="stylesheet"/>
      <header className="fixed top-0 left-0 right-0 z-50 h-14 bg-black border-b border-white/5 flex items-center justify-between px-5">
        <div className="flex items-center gap-4">
          <Link href="/admin/caja" className="text-white/30 hover:text-white"><ArrowLeft size={18}/></Link>
          <h1 className="font-serif italic text-xl">Clientes / Fiado.</h1>
        </div>
        <button onClick={() => setShowNew(true)} className="flex items-center gap-2 px-4 py-2 bg-white text-black text-[9px] font-black uppercase tracking-widest hover:bg-neutral-200 active:scale-95">
          <Plus size={12}/> Nuevo
        </button>
      </header>

      <main className="pt-20 pb-12 px-4 md:px-12 max-w-5xl mx-auto">
        {/* KPIs */}
        <div className="grid grid-cols-3 gap-px border border-white/5 bg-white/[0.02] p-px mb-6">
          <div className="p-5 text-center bg-[#0a0a0a]">
            <p className="text-[8px] uppercase font-black text-neutral-500 tracking-widest mb-1">Clientes</p>
            <p className="font-serif italic text-3xl">{list.length}</p>
          </div>
          <div className="p-5 text-center bg-[#0a0a0a]">
            <p className="text-[8px] uppercase font-black text-amber-400 tracking-widest mb-1">Con deuda</p>
            <p className="font-serif italic text-3xl text-amber-400">{conDeuda}</p>
          </div>
          <div className={`p-5 text-center ${totalDeuda > 0 ? 'bg-amber-500/10' : 'bg-[#0a0a0a]'}`}>
            <p className={`text-[8px] uppercase font-black tracking-widest mb-1 ${totalDeuda > 0 ? 'text-amber-400' : 'text-neutral-500'}`}>Deuda total</p>
            <p className={`font-serif italic text-3xl ${totalDeuda > 0 ? 'text-amber-400' : ''}`}>${totalDeuda.toLocaleString('es-CL')}</p>
          </div>
        </div>

        {/* Búsqueda */}
        <div className="flex items-center gap-2 mb-4 border border-white/10 px-3 py-2 bg-white/[0.02]">
          <input type="text" value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Buscar por nombre o teléfono..."
            className="flex-1 bg-transparent outline-none text-[11px] text-white placeholder-white/20"/>
        </div>

        {/* Lista */}
        <div className="space-y-1">
          {filtered.length === 0 && <p className="text-center py-16 text-neutral-700 italic">Sin clientes registrados.</p>}
          {filtered.map(c => (
            <div key={c.id} className={`border p-4 flex items-center gap-4 ${c.deuda > 0 ? 'border-amber-500/30 bg-amber-500/[0.04]' : 'border-white/5 bg-white/[0.01]'}`}>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-[12px] font-bold text-white">{c.nombre}</p>
                  {c.telefono && <span className="text-[9px] text-neutral-500 flex items-center gap-1"><Phone size={9}/> {c.telefono}</span>}
                </div>
                <p className="text-[9px] text-neutral-600 mt-0.5">
                  Compras: ${c.comprasTotales.toLocaleString('es-CL')} · Pagos: ${c.pagosTotales.toLocaleString('es-CL')}
                  {c.ultimoMovimiento && ` · Últ. mov: ${new Date(c.ultimoMovimiento).toLocaleDateString('es-CL')}`}
                </p>
              </div>
              <div className="text-right shrink-0">
                <p className={`font-serif italic text-2xl ${c.deuda > 0 ? 'text-amber-400' : 'text-emerald-400'}`}>
                  ${c.deuda.toLocaleString('es-CL')}
                </p>
                <p className="text-[8px] uppercase text-neutral-600">{c.deuda > 0 ? 'Debe' : 'Al día'}</p>
              </div>
              {c.deuda > 0 && (
                <button onClick={() => { setPayTarget(c); setPayMonto(String(c.deuda)); }}
                  className="px-3 py-2 bg-emerald-500 text-black text-[9px] font-black uppercase tracking-widest hover:bg-emerald-400 active:scale-95">
                  Cobrar
                </button>
              )}
            </div>
          ))}
        </div>
      </main>

      {/* Modal nuevo */}
      <AnimatePresence>
        {showNew && (
          <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }} className="fixed inset-0 z-[200] flex items-center justify-center bg-black/95 backdrop-blur-xl p-6">
            <motion.div initial={{ y:30 }} animate={{ y:0 }} className="bg-[#0A0A0A] border border-white/10 w-full max-w-md p-8 relative">
              <button onClick={() => setShowNew(false)} className="absolute top-5 right-5 text-neutral-500"><X size={20}/></button>
              <h2 className="font-serif italic text-2xl mb-5">Nuevo cliente.</h2>
              <input type="text" placeholder="Nombre completo *" value={newName} onChange={e => setNewName(e.target.value)} autoFocus
                className="w-full bg-transparent border-b border-white/10 py-3 outline-none text-[13px] text-white mb-4"/>
              <input type="text" placeholder="Teléfono (opcional)" value={newPhone} onChange={e => setNewPhone(e.target.value)}
                className="w-full bg-transparent border-b border-white/10 py-3 outline-none text-[12px] text-white mb-6"/>
              <button onClick={crear} disabled={!newName.trim()}
                className="w-full py-3 bg-white text-black text-[10px] font-black uppercase tracking-widest disabled:opacity-30 active:scale-95">
                Crear Cliente
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal cobro deuda */}
      <AnimatePresence>
        {payTarget && (
          <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }} className="fixed inset-0 z-[200] flex items-center justify-center bg-black/95 backdrop-blur-xl p-6">
            <motion.div initial={{ y:30 }} animate={{ y:0 }} className="bg-[#0A0A0A] border border-emerald-500/30 w-full max-w-md p-8 relative">
              <button onClick={() => setPayTarget(null)} className="absolute top-5 right-5 text-neutral-500"><X size={20}/></button>
              <DollarSign size={24} className="text-emerald-400 mb-3"/>
              <h2 className="font-serif italic text-2xl mb-1">Cobrar deuda.</h2>
              <p className="text-[11px] text-neutral-500 mb-5">{payTarget.nombre} debe <span className="text-amber-400 font-bold">${payTarget.deuda.toLocaleString('es-CL')}</span></p>
              <label className="text-[9px] uppercase font-black text-neutral-500 tracking-widest block mb-1">Monto a cobrar</label>
              <input type="number" value={payMonto} onChange={e => setPayMonto(e.target.value)} autoFocus
                className="w-full bg-transparent border-b border-white/10 py-3 outline-none text-center font-serif text-3xl italic text-white mb-6"/>
              <div className="flex gap-2 mb-5">
                <button onClick={() => setPayMonto(String(payTarget.deuda))}
                  className="flex-1 py-2 text-[9px] font-black uppercase tracking-widest border border-white/10 text-white/50 hover:text-white">Pagar todo</button>
                <button onClick={() => setPayMonto(String(Math.round(payTarget.deuda / 2)))}
                  className="flex-1 py-2 text-[9px] font-black uppercase tracking-widest border border-white/10 text-white/50 hover:text-white">Mitad</button>
              </div>
              <button onClick={cobrarDeuda} disabled={!payMonto || parseInt(payMonto) <= 0}
                className="w-full py-3 bg-emerald-500 text-black text-[10px] font-black uppercase tracking-widest disabled:opacity-30 active:scale-95">
                Confirmar Pago
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
