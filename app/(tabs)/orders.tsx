import AppHeader from "@/components/AppHeader";
import ScrollContainer from "@/components/RnScrollContainer";
import RnText from "@/components/RnText";
import { Colors } from "@/constants/Colors";
import orderService from "@/services/orderService";
import { hp } from "@/utils/Dimensions";
import { Entypo, MaterialIcons } from "@expo/vector-icons";
import * as Print from "expo-print";
import { useRouter } from "expo-router";
import * as Sharing from "expo-sharing";
import React, { useEffect, useMemo, useState } from "react";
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

type APIOrder = {
  orderId: number;
  orderNumber?: string | null;
  customerId?: number | null;
  customerName?: string | null; // if backend includes it
  orderDate?: string | null;
  status?: string | null;
  grandTotal?: number | null;
  totalAmount?: number | null;
};

export default function Orders() {
  const router = useRouter();
  const [modalVisible, setModalVisible] = useState(false);
  const [orders, setOrders] = useState<APIOrder[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [rowMenu, setRowMenu] = useState<{ visible: boolean; order?: APIOrder | null }>({
    visible: false,
    order: null,
  });

  const fetchOrders = async () => {
    try {
      setLoading(true);
      const res = await orderService.getOrdersInfo(); // GET /order-service/api/Order
      const data: APIOrder[] = res?.data ?? [];
      setOrders(
        data.map((o) => ({
          orderId: o.orderId,
          orderNumber: o.orderNumber ?? null,
          customerId: o.customerId ?? null,
          customerName: (o as any).customerName ?? null,
          orderDate: o.orderDate ?? null,
          status: o.status ?? null,
          grandTotal: o.grandTotal ?? o.totalAmount ?? null,
          totalAmount: o.totalAmount ?? null,
        }))
      );
    } catch (e) {
      console.error("getOrdersInfo error", e);
      Alert.alert("Error", "Failed to load orders");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, []);
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter((o) => {
      const c = (o.customerName || String(o.customerId || "")).toLowerCase();
      const n = (o.orderNumber || "").toLowerCase();
      return c.includes(q) || n.includes(q);
    });
  }, [orders, search]);

  const formatDate = (iso?: string | null) => {
    if (!iso) return "-";
    try {
      const d = new Date(iso);
      if (isNaN(d.getTime())) return iso;
      return d.toLocaleDateString();
    } catch {
      return iso;
    }
  };

  const money = (n?: number | null) =>
    typeof n === "number" ? `₹${n.toFixed(2)}` : "₹0.00";

  // Print invoice for a list row (uses minimal invoice)
  const handlePrintInvoice = async (order: APIOrder) => {
    const html = buildInvoiceHTML({
      orderId: order.orderId,
      orderNumber: order.orderNumber ?? `ORD-${order.orderId}`,
      customer: order.customerName || `#${order.customerId || "-"}`,
      date: formatDate(order.orderDate),
      status: order.status || "-",
      total: Number(order.grandTotal ?? order.totalAmount ?? 0).toFixed(2),
    });

    try {
      if (Platform.OS === "ios") {
        await Print.printAsync({ html });
      } else {
        const { uri } = await Print.printToFileAsync({ html });
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(uri, {
            mimeType: "application/pdf",
            dialogTitle: `Invoice ${order.orderNumber || order.orderId}`,
          });
        }
      }
    } catch (e) {
      console.error("Print error:", e);
    }
  };

  const handleDelete = async (orderId: number) => {
    try {
      await orderService.deleteOrder(orderId);
      await fetchOrders();
    } catch (e) {
      console.error("Delete error:", e);
      Alert.alert("Error", "Failed to delete order");
    }
  };

  const openRowMenu = (order: APIOrder) => setRowMenu({ visible: true, order });
  const closeRowMenu = () => setRowMenu({ visible: false, order: null });

  const renderItem = ({ item }: { item: APIOrder }) => (
    <View style={{ marginBottom: 12, backgroundColor: "#fff", borderRadius: 8, borderWidth: 1, borderColor: "#eee" }}>

      {/* Top Row → Customer + Order info */}
      <View style={styles.row}>
        {/* Customer */}
        <View style={[styles.iconBtn, { marginRight: 8 }]}>
          <RnText style={styles.customerText}>
            {item.customerName || `${item.customerId}`}
          </RnText>
        </View>

        {/* Order number + meta */}
        <View style={styles.colOrderNumber}>
          <TouchableOpacity onPress={() => router.push(`/orders/${item.orderId}`)}>
            <RnText style={styles.linkText}>
              {item.orderNumber || `ORD-${item.orderId}`}
            </RnText>
          </TouchableOpacity>
          <RnText style={styles.subLine}>
            {formatDate(item.orderDate)} · {item.status || "—"} ·{" "}
            {money(item.grandTotal ?? item.totalAmount)}
          </RnText>
        </View>
      </View>

      {/* Bottom Row → Actions always visible */}
      <View style={styles.actionRow}>
        <TouchableOpacity
          style={styles.actionBtn}
          onPress={() => router.push(`/orders/${item.orderId}`)}
        >
          <MaterialIcons name="visibility" size={18} color="#333" />
          <RnText style={styles.actionText}>View Invoice</RnText>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.actionBtn}
          onPress={() => handlePrintInvoice(item)}
        >
          <MaterialIcons name="print" size={18} color="#333" />
          <RnText style={styles.actionText}>Print Invoice</RnText>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.actionBtn}
          onPress={() => handleDelete(item.orderId)}
        >
          <MaterialIcons name="delete" size={18} color="#e53935" />
          <RnText style={[styles.actionText, { color: "#e53935" }]}>
            Delete
          </RnText>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: Colors.light.background }}>
      {/* Floating “+” */}
      <TouchableOpacity
        style={styles.floatingButton}
        onPress={() => setModalVisible(true)}
      >
        <Entypo name="plus" size={24} color="#fff" />
      </TouchableOpacity>

      <ScrollContainer>
        <AppHeader />

        {/* Controls */}
        <View style={styles.controls}>
          <View style={styles.searchRow}>
            <TextInput
              placeholder="Search by Customer or Order Number..."
              value={search}
              onChangeText={setSearch}
              style={styles.searchInput}
            />
            <TouchableOpacity style={styles.searchBtn}>
              <MaterialIcons name="search" size={18} color="#fff" />
              <RnText style={styles.btnText}>Search</RnText>
            </TouchableOpacity>
          </View>
        </View>



        {/* List */}
        {loading ? (
          <View style={{ paddingTop: 20 }}>
            <ActivityIndicator />
          </View>
        ) : (
          <FlatList
            data={filtered}
            keyExtractor={(item) => String(item.orderId)}
            renderItem={renderItem}
            contentContainerStyle={{ paddingBottom: hp(10), paddingTop: 6 }}
            ListEmptyComponent={
              <View style={styles.noDataContainer}>
                <RnText style={styles.noDataText}>No orders found</RnText>
              </View>
            }
          />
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

        {/* Row menu */}
        <Modal visible={rowMenu.visible} transparent animationType="fade" onRequestClose={closeRowMenu}>
          <Pressable style={styles.menuBackdrop} onPress={closeRowMenu}>
            <View style={styles.menuCard}>
              <RnText style={styles.menuTitle}>
                {rowMenu.order?.orderNumber || `ORD-${rowMenu.order?.orderId}`}
              </RnText>

              <TouchableOpacity
                style={styles.menuItem}
                onPress={() => {
                  closeRowMenu();
                  router.push(`/orders/${rowMenu.order?.orderId}`);
                }}
              >
                <MaterialIcons name="visibility" size={18} color="#333" />
                <RnText style={styles.menuItemText}>View</RnText>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.menuItem}
                onPress={() => {
                  const o = rowMenu.order!;
                  closeRowMenu();
                  handlePrintInvoice(o);
                }}
              >
                <MaterialIcons name="print" size={18} color="#333" />
                <RnText style={styles.menuItemText}>Print Invoice</RnText>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.menuItem}
                onPress={() => {
                  const id = rowMenu.order!.orderId;
                  closeRowMenu();
                  handleDelete(id);
                }}
              >
                <MaterialIcons name="delete" size={18} color="#e53935" />
                <RnText style={[styles.menuItemText, { color: "#e53935" }]}>Delete</RnText>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Modal>
      </ScrollContainer>
    </View>
  );
}

