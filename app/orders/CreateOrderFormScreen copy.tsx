// screens/CreateOrderFormScreen.tsx
import ScrollContainer from "@/components/RnScrollContainer";
import CustomDropdown from "@/components/ui/CustomDropdown";
import CustomInput from "@/components/ui/CustomInput";
import { Colors } from "@/constants/Colors";
import inventoryService from "@/services/inventoryService";
import orderService from "@/services/orderService";
import { getSelectedTenant, getUserId } from "@/services/TenantService";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useNavigation } from "@react-navigation/native";
import { useLocalSearchParams } from "expo-router";
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

/** ================== Types & Constants ================== */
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

type Product = {
  productId: number;
  name: string;
  price?: number;
  productPricingID?: number;
  inventoryId?: number;
  [k: string]: any;
};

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
  unitID?: number;
  offerQty?: number | null;
  offerUnit?: string | number | null;
  batchNo?: string | null;
  orderDetailId?: number;
};

/** ================== Utils ================== */
const safeParse = <T,>(v: any, fallback: T): T => {
  if (v == null) return fallback;
  if (typeof v === "string") {
    try { return JSON.parse(v) as T; } catch { return fallback; }
  }
  if (Array.isArray(v) || typeof v === "object") return v as T;
  return fallback;
};



/** ---------- Normalizers to tolerate API shape differences ---------- */
const pick = <T = any>(o: any, keys: string[], fallback?: T): T =>
  keys.reduce<any>((acc, k) => (acc !== undefined ? acc : o?.[k]), undefined) ?? (fallback as any);

const toNumber = (v: any, d = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : d;
};

const parseMaybeArray = <T = any>(val: any, keys: string[]): T[] => {
  const raw = pick<any>(val, keys, []);
  if (typeof raw === "string") {
    try { return JSON.parse(raw) as T[]; } catch { return []; }
  }
  if (Array.isArray(raw)) return raw as T[];
  return [];
};

const normalizeOrderRow = (it: any): OrderRow => {
  const qty = toNumber(pick(it, ["quantity", "Quantity"], 0));
  const unitPrice = toNumber(pick(it, ["unitPrice", "UnitPrice", "TotalPrice"], 0));
  const productId = toNumber(pick(it, ["productId", "ProductId"]), 0);
  const name = pick<string>(it, ["product.name", "Productname", "name"], "") ||
    `Product #${productId}`;

  const unitID = toNumber(pick(it, ["unitID", "UnitID"]), 0) || undefined;
  const orderDetailId = toNumber(pick(it, ["orderDetailId", "OrderDetailId"]), 0) || undefined;
  const productPricingID = toNumber(pick(it, ["productPricingID", "ProductPricingID"]), 0) || undefined;
  const inventoryId =
    toNumber(pick(it, ["inventoryId", "product.inventoryDetails.inventoryId"]), 0) || undefined;

  const offerQty = pick<number | null>(it, ["offerQty"], null);
  const offerUnit = pick<string | number | null>(it, ["offerUnit"], null);
  const batchNo = pick<string>(it, ["batchNo"], "") ?? "";

  const amount = +(qty * unitPrice).toFixed(2);

  return {
    id: String(orderDetailId ?? `${productId}-${Date.now()}`),
    name,
    productId,
    quantity: qty,
    price: unitPrice,
    description: pick<string>(it, ["description"], "") ?? "",
    amount,
    unitID,
    productPricingID,
    inventoryId,
    offerQty,
    offerUnit,
    batchNo,
    orderDetailId,
  };
};

