"use client";
import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { ArrowLeft, Printer, Download, TrendingUp, TrendingDown, Minus } from 'lucide-react';
import StoreBar from '@/components/StoreBar';
import { findMenuItem } from '@/lib/menu';

// ─── TIPOS ───────────────────────────────────────────────────────────────────
interface HistEntry {
  id: number; fecha: string; hora?: string; mesa?: string|number;
  waiter?: string; orderId?: string; subtotal?: number; tip?: number;
  total: number; foodCost?: number; ganancia?: number;
  metodoPago?: string; propinaPct?: number;
  items?: { id?: number; name: string; price: number; nota?: string }[];
  split?: { metodo: string; monto: string }[];
}

const fmt = (n: number) => `$${Math.round(n).toLocaleString('es-CL')}`;
const ddmm = (s: string) => s.split('/').slice(0, 2).join('/');

function groupBy<T>(arr: T[], key: (x: T) => string): Record<string, T[]> {
  return arr.reduce((acc, x) => { const k = key(x); (acc[k] ??= []).push(x); return acc; }, {} as Record<string, T[]>);
}

// ─── MAIN ─────────────────────────────────────────────────────────────────────
export default function ReportePage() {
  const [hist, setHist] = useState<HistEntry[]>([]);
  const [filtro, setFiltro] = useState<'hoy'|'semana'|'mes'|'todo'>('semana');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Reportes necesitan todo el historial (no paginado)
    fetch('/api/history?all=1', { cache: 'no-store' })
      .then(r => r.json()).then(setHist).finally(() => setLoading(false));
  }, []);

  const hoy    = new Date().toLocaleDateString('es-CL');
  const hace7  = new Date(Date.now() - 7  * 24*60*60*1000).toLocaleDateString('es-CL');
  const hace30 = new Date(Date.now() - 30 * 24*60*60*1000).toLocaleDateString('es-CL');
  const hace14 = new Date(Date.now() - 14 * 24*60*60*1000).toLocaleDateString('es-CL');
  const hace60 = new Date(Date.now() - 60 * 24*60*60*1000).toLocaleDateString('es-CL');

  const { data, prev } = useMemo(() => {
    const inRange = (h: HistEntry) => {
      if (filtro === 'hoy')    return h.fecha === hoy;
      if (filtro === 'semana') return h.fecha >= hace7;
      if (filtro === 'mes')    return h.fecha >= hace30;
      return true;
    };
    const inPrev = (h: HistEntry) => {
      if (filtro === 'semana') return h.fecha >= hace14 && h.fecha < hace7;
      if (filtro === 'mes')    return h.fecha >= hace60 && h.fecha < hace30;
      return false;
    };
    return { data: hist.filter(inRange), prev: hist.filter(inPrev) };
  }, [hist, filtro, hoy, hace7, hace14, hace30, hace60]);

  // KPIs ─────────────────────────────────────────────────────────────────────
  const sum = (arr: HistEntry[], f: (h: HistEntry) => number) => arr.reduce((s, h) => s + (f(h) || 0), 0);
  const totalNeto     = sum(data, h => h.subtotal ?? h.total);
  const totalPropina  = sum(data, h => h.tip ?? 0);
  const totalBruto    = sum(data, h => h.total);
  const totalFoodCost = sum(data, h => h.foodCost ?? 0);
  const totalGanancia = sum(data, h => h.ganancia ?? ((h.subtotal ?? h.total) - (h.foodCost ?? 0)));
  const margenProm    = totalNeto > 0 ? (totalGanancia / totalNeto) * 100 : 0;
  const ticketProm    = data.length > 0 ? totalBruto / data.length : 0;

  const prevBruto = sum(prev, h => h.total);
  const diffBrutoPct = prevBruto > 0 ? ((totalBruto - prevBruto) / prevBruto) * 100 : 0;

  // Por método ──────────────────────────────────────────────────────────────
  const porMetodo: Record<string, number> = {};
  data.forEach(h => {
    if (h.metodoPago === 'dividido' && h.split) {
      h.split.forEach(p => { porMetodo[p.metodo] = (porMetodo[p.metodo] || 0) + (parseInt(p.monto) || 0); });
    } else {
      const m = h.metodoPago || 'sin_datos';
      porMetodo[m] = (porMetodo[m] || 0) + h.total;
    }
  });

  // Por garzón ──────────────────────────────────────────────────────────────
  const porGarzon: Record<string, { total: number; mesas: number }> = {};
  data.forEach(h => {
    const g = h.waiter || 'Admin';
    porGarzon[g] ??= { total: 0, mesas: 0 };
    porGarzon[g].total += h.total;
    porGarzon[g].mesas += 1;
  });

  // Por día (timeline) ──────────────────────────────────────────────────────
  const porDia = groupBy(data, h => h.fecha);
  const diasOrd = Object.keys(porDia).sort((a, b) => {
    const pa = a.split('/').map(Number); const pb = b.split('/').map(Number);
    return new Date(pa[2], pa[1]-1, pa[0]).getTime() - new Date(pb[2], pb[1]-1, pb[0]).getTime();
  });
  const dayPoints = diasOrd.map(d => ({
    fecha: d,
    ventas: porDia[d].reduce((s, h) => s + h.total, 0),
    n: porDia[d].length,
  }));

  // Por hora pico ───────────────────────────────────────────────────────────
  const porHora: Record<string, number> = {};
  data.forEach(h => {
    if (!h.hora) return;
    const hh = h.hora.split(':')[0];
    porHora[hh] = (porHora[hh] || 0) + h.total;
  });
  const horas = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));

  // Top productos vendidos ──────────────────────────────────────────────────
  const productCounts: Record<string, { qty: number; total: number }> = {};
  data.forEach(h => {
    (h.items || []).forEach((it: any) => {
      const key = it.name || (findMenuItem(it.id || 0)?.name) || 'Desconocido';
      productCounts[key] ??= { qty: 0, total: 0 };
      productCounts[key].qty   += 1;
      productCounts[key].total += it.price || 0;
    });
  });
  const topProductos = Object.entries(productCounts)
    .sort((a, b) => b[1].qty - a[1].qty)
    .slice(0, 10);

  const labelMetodo = (m: string) =>
    m==='efectivo' ? '💵 Efectivo' : m==='tarjeta' ? '💳 Tarjeta' : m==='transferencia' ? '📲 Transferencia' : m;

  // Exportar CSV ────────────────────────────────────────────────────────────
  const exportCSV = () => {
    const rows = [
      ['Fecha', 'Hora', 'OrderID', 'Mesa', 'Garzón', 'Subtotal', 'Propina', 'Total', 'Food Cost', 'Ganancia', 'Método'],
      ...data.map(h => [
        h.fecha, h.hora || '', h.orderId || '', String(h.mesa || ''), h.waiter || '',
        String(h.subtotal ?? ''), String(h.tip ?? 0), String(h.total),
        String(h.foodCost ?? ''), String(h.ganancia ?? ''),
        h.metodoPago || '',
      ]),
    ];
    const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `apex-reporte-${filtro}-${hoy.replace(/\//g, '-')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) return (
    <div className="min-h-screen bg-[#050505] flex items-center justify-center text-white">
      <p className="font-serif italic text-3xl animate-pulse">Cargando reporte...</p>
    </div>
  );

  return (
    <>
      <div className="min-h-screen bg-[#050505] text-white print:hidden" style={{ fontFamily:'Inter,sans-serif' }}>
        <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;1,300&family=Inter:wght@100;300;400;600;800&display=swap" rel="stylesheet"/>

        <header className="fixed top-0 left-0 right-0 z-50 h-14 bg-black border-b border-white/5 flex items-center justify-between px-5">
          <div className="flex items-center gap-4">
            <Link href="/admin/caja" className="text-white/30 hover:text-white transition-colors"><ArrowLeft size={18}/></Link>
            <h1 className="font-serif italic text-xl">Reporte.</h1>
          </div>
          <div className="flex items-center gap-2">
            <StoreBar compact/>
            <button onClick={exportCSV} className="flex items-center gap-2 px-3 py-2 border border-white/10 text-[9px] font-bold uppercase tracking-widest hover:bg-white/5 transition-all">
              <Download size={12}/> CSV
            </button>
            <button onClick={() => window.print()} className="flex items-center gap-2 px-3 py-2 bg-white text-black text-[9px] font-black uppercase tracking-widest hover:bg-neutral-200 transition-all active:scale-95">
              <Printer size={12}/> PDF
            </button>
          </div>
        </header>

        <main className="pt-20 pb-12 px-4 md:px-12 max-w-6xl mx-auto">
          {/* Filtros */}
          <div className="flex gap-2 mb-8 flex-wrap items-center">
            {(['hoy','semana','mes','todo'] as const).map(f => (
              <button key={f} onClick={() => setFiltro(f)}
                className={`px-4 py-2 text-[9px] font-black uppercase tracking-widest border transition-all ${filtro===f ? 'bg-white text-black border-white' : 'border-white/10 text-white/40 hover:border-white/30'}`}
              >{f==='hoy'?'Hoy':f==='semana'?'7 días':f==='mes'?'30 días':'Todo'}</button>
            ))}
            <span className="ml-auto text-[9px] text-neutral-600 uppercase font-bold">{data.length} transacciones</span>
          </div>

          {/* KPIs primarios */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-px border border-white/5 bg-white/[0.02] p-px mb-2">
            <KpiCard label="Ventas Netas" val={fmt(totalNeto)} />
            <KpiCard label="Propinas" val={fmt(totalPropina)} />
            <KpiCard label="Total Bruto" val={fmt(totalBruto)} highlight diff={diffBrutoPct} prevLabel={filtro==='semana'?'vs semana anterior':filtro==='mes'?'vs mes anterior':undefined}/>
            <KpiCard label="Ticket Prom." val={fmt(ticketProm)} />
          </div>

          {/* Food cost */}
          <div className="grid grid-cols-3 gap-px border border-white/5 bg-white/[0.02] p-px mb-8">
            <KpiCard label="Food Cost"      val={fmt(totalFoodCost)}  color="orange"/>
            <KpiCard label="Ganancia Neta"  val={fmt(totalGanancia)}  color="emerald"/>
            <KpiCard label="Margen"         val={`${margenProm.toFixed(1)}%`} color="emerald" highlight/>
          </div>

          {/* Gráfico de tendencia (line chart inline SVG) */}
          {dayPoints.length > 1 && (
            <div className="border border-white/5 bg-white/[0.01] p-6 mb-8">
              <p className="text-[9px] uppercase tracking-widest text-neutral-500 font-bold mb-4">Tendencia de Ventas</p>
              <LineChart points={dayPoints}/>
            </div>
          )}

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
                        <div className="h-full bg-emerald-400/70 rounded-full transition-all duration-700" style={{ width:`${pct}%` }}/>
                      </div>
                      <p className="text-[8px] text-neutral-600 mt-0.5">{pct.toFixed(1)}% del total</p>
                    </div>
                  );
                })}
                {Object.keys(porMetodo).length === 0 && <p className="text-neutral-700 italic text-sm text-center py-4">Sin datos</p>}
              </div>
            </div>

            {/* Garzones */}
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

          {/* Hora pico */}
          {Object.keys(porHora).length > 0 && (
            <div className="border border-white/5 bg-white/[0.01] p-6 mb-8">
              <p className="text-[9px] uppercase font-black tracking-widest text-neutral-500 mb-5">Hora Pico</p>
              <BarHours horas={horas} data={porHora}/>
            </div>
          )}

          {/* Heatmap día × hora */}
          {data.length > 5 && (
            <div className="border border-white/5 bg-white/[0.01] p-6 mb-8">
              <p className="text-[9px] uppercase font-black tracking-widest text-neutral-500 mb-5">Mapa de Calor · Día × Hora</p>
              <Heatmap data={data}/>
            </div>
          )}

          {/* Forecast (proyección simple) */}
          {dayPoints.length >= 4 && (
            <div className="border border-white/5 bg-white/[0.01] p-6 mb-8">
              <p className="text-[9px] uppercase font-black tracking-widest text-neutral-500 mb-3">Proyección 7 días</p>
              {(() => {
                // Promedio móvil ponderado de últimos 7 puntos + tendencia
                const recent = dayPoints.slice(-7);
                const avg = recent.reduce((s,p) => s + p.ventas, 0) / recent.length;
                // Tendencia simple: pendiente lineal del último vs primero
                const slope = recent.length >= 2 ? (recent[recent.length-1].ventas - recent[0].ventas) / Math.max(recent.length - 1, 1) : 0;
                const projection = avg + slope * 3; // 3 días en el futuro como punto medio
                const week = projection * 7;
                const direction = slope > avg * 0.05 ? 'up' : slope < -avg * 0.05 ? 'down' : 'flat';
                return (
                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <p className="text-[8px] uppercase font-black text-neutral-500 tracking-widest mb-1">Promedio diario</p>
                      <p className="font-serif italic text-2xl">{fmt(avg)}</p>
                    </div>
                    <div>
                      <p className="text-[8px] uppercase font-black text-neutral-500 tracking-widest mb-1">Tendencia</p>
                      <p className={`font-serif italic text-2xl flex items-center gap-2 ${direction === 'up' ? 'text-emerald-400' : direction === 'down' ? 'text-red-400' : 'text-white/70'}`}>
                        {direction === 'up' ? <TrendingUp size={16}/> : direction === 'down' ? <TrendingDown size={16}/> : <Minus size={16}/>}
                        {slope > 0 ? '+' : ''}{fmt(slope)}/día
                      </p>
                    </div>
                    <div>
                      <p className="text-[8px] uppercase font-black text-emerald-400 tracking-widest mb-1">Proyectado 7 días</p>
                      <p className="font-serif italic text-2xl text-emerald-400">{fmt(week)}</p>
                    </div>
                  </div>
                );
              })()}
            </div>
          )}

          {/* Top productos */}
          {topProductos.length > 0 && (
            <div className="border border-white/5 bg-white/[0.01] p-6 mb-8">
              <p className="text-[9px] uppercase font-black tracking-widest text-neutral-500 mb-5">Top Productos Vendidos</p>
              <div className="space-y-2">
                {topProductos.map(([name, d], i) => {
                  const max = topProductos[0][1].qty;
                  const pct = max > 0 ? (d.qty / max) * 100 : 0;
                  return (
                    <div key={name} className="flex items-center gap-3">
                      <span className="text-[10px] text-neutral-600 w-6 font-mono">{i+1}</span>
                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between items-baseline mb-1">
                          <span className="text-[11px] uppercase font-bold tracking-widest text-white truncate">{name}</span>
                          <span className="text-[10px] text-white/60 ml-2 shrink-0">{d.qty}× · {fmt(d.total)}</span>
                        </div>
                        <div className="h-1 bg-white/5 rounded-full overflow-hidden">
                          <div className="h-full bg-white/40" style={{ width: `${pct}%` }}/>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Lista transacciones */}
          <div className="border border-white/5 overflow-hidden">
            <div className="p-6 border-b border-white/5">
              <p className="text-[9px] uppercase font-black tracking-widest text-neutral-500">Detalle Transacciones</p>
            </div>
            {data.length === 0 && <p className="text-center py-16 text-neutral-700 italic">Sin transacciones en este período.</p>}
            <div className="divide-y divide-white/[0.03]">
              {[...data].sort((a,b)=>(b.id||0)-(a.id||0)).slice(0, 200).map((h,i) => (
                <div key={`${h.id||''}-${i}`} className="px-4 md:px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-1">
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
              {data.length > 200 && (
                <p className="text-center py-4 text-neutral-700 italic text-xs">Mostrando primeras 200 de {data.length} transacciones — usa exportar CSV para ver todo.</p>
              )}
            </div>
          </div>
        </main>
      </div>

      {/* ── Versión imprimible ── */}
      <div className="hidden print:block bg-white text-black p-8" style={{ fontFamily:'Inter,sans-serif', fontSize:'11px' }}>
        <div className="text-center border-b-2 border-black pb-4 mb-6">
          <h1 className="text-2xl font-black uppercase tracking-widest">FESTIVAL</h1>
          <p className="text-xs text-gray-500">REPORTE DE VENTAS — APEX TERMINAL</p>
          <p className="text-xs text-gray-500">{new Date().toLocaleString('es-CL')} · Período: {filtro==='hoy'?'Hoy':filtro==='semana'?'Últimos 7 días':filtro==='mes'?'Últimos 30 días':'Histórico'}</p>
        </div>

        <div className="grid grid-cols-4 gap-4 mb-3 border border-gray-200 p-4">
          <div className="text-center"><p className="text-[9px] uppercase font-black text-gray-400">Neto</p><p className="text-xl font-black">{fmt(totalNeto)}</p></div>
          <div className="text-center"><p className="text-[9px] uppercase font-black text-gray-400">Propinas</p><p className="text-xl font-black">{fmt(totalPropina)}</p></div>
          <div className="text-center bg-black text-white p-2"><p className="text-[9px] uppercase font-black">Total</p><p className="text-xl font-black">{fmt(totalBruto)}</p></div>
          <div className="text-center"><p className="text-[9px] uppercase font-black text-gray-400">Ticket Prom.</p><p className="text-xl font-black">{fmt(ticketProm)}</p></div>
        </div>
        <div className="grid grid-cols-3 gap-4 mb-6 border border-gray-200 p-4">
          <div className="text-center"><p className="text-[9px] uppercase font-black text-gray-400">Food Cost</p><p className="text-xl font-black">{fmt(totalFoodCost)}</p></div>
          <div className="text-center"><p className="text-[9px] uppercase font-black text-gray-400">Ganancia</p><p className="text-xl font-black">{fmt(totalGanancia)}</p></div>
          <div className="text-center"><p className="text-[9px] uppercase font-black text-gray-400">Margen</p><p className="text-xl font-black">{margenProm.toFixed(1)}%</p></div>
        </div>

        <div className="mb-6">
          <p className="text-[9px] uppercase font-black border-b border-gray-200 pb-1 mb-3">Top Productos</p>
          {topProductos.slice(0,8).map(([name, d]) => (
            <div key={name} className="flex justify-between py-1 border-b border-gray-100">
              <span className="text-[11px]">{name}</span>
              <span className="font-black">{d.qty}× — {fmt(d.total)}</span>
            </div>
          ))}
        </div>

        <div className="mb-6">
          <p className="text-[9px] uppercase font-black border-b border-gray-200 pb-1 mb-3">Métodos de Pago</p>
          {Object.entries(porMetodo).map(([m,t])=>(
            <div key={m} className="flex justify-between py-1 border-b border-gray-100">
              <span className="uppercase font-bold text-[10px]">{labelMetodo(m)}</span>
              <span className="font-black">{fmt(t)}</span>
            </div>
          ))}
        </div>

        <div className="mb-6">
          <p className="text-[9px] uppercase font-black border-b border-gray-200 pb-1 mb-3">Garzones</p>
          {Object.entries(porGarzon).sort((a,b)=>b[1].total-a[1].total).map(([n,d])=>(
            <div key={n} className="flex justify-between py-1 border-b border-gray-100">
              <span className="uppercase font-bold text-[10px]">{n} <span className="font-normal text-gray-400">({d.mesas} mesas)</span></span>
              <span className="font-black">{fmt(d.total)}</span>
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

// ─── Componentes auxiliares ─────────────────────────────────────────────────
function KpiCard({ label, val, sub, highlight, color, diff, prevLabel }: any) {
  const cls = color === 'orange' ? 'text-orange-400'
           : color === 'emerald' ? 'text-emerald-400'
           : 'text-white';
  return (
    <div className={`p-6 text-center ${highlight && !color ? 'bg-white text-black' : ''}`}>
      <p className={`text-[8px] uppercase font-black tracking-widest mb-1 ${highlight && !color ? 'text-black/40' : 'text-neutral-500'}`}>{label}</p>
      <p className={`font-serif italic text-2xl md:text-3xl ${highlight && !color ? '' : cls}`}>{val}</p>
      {sub && <p className="text-[8px] uppercase font-bold mt-0.5 text-neutral-600">{sub}</p>}
      {diff !== undefined && Number.isFinite(diff) && (
        <p className={`text-[9px] mt-1 font-bold uppercase tracking-widest flex items-center justify-center gap-1 ${
          diff > 0.5 ? 'text-emerald-500' : diff < -0.5 ? 'text-red-500' : 'text-neutral-500'
        }`}>
          {diff > 0.5 ? <TrendingUp size={11}/> : diff < -0.5 ? <TrendingDown size={11}/> : <Minus size={11}/>}
          {diff > 0 ? '+' : ''}{diff.toFixed(1)}%
          {prevLabel && <span className="text-neutral-600 ml-1 normal-case font-normal text-[8px]">{prevLabel}</span>}
        </p>
      )}
    </div>
  );
}

function LineChart({ points }: { points: { fecha: string; ventas: number; n: number }[] }) {
  if (points.length === 0) return null;
  const W = 1000, H = 200, padding = 30;
  const max = Math.max(...points.map(p => p.ventas), 1);
  const stepX = (W - padding * 2) / Math.max(points.length - 1, 1);
  const x = (i: number) => padding + i * stepX;
  const y = (v: number) => H - padding - (v / max) * (H - padding * 2);

  const path = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${x(i)} ${y(p.ventas)}`).join(' ');
  const area = path + ` L ${x(points.length - 1)} ${H - padding} L ${x(0)} ${H - padding} Z`;

  // Mostrar máx 8 labels en X
  const labelEvery = Math.max(1, Math.ceil(points.length / 8));

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ maxHeight: 240 }}>
      <defs>
        <linearGradient id="lg" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#10b981" stopOpacity="0.35"/>
          <stop offset="100%" stopColor="#10b981" stopOpacity="0"/>
        </linearGradient>
      </defs>
      {/* Grid Y */}
      {[0, 0.25, 0.5, 0.75, 1].map(t => (
        <line key={t} x1={padding} x2={W-padding} y1={padding + t*(H-padding*2)} y2={padding + t*(H-padding*2)} stroke="rgba(255,255,255,0.05)" strokeWidth={1}/>
      ))}
      <path d={area} fill="url(#lg)"/>
      <path d={path} fill="none" stroke="#10b981" strokeWidth={2}/>
      {points.map((p, i) => (
        <g key={i}>
          <circle cx={x(i)} cy={y(p.ventas)} r={3} fill="#10b981"/>
          <title>{p.fecha}: ${p.ventas.toLocaleString('es-CL')}</title>
        </g>
      ))}
      {points.map((p, i) => i % labelEvery === 0 && (
        <text key={`l${i}`} x={x(i)} y={H - 8} fill="rgba(255,255,255,0.4)" fontSize="10" textAnchor="middle">{ddmm(p.fecha)}</text>
      ))}
      <text x={padding} y={padding - 8} fill="rgba(255,255,255,0.3)" fontSize="9">${max.toLocaleString('es-CL')}</text>
    </svg>
  );
}

