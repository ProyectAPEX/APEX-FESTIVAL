"use client";
import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence, useMotionValue, useSpring, useTransform } from 'framer-motion';
import { X, Fingerprint, ArrowUpRight, Wallet, ChefHat, Users, Package } from 'lucide-react';
import Link from 'next/link';

const NAV = [
  { id: '01', title: 'DIRECTORIO',  desc: 'Control financiero',  path: '/admin/caja',   Icon: Wallet },
  { id: '02', title: 'COCINA',      desc: 'Producción & QR',     path: '/cocina',       Icon: ChefHat },
  { id: '03', title: 'GARZONES',    desc: 'Piso & servicio',     path: '/garzones',     Icon: Users },
  { id: '04', title: 'INVENTARIO',  desc: 'Stock & food cost',   path: '/inventario',   Icon: Package },
] as const;

export default function FestivalLogin() {
  const [showAuth, setShowAuth] = useState(false);

  // Mouse parallax para hero (muy sutil, sin perjudicar rendimiento)
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const sx = useSpring(mx, { stiffness: 60, damping: 18 });
  const sy = useSpring(my, { stiffness: 60, damping: 18 });
  const rotateY = useTransform(sx, [-1, 1], [-3, 3]);
  const rotateX = useTransform(sy, [-1, 1], [2, -2]);
  const heroX   = useTransform(sx, [-1, 1], [-8, 8]);
  const heroY   = useTransform(sy, [-1, 1], [-4, 4]);

  const heroRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (!heroRef.current) return;
      const r = heroRef.current.getBoundingClientRect();
      mx.set(((e.clientX - r.left) / r.width) * 2 - 1);
      my.set(((e.clientY - r.top) / r.height) * 2 - 1);
    };
    // Solo desktop — saltar en touch
    if (typeof window !== 'undefined' && !('ontouchstart' in window)) {
      window.addEventListener('mousemove', handler);
      return () => window.removeEventListener('mousemove', handler);
    }
  }, [mx, my]);

  return (
    <div ref={heroRef} className="fixed inset-0 bg-[#0A0A0A] text-[#F5F5F3] overflow-hidden" style={{ perspective: 1200 }}>
      <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;1,300;1,400&family=Inter:wght@100;200;300;400;700&display=swap" rel="stylesheet" />

      {/* Powered by Apex */}
      <div className="absolute top-5 left-0 right-0 flex justify-center z-30 pointer-events-none">
        <p className="text-[8px] tracking-[0.6em] uppercase font-sans" style={{ color: '#2a2a2a' }}>IMPULSADO POR APEX</p>
      </div>

      {/* Background con parallax */}
      <motion.div
        className="absolute inset-0 z-0"
        style={{ opacity: 0.15, x: heroX, y: heroY, scale: 1.05 }}
      >
        <img
          src="https://images.unsplash.com/photo-1514362545857-3bc16c4c7d1b?auto=format&fit=crop&q=80&w=2070"
          alt="" className="w-full h-full object-cover grayscale"
        />
        <div className="absolute inset-0" style={{ background: 'linear-gradient(to top, #0A0A0A 30%, transparent 70%)' }} />
      </motion.div>

      {/* Contenido principal con tilt 3D */}
      <motion.main
        className="relative z-20 h-full w-full flex flex-col justify-center px-6 md:px-24"
        style={{ rotateX, rotateY, transformStyle: 'preserve-3d' }}
      >
        {/* Título FESTIVAL */}
        <motion.div
          initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
          className="mb-10 md:mb-16"
          style={{ transform: 'translateZ(40px)' }}
        >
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
        </motion.div>

        {/* Navegación */}
        <motion.nav
          className="w-full max-w-5xl"
          style={{
            borderTop: '1px solid rgba(255,255,255,0.12)',
            borderBottom: '1px solid rgba(255,255,255,0.12)',
            transform: 'translateZ(20px)',
          }}
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4, duration: 0.8 }}
        >
          {NAV.map((item, i) => (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.6 + i * 0.08, duration: 0.6 }}
            >
              <Link
                href={item.path}
                className="flex items-center justify-between w-full group relative"
                style={{ padding: '20px 0', borderBottom: '1px solid rgba(255,255,255,0.06)' }}
              >
                {/* Indicador hover */}
                <span className="absolute left-0 top-1/2 -translate-y-1/2 w-0 h-[1px] bg-white group-hover:w-12 transition-all duration-500"/>

                <div className="flex items-center gap-4 group-hover:translate-x-3 transition-transform duration-500">
                  <span className="font-sans text-[10px] font-bold w-6" style={{ color: '#444' }}>{item.id}</span>
                  <item.Icon size={16} className="text-white/30 group-hover:text-white/80 transition-colors" strokeWidth={1.5} />
                  <div>
                    <p className="font-sans tracking-[0.18em] text-white group-hover:text-white/90" style={{ fontSize: '18px', fontWeight: 300 }}>{item.title}</p>
                    <p className="font-sans text-[10px] tracking-widest uppercase" style={{ color: '#555' }}>{item.desc}</p>
                  </div>
                </div>
                <ArrowUpRight size={18} className="text-white/20 group-hover:text-white group-hover:rotate-45 transition-all duration-500" strokeWidth={1.5} />
              </Link>
            </motion.div>
          ))}
        </motion.nav>

        {/* Footer */}
        <div className="absolute bottom-8 left-6 md:left-24 right-6 md:right-24 flex justify-between items-end" style={{ transform: 'translateZ(10px)' }}>
          <div className="font-sans" style={{ color: '#333', fontSize: '9px', letterSpacing: '0.4em', textTransform: 'uppercase', lineHeight: 2 }}>
            Acceso Exclusivo<br />
            <span style={{ color: '#666' }}>Santiago — 2026</span>
          </div>
          <button
            onClick={() => setShowAuth(true)}
            className="flex items-center gap-3 font-sans group"
            style={{ fontSize: '9px', letterSpacing: '0.3em', textTransform: 'uppercase', fontWeight: 700, color: '#444', borderBottom: '1px solid rgba(255,255,255,0.08)', paddingBottom: '4px' }}
          >
            <span className="group-hover:text-white transition-colors">System Core</span>
            <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
          </button>
        </div>
      </motion.main>

      {/* Modal de seguridad */}
      <AnimatePresence>
        {showAuth && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-[300] flex items-center justify-center p-6"
            style={{ backgroundColor: 'rgba(5,5,5,0.97)', backdropFilter: 'blur(20px)' }}
          >
            <motion.div
              initial={{ y: 30, opacity: 0, rotateX: -8 }}
              animate={{ y: 0, opacity: 1, rotateX: 0 }}
              exit={{ y: -20, opacity: 0 }}
              transition={{ type: 'spring', damping: 24 }}
              className="w-full max-w-sm text-center relative p-10"
              style={{ background: '#0D0D0D', border: '1px solid rgba(255,255,255,0.07)', transformStyle: 'preserve-3d' }}
            >
              <button onClick={() => setShowAuth(false)} className="absolute top-6 right-6" style={{ color: '#444' }}>
                <X size={24} strokeWidth={1} />
              </button>
              <Fingerprint size={48} strokeWidth={0.5} className="mx-auto mb-8" style={{ color: '#444' }} />
              <p className="font-sans mb-10" style={{ fontSize: '10px', letterSpacing: '1em', color: '#555', textTransform: 'uppercase' }}>
                Acceso Seguro
              </p>
              <div className="space-y-8 mb-10">
                <input type="text" placeholder="IDENTIDAD"
                  className="w-full bg-transparent outline-none text-center text-white font-sans"
                  style={{ borderBottom: '1px solid rgba(255,255,255,0.1)', padding: '12px 0', fontSize: '11px', letterSpacing: '0.5em' }}/>
                <input type="password" placeholder="CLAVE"
                  className="w-full bg-transparent outline-none text-center text-white font-sans"
                  style={{ borderBottom: '1px solid rgba(255,255,255,0.1)', padding: '12px 0', fontSize: '11px', letterSpacing: '0.5em' }}/>
              </div>
              <button className="w-full font-sans font-black"
                style={{ background: 'white', color: 'black', padding: '16px', fontSize: '10px', letterSpacing: '0.5em', textTransform: 'uppercase' }}>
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
        @media (prefers-reduced-motion: reduce) {
          * { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; }
        }
      `}</style>
    </div>
  );
}
