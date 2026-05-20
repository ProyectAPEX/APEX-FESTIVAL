"use client";
import React, { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { AuthProvider } from '@/lib/auth-context';
import { StoreProvider } from '@/lib/store-context';
import { RouteGuard } from '@/components/RouteGuard';
import { installOfflineQueue } from '@/lib/offline-queue';
import StockAlertBanner from '@/components/StockAlertBanner';
import { CloudOff } from 'lucide-react';

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '/';
  const [pending, setPending] = useState(0);

  useEffect(() => {
    installOfflineQueue(n => setPending(n));
  }, []);

  return (
    <StoreProvider>
      <AuthProvider>
        <RouteGuard path={pathname}>{children}</RouteGuard>
        <StockAlertBanner/>
        {pending > 0 && (
          <div className="fixed bottom-3 left-3 z-[999] bg-orange-500/90 text-black px-3 py-2 text-[10px] font-black uppercase tracking-widest flex items-center gap-2 shadow-2xl rounded-sm animate-pulse">
            <CloudOff size={12} />
            {pending} cambio{pending !== 1 ? 's' : ''} pendiente{pending !== 1 ? 's' : ''} de sincronizar
          </div>
        )}
      </AuthProvider>
    </StoreProvider>
  );
}
