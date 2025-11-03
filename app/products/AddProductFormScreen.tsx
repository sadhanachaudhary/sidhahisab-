// screens/AddProductFormScreen.tsx
import { OrderForSkeletonList } from "@/components/OrderFormSkelton";
import ScrollContainer from "@/components/RnScrollContainer";
import CustomDropdown from "@/components/ui/CustomDropdown";
import CustomInput from "@/components/ui/CustomInput";
import { Colors } from "@/constants/Colors";
import { useProducts } from "@/context/ProductsContext"; // <-- new
import inventoryService from "@/services/inventoryService";
import { getSelectedTenant } from "@/services/TenantService";
import Checkbox from "expo-checkbox";
import { useLocalSearchParams, useNavigation } from "expo-router";
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

type Unit = { unitID: number; unitName: string };
type Category = { categoryId: number; name: string };
type Errors = Partial<Record<"Name" | "Price" | "CategoryId" | "MainUnit" | "Quantity", string>>;

const safeParse = <T,>(v: any, fallback: T): T => {
  if (v == null) return fallback;
  if (typeof v === "string") {
    try {
      return JSON.parse(v) as T;
    } catch {
      return fallback;
    }
  }
  if (Array.isArray(v) || typeof v === "object") return v as T;
  return fallback;
};

