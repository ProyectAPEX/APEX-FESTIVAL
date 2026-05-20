"use client";
import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChefHat, CheckCircle, Clock, Wifi, WifiOff, Volume2, VolumeX, Camera, X, QrCode } from 'lucide-react';
import Link from 'next/link';
import StoreBar from '@/components/StoreBar';
import { stationOf, STATIONS, Station, findMenuItem } from '@/lib/menu';
import { logActivity } from '@/lib/activity';

// ─── HELPERS ────────────────────────────────────────────────────────────────
function elapsed(startTime: number) {
  const m = Math.floor((Date.now() - startTime) / 60000);
  if (m < 1) return '< 1m';
  return `${m}m`;
}

function urgency(startTime: number, status: string) {
  if (status === 'entregado') return { tier: 'done', card: 'border-emerald-700/60 bg-emerald-700/[0.04] opacity-60', badge: 'bg-emerald-700/20 text-emerald-300 border-emerald-700/30', timer: 'text-emerald-400/60' };
  if (status === 'listo')     return { tier: 'ready', card: 'border-emerald-500/60 bg-emerald-500/5', badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30', timer: 'text-emerald-400' };
  const m = Math.floor((Date.now() - startTime) / 60000);
  if (m >= 25) return { tier: 'critical', card: 'border-red-500/80 bg-red-500/[0.08] shadow-[0_0_30px_-12px_rgba(239,68,68,0.5)]', badge: 'bg-red-500/20 text-red-300 border-red-500/30 animate-pulse', timer: 'text-red-400 font-black' };
  if (m >= 12) return { tier: 'warn', card: 'border-orange-400/60 bg-orange-400/[0.05]', badge: 'bg-orange-400/20 text-orange-300 border-orange-400/30', timer: 'text-orange-400' };
  return { tier: 'fresh', card: 'border-white/10 bg-white/[0.02]', badge: 'bg-white/10 text-white/60 border-white/10', timer: 'text-white/50' };
}

// ─── SONIDOS ────────────────────────────────────────────────────────────────
type Sound = 'new' | 'ready' | 'success' | 'error';
function playTone(kind: Sound) {
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain); gain.connect(ctx.destination);
    // Frecuencias diferenciadas
    const freq = kind === 'new' ? 880 : kind === 'ready' ? 660 : kind === 'success' ? 1320 : 200;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.3, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.35);
  } catch { /**/ }
}

