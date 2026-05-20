"use client";
import { useState, useEffect, useCallback, useRef } from "react";

// Hook compartido — sincroniza con el servidor cada 1.5s
// Protege la UI: tras una escritura local, ignora el siguiente polling para
// evitar que un GET rezagado revierta la actualización optimista.
export function useTables() {
  const [tables, setTablesState] = useState<Record<string, any>>({});
  const lastWriteRef = useRef<number>(0);
  const inFlightRef = useRef<boolean>(false);

  const fetchTables = useCallback(async () => {
    if (inFlightRef.current) return;
    // Si escribimos hace <1.5s, saltar este tick para evitar revertir optimismo
    if (Date.now() - lastWriteRef.current < 1500) return;
    inFlightRef.current = true;
    try {
      const res = await fetch("/api/tables", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        // Si llegamos después de una escritura local, ignorar
        if (Date.now() - lastWriteRef.current < 1500) return;
        setTablesState(data);
      }
    } catch {
      /* offline tolerado */
    } finally {
      inFlightRef.current = false;
    }
  }, []);

  const setTables = useCallback(async (newTables: Record<string, any>) => {
    setTablesState(newTables);
    lastWriteRef.current = Date.now();
    try {
      await fetch("/api/tables", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newTables),
      });
    } catch {
      /* la próxima sync rehidrata */
    }
  }, []);

  useEffect(() => {
    fetchTables();
    const iv = setInterval(fetchTables, 1500);
    // Refrescar también al volver el foco a la pestaña/app
    const onFocus = () => fetchTables();
    if (typeof window !== 'undefined') {
      window.addEventListener('focus', onFocus);
      document.addEventListener('visibilitychange', onFocus);
    }
    return () => {
      clearInterval(iv);
      if (typeof window !== 'undefined') {
        window.removeEventListener('focus', onFocus);
        document.removeEventListener('visibilitychange', onFocus);
      }
    };
  }, [fetchTables]);

  return { tables, setTables };
}
