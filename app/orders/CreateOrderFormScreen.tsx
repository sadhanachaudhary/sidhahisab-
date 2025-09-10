import ScrollContainer from "@/components/RnScrollContainer";
import CustomDropdown from "@/components/ui/CustomDropdown";
import CustomInput from "@/components/ui/CustomInput";
import { Colors } from "@/constants/Colors";
import inventoryService from "@/services/inventoryService";
import orderService from "@/services/orderService";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useNavigation } from "@react-navigation/native";
import { useLocalSearchParams } from "expo-router";
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

type OrderStatus =
  | "Draft"
  | "Quotation"
  | "Customer Confirmed"
  | "Confirmed"
  | "Confirm & Dispatch";

const ACTIONS: { label: string; value: OrderStatus }[] = [
  { label: "Save as Draft", value: "Draft" },
  { label: "Create Quotation", value: "Quotation" },
  { label: "Customer Confirmed", value: "Customer Confirmed" },
  { label: "Order Confirmed", value: "Confirmed" },
  { label: "Confirm & Dispatch", value: "Confirm & Dispatch" },
];

// -------- Types --------
type APICustomer = {
  CustomerId: number;
  CustomerName: string | null;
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

type APIProduct = {
  Product_Id: number;
  Product_Name: string;
  Product_Price?: number | null;
  Product_Description?: string | null;
  Product_IsActive?: boolean | null;
  HSNCode?: string | null;
  UnitName?: string | null;
  Inventory_Quantity?: number | null;
  ImagePath?: string | null;
  Category_Name?: string | null;
};

type PagedResponse<T> = {
  results: T[];
  currentPage: number;
  pageCount: number;
  pageSize: number;
  rowCount: number;
};

type OrderDetailAPIItem = {
  ProductId: number;
  Quantity: number;
  UnitID?: number;
  Productname?: string;
  OrderDetailId?: number;
  ImagePath?: string;
  UnitPrice?: number;
  TotalPrice?: number;
  [k: string]: any;
};

type APIOrder = {
  OrderId: number;
  OrderNumber?: string | null;
  CustomerId?: number | null;
  CustomerName?: string | null;
  OrderDate?: string | null;
  Status?: string | null;
  PaymentMode?: string | null;
  PaymentStatus?: string | null;
  TotalAmount?: number | null;
  TotalTax?: number | null;
  GrandTotal?: number | null;
  BillingAddress?: string | null;
  ShippingAddress?: string | null;
  Estimate_No?: string | null;
  Remarks?: string | null;
  TermsAndCondition?: string | null;
  Customfields?: any;        // may be stringified JSON
  OrderDetails?: any;        // may be stringified JSON
};

type Product = { productId: number; name: string; price?: number; productPricingID?: number; inventoryId?: number;[k: string]: any; };
// add these fields
type OrderRow = {
  id: string;
  name: string;
  productId: number;
  quantity: number;
  price: number;              // unitPrice
  description: string;
  amount: number;             // quantity * price
  productPricingID?: number;
  inventoryId?: number;
  // edit extras (preserved on update)
  unitID?: number;            // e.g. 40 or 3072
  offerQty?: number | null;   // may be null or number
  offerUnit?: string | number | null; // may be "40" or 40
  batchNo?: string | null;
  orderDetailId?: number;     // present only for existing lines
};


// -------- Utils --------
const addDays = (date: Date, days: number) => {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
};
const safeParse = <T,>(v: any, fallback: T): T => {
  if (v == null) return fallback;
  if (typeof v === "string") {
    try { return JSON.parse(v) as T; } catch { return fallback; }
  }
  if (Array.isArray(v) || typeof v === "object") return v as T;
  return fallback;
};

// =================================
export default function CreateOrderFormScreen() {
  const navigation = useNavigation();
  const params = useLocalSearchParams<{ mode?: string; orderId?: string }>();
  const isEdit = params?.mode === "edit";
  const editOrderId = params?.orderId ? Number(params.orderId) : undefined;
  const [status, setStatus] = useState<OrderStatus>("Draft");
  useLayoutEffect(() => {
    navigation.setOptions({
      title: isEdit ? "Edit Order" : "Create New Order",
      headerStyle: { backgroundColor: Colors.dark.primary },
      headerTintColor: Colors.dark.white,
    });
  }, [navigation, isEdit]);

  // Data state
  const [customers, setCustomers] = useState<APICustomer[]>([]);
  const [products, setProducts] = useState<APIProduct[]>([]);

  // Form state
  const [orderProducts, setOrderProducts] = useState<OrderRow[]>([]);
  const [customer, setCustomer] = useState<number | null>(null);
  const [orderDate, setOrderDate] = useState(new Date());
  const [remark, setRemark] = useState("");
  const [terms, setTerms] = useState("");
  const [topLevelDescription, setTopLevelDescription] = useState("");

  const [customLabels, setCustomLabels] = useState<any[]>([]);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [saving, setSaving] = useState(false);
  const [initializing, setInitializing] = useState(true);

  // ------- Custom label helpers -------
  const updateCustomLabelField = (id: number, field: string, text: string) => {
    setCustomLabels((prev) => prev.map((item) => (item.id === id ? { ...item, [field]: text } : item)));
  };
  const removeCustomLabel = (id: number) => setCustomLabels((prev) => prev.filter((item) => item.id !== id));
  const addCustomLabel = () => {
    const newId = customLabels.length ? Math.max(...customLabels.map((i) => i.id)) + 1 : 1;
    setCustomLabels((prev) => [...prev, { id: newId, label: "", value: "", amount: 0 }]);
  };



  // ------- Fetch base data (customers/products) -------
  useEffect(() => {
    (async () => {
      try {
        const id = "2f77522d-48bf-458b-d8e9-08dd34668e41";
        const tenantId = "c6142cc8-4977-4b2f-92bf-b5f89a94a8fa";

        const filterCustomerData = {
          columns: "*",
          pageNumber: 1,
          pageSize: 50,
          sortData: "",
          additionalWhere: "(IsDeleted LIKE '0')",
          searchParams: "[]",
          tableName: "",
          sortBy: "DESC",
          qID: 0,
        };
        const custRes = await inventoryService.getCustomers(filterCustomerData, id, tenantId);
        const custData: PagedResponse<APICustomer> = custRes?.data ?? { results: [], currentPage: 1, pageCount: 1, pageSize: 50, rowCount: 0 };
        setCustomers(custData.results ?? []);

        const filterProductData = {
          columns: "*",
          pageNumber: 1,
          pageSize: 50,
          sortData: "Product_Name desc",
          searchParams: "[]",
          tableName: "",
          sortBy: "ASC",
          qID: 0,
        };
        const prodRes = await inventoryService.getProducts(filterProductData, id, tenantId);
        const prodData: PagedResponse<APIProduct> = prodRes?.data ?? { results: [], currentPage: 1, pageCount: 1, pageSize: 50, rowCount: 0 };
        setProducts(prodData.results ?? []);
      } catch (e) {
        console.error("Error loading base lists", e);
        Alert.alert("Error", "Failed to load customers/products.");
      } finally {
        setInitializing(false);
      }
    })();
  }, []);

  // ------- If editing: fetch the order and prefill -------
  useEffect(() => {
    if (!isEdit || !editOrderId) return;
    (async () => {
      try {
        setInitializing(true);
        console.log("Fetching details for order ID:", editOrderId);

        const tenantId = "c6142cc8-4977-4b2f-92bf-b5f89a94a8fa";
        const id = "2f77522d-48bf-458b-d8e9-08dd34668e41";
        const res = await orderService.getOrderDetails(id, tenantId, editOrderId);
        console.log("Fetched order details:", res?.data);

        const data = (res?.data ?? {}) as any as APIOrder & {
          orderDetails?: OrderDetailAPIItem[];
          customfields?: string | any[];
          Remarks?: string | null;
          TermsAndCondition?: string | null;
        };

        const apiStatus: string =
          data.Status ?? data.Status ?? "Draft";

        if (ACTIONS.some((a) => a.value === apiStatus)) {
          setStatus(apiStatus as OrderStatus);
        } else {
          console.warn("Unknown status from API:", apiStatus);
          setStatus("Draft");
        }



        // Basic fields
        setCustomer(data.CustomerId ?? (data as any).customerId ?? null);
        setOrderDate(
          data.OrderDate
            ? new Date(data.OrderDate)
            : (data as any).orderDate
              ? new Date((data as any).orderDate as string)
              : new Date()
        );
        setRemark(
          data.Remarks ??
          (data as any).remarks ??
          ""
        );
        setTerms(
          data.TermsAndCondition ??
          (data as any).termsAndCondition ??
          ""
        );
        setTopLevelDescription(
          (data as any).description ?? ""
        );

        // Custom labels (can be in Customfields or customfields)
        const labelsRaw =
          (data as any).Customfields ??
          (data as any).customfields ??
          [];
        const labelsArr = safeParse<any[]>(labelsRaw, []);
        const withIds = (labelsArr || []).map((x, i) => ({
          id: i + 1,
          label: x.label ?? x.fieldName ?? "",
          value: x.value ?? "",
          amount: 0,
        }));
        setCustomLabels(withIds);

        // Items (can be in OrderDetails or orderDetails)
        const od =
          (data as any).orderDetails ??
          safeParse<OrderDetailAPIItem[]>((data as any).OrderDetails, []);

        const rows: OrderRow[] = (od || []).map((it: any) => {
          const qty = Number(it.quantity ?? it.Quantity ?? 0);
          const unitPrice = Number(it.unitPrice ?? it.UnitPrice ?? 0);
          const name =
            it.product?.name ??
            it.Productname ??
            `Product #${it.productId ?? it.ProductId}`;

          return {
            id: String(it.orderDetailId ?? it.OrderDetailId ?? `${it.productId}-${Date.now()}`),
            name,
            productId: Number(it.productId ?? it.ProductId),
            quantity: qty,
            price: unitPrice,
            description: it.description ?? "",
            amount: +(qty * unitPrice).toFixed(2),

            // preserve everything you’ll need to resend
            unitID: Number(it.unitID ?? it.UnitID ?? 0) || undefined,
            productPricingID: Number(it.productPricingID ?? 0) || undefined,
            inventoryId: Number(it.inventoryId ?? it.product?.inventoryDetails?.inventoryId ?? 0) || undefined,
            offerQty: it.offerQty ?? null,
            offerUnit: it.offerUnit ?? null,      // could be "40"
            batchNo: it.batchNo ?? "",
            orderDetailId: Number(it.orderDetailId ?? it.OrderDetailId ?? 0) || undefined,
          };
        });
        setOrderProducts(rows);


        setOrderProducts(rows);
      } catch (e) {
        console.error("getOrderDetails error", e);
        Alert.alert("Error", "Failed to load order details.");
      } finally {
        setInitializing(false);
      }
    })();
  }, [isEdit, editOrderId]);


  // ------- Product add / update / remove -------
  const addProductToOrder = (selected: Product) => {
    if (orderProducts.some(p => p.productId === selected.productId)) {
      Alert.alert("Already Added", "This product is already in the order.");
      return;
    }
    const basePrice = Number(selected.price ?? 0);
    const newItem: OrderRow = {
      id: Date.now().toString(),
      name: selected.name,
      productId: selected.productId,
      quantity: 1,
      price: basePrice,
      description: "",
      amount: +(1 * basePrice).toFixed(2),
      productPricingID: selected.productPricingID ?? 0,
      inventoryId: selected.inventoryId ?? 0,

      // sensible defaults (no orderDetailId on new)
      unitID: 4, // set your app’s default unit if any
      offerQty: 1, // your sample uses 1
      offerUnit: 40, // your sample shows 40 (number) for create
      batchNo: "",
      orderDetailId: undefined
    };
    setOrderProducts(prev => [...prev, newItem]);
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

  const removeProduct = (id: string) => setOrderProducts((prev) => prev.filter((p) => p.id !== id));


  // ------- Totals -------
  const totalAmount = useMemo(
    () => +orderProducts.reduce((sum, p) => sum + (Number(p.amount) || 0), 0).toFixed(2),
    [orderProducts]
  );
  const grandTotal = totalAmount;
  const roundOffStr = useMemo(() => {
    const diff = +(grandTotal - Math.round(grandTotal)).toFixed(2);
    const sign = diff >= 0 ? "+" : "-";
    const abs = Math.abs(diff).toFixed(2);
    return `${sign}${abs}`;
  }, [grandTotal]);

  // ------- Build payload -------
  const buildCreatePayload = useCallback(() => {
    return {
      customerId: customer,
      customerType: null,
      orderDate: orderDate.toISOString(),
      grandTotal: grandTotal,
      roundOff: "+0.00",                        // your sample has string "+0.00"
      status,
      preparedby: "adityaapex",
      shippingAddress: "789 Lane St.",          // fill from your form if you have inputs
      billingAddress: "789 Lane St.",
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
      remarks: null,                            // exactly as sample
      termsAndCondition: "",
      dynamicLevel: "",
      taxbreakdown: "{}",                       // string
      customfields: JSON.stringify([
        { key: "2", id: 2, fieldName: "Service Charge", isPercentage: false },
        { key: "8", id: 8, fieldName: "SGST", isPercentage: false },
      ]),
      orderDetails: orderProducts.map((p) => ({
        orderId: 0,                             // create sample
        productId: p.productId,
        quantity: Number(p.quantity) || 0,
        unitPrice: Number(p.price) || 0,
        unitID: 4,
        //  Number(p.unitID ?? 0),
        totalPrice: +(Number(p.quantity) * Number(p.price)).toFixed(2),
        discountPercentage: 0,
        discountedPrice: +(Number(p.quantity) * Number(p.price)).toFixed(2),
        description: p.description || "",
        offerQty: p.offerQty ?? null,           // sample uses 1
        offerUnit: p.offerUnit ?? null,         // sample uses "40" (string) on create
        batchNo: p.batchNo ?? "",
        productPricingID: Number(p.productPricingID ?? 0),
        offerProductPricingID: Number(p.offerUnit ? p.productPricingID ?? 0 : 0),
      })),
    };
  }, [customer, orderDate, grandTotal, orderProducts]);

  const buildUpdatePayload = useCallback((orderId: number) => {
    return {
      customerId: customer,
      customerType: null,
      orderDate: orderDate.toISOString(),
      grandTotal: grandTotal,
      roundOff: "+0.00",
      status,      
      preparedby: "adityaapex",
      shippingAddress: "789 Lane St.",
      billingAddress: "789 Lane St.",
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
      remarks: remark ?? "",                    // sample had ""
      termsAndCondition: "",
      dynamicLevel: "",
      taxbreakdown: "{\"1005\":27.27272727272731}",  // match your update example
      customfields: JSON.stringify([
        { key: "2", id: 2, fieldName: "Service Charge", isPercentage: false },
        { key: "8", id: 8, fieldName: "SGST", isPercentage: false },
      ]),
      orderId,                                  // update sample requires this
      orderDetails: orderProducts.map((p) => {
        const base = {
          orderId,
          productId: p.productId,
          quantity: Number(p.quantity) || 0,
          unitPrice: Number(p.price) || 0,
          unitID: 4,
          // Number(p.unitID ?? 0),
          totalPrice: +(Number(p.quantity) * Number(p.price)).toFixed(2),
          discountPercentage: 0,
          discountedPrice: +(Number(p.quantity) * Number(p.price)).toFixed(2),
          description: p.description || "",
          offerQty: p.offerQty ?? 1,            // your sample uses 1
          offerUnit: Number(p.offerUnit ?? 40), // your update sample shows number 40 (not string)
          batchNo: p.batchNo ?? "",
          productPricingID: Number(p.productPricingID ?? 0),
          offerProductPricingID: Number(p.productPricingID ?? 0),
        } as any;

        // include orderDetailId ONLY for existing lines
        if (p.orderDetailId) base.orderDetailId = p.orderDetailId;
        return base;
      }),
    };
  }, [customer, orderDate, grandTotal, orderProducts, remark]);

  // ------- Save (Create or Update) -------
  const handleSave = async () => {
    if (!customer) return Alert.alert("Validation", "Please select a customer");
    if (!orderProducts.length) return Alert.alert("Validation", "Please add at least one product");

    try {
      setSaving(true);
      const id = "2f77522d-48bf-458b-d8e9-08dd34668e41";
      const tenantId = "c6142cc8-4977-4b2f-92bf-b5f89a94a8fa";

      if (isEdit && editOrderId) {
        const payload = buildUpdatePayload(editOrderId);
        console.log("Update payload:", payload);
        await orderService.updateOrder(id, tenantId, String(editOrderId), payload);
        Alert.alert("Success", "Order updated successfully.");
      } else {
        const payload = buildCreatePayload();
        console.log("Create payload:", payload);
        await orderService.requestOrder(id, tenantId, payload);
        Alert.alert("Success", "Order created successfully.");
      }

      // @ts-ignore
      navigation.goBack();
    } catch (err: any) {
      console.error("Save error:", err?.response?.data || err?.message || err);
      Alert.alert("Error",
        err?.response?.data?.message ||
        err?.response?.data?.title ||
        err?.message ||
        (isEdit ? "Failed to update order." : "Failed to create order.")
      );
    } finally {
      setSaving(false);
    }
  };


  if (initializing) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator />
      </View>
    );
  }

  return (
    <ScrollContainer>
      <View style={styles.container}>
        {/* Customer */}
        <CustomDropdown
          label="Customer"
          value={customers.find((c) => c.CustomerId === customer)?.CustomerName || ""}
          options={customers.map((c) => c.CustomerName ?? "")}
          onSelect={(selectedName) => {
            const sel = customers.find((c) => c.CustomerName === selectedName);
            if (sel) setCustomer(sel.CustomerId);
          }}
        />

        {/* Order Date */}
        <Text style={styles.label}>Order Date</Text>
        <TouchableOpacity
          onPress={() => setShowDatePicker(true)}
          style={[styles.input, { flexDirection: "row", justifyContent: "space-between", alignItems: "center" }]}
          activeOpacity={0.8}
        >
          <Text>{orderDate.toLocaleDateString()}</Text>
          <Text style={{ fontSize: 18, color: "#888" }}>🕒</Text>
        </TouchableOpacity>

        {/* Product Dropdown */}
        <CustomDropdown
          label="Product"
          value=""
          options={products.map((p) => p.Product_Name)}
          onSelect={(selectedName) => {
            const selectedProduct = products.find((p) => p.Product_Name === selectedName);
            if (selectedProduct) {
              const mapped: Product = {
                productId: selectedProduct.Product_Id,
                name: selectedProduct.Product_Name,
                price: selectedProduct.Product_Price ?? undefined,
              };
              addProductToOrder(mapped);
            }
          }}
        />

        {/* Product List */}
        <ScrollView>
          {orderProducts.map((item) => (
            <View key={item.id} style={styles.card}>
              <CustomInput value={item.name} style={[styles.input, { flex: 2 }]} />

              <View style={{ height: 8 }} />
              <CustomInput
                placeholder="Qty"
                keyboardType="numeric"
                value={String(item.quantity)}
                onChangeText={(t) => updateField(item.id, "quantity", t.replace(/[^0-9.]/g, ""))}
                style={styles.input}
              />

              <View style={{ height: 8 }} />
              <CustomInput
                placeholder="Price"
                keyboardType="numeric"
                value={String(item.price)}
                onChangeText={(t) => updateField(item.id, "price", t.replace(/[^0-9.]/g, ""))}
                style={styles.input}
              />

              <View style={{ height: 8 }} />
              <CustomInput
                placeholder="Line Description"
                value={item.description}
                onChangeText={(t) => updateField(item.id, "description", t)}
                style={[styles.input, { flex: 2 }]}
              />

              <View style={styles.amountRow}>
                <Text style={styles.amount}>₹{item.amount.toFixed(2)}</Text>
                <TouchableOpacity onPress={() => removeProduct(item.id)} style={styles.removeBtn} activeOpacity={0.8}>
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
          <Text style={[styles.totalsLine, styles.totalsStrong]}>Grand Total: ₹{grandTotal.toFixed(2)}</Text>
        </View>

        {/* Optional description */}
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
        <CustomInput placeholder="Enter remarks" value={remark} onChangeText={setRemark} multiline style={styles.input} />

        {/* Terms */}
        <Text style={styles.label}>Terms & Conditions</Text>
        <CustomInput placeholder="Enter terms and conditions" value={terms} onChangeText={setTerms} multiline style={styles.input} />

        {/* Custom Labels */}
        <View style={{ height: 8 }} />
        <Text style={{ fontSize: 16, fontWeight: "bold", marginBottom: 8 }}>Custom Labels & Values</Text>
        <ScrollView>
          {customLabels.map((item) => (
            <View key={item.id} style={styles.customBox}>
              <CustomInput placeholder="Label" value={item.label} onChangeText={(t) => updateCustomLabelField(item.id, "label", t)} />
              <View style={{ height: 8 }} />
              <CustomInput placeholder="Value" value={String(item.value)} onChangeText={(t) => updateCustomLabelField(item.id, "value", t)} />
              <View style={{ height: 8 }} />
              <View style={styles.rowBetween}>
                <TouchableOpacity onPress={() => removeCustomLabel(item.id)} style={styles.removeBtn}>
                  <Text style={styles.removeBtnText}>Remove</Text>
                </TouchableOpacity>

                {customLabels.length > 0 && customLabels[customLabels.length - 1].id === item.id && (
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

        <CustomDropdown
          label="Select Action"
          value={ACTIONS.find(a => a.value === status)?.label ?? "Save as Draft"}
          options={ACTIONS.map(a => a.label)}
          onSelect={(label) => {
            const found = ACTIONS.find(a => a.label === label);
            if (found) setStatus(found.value);
          }}
        />
        {/* Save */}
        <TouchableOpacity onPress={handleSave} style={styles.saveBtn} disabled={saving}>
          {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveText}>{isEdit ? "Update Order" : "Save Order"}</Text>}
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

// -------- Styles --------
const styles = StyleSheet.create({
  container: { padding: 16, marginBottom: 80 },
  label: { fontSize: 14, fontWeight: "bold", marginVertical: 8 },

  input: {
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 6,
    padding: 8,
    minWidth: 60,
    backgroundColor: "#fff",
  },

  card: {
    marginBottom: 16,
    backgroundColor: "#fff",
    borderColor: "#ddd",
    borderWidth: 1,
    borderRadius: 10,
    padding: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 1,
  },

  amountRow: {
    marginTop: 8,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#eee",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: "#fafafa",
  },

  amount: { fontWeight: "bold", fontSize: 14 },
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
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 1,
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

  saveBtn: {
    marginTop: 16,
    backgroundColor: Colors.light.primary,
    padding: 12,
    alignItems: "center",
    borderRadius: 6,
  },
  saveText: { color: "#fff", fontWeight: "bold" },
});

