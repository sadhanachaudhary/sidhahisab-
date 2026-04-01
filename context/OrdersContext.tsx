// context/OrdersContext.tsx
import orderService from "@/services/orderService";
import { getSelectedTenant } from "@/services/TenantService";
import React, { createContext, useCallback, useContext, useState } from "react";

export type APIOrder = {
  OrderId: number;
  OrderNumber?: string | null;
  CustomerId?: number | null;
  CustomerName?: string | null;
  OrderDate?: string | null;
  GrandTotal?: number | null;
  TotalAmount?: number | null;
  Status?: string | null;
  PaymentStatus?: string | null;
  TokenNo?: string | null;
  OrderDetails?: any;
  [k: string]: any;
};

type OrdersResponse = {
  results: APIOrder[];
  currentPage: number;
  pageCount: number;
  pageSize: number;
  rowCount: number;
};

type OrdersContextType = {
  orders: APIOrder[];
  loading: boolean;
  page: number;
  pageCount: number;
  rowCount: number;
  pageSize: number;
  search: string;
  setSearch: (s: string) => void;
  fetchOrders: (pageNum?: number, q?: string) => Promise<void>;
  deleteOrder: (orderId: number) => Promise<void>;
  push: (order: APIOrder) => void;
  update: (orderId: number, patchOrFull: Partial<APIOrder> | APIOrder) => void;
  forceRefresh: () => Promise<void>;
  updateOrderInContext: (order: APIOrder) => void;
};

const OrdersContext = createContext<OrdersContextType | undefined>(undefined);

