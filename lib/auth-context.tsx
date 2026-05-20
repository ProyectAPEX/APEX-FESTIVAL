"use client";
import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';

export type Role = 'admin' | 'cajero' | 'garzon' | 'cocina';

export interface AuthUser {
  name: string;
  role: Role;
  pin: string; // hash o pin plano por simplicidad (4 dígitos)
}

// PINs por defecto — cámbialos en producción
// Ojo: estos pines son visibles en el bundle. Para alta seguridad,
// mover a /api/auth/login y comparar server-side con bcrypt.
const DEFAULT_USERS: AuthUser[] = [
  { name: 'Administrador',  role: 'admin',  pin: '1234' },
  { name: 'Cajero',         role: 'cajero', pin: '2222' },
  { name: 'Garzón',         role: 'garzon', pin: '3333' },
  { name: 'Cocina',         role: 'cocina', pin: '4444' },
];

const SESSION_KEY = 'apex_session';

interface SessionState {
  role: Role;
  name: string;
  since: number;
}

interface Ctx {
  session: SessionState | null;
  loginWithPin: (pin: string) => AuthUser | null;
  logout: () => void;
  hasRole: (...roles: Role[]) => boolean;
}

const AuthCtx = createContext<Ctx>({
  session: null,
  loginWithPin: () => null,
  logout: () => {},
  hasRole: () => false,
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<SessionState | null>(null);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      if (raw) setSession(JSON.parse(raw));
    } catch { /**/ }
  }, []);

  const loginWithPin = useCallback((pin: string): AuthUser | null => {
    const user = DEFAULT_USERS.find(u => u.pin === pin);
    if (!user) {
      // Log de intento fallido (sin exponer el pin)
      try {
        fetch('/api/activity', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'login_failed', detail: `pin len=${pin.length}` }),
        }).catch(() => {});
      } catch { /**/ }
      return null;
    }
    const s: SessionState = { role: user.role, name: user.name, since: Date.now() };
    setSession(s);
    try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(s)); } catch { /**/ }
    // Log de login exitoso (con timeout para que el interceptor lea ya la sesión)
    setTimeout(() => {
      fetch('/api/activity', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'login', detail: `${user.name} (${user.role})` }),
      }).catch(() => {});
    }, 50);
    return user;
  }, []);

  const logout = useCallback(() => {
    try {
      fetch('/api/activity', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'logout' }),
      }).catch(() => {});
    } catch { /**/ }
    setSession(null);
    try { sessionStorage.removeItem(SESSION_KEY); } catch { /**/ }
  }, []);

  const hasRole = useCallback((...roles: Role[]) => {
    if (!session) return false;
    if (session.role === 'admin') return true; // admin todo
    return roles.includes(session.role);
  }, [session]);

  return (
    <AuthCtx.Provider value={{ session, loginWithPin, logout, hasRole }}>
      {children}
    </AuthCtx.Provider>
  );
}

export const useAuth = () => useContext(AuthCtx);

// Roles que pueden acceder a cada ruta
export const ROUTE_ROLES: Record<string, Role[]> = {
  '/admin/caja':     ['admin', 'cajero'],
  '/admin/reporte':  ['admin', 'cajero'],
  '/admin/clientes': ['admin', 'cajero'],
  '/admin/mesas':    ['admin'],
  '/admin/backup':   ['admin'],
  '/garzones':       ['admin', 'cajero', 'garzon'],
  '/cocina':         ['admin', 'cocina'],
  '/cocina/tv':      ['admin', 'cocina'],
  '/inventario':     ['admin', 'cajero'],
};

// Devuelve los roles permitidos para una ruta (o vacío si no requiere auth)
export function rolesForPath(path: string): Role[] {
  // Match prefijo más largo
  const match = Object.keys(ROUTE_ROLES)
    .filter(k => path === k || path.startsWith(k + '/'))
    .sort((a, b) => b.length - a.length)[0];
  return match ? ROUTE_ROLES[match] : [];
}