function buildInvoiceHTML(o: {
  orderId: number;
  orderNumber: string;
  customer: string;
  date: string;
  status: string;
  total: string;
}) {
  return `
  <html>
    <head>
      <meta name="viewport" content="width=device-width, initial-scale=1" />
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
        <div><b>Status:</b> ${o.status}</div>
      </div>
      <table>
        <thead>
          <tr>
            <th style="width: 50%">Description</th>
            <th style="width: 25%">Order ID</th>
            <th style="width: 25%" class="right">Amount</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>${o.orderNumber}</td>
            <td>${o.orderId}</td>
            <td class="right">₹${o.total}</td>
          </tr>
          <tr class="totalRow">
            <td colspan="2" class="right">Grand Total</td>
            <td class="right">₹${o.total}</td>
          </tr>
        </tbody>
      </table>
    </body>
  </html>`;
}

const styles = StyleSheet.create({
  controls: { padding: 10 },
  searchRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  searchInput: {
    flex: 1,
    height: 40,
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 6,
    paddingHorizontal: 12,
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

  headerRow: {
    flexDirection: "row",
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: "#f7f7f7",
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: "#eaeaea",
  },
  headerText: { fontSize: 12, color: "#555", fontWeight: "700" },

  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderColor: "#f0f0f0",
    backgroundColor: "#fff",
  },
  iconBtn: {
    width: 36, height: 36, borderRadius: 18,
    alignItems: "center", justifyContent: "center",
    backgroundColor: "#f3f4f6",
  },
  colActions: {
    width: 86,
    flexDirection: "row",
    gap: 10,
    justifyContent: "center",
  },
  colOrderNumber: { flex: 2, paddingRight: 8 },
  colCustomer: { flex: 1.2 },

  linkText: { color: Colors.light.primary, fontWeight: "700" },
  subLine: { color: "#666", fontSize: 12, marginTop: 2 },
  customerText: { color: Colors.dark.primary, fontSize: 13, fontWeight: "600" },

  roundBtn: {
    width: 30,
    height: 30,
    borderRadius: 18,
    backgroundColor: "#f3f4f6",
    alignItems: "center",
    justifyContent: "center",
  },
  roundBtnDanger: {
    width: 30,
    height: 30,
    borderRadius: 18,
    backgroundColor: "#fff5f5",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#fde0e0",
  },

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

  // Row menu
  menuBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.25)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  menuCard: {
    width: "100%",
    maxWidth: 420,
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 16,
  },
  menuTitle: { fontSize: 16, fontWeight: "700", marginBottom: 8 },
  menuItem: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10 },
  menuItemText: { fontSize: 14, color: "#333" },
  actionRow: {
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "center",
    borderTopWidth: 1,
    borderColor: "#f0f0f0",
    paddingVertical: 10,
    backgroundColor: "#fafafa",
  },
  actionBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  actionText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#333",
  },

});
