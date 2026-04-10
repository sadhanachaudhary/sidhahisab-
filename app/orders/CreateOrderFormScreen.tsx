import { OrderForSkeletonList } from "@/components/OrderFormSkelton";
import ScrollContainer from "@/components/RnScrollContainer";
import AddCustomerModal from "@/components/ui/AddCustomerModal";
import AddProductModal from "@/components/ui/AddProductModal";
import AutocompleteInput from "@/components/ui/AutocompleteInput";
import CustomDropdown from "@/components/ui/CustomDropdown";
import CustomInput from "@/components/ui/CustomInput";
import { Colors } from "@/constants/Colors";
import { useOrders } from "@/context/OrdersContext";
import { useProfile } from "@/context/ProfileContext";
import inventoryService from "@/services/inventoryService";
import orderService from "@/services/orderService";
import { getSelectedTenant } from "@/services/TenantService";
import { MaterialIcons } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useNavigation } from "@react-navigation/native";
import { useLocalSearchParams } from "expo-router";
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Keyboard,
  KeyboardAvoidingView,
  LayoutAnimation,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  UIManager,
  View
} from "react-native";

const { height: SCREEN_HEIGHT } = Dimensions.get('window');


/** ================== Types OrderStatus ================== */
type OrderStatus =
  | "Draft"
  | "Quotation"
  | "Customer Confirmed"
  | "Confirmed"
  | "Confirm & Dispatch";

/** ================== Types ACTIONS ================== */
const ACTIONS: { label: string; value: OrderStatus }[] = [
  { label: "Save as Draft", value: "Draft" },
  { label: "Create Quotation", value: "Quotation" },
  { label: "Customer Confirmed", value: "Customer Confirmed" },
  { label: "Order Confirmed", value: "Confirmed" },
  { label: "Confirm & Dispatch", value: "Confirm & Dispatch" },
];

/** ================== Constraints  Unit ================== */
type Unit = { unitID: number; unitName: string };
/** ================== Constraints  APICustomer  ================== */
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
/** ================== Constraints   APIProduct  ================== */
type APIProduct = {
  Product_Id: number;
  Product_Name: string;
  Product_Price?: number | null;
  Product_Description?: string | null;
  Product_IsActive?: boolean | null;
  HSNCode?: string | null;
  UnitID?: string | null;
  UnitName?: string | null;
  Inventory_Quantity?: number | null;
  ImagePath?: string | null;
  Category_Name?: string | null;
  CategoryId?: string | null;
  ProductPricingID?: number | null;
  ProductPricingId?: number | null;
  InventoryId?: number | null;
  Inventory_Id?: number | null;
};
/** =========Constraints type ================== */
type PagedResponse<T> = {
  results: T[];
  currentPage: number;
  pageCount: number;
  pageSize: number;
  rowCount: number;
};
/** =========Constraints OrderDetailAPIItem  ================== */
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
/** =========Constraints APIOrder  ================== */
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
/** =========Constraints Product  ================== */
type Product = {
  productId: number;
  name: string;
  price?: number;
  productPricingID?: number;
  inventoryId?: number;
  [k: string]: any;
};
/** =========Constraints OrderRow  ================== */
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
  /** New: for UI */
  categoryId?: number;
  categoryName?: string;
};