/** ================== Screen ================== */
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

  // Base lists
  const [customers, setCustomers] = useState<APICustomer[]>([]);
  const [products, setProducts] = useState<APIProduct[]>([]);

  // Form state
  const [orderProducts, setOrderProducts] = useState<OrderRow[]>([]);
  const [customer, setCustomer] = useState<number | null>(null);
  const [orderDate, setOrderDate] = useState(new Date());
  const [remark, setRemark] = useState("");
  const [terms, setTerms] = useState("");
  const [shippingAddress, setShippingAddress] = useState("789 Lane St.");
  const [billingAddress, setBillingAddress] = useState("789 Lane St.");
  const [topLevelDescription, setTopLevelDescription] = useState("");

  const [customLabels, setCustomLabels] = useState<any[]>([]);
  const [showDatePicker, setShowDatePicker] = useState(false);

  const [saving, setSaving] = useState(false);
  const [initializing, setInitializing] = useState(true);

  /** ---------- Custom label helpers ---------- */
  const updateCustomLabelField = (id: number, field: string, text: string) => {
    setCustomLabels((prev) => prev.map((item) => (item.id === id ? { ...item, [field]: text } : item)));
  };
  const removeCustomLabel = (id: number) => setCustomLabels((prev) => prev.filter((item) => item.id !== id));
  const addCustomLabel = () => {
    const newId = customLabels.length ? Math.max(...customLabels.map((i) => i.id)) + 1 : 1;
    setCustomLabels((prev) => [...prev, { id: newId, label: "", value: "", amount: 0 }]);
  };

  /** ---------- Fetch base data ---------- */
  useEffect(() => {
    (async () => {
      try {
        const id = await getUserId();
        const tenant = await getSelectedTenant();
        const tenantId = tenant?.TenantID;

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
        const custRes = await inventoryService.getCustomers(filterCustomerData, id!, tenantId);
        const custData: PagedResponse<APICustomer> =
          custRes?.data ?? { results: [], currentPage: 1, pageCount: 1, pageSize: 50, rowCount: 0 };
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
        const prodRes = await inventoryService.getProducts(filterProductData, id!, tenantId);
        const prodData: PagedResponse<APIProduct> =
          prodRes?.data ?? { results: [], currentPage: 1, pageCount: 1, pageSize: 50, rowCount: 0 };
        setProducts(prodData.results ?? []);
      } catch (e) {
        console.error("Error loading base lists", e);
        Alert.alert("Error", "Failed to load customers/products.");
      } finally {
        setInitializing(false);
      }
    })();
  }, []);

  /** ---------- Prefill in edit (robust to API variations) ---------- */
  useEffect(() => {
    if (!isEdit || !editOrderId) return;

    (async () => {
      try {
        setInitializing(true);
        const id = await getUserId();
        const tenant = await getSelectedTenant();
        const tenantId = tenant?.TenantID;

        const res = await orderService.getOrderDetails(id!, tenantId, editOrderId);
        const data = (res?.data ?? {}) as APIOrder & Record<string, any>;

        // 1) Status (handle Status | status | fallback)
        const apiStatus = pick<string>(data, ["Status", "status"], "Draft");
        setStatus(
          ACTIONS.some((a) => a.value === apiStatus) ? (apiStatus as OrderStatus) : "Draft"
        );

        // 2) Core fields
        setCustomer(pick<number | null>(data, ["CustomerId", "customerId"], null));

        const odt = pick<string>(data, ["OrderDate", "orderDate"]);
        setOrderDate(odt ? new Date(odt) : new Date());

        setRemark(pick<string>(data, ["Remarks", "remarks"], "") ?? "");
        setTerms(pick<string>(data, ["TermsAndCondition", "termsAndCondition"], "") ?? "");
        setTopLevelDescription(pick<string>(data, ["description"], "") ?? "");

        // Addresses (only overwrite if API has them)
        const apiBilling = pick<string | null>(data, ["BillingAddress", "billingAddress"], null);
        const apiShipping = pick<string | null>(data, ["ShippingAddress", "shippingAddress"], null);
        if (apiBilling != null) setBillingAddress(apiBilling);
        if (apiShipping != null) setShippingAddress(apiShipping);

        // 3) Custom labels from Customfields | customfields (array or string)
        const labelsArr = parseMaybeArray<any>(data, ["Customfields", "customfields"]);
        const withIds = (labelsArr || []).map((x: any, i: number) => ({
          id: i + 1,
          label: pick<string>(x, ["label", "fieldName"], "") ?? "",
          value: pick<string>(x, ["value"], "") ?? "",
          amount: 0,
        }));
        setCustomLabels(withIds);

        // 4) Order details from orderDetails | OrderDetails (array | string)
        const detailsArr =
          (Array.isArray((data as any).orderDetails) && (data as any).orderDetails) ||
          parseMaybeArray<OrderDetailAPIItem>(data, ["OrderDetails", "orderDetails"]);

        const rows: OrderRow[] = (detailsArr || []).map(normalizeOrderRow);
        setOrderProducts(rows);
      } catch (e) {
        console.error("getOrderDetails error", e);
        Alert.alert("Error", "Failed to load order details.");
      } finally {
        setInitializing(false);
      }
    })();
  }, [isEdit, editOrderId]);

  /** ---------- Product add / update / remove ---------- */
  const addProductToOrder = (selected: Product) => {
    if (orderProducts.some((p) => p.productId === selected.productId)) {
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
      unitID: 4, // sensible default
      offerQty: 1,
      offerUnit: 40,
      batchNo: "",
      orderDetailId: undefined,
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

  const incQty = (row: OrderRow) => updateField(row.id, "quantity", Math.max(0, Number(row.quantity) + 1));
  const decQty = (row: OrderRow) => updateField(row.id, "quantity", Math.max(0, Number(row.quantity) - 1));
  const removeProduct = (id: string) => setOrderProducts((prev) => prev.filter((p) => p.id !== id));

  /** ---------- Totals ---------- */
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

  /** ---------- Build payloads ---------- */
  const buildCreatePayload = useCallback(() => {
    return {
      customerId: customer,
      customerType: null,
      orderDate: orderDate.toISOString(),
      grandTotal: grandTotal,
      roundOff: "+0.00",
      status,
      preparedby: "adityaapex",
      shippingAddress,
      billingAddress,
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
      remarks: null,
      termsAndCondition: terms || "",
      dynamicLevel: "",
      taxbreakdown: "{}",
      customfields: JSON.stringify([
        { key: "2", id: 2, fieldName: "Service Charge", isPercentage: false },
        { key: "8", id: 8, fieldName: "SGST", isPercentage: false },
      ]),
      orderDetails: orderProducts.map((p) => ({
        orderId: 0,
        productId: p.productId,
        quantity: Number(p.quantity) || 0,
        unitPrice: Number(p.price) || 0,
        unitID: 4,
        totalPrice: +(Number(p.quantity) * Number(p.price)).toFixed(2),
        discountPercentage: 0,
        discountedPrice: +(Number(p.quantity) * Number(p.price)).toFixed(2),
        description: p.description || "",
        offerQty: p.offerQty ?? 1,
        offerUnit: p.offerUnit ?? "40",
        batchNo: p.batchNo ?? "",
        productPricingID: Number(p.productPricingID ?? 0),
        offerProductPricingID: Number(p.offerUnit ? p.productPricingID ?? 0 : 0),
      })),
    };
  }, [customer, orderDate, grandTotal, status, orderProducts, shippingAddress, billingAddress, terms]);

  const buildUpdatePayload = useCallback(
    (orderId: number) => {
      return {
        customerId: customer,
        customerType: null,
        orderDate: orderDate.toISOString(),
        grandTotal: grandTotal,
        roundOff: "+0.00",
        status,
        preparedby: "adityaapex",
        shippingAddress,
        billingAddress,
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
        remarks: remark ?? "",
        termsAndCondition: terms || "",
        dynamicLevel: "",
        taxbreakdown: "{\"1005\":27.27272727272731}",
        customfields: JSON.stringify([
          { key: "2", id: 2, fieldName: "Service Charge", isPercentage: false },
          { key: "8", id: 8, fieldName: "SGST", isPercentage: false },
        ]),
        orderId,
        orderDetails: orderProducts.map((p) => {
          const base: any = {
            orderId,
            productId: p.productId,
            quantity: Number(p.quantity) || 0,
            unitPrice: Number(p.price) || 0,
            unitID: 4,
            totalPrice: +(Number(p.quantity) * Number(p.price)).toFixed(2),
            discountPercentage: 0,
            discountedPrice: +(Number(p.quantity) * Number(p.price)).toFixed(2),
            description: p.description || "",
            offerQty: p.offerQty ?? 1,
            offerUnit: Number(p.offerUnit ?? 40),
            batchNo: p.batchNo ?? "",
            productPricingID: Number(p.productPricingID ?? 0),
            offerProductPricingID: Number(p.productPricingID ?? 0),
          };
          if (p.orderDetailId) base.orderDetailId = p.orderDetailId;
          return base;
        }),
      };
    },
    [customer, orderDate, grandTotal, status, orderProducts, remark, shippingAddress, billingAddress, terms]
  );

  /** ---------- Save (Create or Update) ---------- */
  const handleSave = async () => {
    if (!customer) return Alert.alert("Validation", "Please select a customer");
    if (!orderProducts.length) return Alert.alert("Validation", "Please add at least one product");

    try {
      setSaving(true);
      const id = await getUserId();
      const tenant = await getSelectedTenant();
      const tenantId = tenant?.TenantID;

      if (isEdit && editOrderId) {
        const payload = buildUpdatePayload(editOrderId);
        await orderService.updateOrder(id!, tenantId, String(editOrderId), payload);
        Alert.alert("Success", "Order updated successfully.");
      } else {
        const payload = buildCreatePayload();
        await orderService.requestOrder(id!, tenantId, payload); // ✅ pass tenantId.TenantID earlier; we already extracted
        Alert.alert("Success", "Order created successfully.");
      }

      // @ts-ignore
      navigation.goBack();
    } catch (err: any) {
      console.error("Save error:", err?.response?.data || err?.message || err);
      Alert.alert(
        "Error",
        err?.response?.data?.message ||
        err?.response?.data?.title ||
        err?.message ||
        (isEdit ? "Failed to update order." : "Failed to create order.")
      );
    } finally {
      setSaving(false);
    }
  };

  /** ================== UI ================== */
  if (initializing) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollContainer>
        <View style={styles.container}>
          {/* Header bar with status chip */}
          <View style={styles.headerRow}>
            <Text style={styles.h1}>{isEdit ? "Edit Order" : "Create Order"}</Text>
            <View style={[styles.statusPill, { backgroundColor: "#e8f5e9" }]}>
              <Text style={styles.statusPillText}>{status}</Text>
            </View>
          </View>

          {/* Customer */}
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Customer & Date</Text>
            <CustomDropdown
              label="Customer"
              value={customers.find((c) => c.CustomerId === customer)?.CustomerName || ""}
              options={customers.map((c) => c.CustomerName ?? "")}
              onSelect={(selectedName) => {
                const sel = customers.find((c) => c.CustomerName === selectedName);
                if (sel) {
                  setCustomer(sel.CustomerId);
                  // Prefill addresses if available
                  setBillingAddress(sel.BillingAddress ?? billingAddress);
                  setShippingAddress(sel.ShippingAddress ?? shippingAddress);
                }
              }}
            />

            <Text style={styles.label}>Order Date</Text>
            <TouchableOpacity
              onPress={() => setShowDatePicker(true)}
              style={[styles.input, styles.inputRow]}
              activeOpacity={0.8}
            >
              <Text>{orderDate.toLocaleDateString()}</Text>
              <Text style={{ fontSize: 18, color: "#888" }}>🗓️</Text>
            </TouchableOpacity>

            <View style={{ height: 8 }} />
            <CustomDropdown
              label="Action / Status"
              value={ACTIONS.find((a) => a.value === status)?.label ?? "Save as Draft"}
              options={ACTIONS.map((a) => a.label)}
              onSelect={(label) => {
                const found = ACTIONS.find((a) => a.label === label);
                if (found) setStatus(found.value);
              }}
            />
          </View>

          {/* Addresses */}
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Addresses</Text>
            <CustomInput placeholder="Billing Address" value={billingAddress} onChangeText={setBillingAddress} />
            <View style={{ height: 8 }} />
            <CustomInput placeholder="Shipping Address" value={shippingAddress} onChangeText={setShippingAddress} />
          </View>

          {/* Product picker */}
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Add Product</Text>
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
          </View>

          {/* Product list */}
          {orderProducts.length > 0 && (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Items</Text>
              <ScrollView>
                {orderProducts.map((item) => (
                  <View key={item.id} style={styles.itemRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.itemTitle}>{item.name}</Text>
                      <CustomInput
                        placeholder="Line Description"
                        value={item.description}
                        onChangeText={(t) => updateField(item.id, "description", t)}
                        style={[styles.input, { marginTop: 6 }]}
                      />
                    </View>

                    <View style={styles.qtyPriceBox}>
                      <Text style={styles.subLabel}>Qty</Text>
                      <View style={styles.stepper}>
                        <TouchableOpacity onPress={() => decQty(item)} style={styles.stepBtn}><Text style={styles.stepText}>–</Text></TouchableOpacity>
                        <Text style={styles.qtyText}>{item.quantity}</Text>
                        <TouchableOpacity onPress={() => incQty(item)} style={styles.stepBtn}><Text style={styles.stepText}>+</Text></TouchableOpacity>
                      </View>

                      <Text style={[styles.subLabel, { marginTop: 8 }]}>Price</Text>
                      <CustomInput
                        placeholder="Price"
                        keyboardType="numeric"
                        value={String(item.price)}
                        onChangeText={(t) => updateField(item.id, "price", t.replace(/[^0-9.]/g, ""))}
                        style={[styles.input, { width: 120 }]}
                      />
                    </View>

                    <View style={styles.amountCol}>
                      <Text style={styles.amount}>₹{item.amount.toFixed(2)}</Text>
                      <TouchableOpacity onPress={() => removeProduct(item.id)} style={styles.removeBtn} activeOpacity={0.8}>
                        <Text style={styles.removeBtnText}>Remove</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}
              </ScrollView>
            </View>
          )}

          {/* Totals */}
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Summary</Text>
            <View style={styles.totalsLineRow}>
              <Text style={styles.totalsLabel}>Total</Text>
              <Text style={styles.totalsValue}>₹{totalAmount.toFixed(2)}</Text>
            </View>
            <View style={styles.totalsLineRow}>
              <Text style={styles.totalsLabel}>Round Off</Text>
              <Text style={styles.totalsValue}>{roundOffStr}</Text>
            </View>
            <View style={[styles.totalsLineRow, { marginTop: 6 }]}>
              <Text style={[styles.totalsLabel, styles.totalsStrong]}>Grand Total</Text>
              <Text style={[styles.totalsValue, styles.totalsStrong]}>₹{grandTotal.toFixed(2)}</Text>
            </View>
          </View>

          {/* Notes */}
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Notes</Text>
            <CustomInput
              placeholder="Top-level order description"
              value={topLevelDescription}
              onChangeText={setTopLevelDescription}
              multiline
              style={styles.input}
            />
            <View style={{ height: 8 }} />
            <CustomInput placeholder="Remarks" value={remark} onChangeText={setRemark} multiline style={styles.input} />
            <View style={{ height: 8 }} />
            <CustomInput placeholder="Terms & Conditions" value={terms} onChangeText={setTerms} multiline style={styles.input} />
          </View>

          {/* Custom Labels */}
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Custom Labels</Text>
            {customLabels.length === 0 ? (
              <TouchableOpacity onPress={addCustomLabel} style={styles.addBtn}>
                <Text style={styles.addBtnText}>+ Add New Label</Text>
              </TouchableOpacity>
            ) : (
              customLabels.map((item) => (
                <View key={item.id} style={styles.customRow}>
                  <CustomInput placeholder="Label" value={item.label} onChangeText={(t) => updateCustomLabelField(item.id, "label", t)} />
                  <View style={{ height: 8 }} />
                  <CustomInput placeholder="Value" value={String(item.value)} onChangeText={(t) => updateCustomLabelField(item.id, "value", t)} />
                  <View style={styles.rowBetween}>
                    <TouchableOpacity onPress={() => removeCustomLabel(item.id)} style={styles.removeBtn}>
                      <Text style={styles.removeBtnText}>Remove</Text>
                    </TouchableOpacity>
                    {customLabels[customLabels.length - 1].id === item.id && (
                      <TouchableOpacity onPress={addCustomLabel} style={styles.addBtn} activeOpacity={0.85}>
                        <Text style={styles.addBtnText}>+ Add New Label</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              ))
            )}
          </View>

          {/* Sticky footer-like button */}
          <View style={{ height: 12 }} />
          <TouchableOpacity
            onPress={handleSave}
            style={[styles.saveBtn, { opacity: saving ? 0.7 : 1 }]}
            disabled={saving}
          >
            {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveText}>{isEdit ? "Update Order" : "Save Order"}</Text>}
          </TouchableOpacity>

          <View style={{ height: 20 }} />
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
    </KeyboardAvoidingView>
  );
}

/** ================== Styles ================== */
const styles = StyleSheet.create({
  container: { padding: 16 },
  h1: { fontSize: 20, fontWeight: "800", color: "#111" },

  headerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 },

  statusPill: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 20 },
  statusPillText: { fontSize: 12, color: "#2e7d32", fontWeight: "700" },

  card: {
    marginBottom: 14,
    backgroundColor: "#fff",
    borderColor: "#e5e7eb",
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 1,
  },

  sectionTitle: { fontWeight: "800", color: "#222", marginBottom: 10 },

  label: { fontSize: 13, fontWeight: "700", marginVertical: 6, color: "#333" },
  subLabel: { fontSize: 12, color: "#666" },

  input: {
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 8,
    padding: 10,
    minWidth: 60,
    backgroundColor: "#fff",
  },
  inputRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },

  itemRow: {
    flexDirection: "row",
    gap: 10,
    alignItems: "flex-start",
    borderWidth: 1,
    borderColor: "#f1f5f9",
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
  },
  itemTitle: { fontWeight: "700", color: "#111", fontSize: 14 },

  qtyPriceBox: { width: 140 },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#f8fafc",
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  stepBtn: {
    width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center",
    backgroundColor: "#fff", borderWidth: 1, borderColor: "#e2e8f0",
  },
  stepText: { fontSize: 16, fontWeight: "800", color: "#111" },
  qtyText: { minWidth: 28, textAlign: "center", fontWeight: "700" },

  amountCol: { alignItems: "flex-end", justifyContent: "space-between" },
  amount: { fontWeight: "800", fontSize: 14, color: "#111" },

  removeBtn: {
    backgroundColor: "#ef4444",
    borderRadius: 999,
    paddingVertical: 6,
    paddingHorizontal: 14,
    marginTop: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 3,
    elevation: 2,
  },
  removeBtnText: { color: "#fff", fontWeight: "800", fontSize: 12 },

  rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },

  customRow: {
    marginBottom: 12,
    backgroundColor: "#fafafa",
    borderColor: "#eee",
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
  },

  totalsLineRow: { flexDirection: "row", justifyContent: "space-between", marginVertical: 4 },
  totalsLabel: { fontSize: 14, color: "#374151" },
  totalsValue: { fontSize: 14, fontWeight: "600", color: "#111827" },
  totalsStrong: { fontWeight: "800", fontSize: 16 },

  addBtn: {
    marginTop: 6,
    backgroundColor: "#2563eb",
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 999,
    alignItems: "center",
    alignSelf: "flex-start",
  },
  addBtnText: { color: "#fff", fontWeight: "800" },

  saveBtn: {
    backgroundColor: Colors.light.primary,
    padding: 14,
    borderRadius: 10,
    alignItems: "center",
  },
  saveText: { color: "#fff", fontWeight: "800" },
});
