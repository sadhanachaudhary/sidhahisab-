import OrderCardSkeleton from "@/components/OrderCardSkeleton";
import RnText from "@/components/RnText";
import { Colors } from "@/constants/Colors";
import { useOrders } from "@/context/OrdersContext";
import orderService from "@/services/orderService";
import { getSelectedTenant } from "@/services/TenantService";
import { hp } from "@/utils/Dimensions";
import { getSafeKey } from "@/utils/key";
import { Entypo, MaterialIcons } from "@expo/vector-icons";
import * as Print from "expo-print";
import { useFocusEffect, useRouter } from "expo-router";
import * as Sharing from "expo-sharing";
import React, { useCallback, useMemo } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Platform,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

/* =========================
   Types
========================= */
type APIOrder = {
  OrderId: number;
  OrderNumber?: string | null;
  TokenNo?: string | null;
  CustomerId?: number | null;
  CustomerName?: string | null;
  Email?: string | null;
  OrderDate?: string | null;
  TotalAmount?: number | null;
  Status?: string | null;
  ShippingAddress?: string | null;
  BillingAddress?: string | null;
  PaymentMode?: string | null;
  PaymentStatus?: string | null;
  Estimate_No?: string | null;
  Expiry_Date?: string | null;
  TotalDiscount?: number | null;
  TotalTax?: number | null;
  GrandTotal?: number | null;
  OrderType?: string | null;
  Currency?: string | null;
  CurrencyRate?: number | null;
  Customfields?: any; // can be stringified JSON
  Preparedby?: string | null;
  OrderDetails?: any; // can be stringified JSON
};

type OrdersResponse = {
  results: APIOrder[];
  currentPage: number;
  pageCount: number;
  pageSize: number;
  rowCount: number;
};

/* =========================
   Helpers
========================= */
const safeParse = <T,>(v: any, fallback: T): T => {
  if (v == null) return fallback;
  if (typeof v === "string") {
    try {
      const parsed = JSON.parse(v);
      return parsed as T;
    } catch {
      return fallback;
    }
  }
  if (Array.isArray(v) || typeof v === "object") return v as T;
  return fallback;
};
const formatDate = (iso?: string | null) => {
  if (!iso) return "-";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;

  const day = d.getDate().toString().padStart(2, "0");
  const month = d.toLocaleString("en-IN", { month: "short" });
  const year = d.getFullYear();
  const hours = d.getHours();
  const minutes = d.getMinutes().toString().padStart(2, "0");
  const ampm = hours >= 12 ? "PM" : "AM";
  const formattedHours = (hours % 12 || 12).toString().padStart(2, "0");

  return `${day}-${month}-${year} ${formattedHours}:${minutes} ${ampm}`;
};


const money = (n?: number | null) => {
  const val = typeof n === "number" ? n : 0;
  try {
    return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(val);
  } catch {
    return `₹${val.toFixed(2)}`;
  }
};

const statusChip = (s?: string | null) => {
  const label = (s || "Draft").toUpperCase();
  if (label === "CONFIRMED" || label === "COMPLETED") {
    return { bg: "#e8f7ef", fg: "#10b981", text: label };
  }
  if (label === "CANCELLED") {
    return { bg: "#fee2e2", fg: "#ef4444", text: label };
  }
  return { bg: "#f3f4f6", fg: "#64748b", text: label }; // Draft / others
};

const paymentChip = (s?: string | null) => {
  const label = (s || "Pending").toUpperCase();
  if (label === "PAID" || label === "COMPLETED") {
    return { bg: "#e6f4ff", fg: "#1d4ed8", text: label };
  }
  return { bg: "#fff7ed", fg: "#f59e0b", text: label }; // Pending / others
};

