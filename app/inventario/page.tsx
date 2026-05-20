"use client";
import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Package, Plus, X, AlertTriangle, TrendingDown,
  Trash2, ArrowUpCircle, ArrowDownCircle,
  Search, RefreshCw, CheckCircle, Camera, ChefHat
} from 'lucide-react';
import Link from 'next/link';
import { MENU_DATA, MenuItem, allMenuItems, costOf, marginPct, RecipeIngredient } from '@/lib/menu';
import StoreBar from '@/components/StoreBar';
import { logActivity } from '@/lib/activity';

// ─── TIPOS ───────────────────────────────────────────────────────────────────
interface Product {
  id: string; barcode?: string; nombre: string; categoria: string;
  unidad: string; stockActual: number; stockMinimo: number;
  costo: number; proveedor?: string; updatedAt: number;
}
interface Movement {
  id: number; tipo: 'compra'|'consumo'|'merma'|'ajuste';
  productoId: string; productoNombre: string; cantidad: number;
  costoTotal?: number; motivo?: string; fecha: string; hora: string;
}

const CATEGORIAS = ['Carnes','Bebestibles','Verduras','Lácteos','Abarrotes','Licores','Limpieza','Otros'];
const UNIDADES   = ['unidades','kg','litros','gramos','ml'];
const MOTIVOS_MERMA = ['Vencido','Roto / Derramado','Quemado en cocina','Error de preparación','Robo','Otro'];

const tipoColor = (t: string) => ({
  compra:  'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
  consumo: 'text-blue-400 bg-blue-500/10 border-blue-500/20',
  merma:   'text-red-400 bg-red-500/10 border-red-500/20',
  ajuste:  'text-orange-400 bg-orange-500/10 border-orange-500/20',
}[t] || 'text-white/40 bg-white/5 border-white/10');

const tipoIcon = (t: string) => ({
  compra:  <ArrowUpCircle size={12}/>,
  consumo: <ArrowDownCircle size={12}/>,
  merma:   <TrendingDown size={12}/>,
  ajuste:  <RefreshCw size={12}/>,
}[t]);

