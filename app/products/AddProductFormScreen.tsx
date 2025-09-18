// screens/AddProductFormScreen.tsx
import ScrollContainer from "@/components/RnScrollContainer";
import CustomDropdown from "@/components/ui/CustomDropdown";
import CustomInput from "@/components/ui/CustomInput";
import { Colors } from "@/constants/Colors";
import inventoryService from "@/services/inventoryService";
import { getSelectedTenant } from "@/services/TenantService";
import Checkbox from "expo-checkbox";
import { useLocalSearchParams, useNavigation } from "expo-router";
import React, { useEffect, useLayoutEffect, useMemo, useState } from "react";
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

  useLayoutEffect(() => {
    navigation.setOptions({
      title: isEdit ? "Update Product" : "Add New Product",
      headerStyle: { backgroundColor: Colors.dark.primary },
      headerTintColor: Colors.dark.white,
    });
  }, [navigation, isEdit]);

  // Units & Categories
  useEffect(() => {
    (async () => {
      try {
                 const tenantId = await getSelectedTenant();
                    console.log(tenantId.TenantID);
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

  // Prefill for edit
  useEffect(() => {
    if (!isEdit || !productId) return;
    (async () => {
      try {
        setPrefilling(true);
        const tenant = await getSelectedTenant();
        if ( !tenant?.TenantID) throw new Error("Missing user/tenant");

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

        const res = await inventoryService.getProductById?.( tenant.TenantID, filterData);
        const payload = res?.data;
        const raw = Array.isArray(payload?.results) ? payload.results[0] : payload ?? {};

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
          Quantity: Number(raw?.quantity ?? raw?.Quantity ?? raw?.Inventory_Quantity ?? 0),
          MainUnit: Number(raw?.mainUnit ?? raw?.MainUnit ?? raw?.UnitID ?? raw?.UnitId ?? 0),
          hsnCode: raw?.hsnCode ?? raw?.HSNCode ?? raw?.HSN ?? "",
          isActive: !!(raw?.isActive ?? raw?.IsActive ?? raw?.Product_IsActive ?? false),
          TaxIds: undefined, // don’t send unless user picks
        });
      } catch (e) {
        console.warn("Prefill product failed", e);
      } finally {
        setPrefilling(false);
      }
    })();
  }, [isEdit, productId]);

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

  // Steppers
  const incQty = () => handleChange("Quantity", (Number(form.Quantity) || 0) + 1);
  const decQty = () => handleChange("Quantity", Math.max(0, (Number(form.Quantity) || 0) - 1));
  const incPrice = () => handleChange("Price", +(Number(form.Price) + 1).toFixed(2));
  const decPrice = () => handleChange("Price", Math.max(0, +(Number(form.Price) - 1).toFixed(2)));

  // Save
  const handleSave = async () => {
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
        await inventoryService.updateProduct(tenantId, String(productId), fd);
        Alert.alert("Success", "Product updated successfully!");
      } else {
        await inventoryService.createProduct(tenantId, fd);
        Alert.alert("Success", "Product created successfully!");
      }
      // @ts-ignore
      navigation.goBack();
    } catch (error: any) {
      console.error("Error saving product:", error?.response?.data || error?.message);
      Alert.alert("Error", error?.response?.data?.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () =>
    setForm({
      Name: "",
      Price: 0,
      CategoryId: 0,
      Description: "",
      Quantity: 0,
      MainUnit: 0,
      hsnCode: "",
      isActive: false,
      TaxIds: undefined,
    });

  const disabled = useMemo(() => loading || prefilling, [loading, prefilling]);

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollContainer>
        {/* Full-screen loader */}
        {(loading || prefilling) && (
          <View style={styles.loaderOverlay}>
            <ActivityIndicator size="large" color={Colors.light.primary} />
          </View>
        )}

        <View style={styles.container}>
          {/* Header */}
          <View style={styles.headerRow}>
            <Text style={styles.h1}>{isEdit ? "Edit Product" : "Add Product"}</Text>
            <View
              style={[
                styles.statusPill,
                { backgroundColor: form.isActive ? "#e8f7ef" : "#f3f4f6" },
              ]}
            >
              <Text
                style={[
                  styles.statusText,
                  { color: form.isActive ? "#10b981" : "#64748b" },
                ]}
              >
                {form.isActive ? "ACTIVE" : "INACTIVE"}
              </Text>
            </View>
          </View>

          {/* Identity */}
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Identity</Text>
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
            <View style={{ height: 8 }} />
            <Text style={styles.label}>Category</Text>
            <CustomDropdown
              label=""
              value={categoriesList.find((x) => x.categoryId === form.CategoryId)?.name || ""}
              options={categoriesList.map((x) => x.name)}
              onSelect={(name) => {
                const c = categoriesList.find((x) => x.name === name);
                if (c) handleChange("CategoryId", c.categoryId);
              }}
            />
            {errors.CategoryId ? <Text style={styles.errorText}>{errors.CategoryId}</Text> : null}

            <View style={{ height: 8 }} />
            <Text style={styles.label}>Main Unit</Text>
            <CustomDropdown
              label=""
              value={unitsList.find((u) => u.unitID === form.MainUnit)?.unitName || ""}
              options={unitsList.map((u) => u.unitName)}
              onSelect={(name) => {
                const u = unitsList.find((x) => x.unitName === name);
                if (u) handleChange("MainUnit", u.unitID);
              }}
            />
            {errors.MainUnit ? <Text style={styles.errorText}>{errors.MainUnit}</Text> : null}
          </View>

          {/* Pricing & Stock */}
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Pricing & Stock</Text>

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
              // editable={!disabled}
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
              // editable={!disabled}
              />
              <TouchableOpacity onPress={incQty} style={styles.stepBtn} disabled={disabled}>
                <Text style={styles.stepText}>+</Text>
              </TouchableOpacity>
            </View>
            {errors.Quantity ? <Text style={styles.errorText}>{errors.Quantity}</Text> : null}
          </View>

          {/* Description */}
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Description</Text>
            <CustomInput
              placeholder="Notes, flavor, size…"
              value={form.Description}
              onChangeText={(t) => handleChange("Description", t)}
              multiline
              style={styles.input}
            // editable={!disabled}
            />
          </View>

          {/* Status & Tax */}
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Status & Tax</Text>
            <View style={styles.checkboxRow}>
              <Checkbox
                value={form.isActive}
                onValueChange={(val) => handleChange("isActive", val)}
                style={styles.checkbox}
                disabled={disabled}
              />
              <Text>Mark as Active</Text>
            </View>

            {/* Optional: choose a tax id (only sent when >0) */}
            {/* If you have a Tax list, swap this out for your dropdown */}
            {/* <Text style={styles.hint}>Tax is optional. Leave unset if none.</Text> */}
          </View>

          {/* Actions */}
          <View style={styles.footerRow}>
            <TouchableOpacity style={styles.resetBtn} onPress={handleReset} disabled={disabled}>
              <Text style={styles.resetText}>Reset</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.saveBtn, disabled && { opacity: 0.7 }]}
              onPress={handleSave}
              disabled={disabled}
            >
              <Text style={styles.saveText}>{isEdit ? "Update" : "Save"}</Text>
            </TouchableOpacity>
          </View>

          <View style={{ height: 24 }} />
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
        // editable={!disabled}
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
    padding: 10,
    minWidth: 60,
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
