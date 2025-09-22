import RnText from "@/components/RnText";
import { Colors } from "@/constants/Colors";
import orderService from "@/services/orderService";
import { getSelectedTenant } from "@/services/TenantService";
import { hp } from "@/utils/Dimensions";
import { Entypo, MaterialIcons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import * as Print from "expo-print";
import { useRouter } from "expo-router";
import * as Sharing from "expo-sharing";
import React, { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Platform,
  Pressable,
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

  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true, // show AM/PM
  });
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

/* =========================
   Component
========================= */
export default function Orders() {
  const router = useRouter();

  const [modalVisible, setModalVisible] = useState(false);
  const [orders, setOrders] = useState<APIOrder[]>([]);
  const [loading, setLoading] = useState(false);

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageCount, setPageCount] = useState(1);
  const [rowCount, setRowCount] = useState(0);

  const fetchOrders = useCallback(async (pageNum = 1) => {
    try {
      setLoading(true);
      const tenantId = await getSelectedTenant();
      console.log(tenantId.TenantID);
      // const filterdata = {
      //   columns: "*",
      //   pageNumber: pageNum,
      //   pageSize: 50,
      //   sortData: "", 
      //   additionalWhere: "",
      //   searchParams: "[]",
      //   tableName: "",
      //   sortBy: "DESC",
      //   qID: 0,
      // };
      const sss = {
        "columns": "*",
        "pageNumber": 1,
        "pageSize": 10,
        "sortData": "",
        "additionalWhere": "",
        "searchParams": "[]",
        "tableName": "",
        "sortBy": "DESC",
        "qID": 0
      }
      const res = await orderService.getOrdersInfo(sss, tenantId.TenantID);
      const data: OrdersResponse = res?.data ?? {
        results: [],
        currentPage: 1,
        pageCount: 1,
        pageSize: 10,
        rowCount: 0,
      };

      setOrders(data.results || []);
      setPage(data.currentPage || 1);
      setPageCount(data.pageCount || 1);
      setRowCount(data.rowCount || (data.results?.length ?? 0));
    } catch (e) {
      console.error("getOrdersInfo error", e);
      Alert.alert("Error", "Failed to load orders");
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    React.useCallback(() => {
      fetchOrders(1);
    }, [fetchOrders])
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter((o) => {
      const c = (o.CustomerName || String(o.CustomerId || "")).toLowerCase();
      const n = (o.OrderNumber || "").toLowerCase();
      return c.includes(q) || n.includes(q);
    });
  }, [orders, search]);

  const handleDelete = async (orderId: number) => {
    try {
      console.log("Deleting order:", orderId);
      await orderService.deleteOrder(orderId);
      await fetchOrders(page); // refresh current page
    } catch (e) {
      console.error("Delete error:", e);
      Alert.alert("Error", "Failed to delete order");
    }
  };

  // const handlePrintInvoice = async (order: APIOrder) => {
  //   // Parse first item if present
  //   const items = safeParse<Array<any>>(order.OrderDetails, []);
  //   const first = items?.[0];
  //   const lineName = (first?.Productname ?? order.OrderNumber ?? `Order #${order.OrderId}`) as string;
  //   const qty = Number(first?.Quantity ?? 1);
  //   const amount = Number(order.GrandTotal ?? order.TotalAmount ?? 0);

  //   const html = buildInvoiceHTML({
  //     orderId: order.OrderId,
  //     orderNumber: order.OrderNumber ?? `ORD-${order.OrderId}`,
  //     customer: order.CustomerName || `#${order.CustomerId || "-"}`,
  //     date: formatDate(order.OrderDate),
  //     status: order.Status || "-",
  //     paymentStatus: order.PaymentStatus || "-",
  //     line: lineName,
  //     qty,
  //     total: amount.toFixed(2),
  //   });

  //   try {
  //     if (Platform.OS === "ios") {
  //       await Print.printAsync({ html });
  //     } else {
  //       const { uri } = await Print.printToFileAsync({ html });
  //       if (await Sharing.isAvailableAsync()) {
  //         await Sharing.shareAsync(uri, {
  //           mimeType: "application/pdf",
  //           dialogTitle: `Invoice ${order.OrderNumber || order.OrderId}`,
  //         });
  //       }
  //     }
  //   } catch (e) {
  //     console.error("Print error:", e);
  //   }
  // };


  const wrapHtmlIfNeeded = (raw: string) => {
    const isFullDoc = /<html[\s\S]*<\/html>/i.test(raw);
    if (isFullDoc) return raw;
    // Server often returns a fragment (starts with <meta> / <style> + <div>…)
    return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
${"" /* keep head minimal; the fragment already carries styles/meta */}
</head>
<body>${raw}</body>
</html>`;
  };

  const safeParse = <T,>(v: any, d: T): T => {
    if (!v) return d;
    if (typeof v === "string") {
      try { return JSON.parse(v) as T; } catch { return d; }
    }
    return v as T;
  };

  const formatDate = (iso?: string | null) => {
    if (!iso) return "-";
    const d = new Date(iso);
    return isNaN(d.getTime())
      ? iso
      : `${d.toLocaleDateString()} ${d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
  };



  const handlePrintInvoice = async (order: APIOrder) => {
    try {
      const tenant = await getSelectedTenant();
      const tenantId = tenant?.TenantID;

      // 1) Try server HTML
      const res = await orderService.invoiceHtml( tenantId,order.OrderId);
      const serverHtml: string = typeof res?.data === "string" ? res.data : String(res?.data ?? "");

      const htmlDoc = wrapHtmlIfNeeded(serverHtml);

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
      return;
    } catch (err) {
      console.warn("Invoice HTML fetch/print failed, falling back:", err);
    }

    // 2) Fallback to your local HTML (keeps your current behavior)
    const items = safeParse<Array<any>>(order.OrderDetails, []);
    const first = items?.[0];
    const lineName = (first?.Productname ?? order.OrderNumber ?? `Order #${order.OrderId}`) as string;
    const qty = Number(first?.Quantity ?? 1);
    const amount = Number(order.GrandTotal ?? order.TotalAmount ?? 0);

    const fallbackHtml = buildInvoiceHTML({
      orderId: order.OrderId,
      orderNumber: order.OrderNumber ?? `ORD-${order.OrderId}`,
      customer: order.CustomerName || `#${order.CustomerId || "-"}`,
      date: formatDate(order.OrderDate),
      status: order.Status || "-",
      paymentStatus: order.PaymentStatus || "-",
      line: lineName,
      qty,
      total: amount.toFixed(2),
    });

    try {
      if (Platform.OS === "ios") {
        await Print.printAsync({ html: fallbackHtml });
      } else {
        const { uri } = await Print.printToFileAsync({ html: fallbackHtml });
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(uri, {
            mimeType: "application/pdf",
            dialogTitle: `Invoice ${order.OrderNumber || order.OrderId}`,
          });
        }
      }
    } catch (e) {
      console.error("Print fallback error:", e);
    }
  };

  const renderItem = ({ item }: { item: APIOrder }) => {
    const sChip = statusChip(item.Status);
    const pChip = paymentChip(item.PaymentStatus);
    const orderItems = safeParse<Array<any>>(item.OrderDetails, []);
    const itemCount = orderItems?.length ? orderItems.length : undefined;

    return (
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
          <View style={[styles.chip, { backgroundColor: sChip.bg }]}>
            <RnText style={[styles.chipText, { color: sChip.fg }]}>{sChip.text}</RnText>
          </View>
          {!!item.TokenNo && (
            <View style={styles.metaItem}>
              <MaterialIcons name="confirmation-number" size={14} color="#64748b" />
              <RnText style={styles.metaText} numberOfLines={1}>
                Token: {item.TokenNo}
              </RnText>
            </View>
          )}
          <View style={styles.metaItem}>
            {/* <MaterialIcons name="attach-money" size={14} color="#64748b" /> */}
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

          {/* NEW: Edit */}
          {/* <View style={styles.chipsWrap}>
            <TouchableOpacity
              style={[styles.chip, { backgroundColor: sChip.bg }]}
              onPress={() =>
                router.push({
                  pathname: "/orders/CreateOrderFormScreen",
                  params: { mode: "edit", orderId: String(item.OrderId) },
                })
              }
            >
              {/* <MaterialIcons name="edit" size={18} color={Colors.light.primary} /> */}
          {/* <RnText style={[styles.actionText, { color: Colors.light.primary }]}>Edit</RnText> */}
          {/* </TouchableOpacity>  */}

          <View style={styles.chipsWrap}>
            <TouchableOpacity
              style={[styles.chip, { backgroundColor: sChip.bg }]}
              onPress={() => handlePrintInvoice(item)}
            >
              {/* <MaterialIcons name="edit" size={18} color={Colors.light.primary} /> */}
              <RnText style={[styles.actionText, { color: Colors.light.primary }]}>Share</RnText>
            </TouchableOpacity>

            <TouchableOpacity style={[styles.chip, { backgroundColor: pChip.bg }]} onPress={() => handleDelete(item.OrderId)}>
              {/* <MaterialIcons name="delete" size={18} color="#e53935" /> */}
              <RnText style={[styles.actionText, { color: "#e53935" }]}>Delete</RnText>
            </TouchableOpacity>
          </View>
        </View>

      </View>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: Colors.light.background }}>
      {/* Floating + */}
      <TouchableOpacity style={styles.floatingButton} onPress={() => setModalVisible(true)}>
        <Entypo name="plus" size={24} color="#fff" />
      </TouchableOpacity>

      {/* <ScrollContainer> */}
      {/* <AppHeader /> */}

      {/* Controls */}
      <View style={styles.controls}>
        <View style={styles.searchRow}>
          <TextInput
            placeholder="Search by Customer or Order Number..."
            value={search}
            onChangeText={setSearch}
            style={styles.searchInput}
          />

        </View>
      </View>

      {/* List */}
      {loading ? (
        <View style={{ paddingTop: 20 }}>
          <ActivityIndicator />
        </View>
      ) : (
        <>
          <FlatList
            data={filtered}
            keyExtractor={(item) => String(item.OrderId)}
            renderItem={renderItem}
            contentContainerStyle={{ paddingBottom: hp(12), paddingTop: 6 }}
            ListEmptyComponent={
              <View style={styles.noDataContainer}>
                <RnText style={styles.noDataText}>No orders found</RnText>
              </View>
            }
          />

          {/* Pagination Footer */}
          <View style={styles.pagination}>
            <RnText style={styles.pageMeta}>
              Page {page} of {pageCount} · {rowCount} orders
            </RnText>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <TouchableOpacity
                disabled={page <= 1}
                onPress={() => fetchOrders(page - 1)}
                style={[styles.pageBtn, page <= 1 && styles.pageBtnDisabled]}
              >
                <RnText style={styles.pageBtnText}>Prev</RnText>
              </TouchableOpacity>
              <TouchableOpacity
                disabled={page >= pageCount}
                onPress={() => fetchOrders(page + 1)}
                style={[styles.pageBtn, page >= pageCount && styles.pageBtnDisabled]}
              >
                <RnText style={styles.pageBtnText}>Next</RnText>
              </TouchableOpacity>
            </View>
          </View>
        </>
      )}

      {/* Create modal */}
      <Modal visible={modalVisible} animationType="fade" transparent>
        <Pressable onPress={() => setModalVisible(false)} style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <TouchableOpacity
              style={styles.modalItem}
              onPress={() => {
                setModalVisible(false);
                router.push("/orders/CreateOrderFormScreen");
              }}
            >
              <MaterialIcons name="add-shopping-cart" size={22} color={Colors.light.primary} style={{ marginRight: 10 }} />
              <RnText>Create New Order</RnText>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.modalItem}
              onPress={() => {
                setModalVisible(false);
                router.push("/orders/NewPurchageOrderFormScreen");
              }}
            >
              <MaterialIcons name="receipt" size={22} color={Colors.light.primary} style={{ marginRight: 10 }} />
              <RnText>New Purchase Order</RnText>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.modalItem}
              onPress={() => {
                setModalVisible(false);
                router.push("/products/AddProductFormScreen");
              }}
            >
              <MaterialIcons name="add-box" size={22} color={Colors.light.primary} style={{ marginRight: 10 }} />
              <RnText>Add Product</RnText>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Modal>
      {/* </ScrollContainer> */}
    </View>
  );
}

/* =========================
   Printing
========================= */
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
  controls: { padding: 10 },
  searchRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  searchInput: {
    flex: 1,
    height: 40,
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    paddingHorizontal: 12,
    marginHorizontal: 8
  },
  searchBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#007bff",
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 6,
    gap: 6,
  },
  btnText: { color: "#fff", fontWeight: "600", fontSize: 13 },

  noDataContainer: { alignItems: "center", justifyContent: "center", padding: 40 },
  noDataText: { fontSize: 14, color: "#999" },

  floatingButton: {
    position: "absolute",
    bottom: 20,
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
    marginHorizontal: 10,
    marginBottom: 12,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#eee",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 1,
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
    marginBottom: 74,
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
});
