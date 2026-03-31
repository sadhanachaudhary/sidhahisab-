import { MaterialIcons } from "@expo/vector-icons";
import * as Print from "expo-print";
import { useLocalSearchParams, useNavigation } from "expo-router";
import * as Sharing from "expo-sharing";
import React, { useEffect, useLayoutEffect, useMemo, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Platform,
    ScrollView,
    StyleSheet,
    TouchableOpacity,
    View,
} from "react-native";

import ScrollContainer from "@/components/RnScrollContainer";
import RnText from "@/components/RnText";
import { Colors } from "@/constants/Colors";
import orderService from "@/services/orderService";
import { getSelectedTenant } from "@/services/TenantService";

/* ---------- Types (single canonical shape) ---------- */
type OrderDetailLine = {
  orderId: number;
  productId: number;
  productName?: string | null;
  description?: string | null;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  discountPercentage?: number | null;
  discountedPrice?: number | null;
};

type Order = {
  orderId: number;
  orderNumber: string | null;
  customerId?: number | null;
  customerName?: string | null;
  orderDate?: string | null;
  status?: string | null;
  grandTotal?: number | null;
  totalAmount?: number | null;
  totalTax?: number | null;
  totalDiscount?: number | null;
  paidAmount?: number | null;
  remainingAmount?: number | null;
  shippingAddress?: string | null;
  billingAddress?: string | null;
  paymentMode?: string | null;
  paymentStatus?: string | null;
  remarks?: string | null;
  termsAndCondition?: string | null;
  orderDetails?: OrderDetailLine[];
};

