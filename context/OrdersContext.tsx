import { useTenant } from "@/context/TenantContext";
import orderService from "@/services/orderService";
import React, { createContext, useCallback, useContext, useEffect, useState } from "react";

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
  const { selectedTenant } = useTenant();
  const [orders, setOrders] = useState<APIOrder[]>([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [pageCount, setPageCount] = useState(1);
  const [rowCount, setRowCount] = useState(0);
  const [search, setSearch] = useState("");
  const pageSize = 10;

  const fetchOrders = useCallback(async (pageNum = 1, q?: string) => {
    try {
      setLoading(true);
      const tenantId = selectedTenant?.TenantID;
      if (!tenantId) {
        setOrders([]);
        return;
      }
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

      const res = await orderService.getOrdersInfo(filterData, tenantId);
      const data: OrdersResponse = res?.data ?? {
        results: [],
        currentPage: pageNum,
        pageCount: 1,
        pageSize,
        rowCount: 0,
      };

      setOrders((prev) => (pageNum === 1 ? data.results || [] : [...prev, ...(data.results || [])]));
      setPage(data.currentPage || pageNum);
      setPageCount(data.pageCount || 1);
      setRowCount(data.rowCount ?? 0);
    } catch (e) {
      console.error("fetchOrders error", e);
    } finally {
      setLoading(false);
    }
  }, [search, selectedTenant]);

  // Clear and re-fetch when tenant changes
  useEffect(() => {
    setOrders([]);
    setPage(1);
    fetchOrders(1);
  }, [selectedTenant]);

  const deleteOrder = useCallback(async (orderId: number) => {
    try {
      await orderService.deleteOrder(orderId);
      await fetchOrders(page, search);
    } catch (e) {
      console.error("deleteOrder error", e);
    }
  }, [page, search, fetchOrders]);

  const push = useCallback((order: APIOrder) => {
    if (!order || !order.OrderId) {
      return;
    }
    setOrders((prev) => {
      const exists = prev.some((o) => Number(o.OrderId) === Number(order.OrderId));
      if (exists) {
        return prev.map((o) => (Number(o.OrderId) === Number(order.OrderId) ? { ...o, ...order } : o));
      }
      return [order, ...prev];
    });
    setRowCount((r) => r + 1);
  }, []);

  const update = useCallback((orderId: number, patchOrFull: Partial<APIOrder> | APIOrder) => {
    setOrders((prev) => {
      if (!prev || prev.length === 0) return prev;
      return prev.map((order) => {
        if (Number(order.OrderId) === Number(orderId)) {
          return { ...order, ...(patchOrFull as Partial<APIOrder>) };
        }
        return order;
      });
    });
  }, []);

  const updateOrderInContext = (updatedOrder: APIOrder) => {
    if (!updatedOrder) return;
    const normalized = {
      ...updatedOrder,
      OrderId: updatedOrder.OrderId ?? updatedOrder.orderId,
      CustomerId: updatedOrder.CustomerId ?? updatedOrder.customerId,
    };
    setOrders((prevOrders) =>
      prevOrders.map((o) => {
        if (Number(o.OrderId) === Number(normalized.OrderId)) {
          return { ...o, ...normalized };
        }
        return o;
      })
    );
  };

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
