// src/context/createEntityContext.tsx
import React, { createContext, useCallback, useContext, useEffect, useState } from "react";

/**
 * Generic factory that creates a Provider + hook for any entity type.
 * loadFn should return Promise<T[]>
 */
export function createEntityContext<T>(loadFn: () => Promise<T[]>) {
  type Value = {
    items: T[];
    loadingInitial: boolean;
    setItems: (list: T[]) => void;
    push: (item: T) => void;
    update: (predicate: (x: T) => boolean, patch: Partial<T>) => void;
    remove: (predicate: (x: T) => boolean) => void;
    refreshIfEmpty: () => Promise<void>;
    forceRefresh: () => Promise<void>;
  };

  const Ctx = createContext<Value | null>(null);

  const Provider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [items, setItems] = useState<T[]>([]);
    const [loadingInitial, setLoadingInitial] = useState(true);

    const fetchInitial = useCallback(async () => {
      try {
        setLoadingInitial(true);
        const data = await loadFn();
        setItems(data ?? []);
      } catch (e) {
        console.warn("fetchInitial failed", e);
      } finally {
        setLoadingInitial(false);
      }
    }, []);

    const forceRefresh = useCallback(async () => {
      await fetchInitial();
    }, [fetchInitial]);

    const refreshIfEmpty = useCallback(async () => {
      if (items.length === 0) {
        await fetchInitial();
      } else {
        setLoadingInitial(false);
      }
    }, [items.length, fetchInitial]);

    const push = useCallback((item: T) => {
      setItems((prev) => {
        // avoid simple duplicates by shallow id checks if possible
        try {
          // common id fields — adjust as needed in specialized context
          const idFields = ["id", "Id", "Product_Id", "CustomerId", "OrderId", "TenantID"];
          const exists = prev.some((p: any) => {
            for (const f of idFields) {
              if (f in p && f in (item as any) && p[f] === (item as any)[f]) return true;
            }
            return false;
          });
          if (exists) return prev;
        } catch {}
        return [item, ...prev];
      });
    }, []);

    const update = useCallback((predicate: (x: T) => boolean, patch: Partial<T>) => {
      setItems((prev) => prev.map((x) => (predicate(x) ? { ...x, ...patch } : x)));
    }, []);

    const remove = useCallback((predicate: (x: T) => boolean) => {
      setItems((prev) => prev.filter((x) => !predicate(x)));
    }, []);

    useEffect(() => {
      fetchInitial();
    }, [fetchInitial]);

    return (
      <Ctx.Provider value={{ items, loadingInitial, setItems, push, update, remove, refreshIfEmpty, forceRefresh }}>
        {children}
      </Ctx.Provider>
    );
  };

  const useEntity = () => {
    const ctx = useContext(Ctx);
    if (!ctx) throw new Error("useEntity must be used inside its Provider");
    return ctx;
  };

  return { Provider, useEntity };
}
