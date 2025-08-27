import ScrollContainer from "@/components/RnScrollContainer";
import CustomDropdown from "@/components/ui/CustomDropdown";
import CustomInput from "@/components/ui/CustomInput";
import { Colors } from "@/constants/Colors";
import inventoryService from "@/services/inventoryService";
import orderService from "@/services/orderService";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useNavigation } from "@react-navigation/native";
import React, { useEffect, useLayoutEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

// Types are flexible to handle either id or customerId
type Customer = { id?: number; customerId?: number; name: string;[k: string]: any };
type Product = {
  productId: number;
  name: string;
  price?: number;
  // unitID?: number;
  productPricingID?: number;
  inventoryId?: number;
  [k: string]: any;
};
type OrderRow = {
  id: string;
  name: string;
  productId: number;
  quantity: number;
  price: number;
  description: string;
  amount: number;
  // unitID?: number;
  productPricingID?: number;
  inventoryId?: number;
};

function addDays(date: Date, days: number) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

export default function CreateOrderFormScreen() {
  const navigation = useNavigation();
  useLayoutEffect(() => {
    navigation.setOptions({
      title: "Create New Order",
      headerStyle: { backgroundColor: Colors.dark.primary },
      headerTintColor: Colors.dark.white,
    });
  }, [navigation]);

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [orderProducts, setOrderProducts] = useState<OrderRow[]>([]);
  const [customer, setCustomer] = useState<number | null>(null);
  const [orderDate, setOrderDate] = useState(new Date());
  const [remark, setRemark] = useState("");
  const [terms, setTerms] = useState("");
  const [topLevelDescription, setTopLevelDescription] = useState(""); // maps to payload.description

  const [customLabels, setCustomLabels] = useState<any[]>([]);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [saving, setSaving] = useState(false);

  const updateCustomLabelField = (id: number, field: string, text: string) => {
    setCustomLabels((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: text } : item))
    );
  };

  const removeCustomLabel = (id: number) => {
    setCustomLabels((prev) => prev.filter((item) => item.id !== id));
  };

  const addCustomLabel = () => {
    const newId = customLabels.length
      ? Math.max(...customLabels.map((i) => i.id)) + 1
      : 1;
    setCustomLabels((prev) => [
      ...prev,
      { id: newId, label: "", value: "", amount: 0 },
    ]);
  };

  // fetch data
  useEffect(() => {
    const fetchData = async () => {
      try {
        const custRes = await inventoryService.getCustomers();
        setCustomers(custRes.data || []);

        const prodRes = await inventoryService.getProducts();
        console.log("Fetched Products:", prodRes.data);
        setProducts(prodRes.data || []);
      } catch (e) {
        console.error("Error:", e);
        Alert.alert("Error", "Failed to load customers/products.");
      }
    };
    fetchData();
  }, []);

  // Add product to order
  const addProductToOrder = (selectedProduct: Product) => {
    if (orderProducts.some((p) => p.productId === selectedProduct.productId)) {
      Alert.alert("Already Added", "This product is already in the order.");
      return;
    }
    const basePrice = Number(selectedProduct.price ?? 0);
    const newItem: OrderRow = {
      id: Date.now().toString(),
      name: selectedProduct.name,
      productId: selectedProduct.productId,
      quantity: 1,
      price: basePrice,
      description: "",
      amount: +(basePrice * 1).toFixed(2),
      // unitID: selectedProduct.unitID ?? 0,
      productPricingID: selectedProduct.productPricingID ?? 0,
      inventoryId: selectedProduct.inventoryId ?? 0,
    };
    setOrderProducts((prev) => [...prev, newItem]);
  };

  const updateField = (id: string, field: keyof OrderRow, value: string | number) => {
    setOrderProducts((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const next: any = { ...item, [field]: value };
        const q = Number(field === "quantity" ? value : item.quantity) || 0;
        const p = Number(field === "price" ? value : item.price) || 0;
        next.amount = +(q * p).toFixed(2);
        return next;
      })
    );
  };

  const removeProduct = (id: string) => {
    setOrderProducts((prev) => prev.filter((p) => p.id !== id));
  };

  const totalAmount = useMemo(
    () => +orderProducts.reduce((sum, p) => sum + (Number(p.amount) || 0), 0).toFixed(2),
    [orderProducts]
  );
  const grandTotal = totalAmount; // adjust if you later include discounts/taxes
  const roundOffStr = useMemo(() => {
    const diff = +(grandTotal - Math.round(grandTotal)).toFixed(2);
    const sign = diff >= 0 ? "+" : "-";
    const abs = Math.abs(diff).toFixed(2);
    return `${sign}${abs}`;
  }, [grandTotal]);

  const handleSave = async () => {
    if (!customer) {
      Alert.alert("Validation", "Please select a customer");
      return;
    }
    if (orderProducts.length === 0) {
      Alert.alert("Validation", "Please add at least one product");
      return;
    }

    // Map to EXACT schema required by your “real payload”
    const payload = {
      customerId: customer,
      customerType: null,
      orderDate: orderDate.toISOString(),
      grandTotal: grandTotal,
      roundOff: roundOffStr,
      status: "Draft",
      preparedby: "ankit",
      shippingAddress: null,
      billingAddress: null,
      paymentMode: "Online",
      paymentStatus: "Pending",
      paidAmount: 0,
      remainingAmount: grandTotal,
      isAmountpaid: false,
      billDiscount: 0,
      totalTax: 0,
      manualTax: 0,
      transportMode: "",
      frightCharges: 0,
      ReferredBy: "",
      frightChargeswithtax: 0,
      taxType: "",
      orderType: "Inventory",
      remarks: remark,
      termsAndCondition: terms,
      dynamicLevel: JSON.stringify(
        customLabels.map((l) => ({ label: l.label, value: l.value }))
      ),
      taxbreakdown: "{}", // string
      customfields: "",

      // totalAmount: totalAmount,
      // templateCode: "",
      // description: topLevelDescription || "", // top-level description
      // balanceDueDate: addDays(orderDate, 30).toISOString(), // +30 days (or your logic)
      // currency: "INR",
      // currencyRate: 1,

      orderDetails: orderProducts.map((p) => ({
        orderId: 0,
        productId: p.productId,
        quantity: Number(p.quantity) || 0,
        unitPrice: Number(p.price) || 0,
        unitID: 4,
        // unitID: Number(p.unitID) || 0,
        totalPrice: +(Number(p.quantity || 0) * Number(p.price || 0)).toFixed(2),
        discountPercentage: 0,
        discountedPrice: +(Number(p.quantity || 0) * Number(p.price || 0)).toFixed(2),
        description: p.description || "",
        offerUnit: null, // schema requires number (not null)
        batchNo: "", // string
        productPricingID: Number(p.productPricingID) || 0,
        offerProductPricingID: 0,
        // dynamicQuantity: 0,a
        // offerDynamicQuantity: 0,
        // offerQty: 0,
        // inventoryId: Number(p.inventoryId) || 0,
      })),
    };
    try {
      setSaving(true);
      console.log("Payload:", payload);
      const res = await orderService.requestOrder(payload);
      Alert.alert("Success", "Order created successfully.");
      navigation.goBack();
    } catch (err: any) {
      console.error("Error creating order:", err?.response?.data || err?.message || err);
      const msg =
        err?.response?.data?.message ||
        err?.response?.data?.title ||
        err?.message ||
        "Failed to create order.";
      Alert.alert("Error", String(msg));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollContainer>
      <View style={styles.container}>
        <CustomDropdown
          label="Customer"
          value={
            customers.find((cust) => (cust.customerId ?? cust.id) === customer)?.name || ""
          }
          options={customers.map((cust) => cust.name)}
          onSelect={(selectedName) => {
            const selectedCustomer = customers.find((cust) => cust.name === selectedName);
            if (selectedCustomer) {
              const cid = selectedCustomer.customerId ?? selectedCustomer.id ?? null;
              setCustomer(cid);
              console.log("Selected Customer ID:", cid);
            }
          }}
        />

        {/* Order Date */}
        <Text style={styles.label}>Order Date</Text>
        <TouchableOpacity
          onPress={() => setShowDatePicker(true)}
          style={[
            styles.input,
            {
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
            },
          ]}
          activeOpacity={0.8}
        >
          <Text>{orderDate.toLocaleDateString()}</Text>
          <Text style={{ fontSize: 18, color: "#888" }}>🕒</Text>
        </TouchableOpacity>

        {/* Product Dropdown */}
        <CustomDropdown
          label="Product"
          value=""
          options={products.map((prod) => prod.name)}
          onSelect={(selectedName) => {
            const selectedProduct = products.find((prod) => prod.name === selectedName);
            if (selectedProduct) {
              addProductToOrder(selectedProduct);
            }
          }}
        />

        {/* Product List */}
        <ScrollView>
          {orderProducts.map((item) => (
            <View
              key={item.id}
              style={{
                marginBottom: 16,
                backgroundColor: "#fff",
                borderColor: "#ddd",
                borderWidth: 1,
                borderRadius: 10,
                padding: 16,
                shadowColor: "#000",
              }}
            >
              <CustomInput value={item.name} style={[styles.input, { flex: 2 }]} />
              <View style={{ height: 8 }} />
              <CustomInput
                placeholder="Qty"
                keyboardType="numeric"
                value={String(item.quantity)}
                onChangeText={(t) =>
                  updateField(item.id, "quantity", t.replace(/[^0-9.]/g, ""))
                }
                style={styles.input}
              />
              <View style={{ height: 8 }} />
              <CustomInput
                placeholder="Price"
                keyboardType="numeric"
                value={String(item.price)}
                onChangeText={(t) =>
                  updateField(item.id, "price", t.replace(/[^0-9.]/g, ""))
                }
                style={styles.input}
              />
              <View style={{ height: 8 }} />
              <CustomInput
                placeholder="Line Description"
                value={item.description}
                onChangeText={(t) => updateField(item.id, "description", t)}
                style={[styles.input, { flex: 2 }]}
              />
              <View style={{ height: 8 }} />
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 16,
                  backgroundColor: "#fff",
                  borderColor: "#ddd",
                  borderWidth: 1,
                  borderRadius: 10,
                  padding: 16,
                  shadowColor: "#000",
                }}
              >
                <Text style={styles.amount}>₹{item.amount.toFixed(2)}</Text>
                <TouchableOpacity
                  onPress={() => removeProduct(item.id)}
                  style={styles.removeBtn}
                  activeOpacity={0.8}
                >
                  <Text style={styles.removeBtnText}>Remove</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </ScrollView>

        {/* Totals */}
        <View style={styles.totalsBox}>
          <Text style={styles.totalsLine}>Total Amount: ₹{totalAmount.toFixed(2)}</Text>
          <Text style={styles.totalsLine}>Round Off: {roundOffStr}</Text>
          <Text style={[styles.totalsLine, styles.totalsStrong]}>
            Grand Total: ₹{grandTotal.toFixed(2)}
          </Text>
        </View>

        {/* Top-level Description (optional per schema) */}
        <Text style={styles.label}>Order Description</Text>
        <CustomInput
          placeholder="Add a top-level order description"
          value={topLevelDescription}
          onChangeText={setTopLevelDescription}
          multiline
          style={styles.input}
        />

        {/* Remarks */}
        <Text style={styles.label}>Remarks</Text>
        <CustomInput
          placeholder="Enter remarks"
          value={remark}
          onChangeText={setRemark}
          multiline
          style={styles.input}
        />

        {/* Terms */}
        <Text style={styles.label}>Terms & Conditions</Text>
        <CustomInput
          placeholder="Enter terms and conditions"
          value={terms}
          onChangeText={setTerms}
          multiline
          style={styles.input}
        />

        <View style={{ height: 8 }} />
        <Text style={{ fontSize: 16, fontWeight: "bold", marginBottom: 8 }}>
          Custom Labels & Values
        </Text>
        <ScrollView>
          {customLabels.map((item) => (
            <View key={item.id} style={styles.customBox}>
              <CustomInput
                placeholder="Label"
                value={item.label}
                onChangeText={(t) => updateCustomLabelField(item.id, "label", t)}
              />
              <View style={{ height: 8 }} />
              <CustomInput
                placeholder="Value"
                value={String(item.value)}
                onChangeText={(t) => updateCustomLabelField(item.id, "value", t)}
              />
              <View style={{ height: 8 }} />
              <View style={styles.rowBetween}>
                <TouchableOpacity onPress={() => removeCustomLabel(item.id)} style={styles.removeBtn}>
                  <Text style={styles.removeBtnText}>Remove</Text>
                </TouchableOpacity>

                {customLabels.length > 0 &&
                  customLabels[customLabels.length - 1].id === item.id && (
                    <TouchableOpacity onPress={addCustomLabel} style={styles.addBtn} activeOpacity={0.85}>
                      <Text style={styles.addBtnText}>+ Add New Label</Text>
                    </TouchableOpacity>
                  )}
              </View>
            </View>
          ))}

          {customLabels.length < 1 && (
            <TouchableOpacity onPress={addCustomLabel} style={styles.addBtn}>
              <Text style={styles.addBtnText}>+ Add New Label</Text>
            </TouchableOpacity>
          )}
        </ScrollView>

        {/* Save Button */}
        <TouchableOpacity onPress={handleSave} style={styles.saveBtn} disabled={saving}>
          {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveText}>Save Order</Text>}
        </TouchableOpacity>
      </View>

      {showDatePicker && (
        <DateTimePicker
          value={orderDate}
          mode="date"
          display="default"
          onChange={(_, selectedDate) => {
            setShowDatePicker(false);
            if (selectedDate) setOrderDate(selectedDate);
          }}
        />
      )}
    </ScrollContainer>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, marginBottom: 80 },
  label: { fontSize: 14, fontWeight: "bold", marginVertical: 8 },
  productRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
    marginBottom: 10,
  },
  input: {
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 6,
    padding: 8,
    minWidth: 60,
  },
  amount: { fontWeight: "bold", marginHorizontal: 6 },
  saveBtn: {
    marginTop: 16,
    backgroundColor: Colors.light.primary,
    padding: 12,
    alignItems: "center",
    borderRadius: 6,
  },
  saveText: { color: "#fff", fontWeight: "bold" },
  removeBtn: {
    backgroundColor: "#ff4d4f",
    borderRadius: 20,
    paddingVertical: 6,
    paddingHorizontal: 16,
    marginLeft: 12,
    flexDirection: "row",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
    elevation: 2,
  },
  removeBtnText: { color: "#fff", fontWeight: "bold", fontSize: 14 },
  addBtn: {
    marginTop: 8,
    backgroundColor: "#1890ff",
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 20,
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 2,
  },
  addBtnText: { color: "#fff", fontWeight: "bold", fontSize: 16 },
  customBox: {
    marginBottom: 16,
    backgroundColor: "#fff",
    borderColor: "#ddd",
    borderWidth: 1,
    borderRadius: 10,
    padding: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  totalsBox: {
    marginTop: 6,
    marginBottom: 12,
    backgroundColor: "#fff",
    borderColor: "#ddd",
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
  },
  totalsLine: { fontSize: 14, marginVertical: 2 },
  totalsStrong: { fontWeight: "700" },
});
