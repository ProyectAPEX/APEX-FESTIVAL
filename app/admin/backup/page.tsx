"use client";
import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { ArrowLeft, Download, Trash2, RefreshCw, Database, Clock, ShieldCheck } from 'lucide-react';

interface Item { name: string; size: number; createdAt: number; auto: boolean }

export default function BackupPage() {
  const [items, setItems] = useState<Item[]>([]);
  const [lastAuto, setLastAuto] = useState(0);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const r = await fetch('/api/backup', { cache: 'no-store' });
    if (r.ok) { const d = await r.json(); setItems(d.items || []); setLastAuto(d.lastAuto || 0); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const crear = async () => {
    setBusy(true);
    await fetch('/api/backup', { method: 'POST' });
    await load();
    setBusy(false);
  };

  const descargar = (name: string) => {
    window.open(`/api/backup?download=${encodeURIComponent(name)}`, '_blank');
  };

  const eliminar = async (name: string) => {
    if (!confirm(`¿Eliminar backup "${name}"?`)) return;
    await fetch(`/api/backup?name=${encodeURIComponent(name)}`, { method: 'DELETE' });
    await load();
  };

  const descargarLatest = () => {
    window.open('/api/backup?get=latest', '_blank');
  };

  const fmtSize = (b: number) => {
    if (b > 1024 * 1024) return `${(b / 1024 / 1024).toFixed(1)} MB`;
    if (b > 1024) return `${(b / 1024).toFixed(0)} KB`;
    return `${b} B`;
  };

  const fmtDate = (ts: number) => new Date(ts).toLocaleString('es-CL', {
    day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit',
  });

  return (
    <div className="min-h-screen bg-[#050505] text-white" style={{ fontFamily: 'Inter, sans-serif' }}>
      <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;1,300&family=Inter:wght@100;300;400;600;800&display=swap" rel="stylesheet"/>
      <header className="fixed top-0 left-0 right-0 z-50 h-14 bg-black border-b border-white/5 flex items-center justify-between px-5">
        <div className="flex items-center gap-4">
          <Link href="/admin/caja" className="text-white/30 hover:text-white"><ArrowLeft size={18}/></Link>
          <ShieldCheck size={16} className="text-emerald-400"/>
          <h1 className="font-serif italic text-xl">Respaldos.</h1>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={load} className="p-2 border border-white/10 text-white/40 hover:text-white"><RefreshCw size={14}/></button>
          <button onClick={descargarLatest}
            className="flex items-center gap-2 px-3 py-2 border border-white/10 text-[9px] font-black uppercase tracking-widest hover:bg-white/5">
            <Download size={12}/> Snapshot ahora
          </button>
          <button onClick={crear} disabled={busy}
            className="flex items-center gap-2 px-4 py-2 bg-white text-black text-[9px] font-black uppercase tracking-widest active:scale-95 disabled:opacity-30">
            <Database size={12}/> {busy ? 'Creando...' : 'Nuevo Backup'}
          </button>
        </div>
      </header>

      <main className="pt-20 pb-12 px-4 md:px-12 max-w-4xl mx-auto">
        {/* Estado */}
        <div className="grid grid-cols-3 gap-px border border-white/5 bg-white/[0.02] p-px mb-6">
          <div className="p-4 text-center bg-[#0a0a0a]">
            <p className="text-[8px] uppercase font-black text-neutral-500 tracking-widest">Backups</p>
            <p className="font-serif italic text-3xl">{items.length}</p>
          </div>
          <div className="p-4 text-center bg-[#0a0a0a]">
            <p className="text-[8px] uppercase font-black text-emerald-400 tracking-widest">Auto</p>
            <p className="font-serif italic text-3xl text-emerald-400">{items.filter(i => i.auto).length}</p>
            <p className="text-[8px] text-neutral-600 mt-0.5">cada 6h</p>
          </div>
          <div className="p-4 text-center bg-[#0a0a0a]">
            <p className="text-[8px] uppercase font-black text-neutral-500 tracking-widest">Último auto</p>
            <p className="text-[12px] font-mono">{lastAuto > 0 ? fmtDate(lastAuto) : '—'}</p>
          </div>
        </div>

        <p className="text-[10px] text-neutral-500 leading-relaxed mb-6">
          El sistema crea respaldos automáticamente cada 6 horas. Los más antiguos (más de 30 días, manteniendo mínimo 10 recientes) se eliminan solos.
          También puedes descargar un snapshot del estado actual en cualquier momento.
        </p>

        {/* Lista */}
        <div className="space-y-1">
          {items.length === 0 && <p className="text-center py-12 text-neutral-700 italic">Sin backups aún. Crea el primero.</p>}
          {items.map(it => (
            <div key={it.name} className="flex items-center gap-3 p-3 border border-white/5 bg-white/[0.01]">
              <Clock size={12} className={it.auto ? 'text-emerald-400' : 'text-white/40'}/>
              <div className="flex-1 min-w-0">
                <p className="text-[12px] font-mono text-white truncate">{it.name}</p>
                <p className="text-[9px] text-neutral-500">
                  {fmtDate(it.createdAt)} · {fmtSize(it.size)} {it.auto && <span className="text-emerald-400">· auto</span>}
                </p>
              </div>
              <button onClick={() => descargar(it.name)}
                className="px-3 py-1.5 text-[9px] font-black uppercase tracking-widest border border-white/10 hover:bg-white/5">
                <Download size={11}/>
              </button>
              <button onClick={() => eliminar(it.name)}
                className="p-2 text-red-900 hover:text-red-400">
                <Trash2 size={13}/>
              </button>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