export default function OrderDetailsScreen() {
  const { orderId } = useLocalSearchParams<{ orderId: string }>();
  const navigation = useNavigation();

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(false);
  const [printing, setPrinting] = useState(false);

  useLayoutEffect(() => {
    navigation.setOptions({
      title: "Order Details",
      headerStyle: { backgroundColor: Colors.dark.primary },
      headerTintColor: Colors.dark.white,
    });
  }, [navigation]);

  useEffect(() => {
    if (!orderId) return;
    (async () => {
      try {
        setLoading(true);
        const tenant = await getSelectedTenant();
        const res = await orderService.getOrderDetails(tenant?.TenantID, Number(orderId));
        const d = res?.data ?? {};

        const mapped: Order = {
          orderId: d.orderId,
          orderNumber: d.orderNumber ?? null,
          customerId: d.customerId ?? null,
          customerName: d.customerName ?? null,
          orderDate: d.orderDate ?? null,
          status: d.status ?? null,
          grandTotal: d.grandTotal ?? d.totalAmount ?? null,
          totalAmount: d.totalAmount ?? null,
          totalTax: d.totalTax ?? null,
          totalDiscount: d.totalDiscount ?? null,
          paidAmount: d.paidAmount ?? null,
          remainingAmount: d.remainingAmount ?? null,
          shippingAddress: d.shippingAddress ?? null,
          billingAddress: d.billingAddress ?? null,
          paymentMode: d.paymentMode ?? null,
          paymentStatus: d.paymentStatus ?? null,
          remarks: d.remarks ?? null,
          termsAndCondition: d.termsAndCondition ?? null,
          orderDetails: Array.isArray(d.orderDetails)
            ? d.orderDetails.map((x: any) => ({
                orderId: x.orderId,
                productId: x.productId,
                productName: x.productName ?? null,
                description: x.description ?? null,
                quantity: Number(x.quantity || 0),
                unitPrice: Number(x.unitPrice || 0),
                totalPrice: Number(x.totalPrice || (x.quantity || 0) * (x.unitPrice || 0)),
                discountPercentage: x.discountPercentage ?? null,
                discountedPrice:
                  x.discountedPrice ?? Number((x.quantity || 0) * (x.unitPrice || 0)),
              }))
            : [],
        };

        setOrder(mapped);
      } catch (e) {
        console.error("getOrderDetails error:", e);
        Alert.alert("Error", "Failed to load order details.");
      } finally {
        setLoading(false);
      }
    })();
  }, [orderId]);

  const dateStr = useMemo(() => fmtDate(order?.orderDate), [order?.orderDate]);
  const total = useMemo(
    () => money(order?.grandTotal ?? order?.totalAmount),
    [order?.grandTotal, order?.totalAmount]
  );

  /* ---------- helpers ---------- */
  const wrapHtmlIfNeeded = (raw: string) => {
    const isFullDoc = /<html[\s\S]*<\/html>/i.test(raw);
    if (isFullDoc) return raw;
    return `<!DOCTYPE html><html><head><meta charset="utf-8"/></head><body>${raw}</body></html>`;
  };

  const safeParse = <T,>(v: any, d: T): T => {
    if (!v) return d;
    if (typeof v === "string") {
      try {
        return JSON.parse(v) as T;
      } catch {
        return d;
      }
    }
    return v as T;
  };

  const handlePrint = async () => {
    if (!order) return;
    try {
      setPrinting(true);
      const tenant = await getSelectedTenant();
      // Server HTML
      const res = await orderService.iinvoiceHtml(tenant?.TenantID, order.orderId);
      const htmlDoc = wrapHtmlIfNeeded(String(res?.data ?? ""));

      if (Platform.OS === "ios") {
        await Print.printAsync({ html: htmlDoc });
      } else {
        const { uri } = await Print.printToFileAsync({ html: htmlDoc });
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(uri, {
            mimeType: "application/pdf",
            dialogTitle: `Invoice ${order.orderNumber || order.orderId}`,
          });
        }
      }
      return;
    } catch (err) {
      console.warn("Invoice HTML fetch/print failed, falling back:", err);
    } finally {
      setPrinting(false);
    }
    // Fallback HTML (simple)
    try {
      const items = safeParse<any[]>(order.orderDetails, []);
      const first = items?.[0];
      const lineName =
        (first?.productName ?? order.orderNumber ?? `Order #${order.orderId}`) as string;
      const qty = Number(first?.quantity ?? 1);
      const amount = Number(order.grandTotal ?? order.totalAmount ?? 0);
      const fallbackHtml = buildInvoiceHTML({
        orderId: order.orderId,
        orderNumber: order.orderNumber ?? `ORD-${order.orderId}`,
        customer: order.customerName || `#${order.customerId || "-"}`,
        date: fmtDate(order.orderDate),
        status: order.status || "-",
        paymentStatus: order.paymentStatus || "-",
        line: lineName,
        qty,
        total: amount.toFixed(2),
      });

      if (Platform.OS === "ios") {
        await Print.printAsync({ html: fallbackHtml });
      } else {
        const { uri } = await Print.printToFileAsync({ html: fallbackHtml });
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(uri, {
            mimeType: "application/pdf",
            dialogTitle: `Invoice ${order.orderNumber || order.orderId}`,
          });
        }
      }
    } catch (e) {
      console.error("Print fallback error:", e);
    }
  };

  const handleShare = handlePrint; // same UX for Android (PDF + share)

  return (
    <View style={{ flex: 1, backgroundColor: Colors.light.background }}>
      <ScrollContainer>
        <View style={styles.topBar}>
          <RnText style={styles.title}>{order?.orderNumber || `Order #${orderId}`}</RnText>

          <View style={{ flexDirection: "row", gap: 10 }}>
            <TouchableOpacity
              onPress={handlePrint}
              style={styles.ghostBtn}
              disabled={!order || printing}
            >
              <MaterialIcons name="print" size={18} color={Colors.light.primary} />
              <RnText style={styles.ghostBtnText}>{printing ? "..." : "Print"}</RnText>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handleShare}
              style={styles.primaryBtn}
              disabled={!order || printing}
            >
              {/* <Ionicons name="ios-share" size={18} color="#fff" /> */}
              <RnText style={styles.primaryBtnText}>{printing ? "..." : "Share"}</RnText>
            </TouchableOpacity>
          </View>
        </View>

        {loading ? (
          <View style={{ padding: 20 }}>
            <ActivityIndicator />
          </View>
        ) : !order ? (
          <View style={{ padding: 20 }}>
            <RnText>Order not found.</RnText>
          </View>
        ) : (
          <ScrollView contentContainerStyle={{ padding: 12, paddingBottom: 40 }}>
            {/* Meta Card */}
            <View style={styles.card}>
              <View style={styles.rowBetween}>
                <RnText style={styles.cardTitle}>
                  {order.orderNumber || `Order #${order.orderId}`}
                </RnText>
                <RnText style={[styles.status, badgeColor(order.status)]}>
                  {order.status || "-"}
                </RnText>
              </View>

              <View style={styles.metaRow}>
                <RnText style={styles.metaLabel}>Customer</RnText>
                <RnText style={styles.metaValue}>
                  {order.customerName || `#${order.customerId}`}
                </RnText>
              </View>

              <View style={styles.metaRow}>
                <RnText style={styles.metaLabel}>Date</RnText>
                <RnText style={styles.metaValue}>{dateStr}</RnText>
              </View>

              <View style={styles.metaRow}>
                <RnText style={styles.metaLabel}>Payment</RnText>
                <RnText style={styles.metaValue}>
                  {order.paymentMode || "-"} • {order.paymentStatus || "-"}
                </RnText>
              </View>

              <View style={styles.metaRow}>
                <RnText style={styles.metaLabel}>Amount</RnText>
                <RnText style={styles.metaValue}>{total}</RnText>
              </View>
            </View>

            {/* Addresses */}
            {(order.billingAddress || order.shippingAddress) && (
              <View style={[styles.card, { gap: 12 }]}>
                {order.billingAddress ? (
                  <View>
                    <RnText style={styles.sectionTitle}>Billing Address</RnText>
                    <RnText style={styles.paragraph}>{order.billingAddress}</RnText>
                  </View>
                ) : null}
                {order.shippingAddress ? (
                  <View>
                    <RnText style={styles.sectionTitle}>Shipping Address</RnText>
                    <RnText style={styles.paragraph}>{order.shippingAddress}</RnText>
                  </View>
                ) : null}
              </View>
            )}

            {/* Line Items */}
            <View style={styles.card}>
              <RnText style={styles.sectionTitle}>Items</RnText>

              <View style={styles.tableHeader}>
                <RnText style={[styles.th, { flex: 3 }]}>Item</RnText>
                <RnText style={[styles.th, { flex: 1 }]}>Qty</RnText>
                <RnText style={[styles.th, { flex: 1.3 }]}>Price</RnText>
                <RnText style={[styles.th, { flex: 1.5, textAlign: "right" }]}>Total</RnText>
              </View>

              {order.orderDetails && order.orderDetails.length > 0 ? (
                order.orderDetails.map((it, idx) => (
                  <View style={styles.tr} key={`${it.productId}-${idx}`}>
                    <View style={{ flex: 3 }}>
                      <RnText style={styles.tdMain}>
                        {it.productName || `#${it.productId}`}
                      </RnText>
                      {!!it.description && (
                        <RnText style={styles.tdSub}>{it.description}</RnText>
                      )}
                    </View>
                    <RnText style={[styles.td, { flex: 1 }]}>{it.quantity}</RnText>
                    <RnText style={[styles.td, { flex: 1.3 }]}>{money(it.unitPrice)}</RnText>
                    <RnText style={[styles.td, { flex: 1.5, textAlign: "right" }]}>
                      {money(it.totalPrice)}
                    </RnText>
                  </View>
                ))
              ) : (
                <View style={{ paddingVertical: 12 }}>
                  <RnText>No items</RnText>
                </View>
              )}

              {/* Totals */}
              <View style={styles.totalRow}>
                <RnText style={styles.totalLabel}>Grand Total</RnText>
                <RnText style={styles.totalValue}>
                  {money(order.grandTotal ?? order.totalAmount)}
                </RnText>
              </View>
              {!!order.totalTax && (
                <View style={styles.totalRow}>
                  <RnText style={styles.totalLabel}>Tax</RnText>
                  <RnText style={styles.totalValue}>{money(order.totalTax)}</RnText>
                </View>
              )}
              {!!order.totalDiscount && (
                <View style={styles.totalRow}>
                  <RnText style={styles.totalLabel}>Discount</RnText>
                  <RnText style={styles.totalValue}>{money(order.totalDiscount)}</RnText>
                </View>
              )}
            </View>

            {/* Notes */}
            {(order.remarks || order.termsAndCondition) && (
              <View style={styles.card}>
                {!!order.remarks && (
                  <>
                    <RnText style={styles.sectionTitle}>Remarks</RnText>
                    <RnText style={styles.paragraph}>{order.remarks}</RnText>
                  </>
                )}
                {!!order.termsAndCondition && (
                  <>
                    <RnText style={[styles.sectionTitle, { marginTop: 12 }]}>
                      Terms & Conditions
                    </RnText>
                    <RnText style={styles.paragraph}>{order.termsAndCondition}</RnText>
                  </>
                )}
              </View>
            )}
          </ScrollView>
        )}
      </ScrollContainer>
    </View>
  );
}

