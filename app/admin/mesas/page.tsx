"use client";
import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { ArrowLeft, Plus, Trash2, Save, X } from 'lucide-react';

interface Mesa { id: string; label: string; zona: string; pax: number; orden: number }

const ZONAS_DEFAULT = ['Salón', 'Terraza', 'Barra', 'VIP', 'Patio'];

export default function MesasPage() {
  const [mesas, setMesas] = useState<Mesa[]>([]);
  const [loading, setLoading] = useState(true);
  const [saved, setSaved] = useState(false);
  const [zonaFilter, setZonaFilter] = useState<string>('Todas');

  const load = useCallback(async () => {
    const r = await fetch('/api/mesas-config', { cache: 'no-store' });
    if (r.ok) setMesas(await r.json());
    setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);

  const save = async () => {
    const res = await fetch('/api/mesas-config', {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(mesas),
    });
    if (res.ok) { setSaved(true); setTimeout(() => setSaved(false), 2000); }
  };

  const add = () => {
    const nuevoId = String((Math.max(0, ...mesas.map(m => parseInt(m.id) || 0))) + 1);
    setMesas(ms => [...ms, { id: nuevoId, label: nuevoId, zona: 'Salón', pax: 4, orden: ms.length }]);
  };

  const update = (idx: number, patch: Partial<Mesa>) => {
    setMesas(ms => ms.map((m, i) => i === idx ? { ...m, ...patch } : m));
  };

  const del = (idx: number) => {
    if (!confirm('¿Eliminar esta mesa? No afecta tickets ya cobrados.')) return;
    setMesas(ms => ms.filter((_, i) => i !== idx));
  };

  const zonas = Array.from(new Set(mesas.map(m => m.zona))).sort();
  const filtered = zonaFilter === 'Todas' ? mesas : mesas.filter(m => m.zona === zonaFilter);

  if (loading) return (
    <div className="min-h-screen bg-[#050505] flex items-center justify-center text-white">
      <p className="font-serif italic text-2xl animate-pulse">Cargando plano…</p>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#050505] text-white" style={{ fontFamily: 'Inter, sans-serif' }}>
      <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;1,300&family=Inter:wght@100;300;400;600;800&display=swap" rel="stylesheet"/>
      <header className="fixed top-0 left-0 right-0 z-50 h-14 bg-black border-b border-white/5 flex items-center justify-between px-5">
        <div className="flex items-center gap-4">
          <Link href="/admin/caja" className="text-white/30 hover:text-white"><ArrowLeft size={18}/></Link>
          <h1 className="font-serif italic text-xl">Plano de Mesas.</h1>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={add} className="flex items-center gap-2 px-3 py-2 border border-white/10 text-[9px] font-black uppercase tracking-widest hover:bg-white/5">
            <Plus size={12}/> Mesa
          </button>
          <button onClick={save}
            className={`flex items-center gap-2 px-4 py-2 text-[9px] font-black uppercase tracking-widest active:scale-95 ${saved ? 'bg-emerald-500 text-black' : 'bg-white text-black'}`}>
            <Save size={12}/> {saved ? '✓ Guardado' : 'Guardar'}
          </button>
        </div>
      </header>

      <main className="pt-20 pb-12 px-4 md:px-12 max-w-6xl mx-auto">
        {/* Filtro de zona */}
        <div className="flex gap-1 mb-6 overflow-x-auto">
          {['Todas', ...zonas].map(z => (
            <button key={z} onClick={() => setZonaFilter(z)}
              className={`shrink-0 px-3 py-2 text-[9px] font-black uppercase tracking-widest border transition-all ${zonaFilter === z ? 'bg-white text-black border-white' : 'border-white/10 text-white/40'}`}>
              {z} {z !== 'Todas' && <span className="text-white/40">({mesas.filter(m => m.zona === z).length})</span>}
            </button>
          ))}
        </div>

        <p className="text-[10px] text-neutral-500 uppercase tracking-widest mb-3 font-bold">
          {filtered.length} mesa{filtered.length !== 1 ? 's' : ''} · Cap. total {filtered.reduce((s, m) => s + m.pax, 0)} pax
        </p>

        <div className="space-y-1">
          {filtered.map((m, originalIdx) => {
            const idx = mesas.findIndex(x => x.id === m.id);
            return (
              <div key={m.id} className="flex items-center gap-2 border border-white/[0.05] bg-white/[0.01] p-3">
                <input type="text" value={m.id}
                  onChange={e => update(idx, { id: e.target.value.replace(/[^a-zA-Z0-9-]/g, '') })}
                  placeholder="ID"
                  className="w-16 bg-transparent border-b border-white/10 py-1 outline-none text-center font-mono text-white text-[12px]"/>
                <input type="text" value={m.label}
                  onChange={e => update(idx, { label: e.target.value })}
                  placeholder="Etiqueta"
                  className="flex-1 bg-transparent border-b border-white/10 py-1 outline-none text-white text-[12px]"/>
                <select value={m.zona}
                  onChange={e => update(idx, { zona: e.target.value })}
                  className="bg-black border border-white/10 px-2 py-1 text-[10px] text-white">
                  {[...new Set([...ZONAS_DEFAULT, ...zonas, m.zona])].map(z => <option key={z} value={z}>{z}</option>)}
                </select>
                <div className="flex items-center gap-1">
                  <span className="text-[9px] text-neutral-500">Pax</span>
                  <input type="number" min="1" value={m.pax}
                    onChange={e => update(idx, { pax: parseInt(e.target.value) || 1 })}
                    className="w-12 bg-transparent border-b border-white/10 py-1 outline-none text-center font-mono text-white text-[12px]"/>
                </div>
                <button onClick={() => del(idx)} className="text-red-900 hover:text-red-400 p-2">
                  <Trash2 size={14}/>
                </button>
              </div>
            );
          })}
        </div>

        <p className="text-[9px] text-neutral-600 mt-6">
          Los IDs deben ser únicos. Cambios solo se aplican al hacer "Guardar".
        </p>
      </main>
    </div>
  );
}
