"use client";
export default function OfflinePage() {
  return (
    <div className="min-h-screen bg-[#050505] text-white flex flex-col items-center justify-center gap-8" style={{ fontFamily: 'Inter, sans-serif' }}>
      <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;1,300&display=swap" rel="stylesheet"/>
      <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center">
        <span className="text-3xl">📡</span>
      </div>
      <div className="text-center">
        <p className="text-[10px] tracking-[0.6em] uppercase font-black text-neutral-500 mb-3">Sin conexión</p>
        <h1 className="font-serif italic text-5xl mb-4">Modo Offline.</h1>
        <p className="text-neutral-500 text-sm max-w-xs text-center leading-relaxed">
          No hay conexión a internet. Las páginas que visitaste anteriormente pueden seguir funcionando.
        </p>
      </div>
      <button onClick={() => window.location.reload()}
        className="px-8 py-4 border border-white/10 text-[10px] font-black uppercase tracking-widest hover:bg-white/5 transition-all">
        Reintentar
      </button>
    </div>
  );
}