// ─── MAIN ─────────────────────────────────────────────────────────────────────
export default function CocinaPage() {
  const [tables, setTables] = useState<Record<string, any>>({});
  const [soundOn, setSoundOn] = useState(true);
  const [online, setOnline] = useState(true);
  const prevKeys = useRef<Set<string>>(new Set());
  const [now, setNow] = useState(Date.now());

  // Estación activa (filtro)
  const [activeStation, setActiveStation] = useState<Station | 'all'>('all');

  // Persistencia de preferencias (sonido + estación)
  useEffect(() => {
    try {
      const stored = localStorage.getItem('apex_cocina_sound');
      if (stored !== null) setSoundOn(stored === '1');
      const st = localStorage.getItem('apex_cocina_station');
      if (st) setActiveStation(st as any);
    } catch { /**/ }
  }, []);

  useEffect(() => {
    try { localStorage.setItem('apex_cocina_station', activeStation); } catch { /**/ }
  }, [activeStation]);
  useEffect(() => {
    try { localStorage.setItem('apex_cocina_sound', soundOn ? '1' : '0'); } catch { /**/ }
  }, [soundOn]);

  // Tick para timers
  useEffect(() => {
    const iv = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(iv);
  }, []);

  const fetchTables = useCallback(async () => {
    try {
      const res = await fetch('/api/tables', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      setOnline(true);
      const sentKeys = new Set(
        Object.keys(data).filter(k => Array.isArray(data[k]?.items) && data[k].items.some((i: any) => i.status === 'sent'))
      );
      if (soundOn) {
        sentKeys.forEach(k => { if (!prevKeys.current.has(k)) playTone('new'); });
      }
      prevKeys.current = sentKeys;
      setTables(data);
    } catch {
      setOnline(false);
    }
  }, [soundOn]);

  useEffect(() => {
    fetchTables();
    const iv = setInterval(fetchTables, 1500);
    // Refrescar al volver a la pestaña
    const onFocus = () => fetchTables();
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    return () => {
      clearInterval(iv);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
    };
  }, [fetchTables]);

  // Anular la mesa entera desde cocina (con confirmación)
  const cancelOrder = async (tableNum: string) => {
    const t = tables[tableNum];
    if (!t) return;
    if (!confirm(`¿Anular comanda de Mesa ${tableNum}? Esta acción no se puede deshacer.`)) return;
    const next = { ...tables }; delete next[tableNum];
    setTables(next);
    try {
      await fetch('/api/tables', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(next),
      });
      logActivity('cancel_order', `Mesa ${tableNum} · ${t.orderId || ''}`);
    } catch { /**/ }
  };

  const toggleStatus = async (tableNum: string) => {
    const t = tables[tableNum];
    if (!t) return;
    const newStatus = t.status === 'listo' ? 'cocinando' : 'listo';
    setTables(prev => ({ ...prev, [tableNum]: { ...prev[tableNum], status: newStatus, readyAt: newStatus === 'listo' ? Date.now() : undefined } }));
    if (soundOn && newStatus === 'listo') playTone('ready');
    try {
      await fetch('/api/tables', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: t.orderId, status: newStatus }),
      });
      logActivity(newStatus === 'listo' ? 'mark_ready' : 'unmark_ready', `Mesa ${tableNum}`);
    } catch { /**/ }
  };

  // ─── SCANNER QR — vive en cocina ─────────────────────────────────────────
  const [showScanner, setShowScanner] = useState(false);
  const [scanMsg, setScanMsg] = useState('');
  const qrFileRef = useRef<HTMLInputElement>(null);

  const processQrCode = useCallback(async (decoded: string) => {
    const orderId = (decoded || '').trim();
    if (!orderId) return;
    try {
      const res = await fetch('/api/tables', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId, status: 'entregado' }),
      });
      const data = await res.json();
      if (data.ok) {
        setScanMsg('✓ ENTREGADO');
        if (soundOn) playTone('success');
        fetchTables();
      } else {
        setScanMsg(`✗ No encontrado: ${orderId}`);
        if (soundOn) playTone('error');
      }
    } catch {
      setScanMsg('✗ Sin conexión');
      if (soundOn) playTone('error');
    }
    setTimeout(() => { setShowScanner(false); setScanMsg(''); }, 1400);
  }, [soundOn, fetchTables]);

  const handleQrFile = useCallback(async (file: File) => {
    setScanMsg('Procesando...');
    if (typeof window !== 'undefined' && 'BarcodeDetector' in window) {
      try {
        const detector = new (window as any).BarcodeDetector({ formats: ['qr_code'] });
        const bmp = await createImageBitmap(file);
        const r = await detector.detect(bmp);
        if (r.length > 0) { setScanMsg(''); processQrCode(r[0].rawValue); return; }
      } catch { /**/ }
    }
    try {
      const { Html5Qrcode } = await import('html5-qrcode');
      const tmpDiv = document.createElement('div');
      tmpDiv.id = 'qr-tmp-cocina'; tmpDiv.style.display = 'none';
      document.body.appendChild(tmpDiv);
      const scanner = new Html5Qrcode('qr-tmp-cocina');
      const result = await scanner.scanFile(file, false);
      document.body.removeChild(tmpDiv);
      setScanMsg(''); processQrCode(result);
    } catch {
      setScanMsg('✗ No se pudo leer el QR');
      setTimeout(() => setScanMsg(''), 1500);
    }
  }, [processQrCode]);

  useEffect(() => {
    if (!showScanner) return;
    const isIOS = typeof navigator !== 'undefined' && /iPad|iPhone|iPod/.test(navigator.userAgent);
    if (isIOS) return;
    let html5Qrcode: any;
    let scanned = false, cancelled = false;
    import('html5-qrcode').then(({ Html5Qrcode }) => {
      if (cancelled) return;
      const el = document.getElementById('cocina-reader');
      if (!el) return;
      html5Qrcode = new Html5Qrcode('cocina-reader');
      const onSuccess = (decoded: string) => {
        if (scanned) return;
        scanned = true;
        html5Qrcode.stop().catch(() => {}).finally(() => processQrCode(decoded));
      };
      const cfg = {
        fps: 15, qrbox: { width: 260, height: 260 }, aspectRatio: 1.0,
        experimentalFeatures: { useBarCodeDetectorIfSupported: true },
      } as any;
      html5Qrcode.start({ facingMode: { exact: 'environment' } }, cfg, onSuccess, () => {})
        .catch(() => html5Qrcode.start({ facingMode: 'environment' }, cfg, onSuccess, () => {})
          .catch(() => setScanMsg('✗ Cámara no disponible')));
    });
    return () => { cancelled = true; try { if (html5Qrcode) html5Qrcode.stop().catch(() => {}); } catch { /**/ } };
  }, [showScanner, processQrCode]);

  // ─── DATA DERIVADA ────────────────────────────────────────────────────────
  // Por estación: si activeStation !== 'all', filtramos los items por estación
  // y solo mostramos la mesa si tiene items para esa estación.
  const activeOrders = useMemo(() => {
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
          const menuI = findMenuItem(it.id);
          if (!menuI) return activeStation === 'cocina'; // sin metadata → cocina por defecto
          return stationOf(menuI) === activeStation;
        });
        return [num, { ...t, items: stationItems }] as [string, any];
      })
      .filter(([, t]: any) => t.items.length > 0)
      .sort((a: any, b: any) => (a[1].startTime || 0) - (b[1].startTime || 0));
  }, [tables, activeStation]);

  const pendingCount = activeOrders.filter(([, t]: any) => t.status !== 'listo').length;
  const listoCount   = activeOrders.filter(([, t]: any) => t.status === 'listo').length;
  const criticalCount = activeOrders.filter(([, t]: any) => t.status !== 'listo' && (Date.now() - (t.startTime || now)) / 60000 >= 25).length;
  // Tiempo promedio de espera de los pendientes
  const avgWait = (() => {
    const pend = activeOrders.filter(([, t]: any) => t.status !== 'listo');
    if (pend.length === 0) return 0;
    const total = pend.reduce((s: number, [, t]: any) => s + (Date.now() - (t.startTime || now)) / 60000, 0);
    return Math.round(total / pend.length);
  })();

  return (
    <div className="min-h-screen bg-[#050505] text-white" style={{ fontFamily: 'Inter, sans-serif' }}>
      <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;1,300&family=Inter:wght@100;300;400;600;800&display=swap" rel="stylesheet"/>

      {/* ── HEADER ── */}
      <header className="fixed top-0 left-0 right-0 z-50 h-16 bg-black/90 backdrop-blur-xl border-b border-white/5 flex items-center justify-between px-5">
        <div className="flex items-center gap-4">
          <Link href="/" className="flex items-center gap-2 mr-2">
            <div className="w-6 h-6 bg-white rounded-full flex items-center justify-center">
              <div className="w-1.5 h-1.5 bg-black rotate-45"/>
            </div>
          </Link>
          <ChefHat size={18} className="text-orange-400"/>
          <h1 className="font-serif italic text-xl tracking-tighter">Cocina.</h1>
          <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-[8px] font-black uppercase tracking-widest rounded-full border ml-2 ${online ? 'border-emerald-500/30 text-emerald-400 bg-emerald-500/10' : 'border-red-500/30 text-red-400 bg-red-500/10'}`}>
            {online ? <Wifi size={8}/> : <WifiOff size={8}/>}
            {online ? 'Live' : 'Offline'}
          </span>
          {criticalCount > 0 && (
            <span className="hidden md:inline-flex items-center gap-1.5 px-2 py-0.5 text-[8px] font-black uppercase tracking-widest rounded-full border border-red-500/40 text-red-300 bg-red-500/10 animate-pulse">
              ⚠ {criticalCount} crítica{criticalCount !== 1 ? 's' : ''}
            </span>
          )}
        </div>
        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-4 text-[9px] font-black uppercase tracking-widest text-neutral-500">
            <span><span className="text-orange-400 text-base font-serif italic">{pendingCount}</span> pend.</span>
            <span><span className="text-emerald-400 text-base font-serif italic">{listoCount}</span> listos</span>
            <span><span className="text-white text-base font-serif italic">{avgWait}m</span> prom.</span>
          </div>
          <StoreBar compact/>
          <Link href="/cocina/tv" className="hidden md:flex items-center gap-2 px-3 py-2 border border-white/10 text-white/40 hover:text-white text-[9px] font-black uppercase tracking-widest" title="Modo TV pantalla grande">
            📺 TV
          </Link>
          <button onClick={() => setShowScanner(true)} className="flex items-center gap-2 px-4 py-2 bg-emerald-500 text-black text-[9px] font-black uppercase tracking-widest active:scale-95 hover:bg-emerald-400 transition-all">
            <QrCode size={13}/> Escanear entrega
          </button>
          <button onClick={() => setSoundOn(s => !s)} className={`p-2 rounded-sm border transition-all ${soundOn ? 'border-white/10 text-white/40 hover:text-white' : 'border-white/5 text-white/20'}`}>
            {soundOn ? <Volume2 size={16}/> : <VolumeX size={16}/>}
          </button>
        </div>
      </header>

      {/* ── ESTACIÓN SWITCHER ── */}
      <div className="fixed top-16 left-0 right-0 z-40 bg-black/90 backdrop-blur-xl border-b border-white/5 flex items-center px-5 py-2 overflow-x-auto">
        <button onClick={() => setActiveStation('all')}
          className={`shrink-0 px-3 py-1.5 text-[9px] font-black uppercase tracking-widest transition-all mr-1 ${activeStation === 'all' ? 'bg-white text-black' : 'text-white/40 hover:text-white border border-white/10'}`}>
          Todas
        </button>
        {STATIONS.map(s => (
          <button key={s.id} onClick={() => setActiveStation(s.id)}
            className={`shrink-0 px-3 py-1.5 text-[9px] font-black uppercase tracking-widest transition-all mr-1 flex items-center gap-1.5 ${activeStation === s.id ? 'bg-white text-black' : 'text-white/40 hover:text-white border border-white/10'}`}>
            <span>{s.icon}</span>{s.label}
          </button>
        ))}
      </div>

      {/* ── GRID ── */}
      <main className="pt-28 pb-8 px-4 md:px-8 max-w-[1400px] mx-auto" style={{ perspective: 1400 }}>
        {activeOrders.length === 0 && (
          <motion.div
            initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
            className="flex flex-col items-center justify-center min-h-[60vh] gap-6 opacity-30"
          >
            <ChefHat size={64} strokeWidth={1}/>
            <p className="font-serif italic text-3xl">Sin pedidos activos.</p>
            <p className="text-[10px] uppercase tracking-widest font-bold">Esperando comandas...</p>
          </motion.div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          <AnimatePresence mode="popLayout">
            {activeOrders.map(([num, t]: any, idx) => {
              const u = urgency(t.startTime || now, t.status);
              const isListo = t.status === 'listo';
              return (
                <motion.div
                  key={num}
                  layout
                  initial={{ opacity: 0, scale: 0.92, rotateX: -8 }}
                  animate={{ opacity: 1, scale: 1, rotateX: 0 }}
                  exit={{ opacity: 0, scale: 0.85, rotateX: 12 }}
                  transition={{ type: 'spring', damping: 22, stiffness: 200, delay: idx * 0.03 }}
                  whileHover={{ scale: 1.015, rotateY: 1, rotateX: -1, transition: { duration: 0.4 } }}
                  className={`border rounded-sm overflow-hidden flex flex-col transition-colors duration-700 ${u.card}`}
                  style={{ transformStyle: 'preserve-3d' }}
                >
                  {/* Card header */}
                  <div className="flex items-start justify-between p-4 border-b border-white/5">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline gap-2 flex-wrap">
                        {t.tipoPedido === 'llevar' && <span className="text-[9px] uppercase font-black bg-emerald-500/20 text-emerald-300 px-2 py-0.5 border border-emerald-500/40">🥡 LLEVAR</span>}
                        {t.tipoPedido === 'delivery' && <span className="text-[9px] uppercase font-black bg-blue-500/20 text-blue-300 px-2 py-0.5 border border-blue-500/40">🛵 DELIVERY</span>}
                        {(!t.tipoPedido || t.tipoPedido === 'salon') && (
                          <>
                            <span className="text-[9px] uppercase font-black text-neutral-500 tracking-widest">Mesa</span>
                            <span className="font-serif italic text-4xl leading-none">{num}</span>
                          </>
                        )}
                        {t.tipoPedido && t.tipoPedido !== 'salon' && (
                          <span className="font-serif italic text-2xl leading-none">#{String(num).slice(-4)}</span>
                        )}
                      </div>
                      <p className="text-[9px] text-neutral-600 uppercase font-bold mt-1 tracking-wider">{t.waiter || 'Admin'}</p>
                      {t.clienteNombre && <p className="text-[10px] text-amber-300 font-bold mt-0.5">👤 {t.clienteNombre}</p>}
                      <p className="text-[8px] text-neutral-700 font-mono mt-0.5">{t.orderId}</p>
                    </div>
                    <div className="flex flex-col items-end gap-2 shrink-0">
                      <span className={`flex items-center gap-1 px-2 py-1 border text-[8px] font-black uppercase rounded-sm ${u.badge}`}>
                        {isListo ? <CheckCircle size={9}/> : <Clock size={9}/>}
                        {isListo ? 'Listo' : u.tier === 'critical' ? 'URGENTE' : 'Cocinando'}
                      </span>
                      <span className={`flex items-center gap-1 text-[10px] font-bold ${u.timer}`}>
                        <Clock size={9}/> {elapsed(t.startTime || now)}
                      </span>
                    </div>
                  </div>

                  {/* Notas / Alergias del cliente — muy visible */}
                  {t.notasCliente && (
                    <div className="px-4 py-2 bg-yellow-500/10 border-b border-yellow-500/30">
                      <p className="text-[10px] font-black uppercase tracking-widest text-yellow-300 leading-tight">
                        ⚠ {t.notasCliente}
                      </p>
                    </div>
                  )}

                  {/* Items */}
                  <div className="flex-1 p-4 space-y-2 min-h-0">
                    {(t.items || []).filter((it: any) => it.status === 'sent').map((item: any, i: number) => (
                      <div key={item.tempId ?? `${item.id}-${i}`} className={`flex justify-between items-start py-1.5 border-b border-white/[0.04] last:border-0 ${isListo ? 'opacity-50' : ''}`}>
                        <div className="min-w-0 flex-1">
                          <span className="text-[12px] font-light text-white">{item.name}</span>
                          {item.nota && <p className="text-[9px] text-orange-400/90 font-bold leading-tight mt-0.5">→ {item.nota}</p>}
                        </div>
                        <span className="text-[9px] text-neutral-600 font-mono ml-2 shrink-0">{item.sub || ''}</span>
                      </div>
                    ))}
                  </div>

                  {/* Action */}
                  <div className="p-4 border-t border-white/5 flex gap-2">
                    <button
                      onClick={() => toggleStatus(num)}
                      className={`flex-1 py-3.5 text-[10px] font-black uppercase tracking-widest transition-all active:scale-95 rounded-sm ${
                        isListo
                          ? 'bg-white/5 text-white/40 hover:bg-white/10 border border-white/10'
                          : 'bg-emerald-500 text-black hover:bg-emerald-400'
                      }`}
                    >
                      {isListo ? '↩ Volver a cocina' : '✓ Marcar Listo'}
                    </button>
                    <button
                      onClick={() => cancelOrder(num)}
                      title="Anular comanda"
                      className="px-3 py-3.5 border border-red-500/20 text-red-400/60 text-[10px] font-black uppercase tracking-widest active:scale-95 hover:bg-red-500/10 hover:text-red-400 transition-all rounded-sm"
                    >
                      ✕
                    </button>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      </main>

      {/* ── SCANNER MODAL ── */}
      <AnimatePresence>
        {showScanner && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-[200] bg-black/98 flex items-end md:items-center justify-center p-0 md:p-6">
            <motion.div
              initial={{ y: '100%', opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: '100%', opacity: 0 }}
              transition={{ type: 'spring', damping: 28 }}
              className="bg-[#0A0A0A] border border-white/10 p-8 w-full md:max-w-lg relative text-center rounded-t-2xl md:rounded-none">
              <button onClick={() => setShowScanner(false)} className="absolute top-5 right-5 text-neutral-500"><X size={20}/></button>
              <QrCode size={36} className="mx-auto mb-3 text-emerald-500"/>
              <h2 className="text-2xl md:text-3xl font-serif italic mb-2">Confirmar Entrega.</h2>
              <p className="text-[9px] tracking-[0.4em] text-neutral-500 uppercase mb-6">Escanea el QR del ticket del garzón</p>

              {scanMsg ? (
                <motion.div
                  initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
                  className={`py-10 text-center text-2xl font-black tracking-[0.3em] ${scanMsg.startsWith('✓') ? 'text-emerald-400' : scanMsg.startsWith('✗') ? 'text-red-400' : 'text-white/70'}`}>
                  {scanMsg}
                </motion.div>
              ) : (
                <>
                  {typeof window !== 'undefined' && /iPad|iPhone|iPod/.test(navigator.userAgent) ? (
                    <div className="py-2">
                      <input ref={qrFileRef} type="file" accept="image/*" capture="environment"
                        className="hidden"
                        onChange={e => { const f = e.target.files?.[0]; if (f) handleQrFile(f); e.target.value = ''; }}/>
                      <button onClick={() => qrFileRef.current?.click()}
                        className="w-full py-5 bg-emerald-500 text-black text-[11px] font-black uppercase tracking-widest active:scale-95 transition-all flex items-center justify-center gap-3 mb-3">
                        <Camera size={16}/> Foto del QR
                      </button>
                      <p className="text-[8px] text-neutral-600 uppercase tracking-widest text-center mb-2">— o escribe el ID manualmente —</p>
                      <ManualOrderIdInput onSubmit={processQrCode}/>
                    </div>
                  ) : (
                    <>
                      <div id="cocina-reader" className="w-full overflow-hidden rounded-sm" style={{ minHeight: 280 }}/>
                      <p className="text-[8px] text-neutral-600 uppercase tracking-widest text-center mt-4 mb-2">— o escribe el ID manualmente —</p>
                      <ManualOrderIdInput onSubmit={processQrCode}/>
                    </>
                  )}
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="fixed inset-0 pointer-events-none opacity-[0.03] z-[-1] bg-[url('https://grainy-gradients.vercel.app/noise.svg')]"/>
    </div>
  );
}

// ─── INPUT MANUAL ID ──────────────────────────────────────────────────────────
function ManualOrderIdInput({ onSubmit }: { onSubmit: (code: string) => void }) {
  const [val, setVal] = useState('');
  return (
    <div className="flex gap-2 mt-1">
      <input
        type="text" value={val}
        onChange={e => setVal(e.target.value.toUpperCase())}
        onKeyDown={e => { if (e.key === 'Enter' && val.trim()) { onSubmit(val.trim()); setVal(''); } }}
        placeholder="APX-XXXXXX"
        className="flex-1 bg-transparent border-b border-white/10 py-3 outline-none text-center font-mono text-base text-white placeholder-white/20 focus:border-white transition-colors"
      />
      <button onClick={() => { if (val.trim()) { onSubmit(val.trim()); setVal(''); } }} disabled={!val.trim()}
        className="px-4 py-2 bg-white text-black text-[9px] font-black uppercase tracking-widest disabled:opacity-30 active:scale-95 transition-all shrink-0">
        Validar
      </button>
    </div>
  );
}
