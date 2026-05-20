"use client";
import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';

export interface Store { id: string; name: string; address?: string; createdAt: number }

interface Ctx {
  store: Store | null;
  stores: Store[];
  setStoreId: (id: string) => void;
  refreshStores: () => Promise<void>;
}

const StoreCtx = createContext<Ctx>({
  store: null, stores: [], setStoreId: () => {}, refreshStores: async () => {},
});

const KEY = 'apex_store_id';

// Patch global de fetch: inyecta x-store, x-user, x-role en /api/*
function installFetchInterceptor(getStoreId: () => string) {
  if (typeof window === 'undefined') return;
  const w = window as any;
  if (w.__apexFetchPatched) return;
  w.__apexFetchPatched = true;
  const orig = window.fetch.bind(window);
  window.fetch = (input: any, init: any = {}) => {
    const url = typeof input === 'string' ? input : (input?.url || '');
    if (url.startsWith('/api/') || url.includes('/api/')) {
      const headers = new Headers(init.headers || (typeof input !== 'string' ? input?.headers : undefined));
      if (!headers.has('x-store')) headers.set('x-store', getStoreId());
      // Sesión: leer de sessionStorage (apex_session)
      try {
        const raw = sessionStorage.getItem('apex_session');
        if (raw && !headers.has('x-user')) {
          const s = JSON.parse(raw);
          if (s?.name) headers.set('x-user', encodeURIComponent(s.name));
          if (s?.role) headers.set('x-role', s.role);
        }
      } catch { /**/ }
      init = { ...init, headers };
    }
    return orig(input, init);
  };
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [stores, setStores]   = useState<Store[]>([]);
  const [storeId, _setStoreId] = useState<string>('default');

  // Init: leer de localStorage e instalar interceptor antes que cualquier fetch
  useEffect(() => {
    try { _setStoreId(localStorage.getItem(KEY) || 'default'); } catch { /**/ }
    installFetchInterceptor(() => {
      try { return localStorage.getItem(KEY) || 'default'; } catch { return 'default'; }
    });
  }, []);

  const refreshStores = useCallback(async () => {
    try {
      const res = await fetch('/api/stores', { cache: 'no-store' });
      if (res.ok) setStores(await res.json());
    } catch { /**/ }
  }, []);

  useEffect(() => { refreshStores(); }, [refreshStores]);

  const setStoreId = useCallback((id: string) => {
    _setStoreId(id);
    try { localStorage.setItem(KEY, id); } catch { /**/ }
    // Recargar para que todos los datos se refetcheen con la nueva tienda
    if (typeof window !== 'undefined') setTimeout(() => window.location.reload(), 100);
  }, []);

  const store = stores.find(s => s.id === storeId) || stores[0] || null;

  return (
    <StoreCtx.Provider value={{ store, stores, setStoreId, refreshStores }}>
      {children}
    </StoreCtx.Provider>
  );
}

export const useStore = () => useContext(StoreCtx);