// put this near the top, after the OrderStatus type
const mapApiStatusToUi = (s?: string): OrderStatus => {
  const v = (s || '').toLowerCase();
  if (v === 'quotation') return 'Quotation';
  if (v === 'customer confirmed') return 'Customer Confirmed';
  if (v === 'confirmed') return 'Confirmed';
  if (v === 'dispatched' || v === 'dispatch' || v === 'confirm & dispatch' || v === 'confirm and dispatch') {
    return 'Confirm & Dispatch';
  }
  return 'Draft';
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
  const unitPrice = toNumber(pick(it, ["unitPrice", "UnitPrice", "Price", "unit_price", "totalPrice", "TotalPrice", "Amount"], 0));
  const productId = toNumber(pick(it, ["productId", "ProductId", "product_id"]), 0);
  const name = pick<string>(it, ["product.name", "Productname", "ProductName", "name"], "") ||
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
  const { push, update, forceRefresh, updateOrderInContext } = useOrders();
  const { profile } = useProfile();

  const navigation = useNavigation();
  const [categoriesList, setCategoriesList] = useState<{ categoryId: number; name: string }[]>([]);

  const [addCustomerVisible, setAddCustomerVisible] = useState(false);
  const [addProductVisible, setAddProductVisible] = useState(false);
  const [savingInline, setSavingInline] = useState(false);

  const [customerQuery, setCustomerQuery] = useState("");
  const [productQuery, setProductQuery] = useState("");

  const [newCust, setNewCust] = useState({ Name: "", Phone: "" });
  const [newProd, setNewProd] = useState({ Name: "", Price: "", CategoryId: "", Description: "", ReorderLevel: "0", IsActive: "true", MainUnit: "" });

  const refreshCustomers = async () => {
    const tenant = await getSelectedTenant();
    const filter = { columns: "*", pageNumber: 1, pageSize: 50, sortData: "", additionalWhere: "(IsDeleted LIKE '0')", searchParams: "[]", tableName: "", sortBy: "DESC", qID: 0 };
    const fresh = await inventoryService.getCustomers(filter, tenant?.TenantID);
    const data: PagedResponse<APICustomer> = fresh?.data ?? { results: [], currentPage: 1, pageCount: 1, pageSize: 50, rowCount: 0 };
    setCustomers(data.results ?? []);
    return data.results ?? [];
  };

  const refreshProducts = async () => {
    const tenant = await getSelectedTenant();
    const ss = {
      "columns": "*",
      "pageNumber": 1,
      "pageSize": 50,
      "sortData": "CreatedDate desc",
      "additionalWhere": "(Isdeleted LIKE '0')",
      "searchParams": "[]",
      "tableName": "",
      "sortBy": "DESC",
      "qID": 0
    }

    const fresh = await inventoryService.getProducts(ss, tenant?.TenantID);
    const prodData: PagedResponse<APIProduct> = fresh?.data ?? { results: [], currentPage: 1, pageCount: 1, pageSize: 50, rowCount: 0 };
    setProducts(prodData.results ?? []);
    return prodData.results ?? [];
  };

  const createInlineCustomer = async () => {
    if (!newCust.Name) return Alert.alert("Validation", "Please enter customer name");

    if (!newCust.Phone) return Alert.alert("Validation", "Please enter customer phone number");
    try {
      setSavingInline(true);
      const tenant = await getSelectedTenant();
      const fd = new FormData();
      fd.append("Name", newCust.Name);
      fd.append("Phone", newCust.Phone);
      const fdPreview: Record<string, any> = {};
      // @ts-ignore
      for (const [k, v] of fd.entries()) fdPreview[k] = v;
      console.log('📝 Creating customer with:', fdPreview);
      const response = await inventoryService.createCustomer(fd, tenant?.TenantID);
      console.log('✅ Customer create response:', response?.data);
      const fresh = await refreshCustomers();
      // Auto-select the freshly added customer by name (case-insensitive)
      const just = fresh.find(
        (c) => (c.CustomerName || "").trim().toLowerCase() === newCust.Name.trim().toLowerCase()
      );
      if (just) {
        setCustomer(just.CustomerId);
        setCustomerQuery(just.CustomerName ?? "");
      }

      setAddCustomerVisible(false);
      setNewCust({ Name: "", Phone: "" });
    } catch (e: any) {
      console.log("❌ createInlineCustomer error:", e?.response?.data || e?.message || e);
      Alert.alert("Error", e?.response?.data?.message || "Failed to add customer");
    } finally {
      setSavingInline(false);
    }
  };

  const createInlineProduct = async () => {
    if (!newProd.Name) return Alert.alert("Validation", "Please enter product name");
    if (!newProd.Price) return Alert.alert("Validation", "Please enter price");
    if (!newProd.CategoryId) return Alert.alert("Validation", "Please select category");
    if (!newProd.MainUnit || !unitsList[0].unitID) return Alert.alert("Validation", "Please select unit");

    try {
      setSavingInline(true);
      const tenant = await getSelectedTenant();
      // fallback to first unit if user didn't pick one
      const finalUnitId =
        (newProd.MainUnit && String(newProd.MainUnit)) ||
        (unitsList[0] ? String(unitsList[0].unitID) : "0");

      // fallback for category if not chosen
      const finalCategoryId = newProd.CategoryId || "0";
      // Build FormData with IDs
      const fd = new FormData();
      fd.append("Name", (newProd.Name || "").trim());
      fd.append("Price", String(parseFloat(newProd.Price) || 0));
      fd.append("CategoryId", finalCategoryId);
      fd.append("Description", newProd.Description || "");
      fd.append("Quantity", "1");
      fd.append("ReorderLevel", newProd.ReorderLevel || "0");
      fd.append("MainUnit", finalUnitId);
      fd.append("isActive", newProd.IsActive || "true");

      console.log("🧾 New Product payload (about to POST):", {
        Name: newProd.Name,
        Price: newProd.Price,
        CategoryId: finalCategoryId,
        MainUnit: finalUnitId,
        Quantity: "1",
        isActive: newProd.IsActive,
      });

      const ss = await inventoryService.createProduct(tenant?.TenantID, fd);
      console.log(ss);
      // refresh + auto add to order list
      const fresh = await refreshProducts();
      const just = fresh.find(
        p => (p.Product_Name || "").toLowerCase() === (newProd.Name || "").toLowerCase()
      );
      if (just) {
        addProductToOrder({
          productId: just.Product_Id,
          name: just.Product_Name,
          price: just.Product_Price ?? undefined,
          categoryId: just.CategoryId ?? undefined,
          categoryName: just.Category_Name ?? undefined,
          productPricingID: toNumber(pick(just, ["ProductPricingID", "ProductPricingId", "productPricingID", "productPricingId"]), 0),
          inventoryId: toNumber(pick(just, ["InventoryId", "Inventory_Id", "InventoryID", "inventoryId", "inventory_id"]), 0),
        });
        setProductQuery("");
      }

      setAddProductVisible(false);
      setNewProd({
        Name: "",
        Price: "",
        CategoryId: "",
        Description: "",
        ReorderLevel: "0",
        IsActive: "true",
        MainUnit: "",
      });
    } catch (e: any) {
      console.log("⛔ add product error:", e?.response?.status, e?.response?.data || e?.message);
      Alert.alert("Error", e?.response?.data?.message || "Failed to add product");
    } finally {
      setSavingInline(false);
    }
  };

  const params = useLocalSearchParams<{ mode?: string; orderId?: string }>();
  const isEdit = params?.mode === "edit";
  const editOrderId = params?.orderId ? Number(params.orderId) : undefined;


  const [status, setStatus] = useState<OrderStatus>("Draft");
  // inside component state
  const [unitsList, setUnitsList] = useState<Unit[]>([]);

  // Base lists
  const [customers, setCustomers] = useState<APICustomer[]>([]);
  const [products, setProducts] = useState<APIProduct[]>([]);
  // Form state
  const [orderProducts, setOrderProducts] = useState<OrderRow[]>([]);
  const [customer, setCustomer] = useState<number | null>(null);
  const [orderDate, setOrderDate] = useState(new Date());
  const [remark, setRemark] = useState("");
  const [terms, setTerms] = useState("");
  const [shippingAddress, setShippingAddress] = useState("");
  const [billingAddress, setBillingAddress] = useState("");
  const [topLevelDescription, setTopLevelDescription] = useState("");

  const [taxAmount, setTaxAmount] = useState(0);
  const [freightCharges, setFreightCharges] = useState(0);
  const [paidAmount, setPaidAmount] = useState(0);
  const [isAmountPaid, setIsAmountPaid] = useState(false);
  const [advancePaidAmount, setAdvancePaidAmount] = useState(0);
  const [paymentStatus, setPaymentStatus] = useState<string>("Pending");

  const [serviceCharge, setServiceCharge] = useState(0);
  const [sgst, setSgst] = useState(0);
  const [taxNameManual, setTaxNameManual] = useState("");
  const [taxPercentageManual, setTaxPercentageManual] = useState(0);
  const [sgstPercent, setSgstPercent] = useState(0);

  const [customLabels, setCustomLabels] = useState<any[]>([]);
  const [showDatePicker, setShowDatePicker] = useState(false);

  const [saving, setSaving] = useState(false);
  const [initializing, setInitializing] = useState(true);
  const [selectedProductForAdding, setSelectedProductForAdding] = useState<APIProduct | null>(null);


  /** ---------- Custom label helpers ---------- */
  const updateCustomLabelField = (id: number, field: string, text: string) => {
    setCustomLabels((prev) => prev.map((item) => (item.id === id ? { ...item, [field]: text } : item)));
  };
  const removeCustomLabel = (id: number) => setCustomLabels((prev) => prev.filter((item) => item.id !== id));
  const addCustomLabel = () => {
    const newId = customLabels.length ? Math.max(...customLabels.map((i) => i.id)) + 1 : 1;
    setCustomLabels((prev) => [...prev, { id: newId, label: "", value: "", amount: 0 }]);
  };

  // enable on Android
  if (Platform.OS === "android" && UIManager.setLayoutAnimationEnabledExperimental) {
    UIManager.setLayoutAnimationEnabledExperimental(true);
  }

  const [summaryOpen, setSummaryOpen] = useState<boolean>(false);

  const toggleSummary = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setSummaryOpen((s) => !s);
  };
  /** ---------- Fetch base data ---------- */
  useEffect(() => {
    (async () => {
      try {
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
        const custRes = await inventoryService.getCustomers(filterCustomerData, tenantId);
        const custData: PagedResponse<APICustomer> =
          custRes?.data ?? { results: [], currentPage: 1, pageCount: 1, pageSize: 50, rowCount: 0 };
        setCustomers(custData.results ?? []);

        const filterProductData = {
          "columns": "*",
          "pageNumber": 1,
          "pageSize": 50,
          "sortData": "CreatedDate desc",
          "additionalWhere": "(Isdeleted LIKE '0')",
          "searchParams": "[]",
          "tableName": "",
          "sortBy": "DESC",
          "qID": 0
        }
        const prodRes = await inventoryService.getProducts(filterProductData, tenantId);
        const prodData: PagedResponse<APIProduct> =
          prodRes?.data ?? { results: [], currentPage: 1, pageCount: 1, pageSize: 50, rowCount: 0 };
        console.log(prodData.results);
        setProducts(prodData.results ?? []);
        const [u, c] = await Promise.all([
          inventoryService.getAllUnits(tenantId),
          inventoryService.getParentCategories(tenantId),
        ]);
        setUnitsList(u?.data ?? []);
        setCategoriesList(c?.data ?? []);
        console.log(c?.data);
      } catch (e) {
        console.error("Error loading base lists", e);
        Alert.alert("Error", "Failed to load customers/products.");
      } finally {
        setInitializing(false);
      }
    })();
  }, []);
  const getUnitName = (id?: number) => {
    if (!id) return "";
    return unitsList.find(u => u.unitID === id)?.unitName ?? "";
  };

  /** ---------- Prefill in edit (robust to API variations) ---------- */
  useEffect(() => {
    if (!isEdit || !editOrderId) return;

    (async () => {
      try {
        setInitializing(true);
        const tenant = await getSelectedTenant();
        const tenantId = tenant?.TenantID;

        const res = await orderService.getOrderDetails(tenantId, editOrderId);
        const data: any = res?.data ?? {};

        // Status
        const apiStatus = data.status ?? data.Status ?? 'Draft';
        setStatus(mapApiStatusToUi(apiStatus));

        // Customer (ID + visible name in input)
        const cid = data.customerId ?? data.CustomerId ?? null;
        setCustomer(cid);
        setCustomerQuery(data.customerName ?? data.CustomerName ?? '');

        // Dates
        const odt = data.orderDate ?? data.OrderDate;
        setOrderDate(odt ? new Date(odt) : new Date());

        // Notes
        setRemark(data.remarks ?? data.Remarks ?? '');
        setTerms(data.termsAndCondition ?? data.TermsAndCondition ?? '');
        setTopLevelDescription(data.description ?? data.Description ?? '');

        // Addresses (only set if supplied)
        if ('billingAddress' in data || 'BillingAddress' in data) {
          setBillingAddress(data.billingAddress ?? data.BillingAddress ?? '');
        }
        if ('shippingAddress' in data || 'ShippingAddress' in data) {
          setShippingAddress(data.shippingAddress ?? data.ShippingAddress ?? '');
        }

        // Tax & Freight
        const taxVal = toNumber(pick(data, ["totalTax", "TotalTax", "manualTax", "ManualTax"], 0));
        const freightVal = toNumber(pick(data, ["frightCharges", "FrightCharges", "frightChargeswithtax"], 0));
        setTaxAmount(taxVal);
        setFreightCharges(freightVal);

        // Payment status & amounts
        const paidVal = toNumber(pick(data, ["paidAmount", "PaidAmount"], 0));
        const isPaidVal = pick(data, ["isAmountpaid", "IsAmountpaid", "isAmountPaid"], false);
        const advVal = toNumber(pick(data, ["advancePaidAmount", "AdvancePaidAmount"], 0));
        const payStatus = pick<string>(data, ["paymentStatus", "PaymentStatus"], "Pending");

        setPaidAmount(paidVal);
        setIsAmountPaid(!!isPaidVal);
        setAdvancePaidAmount(advVal);
        setPaymentStatus(payStatus);

        setServiceCharge(toNumber(pick(data, ["serviceCharge", "ServiceCharge"], 0)));
        setSgst(toNumber(pick(data, ["sgst", "SGST"], 0)));
        setTaxNameManual(pick<string>(data, ["taxNameManual", "TaxNameManual"], ""));
        setTaxPercentageManual(toNumber(pick(data, ["taxPercentageManual", "TaxPercentageManual"], 0)));

        // Custom labels (array or stringified)
        const rawLabels =
          Array.isArray(data.customfields) ? data.customfields :
            Array.isArray(data.Customfields) ? data.Customfields :
              typeof data.customfields === 'string' ? (() => { try { return JSON.parse(data.customfields); } catch { return []; } })() :
                typeof data.Customfields === 'string' ? (() => { try { return JSON.parse(data.Customfields); } catch { return []; } })() :
                  [];

        const withIds = (rawLabels || []).map((x: any, i: number) => ({
          id: i + 1,
          label: x?.label ?? x?.fieldName ?? '',
          value: x?.value ?? '',
          amount: 0,
        }));
        setCustomLabels(withIds);

        // Order lines
        const details: any[] =
          (Array.isArray(data.orderDetails) && data.orderDetails) ||
          (typeof data.OrderDetails === 'string'
            ? (() => { try { return JSON.parse(data.OrderDetails); } catch { return []; } })()
            : Array.isArray(data.OrderDetails) ? data.OrderDetails : []);

        // Normalize each row (prefer product.name when present)
        const rows: OrderRow[] = (details || []).map((d) =>
          normalizeOrderRow({
            ...d,
            // help name resolution for normalizeOrderRow
            name: d?.product?.name ?? d?.Productname ?? d?.name,
          })
        );
        setOrderProducts(rows);
      } catch (e) {
        console.error('getOrderDetails error', e);
        Alert.alert('Error', 'Failed to load order details.');
      } finally {
        setInitializing(false);
      }
    })();
  }, [isEdit, editOrderId]);


  /** ---------- Product add / update / remove ---------- */
  const addProductToOrder = (selected: Product, initial?: Partial<OrderRow>) => {
    if (orderProducts.some((p) => p.productId === selected.productId)) {
      Alert.alert("Already Added", "This product is already in the order.");
      return;
    }
    // try to infer unit
    let inferredUnitId: number | undefined;
    const unitNameFromProduct = (products.find(p => p.Product_Id === selected.productId)?.UnitName ?? "").trim();
    if (unitNameFromProduct) {
      const match = unitsList.find(u => u.unitName?.toLowerCase() === unitNameFromProduct.toLowerCase());
      if (match) inferredUnitId = match.unitID;
    }
    if (!inferredUnitId) inferredUnitId = unitsList?.[0]?.unitID ?? 4;

    const basePrice = Number(initial?.price ?? selected.price ?? 0);
    const newItem: OrderRow = {
      id: Date.now().toString(),
      name: selected.name,
      productId: selected.productId,
      quantity: initial?.quantity ?? 1,
      price: basePrice,
      description: initial?.description ?? "",
      amount: +((initial?.quantity ?? 1) * basePrice).toFixed(2),
      productPricingID: selected.productPricingID ?? 0,
      inventoryId: selected.inventoryId ?? 0,
      unitID: initial?.unitID ?? inferredUnitId,
      offerQty: null,
      offerUnit: null,
      batchNo: "",
      orderDetailId: undefined,
      categoryId: selected.categoryId ?? (selected as any).Category_Id ?? undefined,
      categoryName: selected.categoryName ?? (selected as any).Category_Name ?? undefined,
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
  // Ensure Grand Total is correctly derived from totalAmount plus tax and freight
  const grandTotal = useMemo(() => {
    return +(totalAmount + taxAmount + freightCharges + serviceCharge + sgst).toFixed(2);
  }, [totalAmount, taxAmount, freightCharges, serviceCharge, sgst]);
  const remainingAmount = useMemo(() => {
    return +(grandTotal - paidAmount - advancePaidAmount).toFixed(2);
  }, [grandTotal, paidAmount, advancePaidAmount]);

  const roundOffStr = useMemo(() => {
    const diff = +(Math.round(grandTotal) - grandTotal).toFixed(2);
    const sign = diff >= 0 ? "+" : "";
    const abs = diff.toFixed(2);
    return `${sign}${abs}`;
  }, [grandTotal]);

  // Keep tax amount in sync with subtotal if a percentage is set
  useEffect(() => {
    if (taxPercentageManual >= 0) {
      const calcTax = +(totalAmount * (taxPercentageManual / 100)).toFixed(2);
      if (calcTax !== taxAmount) {
        setTaxAmount(calcTax);
      }
    }
  }, [totalAmount, taxPercentageManual]);

  // Handle SGST Percentage
  useEffect(() => {
    if (sgstPercent >= 0) {
      const calc = +(totalAmount * (sgstPercent / 100)).toFixed(2);
      if (calc !== sgst) {
        setSgst(calc);
      }
    }
  }, [totalAmount, sgstPercent]);

  /** ---------- Build payloads ---------- */
  const buildCreatePayload = useCallback(() => {
    return {
      customerId: customer || 0,
      customerType: null,
      orderDate: orderDate.toISOString(),
      totalAmount: totalAmount,
      grandTotal: grandTotal,
      roundOff: roundOffStr,
      status: status || "Draft",
      preparedby: profile?.businessName || "User",
      shippingAddress: shippingAddress || "",
      billingAddress: billingAddress || "",
      paymentMode: "Online",
      paymentStatus: isAmountPaid ? "Paid" : paymentStatus,
      paidAmount: paidAmount,
      remainingAmount: remainingAmount,
      isAmountpaid: isAmountPaid,
      advancePaidAmount: advancePaidAmount,
      billDiscount: 0,
      totalTax: taxAmount,
      manualTax: taxAmount,
      transportMode: "",
      frightCharges: freightCharges,
      referredBy: "",
      frightChargeswithtax: freightCharges,
      serviceCharge: serviceCharge,
      sgst: sgst,
      taxNameManual: taxNameManual || "",
      taxPercentageManual: taxPercentageManual,
      taxType: "",
      orderType: "Inventory",
      remarks: remark || "",
      termsAndCondition: terms || "",
      dynamicLevel: "",
      taxbreakdown: "{}",
      description: topLevelDescription || "",
      templateCode: null,
      balanceDueDate: orderDate.toISOString(),
      currency: null,
      currencyRate: null,
      globalOpdNo: null,
      doctorTokenNo: null,
      doctorId: null,
      proformaOrderId: null,
      comment: null,
      proformaStatus: null,
      proformaAction: null,
      delivery_type: "manually",
      orderNumber: "",
      istaxincluded: false,
      customfields: customLabels.length > 0 ? JSON.stringify(customLabels.map(cl => ({
        id: cl.id,
        label: cl.label,
        value: cl.value,
        isPercentage: false
      }))) : "[]",
      orderDetails: orderProducts.map((p) => ({
        orderId: 0,
        productId: p.productId,
        quantity: Number(p.quantity) || 0,
        dynamicQuantity: Number(p.quantity) || 0,
        offerDynamicQuantity: null,
        unitPrice: Number(p.price) || 0,
        unitID: Number(p.unitID ?? 0),
        totalPrice: +(Number(p.quantity) * Number(p.price)).toFixed(2),
        discountPercentage: 0,
        discountedPrice: Number(p.price) || 0,
        description: p.description || "",
        offerQty: p.offerQty ?? null,
        offerUnit: p.offerUnit ?? null,
        productPricingID: Number(p.productPricingID ?? 0),
        offerProductPricingID: Number(p.productPricingID ?? 0),
        remainingQuantity: null,
        batchNo: p.batchNo || "",
        inventoryId: Number(p.inventoryId ?? 0),
        taxesbreakdown: "[]",
      })),
    };
  }, [customer, orderDate, totalAmount, grandTotal, status, orderProducts, shippingAddress, billingAddress, terms, remark, customLabels, taxAmount, freightCharges, serviceCharge, sgst, taxNameManual, taxPercentageManual, isAmountPaid, paymentStatus, paidAmount, advancePaidAmount, remainingAmount, profile, topLevelDescription, roundOffStr]);

  const buildUpdatePayload = useCallback(
    (orderId: number) => {
      return {
        customerId: customer || 0,
        customerType: "",
        orderDate: orderDate.toISOString(),
        totalAmount: totalAmount,
        grandTotal: grandTotal,
        roundOff: roundOffStr,
        status: status || "Draft",
        preparedby: profile?.businessName || "User",
        shippingAddress: shippingAddress || "",
        billingAddress: billingAddress || "",
        paymentMode: "Online",
        paymentStatus: isAmountPaid ? "Paid" : paymentStatus,
        paidAmount: paidAmount,
        remainingAmount: remainingAmount,
        isAmountpaid: isAmountPaid,
        advancePaidAmount: advancePaidAmount,
        billDiscount: 0,
        totalTax: taxAmount,
        manualTax: taxAmount,
        transportMode: "",
        frightCharges: freightCharges,
        referredBy: "",
        frightChargeswithtax: freightCharges,
        serviceCharge: serviceCharge,
        sgst: sgst,
        taxNameManual: taxNameManual || "",
        taxPercentageManual: taxPercentageManual,
        taxType: "",
        orderType: "Inventory",
        remarks: remark ?? "",
        termsAndCondition: terms || "",
        dynamicLevel: "",
        taxbreakdown: "{}",
        description: topLevelDescription || "",
        templateCode: "",
        balanceDueDate: orderDate.toISOString(),
        currency: "INR",
        currencyRate: 1,
        globalOpdNo: "",
        doctorTokenNo: "",
        doctorId: "",
        proformaOrderId: 0,
        comment: "",
        proformaStatus: "",
        proformaAction: "",
        delivery_type: "",
        orderNumber: "",
        istaxincluded: false,
        customfields: customLabels.length > 0 ? JSON.stringify(customLabels.map(cl => ({
          id: cl.id,
          label: cl.label,
          value: cl.value,
          isPercentage: false
        }))) : "[]",
        orderId,
        orderDetails: orderProducts.map((p) => {
          const base: any = {
            orderId,
            productId: p.productId,
            quantity: Number(p.quantity) || 0,
            dynamicQuantity: Number(p.quantity) || 0,
            offerDynamicQuantity: null,
            unitPrice: Number(p.price) || 0,
            unitID: Number(p.unitID ?? 0),
            totalPrice: +(Number(p.quantity) * Number(p.price)).toFixed(2),
            discountPercentage: 0,
            discountedPrice: Number(p.price) || 0,
            description: p.description || "",
            offerQty: p.offerQty ?? null,
            offerUnit: p.offerUnit ?? null,
            batchNo: p.batchNo || "",
            productPricingID: Number(p.productPricingID ?? 0),
            offerProductPricingID: Number(p.productPricingID ?? 0),
            remainingQuantity: null,
            inventoryId: Number(p.inventoryId ?? 0),
            taxesbreakdown: "[]",
          };
          if (p.orderDetailId) base.orderDetailId = p.orderDetailId;
          return base;
        }),
      };
    },
    [customer, orderDate, totalAmount, grandTotal, status, orderProducts, remark, shippingAddress, billingAddress, terms, paidAmount, isAmountPaid, advancePaidAmount, paymentStatus, remainingAmount, serviceCharge, sgst, taxNameManual, taxPercentageManual, profile, topLevelDescription, customLabels, taxAmount, freightCharges, roundOffStr]
  );
  const handleSave = async () => {
    console.log("Saving order...", { customer, orderProducts });
    if (!customer) return Alert.alert("Validation", "Please select a customer");
    if (!orderProducts.length) return Alert.alert("Validation", "Please add at least one product");

    try {
      setSaving(true);
      const tenant = await getSelectedTenant();
      const tenantId = tenant?.TenantID;
      console.log("TenentId", tenantId);


      const extractOrderObject = (res: any) => {
        if (!res) return null;


        const data = res?.data ?? res;

        if (data?.orderId || data?.OrderId) return data;

        const cand =
          data?.result ??
          data?.data ??
          data?.created ??
          data?.updated ??
          null;

        if (Array.isArray(cand)) return cand[0] ?? null;
        if (cand && (cand.orderId || cand.OrderId)) return cand;

        return null;
      };

      const getOrderIdFromObj = (obj: any) => {
        if (!obj) return 0;
        // Normalize order id from multiple possible keys
        return Number(obj.OrderId ?? obj.orderId ?? obj.ID ?? obj.id ?? 0);
      };


      if (isEdit && editOrderId) {
        const payload = buildUpdatePayload(editOrderId);
        console.log("📦 Order payload sending...", payload);

        const res = await orderService.updateOrder(tenantId, String(editOrderId), payload);
        console.log("✅ Order updated response:", res.data);

        const updatedObj = extractOrderObject(res);
        const updatedId = getOrderIdFromObj(updatedObj) || editOrderId;

        if (updatedObj && updatedId) {
          const normalized = { ...(updatedObj as any), OrderId: Number(updatedId) };
          console.log("🔄 Updating order in context:", normalized);
          updateOrderInContext(normalized);
        } else {
          console.warn("⚠️ Could not extract updated order. Falling back to refresh.");
          await forceRefresh();
        }

        Alert.alert("Success", "Order updated successfully.");
      }
      else {
        const payload = buildCreatePayload();
        console.log("Order payload data logging...", payload);
        const res = await orderService.requestOrder(tenantId, payload);
        console.log("Order Created...", res);

        // Try to extract created order object
        const createdObj = extractOrderObject(res);
        const createdId = getOrderIdFromObj(createdObj);

        if (createdObj && createdId) {
          const normalized = { ...(createdObj as any), OrderId: createdId };
          // push new order into top of list (optimistic)
          push(normalized);
        } else {
          // If server didn't return the object/ID — refresh list to pick it up
          await forceRefresh();
        }

        Alert.alert("Success", "Order created successfully.");
      }

      // navigate back after success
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

  useLayoutEffect(() => {
    navigation.setOptions({
      title: isEdit ? "Update Order" : "Add New Order",
      headerStyle: { backgroundColor: Colors.dark.primary },
      headerTintColor: Colors.dark.white,
      headerRight: () => (
        <TouchableOpacity
          onPress={handleSave}
          disabled={saving}
          style={{
            marginRight: 10,
            width: 40,
            height: 40,
            backgroundColor: 'rgba(255,255,255,0.15)',
            borderWidth: 1.5,
            borderColor: "#fff",
            borderRadius: 20,
            alignItems: "center",
            justifyContent: "center",
            opacity: saving ? 0.7 : 1,
          }}
          activeOpacity={0.8}
        >
          {saving ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <MaterialIcons name="done" size={24} color="#fff" />
          )}
        </TouchableOpacity>
      ),
    });
  }, [navigation, isEdit, handleSave, saving]);


  const [editVisible, setEditVisible] = useState(false);
  const [editRowId, setEditRowId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<Partial<OrderRow>>({});
  const categoryOptions = useMemo(() => {
    const names = new Set<string>();
    products.forEach(p => { if (p.Category_Name) names.add(p.Category_Name); });
    return Array.from(names);
  }, [products]);

  const openEdit = (row: OrderRow) => {
    setEditRowId(row.id);
    setEditDraft({
      name: row.name,
      quantity: row.quantity,
      price: row.price,
      description: row.description,
      categoryName: row.categoryName,
      unitID: row.unitID,
    });
    setEditVisible(true);
  };


  const applyEdit = () => {
    if (editRowId) {
      setOrderProducts(prev =>
        prev.map(r => {
          if (r.id !== editRowId) return r;
          const quantity = Number(editDraft.quantity ?? r.quantity) || 0;
          const price = Number(editDraft.price ?? r.price) || 0;
          return {
            ...r,
            description: (editDraft.description ?? r.description) as string,
            categoryName: (editDraft.categoryName ?? r.categoryName) as string | undefined,
            quantity,
            unitID: editDraft.unitID,
            price,
            amount: +(quantity * price).toFixed(2),
          };
        })
      );
    } else if (selectedProductForAdding) {
      // Add logic
      const p = selectedProductForAdding;
      addProductToOrder({
        productId: p.Product_Id,
        name: p.Product_Name,
        price: p.Product_Price ?? undefined,
        categoryId: p.CategoryId ? Number(p.CategoryId) : undefined,
        categoryName: p.Category_Name ?? undefined,
        productPricingID: toNumber(pick(p, ["ProductPricingID", "ProductPricingId"]), 0),
        inventoryId: toNumber(pick(p, ["InventoryId", "InventoryID"]), 0),
      }, {
        quantity: Number(editDraft.quantity ?? 1),
        price: Number(editDraft.price ?? p.Product_Price ?? 0),
        unitID: editDraft.unitID,
      });
      setSelectedProductForAdding(null);
    }

    setEditVisible(false);
    setEditRowId(null);
    setEditDraft({});
  };

  if (initializing) {
    return (
      <OrderForSkeletonList />
    );
  }

  const STATUS_UI: Record<
    OrderStatus,
    { bg: string; color: string }
  > = {
    Draft: { bg: "#F3F4F6", color: "#111827" },
    Quotation: { bg: "#FFF7ED", color: "#C2410C" },
    "Customer Confirmed": { bg: "#ECFDF5", color: "#065F46" },
    Confirmed: { bg: "#DBEAFE", color: "#1D4ED8" },
    "Confirm & Dispatch": { bg: "#EDE9FE", color: "#6D28D9" },
  };


  const pill = STATUS_UI[status] ?? { bg: "#e8f5e9", color: "#2e7d32" };






  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollContainer>
        <Pressable accessible={false} onPress={Keyboard.dismiss}>
          <View style={styles.container}>

            {/* CUSTOMER */}
            <AutocompleteInput
              label="Customer"
              value={customerQuery}
              onChangeText={setCustomerQuery}
              data={customers.map(c => c.CustomerName ?? "")}
              onSelect={(name) => {
                const sel = customers.find(c => (c.CustomerName ?? "") === name);
                if (sel) {
                  console.log("Selected customer:", sel);
                  setCustomer(sel.CustomerId);
                  setCustomerQuery(name);
                  setBillingAddress(sel.BillingAddress ?? billingAddress);
                  setShippingAddress(sel.ShippingAddress ?? shippingAddress);
                }
              }}
              rightIconName="person-add"
              onRightIconPress={() => setAddCustomerVisible(true)}
            />

            <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start', marginBottom: 10 }}>
              <View style={{ flex: 1.2 }}>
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
              <View style={{ flex: 1 }}>
                <Text style={styles.fieldLabel}>Order Date</Text>
                <TouchableOpacity
                  onPress={() => setShowDatePicker(true)}
                  style={[styles.input, { height: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }]}
                  activeOpacity={0.8}
                >
                  <Text style={{ fontSize: 13 }}>{orderDate.toLocaleDateString()}</Text>
                  <MaterialIcons name="calendar-month" size={24} color="#9CA3AF" />
                </TouchableOpacity>
              </View>
            </View>


            {/* PRODUCT */}
            <AutocompleteInput
              label="Product"
              value={productQuery}
              onChangeText={setProductQuery}
              data={products.map(p => p.Product_Name)}
              onSelect={(selectedName) => {
                const selectedProduct = products.find((p) => p.Product_Name === selectedName);
                if (selectedProduct) {
                  // Infer unit
                  let inferredUnitId: number | undefined;
                  const unitNameFromProduct = (selectedProduct.UnitName ?? "").trim();
                  if (unitNameFromProduct) {
                    const match = unitsList.find(u => u.unitName?.toLowerCase() === unitNameFromProduct.toLowerCase());
                    if (match) inferredUnitId = match.unitID;
                  }
                  if (!inferredUnitId) inferredUnitId = unitsList?.[0]?.unitID ?? 4;

                  setProductQuery("");
                  setEditRowId(null); // Adding mode
                  setSelectedProductForAdding(selectedProduct);
                  setEditDraft({
                    name: selectedProduct.Product_Name,
                    price: selectedProduct.Product_Price ?? 0,
                    quantity: 1,
                    unitID: inferredUnitId,
                  });
                  setEditVisible(true);
                }
              }}
              rightIconName="add-box"
              onRightIconPress={() => setAddProductVisible(true)}
            />
            {/* Selected Products */}
            <View style={{ marginBottom: 10 }}>
              {orderProducts.length > 0 ? (
                <View style={{ marginBottom: 10 }} >
                  <Text style={styles.sectionTitle}>Selected Products</Text>
                  <ScrollView
                    contentContainerStyle={{ gap: 10 }}
                  >
                    {orderProducts.map((item) => (
                      <TouchableOpacity
                        key={item.id}
                        style={styles.itemCard}
                        activeOpacity={0.9}
                        onPress={() => openEdit(item)}
                      >
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                          <View style={{ flex: 1 }}>
                            <Text numberOfLines={1} style={styles.itemCardTitle}>
                              {item.name}
                            </Text>
                            {item.categoryName ? (
                              <Text style={styles.itemCardSub}>Category: {item.categoryName}</Text>
                            ) : null}
                          </View>
                          <TouchableOpacity
                            onPress={() => removeProduct(item.id)}
                            style={styles.itemRemoveBtn}
                            activeOpacity={0.85}
                          >
                            <MaterialIcons name="close" size={16} color="#fff" />
                          </TouchableOpacity>
                        </View>

                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 12 }}>
                          <View style={{ flex: 1 }}>
                            <View style={styles.itemMetaRow}>
                              <MaterialIcons name="inventory-2" size={14} color="#64748b" style={{ marginRight: 4 }} />
                              <Text style={styles.itemCardLine}>
                                Qty: {item.quantity} {getUnitName(item.unitID)}
                              </Text>
                            </View>
                            <View style={styles.itemMetaRow}>
                              <MaterialIcons name="payments" size={14} color="#64748b" style={{ marginRight: 4 }} />
                              <Text style={styles.itemCardLine}>Unit Rate: ₹{Number(item.price).toFixed(2)}</Text>
                            </View>
                          </View>
                          <View style={{ alignItems: 'flex-end' }}>
                            <Text style={styles.totalBadgeLabel}>Line Total</Text>
                            <Text style={styles.itemCardAmountText}>₹{item.amount.toFixed(2)}</Text>
                          </View>
                        </View>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>
              ) : (
                <View style={styles.emptyCard}>
                  <MaterialIcons name="shopping-cart" size={28} color="#9CA3AF" />
                  <Text style={styles.emptyTitle}>No products yet</Text>
                  <Text style={styles.emptySub}>
                    Choose a product above to add it here.
                  </Text>
                </View>
              )}
            </View>

            {/* Notes */}
            <Text style={styles.sectionTitle}>Order Notes</Text>
            <Text style={styles.fieldLabel}>Description</Text>
            <CustomInput
              placeholder="Top-level order description"
              value={topLevelDescription}
              onChangeText={setTopLevelDescription}
              multiline
              style={styles.input}
            />
            <View style={{ height: 8 }} />
            <Text style={styles.fieldLabel}>Remarks</Text>
            <CustomInput placeholder="Remarks" value={remark} onChangeText={setRemark} multiline style={styles.input} />
            <View style={{ height: 8 }} />
            <Text style={styles.fieldLabel}>Terms & Conditions</Text>
            <CustomInput placeholder="Terms & Conditions" value={terms} onChangeText={setTerms} multiline style={styles.input} />

            {/* Issue 11: Custom Labels */}
            <View style={{ marginTop: 16, paddingBottom: 100 }}>
              {customLabels.length > 0 && (
                <>
                  <Text style={styles.sectionTitle}>Custom Labels</Text>
                  {customLabels.map((item, idx) => (
                    <View key={item.id} style={{ marginBottom: 16, padding: 12, backgroundColor: '#f9fafb', borderRadius: 12, borderWidth: 1, borderColor: '#e5e7eb' }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                        <Text style={[styles.fieldLabel, { marginBottom: 0 }]}>Custom Field {idx + 1}</Text>
                        <TouchableOpacity onPress={() => removeCustomLabel(item.id)}>
                          <MaterialIcons name="delete-outline" size={20} color="#ef4444" />
                        </TouchableOpacity>
                      </View>

                      <Text style={styles.fieldLabel}>Label</Text>
                      <CustomInput
                        placeholder="e.g. Best in rate"
                        value={item.label}
                        onChangeText={(t) => updateCustomLabelField(item.id, "label", t)}
                      />

                      <View style={{ height: 12 }} />

                      <Text style={styles.fieldLabel}>Value</Text>
                      <CustomInput
                        placeholder="e.g. Good for health"
                        value={String(item.value)}
                        onChangeText={(t) => updateCustomLabelField(item.id, "value", t)}
                      />
                    </View>
                  ))}
                </>
              )}
              <TouchableOpacity onPress={addCustomLabel} style={[styles.outlineBtn, { marginTop: 8 }]}>
                <Text style={styles.outlineBtnText}>+ Add Custom Label</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Pressable>
      </ScrollContainer>

      {/* Persistent Bottom Bar (Grand Total) */}
      <View style={styles.fixedBottomBar}>
        <TouchableOpacity
          onPress={toggleSummary}
          activeOpacity={0.8}
          style={styles.headerBar}
        >
          <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center' }}>
            <Text style={styles.headerText}>Grand Total:</Text>
            <Text style={styles.headerTotal}>₹{grandTotal.toFixed(2)}</Text>
          </View>

          <View style={styles.headerActions}>
            <TouchableOpacity
              onPress={handleSave}
              disabled={saving}
              style={[styles.saveBtnLarge, { opacity: saving ? 0.7 : 1, marginRight: 8 }]}
            >
              {saving ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={styles.saveBtnText}>Save</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity style={styles.actionBtn} onPress={toggleSummary}>
              <MaterialIcons name="keyboard-arrow-up" size={30} color="#fff" />
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </View>

      {/* Bottom Sheet Summary (Modal) */}
      <Modal
        visible={summaryOpen}
        animationType="slide"
        transparent={true}
        onRequestClose={toggleSummary}
      >
        <Pressable style={styles.bottomSheetBackdrop} onPress={toggleSummary}>
          <Pressable style={styles.bottomSheetContent} onPress={() => { }}>
            <View style={styles.bottomSheetHeader}>
              <View style={styles.bottomSheetInhibitor} />
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={styles.title}>ORDER SUMMARY</Text>
                <TouchableOpacity onPress={toggleSummary}>
                  <MaterialIcons name="close" size={24} color="#64748b" />
                </TouchableOpacity>
              </View>
            </View>

            <ScrollView bounces={false} style={{ maxHeight: SCREEN_HEIGHT * 0.7 }}>
              <View style={styles.row}>
                <Text style={styles.label2}>Subtotal:</Text>
                <Text style={styles.value}>₹{totalAmount.toFixed(2)}</Text>
              </View>
              <View style={styles.row}>
                <Text style={styles.label2}>Freight Charges:</Text>
                <CustomInput
                  style={[styles.smallInputSummary, { flex: 0, width: 100 }]}
                  keyboardType="numeric"
                  value={String(freightCharges || "")}
                  onChangeText={(t) => setFreightCharges(parseFloat(t) || 0)}
                  placeholder="0"
                />
              </View>

              <View style={styles.row}>
                <Text style={styles.label2}>Taxes Manual:</Text>
                <View style={{ flexDirection: 'row', gap: 4 }}>
                  <CustomInput
                    style={[styles.smallInputSummary, { flex: 0, width: 90 }]}
                    value={taxNameManual}
                    onChangeText={setTaxNameManual}
                    placeholder="Tax Name"
                  />
                  <CustomInput
                    style={[styles.smallInputSummary, { flex: 0, width: 60 }]}
                    keyboardType="numeric"
                    value={String(taxPercentageManual || "")}
                    onChangeText={(t) => {
                      const p = parseFloat(t) || 0;
                      setTaxPercentageManual(p);
                      if (p === 0) setTaxAmount(0);
                    }}
                    placeholder="0%"
                  />
                </View>
              </View>

              <View style={styles.row}>
                <Text style={styles.label2}>Tax Amount:</Text>
                <CustomInput
                  style={[styles.smallInputSummary, { flex: 0, width: 100 }]}
                  keyboardType="numeric"
                  value={String(taxAmount || "")}
                  onChangeText={(t) => {
                    const val = parseFloat(t) || 0;
                    setTaxAmount(val);
                    if (val > 0) setTaxPercentageManual(0);
                  }}
                  placeholder="0"
                />
              </View>

              <View style={styles.row}>
                <Text style={styles.label2}>Service Charge:</Text>
                <CustomInput
                  style={[styles.smallInputSummary, { flex: 0, width: 100 }]}
                  keyboardType="numeric"
                  value={String(serviceCharge || "")}
                  onChangeText={(t) => setServiceCharge(parseFloat(t) || 0)}
                  placeholder="0"
                />
              </View>

              <View style={styles.row}>
                <Text style={styles.label2}>SGST (%):</Text>
                <CustomInput
                  style={[styles.smallInputSummary, { flex: 0, width: 100 }]}
                  keyboardType="numeric"
                  value={String(sgstPercent || "")}
                  onChangeText={(t) => setSgstPercent(parseFloat(t) || 0)}
                  placeholder="0"
                />
              </View>
              <View style={styles.row}>
                <Text style={styles.label2}>SGST Amount:</Text>
                <Text style={styles.value}>₹{sgst.toFixed(2)}</Text>
              </View>

              <View style={styles.divider} />

              <View style={styles.row}>
                <Text style={styles.label2}>Paid Amount:</Text>
                <CustomInput
                  style={[styles.smallInputSummary, { flex: 0, width: 100 }]}
                  keyboardType="numeric"
                  value={String(paidAmount || "")}
                  onChangeText={(t) => setPaidAmount(parseFloat(t) || 0)}
                  placeholder="0"
                />
              </View>

              <View style={styles.row}>
                <Text style={styles.label2}>Mark as PAID:</Text>
                <TouchableOpacity
                  onPress={() => setIsAmountPaid(!isAmountPaid)}
                  activeOpacity={0.8}
                  style={{ marginRight: 8 }}
                >
                  <MaterialIcons
                    name={isAmountPaid ? "check-box" : "check-box-outline-blank"}
                    size={28}
                    color={isAmountPaid ? Colors.light.primary : "#9CA3AF"}
                  />
                </TouchableOpacity>
              </View>

              <View style={styles.row}>
                <Text style={styles.label2}>Remaining Amount:</Text>
                <Text style={[styles.value, { backgroundColor: "#f3f4f6", padding: 8, borderRadius: 8, minWidth: 100, textAlign: 'right' }]}>
                  ₹{remainingAmount}
                </Text>
              </View>

              <View style={styles.row}>
                <Text style={styles.label2}>Advance Paid Amount:</Text>
                <Text style={[styles.value, { backgroundColor: "#f3f4f6", padding: 8, borderRadius: 8, minWidth: 100, textAlign: 'right' }]}>
                  ₹{advancePaidAmount || "0"}
                </Text>
              </View>

              <View style={[styles.row, { marginTop: 8 }]}>
                <View style={{ flex: 1 }}>
                  <CustomDropdown
                    label="Payment Status"
                    value={isAmountPaid ? "Paid" : paymentStatus}
                    options={["Pending", "Partial", "Paid", "Canceled"]}
                    onSelect={(val) => {
                      setPaymentStatus(val);
                      if (val === "Paid") setIsAmountPaid(true);
                      else if (val === "Pending" || val === "Partial") setIsAmountPaid(false);
                    }}
                  />
                </View>
              </View>

              <View style={styles.divider} />

              <View style={[styles.row, { marginTop: 8 }]}>
                <Text style={[styles.label2, styles.bold, { fontSize: 18 }]}>Grand Total:</Text>
                <Text style={[styles.value, styles.bold, { fontSize: 18, color: Colors.light.primary }]}>₹{grandTotal.toFixed(2)}</Text>
              </View>
              <View style={styles.row}>
                <Text style={styles.label2}>Round off By:</Text>
                <Text style={styles.value}>{roundOffStr}</Text>
              </View>

              <View style={{ height: 40 }} />
            </ScrollView>

            <TouchableOpacity
              onPress={handleSave}
              disabled={saving}
              style={[styles.summarySaveBtn, { opacity: saving ? 0.7 : 1 }]}
            >
              <Text style={styles.summarySaveText}>
                {saving ? "Saving..." : isEdit ? "Update Order" : "Confirm & Create Order"}
              </Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>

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
      <AddCustomerModal
        visible={addCustomerVisible}
        saving={savingInline}
        value={newCust}
        onChange={(patch) => setNewCust((s) => ({ ...s, ...patch }))}
        onCancel={() => setAddCustomerVisible(false)}
        onSubmit={createInlineCustomer}
      />

      <AddProductModal
        visible={addProductVisible}
        saving={savingInline}
        value={newProd}
        onChange={(patch) => setNewProd((s) => ({ ...s, ...patch }))}
        onCancel={() => setAddProductVisible(false)}
        onSubmit={createInlineProduct}
        unitsList={unitsList}   // ✅ pass it
        categoriesList={categoriesList}   // ✅ new prop
      />

      {editVisible && (
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>

            <View style={styles.modalRow}>
              {/* Unit Dropdown */}
              <View style={{ flex: 1, marginRight: 6 }}>
                <CustomDropdown
                  label="Unit"
                  value={getUnitName(editDraft.unitID as number) || ""}
                  options={unitsList.map(u => u.unitName)}
                  onSelect={(name) => {
                    const u = unitsList.find(x => x.unitName === name);
                    if (u) setEditDraft(d => ({ ...d, unitID: u.unitID }));
                  }}
                />
              </View>

              {/* Quantity Stepper */}
              <View style={{ flex: 1, marginLeft: 6 }}>
                <Text style={styles.modalLabel}>Quantity</Text>
                <View style={styles.stepperRow}>
                  <TouchableOpacity
                    onPress={() => setEditDraft(d => ({ ...d, quantity: Math.max(0, Number(d.quantity ?? 0) - 1) }))}
                    style={styles.stepBtn}
                  >
                    <Text style={styles.stepText}>–</Text>
                  </TouchableOpacity>

                  <CustomInput
                    keyboardType="numeric"
                    textAlign="center"
                    value={String(editDraft.quantity ?? "")}
                    onChangeText={t => setEditDraft(d => ({ ...d, quantity: parseFloat(t) || 0 }))}
                    style={[styles.input, { flex: 1, marginHorizontal: 6, height: 40, paddingHorizontal: 2, paddingVertical: 0 }]}
                  />

                  <TouchableOpacity
                    onPress={() => setEditDraft(d => ({ ...d, quantity: Number(d.quantity ?? 0) + 1 }))}
                    style={styles.stepBtn}
                  >
                    <Text style={styles.stepText}>+</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>

            {/* Price Input */}
            <Text style={[styles.modalLabel, { marginTop: 16 }]}>Price</Text>
            <CustomInput
              keyboardType="numeric"
              value={String(editDraft.price ?? "")}
              onChangeText={t => setEditDraft(d => ({ ...d, price: parseFloat(t) || 0 }))}
              style={[styles.input, { marginTop: 8 }]}
            />


            {/* Buttons */}
            <View style={styles.modalBtnRow}>
              <TouchableOpacity
                onPress={() => { setEditVisible(false); setEditRowId(null); setEditDraft({}); setSelectedProductForAdding(null); }}
                style={[styles.modalBtn, styles.modalCancel]}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={applyEdit}
                style={[styles.saveBtn, { opacity: saving ? 0.7 : 1 }]}
              >
                <Text style={styles.modalSaveText}>Save</Text>
              </TouchableOpacity>
            </View>

          </View>
        </View>
      )}


    </KeyboardAvoidingView>
  );
}

/** ================== Styles ================== */
const styles = StyleSheet.create({
  container: { padding: 1, paddingTop: 18, paddingBottom: 20 },
  fixedBottomBar: {
    position: 'absolute',
    bottom: Platform.OS === 'ios' ? 34 : 20,
    left: 16,
    right: 16,
    backgroundColor: Colors.dark.primary,
    borderRadius: 24,
    padding: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  bottomSheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  bottomSheetContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingTop: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 20,
  },
  bottomSheetHeader: {
    marginBottom: 20,
  },
  bottomSheetInhibitor: {
    width: 40,
    height: 5,
    backgroundColor: '#e2e8f0',
    borderRadius: 999,
    alignSelf: 'center',
    marginBottom: 10,
  },
  smallInputSummary: {
    height: 38,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#d1d5db",
    paddingHorizontal: 12,
    fontSize: 14,
    backgroundColor: "#fff",
  },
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

  sectionTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#1e293b",
    marginTop: 20,
    marginBottom: 12,
  },

  label: { fontSize: 13, fontWeight: "700", marginVertical: 6, color: "#333" },
  subLabel: { fontSize: 12, color: "#666" },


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
    backgroundColor: Colors.light.primary,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 8,
    alignItems: "center",
    alignSelf: "flex-start",
  },
  addBtnText: { color: "#fff", fontWeight: "800" },

  saveBtn: {
    width: '50%',
    backgroundColor: Colors.light.primary,
    padding: 14,
    borderRadius: 10,
    alignItems: "center",
  },
  saveText: { color: "#fff", fontWeight: "800" },
  itemCard: {
    padding: 12,
    backgroundColor: "#fff",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e5e7eb",
  },

  itemCardTitle: { fontWeight: "800", color: "#111", fontSize: 15 },
  itemCardSub: { fontSize: 12, color: "#6b7280", marginTop: 2 },
  itemCardLine: { fontSize: 13, color: "#374151" },
  itemMetaRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  itemCardAmountText: { fontSize: 16, fontWeight: "900", color: Colors.light.primary },
  totalBadgeLabel: { fontSize: 10, color: '#94a3b8', fontWeight: '700', textTransform: 'uppercase' },
  itemRemoveBtn: {
    backgroundColor: "#ef4444",
    borderRadius: 6,
    padding: 6,
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fieldLabel: { fontSize: 14, fontWeight: "700", marginTop: 12, marginBottom: 4, color: "#374151" },

  /* Modal */
  modalBackdrop: {
    position: "absolute",
    top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: "rgba(0,0,0,0.3)",
    alignItems: "center",
    justifyContent: "center",
  },







  /* Empty state for product list */
  emptyCard: {
    borderWidth: 1,
    borderColor: "#e5e7eb",
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyTitle: { marginTop: 6, fontWeight: "800", color: "#111" },
  emptySub: { marginTop: 2, color: "#6b7280", fontSize: 12, textAlign: "center" },

  /* Order row */
  orderRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 12,
    padding: 12,
  },

  badge: {
    alignSelf: "flex-start",
    backgroundColor: "#F1F5F9",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    marginTop: 4,
  },
  badgeText: { color: "#334155", fontSize: 11, fontWeight: "700" },
  itemDesc: { marginTop: 6, fontSize: 12, color: "#64748b" },

  colRight: { alignItems: "center", justifyContent: "flex-start" },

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

  qtyText: { minWidth: 28, textAlign: "center", fontWeight: "700" },

  editBtn: {
    borderWidth: 1, borderColor: "#BFDBFE",
    backgroundColor: "#EFF6FF",
    borderRadius: 999,
    paddingVertical: 6, paddingHorizontal: 12,
    flexDirection: "row", alignItems: "center", gap: 6,
  },
  editBtnText: { color: "#2563eb", fontWeight: "700", fontSize: 12 },

  removeBtn: {
    backgroundColor: "#ef4444",
    borderRadius: 999,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  removeBtnText: { color: "#fff", fontWeight: "700", fontSize: 12 },

  amountCol: { marginLeft: "auto", alignItems: "flex-end" },
  amount: { fontWeight: "800", fontSize: 14, color: "#111" },
  priceHint: { marginTop: 2, fontSize: 11, color: "#6b7280" },

  modalCard: {
    width: '90%',
    padding: 20,
    backgroundColor: '#fff',
    borderRadius: 8,
  },

  outlineBtn: {
    borderWidth: 1,
    borderColor: Colors.light.primary,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outlineBtnText: {
    color: Colors.light.primary,
    fontWeight: '700',
    fontSize: 14,
  },
  modalLabel: {
    fontSize: 14,
    marginBottom: 8,
    fontWeight: '500',
  },
  modalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    width: '100%',
  },
  stepBtn: {
    width: 38,
    height: 40,
    backgroundColor: '#e5e7eb',
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: {
    fontSize: 18,
    fontWeight: 'bold',
  },

  modalBtnRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 24,
  },
  modalBtn: {
    flex: 1,
    padding: 12,
    borderRadius: 4,
    alignItems: 'center',
  },
  modalCancel: {
    backgroundColor: '#E0E0E0',
    marginRight: 12,
    borderRadius: 8
  },
  modalSave: {
    backgroundColor: '#4CAF50',
  },
  modalCancelText: {
    color: '#333',
    fontWeight: '500',
  },
  modalSaveText: {
    color: '#fff',
    fontWeight: '500',
  },

  input: {
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 8,
    padding: 10,
    minWidth: 60,
    backgroundColor: "#fff",
  },
  summaryHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 2,
  },

  summaryRight: {
    flexDirection: "row",
    alignItems: "center",
  },

  summaryGrandTotal: {
    fontWeight: "900",
    color: "#111827",
    fontSize: 16,
  },

  summarySaveBtn: {
    marginTop: 12,
    backgroundColor: Colors.light.primary,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: "center",
  },

  summarySaveText: {
    color: "#fff",
    fontWeight: "900",
    fontSize: 14,
  },

  container2: {
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: "#fff",
  },
  headerBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 2,
  },
  headerText: {
    color: "#fff",
    fontWeight: "600",
  },
  headerTotal: {
    color: "#fff",
    fontWeight: "700",
    marginLeft: 5,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
  },
  saveBtn2: {
    backgroundColor: "#4CAF50",
    padding: 6,
    borderRadius: 6,
    marginRight: 8,
  },
  actionBtn: {
    // backgroundColor: "#1E90FF",
  },
  card2: {
    backgroundColor: "#fff",
    paddingTop: 14,
    padding: 8,
  },
  title: {
    fontWeight: "700",
    marginBottom: 10,
    color: "#111827",
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  label2: {
    color: "#374151",
  },
  value: {
    color: "#111827",
    fontWeight: "500",
  },
  bold: {
    fontWeight: "700",
  },
  divider: {
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
    marginVertical: 8,
  },
  saveBtnLarge: {
    backgroundColor: Colors.dark.primary,
    paddingVertical: 6,
    paddingHorizontal: 16,
    borderRadius: 16,
    alignItems: "center",
    borderWidth: 1,
    borderColor: Colors.dark.white
  },
  saveBtnText: {
    color: "#fff",
    fontWeight: "600",
  },
});