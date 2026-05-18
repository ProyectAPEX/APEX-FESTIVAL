"use client";
import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Fingerprint, ArrowUpRight } from 'lucide-react';
import Link from 'next/link';

export default function FestivalLogin() {
  const [showAuth, setShowAuth] = useState(false);

  return (
    <div className="fixed inset-0 bg-[#0A0A0A] text-[#F5F5F3]">
      <link
        href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;1,300;1,400&family=Inter:wght@100;200;300;400;700&display=swap"
        rel="stylesheet"
      />

      {/* Powered by Apex — apenas visible arriba */}
      <div className="absolute top-5 left-0 right-0 flex justify-center z-30 pointer-events-none select-none">
        <p
          className="text-[8px] tracking-[0.6em] uppercase font-sans"
          style={{ color: '#2a2a2a' }}
        >
          IMPULSADO POR APEX
        </p>
      </div>

      {/* Background — imagen muy oscura */}
      <div className="absolute inset-0 z-0" style={{ opacity: 0.15 }}>
        <img
          src="https://images.unsplash.com/photo-1514362545857-3bc16c4c7d1b?auto=format&fit=crop&q=80&w=2070"
          alt=""
          className="w-full h-full object-cover grayscale"
        />
        <div className="absolute inset-0" style={{ background: 'linear-gradient(to top, #0A0A0A 30%, transparent 70%)' }} />
      </div>

      {/* Contenido principal — visible inmediatamente */}
      <main className="relative z-20 h-full w-full flex flex-col justify-center px-6 md:px-24">

        {/* Título FESTIVAL */}
        <div className="mb-10 md:mb-20">
          <h1
            className="leading-none tracking-tighter uppercase text-white"
            style={{
              fontFamily: "'Cormorant Garamond', Georgia, serif",
              fontWeight: 300,
              fontSize: 'clamp(72px, 18vw, 200px)',
            }}
          >
            Festival
          </h1>
        </div>

        {/* Navegación */}
        <nav className="w-full max-w-5xl" style={{ borderTop: '1px solid rgba(255,255,255,0.12)', borderBottom: '1px solid rgba(255,255,255,0.12)' }}>
          {[
            { id: '01', title: 'DIRECTORIO', desc: 'Control Financiero', path: '/admin/caja' },
            { id: '02', title: 'COCINA', desc: 'Producción & Cocina', path: '/cocina' },
            { id: '03', title: 'GARZONES', desc: 'Piso & Servicio', path: '/garzones' },
            { id: '04', title: 'INVENTARIO', desc: 'Stock & Compras', path: '/inventario' },
          ].map((item) => (
            <Link
              key={item.id}
              href={item.path}
              className="flex items-center justify-between w-full"
              style={{
                padding: '20px 0',
                borderBottom: '1px solid rgba(255,255,255,0.06)',
              }}
            >
              <div className="flex items-center gap-4">
                <span className="font-sans text-[10px] font-bold" style={{ color: '#444' }}>
                  {item.id}
                </span>
                <div>
                  <p
                    className="font-sans tracking-[0.18em] text-white"
                    style={{ fontSize: '18px', fontWeight: 300 }}
                  >
                    {item.title}
                  </p>
                  <p className="font-sans text-[10px] tracking-widest uppercase" style={{ color: '#555' }}>
                    {item.desc}
                  </p>
                </div>
              </div>
              <ArrowUpRight size={18} style={{ color: '#444' }} strokeWidth={1.5} />
            </Link>
          ))}
        </nav>

        {/* Footer */}
        <div className="absolute bottom-8 left-6 md:left-24 right-6 md:right-24 flex justify-between items-end">
          <div className="font-sans" style={{ color: '#333', fontSize: '9px', letterSpacing: '0.4em', textTransform: 'uppercase', lineHeight: 2 }}>
            Acceso Exclusivo<br />
            <span style={{ color: '#666' }}>Santiago — 2026</span>
          </div>
          <button
            onClick={() => setShowAuth(true)}
            className="flex items-center gap-3 font-sans"
            style={{ fontSize: '9px', letterSpacing: '0.3em', textTransform: 'uppercase', fontWeight: 700, color: '#444', borderBottom: '1px solid rgba(255,255,255,0.08)', paddingBottom: '4px' }}
          >
            System Core
            <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
          </button>
        </div>
      </main>

      {/* Modal de seguridad */}
      <AnimatePresence>
        {showAuth && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-[300] flex items-center justify-center p-6"
            style={{ backgroundColor: 'rgba(5,5,5,0.97)', backdropFilter: 'blur(20px)' }}
          >
            <motion.div
              initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -20, opacity: 0 }}
              className="w-full max-w-sm text-center relative p-10"
              style={{ background: '#0D0D0D', border: '1px solid rgba(255,255,255,0.07)' }}
            >
              <button
                onClick={() => setShowAuth(false)}
                className="absolute top-6 right-6"
                style={{ color: '#444' }}
              >
                <X size={24} strokeWidth={1} />
              </button>
              <Fingerprint size={48} strokeWidth={0.5} className="mx-auto mb-8" style={{ color: '#444' }} />
              <p className="font-sans mb-10" style={{ fontSize: '10px', letterSpacing: '1em', color: '#555', textTransform: 'uppercase' }}>
                Acceso Seguro
              </p>
              <div className="space-y-8 mb-10">
                <input
                  type="text" placeholder="IDENTIDAD"
                  className="w-full bg-transparent outline-none text-center text-white font-sans"
                  style={{ borderBottom: '1px solid rgba(255,255,255,0.1)', padding: '12px 0', fontSize: '11px', letterSpacing: '0.5em' }}
                />
                <input
                  type="password" placeholder="CLAVE"
                  className="w-full bg-transparent outline-none text-center text-white font-sans"
                  style={{ borderBottom: '1px solid rgba(255,255,255,0.1)', padding: '12px 0', fontSize: '11px', letterSpacing: '0.5em' }}
                />
              </div>
              <button
                className="w-full font-sans font-black"
                style={{ background: 'white', color: 'black', padding: '16px', fontSize: '10px', letterSpacing: '0.5em', textTransform: 'uppercase' }}
              >
                Confirmar
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <style jsx global>{`
        * { -webkit-tap-highlight-color: transparent; }
        body { background-color: #0A0A0A; margin: 0; }
        ::-webkit-scrollbar { display: none; }
      `}</style>
    </div>
  );
}