export default function AddProductFormScreen() {
  const navigation = useNavigation();
  const { productId } = useLocalSearchParams();
  const isEdit = !!productId;

  // context
  const { pushProduct, updateProduct, updateProductInContext, forceRefresh } = useProducts();

  const [unitsList, setUnitsList] = useState<Unit[]>([]);
  const [categoriesList, setCategoriesList] = useState<Category[]>([]);
  const [loading, setLoading] = useState(false);
  const [prefilling, setPrefilling] = useState(false);
  const [errors, setErrors] = useState<Errors>({});

  // Match cURL keys
  const [form, setForm] = useState({
    Name: "",
    Price: 0,
    CategoryId: 0,
    Description: "",
    Quantity: 0,
    MainUnit: 0,
    hsnCode: "",
    isActive: false,
    TaxIds: undefined as number | undefined, // optional; only sent if valid
  });

  const handleChange = (key: keyof typeof form, value: any) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  // ------- validation -------
  const validate = (): boolean => {
    const next: Errors = {};
    if (!form.Name.trim()) next.Name = "Product name is required";
    if (!form.Price || Number.isNaN(form.Price) || form.Price < 0) next.Price = "Enter a valid price";
    if (!form.Quantity || Number.isNaN(form.Quantity) || form.Quantity < 0)
      next.Quantity = "Enter a valid quantity";
    if (!form.CategoryId) next.CategoryId = "Choose a category";
    if (!form.MainUnit) next.MainUnit = "Choose a unit";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSave = useCallback(async () => {
    // run validation first
    if (!validate()) return;

    try {
      setLoading(true);
      const tenant = await getSelectedTenant();
      const tenantId = tenant?.TenantID;

      const fd = new FormData();
      fd.append("CategoryId", String(form.CategoryId || 0));
      fd.append("Description", form.Description || "");
      fd.append("MainUnit", String(form.MainUnit || 0));
      fd.append("Name", form.Name.trim());
      fd.append("Price", String(form.Price || 0));
      fd.append("Quantity", String(form.Quantity || 0));
      if (typeof form.TaxIds === "number" && form.TaxIds > 0) {
        fd.append("TaxIds", String(form.TaxIds));
      }
      fd.append("hsnCode", form.hsnCode || "");
      fd.append("isActive", form.isActive ? "true" : "false");

      if (isEdit) {
        const res = await inventoryService.updateProduct(tenantId, String(productId), fd);

        // If API returns the updated product object, patch cache. Otherwise force a refresh.
        const payload = res?.data;
        // try to extract updated item - many APIs return { result: { ... } } or similar
        const updatedItem =
          payload?.result ?? payload?.data ?? payload?.updated ?? payload ?? null;

        if (updatedItem) {
          if (updatedItem) {
            // update locally so product list updates instantly
            updateProductInContext({
              Product_Id: Number(updatedItem.Product_Id || updatedItem.ProductId || productId),
              Product_Name: form.Name,
              Product_Price: form.Price,
              Product_Description: form.Description,
              Inventory_Quantity: form.Quantity,
              Product_IsActive: form.isActive,
              HSNCode: form.hsnCode,
              // CategoryId: form.CategoryId,
              // MainUnit: form.MainUnit,
            });
          } else {
            // fallback if API didn’t return the item
            await forceRefresh();
          }
        } else {
          await forceRefresh(); // fallback if API didn’t return product
        }


        // if (updatedItem && typeof updatedItem === "object" && updatedItem.Product_Id) {
        //   updateProduct(Number(updatedItem.Product_Id), updatedItem);
        // } else if (updatedItem && updatedItem.ProductId) {
        //   // try alternate id key
        //   updateProduct(Number(updatedItem.ProductId), updatedItem);
        // } else {
        //   // fallback: refresh full list
        //   // await forceRefresh();
        // }

        Alert.alert("Success", "Product updated successfully!");
      } else {
        const res = await inventoryService.createProduct(tenantId, fd);

        // Try to obtain created product from response
        const payload = res?.data;
        const created =
          payload?.result ?? payload?.data ?? payload?.created ?? payload ?? null;

        if (created && typeof created === "object") {
          // attempts to detect id fields
          const id = created.Product_Id ?? created.ProductId ?? created.id ?? created.ID;
          if (id) {
            // normalize minimal product shape for immediate UI
            const newProduct = {
              Product_Id: Number(id),
              Product_Name: created.Product_Name ?? created.Name ?? form.Name,
              Product_Price: created.Product_Price ?? created.Price ?? form.Price,
              Product_Description: created.Product_Description ?? created.Description ?? form.Description,
              Product_IsActive: created.Product_IsActive ?? created.isActive ?? form.isActive,
              HSNCode: created.HSNCode ?? created.hsnCode ?? form.hsnCode,
              UnitName: created.UnitName ?? undefined,
              Inventory_Quantity: created.Inventory_Quantity ?? created.Quantity ?? form.Quantity,
              ImagePath: created.ImagePath ?? undefined,
              Category_Name: created.Category_Name ?? undefined,
            } as any;
            pushProduct(newProduct);
          } else {
            // if response doesn't include id, fallback to forcing refresh
            // await forceRefresh();
          }
        } else {
          // fallback: reload list
          // await forceRefresh();
        }

        Alert.alert("Success", "Product created successfully!");
      }

      // go back
      // @ts-ignore
      // router.back();
      navigation.goBack();
    } catch (error: any) {
      console.error("Error saving product:", error?.response?.data || error?.message);
      Alert.alert("Error", error?.response?.data?.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  }, [
    form, // depends on form values used to build FormData
    isEdit,
    navigation,
    productId,
    pushProduct,
    updateProduct,
    forceRefresh,
  ]);

  useLayoutEffect(() => {
    navigation.setOptions({
      title: isEdit ? "Update Product" : "Add New Product",
      headerStyle: { backgroundColor: Colors.dark.primary },
      headerTintColor: Colors.dark.white,
      headerRight: () => (
        <View style={{ backgroundColor: Colors.dark.white, paddingHorizontal: 2, paddingVertical: 2, borderRadius: 18 }}>
          <TouchableOpacity
            onPress={handleSave}
            disabled={loading}
            style={{
              width: '100%',
              marginRight: 12,
              backgroundColor: Colors.light.primary,
              paddingHorizontal: 14,
              paddingVertical: 8,
              borderRadius: 18,
              opacity: loading ? 0.7 : 1,
            }}
            activeOpacity={0.85}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={{ color: "#fff", fontWeight: "800" }}>
                {isEdit ? "Update Product" : "Save Product"}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      ),
    });
  }, [navigation, isEdit, handleSave, loading]);

  // Units & Categories
  useEffect(() => {
    (async () => {
      try {
        const tenantId = await getSelectedTenant();
        setLoading(true);
        const [u, c] = await Promise.all([
          inventoryService.getAllUnits(tenantId.TenantID),
          inventoryService.getParentCategories(tenantId.TenantID),
        ]);
        setUnitsList(u?.data ?? []);
        setCategoriesList(c?.data ?? []);
      } catch (e) {
        console.error("Init lists error", e);
        Alert.alert("Error", "Failed to load units/categories.");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    if (!isEdit || !productId) return;
    (async () => {
      try {
        setPrefilling(true);
        const tenant = await getSelectedTenant();
        if (!tenant?.TenantID) throw new Error("Missing user/tenant");

        const filterData = {
          columns: "*",
          pageNumber: 1,
          pageSize: 1,
          sortData: "",
          additionalWhere: "",
          searchParams: JSON.stringify([
            {
              columnName: "ProductId",
              operator: "=",
              value: String(productId),
              dataType: "INT",
              logicOperator: "AND",
            },
          ]),
          tableName: "GetProductDetails-info",
          sortBy: "DESC",
          qID: 0,
        };

        const res = await inventoryService.getProductById?.(tenant.TenantID, filterData);
        console.log("response123456")
        console.log(res);
        console.log("subahsubah")
        const payload = res?.data;
        const raw = Array.isArray(payload?.results) ? payload.results[0] : payload ?? {};
        console.log("here is here is here si", raw?.quantity)

        // const parsedCategory = safeParse<any[]>(raw?.category, []);
        // Parse StockInfo safely
        const parsedStock = safeParse<any[]>(raw?.StockInfo, []);
        const stockQuantity = parsedStock.length > 0 ? Number(parsedStock[0].quantity) || 0 : 0;

        // Parse category
        const parsedCategory = safeParse<any[]>(raw?.category, []);

        setForm({
          Name: raw?.name ?? raw?.Name ?? raw?.Product_Name ?? "",
          Price: Number(raw?.price ?? raw?.Price ?? raw?.Product_Price ?? 0),
          CategoryId:
            Number(
              raw?.categoryId ??
              raw?.CategoryId ??
              raw?.Category_Id ??
              (parsedCategory?.[0]?.CategoryId ?? 0)
            ) || 0,
          Description: raw?.description ?? raw?.Description ?? raw?.Product_Description ?? "",
          Quantity: stockQuantity, // ← Fixed: Use quantity from StockInfo
          MainUnit: Number(raw?.mainUnit ?? raw?.MainUnit ?? raw?.UnitID ?? raw?.UnitId ?? 0),
          hsnCode: raw?.hsnCode ?? raw?.HSNCode ?? raw?.HSN ?? "",
          isActive: !!(raw?.isActive ?? raw?.IsActive ?? raw?.Product_IsActive ?? false),
          TaxIds: undefined,
        });
      } catch (e) {
        console.warn("Prefill product failed", e);
      } finally {
        setPrefilling(false);
      }
    })();
  }, [isEdit, productId]);

  // Steppers
  const incQty = () => handleChange("Quantity", (Number(form.Quantity) || 0) + 1);
  const decQty = () => handleChange("Quantity", Math.max(0, (Number(form.Quantity) || 0) - 1));
  const incPrice = () => handleChange("Price", +(Number(form.Price) + 1).toFixed(2));
  const decPrice = () => handleChange("Price", Math.max(0, +(Number(form.Price) - 1).toFixed(2)));

  const disabled = useMemo(() => loading || prefilling, [loading, prefilling]);

  if (loading || prefilling) {
    return (
      <View>
        <OrderForSkeletonList count={10} />
      </View>
    );
  }


  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollContainer>


        <View style={styles.container}>
          <Field
            label="Name"
            value={form.Name}
            onChangeText={(t) => handleChange("Name", t)}
            placeholder="e.g. ZUMBI"
            error={errors.Name}
            disabled={disabled}
          />
          <Field
            label="HSN Code"
            value={form.hsnCode}
            onChangeText={(t) => handleChange("hsnCode", t)}
            placeholder="e.g. 0000"
            disabled={disabled}
          />
          <CustomDropdown
            label="Category"
            value={categoriesList.find((x) => x.categoryId === form.CategoryId)?.name || ""}
            options={categoriesList.map((x) => x.name)}
            onSelect={(name) => {
              const c = categoriesList.find((x) => x.name === name);
              if (c) handleChange("CategoryId", c.categoryId);
            }}
          />
          {errors.CategoryId ? <Text style={styles.errorText}>{errors.CategoryId}</Text> : null}

          <CustomDropdown
            label="Main Unit"
            value={unitsList.find((u) => u.unitID === form.MainUnit)?.unitName || ""}
            options={unitsList.map((u) => u.unitName)}
            onSelect={(name) => {
              const u = unitsList.find((x) => x.unitName === name);
              if (u) handleChange("MainUnit", u.unitID);
            }}
          />
          {errors.MainUnit ? <Text style={styles.errorText}>{errors.MainUnit}</Text> : null}

          {/* Pricing & Stock */}
          <Text style={styles.label}>Price</Text>
          <View style={styles.stepRow}>
            <TouchableOpacity onPress={decPrice} style={styles.stepBtn} disabled={disabled}>
              <Text style={styles.stepText}>–</Text>
            </TouchableOpacity>
            <CustomInput
              placeholder="0.00"
              keyboardType="numeric"
              value={String(form.Price)}
              onChangeText={(t) =>
                handleChange("Price", t ? Math.max(0, parseFloat(t.replace(/[^0-9.]/g, "")) || 0) : 0)
              }
              style={[styles.input, { flex: 1 }]}
            />
            <TouchableOpacity onPress={incPrice} style={styles.stepBtn} disabled={disabled}>
              <Text style={styles.stepText}>+</Text>
            </TouchableOpacity>
          </View>
          {errors.Price ? <Text style={styles.errorText}>{errors.Price}</Text> : null}

          <View style={{ height: 10 }} />
          <Text style={styles.label}>Quantity</Text>
          <View style={styles.stepRow}>
            <TouchableOpacity onPress={decQty} style={styles.stepBtn} disabled={disabled}>
              <Text style={styles.stepText}>–</Text>
            </TouchableOpacity>

            <CustomInput
              placeholder="0"
              keyboardType="numeric"
              value={String(form.Quantity)}
              onChangeText={(t) =>
                handleChange("Quantity", t ? Math.max(0, parseInt(t.replace(/[^0-9]/g, "")) || 0) : 0)
              }
              style={[styles.input, { flex: 1 }]}
            />
            <TouchableOpacity onPress={incQty} style={styles.stepBtn} disabled={disabled}>
              <Text style={styles.stepText}>+</Text>
            </TouchableOpacity>
          </View>
          {errors.Quantity ? <Text style={styles.errorText}>{errors.Quantity}</Text> : null}
          <View style={{ height: 8 }} />

          {/* Description */}
          <View style={{ height: 8 }} />
          <Text style={styles.sectionTitle}>Description</Text>
          <CustomInput
            placeholder="Notes, flavor, size…"
            value={form.Description}
            onChangeText={(t) => handleChange("Description", t)}
            multiline
            style={styles.input}
          />
          <View style={{ height: 18 }} />

          <TouchableOpacity
            style={styles.checkboxRow}
            onPress={() => handleChange("isActive", !form.isActive)} // toggle value
            disabled={disabled}
          >
            <Checkbox
              value={form.isActive}
              onValueChange={(val) => handleChange("isActive", val)}
              style={styles.checkbox}
              disabled={disabled}
            />

            <Text
              style={[
                styles.statusText,
                { color: form.isActive ? "#10b981" : "#64748b" },
              ]}
            >
              {form.isActive ? "Marked As ACTIVE" : "Mark As ACTIVE"}
            </Text>
          </TouchableOpacity>

          <View style={{ height: 18 }} />
          {/* Actions */}
          <View style={styles.footerRow}>
            <TouchableOpacity
              style={[styles.saveBtn, disabled && { opacity: 0.7 }]}
              onPress={handleSave}
              disabled={disabled}
            >
              <Text style={styles.saveText}>{isEdit ? "Update Product" : "Save Product"}</Text>
            </TouchableOpacity>
          </View>

          <View style={{ height: 48 }} />
        </View>
      </ScrollContainer>
    </KeyboardAvoidingView>
  );
}

function Field({
  label,
  error,
  disabled,
  ...rest
}: {
  label: string;
  error?: string;
  disabled?: boolean;
} & React.ComponentProps<typeof CustomInput>) {
  return (
    <View style={{ marginBottom: 10 }}>
      <Text style={styles.label}>{label}</Text>
      <CustomInput
        {...rest}
        style={[styles.input, !!error && { borderColor: "#ef4444" }, rest.style]}
      />
      {!!error && <Text style={styles.errorText}>{error}</Text>}
    </View>
  );
}



const styles = StyleSheet.create({
  container: { padding: 14 },
  h1: { fontSize: 20, fontWeight: "800", color: "#111" },
  headerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 },
  statusPill: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 16, borderWidth: 1, borderColor: "#e5e7eb" },
  statusText: { fontSize: 12, fontWeight: "800" },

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
  label: { fontSize: 13, fontWeight: "700", marginBottom: 6, color: "#374151" },

  input: {
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 8,
    paddingHorizontal: 12,
    // paddingVertical: 10,
    color: "#111827",
    backgroundColor: "#fff",
  },


  checkboxRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4, marginBottom: 6 },
  checkbox: { width: 20, height: 20 },

  stepRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  stepBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    alignItems: "center",
    justifyContent: "center",
  },
  stepText: { fontSize: 18, fontWeight: "900", color: "#111" },

  footerRow: { flexDirection: "row", gap: 10, marginTop: 6 },
  resetBtn: { flex: 1, backgroundColor: "#f1f5f9", padding: 12, borderRadius: 8, alignItems: "center", borderWidth: 1, borderColor: "#e5e7eb" },
  resetText: { color: "#111", fontWeight: "700" },
  saveBtn: { flex: 1, backgroundColor: Colors.light.primary, padding: 12, borderRadius: 8, alignItems: "center" },
  saveText: { color: "#fff", fontWeight: "800" },

  errorText: { color: "#ef4444", fontSize: 12, marginTop: 4 },

  // Centered full-screen loader
  loaderOverlay: {
    position: "absolute",
    top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: "rgba(255,255,255,0.75)",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 5,
  },
});