/* ---------- utilities ---------- */
function fmtDate(iso?: string | null) {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;

  const day = d.getDate().toString().padStart(2, "0");
  const month = d.toLocaleString("en-IN", { month: "short" });
  const year = d.getFullYear();
  const hours = d.getHours();
  const minutes = d.getMinutes().toString().padStart(2, "0");
  const ampm = hours >= 12 ? "PM" : "AM";
  const formattedHours = (hours % 12 || 12).toString().padStart(2, "0");

  return `${day}-${month}-${year} ${formattedHours}:${minutes} ${ampm}`;
}

function money(n?: number | null) {
  if (typeof n !== "number" || Number.isNaN(n)) return "₹0.00";
  return `₹${n.toFixed(2)}`;
}

function badgeColor(status?: string | null) {
  const s = (status || "").toLowerCase();
  if (s.includes("confirm")) return { color: "#0a7f2e" };
  if (s.includes("paid") || s.includes("complete")) return { color: "#0a7f2e" };
  if (s.includes("cancel")) return { color: "#c62828" };
  if (s.includes("pending") || s.includes("draft")) return { color: "#b26a00" };
  return { color: "#374151" };
}

/* ---------- simple fallback HTML ---------- */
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

const styles = StyleSheet.create({
  topBar: {
    paddingHorizontal: 12,
    paddingVertical: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  title: { fontSize: 16, fontWeight: "700" },

  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: Colors.light.primary,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  primaryBtnText: { color: "#fff", fontWeight: "700" },

  ghostBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#eef2ff",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  ghostBtnText: { color: Colors.light.primary, fontWeight: "700" },

  card: {
    backgroundColor: "#fff",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    padding: 14,
    marginBottom: 12,
  },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  cardTitle: { fontSize: 16, fontWeight: "700" },
  status: { fontSize: 12, fontWeight: "700" },

  metaRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 6 },
  metaLabel: { color: "#666", fontSize: 12 },
  metaValue: { color: "#222", fontSize: 13, fontWeight: "600" },

  sectionTitle: { fontSize: 14, fontWeight: "700", marginBottom: 8 },
  paragraph: { color: "#444", lineHeight: 20 },

  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#f9fafb",
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  th: { fontWeight: "700", color: "#374151", fontSize: 12 },

  tr: {
    flexDirection: "row",
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderBottomWidth: 1,
    borderColor: "#e5e7eb",
    paddingHorizontal: 10,
    paddingVertical: 10,
    alignItems: "center",
  },
  td: { color: "#111", fontSize: 13 },
  tdMain: { color: "#111", fontSize: 13, fontWeight: "600" },
  tdSub: { color: "#6b7280", fontSize: 12, marginTop: 2 },

  totalRow: {
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: "#e5e7eb",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  totalLabel: { fontWeight: "700", color: "#111" },
  totalValue: { fontWeight: "700", color: "#111" },
});
