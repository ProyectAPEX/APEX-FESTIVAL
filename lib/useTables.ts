"use client";
import { useState, useEffect, useCallback } from "react";

// Hook compartido — sincroniza con el servidor cada 1.5s
export function useTables() {
  const [tables, setTablesState] = useState<Record<string, any>>({});

  const fetchTables = useCallback(async () => {
    try {
      const res = await fetch("/api/tables", { cache: "no-store" });
      if (res.ok) setTablesState(await res.json());
    } catch {}
  }, []);

  const setTables = useCallback(async (newTables: Record<string, any>) => {
    setTablesState(newTables);
    try {
      await fetch("/api/tables", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newTables),
      });
    } catch {}
  }, []);

  useEffect(() => {
    fetchTables();
    const iv = setInterval(fetchTables, 1500);
    return () => clearInterval(iv);
  }, [fetchTables]);

  return { tables, setTables };
}
