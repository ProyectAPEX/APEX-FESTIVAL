"use client";
import React from 'react';
import { motion } from 'framer-motion';
import { Lock, Shield, Users, ChefHat, Wallet } from 'lucide-react';
import { useAuth, Role, rolesForPath } from '@/lib/auth-context';

const ICONS: Record<Role, any> = {
  admin: Shield, cajero: Wallet, garzon: Users, cocina: ChefHat,
};

export function RouteGuard({ path, children }: { path: string; children: React.ReactNode }) {
  const { session, loginWithPin, hasRole } = useAuth();
  const required = rolesForPath(path);

  if (required.length === 0) return <>{children}</>;
  if (session && hasRole(...required)) return <>{children}</>;

  const denied = session && !hasRole(...required);
  return <PinGate
    pathLabel={pathLabel(path)}
    denied={denied}
    onLogin={loginWithPin}
  />;
}

function pathLabel(p: string) {
  if (p.startsWith('/admin/caja'))    return 'Caja / Directorio';
  if (p.startsWith('/admin/reporte')) return 'Reportes';
  if (p.startsWith('/garzones'))      return 'Garzones';
  if (p.startsWith('/cocina'))        return 'Cocina';
  if (p.startsWith('/inventario'))    return 'Inventario';
  return 'Acceso';
}

function PinGate({ pathLabel, denied, onLogin }: any) {
  const [pin, setPin] = React.useState('');
  const [err, setErr] = React.useState(false);

  const onDigit = (d: string) => {
    if (pin.length >= 4) return;
    const next = pin + d;
    setPin(next);
    if (next.length === 4) {
      const u = onLogin(next);
      if (u) {
        // Se loguea — el provider actualiza session y RouteGuard rerenderiza
      } else {
        setErr(true);
        setTimeout(() => { setPin(''); setErr(false); }, 700);
      }
    }
  };
  const onDel = () => setPin(p => p.slice(0, -1));

  return (
    <div className="fixed inset-0 bg-[#050505] flex flex-col items-center justify-center gap-8 text-white px-6 z-[1000]">
      <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;1,300&family=Inter:wght@100;300;400;600;800&display=swap" rel="stylesheet"/>
      <a href="/" className="absolute top-6 left-6 text-white/20 hover:text-white/60 transition-colors text-[9px] tracking-[0.4em] uppercase font-black">← Volver</a>

      <div className="flex flex-col items-center gap-3">
        <div className="w-14 h-14 bg-white/5 rounded-full flex items-center justify-center mb-2">
          <Lock size={22} className="text-white/40"/>
        </div>
        <p className="text-[10px] tracking-[0.6em] uppercase font-black text-neutral-500">{pathLabel}</p>
        <h1 className="font-serif italic text-4xl text-center" style={{ fontFamily: 'Cormorant Garamond, serif' }}>Acceso Seguro.</h1>
        {denied && <p className="text-[10px] tracking-widest text-red-400 uppercase font-black mt-2">Sesión sin permiso — usa otro PIN</p>}
      </div>

      <motion.div
        animate={err ? { x: [0, -10, 10, -10, 10, 0] } : {}}
        transition={{ duration: 0.4 }}
        className="flex gap-4"
      >
        {[0,1,2,3].map(i => (
          <div key={i} className={`w-4 h-4 rounded-full border-2 transition-all duration-150 ${i < pin.length ? 'bg-white border-white' : 'border-white/20'} ${err ? '!border-red-500 !bg-red-500' : ''}`}/>
        ))}
      </motion.div>

      <div className="grid grid-cols-3 gap-3 w-64">
        {['1','2','3','4','5','6','7','8','9','','0','⌫'].map((d, i) => (
          <button key={i} onClick={() => d === '⌫' ? onDel() : d ? onDigit(d) : null}
            className={`h-16 rounded-sm text-xl font-light transition-all active:scale-95 ${
              d === '' ? 'pointer-events-none' :
              d === '⌫' ? 'bg-white/5 text-white/40 hover:bg-white/10' :
              'bg-white/[0.06] hover:bg-white/10 text-white'
            }`}
          >{d}</button>
        ))}
      </div>
      {err && <p className="text-red-400 text-[10px] tracking-widest uppercase font-black">PIN incorrecto</p>}
    </div>
  );
}
