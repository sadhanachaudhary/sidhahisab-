import { Colors } from "@/constants/Colors";
import { MaterialIcons } from "@expo/vector-icons";
import React from "react";
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";

type Props = {
  label: string;
  value: string;
  onChangeText: (t: string) => void;
  data: string[];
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
  maxItems = 30,
}) => {
  const [open, setOpen] = React.useState(false);

  const filtered = React.useMemo(() => {
    const q = (value || "").toLowerCase().trim();
    if (!q) return data.slice(0, maxItems);
    return data.filter((x) => x?.toLowerCase()?.includes(q)).slice(0, maxItems);
  }, [value, data, maxItems]);

  const handleOpen = () => {
    if (!disabled && data.length > 0) {
      setOpen(true);
    }
  };

  return (
    <View style={{ marginBottom: 15, zIndex: open ? 9999 : 1 }}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.acContainer}>
        <TextInput
          placeholder={placeholder}
          value={value}
          onChangeText={(t) => {
            onChangeText(t);
            if (!open) setOpen(true);
          }}
          onFocus={handleOpen}
          onPressIn={handleOpen}
          onBlur={() => {

            setTimeout(() => setOpen(false), 200);
          }}
          style={[styles.input, styles.acInput, disabled && { opacity: 0.6 }]}
          editable={!disabled}
          autoCorrect={false}
        />

        {!!rightIconName && (
          <TouchableOpacity
            onPress={onRightIconPress}
            style={styles.acRightIcon}
            activeOpacity={0.7}
          >
            <MaterialIcons name={rightIconName} size={22} color={Colors.light.primary} />
          </TouchableOpacity>
        )}

        {open && filtered.length > 0 && (
          <View style={styles.acDropdown}>
            <ScrollView
              keyboardShouldPersistTaps="always"
              nestedScrollEnabled={true}
              style={{ maxHeight: 220 }}
            >
              {filtered.map((item, idx) => (
                <TouchableOpacity
                  key={`${item}-${idx}`}
                  style={styles.acItem}
                  onPress={() => {
                    onSelect(item);
                    setOpen(false);
                  }}
                  activeOpacity={0.6}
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
  label: { fontSize: 13, fontWeight: "600", marginBottom: 6, color: "#475569" },
  input: {
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 8,
    padding: 12,
    fontSize: 15,
    backgroundColor: "#fff",
  },
  acContainer: { position: "relative" },
  acInput: { paddingRight: 48 },
  acRightIcon: {
    position: "absolute",
    right: 6,
    top: 6,
    bottom: 6,
    width: 36,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 6,
    backgroundColor: "#f1f5f9",
  },
  acDropdown: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 52,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 8,
    zIndex: 10000,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 10,
  },
  acItem: {
    paddingHorizontal: 15,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#f1f5f9",
  },
  acItemText: { fontSize: 14, color: "#1e293b" },
});