// ─── MAIN ─────────────────────────────────────────────────────────────────────
export default function InventarioPage() {
  const [products, setProducts]   = useState<Product[]>([]);
  const [movements, setMovements] = useState<Movement[]>([]);
  const [recipes, setRecipes]     = useState<Record<string, RecipeIngredient[]>>({});
  const [view, setView]           = useState<'stock'|'movimientos'|'recetas'>('stock');
  const [search, setSearch]       = useState('');
  const [catFilter, setCatFilter] = useState('Todas');
  const [editRecipe, setEditRecipe] = useState<MenuItem | null>(null);

  // Modales
  const [showScanner, setShowScanner]     = useState(false);
  const [showCompra, setShowCompra]       = useState(false);
  const [showMerma, setShowMerma]         = useState(false);
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product|null>(null);

  // Scanner state
  const [scanResult, setScanResult]   = useState('');
  const [scanLoading, setScanLoading] = useState(false);
  const [scanData, setScanData]       = useState<any>(null);
  const [scanMsg, setScanMsg]         = useState('');

  // Compra form
  const [compraCantidad, setCompraCantidad] = useState('');
  const [compraCosto, setCompraCosto]       = useState('');
  const [compraProveedor, setCompraProveedor] = useState('');

  // Merma form
  const [mermaProducto, setMermaProducto] = useState<Product|null>(null);
  const [mermaCantidad, setMermaCantidad] = useState('');
  const [mermaMotivo, setMermaMotivo]     = useState(MOTIVOS_MERMA[0]);

  // Nuevo producto manual
  const [newProd, setNewProd] = useState({
    nombre:'', categoria:'Abarrotes', unidad:'unidades',
    stockActual:'', stockMinimo:'', costo:'', proveedor:'', barcode:''
  });

  // ─── DATA FETCH ─────────────────────────────────────────────────────────────
  const fetchAll = useCallback(async () => {
    const [p, m, r] = await Promise.all([
      fetch('/api/inventory/products', { cache:'no-store' }).then(r=>r.json()).catch(()=>[]),
      fetch('/api/inventory/movements', { cache:'no-store' }).then(r=>r.json()).catch(()=>[]),
      fetch('/api/recipes',             { cache:'no-store' }).then(r=>r.json()).catch(()=>({}))
    ]);
    setProducts(p); setMovements(m); setRecipes(r || {});
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  // ─── SCANNER ────────────────────────────────────────────────────────────────
  const videoRef  = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream|null>(null);
  const rafRef    = useRef<number>(0);
  const inputRef  = useRef<HTMLInputElement>(null);
  const scannedRef = useRef<boolean>(false);   // evita doble lectura del mismo escaneo
  const html5Ref   = useRef<any>(null);        // instancia html5-qrcode para limpieza

  const stopCamera = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    if (html5Ref.current) {
      try { html5Ref.current.stop().catch(() => {}); } catch { /**/ }
      html5Ref.current = null;
    }
  }, []);

  const handleBarcode = useCallback(async (code: string) => {
    code = (code || '').trim();
    if (!code || scannedRef.current) return;
    scannedRef.current = true;          // bloquea reentradas del detector
    setScanResult(code);
    setScanLoading(true);
    stopCamera();

    // Vibración táctil corta como feedback en móvil
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try { (navigator as any).vibrate(40); } catch { /**/ }
    }

    const local = products.find(p => p.barcode === code);
    if (local) { setScanData({ fromLocal: true, product: local }); setScanLoading(false); return; }

    try {
      const ctl = new AbortController();
      const to  = setTimeout(() => ctl.abort(), 6000);
      const res  = await fetch(`https://world.openfoodfacts.org/api/v0/product/${code}.json`, { signal: ctl.signal });
      clearTimeout(to);
      const data = await res.json();
      if (data.status === 1) {
        const p = data.product;
        setScanData({
          barcode: code,
          nombre:   p.product_name_es || p.product_name || p.abbreviated_product_name || '',
          marca:    p.brands || '',
          cantidad: p.quantity || '',
          categoria: mapCategoria(p.categories_tags || []),
          imagen:   p.image_small_url || '',
        });
      } else {
        setScanData({ barcode: code, nombre: '', notFound: true });
      }
    } catch {
      // Sin conexión / API caída → permite carga manual
      setScanData({ barcode: code, nombre: '', notFound: true });
    }
    setScanLoading(false);
  }, [products, stopCamera]);

  // iOS: leer imagen capturada con la cámara nativa
  const handleImageCapture = useCallback(async (file: File) => {
    scannedRef.current = false;                  // permitir nueva lectura
    setScanLoading(true);
    setScanResult('');

    // BarcodeDetector en imagen (funciona en iOS 17+ Safari)
    if ('BarcodeDetector' in window) {
      try {
        const detector = new (window as any).BarcodeDetector({
          formats: ['ean_13','ean_8','upc_a','upc_e','code_128','code_39','itf','qr_code']
        });
        const bitmap = await createImageBitmap(file);
        const results = await detector.detect(bitmap);
        if (results.length > 0) { handleBarcode(results[0].rawValue); return; }
      } catch { /**/ }
    }

    // Fallback: leer con html5-qrcode desde archivo
    try {
      const { Html5Qrcode } = await import('html5-qrcode');
      const scanner = new Html5Qrcode('inv-reader-file');
      const result  = await scanner.scanFile(file, false);
      handleBarcode(result);
    } catch {
      setScanLoading(false);
      setScanData({ barcode: '', nombre: '', notFound: true, manualEntry: true });
    }
  }, [handleBarcode]);

  useEffect(() => {
    if (!showScanner) return;
    setScanResult(''); setScanData(null); setScanMsg(''); setScanLoading(false);
    scannedRef.current = false;

    // iOS Safari: usar input nativo con capture, no getUserMedia
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
    if (isIOS) return; // iOS usa el input file, no el video

    let stopped = false;
    const start = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }
        });
        if (stopped) { stream.getTracks().forEach(t => t.stop()); return; }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          // setFocusMode continuo si está disponible
          try {
            const track = stream.getVideoTracks()[0];
            const caps  = (track.getCapabilities?.() || {}) as any;
            if (caps.focusMode && caps.focusMode.includes('continuous')) {
              await track.applyConstraints({ advanced: [{ focusMode: 'continuous' } as any] });
            }
          } catch { /**/ }
          await videoRef.current.play().catch(() => {});
        }

        if ('BarcodeDetector' in window) {
          const detector = new (window as any).BarcodeDetector({
            formats: ['ean_13','ean_8','upc_a','upc_e','code_128','code_39','code_93','itf','codabar','qr_code']
          });
          // Throttle a ~5 fps para dar tiempo al sensor y reducir CPU
          let lastTick = 0;
          const loop = async (ts: number) => {
            if (stopped || scannedRef.current || !videoRef.current) return;
            if (ts - lastTick > 200) {
              lastTick = ts;
              try {
                const r = await detector.detect(videoRef.current);
                if (r.length > 0 && r[0].rawValue) { handleBarcode(r[0].rawValue); return; }
              } catch { /**/ }
            }
            rafRef.current = requestAnimationFrame(loop);
          };
          rafRef.current = requestAnimationFrame(loop);
        } else {
          // Fallback: html5-qrcode con su propia cámara
          const { Html5Qrcode } = await import('html5-qrcode');
          if (stopped) return;
          stream.getTracks().forEach(t => t.stop()); streamRef.current = null;
          const scanner = new Html5Qrcode('inv-reader');
          html5Ref.current = scanner;
          const cfg = {
            fps: 15,
            qrbox: { width: 280, height: 110 },
            aspectRatio: 2.5,
            formatsToSupport: [0,3,4,5,8,9,10,14,15],
            experimentalFeatures: { useBarCodeDetectorIfSupported: true },
          } as any;
          const onOk = (code: string) => {
            if (scannedRef.current) return;
            scanner.stop().catch(() => {});
            handleBarcode(code);
          };
          scanner.start({ facingMode: { exact: 'environment' } }, cfg, onOk, () => {})
            .catch(() => scanner.start({ facingMode: 'environment' }, cfg, onOk, () => {}).catch(() => {
              setScanMsg('No se pudo iniciar la cámara');
            }));
        }
      } catch {
        setScanMsg('No se pudo acceder a la cámara. Revisa permisos.');
      }
    };
    start();
    return () => {
      stopped = true;
      stopCamera();
    };
  }, [showScanner, handleBarcode, stopCamera]);

  function mapCategoria(tags: string[]): string {
    const t = tags.join(' ').toLowerCase();
    if (t.includes('beverage')||t.includes('drink')||t.includes('bebida')) return 'Bebestibles';
    if (t.includes('meat')||t.includes('carne')) return 'Carnes';
    if (t.includes('dairy')||t.includes('lácteo')||t.includes('milk')) return 'Lácteos';
    if (t.includes('vegetable')||t.includes('verdura')) return 'Verduras';
    if (t.includes('alcohol')||t.includes('wine')||t.includes('beer')) return 'Licores';
    if (t.includes('clean')) return 'Limpieza';
    return 'Abarrotes';
  }

  // ─── ACCIONES ───────────────────────────────────────────────────────────────
  const confirmarCompraEscaneada = async () => {
    if (!scanData || !compraCantidad) return;
    const cantidad = parseFloat(compraCantidad);
    const costo    = parseFloat(compraCosto) || 0;

    if (scanData.fromLocal) {
      // Producto ya existe → sumar stock
      await fetch('/api/inventory/products', {
        method:'PATCH', headers:{'Content-Type':'application/json'},
        body: JSON.stringify({ id: scanData.product.id, stockDelta: cantidad }),
      });
      await registrarMovimiento('compra', scanData.product.id, scanData.product.nombre, cantidad, costo * cantidad);
    } else {
      // Producto nuevo → crear
      const prod: Product = {
        id: Date.now().toString(), barcode: scanData.barcode,
        nombre: scanData.nombre || `Producto ${scanData.barcode}`,
        categoria: scanData.categoria || 'Abarrotes',
        unidad: 'unidades', stockActual: cantidad, stockMinimo: 2,
        costo, proveedor: compraProveedor, updatedAt: Date.now(),
      };
      await fetch('/api/inventory/products', {
        method:'POST', headers:{'Content-Type':'application/json'},
        body: JSON.stringify(prod),
      });
      await registrarMovimiento('compra', prod.id, prod.nombre, cantidad, costo * cantidad);
    }
    await fetchAll();
    setShowScanner(false); setShowCompra(false);
    setCompraCantidad(''); setCompraCosto(''); setCompraProveedor('');
    setScanData(null); setScanResult('');
  };

  const confirmarMerma = async () => {
    if (!mermaProducto || !mermaCantidad) return;
    const cantidad = parseFloat(mermaCantidad);
    await fetch('/api/inventory/products', {
      method:'PATCH', headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ id: mermaProducto.id, stockDelta: -cantidad }),
    });
    await registrarMovimiento('merma', mermaProducto.id, mermaProducto.nombre, cantidad, 0, mermaMotivo);
    await fetchAll();
    setShowMerma(false); setMermaProducto(null); setMermaCantidad('');
  };

  const guardarProductoManual = async () => {
    if (!newProd.nombre) return;
    const prod: Product = {
      id: Date.now().toString(), barcode: newProd.barcode || undefined,
      nombre: newProd.nombre, categoria: newProd.categoria, unidad: newProd.unidad,
      stockActual: parseFloat(newProd.stockActual)||0,
      stockMinimo: parseFloat(newProd.stockMinimo)||1,
      costo: parseFloat(newProd.costo)||0,
      proveedor: newProd.proveedor || undefined, updatedAt: Date.now(),
    };
    await fetch('/api/inventory/products', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body: JSON.stringify(prod),
    });
    if (prod.stockActual > 0) {
      await registrarMovimiento('compra', prod.id, prod.nombre, prod.stockActual, prod.stockActual * prod.costo);
    }
    await fetchAll();
    setShowAddProduct(false);
    setNewProd({ nombre:'', categoria:'Abarrotes', unidad:'unidades', stockActual:'', stockMinimo:'', costo:'', proveedor:'', barcode:'' });
  };

  const eliminarProducto = async (id: string) => {
    if (!confirm('¿Eliminar producto del inventario?')) return;
    await fetch('/api/inventory/products', {
      method:'DELETE', headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ id }),
    });
    await fetchAll();
  };

  const saveRecipe = async (menuItemId: number, recipe: RecipeIngredient[]) => {
    await fetch('/api/recipes', {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ menuItemId, recipe })
    });
    await fetchAll();
  };

  const registrarMovimiento = async (
    tipo: Movement['tipo'], productoId: string, productoNombre: string,
    cantidad: number, costoTotal?: number, motivo?: string
  ) => {
    await fetch('/api/inventory/movements', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ tipo, productoId, productoNombre, cantidad, costoTotal, motivo }),
    });
  };

  // ─── MÉTRICAS ────────────────────────────────────────────────────────────────
  const bajoStock   = products.filter(p => p.stockActual <= p.stockMinimo);
  const sinStock    = products.filter(p => p.stockActual <= 0);
  const valorTotal  = products.reduce((s,p) => s + (p.stockActual * p.costo), 0);
  const totalMermas = movements.filter(m=>m.tipo==='merma').reduce((s,m)=>s+(m.costoTotal||0),0);

  // ─── PREDICCIÓN DE STOCK ────────────────────────────────────────────────────
  // Calcula ritmo diario de consumo de cada producto (últimos 14 días)
  // y proyecta cuándo se acabará.
  const stockForecast = useMemo(() => {
    const horizonMs = 14 * 24 * 60 * 60 * 1000;
    const consumosRecientes: Record<string, number> = {};
    movements.forEach(m => {
      if (m.tipo !== 'consumo' && m.tipo !== 'merma') return;
      // m no tiene timestamp ms — usamos id (Date.now en POST)
      if (m.id < Date.now() - horizonMs) return;
      consumosRecientes[m.productoId] = (consumosRecientes[m.productoId] || 0) + m.cantidad;
    });
    const out: Record<string, { rate: number; daysLeft: number }> = {};
    products.forEach(p => {
      const total = consumosRecientes[p.id] || 0;
      const rate = total / 14;
      if (rate <= 0) return;
      out[p.id] = { rate, daysLeft: rate > 0 ? Math.floor(p.stockActual / rate) : Infinity };
    });
    return out;
  }, [movements, products]);

  // Filtros
  const filtered = products.filter(p => {
    const matchSearch = p.nombre.toLowerCase().includes(search.toLowerCase()) ||
                        (p.barcode||'').includes(search);
    const matchCat    = catFilter === 'Todas' || p.categoria === catFilter;
    return matchSearch && matchCat;
  }).sort((a,b) => {
    // Bajo stock primero
    const aAlert = a.stockActual <= a.stockMinimo;
    const bAlert = b.stockActual <= b.stockMinimo;
    if (aAlert && !bAlert) return -1;
    if (!aAlert && bAlert) return 1;
    return a.nombre.localeCompare(b.nombre);
  });

  // ─── RENDER ───────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-[#050505] text-white" style={{ fontFamily:'Inter,sans-serif' }}>
      <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;1,300&family=Inter:wght@100;300;400;600;800&display=swap" rel="stylesheet"/>

      {/* ── HEADER ── */}
      <header className="fixed top-0 left-0 right-0 z-50 h-14 bg-black border-b border-white/5 flex items-center justify-between px-4 md:px-8">
        <div className="flex items-center gap-3">
          <Link href="/" className="text-white/20 hover:text-white transition-colors">
            <div className="w-6 h-6 bg-white rounded-full flex items-center justify-center">
              <div className="w-1.5 h-1.5 bg-black rotate-45"/>
            </div>
          </Link>
          <Package size={16} className="text-white/40"/>
          <h1 className="font-serif italic text-xl">Inventario.</h1>
        </div>
        <div className="flex items-center gap-2">
          <StoreBar compact/>
          <button onClick={() => setShowScanner(true)}
            className="flex items-center gap-2 px-4 py-2 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[9px] font-black uppercase tracking-widest hover:bg-emerald-500 hover:text-black transition-all active:scale-95">
            <Camera size={13}/> Escanear
          </button>
          <button onClick={() => setShowAddProduct(true)}
            className="flex items-center gap-2 px-4 py-2 bg-white text-black text-[9px] font-black uppercase tracking-widest hover:bg-neutral-200 transition-all active:scale-95">
            <Plus size={13}/> Producto
          </button>
        </div>
      </header>

      <main className="pt-20 pb-10 px-4 md:px-8 max-w-6xl mx-auto">

        {/* ── KPIs ── */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-px border border-white/5 bg-white/[0.02] p-px mb-6">
          {[
            { label:'Productos', val: products.length, sub:'En inventario' },
            { label:'Bajo Stock', val: bajoStock.length, sub:'Requieren compra', alert: bajoStock.length > 0 },
            { label:'Valor Stock', val:`$${Math.round(valorTotal).toLocaleString('es-CL')}`, sub:'Total invertido', hi:true },
            { label:'Mermas', val:`$${Math.round(totalMermas).toLocaleString('es-CL')}`, sub:'Pérdidas registradas' },
          ].map(({ label, val, sub, alert, hi }) => (
            <div key={label} className={`p-4 md:p-6 text-center ${hi?'bg-white text-black':''}`}>
              <p className={`text-[8px] uppercase font-black tracking-widest mb-1 ${hi?'text-black/40':alert?'text-red-400':'text-neutral-500'}`}>{label}</p>
              <p className={`font-serif italic text-2xl md:text-3xl ${alert?'text-red-400':''}`}>{val}</p>
              <p className={`text-[8px] uppercase font-bold mt-0.5 ${hi?'text-black/50':'text-neutral-600'}`}>{sub}</p>
            </div>
          ))}
        </div>

        {/* ── ALERTAS BAJO STOCK ── */}
        <AnimatePresence>
          {bajoStock.length > 0 && (
            <motion.div initial={{opacity:0,y:-10}} animate={{opacity:1,y:0}} className="mb-6 p-4 border border-red-500/20 bg-red-500/5 flex items-start gap-3">
              <AlertTriangle size={16} className="text-red-400 shrink-0 mt-0.5"/>
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-red-400 mb-1">Stock crítico</p>
                <p className="text-[11px] text-red-300/70">
                  {bajoStock.map(p => `${p.nombre} (${p.stockActual} ${p.unidad})`).join(' · ')}
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── TABS ── */}
        <div className="flex gap-1 mb-6 border-b border-white/5 overflow-x-auto">
          {(['stock','movimientos','recetas'] as const).map(v => (
            <button key={v} onClick={() => setView(v)}
              className={`shrink-0 px-5 py-3 text-[9px] font-black uppercase tracking-widest transition-all border-b-2 -mb-px ${view===v?'border-white text-white':'border-transparent text-white/30 hover:text-white/60'}`}>
              {v==='stock'?'Stock':v==='movimientos'?'Movimientos':'Recetas / Food Cost'}
            </button>
          ))}
        </div>

        {/* ══ STOCK VIEW ══════════════════════════════════════════════════════ */}
        {view === 'stock' && (
          <>
            {/* Filtros */}
            <div className="flex gap-2 mb-4 flex-wrap">
              <div className="flex items-center gap-2 flex-1 min-w-[200px] border border-white/10 px-3 py-2 bg-white/[0.02]">
                <Search size={13} className="text-white/30 shrink-0"/>
                <input type="text" value={search} onChange={e=>setSearch(e.target.value)}
                  placeholder="Buscar producto o código..."
                  className="bg-transparent outline-none text-[11px] text-white placeholder-white/20 w-full"/>
              </div>
              <div className="flex gap-1 flex-wrap">
                {['Todas',...CATEGORIAS].map(c => (
                  <button key={c} onClick={() => setCatFilter(c)}
                    className={`px-3 py-2 text-[8px] font-black uppercase border transition-all ${catFilter===c?'bg-white text-black border-white':'border-white/10 text-white/30 hover:border-white/30'}`}>
                    {c}
                  </button>
                ))}
              </div>
            </div>

            {/* Lista productos */}
            <div className="space-y-1">
              {filtered.length === 0 && (
                <div className="text-center py-24 opacity-20">
                  <Package size={48} className="mx-auto mb-4" strokeWidth={1}/>
                  <p className="font-serif italic text-2xl">Sin productos.</p>
                  <p className="text-[10px] uppercase tracking-widest mt-2">Escanea o agrega manualmente</p>
                </div>
              )}
              {filtered.map(p => {
                const alerta = p.stockActual <= p.stockMinimo;
                const sinSt  = p.stockActual <= 0;
                return (
                  <motion.div key={p.id} layout
                    className={`border flex items-center gap-4 px-4 py-4 transition-colors ${sinSt?'border-red-500/30 bg-red-500/5':alerta?'border-orange-400/30 bg-orange-400/5':'border-white/[0.04] bg-white/[0.01] hover:bg-white/[0.02]'}`}>
                    {/* Indicador */}
                    <div className={`w-1.5 h-10 rounded-full shrink-0 ${sinSt?'bg-red-500':alerta?'bg-orange-400':'bg-emerald-500/40'}`}/>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-[12px] font-bold text-white">{p.nombre}</p>
                        <span className="text-[8px] text-neutral-600 border border-white/5 px-1.5 py-0.5 uppercase font-bold">{p.categoria}</span>
                        {p.barcode && <span className="text-[8px] text-neutral-700 font-mono">{p.barcode}</span>}
                      </div>
                      <div className="flex items-center gap-3 mt-1 flex-wrap">
                        <span className={`text-[10px] font-black ${sinSt?'text-red-400':alerta?'text-orange-400':'text-white/60'}`}>
                          {p.stockActual} {p.unidad}
                          {alerta && !sinSt && ' ⚠️'}
                          {sinSt && ' ❌ Sin stock'}
                        </span>
                        <span className="text-[9px] text-neutral-600">mín: {p.stockMinimo} {p.unidad}</span>
                        {p.costo > 0 && <span className="text-[9px] text-neutral-600">${p.costo.toLocaleString('es-CL')}/{p.unidad}</span>}
                        {p.proveedor && <span className="text-[9px] text-neutral-700">{p.proveedor}</span>}
                        {stockForecast[p.id] && (
                          <span className={`text-[9px] font-black uppercase ${stockForecast[p.id].daysLeft <= 3 ? 'text-red-400' : stockForecast[p.id].daysLeft <= 7 ? 'text-orange-400' : 'text-emerald-400/70'}`}>
                            ≈ {stockForecast[p.id].daysLeft}d
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Valor */}
                    <div className="text-right shrink-0">
                      <p className="font-serif italic text-lg">${(p.stockActual * p.costo).toLocaleString('es-CL')}</p>
                      <p className="text-[8px] text-neutral-600 uppercase">en stock</p>
                    </div>

                    {/* Acciones */}
                    <div className="flex items-center gap-1 shrink-0">
                      <button onClick={() => { setMermaProducto(p); setShowMerma(true); }}
                        className="p-2 text-red-900 hover:text-red-400 transition-colors" title="Registrar merma">
                        <TrendingDown size={14}/>
                      </button>
                      <button onClick={() => eliminarProducto(p.id)}
                        className="p-2 text-white/10 hover:text-red-500 transition-colors" title="Eliminar">
                        <Trash2 size={14}/>
                      </button>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </>
        )}

        {/* ══ MOVIMIENTOS VIEW ════════════════════════════════════════════════ */}
        {view === 'movimientos' && (
          <div className="space-y-1">
            {movements.length === 0 && (
              <p className="text-center py-20 text-neutral-700 italic">Sin movimientos registrados.</p>
            )}
            {[...movements].sort((a,b)=>b.id-a.id).map(m => (
              <div key={m.id} className="border border-white/[0.04] bg-white/[0.01] px-4 py-3 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span className={`flex items-center gap-1 px-2 py-1 border text-[8px] font-black uppercase rounded-sm ${tipoColor(m.tipo)}`}>
                    {tipoIcon(m.tipo)} {m.tipo}
                  </span>
                  <div>
                    <p className="text-[11px] font-bold text-white">{m.productoNombre}</p>
                    <p className="text-[9px] text-neutral-600">{m.fecha} {m.hora}{m.motivo ? ` · ${m.motivo}` : ''}</p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <p className={`text-[12px] font-black ${m.tipo==='compra'?'text-emerald-400':m.tipo==='merma'?'text-red-400':'text-white/60'}`}>
                    {m.tipo==='compra'?'+':'-'}{m.cantidad} uds
                  </p>
                  {m.costoTotal ? <p className="text-[9px] text-neutral-600">${m.costoTotal.toLocaleString('es-CL')}</p> : null}
                </div>
              </div>
            ))}
          </div>
        )}
        {/* ══ RECETAS / FOOD COST ══════════════════════════════════════════════ */}
        {view === 'recetas' && (
          <RecetasView products={products} recipes={recipes} onEdit={setEditRecipe}/>
        )}
      </main>

      {/* Modal editor de receta */}
      <AnimatePresence>
        {editRecipe && (
          <RecipeEditor
            item={editRecipe}
            products={products}
            initial={recipes[String(editRecipe.id)] || []}
            onClose={() => setEditRecipe(null)}
            onSave={async (rec) => { await saveRecipe(editRecipe.id, rec); setEditRecipe(null); }}
          />
        )}
      </AnimatePresence>

      {/* ══════════════════════════════════════════════════════════════════════
          MODAL SCANNER
      ══════════════════════════════════════════════════════════════════════ */}
      <AnimatePresence>
        {showScanner && (
          <motion.div initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}}
            className="fixed inset-0 z-[200] bg-black/98 flex items-end md:items-center justify-center">
            <motion.div initial={{y:'100%'}} animate={{y:0}} exit={{y:'100%'}} transition={{type:'spring',damping:30}}
              className="bg-[#0A0A0A] border border-white/10 w-full md:max-w-lg rounded-t-2xl md:rounded-none overflow-hidden">

              <div className="flex items-center justify-between p-6 border-b border-white/5">
                <div>
                  <p className="text-[9px] tracking-[0.5em] text-neutral-500 uppercase font-bold mb-0.5">Escáner</p>
                  <h2 className="font-serif italic text-2xl">Código de Barras.</h2>
                </div>
                <button onClick={() => { setShowScanner(false); setScanData(null); setScanResult(''); }}
                  className="text-neutral-500"><X size={20}/></button>
              </div>

              {!scanData && !scanLoading && (
                <div className="p-6">
                  <input
                    ref={inputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    onChange={e => { const f = e.target.files?.[0]; if (f) handleImageCapture(f); e.target.value = ''; }}
                  />
                  <div id="inv-reader-file" className="hidden"/>

                  {typeof window !== 'undefined' && /iPad|iPhone|iPod/.test(navigator.userAgent) ? (
                    <div className="py-2">
                      {/* Opción 1: foto con cámara */}
                      <button
                        onClick={() => inputRef.current?.click()}
                        className="w-full py-5 bg-emerald-500 text-black text-[11px] font-black uppercase tracking-widest active:scale-95 transition-all flex items-center justify-center gap-3 mb-4"
                      >
                        <Camera size={16}/> Foto del código de barras
                      </button>

                      {/* Opción 2: escribir código manualmente */}
                      <p className="text-[8px] text-neutral-600 uppercase tracking-widest text-center mb-3">— o ingresa el código manualmente —</p>
                      <ManualBarcodeInput onSubmit={handleBarcode}/>
                    </div>
                  ) : (
                    <>
                      <p className="text-[9px] text-neutral-500 uppercase tracking-widest font-bold text-center mb-3">
                        Centra el código de barras en el rectángulo
                      </p>
                      <div className="relative w-full overflow-hidden rounded-sm bg-black" style={{minHeight:240}}>
                        <video ref={videoRef} className="w-full object-cover" playsInline muted style={{minHeight:240}}/>
                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                          <div className="relative border-2 border-white/40 rounded" style={{width:'85%',height:80,boxShadow:'0 0 0 9999px rgba(0,0,0,0.55)'}}>
                            <div className="absolute top-0 left-0 w-5 h-5 border-t-2 border-l-2 border-emerald-400"/>
                            <div className="absolute top-0 right-0 w-5 h-5 border-t-2 border-r-2 border-emerald-400"/>
                            <div className="absolute bottom-0 left-0 w-5 h-5 border-b-2 border-l-2 border-emerald-400"/>
                            <div className="absolute bottom-0 right-0 w-5 h-5 border-b-2 border-r-2 border-emerald-400"/>
                            <div className="absolute inset-x-4 top-1/2 h-px bg-emerald-400/70 animate-pulse"/>
                          </div>
                        </div>
                      </div>
                      <div id="inv-reader" className="w-full mt-1"/>
                      <p className="text-[8px] text-neutral-600 uppercase tracking-widest text-center mt-4 mb-2">— o ingresa el código manualmente —</p>
                      <ManualBarcodeInput onSubmit={handleBarcode}/>
                    </>
                  )}
                  {scanMsg && <p className="text-center text-red-400 text-[10px] mt-3">{scanMsg}</p>}
                </div>
              )}

              {scanLoading && (
                <div className="p-12 text-center">
                  <div className="w-12 h-12 border-2 border-white/20 border-t-white rounded-full animate-spin mx-auto mb-4"/>
                  <p className="text-[10px] uppercase tracking-widest text-neutral-500">Buscando producto...</p>
                  <p className="text-[9px] font-mono text-neutral-700 mt-2">{scanResult}</p>
                </div>
              )}

              {scanData && !scanLoading && (
                <div className="p-6">
                  {/* Info del producto */}
                  <div className={`p-4 border mb-5 ${scanData.fromLocal?'border-emerald-500/20 bg-emerald-500/5':scanData.notFound?'border-orange-400/20 bg-orange-400/5':'border-white/10 bg-white/[0.02]'}`}>
                    {scanData.fromLocal ? (
                      <>
                        <div className="flex items-center gap-2 mb-1">
                          <CheckCircle size={14} className="text-emerald-400"/>
                          <p className="text-[9px] text-emerald-400 uppercase font-black tracking-widest">Producto encontrado en inventario</p>
                        </div>
                        <p className="text-white font-bold">{scanData.product.nombre}</p>
                        <p className="text-[10px] text-neutral-500 mt-0.5">
                          Stock actual: {scanData.product.stockActual} {scanData.product.unidad}
                        </p>
                      </>
                    ) : scanData.notFound ? (
                      <>
                        <p className="text-[9px] text-orange-400 uppercase font-black tracking-widest mb-1">Producto no encontrado en base de datos</p>
                        <p className="text-[10px] text-neutral-500">Código: {scanData.barcode}</p>
                        <p className="text-[10px] text-neutral-600 mt-1">Ingresa el nombre manualmente abajo</p>
                        <input type="text" placeholder="Nombre del producto"
                          value={scanData.nombre} onChange={e => setScanData((d:any)=>({...d, nombre:e.target.value}))}
                          className="w-full mt-3 bg-transparent border-b border-white/10 py-2 outline-none text-[11px] text-white focus:border-white transition-colors"/>
                      </>
                    ) : (
                      <>
                        <div className="flex gap-3">
                          {scanData.imagen && <img src={scanData.imagen} alt="" className="w-12 h-12 object-contain rounded shrink-0"/>}
                          <div>
                            <p className="text-white font-bold leading-tight">{scanData.nombre || 'Sin nombre'}</p>
                            {scanData.marca && <p className="text-[10px] text-neutral-500">{scanData.marca}</p>}
                            {scanData.cantidad && <p className="text-[10px] text-neutral-600">{scanData.cantidad}</p>}
                            <p className="text-[9px] text-neutral-700 font-mono mt-1">{scanData.barcode}</p>
                          </div>
                        </div>
                        {/* Editar nombre si viene mal */}
                        <input type="text" placeholder="Editar nombre si es necesario"
                          value={scanData.nombre} onChange={e => setScanData((d:any)=>({...d, nombre:e.target.value}))}
                          className="w-full mt-3 bg-transparent border-b border-white/5 py-2 outline-none text-[11px] text-white/60 focus:border-white focus:text-white transition-colors"/>
                      </>
                    )}
                  </div>

                  {/* Cantidad y costo */}
                  <div className="grid grid-cols-2 gap-3 mb-4">
                    <div>
                      <label className="text-[8px] uppercase font-black text-neutral-500 tracking-widest block mb-1">
                        Cantidad recibida *
                      </label>
                      <input type="number" inputMode="decimal" value={compraCantidad}
                        onChange={e=>setCompraCantidad(e.target.value)} placeholder="0"
                        className="w-full bg-transparent border-b border-white/10 py-2 outline-none text-center font-serif text-2xl italic text-white focus:border-white transition-colors"/>
                    </div>
                    <div>
                      <label className="text-[8px] uppercase font-black text-neutral-500 tracking-widest block mb-1">
                        Costo unit. $
                      </label>
                      <input type="number" inputMode="decimal" value={compraCosto}
                        onChange={e=>setCompraCosto(e.target.value)} placeholder="0"
                        className="w-full bg-transparent border-b border-white/10 py-2 outline-none text-center font-serif text-2xl italic text-white focus:border-white transition-colors"/>
                    </div>
                  </div>
                  <input type="text" value={compraProveedor} onChange={e=>setCompraProveedor(e.target.value)}
                    placeholder="Proveedor (opcional)"
                    className="w-full bg-transparent border-b border-white/10 py-2 outline-none text-[11px] text-white placeholder-white/20 focus:border-white transition-colors mb-5"/>

                  <div className="flex gap-3">
                    <button onClick={() => { scannedRef.current = false; setScanData(null); setScanResult(''); setShowScanner(false); setTimeout(() => setShowScanner(true), 30); }}
                      className="flex-1 py-3 border border-white/10 text-[9px] font-black uppercase tracking-widest text-white/40 hover:bg-white/5 transition-all">
                      ↩ Escanear otro
                    </button>
                    <button onClick={confirmarCompraEscaneada} disabled={!compraCantidad}
                      className="flex-1 py-3 bg-white text-black text-[9px] font-black uppercase tracking-widest active:scale-95 disabled:opacity-30 transition-all">
                      ✓ Agregar al stock
                    </button>
                  </div>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ══════════════════════════════════════════════════════════════════════
          MODAL MERMA
      ══════════════════════════════════════════════════════════════════════ */}
      <AnimatePresence>
        {showMerma && (
          <motion.div initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}}
            className="fixed inset-0 z-[200] flex items-end md:items-center justify-center bg-black/95 backdrop-blur-xl">
            <motion.div initial={{y:'100%'}} animate={{y:0}} exit={{y:'100%'}} transition={{type:'spring',damping:30}}
              className="bg-[#0A0A0A] border border-white/10 p-6 md:p-10 w-full md:max-w-md relative rounded-t-2xl md:rounded-none">
              <button onClick={()=>{setShowMerma(false);setMermaProducto(null);setMermaCantidad('');}}
                className="absolute top-5 right-5 text-neutral-500"><X size={20}/></button>
              <p className="text-[9px] tracking-[0.5em] text-neutral-500 uppercase font-bold mb-0.5">Registrar</p>
              <h2 className="font-serif italic text-3xl mb-6">Merma / Pérdida.</h2>

              {!mermaProducto ? (
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {products.map(p => (
                    <button key={p.id} onClick={() => setMermaProducto(p)}
                      className="w-full text-left p-3 border border-white/5 hover:border-white/20 transition-all flex justify-between items-center">
                      <span className="text-[11px] font-bold text-white">{p.nombre}</span>
                      <span className="text-[10px] text-neutral-500">{p.stockActual} {p.unidad}</span>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="p-3 border border-red-500/20 bg-red-500/5 flex justify-between items-center">
                    <div>
                      <p className="text-[11px] font-bold text-white">{mermaProducto.nombre}</p>
                      <p className="text-[9px] text-neutral-500">Stock: {mermaProducto.stockActual} {mermaProducto.unidad}</p>
                    </div>
                    <button onClick={()=>setMermaProducto(null)} className="text-neutral-600 hover:text-white"><X size={14}/></button>
                  </div>
                  <div>
                    <label className="text-[8px] uppercase font-black text-neutral-500 tracking-widest block mb-1">Cantidad perdida</label>
                    <input type="number" inputMode="decimal" value={mermaCantidad} onChange={e=>setMermaCantidad(e.target.value)}
                      placeholder="0" className="w-full bg-transparent border-b border-white/10 py-2 outline-none text-center font-serif text-3xl italic text-white focus:border-white transition-colors"/>
                  </div>
                  <div>
                    <label className="text-[8px] uppercase font-black text-neutral-500 tracking-widest block mb-2">Motivo</label>
                    <div className="flex flex-wrap gap-2">
                      {MOTIVOS_MERMA.map(m => (
                        <button key={m} onClick={() => setMermaMotivo(m)}
                          className={`px-3 py-1.5 text-[8px] font-black uppercase border transition-all ${mermaMotivo===m?'bg-red-500 text-white border-red-500':'border-white/10 text-white/40 hover:border-white/30'}`}>
                          {m}
                        </button>
                      ))}
                    </div>
                  </div>
                  <button onClick={confirmarMerma} disabled={!mermaCantidad}
                    className="w-full py-4 bg-red-500 text-white text-[10px] font-black uppercase tracking-widest active:scale-95 disabled:opacity-30 transition-all">
                    Registrar Merma
                  </button>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ══════════════════════════════════════════════════════════════════════
          MODAL NUEVO PRODUCTO MANUAL
      ══════════════════════════════════════════════════════════════════════ */}
      <AnimatePresence>
        {showAddProduct && (
          <motion.div initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}}
            className="fixed inset-0 z-[200] flex items-end md:items-center justify-center bg-black/95 backdrop-blur-xl">
            <motion.div initial={{y:'100%'}} animate={{y:0}} exit={{y:'100%'}} transition={{type:'spring',damping:30}}
              className="bg-[#0A0A0A] border border-white/10 p-6 md:p-10 w-full md:max-w-lg relative rounded-t-2xl md:rounded-none overflow-y-auto"
              style={{maxHeight:'92vh'}}>
              <button onClick={()=>setShowAddProduct(false)} className="absolute top-5 right-5 text-neutral-500"><X size={20}/></button>
              <p className="text-[9px] tracking-[0.5em] text-neutral-500 uppercase font-bold mb-0.5">Manual</p>
              <h2 className="font-serif italic text-3xl mb-6">Nuevo Producto.</h2>

              <div className="space-y-4">
                <input type="text" placeholder="Nombre del producto *" value={newProd.nombre}
                  onChange={e=>setNewProd(p=>({...p,nombre:e.target.value}))}
                  className="w-full bg-transparent border-b border-white/10 py-3 outline-none text-[13px] text-white placeholder-white/20 focus:border-white transition-colors"/>

                <input type="text" placeholder="Código de barras (opcional)" value={newProd.barcode}
                  onChange={e=>setNewProd(p=>({...p,barcode:e.target.value}))}
                  className="w-full bg-transparent border-b border-white/10 py-2 outline-none text-[11px] font-mono text-white placeholder-white/20 focus:border-white transition-colors"/>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[8px] uppercase font-black text-neutral-500 tracking-widest block mb-2">Categoría</label>
                    <div className="flex flex-wrap gap-1">
                      {CATEGORIAS.map(c => (
                        <button key={c} onClick={()=>setNewProd(p=>({...p,categoria:c}))}
                          className={`px-2 py-1 text-[8px] font-black uppercase border transition-all ${newProd.categoria===c?'bg-white text-black border-white':'border-white/10 text-white/30'}`}>
                          {c}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="text-[8px] uppercase font-black text-neutral-500 tracking-widest block mb-2">Unidad</label>
                    <div className="flex flex-wrap gap-1">
                      {UNIDADES.map(u => (
                        <button key={u} onClick={()=>setNewProd(p=>({...p,unidad:u}))}
                          className={`px-2 py-1 text-[8px] font-black uppercase border transition-all ${newProd.unidad===u?'bg-white text-black border-white':'border-white/10 text-white/30'}`}>
                          {u}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  {[
                    { key:'stockActual', label:'Stock inicial', placeholder:'0' },
                    { key:'stockMinimo', label:'Stock mínimo', placeholder:'2' },
                    { key:'costo',       label:'Costo unit. $', placeholder:'0' },
                  ].map(({ key, label, placeholder }) => (
                    <div key={key}>
                      <label className="text-[8px] uppercase font-black text-neutral-500 tracking-widest block mb-1">{label}</label>
                      <input type="number" inputMode="decimal" placeholder={placeholder}
                        value={(newProd as any)[key]} onChange={e=>setNewProd(p=>({...p,[key]:e.target.value}))}
                        className="w-full bg-transparent border-b border-white/10 py-2 outline-none text-center font-serif text-xl italic text-white focus:border-white transition-colors"/>
                    </div>
                  ))}
                </div>

                <input type="text" placeholder="Proveedor (opcional)" value={newProd.proveedor}
                  onChange={e=>setNewProd(p=>({...p,proveedor:e.target.value}))}
                  className="w-full bg-transparent border-b border-white/10 py-2 outline-none text-[11px] text-white placeholder-white/20 focus:border-white transition-colors"/>

                <button onClick={guardarProductoManual} disabled={!newProd.nombre}
                  className="w-full py-4 bg-white text-black text-[10px] font-black uppercase tracking-widest active:scale-95 disabled:opacity-30 transition-all mt-2">
                  Guardar Producto
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="fixed inset-0 pointer-events-none opacity-[0.03] z-[-1] bg-[url('https://grainy-gradients.vercel.app/noise.svg')]"/>
    </div>
  );
}

// ─── VISTA DE RECETAS / FOOD COST ─────────────────────────────────────────────
function RecetasView({ products, recipes, onEdit }: { products: Product[]; recipes: Record<string, RecipeIngredient[]>; onEdit: (m: MenuItem) => void }) {
  const [availability, setAvailability] = useState<Record<string, boolean>>({});
  const loadAvailability = useCallback(async () => {
    try { const r = await fetch('/api/availability', { cache: 'no-store' }); if (r.ok) setAvailability(await r.json()); } catch { /**/ }
  }, []);
  useEffect(() => { loadAvailability(); }, [loadAvailability]);
  const toggleAvailable = async (item: MenuItem) => {
    const isCurrentlyUnavailable = availability[String(item.id)] === false;
    const available = isCurrentlyUnavailable; // toggle
    setAvailability(a => {
      const n = { ...a };
      if (available) delete n[String(item.id)]; else n[String(item.id)] = false;
      return n;
    });
    await fetch('/api/availability', {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ menuItemId: item.id, available, name: item.name })
    });
    logActivity(available ? 'item_available' : 'item_unavailable', item.name);
  };

  const items = useMemo(() => allMenuItems().map(it => ({
    ...it,
    recipe: recipes[String(it.id)] || it.recipe,
  })), [recipes]);

  const totals = useMemo(() => {
    let totalRevenue = 0, totalCost = 0, defined = 0;
    items.forEach(it => {
      totalRevenue += it.price;
      const c = costOf(it, products);
      totalCost   += c;
      if (it.recipe && it.recipe.length > 0) defined++;
    });
    return { totalRevenue, totalCost, defined, total: items.length };
  }, [items, products]);

  const avgMargin = totals.totalRevenue > 0 ? ((totals.totalRevenue - totals.totalCost) / totals.totalRevenue) * 100 : 0;

  return (
    <>
      {/* KPIs food cost */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-px border border-white/5 bg-white/[0.02] p-px mb-6">
        <KpiBox label="Platos definidos"   val={`${totals.defined}/${totals.total}`} sub="Con receta"/>
        <KpiBox label="Costo total recetas" val={`$${Math.round(totals.totalCost).toLocaleString('es-CL')}`} sub="Suma food cost"/>
        <KpiBox label="Venta total menú"    val={`$${Math.round(totals.totalRevenue).toLocaleString('es-CL')}`} sub="A precio carta"/>
        <KpiBox label="Margen promedio"     val={`${avgMargin.toFixed(0)}%`} sub="Bruto" highlight={avgMargin > 60} alert={avgMargin < 30 && totals.defined > 0}/>
      </div>

      {/* Lista por categoría */}
      {Object.entries(MENU_DATA).map(([cat, list]) => (
        <div key={cat} className="mb-8">
          <p className="text-[10px] uppercase tracking-[0.4em] text-neutral-500 font-black mb-3 flex items-center gap-2">
            <ChefHat size={12}/> {cat}
          </p>
          <div className="space-y-1">
            {list.map(base => {
              const it: MenuItem = { ...base, recipe: recipes[String(base.id)] || base.recipe };
              const c = costOf(it, products);
              const m = marginPct(it, products);
              const has = it.recipe && it.recipe.length > 0;
              const unavailable = availability[String(it.id)] === false;
              return (
                <div key={it.id}
                  className={`border flex items-center gap-4 px-4 py-3 transition-all ${unavailable ? 'border-red-500/20 bg-red-500/[0.05] opacity-60' : !has ? 'border-orange-400/20 bg-orange-400/[0.03] hover:bg-orange-400/[0.06]' : 'border-white/[0.04] bg-white/[0.01] hover:bg-white/[0.03]'}`}>
                  <button onClick={() => onEdit(it)} className="flex-1 min-w-0 text-left">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-[12px] font-bold text-white">{it.name}</p>
                      <span className="text-[8px] text-neutral-600 border border-white/5 px-1.5 py-0.5 uppercase font-bold">{it.sub}</span>
                      {!has && !unavailable && <span className="text-[8px] text-orange-400 uppercase font-black">Sin receta</span>}
                      {unavailable && <span className="text-[8px] text-red-400 uppercase font-black">⊘ No disponible</span>}
                    </div>
                    {has && (
                      <p className="text-[10px] text-neutral-600 mt-1 leading-tight">
                        {it.recipe!.map(r => {
                          const p = products.find(p => p.id === r.productId);
                          return p ? `${r.cantidad} ${p.unidad} ${p.nombre}` : `(${r.cantidad}×?)`;
                        }).join(' · ')}
                      </p>
                    )}
                  </button>
                  <div className="text-right shrink-0">
                    <p className="font-serif italic text-base text-white">${it.price.toLocaleString('es-CL')}</p>
                    <p className="text-[8px] text-neutral-600 uppercase">Precio carta</p>
                  </div>
                  <div className="text-right shrink-0 min-w-[88px]">
                    <p className={`font-serif italic text-base ${c === 0 ? 'text-white/30' : 'text-orange-400'}`}>${Math.round(c).toLocaleString('es-CL')}</p>
                    <p className="text-[8px] text-neutral-600 uppercase">Food cost</p>
                  </div>
                  <div className="text-right shrink-0 min-w-[64px]">
                    <p className={`font-serif italic text-lg ${m === 0 ? 'text-white/30' : m > 60 ? 'text-emerald-400' : m > 30 ? 'text-white' : 'text-red-400'}`}>
                      {has ? `${m.toFixed(0)}%` : '—'}
                    </p>
                    <p className="text-[8px] text-neutral-600 uppercase">Margen</p>
                  </div>
                  <button onClick={() => toggleAvailable(it)}
                    title={unavailable ? 'Marcar disponible' : 'Marcar agotado'}
                    className={`shrink-0 px-2.5 py-1.5 border text-[10px] font-black uppercase tracking-widest transition-all ${unavailable ? 'bg-red-500/20 text-red-300 border-red-500/40 hover:bg-red-500/30' : 'border-white/10 text-white/30 hover:text-red-400 hover:border-red-500/30'}`}>
                    {unavailable ? '↺' : '⊘'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </>
  );
}

function KpiBox({ label, val, sub, highlight, alert }: any) {
  return (
    <div className={`p-4 md:p-6 text-center ${highlight ? 'bg-emerald-500/10' : alert ? 'bg-red-500/10' : ''}`}>
      <p className={`text-[8px] uppercase font-black tracking-widest mb-1 ${alert ? 'text-red-400' : highlight ? 'text-emerald-400' : 'text-neutral-500'}`}>{label}</p>
      <p className={`font-serif italic text-2xl md:text-3xl ${alert ? 'text-red-400' : highlight ? 'text-emerald-400' : 'text-white'}`}>{val}</p>
      <p className="text-[8px] uppercase font-bold mt-0.5 text-neutral-600">{sub}</p>
    </div>
  );
}

// ─── EDITOR DE RECETA ─────────────────────────────────────────────────────────
function RecipeEditor({ item, products, initial, onClose, onSave }: {
  item: MenuItem; products: Product[]; initial: RecipeIngredient[];
  onClose: () => void; onSave: (r: RecipeIngredient[]) => void;
}) {
  const [recipe, setRecipe] = useState<RecipeIngredient[]>(initial);
  const [search, setSearch] = useState('');

  const filtered = products.filter(p =>
    !recipe.some(r => r.productId === p.id) &&
    (p.nombre.toLowerCase().includes(search.toLowerCase()) || search === '')
  ).slice(0, 8);

  const cost = recipe.reduce((s, r) => {
    const p = products.find(p => p.id === r.productId);
    return s + (p?.costo || 0) * r.cantidad;
  }, 0);
  const margin = item.price > 0 ? ((item.price - cost) / item.price) * 100 : 0;

  return (
    <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }}
      className="fixed inset-0 z-[300] flex items-end md:items-center justify-center bg-black/95 backdrop-blur-xl">
      <motion.div initial={{ y:'100%' }} animate={{ y:0 }} exit={{ y:'100%' }} transition={{ type:'spring', damping:30 }}
        className="bg-[#0A0A0A] border border-white/10 w-full md:max-w-2xl rounded-t-2xl md:rounded-none overflow-hidden flex flex-col"
        style={{ maxHeight:'92vh' }}>
        <div className="p-6 border-b border-white/5 flex items-start justify-between">
          <div>
            <p className="text-[9px] tracking-[0.5em] text-neutral-500 uppercase font-bold mb-0.5">Receta</p>
            <h2 className="font-serif italic text-3xl">{item.name}</h2>
            <p className="text-[10px] text-neutral-500 mt-1">Precio carta: <span className="text-white font-bold">${item.price.toLocaleString('es-CL')}</span></p>
          </div>
          <button onClick={onClose} className="text-neutral-500"><X size={20}/></button>
        </div>

        <div className="p-6 overflow-y-auto flex-1">
          {/* Ingredientes actuales */}
          <p className="text-[9px] uppercase tracking-widest text-neutral-500 font-bold mb-2">Ingredientes ({recipe.length})</p>
          <div className="space-y-2 mb-6">
            {recipe.length === 0 && <p className="text-neutral-700 italic text-sm py-4 text-center">Sin ingredientes. Agrega abajo.</p>}
            {recipe.map((r, i) => {
              const p = products.find(p => p.id === r.productId);
              if (!p) return null;
              const subCost = p.costo * r.cantidad;
              return (
                <div key={r.productId} className="flex items-center gap-3 p-3 border border-white/5 bg-white/[0.02]">
                  <div className="flex-1 min-w-0">
                    <p className="text-[11px] font-bold text-white">{p.nombre}</p>
                    <p className="text-[9px] text-neutral-600">${p.costo.toLocaleString('es-CL')}/{p.unidad} · subtotal ${Math.round(subCost).toLocaleString('es-CL')}</p>
                  </div>
                  <input
                    type="number" inputMode="decimal" step="0.01" min="0"
                    value={r.cantidad}
                    onChange={e => setRecipe(rec => rec.map((x, j) => j === i ? { ...x, cantidad: parseFloat(e.target.value) || 0 } : x))}
                    className="w-20 bg-transparent border-b border-white/10 py-1 outline-none text-center font-serif text-lg text-white focus:border-white"
                  />
                  <span className="text-[10px] text-neutral-500 w-12">{p.unidad}</span>
                  <button onClick={() => setRecipe(rec => rec.filter((_, j) => j !== i))} className="text-red-500 active:bg-red-500/20 p-1"><X size={14}/></button>
                </div>
              );
            })}
          </div>

          {/* Buscar y añadir */}
          <p className="text-[9px] uppercase tracking-widest text-neutral-500 font-bold mb-2">Añadir ingrediente</p>
          <div className="flex items-center gap-2 mb-3 border border-white/10 px-3 py-2 bg-white/[0.02]">
            <Search size={13} className="text-white/30"/>
            <input
              type="text" value={search} onChange={e => setSearch(e.target.value)}
              placeholder="Buscar producto..."
              className="bg-transparent outline-none text-[11px] text-white placeholder-white/20 w-full"
            />
          </div>
          <div className="space-y-1 max-h-40 overflow-y-auto">
            {filtered.map(p => (
              <button key={p.id} onClick={() => { setRecipe(rec => [...rec, { productId: p.id, cantidad: 1 }]); setSearch(''); }}
                className="w-full text-left flex justify-between items-center p-2 border border-white/[0.04] hover:border-white/20 active:bg-white/5 transition-all">
                <span className="text-[11px] font-bold text-white">{p.nombre}</span>
                <span className="text-[9px] text-neutral-500">${p.costo.toLocaleString('es-CL')}/{p.unidad}</span>
              </button>
            ))}
            {filtered.length === 0 && search && <p className="text-neutral-700 italic text-xs text-center py-3">Sin coincidencias.</p>}
          </div>
        </div>

        {/* Footer con costos */}
        <div className="p-6 border-t border-white/5 grid grid-cols-3 gap-3">
          <div className="text-center">
            <p className="text-[8px] uppercase font-black text-neutral-500 tracking-widest">Costo</p>
            <p className="font-serif italic text-2xl text-orange-400">${Math.round(cost).toLocaleString('es-CL')}</p>
          </div>
          <div className="text-center">
            <p className="text-[8px] uppercase font-black text-neutral-500 tracking-widest">Ganancia</p>
            <p className="font-serif italic text-2xl text-white">${Math.round(item.price - cost).toLocaleString('es-CL')}</p>
          </div>
          <div className="text-center">
            <p className="text-[8px] uppercase font-black text-neutral-500 tracking-widest">Margen</p>
            <p className={`font-serif italic text-2xl ${margin > 60 ? 'text-emerald-400' : margin > 30 ? 'text-white' : 'text-red-400'}`}>{margin.toFixed(0)}%</p>
          </div>
        </div>
        <div className="px-6 pb-6">
          <button onClick={() => onSave(recipe.filter(r => r.cantidad > 0))}
            className="w-full py-4 bg-white text-black text-[10px] font-black uppercase tracking-widest active:scale-95 transition-all">
            Guardar receta
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

// ─── INPUT MANUAL DE CÓDIGO ───────────────────────────────────────────────────
function ManualBarcodeInput({ onSubmit }: { onSubmit: (code: string) => void }) {
  const [val, setVal] = useState('');
  return (
    <div className="flex gap-2">
      <input
        type="number" inputMode="numeric" value={val}
        onChange={e => setVal(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter' && val.trim()) { onSubmit(val.trim()); setVal(''); } }}
        placeholder="7801610000450"
        className="flex-1 bg-transparent border-b border-white/10 py-3 outline-none text-center font-mono text-lg text-white placeholder-white/20 focus:border-white transition-colors"
      />
      <button
        onClick={() => { if (val.trim()) { onSubmit(val.trim()); setVal(''); } }}
        disabled={!val.trim()}
        className="px-4 py-2 bg-white text-black text-[9px] font-black uppercase tracking-widest disabled:opacity-30 active:scale-95 transition-all shrink-0"
      >
        Buscar
      </button>
    </div>
  );
}
