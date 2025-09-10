// screens/AddProductFormScreen.tsx
import ScrollContainer from "@/components/RnScrollContainer";
import CustomDropdown from "@/components/ui/CustomDropdown";
import CustomInput from "@/components/ui/CustomInput";
import { Colors } from "@/constants/Colors";
import inventoryService from "@/services/inventoryService";
import { getSelectedTenant, getUserId } from "@/services/TenantService";
import Checkbox from "expo-checkbox";
import { useLocalSearchParams, useNavigation } from "expo-router";
import React, { useEffect, useLayoutEffect, useState } from "react";
import { ActivityIndicator, Alert, StyleSheet, Text, TouchableOpacity, View } from "react-native";

type Unit = { unitID: number; unitName: string };
type Category = { categoryId: number; name: string };

export default function AddProductFormScreen() {
  const navigation = useNavigation();
  const { productId } = useLocalSearchParams();
  const isEdit = !!productId;
  console.log("AddProductFormScreen - productId:", productId, "isEdit:", isEdit);

  const [unitsList, setUnitsList] = useState<Unit[]>([]);
  const [categoriesList, setCategoriesList] = useState<Category[]>([]);
  const [loading, setLoading] = useState(false);
  const [prefilling, setPrefilling] = useState(false);

  // Form matches the cURL field names/casing
  const [form, setForm] = useState({
    Name: "",
    Price: 0,
    CategoryId: 0,
    Description: "",
    Quantity: 0,
    // ReorderLevel is not in your cURL — omitted
    MainUnit: 0,
    hsnCode: "",     // lowercase per cURL
    isActive: false, // lowercase per cURL
    TaxIds: 1,       // present in your cURL sample; default 1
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

  // Fetch units & categories
  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        const [u, c] = await Promise.all([
          inventoryService.getAllUnits(),
          inventoryService.getParentCategories(),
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

  // Prefill for edit: grab a single product and normalize to our form keys
  useEffect(() => {
    if (!isEdit || !productId) return;

    (async () => {
      try {
        setPrefilling(true);
        const id = await getUserId();
        const tenantId = await getSelectedTenant();
        if (!id || !tenantId) throw new Error("Missing user or tenant ID");
        console.log("Prefill product ID:", productId);
        console.log("User ID:", id);
        console.log("Tenant ID:", tenantId.TenantID);

        const searchParams = JSON.stringify([
          {
            columnName: "ProductId",
            operator: "=",
            value: String(productId),
            dataType: "INT",
            logicOperator: "AND",
          },
        ]);
        // This block is not needed here; it's just a sample object. Remove it.
        // The actual code below already builds filterData with these values dynamically.
        const filterData = {
          columns: "*",
          pageNumber: 1,
          pageSize: 1,
          sortData: "",
          additionalWhere: "",
          searchParams,
          tableName: "GetProductDetails-info",
          sortBy: "DESC",
          qID: 0,
        };

        const res =
          // (await inventoryService.getProducts?.(filterData, id, tenantId.TenantID)) ??
          (await inventoryService.getProductById?.(id, tenantId.TenantID, filterData));

        const payload = res?.data;
        const raw = Array.isArray(payload?.results) ? payload.results[0] : payload ?? {};

        setForm({
          Name: raw?.Name ?? raw?.Product_Name ?? raw?.name ?? "",
          Price: Number(raw?.Price ?? raw?.Product_Price ?? raw?.price ?? 0),
          CategoryId: Number(raw?.CategoryId ?? raw?.categoryId ?? raw?.Category_Id ?? 0),
          Description: raw?.Description ?? raw?.Product_Description ?? raw?.description ?? "",
          Quantity: Number(raw?.Quantity ?? raw?.Inventory_Quantity ?? raw?.quantity ?? 0),
          MainUnit: Number(raw?.MainUnit ?? raw?.mainUnit ?? raw?.UnitID ?? raw?.UnitId ?? 0),
          hsnCode: raw?.hsnCode ?? raw?.HSNCode ?? raw?.HSN ?? "",
          isActive: !!((raw?.isActive ?? raw?.IsActive ?? raw?.Product_IsActive) ?? false),
          TaxIds: Number(raw?.TaxIds ?? 1),
        });
      } catch (e) {
        console.warn("Prefill product failed", e);
      } finally {
        setPrefilling(false);
      }
    })();
  }, [isEdit, productId]);

  // Save (create/update) — multipart/form-data with exact cURL keys
  const handleSave = async () => {
    try {
      setLoading(true);

      const id = await getUserId();
      const tenantId = await getSelectedTenant();

      const fd = new FormData();
      // EXACT keys per your cURL
      fd.append("CategoryId", String(form.CategoryId || 0));
      fd.append("Description", form.Description || "");
      fd.append("MainUnit", String(form.MainUnit || 0));
      fd.append("Name", form.Name);
      fd.append("Price", String(form.Price || 0));
      fd.append("Quantity", String(form.Quantity || 0));
      fd.append("TaxIds", "1");
      fd.append("hsnCode", form.hsnCode || "");                 // lowercase
      fd.append("isActive", form.isActive ? "true" : "false");  // lowercase

      if (isEdit) {
        // PUT/PATCH endpoint in your service should hit the Update route that matches backend
        const res = await inventoryService.updateProduct(id!, tenantId.TenantID, String(productId), fd);
        console.log("Update response:", res);
        Alert.alert("Success", "Product updated successfully!");
      } else {
        const res = await inventoryService.createProduct(id!, tenantId.TenantID, fd);
        console.log("Create response:", res.data);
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
      TaxIds: 1,
    });

  return (
    <ScrollContainer>
      {(loading || prefilling) && (
        <View style={{ padding: 8 }}>
          <ActivityIndicator />
        </View>
      )}

      <View style={{ gap: 16, paddingBottom: 32, paddingHorizontal: 8, paddingTop: 16 }}>
        <CustomInput placeholder="Name" value={form.Name} onChangeText={(t) => handleChange("Name", t)} />
        <CustomInput
          placeholder="Price"
          keyboardType="numeric"
          value={String(form.Price)}
          onChangeText={(t) => handleChange("Price", parseFloat(t) || 0)}
        />
        <CustomInput placeholder="HSN Code" value={form.hsnCode} onChangeText={(t) => handleChange("hsnCode", t)} />

        <CustomDropdown
          label="Category"
          value={categoriesList.find((x) => x.categoryId === form.CategoryId)?.name || ""}
          options={categoriesList.map((x) => x.name)}
          onSelect={(name) => {
            const c = categoriesList.find((x) => x.name === name);
            if (c) handleChange("CategoryId", c.categoryId);
          }}
        />

        <CustomDropdown
          label="Main Unit"
          value={unitsList.find((u) => u.unitID === form.MainUnit)?.unitName || ""}
          options={unitsList.map((u) => u.unitName)}
          onSelect={(name) => {
            const u = unitsList.find((x) => x.unitName === name);
            if (u) handleChange("MainUnit", u.unitID);
          }}
        />

        <CustomInput
          placeholder="Quantity"
          keyboardType="numeric"
          value={String(form.Quantity)}
          onChangeText={(t) => handleChange("Quantity", parseInt(t) || 0)}
        />
        <CustomInput
          placeholder="Description"
          value={form.Description}
          onChangeText={(t) => handleChange("Description", t)}
          multiline
        />

        <View style={styles.checkboxRow}>
          <Checkbox value={form.isActive} onValueChange={(val) => handleChange("isActive", val)} style={{ marginRight: 8 }} />
          <Text>Is Active</Text>
        </View>

        {/* Optional (hidden) TaxIds control — default 1 */}
        {/* <CustomInput
          placeholder="TaxIds"
          keyboardType="numeric"
          value={String(form.TaxIds)}
          onChangeText={(t) => handleChange("TaxIds", parseInt(t) || 1)}
        /> */}

        <View style={styles.btnRow}>
          <TouchableOpacity style={styles.resetBtn} onPress={handleReset}>
            <Text style={styles.resetText}>Reset</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.saveBtn} onPress={handleSave} disabled={loading}>
            <Text style={styles.saveText}>{isEdit ? "Update" : "Save"}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </ScrollContainer>
  );
}

const styles = StyleSheet.create({
  checkboxRow: { flexDirection: "row", alignItems: "center", marginVertical: 8 },
  btnRow: { flexDirection: "row", gap: 10, marginTop: 16 },
  resetBtn: { flex: 1, backgroundColor: "#e5e7eb", padding: 12, borderRadius: 6, alignItems: "center" },
  resetText: { color: "#111" },
  saveBtn: { flex: 1, backgroundColor: Colors.light.primary, padding: 12, borderRadius: 6, alignItems: "center" },
  saveText: { color: "#fff", fontWeight: "600" },
});
