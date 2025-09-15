import { Ionicons } from "@expo/vector-icons";
import React, { useMemo, useState } from "react";
import {
    FlatList,
    Modal,
    StyleSheet,
    Text,
    TouchableOpacity,
    TouchableWithoutFeedback,
    View,
} from "react-native";

type Option = string | { label: string; value: string };

type CustomDropdownProps = {
  label: string;
  /** The display value shown on the closed field (usually the label of the selected option). */
  value: string;
  /** Options can be string[] or { label, value }[] */
  options: Option[];
  /** Called with the *label* you selected if options are string[], or with the *value* if options are objects. */
  onSelect: (item: string) => void;
  placeholder?: string;
};

const CustomDropdown2: React.FC<CustomDropdownProps> = ({
  label,
  value,
  options,
  onSelect,
  placeholder,
}) => {
  const [visible, setVisible] = useState(false);

  // Normalize options to a consistent shape for rendering
  const normalized = useMemo(
    () =>
      options.map((opt) =>
        typeof opt === "string" ? { label: opt, value: opt } : opt
      ),
    [options]
  );
  // Find currently selected (by comparing against the shown "value" text or its matching normalized label)
  const selectedValue = useMemo(() => {
    // If "value" matches an option's label, use its value; otherwise treat as raw text
    const found = normalized.find((o) => o.label === value || o.value === value);
    return found?.value ?? value;
  }, [value, normalized]);

  const handleSelect = (opt: { label: string; value: string }) => {
    // For string[] options, you previously passed back the string label.
    // To stay backward-compatible, call onSelect with opt.label if original option was string.
    const isFromStringArray = options.some(
      (o) => typeof o === "string" && o === opt.label
    );
    onSelect(isFromStringArray ? opt.label : opt.value);
    setVisible(false);
  };

  return (
    <View style={styles.container}>
      {!!label && <Text style={styles.label}>{label}</Text>}

      <TouchableOpacity
        style={styles.dropdown}
        onPress={() => setVisible(true)}
        activeOpacity={0.7}
      >
        <Text style={styles.valueText}>
          {value || placeholder || `Select ${label || "option"}`}
        </Text>
        <Ionicons name="chevron-down" size={18} color="#333" />
      </TouchableOpacity>

      <Modal visible={visible} transparent animationType="fade">
        <TouchableWithoutFeedback onPress={() => setVisible(false)}>
          <View style={styles.overlay}>
            <TouchableWithoutFeedback>
              <View style={styles.listContainer}>
                <FlatList
                  data={normalized}
                  keyExtractor={(item, index) => `${item.value}-${index}`}
                  renderItem={({ item }) => {
                    const isSelected = item.value === selectedValue || item.label === value;
                    return (
                      <TouchableOpacity
                        style={[styles.item, isSelected && styles.itemSelected]}
                        onPress={() => handleSelect(item)}
                        activeOpacity={0.8}
                      >
                        <Text
                          style={[
                            styles.itemText,
                            isSelected && styles.itemTextSelected,
                          ]}
                        >
                          {item.label}
                        </Text>
                        {isSelected && (
                          <Ionicons name="checkmark" size={18} color="#2563eb" />
                        )}
                      </TouchableOpacity>
                    );
                  }}
                />
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { marginVertical: 8 },
  label: { fontSize: 14, fontWeight: "bold", marginBottom: 6, color: "#111827" },
  dropdown: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#d1d5db",
    padding: 12,
    borderRadius: 8,
    backgroundColor: "#fff",
  },
  valueText: { fontSize: 15, color: "#111827" },
  overlay: {
    flex: 1,
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.3)",
    paddingHorizontal: 24,
  },
  listContainer: {
    backgroundColor: "#fff",
    borderRadius: 12,
    paddingVertical: 8,
    maxHeight: 360,
    borderWidth: 1,
    borderColor: "#e5e7eb",
  },
  item: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  itemSelected: {
    backgroundColor: "#eff6ff",
  },
  itemText: { fontSize: 15, color: "#111827" },
  itemTextSelected: {
    color: "#1d4ed8",
    fontWeight: "700",
  },
});

export default CustomDropdown2;