export const OrdersProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [orders, setOrders] = useState<APIOrder[]>([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [pageCount, setPageCount] = useState(1);
  const [rowCount, setRowCount] = useState(0);
  const [search, setSearch] = useState("");
  const pageSize = 10;

  /**
   * Fetch orders page from server and set local state.
   * q defaults to provided q param or current search state.
   */
  // const fetchOrders = useCallback(async (pageNum = 1, q?: string) => {
  //   try {
  //     setLoading(true);
  //     const tenant = await getSelectedTenant();
  //     const safeQ = (typeof q === "string" ? q : search)
  //       ? (typeof q === "string" ? q : search).replace(/'/g, "''").trim()
  //       : "";
  //     const additionalWhere = safeQ ? `(CustomerName LIKE '%${safeQ}%')` : "";

  //     const filterData = {
  //       columns: "*",
  //       pageNumber: pageNum,
  //       pageSize,
  //       sortData: "",
  //       additionalWhere,
  //       searchParams: "[]",
  //       tableName: "",
  //       sortBy: "DESC",
  //       qID: 0,
  //     };

  //     const res = await orderService.getOrdersInfo(filterData, tenant.TenantID);
  //     const data: OrdersResponse = res?.data ?? {
  //       results: [],
  //       currentPage: pageNum,
  //       pageCount: 1,
  //       pageSize,
  //       rowCount: 0,
  //     };

  //     setOrders((prev) => {
  //       if (pageNum === 1) return data.results || [];
  //       return [...prev, ...(data.results || [])];
  //     });

  //     setPage(Number(data.currentPage || pageNum));
  //     setPageCount(Number(data.pageCount || 1));
  //     setRowCount(Number(data.rowCount ?? data.results?.length ?? 0));
  //   } catch (e) {
  //     console.error("fetchOrders error", e);
  //   } finally {
  //     setLoading(false);
  //   }
  // }, [search]);


  const fetchOrders = useCallback(async (pageNum = 1, q?: string) => {
    try {
      setLoading(true);
      const tenant = await getSelectedTenant();
      const safeQ = (typeof q === "string" ? q : search)
        ? (typeof q === "string" ? q : search).replace(/'/g, "''").trim()
        : "";
      const additionalWhere = safeQ ? `(CustomerName LIKE '%${safeQ}%')` : "";

      const filterData = {
        columns: "*",
        pageNumber: pageNum,
        pageSize,
        sortData: "OrderDate DESC",
        additionalWhere,
        searchParams: "[]",
        tableName: "",
        sortBy: "DESC",
        qID: 0,
      };

      const res = await orderService.getOrdersInfo(filterData, tenant.TenantID);
      const data: OrdersResponse = res?.data ?? {
        results: [],
        currentPage: pageNum,
        pageCount: 1,
        pageSize,
        rowCount: 0,
      };

      setOrders((prev) => (pageNum === 1 ? data.results : [...prev, ...data.results]));
      setPage(data.currentPage || pageNum);
      setPageCount(data.pageCount || 1);
      setRowCount(data.rowCount ?? 0);
    } catch (e) {
      console.error("fetchOrders error", e);
    } finally {
      setLoading(false);
    }
  }, [search]);



  const deleteOrder = useCallback(async (orderId: number) => {
    try {
      await orderService.deleteOrder(orderId);
      // After delete, re-fetch current page (preserve search/page)
      await fetchOrders(page, search);
    } catch (e) {
      console.error("deleteOrder error", e);
    }
  }, [page, search, fetchOrders]);

  /**
   * push - put a new order at the top of the list (optimistic UI)
   * If the order already exists (by OrderId) we don't duplicate.
   */
  const push = useCallback((order: APIOrder) => {
    if (!order || !order.OrderId) {
      // If no id provided, skip push (or you could synthesize an id)
      setOrders((prev) => prev);
      return;
    }
    setOrders((prev) => {
      const exists = prev.some((o) => Number(o.OrderId) === Number(order.OrderId));
      if (exists) {
        // replace existing with incoming full item
        return prev.map((o) => (Number(o.OrderId) === Number(order.OrderId) ? { ...o, ...order } : o));
      }
      return [order, ...prev];
    });
    setRowCount((r) => r + 1);
  }, []);

  /**
   * update - merge a patch or replace an existing order by id.
   * If the item isn't present and patchOrFull includes an OrderId, add it to top.
   */
  // const update = useCallback((orderId: number, patchOrFull: Partial<APIOrder> | APIOrder) => {
  //   console.log("🔄 update called with:", { orderId, patchOrFull });

  //   setOrders((prev) => {
  //     console.log("🧾 Previous orders:", prev);

  //     if (!prev || prev.length === 0) {
  //       console.log("⚠️ No existing orders — adding new order");
  //       const maybe = patchOrFull as APIOrder;
  //       if (maybe && (maybe.OrderId || orderId)) {
  //         const obj: APIOrder = { ...(maybe as APIOrder), OrderId: Number(maybe.OrderId ?? orderId) };
  //         console.log("✅ Added new order (no previous):", obj);
  //         return [obj];
  //       }
  //       console.log("🚫 Skipped update — invalid order data");
  //       return prev;
  //     }

  //     const idx = prev.findIndex((p) => Number(p.OrderId) === Number(orderId));
  //     console.log("🔍 Found order index:", idx);

  //     if (idx === -1) {
  //       console.log("⚠️ Order not found locally — maybe add as new");
  //       const maybe = patchOrFull as APIOrder;
  //       if (maybe && (maybe.OrderId || maybe.OrderNumber || Object.keys(maybe).length > 1)) {
  //         const obj: APIOrder = { ...(maybe as APIOrder), OrderId: Number(maybe.OrderId ?? orderId) };
  //         console.log("🆕 Adding missing order:", obj);
  //         return [obj, ...prev];
  //       }
  //       console.log("🚫 Skipped adding — invalid data");
  //       return prev;
  //     }

  //     const next = [...prev];
  //     const existing = next[idx];
  //     console.log("🧩 Existing order before update:", existing);

  //     next[idx] = { ...existing, ...(patchOrFull as Partial<APIOrder>) };
  //     console.log("✅ Updated order:", next[idx]);

  //     return next;
  //   });
  // }, []);

  const update = useCallback((orderId: number, patchOrFull: Partial<APIOrder> | APIOrder) => {
    console.log("🔄 update called with:", { orderId, patchOrFull });

    setOrders((prev) => {
      if (!prev || prev.length === 0) return prev;

      const next = prev.map((order) => {
        if (Number(order.OrderId) === Number(orderId)) {
          console.log("✅ Updating order:", { before: order, after: patchOrFull });
          return { ...order, ...(patchOrFull as Partial<APIOrder>) };
        }
        return order;
      });

      console.log("📦 Orders after update:", next);
      return next;
    });
  }, []);



  const updateOrderInContext = (updatedOrder: APIOrder) => {
    if (!updatedOrder) return;

    // Normalize key casing (convert API-style to internal-style)
    const normalized = {
      ...updatedOrder,
      OrderId: updatedOrder.OrderId ?? updatedOrder.orderId,
      CustomerId: updatedOrder.CustomerId ?? updatedOrder.customerId,
    };

    console.log("Updating context for:", normalized.OrderId);

    setOrders((prevOrders) =>
      prevOrders.map((o) => {
        if (Number(o.OrderId) === Number(normalized.OrderId)) {
          console.log("✅ Matched order:", o.OrderId);
          console.log("Before update CustomerId:", o.CustomerId);
          console.log("After update CustomerId:", normalized.CustomerId);
          return { ...o, ...normalized };
        }
        return o;
      })
    );
  };




  /**
   * forceRefresh - always reload first page (preserve current search)
   */
  const forceRefresh = useCallback(async () => {
    await fetchOrders(1, search);
  }, [fetchOrders, search]);

  return (
    <OrdersContext.Provider
      value={{
        orders,
        loading,
        page,
        pageCount,
        rowCount,
        pageSize,
        search,
        setSearch,
        fetchOrders,
        deleteOrder,
        push,
        update,
        forceRefresh,
        updateOrderInContext,
      }}
    >
      {children}
    </OrdersContext.Provider>
  );
};

export const useOrders = (): OrdersContextType => {
  const context = useContext(OrdersContext);
  if (!context) throw new Error("useOrders must be used within OrdersProvider");
  return context;
};
