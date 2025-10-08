import CustomInput from "@/components/ui/CustomInput";
import { Colors } from "@/constants/Colors";
import Checkbox from "expo-checkbox";
import React from "react";
import { ActivityIndicator, Modal, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import CustomDropdown from "./CustomDropdown";

type Unit = { unitID: number; unitName: string };
type Category = { categoryId: number; name: string };

type Props = {
  visible: boolean;
  saving: boolean;
  value: {
    Name: string;
    Price: string;
    CategoryId: string;
    Description: string;
    ReorderLevel: string;
    IsActive: string;    // "true" | "false"
    MainUnit: string;
  };
  onChange: (patch: Partial<Props["value"]>) => void;
  onCancel: () => void;
  onSubmit: () => void;
  unitsList: Unit[];
  categoriesList: Category[];
};

const AddProductModal: React.FC<Props> = ({
  visible,
  saving,
  value,
  onChange,
  onCancel,
  onSubmit,
  unitsList,
  categoriesList,
}) => {
  const selectedUnitName =
    unitsList.find(u => String(u.unitID) === String(value.MainUnit))?.unitName || "";

  const selectedCategoryName =
    categoriesList.find(c => String(c.categoryId) === String(value.CategoryId))?.name || "";

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text style={styles.title}>Add Product</Text>

          <CustomInput
            placeholder="Product Name"
            value={value.Name}
            onChangeText={(t) => onChange({ Name: t })}
          />
          <View style={{ height: 8 }} />
          <CustomInput
            placeholder="Price"
            keyboardType="numeric"
            value={value.Price}
            onChangeText={(t) => onChange({ Price: t })}
          />
          <View style={{ height: 8 }} />

          {/* Category */}
          <CustomDropdown
            label="Category"
            value={selectedCategoryName}
            options={categoriesList.map(c => c.name)}
            onSelect={(name) => {
              const c = categoriesList.find(x => x.name === name);
              if (c) onChange({ CategoryId: String(c.categoryId) });  // ✅ ID
            }}
          />
          <View style={{ height: 8 }} />

          {/* Unit */}
          <CustomDropdown
            label="Unit"
            value={selectedUnitName}
            options={unitsList.map(u => u.unitName)}
            onSelect={(name) => {
              const u = unitsList.find(x => x.unitName === name);
              if (u) onChange({ MainUnit: String(u.unitID) });        // ✅ ID
            }}
          />

          <View style={{ height: 8 }} />
          <CustomInput
            placeholder="Description"
            value={value.Description}
            onChangeText={(t) => onChange({ Description: t })}
          />

          {/* IsActive */}
          <TouchableOpacity
            style={styles.checkboxRow}
            onPress={() => onChange({ IsActive: value.IsActive === "true" ? "false" : "true" })}
            activeOpacity={0.8}
          >
            <Checkbox
              value={value.IsActive === "true"}
              onValueChange={(val) => onChange({ IsActive: val ? "true" : "false" })}
              style={{ marginRight: 8 }}
            />
            <Text
              style={[
                {},
                { color: value.IsActive === "true" ? "#0a7d3eff" : "#64748b" },
              ]}
            >
              {value.IsActive === "true" ? "Marked As ACTIVE" : "Mark As Active"}
            </Text>
          </TouchableOpacity>


          <View style={styles.row}>
            <TouchableOpacity onPress={onCancel} style={[styles.btn, styles.cancel]}>
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={onSubmit}
              style={[styles.btn, styles.save, { opacity: saving ? 0.7 : 1 }]}
              disabled={saving}
            >
              {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveText}>Add</Text>}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

export default AddProductModal;

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.3)", alignItems: "center", justifyContent: "center" },
  card: { width: "92%", backgroundColor: "#fff", borderRadius: 16, padding: 16, borderWidth: 1, borderColor: "#e5e7eb" },
  title: { fontWeight: "800", fontSize: 16, marginBottom: 10, color: "#111" },
  row: { flexDirection: "row", gap: 10, marginTop: 12 },
  btn: { flex: 1, padding: 12, borderRadius: 8, alignItems: "center" },
  cancel: { backgroundColor: "#e5e7eb" },
  save: { backgroundColor: Colors.light.primary },
  cancelText: { color: "#111827", fontWeight: "700" },
  saveText: { color: "#fff", fontWeight: "800" },
  checkboxRow: { flexDirection: "row", alignItems: "center", marginVertical: 10 },
});
