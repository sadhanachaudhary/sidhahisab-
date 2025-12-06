// src/context/CustomersContext.tsx
import { getSelectedTenant } from "@/services/TenantService";
import inventoryService from "@/services/inventoryService";
import React, { createContext, useCallback, useContext, useEffect, useState } from "react";

export type APICustomer = {
  TotalDebit?: number | null;
  TotalCredit?: number | null;
  CreatedDate?: string | null;
  GST?: any;
  CurrentBalance?: number;
  CustomerId: number;
  CustomerName?: string | null;
  Email?: string | null;
  Phone?: string | null;
  Address?: string | null;
  BillingAddress?: string | null;
  ShippingAddress?: string | null;
  ImageURL?: string | null;
  IsDeleted?: boolean | null;
  IsActive?: boolean | null;
  CustomerType?: string | null;
};

type PagedResponse<T> = {
  results: T[];
  currentPage: number;
  pageCount: number;
  pageSize: number;
  rowCount: number;
};

type CustomersContextValue = {
  items: APICustomer[];
  loading: boolean;
  loadingInitial: boolean;
  page: number;
  pageCount: number;
  rowCount: number;
  pageSize: number;
  search: string;
  setSearch: (s: string) => void;

  // data operations
  fetchCustomers: (pageNum?: number, q?: string) => Promise<void>;
  deleteCustomer: (customerId: number) => Promise<void>;

  // cache helpers
  setItems: (items: APICustomer[]) => void;
  push: (c: APICustomer) => void;
  update: (id: number, patch: Partial<APICustomer>) => void;
  remove: (predicateOrId: number | ((c: APICustomer) => boolean)) => void;
  // refresh helpers
  refreshIfEmpty: () => Promise<void>;
  forceRefresh: (pageNum?: number, q?: string) => Promise<void>;
  updateCustomerInContext: (updatedCustomer: APICustomer) => void;

};

const CustomersContext = createContext<CustomersContextValue | undefined>(undefined);

export const CustomersProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [items, setItems] = useState<APICustomer[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingInitial, setLoadingInitial] = useState(true);

  const [page, setPage] = useState(1);
  const [pageCount, setPageCount] = useState(1);
  const [rowCount, setRowCount] = useState(0);
  const pageSize = 50;

  const [search, setSearch] = useState("");

  /**
   * fetchCustomers: main fetcher with pagination + search
   */
  const fetchCustomers = useCallback(
    async (pageNum = 1, q = "") => {
      try {
        if (pageNum === 1) setLoadingInitial(true);
        else setLoading(true);

        const tenant = await getSelectedTenant();
        const tenantId = tenant?.TenantID;
        if (!tenantId) throw new Error("Missing tenant");

        const safeQ = q ? q.replace(/'/g, "''").trim() : "";
        const additionalWhere = safeQ
          ? `(IsDeleted LIKE '0' AND (CustomerName LIKE '%${safeQ}%' OR Email LIKE '%${safeQ}%' OR Phone LIKE '%${safeQ}%'))`
          : `(IsDeleted LIKE '0')`;

        const filterData = {
          columns: "*",
          pageNumber: pageNum,
          pageSize,
          sortData: "",
          additionalWhere,
          searchParams: "[]",
          tableName: "",
          sortBy: "DESC",
          qID: 0,
        };

        const res = await inventoryService.getCustomers(filterData, tenantId);
        const data = res?.data ?? {};

        const newCustomers = (data.results ?? []) as APICustomer[];

        setItems((prev) => {
          if (pageNum === 1) return newCustomers;
          const existingIds = new Set(prev.map((c) => c.CustomerId));
          return [...prev, ...newCustomers.filter((c: APICustomer) => !existingIds.has(c.CustomerId))];
        });

        setPage(data.currentPage ?? pageNum);
        setPageCount(data.pageCount ?? 1);
        setRowCount(data.rowCount ?? newCustomers.length);
      } catch (err) {
        console.error("fetchCustomers error:", err);
      } finally {
        setLoading(false);
        setLoadingInitial(false);
      }
    },
    [pageSize]
  );



  /**
   * deleteCustomer - call API then refresh current page
   */
  const deleteCustomer = useCallback(
    async (customerId: number) => {
      try {
        setLoading(true);
        const tenant = await getSelectedTenant();
        const tenantId = tenant?.TenantID;
        if (!tenantId) throw new Error("Missing tenant");

        await inventoryService.deleteCustomer(String(customerId), tenantId);
        // After deletion, refetch current page preserving search
        await fetchCustomers(page, search);
      } catch (err) {
        console.error("CustomersContext.deleteCustomer error:", err);
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [fetchCustomers, page, search]
  );

  /**
   * push / update / remove (cache helpers)
   */
  const push = useCallback((c: APICustomer) => {
    setItems((prev) => {
      if (prev.find((x) => x.CustomerId === c.CustomerId)) return prev;
      return [c, ...prev];
    });
  }, []);

  const update = useCallback((id: number, patch: Partial<APICustomer>) => {
    setItems((prev) => prev.map((x) => (x.CustomerId === id ? { ...x, ...patch } : x)));
  }, []);

  const remove = useCallback((predicateOrId: number | ((c: APICustomer) => boolean)) => {
    setItems((prev) => {
      if (typeof predicateOrId === "number") {
        return prev.filter((p) => p.CustomerId !== predicateOrId);
      } else {
        return prev.filter((p) => !predicateOrId(p));
      }
    });
  }, []);

  /**
   * forceRefresh: reload page 1 (or given page)
   */
  const forceRefresh = useCallback(
    async (pageNum = 1, q = search) => {
      await fetchCustomers(pageNum, q);
    },
    [fetchCustomers, search]
  );

  /**
   * refreshIfEmpty: only fetch initial if items empty
   */
  const refreshIfEmpty = useCallback(async () => {
    if (items.length === 0) {
      await fetchCustomers(1, search);
    } else {
      // already have items — make sure initial flag is cleared
      setLoadingInitial(false);
    }
  }, [items.length, fetchCustomers, search]);

  // load once on mount (non-blocking)
  // load only if context is empty
  useEffect(() => {
    refreshIfEmpty();
  }, [refreshIfEmpty]);


  const updateCustomerInContext = (updatedCustomer: any) => {
    if (!updatedCustomer) return;
    console.log("Updating context for:", updatedCustomer.CustomerId);
    setItems((prevCustomers) =>
      prevCustomers.map((c) => {
        if (c.CustomerId === updatedCustomer.CustomerId) {
          console.log("✅ Matched customer:", c.CustomerName);
          return { ...c, ...updatedCustomer };
        }
        return c;
      })
    );
  };



  const value: CustomersContextValue = {
    items,
    loading,
    loadingInitial,
    page,
    pageCount,
    rowCount,
    pageSize,
    search,
    setSearch,

    fetchCustomers,
    deleteCustomer,

    setItems,
    push,
    update,
    remove,

    refreshIfEmpty,
    forceRefresh,
    updateCustomerInContext,
  };

  return <CustomersContext.Provider value={value}>{children}</CustomersContext.Provider>;
};

export const useCustomers = (): CustomersContextValue => {
  const ctx = useContext(CustomersContext);
  if (!ctx) throw new Error("useCustomers must be used inside CustomersProvider");
  return ctx;
};
