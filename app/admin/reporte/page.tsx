"use client";
import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { ArrowLeft, Download, Printer } from 'lucide-react';

// ─── TIPOS ───────────────────────────────────────────────────────────────────
interface HistEntry {
  id: number; fecha: string; hora?: string; mesa?: string|number;
  waiter?: string; orderId?: string; subtotal?: number; tip?: number;
  total: number; metodoPago?: string; propinaPct?: number;
  items?: { name: string; price: number; nota?: string }[];
  split?: { metodo: string; monto: string }[];
}

// ─── HELPERS ─────────────────────────────────────────────────────────────────
const fmt = (n: number) => `$${Math.round(n).toLocaleString('es-CL')}`;

function groupBy<T>(arr: T[], key: (x: T) => string): Record<string, T[]> {
  return arr.reduce((acc, x) => { const k = key(x); (acc[k] ??= []).push(x); return acc; }, {} as Record<string, T[]>);
}

// ─── MAIN ─────────────────────────────────────────────────────────────────────
export default function ReportePage() {
  const [hist, setHist] = useState<HistEntry[]>([]);
  const [filtro, setFiltro] = useState<'hoy'|'semana'|'mes'|'todo'>('hoy');
  const [loading, setLoading] = useState(true);
  const printRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch('/api/history', { cache: 'no-store' })
      .then(r => r.json()).then(setHist).finally(() => setLoading(false));
  }, []);

  // Filtrar
  const hoy      = new Date().toLocaleDateString('es-CL');
  const hace7    = new Date(Date.now() - 7*24*60*60*1000).toLocaleDateString('es-CL');
  const hace30   = new Date(Date.now() - 30*24*60*60*1000).toLocaleDateString('es-CL');

  const data = hist.filter(h => {
    if (filtro === 'hoy')    return h.fecha === hoy;
    if (filtro === 'semana') return h.fecha >= hace7;
    if (filtro === 'mes')    return h.fecha >= hace30;
    return true;
  });

  // Métricas
  const totalNeto    = data.reduce((s, h) => s + (h.subtotal ?? h.total), 0);
  const totalPropina = data.reduce((s, h) => s + (h.tip ?? 0), 0);
  const totalBruto   = data.reduce((s, h) => s + h.total, 0);
  const ticketProm   = data.length > 0 ? totalBruto / data.length : 0;

  const porMetodo: Record<string, number> = {};
  data.forEach(h => {
    if (h.metodoPago === 'dividido' && h.split) {
      h.split.forEach(p => { porMetodo[p.metodo] = (porMetodo[p.metodo]||0) + (parseInt(p.monto)||0); });
    } else {
      const m = h.metodoPago || 'sin_datos';
      porMetodo[m] = (porMetodo[m]||0) + h.total;
    }
  });

  const porGarzon: Record<string, { total: number; mesas: number }> = {};
  data.forEach(h => {
    const g = h.waiter || 'Admin';
    porGarzon[g] ??= { total: 0, mesas: 0 };
    porGarzon[g].total += h.total;
    porGarzon[g].mesas += 1;
  });

  const porDia = groupBy(data, h => h.fecha);
  const diasOrdenados = Object.keys(porDia).sort((a,b)=>b.localeCompare(a));

  const labelMetodo = (m: string) =>
    m==='efectivo' ? '💵 Efectivo' : m==='tarjeta' ? '💳 Tarjeta' : m==='transferencia' ? '📲 Transferencia' : m;

  const handlePrint = () => window.print();

  if (loading) return (
    <div className="min-h-screen bg-[#050505] flex items-center justify-center text-white">
      <p className="font-serif italic text-3xl animate-pulse">Cargando reporte...</p>
    </div>
  );

  return (
    <>
      {/* ── PANTALLA (no imprimible) ── */}
      <div className="min-h-screen bg-[#050505] text-white print:hidden" style={{ fontFamily:'Inter,sans-serif' }}>
        <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;1,300&family=Inter:wght@100;300;400;600;800&display=swap" rel="stylesheet"/>

        <header className="fixed top-0 left-0 right-0 z-50 h-14 bg-black border-b border-white/5 flex items-center justify-between px-5">
          <div className="flex items-center gap-4">
            <Link href="/admin/caja" className="text-white/30 hover:text-white transition-colors"><ArrowLeft size={18}/></Link>
            <h1 className="font-serif italic text-xl">Reporte.</h1>
          </div>
          <button onClick={handlePrint} className="flex items-center gap-2 px-5 py-2 bg-white text-black text-[9px] font-black uppercase tracking-widest hover:bg-neutral-200 transition-all active:scale-95">
            <Printer size={13}/> Imprimir / PDF
          </button>
        </header>

        <main className="pt-20 pb-12 px-4 md:px-12 max-w-5xl mx-auto">
          {/* Filtros */}
          <div className="flex gap-2 mb-8 flex-wrap">
            {(['hoy','semana','mes','todo'] as const).map(f => (
              <button key={f} onClick={() => setFiltro(f)}
                className={`px-4 py-2 text-[9px] font-black uppercase tracking-widest border transition-all ${filtro===f ? 'bg-white text-black border-white' : 'border-white/10 text-white/40 hover:border-white/30'}`}
              >{f==='hoy'?'Hoy':f==='semana'?'7 días':f==='mes'?'30 días':'Todo'}</button>
            ))}
            <span className="ml-auto text-[9px] text-neutral-600 uppercase font-bold self-center">{data.length} transacciones</span>
          </div>

          {/* KPIs */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-px border border-white/5 bg-white/[0.02] p-px mb-8">
            {[
              { label:'Ventas Netas', val: fmt(totalNeto) },
              { label:'Propinas',     val: fmt(totalPropina) },
              { label:'Total Bruto',  val: fmt(totalBruto), hi: true },
              { label:'Ticket Prom.', val: fmt(ticketProm) },
            ].map(({ label, val, hi }) => (
              <div key={label} className={`p-6 text-center ${hi ? 'bg-white text-black' : 'bg-[#050505]'}`}>
                <p className={`text-[8px] uppercase font-black tracking-widest mb-1 ${hi ? 'text-black/40' : 'text-neutral-500'}`}>{label}</p>
                <p className="font-serif italic text-2xl md:text-3xl">{val}</p>
              </div>
            ))}
          </div>

          <div className="grid md:grid-cols-2 gap-6 mb-8">
            {/* Métodos de pago */}
            <div className="border border-white/5 bg-white/[0.01] p-6">
              <p className="text-[9px] uppercase font-black tracking-widest text-neutral-500 mb-5">Métodos de Pago</p>
              <div className="space-y-4">
                {Object.entries(porMetodo).sort((a,b)=>b[1]-a[1]).map(([m, total]) => {
                  const pct = totalBruto > 0 ? (total/totalBruto)*100 : 0;
                  return (
                    <div key={m}>
                      <div className="flex justify-between items-center mb-1">
                        <span className="text-[10px] font-bold uppercase text-white/80">{labelMetodo(m)}</span>
                        <span className="font-serif italic text-lg">{fmt(total)}</span>
                      </div>
                      <div className="h-1 bg-white/5 rounded-full overflow-hidden">
                        <div className="h-full bg-white/60 rounded-full transition-all duration-700" style={{ width:`${pct}%` }}/>
                      </div>
                      <p className="text-[8px] text-neutral-600 mt-0.5">{pct.toFixed(1)}% del total</p>
                    </div>
                  );
                })}
                {Object.keys(porMetodo).length === 0 && <p className="text-neutral-700 italic text-sm text-center py-4">Sin datos</p>}
              </div>
            </div>

            {/* Rendimiento garzones */}
            <div className="border border-white/5 bg-white/[0.01] p-6">
              <p className="text-[9px] uppercase font-black tracking-widest text-neutral-500 mb-5">Rendimiento Garzones</p>
              <div className="space-y-4">
                {Object.entries(porGarzon).sort((a,b)=>b[1].total-a[1].total).map(([name, d]) => (
                  <div key={name} className="flex justify-between items-center py-2 border-b border-white/[0.03]">
                    <div>
                      <p className="text-[11px] font-black uppercase tracking-widest text-white">{name}</p>
                      <p className="text-[8px] text-neutral-600">{d.mesas} mesas · prom {fmt(d.total/d.mesas)}</p>
                    </div>
                    <span className="font-serif italic text-xl">{fmt(d.total)}</span>
                  </div>
                ))}
                {Object.keys(porGarzon).length === 0 && <p className="text-neutral-700 italic text-sm text-center py-4">Sin datos</p>}
              </div>
            </div>
          </div>

          {/* Ventas por día */}
          {diasOrdenados.length > 0 && (
            <div className="border border-white/5 bg-white/[0.01] p-6 mb-8">
              <p className="text-[9px] uppercase font-black tracking-widest text-neutral-500 mb-5">Ventas por Día</p>
              <div className="space-y-3">
                {diasOrdenados.map(fecha => {
                  const entries = porDia[fecha];
                  const dayTotal = entries.reduce((s,h)=>s+h.total,0);
                  return (
                    <div key={fecha} className="flex justify-between items-center py-3 border-b border-white/[0.03]">
                      <span className="text-[11px] text-neutral-400 font-bold">{fecha}</span>
                      <div className="flex items-center gap-6">
                        <span className="text-[9px] text-neutral-600">{entries.length} ventas</span>
                        <span className="font-serif italic text-xl">{fmt(dayTotal)}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Detalle transacciones */}
          <div className="border border-white/5 overflow-hidden">
            <div className="p-6 border-b border-white/5 flex justify-between items-center">
              <p className="text-[9px] uppercase font-black tracking-widest text-neutral-500">Detalle Transacciones</p>
            </div>
            {data.length === 0 && <p className="text-center py-16 text-neutral-700 italic">Sin transacciones en este período.</p>}
            <div className="divide-y divide-white/[0.03]">
              {[...data].sort((a,b)=>(b.id||0)-(a.id||0)).map((h,i) => (
                <div key={h.id||i} className="px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-1">
                  <div className="flex items-center gap-4">
                    <span className="font-serif italic text-2xl text-white/30 w-8">{h.mesa||'—'}</span>
                    <div>
                      <p className="text-[10px] font-black uppercase tracking-widest text-white">{h.waiter||'Admin'}</p>
                      <p className="text-[8px] text-neutral-600 font-mono">{h.orderId} · {h.fecha} {h.hora||''}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4 md:ml-auto">
                    <span className={`text-[8px] font-black uppercase px-2 py-0.5 rounded-sm ${
                      h.metodoPago==='efectivo'?'bg-emerald-500/10 text-emerald-400':
                      h.metodoPago==='tarjeta'?'bg-blue-500/10 text-blue-400':
                      h.metodoPago==='transferencia'?'bg-purple-500/10 text-purple-400':
                      h.metodoPago==='dividido'?'bg-orange-500/10 text-orange-400':
                      'bg-white/5 text-white/30'}`}>{h.metodoPago||'—'}</span>
                    <span className="font-serif italic text-xl">{fmt(h.total)}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </main>
      </div>

      {/* ── VERSIÓN IMPRIMIBLE ── */}
      <div className="hidden print:block bg-white text-black p-8" style={{ fontFamily:'Inter,sans-serif', fontSize:'11px' }}>
        <div className="text-center border-b-2 border-black pb-4 mb-6">
          <h1 className="text-2xl font-black uppercase tracking-widest">FESTIVAL</h1>
          <p className="text-xs text-gray-500">REPORTE DE VENTAS — APEX TERMINAL</p>
          <p className="text-xs text-gray-500">{new Date().toLocaleString('es-CL')} · Período: {filtro==='hoy'?'Hoy':filtro==='semana'?'Últimos 7 días':filtro==='mes'?'Últimos 30 días':'Histórico completo'}</p>
        </div>

        {/* KPIs */}
        <div className="grid grid-cols-4 gap-4 mb-6 border border-gray-200 p-4">
          <div className="text-center"><p className="text-[9px] uppercase font-black text-gray-400">Neto</p><p className="text-xl font-black">{fmt(totalNeto)}</p></div>
          <div className="text-center"><p className="text-[9px] uppercase font-black text-gray-400">Propinas</p><p className="text-xl font-black">{fmt(totalPropina)}</p></div>
          <div className="text-center bg-black text-white p-2"><p className="text-[9px] uppercase font-black">Total</p><p className="text-xl font-black">{fmt(totalBruto)}</p></div>
          <div className="text-center"><p className="text-[9px] uppercase font-black text-gray-400">Ticket Prom.</p><p className="text-xl font-black">{fmt(ticketProm)}</p></div>
        </div>

        {/* Métodos */}
        <div className="mb-6">
          <p className="text-[9px] uppercase font-black border-b border-gray-200 pb-1 mb-3">Métodos de Pago</p>
          {Object.entries(porMetodo).map(([m,t])=>(
            <div key={m} className="flex justify-between py-1 border-b border-gray-100">
              <span className="uppercase font-bold text-[10px]">{labelMetodo(m)}</span>
              <span className="font-black">{fmt(t)}</span>
            </div>
          ))}
        </div>

        {/* Garzones */}
        <div className="mb-6">
          <p className="text-[9px] uppercase font-black border-b border-gray-200 pb-1 mb-3">Rendimiento Garzones</p>
          {Object.entries(porGarzon).sort((a,b)=>b[1].total-a[1].total).map(([n,d])=>(
            <div key={n} className="flex justify-between py-1 border-b border-gray-100">
              <span className="uppercase font-bold text-[10px]">{n} <span className="font-normal text-gray-400">({d.mesas} mesas)</span></span>
              <span className="font-black">{fmt(d.total)}</span>
            </div>
          ))}
        </div>

        {/* Transacciones */}
        <div>
          <p className="text-[9px] uppercase font-black border-b border-gray-200 pb-1 mb-3">Transacciones ({data.length})</p>
          {[...data].sort((a,b)=>(b.id||0)-(a.id||0)).map((h,i)=>(
            <div key={h.id||i} className="flex justify-between py-1 border-b border-gray-100">
              <span className="text-[10px]">{h.fecha} {h.hora||''} · Mesa {h.mesa||'—'} · {h.waiter||'Admin'}</span>
              <span className="font-black text-[10px]">{fmt(h.total)} ({h.metodoPago||'—'})</span>
            </div>
          ))}
        </div>

        <div className="text-center text-gray-400 text-[8px] mt-8 pt-4 border-t border-gray-200">
          Generado por APEX Terminal · Festival MMXXVI
        </div>
      </div>

      <style>{`@media print { @page { margin: 1cm; } }`}</style>
    </>
  );
}
