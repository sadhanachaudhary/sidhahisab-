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
  View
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
  unitName?: string | null;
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
  // NEW
  manualTax?: number | null;
  frightCharges?: number | null;
  serviceCharge?: number | null;
  sgst?: number | null;
  advancePaidAmount?: number | null;
  roundOff?: string | null;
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
              productName: x.productName ?? (x.product?.name) ?? null,
              description: x.description ?? null,
              quantity: Number(x.quantity || 0),
              unitPrice: Number(x.unitPrice || 0),
              totalPrice: Number(x.totalPrice || (x.quantity || 0) * (x.unitPrice || 0)),
              discountPercentage: x.discountPercentage ?? null,
              discountedPrice:
                x.discountedPrice ?? Number((x.quantity || 0) * (x.unitPrice || 0)),
              unitName: x.unitName ?? (x.unit?.name) ?? null,
            }))
            : [],
          manualTax: d.manualTax ?? null,
          frightCharges: d.frightCharges ?? null,
          serviceCharge: d.serviceCharge ?? null,
          sgst: d.sgst ?? null,
          advancePaidAmount: d.advancePaidAmount ?? null,
          roundOff: d.roundOff ?? null,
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
    let htmlDoc = "";
    try {
      setPrinting(true);
      const tenant = await getSelectedTenant();
      // Server HTML
      const res = await orderService.iinvoiceHtml(tenant?.TenantID, order.orderId);
      const serverHtml = String(res?.data ?? "");
      if (serverHtml && serverHtml.length > 50) {
        htmlDoc = wrapHtmlIfNeeded(serverHtml);
      }
    } catch (err) {
      console.warn("Invoice HTML fetch failed, falling back:", err);
    }

    if (!htmlDoc) {
      // Fallback HTML (complete list)
      htmlDoc = buildInvoiceHTML({
        orderNumber: order.orderNumber ?? `ORD-${order.orderId}`,
        customer: order.customerName || `#${order.customerId || "-"}`,
        date: fmtDate(order.orderDate),
        status: order.status || "-",
        paymentMode: order.paymentMode || "-",
        paymentStatus: order.paymentStatus || "-",
        items: order.orderDetails || [],
        subtotal: order.totalAmount ?? 0,
        tax: order.totalTax ?? 0,
        discount: order.totalDiscount ?? 0,
        serviceCharge: order.serviceCharge ?? 0,
        freight: order.frightCharges ?? 0,
        roundOff: order.roundOff || "0.00",
        grandTotal: order.grandTotal ?? 0,
        paid: order.paidAmount ?? 0,
        remaining: order.remainingAmount ?? 0,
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
            dialogTitle: `Invoice ${order.orderNumber || order.orderId}`,
          });
        }
      }
    } catch (e: any) {
      if (e?.code === "ERR_PRINT_INCOMPLETE" || String(e).includes("cancelled")) {
        console.log("Print operation cancelled by user");
      } else {
        console.error("Print operation error:", e);
      }
    } finally {
      setPrinting(false);
    }
  };

  const handleShare = handlePrint;

  return (
    <View style={{ flex: 1, backgroundColor: Colors.light.background }}>
      {/* Sharing Loader Overlay (Using View instead of Modal to avoid iOS Print conflicts) */}
      {printing && (
        <View style={[StyleSheet.absoluteFill, styles.loaderBackdrop, { zIndex: 9999 }]}>
          <View style={styles.loaderContent}>
            <ActivityIndicator size="large" color={Colors.light.primary} />
            <RnText style={styles.loaderText}>Preparing Invoice...</RnText>
          </View>
        </View>
      )}
      <ScrollContainer>
        <View style={styles.topBar}>
          <RnText style={styles.title}>{order?.orderNumber || `Order #${orderId}`}</RnText>

          <View style={{ flexDirection: "row", gap: 10 }}>
            <TouchableOpacity
              onPress={handlePrint}
              style={styles.ghostBtn}
              disabled={!order || printing}
            >
              {printing ? (
                <ActivityIndicator size="small" color={Colors.light.primary} />
              ) : (
                <MaterialIcons name="print" size={24} color={Colors.light.primary} />
              )}
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handleShare}
              style={styles.primaryBtn}
              disabled={!order || printing}
            >
              {printing ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <MaterialIcons name="share" size={24} color="#fff" />
              )}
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
          <ScrollView contentContainerStyle={{ padding: 1, paddingBottom: 40 }}>
            {/* Meta Card */}
            <View style={styles.card}>
              <View style={[styles.rowBetween, { justifyContent: 'flex-end' }]}>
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
                    <RnText style={[styles.td, { flex: 1 }]}>
                      {it.quantity} {it.unitName || ""}
                    </RnText>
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

              {/* Totals Section */}
              <View style={{ marginTop: 12, borderTopWidth: 1, borderTopColor: "#f3f4f6", paddingTop: 8 }}>
                <View style={styles.totalRowSmall}>
                  <RnText style={styles.totalLabelSmall}>Subtotal</RnText>
                  <RnText style={styles.totalValueSmall}>{money(order.totalAmount)}</RnText>
                </View>
                {!!order.manualTax && (
                  <View style={styles.totalRowSmall}>
                    <RnText style={styles.totalLabelSmall}>Tax</RnText>
                    <RnText style={styles.totalValueSmall}>{money(order.manualTax)}</RnText>
                  </View>
                )}
                {!!order.sgst && (
                  <View style={styles.totalRowSmall}>
                    <RnText style={styles.totalLabelSmall}>SGST</RnText>
                    <RnText style={styles.totalValueSmall}>{money(order.sgst)}</RnText>
                  </View>
                )}
                {!!order.frightCharges && (
                  <View style={styles.totalRowSmall}>
                    <RnText style={styles.totalLabelSmall}>Freight</RnText>
                    <RnText style={styles.totalValueSmall}>{money(order.frightCharges)}</RnText>
                  </View>
                )}
                {!!order.serviceCharge && (
                  <View style={styles.totalRowSmall}>
                    <RnText style={styles.totalLabelSmall}>Service Charge</RnText>
                    <RnText style={styles.totalValueSmall}>{money(order.serviceCharge)}</RnText>
                  </View>
                )}
                {!!order.totalDiscount && (
                  <View style={styles.totalRowSmall}>
                    <RnText style={styles.totalLabelSmall}>Discount</RnText>
                    <RnText style={styles.totalValueSmall}>-{money(order.totalDiscount)}</RnText>
                  </View>
                )}
                {!!order.roundOff && order.roundOff !== "0.00" && order.roundOff !== "+0.00" && (
                  <View style={styles.totalRowSmall}>
                    <RnText style={styles.totalLabelSmall}>Round Off</RnText>
                    <RnText style={styles.totalValueSmall}>{order.roundOff}</RnText>
                  </View>
                )}
                <View style={[styles.totalRow, { borderTopWidth: 1, borderTopColor: "#e5e7eb", marginTop: 6 }]}>
                  <RnText style={styles.totalLabel}>Grand Total</RnText>
                  <RnText style={styles.totalValue}>
                    {money(order.grandTotal ?? order.totalAmount)}
                  </RnText>
                </View>
              </View>
            </View>

            {/* Payment Summary Section */}
            <View style={styles.card}>
              <RnText style={styles.sectionTitle}>Payment Summary</RnText>

              <View style={styles.metaRow}>
                <RnText style={styles.metaLabel}>Order Total</RnText>
                <RnText style={styles.metaValue}>{money(order.grandTotal)}</RnText>
              </View>

              <View style={styles.metaRow}>
                <RnText style={styles.metaLabel}>Paid Amount</RnText>
                <RnText style={[styles.metaValue, { color: Colors.light.primary }]}>
                  {money(order.paidAmount)}
                </RnText>
              </View>

              {!!order.advancePaidAmount && (
                <View style={styles.metaRow}>
                  <RnText style={styles.metaLabel}>Advance Paid</RnText>
                  <RnText style={styles.metaValue}>{money(order.advancePaidAmount)}</RnText>
                </View>
              )}

              <View style={[styles.metaRow, { marginTop: 10, paddingTop: 6, borderTopWidth: 1, borderTopColor: "#f3f4f6" }]}>
                <RnText style={[styles.metaLabel, { fontWeight: "700", color: "#374151" }]}>
                  Remaining (Pending)
                </RnText>
                <RnText style={[styles.metaValue, { fontWeight: "800", color: "#c62828", fontSize: 15 }]}>
                  {money(order.remainingAmount)}
                </RnText>
              </View>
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

