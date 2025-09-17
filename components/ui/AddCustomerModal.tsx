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
          <Text style={styles.title}>Add Customer</Text>

          <CustomInput placeholder="Name" value={value.Name} onChangeText={(t)=>onChange({Name: t})}/>
          <View style={{ height: 8 }}/>
          <CustomInput placeholder="Phone" keyboardType="phone-pad" value={value.Phone} onChangeText={(t)=>onChange({Phone: t})}/>
          <View style={{ height: 8 }}/>

          <View style={styles.row}>
            <TouchableOpacity onPress={onCancel} style={[styles.btn, styles.cancel]}>
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={onSubmit} style={[styles.btn, styles.save, { opacity: saving ? 0.7 : 1 }]}>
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
  row: { flexDirection: "row", gap: 10, marginTop: 12 },
  btn: { flex: 1, padding: 12, borderRadius: 8, alignItems: "center" },
  cancel: { backgroundColor: "#e5e7eb" },
  save: { backgroundColor: Colors.light.primary },
  cancelText: { color: "#111827", fontWeight: "700" },
  saveText: { color: "#fff", fontWeight: "800" },
});
