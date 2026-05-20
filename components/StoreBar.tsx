"use client";
import React, { useState } from 'react';
import { UserCircle, LogOut, ChevronDown } from 'lucide-react';
import { useAuth } from '@/lib/auth-context';

// Selector compacto de sesión (la multi-sucursal está deshabilitada por ahora).
// Muestra el usuario activo y permite cerrar sesión.
export default function StoreBar({ compact }: { compact?: boolean }) {
  const { session, logout } = useAuth();
  const [open, setOpen] = useState(false);

  if (!session) return null;

  return (
    <div className="relative">
      <button onClick={() => setOpen(o => !o)}
        className={`flex items-center gap-2 ${compact ? 'px-2 py-1 text-[9px]' : 'px-3 py-2 text-[10px]'} border border-white/10 bg-black hover:bg-white/5 transition-all uppercase tracking-widest font-bold`}>
        <UserCircle size={compact ? 11 : 12} className="text-emerald-400"/>
        <span className="text-white truncate max-w-[110px]">{session.name}</span>
        <ChevronDown size={10} className={`transition-transform ${open ? 'rotate-180' : ''}`}/>
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-[60]" onClick={() => setOpen(false)}/>
          <div className="absolute right-0 mt-1 w-56 bg-[#0a0a0a] border border-white/10 shadow-xl z-[70]">
            <div className="p-3 border-b border-white/5">
              <span className="text-neutral-500 uppercase tracking-widest text-[8px] font-black">Sesión activa</span>
              <p className="text-white text-[12px] mt-1">{session.name}</p>
              <p className="text-[9px] text-neutral-600 uppercase mt-0.5">Rol: {session.role}</p>
            </div>
            <button onClick={() => { logout(); setOpen(false); }}
              className="w-full p-3 flex items-center justify-between text-[10px] text-red-400 hover:bg-red-500/10 transition-all">
              <span className="uppercase tracking-widest font-black">Cerrar sesión</span>
              <LogOut size={12}/>
            </button>
          </div>
        </>
      )}
    </div>
  );
}