/* ---------- detailed fallback HTML ---------- */
function buildInvoiceHTML(o: {
  orderNumber: string;
  customer: string;
  date: string;
  status: string;
  paymentMode: string;
  paymentStatus: string;
  items: OrderDetailLine[];
  subtotal: number;
  tax: number;
  discount: number;
  serviceCharge: number;
  freight: number;
  roundOff: string;
  grandTotal: number;
  paid: number;
  remaining: number;
}) {
  const itemsHtml = o.items.map(it => `
    <tr>
      <td>${it.productName || "Item"}</td>
      <td>${it.quantity} ${it.unitName || ""}</td>
      <td class="right">₹${Number(it.unitPrice || 0).toFixed(2)}</td>
      <td class="right">₹${Number(it.totalPrice || 0).toFixed(2)}</td>
    </tr>
  `).join("");

  return `
  <html>
    <head>
      <meta name="viewport" content="width=device-width, initial-scale=1"/>
      <style>
        body { font-family: -apple-system, Segoe UI, Roboto, Arial; margin: 24px; color: #111; }
        .header { display:flex; justify-content: space-between; align-items: center; margin-bottom: 24px; border-bottom: 2px solid #eee; padding-bottom: 12px; }
        .brand { font-weight: 800; font-size: 24px; color: ${Colors.light.primary}; }
        .title { font-size: 20px; font-weight: 700; margin: 0; }
        .meta { display: flex; gap: 40px; margin-bottom: 24px; }
        .meta-group { flex: 1; }
        .meta-group div { margin: 4px 0; font-size: 14px; }
        table { width: 100%; border-collapse: collapse; margin-top: 20px; }
        th, td { border-bottom: 1px solid #eee; padding: 12px 10px; text-align: left; font-size: 14px; }
        th { background: #f8fafc; font-weight: 700; color: #64748b; }
        .right { text-align:right; }
        .totals-container { width: 100%; display: flex; justify-content: flex-end; margin-top: 20px; }
        .totals-table { width: 250px; }
        .totals-table td { border: none; padding: 6px 10px; }
        .grand-total { font-weight: 800; font-size: 16px; border-top: 1px solid #eee !important; margin-top: 10px; }
        .payment-summary { margin-top: 40px; padding: 16px; background: #f8fafc; border-radius: 8px; }
        .payment-summary h3 { margin: 0 0 12px; font-size: 16px; }
        .pending { color: #c62828; font-weight: 700; }
      </style>
    </head>
    <body>
      <div class="header">
        <div class="brand">TAX INVOICE</div>
        <div class="title">${o.orderNumber}</div>
      </div>
      <div class="meta">
        <div class="meta-group">
          <div><b>Customer:</b> ${o.customer}</div>
          <div><b>Date:</b> ${o.date}</div>
        </div>
        <div class="meta-group">
          <div><b>Payment:</b> ${o.paymentMode}</div>
          <div><b>Status:</b> ${o.status} / ${o.paymentStatus}</div>
        </div>
      </div>
      <table>
        <thead>
          <tr>
            <th style="width: 45%">Description</th>
            <th style="width: 15%">Qty</th>
            <th style="width: 20%" class="right">Price</th>
            <th style="width: 20%" class="right">Amount</th>
          </tr>
        </thead>
        <tbody>
          ${itemsHtml}
        </tbody>
      </table>

      <div class="totals-container">
        <table class="totals-table">
          <tr><td>Subtotal</td><td class="right">₹${o.subtotal.toFixed(2)}</td></tr>
          ${o.tax > 0 ? `<tr><td>Tax</td><td class="right">₹${o.tax.toFixed(2)}</td></tr>` : ""}
          ${o.freight > 0 ? `<tr><td>Freight</td><td class="right">₹${o.freight.toFixed(2)}</td></tr>` : ""}
          ${o.serviceCharge > 0 ? `<tr><td>Service Charge</td><td class="right">₹${o.serviceCharge.toFixed(2)}</td></tr>` : ""}
          ${o.discount > 0 ? `<tr><td>Discount</td><td class="right">-₹${o.discount.toFixed(2)}</td></tr>` : ""}
          ${o.roundOff !== "0.00" && o.roundOff !== "+0.00" ? `<tr><td>Round Off</td><td class="right">${o.roundOff}</td></tr>` : ""}
          <tr class="grand-total"><td><b>GRAND TOTAL</b></td><td class="right"><b>₹${o.grandTotal.toFixed(2)}</b></td></tr>
        </table>
      </div>

      <div class="payment-summary">
        <h3>Payment Tracking</h3>
        <div style="display: flex; justify-content: space-between;">
          <span>Paid Amount:</span>
          <span>₹${o.paid.toFixed(2)}</span>
        </div>
        <div style="display: flex; justify-content: space-between; margin-top: 8px;">
          <span><b>Remaining (Pending):</b></span>
          <span class="pending"><b>₹${o.remaining.toFixed(2)}</b></span>
        </div>
      </div>
    </body>
  </html>`;
}

const styles = StyleSheet.create({
  topBar: {
    paddingHorizontal: 1,
    paddingVertical: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  title: { fontSize: 16, fontWeight: "700" },

  primaryBtn: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.light.primary,
    width: 44,
    height: 44,
    borderRadius: 22,
  },


  ghostBtn: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#eef2ff",
    width: 44,
    height: 44,
    borderRadius: 22,
  },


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

  totalRowSmall: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginVertical: 2,
  },
  totalLabelSmall: { fontSize: 13, color: "#666" },
  totalValueSmall: { fontSize: 13, color: "#333", fontWeight: "500" },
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
