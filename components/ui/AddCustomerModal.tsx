import CustomInput from "@/components/ui/CustomInput";
import { Colors } from "@/constants/Colors";
import React from "react";
import { ActivityIndicator, Modal, StyleSheet, Text, TouchableOpacity, View } from "react-native";

type Props = {
  visible: boolean;
  saving: boolean;
  value: { Name: string; Phone: string;};
  onChange: (patch: Partial<Props["value"]>) => void;
  onCancel: () => void;
  onSubmit: () => void;
};

const AddCustomerModal: React.FC<Props> = ({ visible, saving, value, onChange, onCancel, onSubmit }) => {
  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text style={styles.fieldLabel}>Name</Text>
          <CustomInput placeholder="Name" value={value.Name} onChangeText={(t)=>onChange({Name: t})}/>
          <View style={{ height: 8 }}/>

          <Text style={styles.fieldLabel}>Phone (10 digits)</Text>
          <CustomInput 
            placeholder="e.g. 9876543210" 
            keyboardType="phone-pad" 
            value={value.Phone} 
            maxLength={10}
            onChangeText={(t) => {
              const cleaned = t.replace(/[^0-9]/g, '');
              onChange({ Phone: cleaned });
            }}
          />
          {value.Phone.length > 0 && value.Phone.length < 10 && (
            <Text style={styles.errorText}>Phone number must be at least 10 digits</Text>
          )}
          <View style={{ height: 8 }}/>

          <View style={styles.row}>
            <TouchableOpacity onPress={onCancel} style={[styles.btn, styles.cancel]}>
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              onPress={onSubmit} 
              disabled={value.Phone.length !== 10 || !value.Name.trim()}
              style={[styles.btn, styles.save, { opacity: (saving || (value.Phone.length !== 10 && value.Phone.length > 0) || !value.Name.trim()) ? 0.7 : 1 }]}
            >
              {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveText}>Add</Text>}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

export default AddCustomerModal;

const styles = StyleSheet.create({
  backdrop: {
    flex: 1, backgroundColor: "rgba(0,0,0,0.3)", alignItems: "center", justifyContent: "center",
  },
  card: {
    width: "92%", backgroundColor: "#fff", borderRadius: 16, padding: 16,
    borderWidth: 1, borderColor: "#e5e7eb",
  },
  title: { fontWeight: "800", fontSize: 16, marginBottom: 10, color: "#111" },
  fieldLabel: { fontSize: 13, fontWeight: "700", marginBottom: 4, color: "#374151" },
  errorText: { color: "#ef4444", fontSize: 12, marginTop: 4, marginBottom: 8 },
  row: { flexDirection: "row", gap: 10, marginTop: 12 },
  btn: { flex: 1, padding: 12, borderRadius: 8, alignItems: "center" },
  cancel: { backgroundColor: "#e5e7eb" },
  save: { backgroundColor: Colors.light.primary },
  cancelText: { color: "#111827", fontWeight: "700" },
  saveText: { color: "#fff", fontWeight: "800" },
});
