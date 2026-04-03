import React from "react";
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { Colors } from "@/constants/Colors";

type Props = {
  label: string;
  value: string;
  onChangeText: (t: string) => void;
  data: string[];                 // full list of options
  onSelect: (val: string) => void;
  placeholder?: string;
  rightIconName?: keyof typeof MaterialIcons.glyphMap;
  onRightIconPress?: () => void;
  disabled?: boolean;
  maxItems?: number;
};

const AutocompleteInput: React.FC<Props> = ({
  label,
  value,
  onChangeText,
  data,
  onSelect,
  placeholder = "Type to search...",
  rightIconName,
  onRightIconPress,
  disabled = false,
  maxItems = 50,
}) => {
  const [open, setOpen] = React.useState(false);

  const filtered = React.useMemo(() => {
    const q = (value || "").toLowerCase().trim();
    if (!q) return data.slice(0, maxItems);
    return data.filter((x) => x?.toLowerCase()?.includes(q)).slice(0, maxItems);
  }, [value, data, maxItems]);

  return (
    <View style={{ marginBottom: 10 }}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.acContainer}>
        <TextInput
          placeholder={placeholder}
          value={value}
          onChangeText={(t) => {
            onChangeText(t);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          style={[styles.input, styles.acInput, disabled && { opacity: 0.6 }]}
          editable={!disabled}
        />

        {!!rightIconName && (
          <TouchableOpacity
            onPress={onRightIconPress}
            style={styles.acRightIcon}
            activeOpacity={0.8}
          >
            <MaterialIcons name={rightIconName} size={22} color={Colors.light.primary} />
          </TouchableOpacity>
        )}

        {open && filtered.length > 0 && (
          <View style={styles.acDropdown}>
            <ScrollView 
              keyboardShouldPersistTaps="handled" 
              nestedScrollEnabled={true}
            >
              {filtered.map((item, idx) => (
                <TouchableOpacity
                  key={`${item}-${idx}`}
                  style={styles.acItem}
                  onPress={() => {
                    onSelect(item);
                    setOpen(false);
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={styles.acItemText} numberOfLines={1}>
                    {item}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}
      </View>
    </View>
  );
};

export default AutocompleteInput;

const styles = StyleSheet.create({
  label: { fontSize: 13, fontWeight: "700", marginVertical: 6, color: "#333" },
  input: {
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 8,
    padding: 10,
    minWidth: 60,
    backgroundColor: "#fff",
  },
  acContainer: { position: "relative" },
  acInput: { paddingRight: 44 },
  acRightIcon: {
    position: "absolute",
    right: 4,
    top: 4,
    padding: 6,
    borderRadius: 8,
    backgroundColor: "#F1F5F9",
  },
  acDropdown: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 48,
    maxHeight: 220,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 8,
    zIndex: 50,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  acItem: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },
  acItemText: { fontSize: 14, color: "#111827" },
});