function Heatmap({ data }: { data: HistEntry[] }) {
  // Construye matriz [diaSemana][hora] → total
  const DAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
  const matrix: number[][] = Array.from({ length: 7 }, () => Array(24).fill(0));
  data.forEach(h => {
    if (!h.fecha || !h.hora) return;
    const [d, m, y] = h.fecha.split('/').map(Number);
    if (!d || !m || !y) return;
    const dt = new Date(y, m - 1, d);
    const wd = (dt.getDay() + 6) % 7; // lunes = 0
    const hh = parseInt(h.hora.split(':')[0]) || 0;
    matrix[wd][hh] += h.total;
  });
  const max = Math.max(...matrix.flat(), 1);
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[9px]" style={{ minWidth: 600 }}>
        <thead>
          <tr>
            <th className="text-left text-neutral-600 font-bold p-1">Día</th>
            {Array.from({ length: 24 }, (_, h) => (
              <th key={h} className="text-neutral-600 font-mono p-0.5 w-6 text-center">{String(h).padStart(2,'0')}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {DAYS.map((d, i) => (
            <tr key={d}>
              <td className="text-neutral-500 uppercase font-black tracking-widest p-1">{d}</td>
              {matrix[i].map((v, h) => {
                const intensity = v / max;
                const bg = v === 0
                  ? 'rgba(255,255,255,0.03)'
                  : `rgba(16, 185, 129, ${0.15 + intensity * 0.85})`;
                return (
                  <td key={h} className="p-0.5">
                    <div className="aspect-square w-full rounded-[2px] flex items-center justify-center" style={{ background: bg }} title={`${d} ${String(h).padStart(2,'0')}h — $${v.toLocaleString('es-CL')}`}>
                      {v > 0 && intensity > 0.5 && <span className="text-[7px] text-black/70 font-mono">{Math.round(v/1000)}k</span>}
                    </div>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-[8px] text-neutral-600 uppercase tracking-widest mt-2 text-center">Intensidad verde = mayor venta</p>
    </div>
  );
}

function BarHours({ horas, data }: { horas: string[]; data: Record<string, number> }) {
  const max = Math.max(...Object.values(data), 1);
  const W = 1000, H = 140;
  const barW = (W - 20) / horas.length;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ maxHeight: 180 }}>
      {horas.map((h, i) => {
        const v = data[h] || 0;
        const bh = (v / max) * (H - 30);
        return (
          <g key={h}>
            <rect x={10 + i * barW} y={H - 20 - bh} width={barW - 2} height={bh}
              fill={v > 0 ? '#f59e0b' : 'rgba(255,255,255,0.05)'} opacity={v > 0 ? 0.8 : 1}/>
            <text x={10 + i * barW + barW/2} y={H - 5} fill="rgba(255,255,255,0.4)" fontSize="9" textAnchor="middle">{h}</text>
            {v > 0 && <title>{h}h: ${v.toLocaleString('es-CL')}</title>}
          </g>
        );
      })}
    </svg>
  );
}