export default function Orders() {
  const router = useRouter();
  const { orders, loading, page, pageCount, rowCount, search, setSearch, fetchOrders, update } = useOrders();
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [isSharing, setIsSharing] = React.useState(false);


  useFocusEffect(
    useCallback(() => {
      fetchOrders(1, search);
    }, [search])
  );


  // client-side filtered view is not required now — server returns filtered results
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let base = q
      ? orders.filter((o) => {
        const c = (o.CustomerName || String(o.CustomerId || "")).toLowerCase();
        const n = (o.OrderNumber || "").toLowerCase();
        return c.includes(q) || n.includes(q);
      })
      : orders;

    // Issue 10: Local sorting as fallback (latest first)
    return [...base].sort((a, b) => {
      const da = new Date(a.OrderDate || 0).getTime();
      const db = new Date(b.OrderDate || 0).getTime();
      return db - da;
    });
  }, [orders, search]);

  const updateStatus = async (orderId: number, newStatus: string) => {
    try {
      const tenant = await getSelectedTenant();
      const res = await orderService.updateOrderStatus(tenant.TenantID, String(orderId), newStatus);
      if (res.status === 200 || res.status === 204) {
        update(orderId, { Status: newStatus });
        Alert.alert("Success", `Order status updated to ${newStatus}`);
      }
    } catch (e) {
      console.error("Update status error:", e);
      Alert.alert("Error", "Failed to update status");
    }
  };

  const handleDelete = async (orderId: number) => {
    Alert.alert(
      "Confirm Delete",
      "Are you sure you want to delete this order? This action cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              console.log("Deleting order:", orderId);
              setIsDeleting(true);
              await orderService.deleteOrder(orderId);
              await fetchOrders(page, search);
            } catch (e: any) {
              console.error("Delete error:", e);
              const detail = e?.response?.data?.details || e?.response?.data?.message || e?.message || "";
              Alert.alert(
                "Delete Failed",
                detail || "Failed to delete order. It may have already been removed."
              );
            } finally {
              setIsDeleting(false);
            }
          }
        }
      ]
    );
  };

  const wrapHtmlIfNeeded = (raw: string) => {
    const isFullDoc = /<html[\s\S]*<\/html>/i.test(raw);
    if (isFullDoc) return raw;
    return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
</head>
<body>${raw}</body>
</html>`;
  };

  const safeParseLocal = <T,>(v: any, d: T): T => {
    if (!v) return d;
    if (typeof v === "string") {
      try { return JSON.parse(v) as T; } catch { return d; }
    }
    return v as T;
  };

  const formatDateLocal = (iso?: string | null) => {
    if (!iso) return "-";
    const d = new Date(iso);
    return isNaN(d.getTime())
      ? iso
      : `${d.toLocaleDateString()} ${d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
  };

  const handlePrintInvoice = async (order: APIOrder) => {
    let htmlDoc = "";
    try {
      setIsSharing(true);
      const tenant = await getSelectedTenant();
      const tenantId = tenant?.TenantID;

      // 1) Try server HTML
      const res = await orderService.iinvoiceHtml(tenantId, order.OrderId);
      const serverHtml = typeof res?.data === "string" ? res.data : String(res?.data ?? "");
      if (serverHtml && serverHtml.length > 50) {
        htmlDoc = wrapHtmlIfNeeded(serverHtml);
      }
    } catch (err) {
      console.warn("Invoice HTML fetch failed, falling back:", err);
    }

    if (!htmlDoc) {
      // 2) Fallback to local HTML
      const items = safeParseLocal<Array<any>>(order.OrderDetails, []);
      const first = items?.[0];
      const lineName = (first?.Productname ?? order.OrderNumber ?? `Order #${order.OrderId}`) as string;
      const qty = Number(first?.Quantity ?? 1);
      const amount = Number(order.GrandTotal ?? order.TotalAmount ?? 0);

      htmlDoc = buildInvoiceHTML({
        orderId: order.OrderId,
        orderNumber: order.OrderNumber ?? `ORD-${order.OrderId}`,
        customer: order.CustomerName || `#${order.CustomerId || "-"}`,
        date: formatDateLocal(order.OrderDate),
        status: order.Status || "-",
        paymentStatus: order.PaymentStatus || "-",
        line: lineName,
        qty,
        total: amount.toFixed(2),
      });
    }

    try {
      if (Platform.OS === "ios") {
        await Print.printAsync({ html: htmlDoc });
      } else {
        const { uri } = await Print.printToFileAsync({ html: htmlDoc });
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(uri, {
            mimeType: "application/pdf",
            dialogTitle: `Invoice ${order.OrderNumber || order.OrderId}`,
          });
        }
      }
    } catch (e: any) {
      // Suppress error if user simply cancels the print dialog
      if (e?.code === "ERR_PRINT_INCOMPLETE" || String(e).includes("cancelled")) {
        console.log("Print operation cancelled by user");
      } else {
        console.error("Print operation error:", e);
      }
    } finally {
      setIsSharing(false);
    }
  };

  const renderItem = ({ item }: { item: APIOrder }) => {
    const sChip = statusChip(item.Status);
    const pChip = paymentChip(item.PaymentStatus);
    const orderItems = safeParseLocal<Array<any>>(item.OrderDetails, []);
    const itemCount = orderItems?.length ? orderItems.length : undefined;

    return (
      <TouchableOpacity
        onPress={() =>
          router.push({
            pathname: "/orders/CreateOrderFormScreen",
            params: { mode: "edit", orderId: String(item.OrderId) },
          })
        }
      >
        <View style={styles.card}>
          {/* Row 1: left info + right chips */}
          <View style={styles.rowTop}>
            <View style={{ flex: 1 }}>
              <RnText style={styles.orderNumber} numberOfLines={1}>
                {item.OrderNumber || `ORD-${item.OrderId}`}
              </RnText>
              <RnText style={styles.subLine} numberOfLines={1}>
                {item.CustomerName || `#${item.CustomerId || "-"}`} · {formatDate(item.OrderDate)}
              </RnText>
            </View>
            <View style={styles.chipsWrap}>
              <View style={[styles.chip, { backgroundColor: pChip.bg }]}>
                <RnText style={[styles.chipText, { color: pChip.fg }]}>{pChip.text}</RnText>
              </View>
            </View>
          </View>

          {/* Row 2: meta */}
          <View style={styles.metaRow}>
            <TouchableOpacity
              style={[styles.chip, { backgroundColor: sChip.bg }]}
              onPress={() => {
                // Issue 13: Quick Status Update
                Alert.alert("Update Status", "Choose new status:", [
                  { text: "Draft", onPress: () => updateStatus(item.OrderId, "Draft") },
                  { text: "Confirmed", onPress: () => updateStatus(item.OrderId, "Confirmed") },
                  { text: "Cancelled", onPress: () => updateStatus(item.OrderId, "Cancelled") },
                  { text: "Cancel", style: "cancel" }
                ]);
              }}
            >
              <RnText style={[styles.chipText, { color: sChip.fg }]}>{sChip.text}</RnText>
            </TouchableOpacity>
            {!!item.TokenNo && (
              <View style={styles.metaItem}>
                <MaterialIcons name="confirmation-number" size={14} color="#64748b" />
                <RnText style={styles.metaText} numberOfLines={1}>
                  Token: {item.TokenNo}
                </RnText>
              </View>
            )}
            <View style={styles.metaItem}>
              <RnText style={[styles.metaText, { fontWeight: "700" }]}>
                {money(item.GrandTotal ?? item.TotalAmount)}
              </RnText>
            </View>
            {itemCount != null && (
              <View style={styles.metaItem}>
                <MaterialIcons name="inventory-2" size={14} color="#64748b" />
                <RnText style={styles.metaText}>{itemCount} item{itemCount === 1 ? "" : "s"}</RnText>
              </View>
            )}
          </View>

          {/* Row 3: actions */}
          <View style={styles.actionRow}>
            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() => router.push(`/orders/${item.OrderId}`)}
            >
              <MaterialIcons name="visibility" size={18} color="#333" />
              <RnText style={styles.actionText}>View Invoice</RnText>
            </TouchableOpacity>

            <TouchableOpacity style={styles.actionBtn} onPress={() => handlePrintInvoice(item)}>
              <MaterialIcons name="print" size={18} color="#333" />
              <RnText style={styles.actionText}>Print Invoice</RnText>
            </TouchableOpacity>

            <View style={styles.chipsWrap}>
              <TouchableOpacity
                style={[styles.chip, { backgroundColor: "#f5f3ff", borderColor: "#ddd6fe" }]}
                onPress={() => handlePrintInvoice(item)}
              >
                <MaterialIcons name="share" size={18} color={Colors.light.primary} />
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.chip, { backgroundColor: "#fff1f2", borderColor: "#fecdd3" }]}
                onPress={() => handleDelete(item.OrderId)}
              >
                <MaterialIcons name="delete" size={18} color="#e53935" />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  // Server-side immediate search handler (no debounce)
  const onSearchChange = (text: string) => {
    setSearch(text);
    fetchOrders(1, text);
  };

  return (
    <View style={{ flex: 1, backgroundColor: Colors.light.background }}>
      {/* Floating + */}
      <TouchableOpacity style={styles.floatingButton} onPress={() => {
        router.push("/orders/CreateOrderFormScreen");
      }}>
        <Entypo name="plus" size={24} color="#fff" />
      </TouchableOpacity>

      {/* Deletion Loader Modal */}
      <Modal visible={isDeleting} transparent animationType="fade">
        <View style={styles.loaderBackdrop}>
          <View style={styles.loaderContent}>
            <ActivityIndicator size="large" color={Colors.light.primary} />
            <RnText style={styles.loaderText}>Deleting Order...</RnText>
          </View>
        </View>
      </Modal>
      {/* Sharing Loader Overlay (Using View instead of Modal to avoid iOS Print conflicts) */}
      {isSharing && (
        <View style={[StyleSheet.absoluteFill, styles.loaderBackdrop, { zIndex: 9999 }]}>
          <View style={styles.loaderContent}>
            <ActivityIndicator size="large" color={Colors.light.primary} />
            <RnText style={styles.loaderText}>Preparing Invoice...</RnText>
          </View>
        </View>
      )}

      {/* Controls */}
      <View style={styles.controls}>
        <View style={styles.searchRow}>
          {search.length > 0 ? (
            <TouchableOpacity
              onPress={() => onSearchChange("")}
              style={{ position: 'absolute', left: 12, zIndex: 1 }}
            >
              <MaterialIcons name="arrow-back" size={20} color={Colors.light.primary} />
            </TouchableOpacity>
          ) : (
            <MaterialIcons name="search" size={20} color="#94a3b8" style={{ position: 'absolute', left: 12, zIndex: 1 }} />
          )}
          <TextInput
            placeholder="Search orders..."
            value={search}
            onChangeText={onSearchChange}
            style={[styles.searchInput, { paddingLeft: 40, paddingRight: 40 }]}
          />
          {search.length > 0 && (
            <TouchableOpacity
              onPress={() => onSearchChange("")}
              style={{ position: "absolute", right: 12, zIndex: 1 }}
            >
              <MaterialIcons name="close" size={18} color="#94a3b8" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      <FlatList
        data={orders}
        keyExtractor={(item, index) => getSafeKey(item.OrderId, index)}
        renderItem={renderItem}
        contentContainerStyle={{ paddingBottom: hp(12), paddingTop: 6 }}
        ListEmptyComponent={
          loading ? null : (
            <View style={styles.emptyRow}>
              <MaterialIcons name="inventory" size={48} color="#cbd5e1" />
              <RnText style={styles.emptyTitle}>No orders found</RnText>
              <RnText style={styles.emptyText}>Try adjusting your search query</RnText>
              {search.length > 0 && (
                <TouchableOpacity
                  onPress={() => onSearchChange("")}
                  style={styles.clearSearchBtn}
                >
                  <RnText style={styles.clearSearchText}>Clear Search</RnText>
                </TouchableOpacity>
              )}
            </View>
          )
        }

        onEndReachedThreshold={0.5}
        onEndReached={() => {
          if (!loading && page < pageCount) {
            fetchOrders(page + 1, search);
          }
        }}
        ListFooterComponent={
          loading ? (
            <View>
              {[...Array(5)].map((_, i) => (
                <OrderCardSkeleton key={i} />
              ))}
            </View>
          ) : null
        }
      />

      {/* <View style={styles.floatingButton1}>
        <RnText style={{ fontSize: 12, marginTop: 0, color: "white" }}>
          Page {page} of {pageCount ?? "?"} - {rowCount} orders
        </RnText>
      </View> */}

    </View>
  );
}

function buildInvoiceHTML(o: {
  orderId: number;
  orderNumber: string;
  customer: string;
  date: string;
  status: string;
  paymentStatus: string;
  line: string;
  qty: number;
  total: string;
}) {
  return `
  <html>
    <head>
      <meta name="viewport" content="width=device-width, initial-scale=1"/>
      <style>
        body { font-family: -apple-system, Segoe UI, Roboto, Arial; margin: 24px; color: #111; }
        .header { display:flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
        .brand { font-weight: 700; font-size: 18px; }
        .title { font-size: 22px; font-weight: 700; margin: 8px 0 16px; }
        .meta { margin-bottom: 16px; }
        .meta div { margin: 4px 0; }
        table { width: 100%; border-collapse: collapse; margin-top: 12px; }
        th, td { border: 1px solid #e5e7eb; padding: 10px; text-align: left; font-size: 14px; }
        th { background: #f9fafb; }
        .totalRow td { font-weight: 700; }
        .right { text-align:right; }
        .muted { color: #666; font-size: 12px; }
      </style>
    </head>
    <body>
      <div class="header">
        <div class="brand">Invoice</div>
        <div class="muted">Generated via App</div>
      </div>
      <div class="title">${o.orderNumber}</div>
      <div class="meta">
        <div><b>Customer:</b> ${o.customer}</div>
        <div><b>Date:</b> ${o.date}</div>
        <div><b>Status:</b> ${o.status} · ${o.paymentStatus}</div>
      </div>
      <table>
        <thead>
          <tr>
            <th style="width: 50%">Description</th>
            <th style="width: 15%">Qty</th>
            <th style="width: 20%">Order ID</th>
            <th style="width: 15%" class="right">Amount</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>${o.line}</td>
            <td>${o.qty}</td>
            <td>${o.orderId}</td>
            <td class="right">₹${o.total}</td>
          </tr>
          <tr class="totalRow">
            <td colspan="3" class="right">Grand Total</td>
            <td class="right">₹${o.total}</td>
          </tr>
        </tbody>
      </table>
    </body>
  </html>`;
}

/* =========================
   Styles
========================= */
const styles = StyleSheet.create({
  floatingButton1: {
    position: "absolute",
    bottom: 25,
    left: 24,
    backgroundColor: Colors.light.primary,
    width: 170,
    height: 30,
    borderRadius: 29,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 6,
    zIndex: 10,
  },

  controls: { paddingHorizontal: 16, paddingVertical: 10 },
  searchRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  searchInput: {
    flex: 1,
    height: 42,
    borderWidth: 1,
    borderColor: "#d1d5db",
    borderRadius: 12,
    paddingHorizontal: 14,
    backgroundColor: "#f9fafb",
    fontSize: 14,
    color: "#111827",
    shadowColor: "#000",
    shadowOpacity: 0.03,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
    elevation: 1,
  },
  searchBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.light.primary,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 8,
    gap: 6,
  },
  searchBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  emptyRow: { alignItems: "center", marginTop: 60, paddingHorizontal: 20 },
  emptyTitle: { color: "#64748b", fontSize: 16, fontWeight: "700", marginTop: 12 },
  emptyText: { color: "#94a3b8", fontSize: 14, textAlign: "center", marginTop: 4 },
  clearSearchBtn: {
    marginTop: 20,
    backgroundColor: Colors.light.primary,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  clearSearchText: { color: "#fff", fontWeight: "700" },

  floatingButton: {
    position: "absolute",
    bottom: 16,
    right: 20,
    backgroundColor: Colors.light.primary,
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.5,
    elevation: 5,
    zIndex: 10,
  },

  card: {
    backgroundColor: "#fff",
    marginHorizontal: 18,
    marginBottom: 12,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#eee",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 2,
  },

  rowTop: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  orderNumber: { fontSize: 16, fontWeight: "800", color: Colors.light.primary },
  subLine: { color: "#475569", fontSize: 12, marginTop: 2 },

  chipsWrap: { flexDirection: "row", gap: 8, marginLeft: 10 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#e5e7eb",
  },
  chipText: { fontSize: 11, fontWeight: "800" },

  metaRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    alignItems: "center",
    marginTop: 8,
    paddingVertical: 6,
  },
  metaItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  metaText: { color: "#334155", fontSize: 12 },

  actionRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderTopWidth: 1,
    borderColor: "#f0f0f0",
    paddingTop: 10,
    marginTop: 8,
  },
  actionBtn: { flexDirection: "row", alignItems: "center", gap: 6 },
  actionText: { fontSize: 13, fontWeight: "600", color: "#333" },

  // Create modal
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.3)",
    justifyContent: "flex-end",
  },
  modalSheet: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    padding: 20,
  },
  modalItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    borderBottomColor: "#eee",
    borderBottomWidth: 1,
  },

  // Pagination
  pagination: {
    paddingHorizontal: 12,
    paddingTop: 6,
    paddingBottom: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginRight: 77,
    marginBottom: 0,
  },
  pageMeta: { color: "#475569", fontSize: 12 },
  pageBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: "#f1f5f9",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#e5e7eb",
  },
  pageBtnDisabled: {
    opacity: 0.5,
  },
  pageBtnText: { fontWeight: "700", color: "#0f172a" },

  // Deletion Loader Styles
  loaderBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  loaderContent: {
    backgroundColor: "#fff",
    padding: 30,
    borderRadius: 20,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 8,
  },
  loaderText: {
    marginTop: 15,
    fontSize: 16,
    fontWeight: "700",
    color: "#333",
  },
});
