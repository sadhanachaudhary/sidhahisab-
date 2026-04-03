import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React, { useMemo, useState } from "react";
import { getSafeKey } from "@/utils/key";
import {
    Keyboard,
    Modal,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    TouchableWithoutFeedback,
    View
} from "react-native";

type RawTenant = any;
type Tenant = { TenantID: number | string; Name?: string; Role?: string };

export default function TenantModal({
  visible,
  tenants = [],
  onClose,
  onSelect,
}: {
  visible: boolean;
  tenants?: RawTenant[];
  onClose: () => void;
  onSelect: (t: Tenant) => Promise<void> | void;
}) {
  const [query, setQuery] = useState("");

  // normalize and filter tenants
  const filtered = useMemo(() => {
    if (!query) return tenants;
    const q = query.trim().toLowerCase();
    return tenants.filter((raw) => {
      const t = normalizeTenant(raw);
      return (t.Name || "").toLowerCase().includes(q) || (String(t.TenantID) || "").includes(q);
    });
  }, [tenants, query]);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      {/* Backdrop: tapping it closes modal */}
      <TouchableWithoutFeedback
        onPress={() => {
          Keyboard.dismiss();
          onClose();
        }}
      >
        <View style={styles.modalBackdropImproved}>
          {/* Content: prevent backdrop press from closing when tapping inside */}
          <TouchableWithoutFeedback onPress={() => { /* absorb touch */ }}>
            <View style={styles.modalContent}>
              {/* Header */}
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Select Tenant</Text>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="Close tenant selector"
                  onPress={onClose}
                  style={styles.modalCloseBtn}
                >
                  <Ionicons name="close" size={20} color="#374151" />
                </TouchableOpacity>
              </View>

              {/* Search */}
              <View style={styles.modalSearchRow}>
                <Ionicons name="search" size={16} color="#9ca3af" style={{ marginRight: 8 }} />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Search tenant name or id"
                  placeholderTextColor="#9ca3af"
                  style={styles.modalSearchInput}
                  returnKeyType="search"
                  accessible
                  accessibilityLabel="Search tenants"
                />
              </View>

              {/* Grid */}
              <ScrollView
                contentContainerStyle={styles.tenantGrid}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
              >
                {(!filtered || filtered.length === 0) ? (
                  <View style={styles.emptyBox}>
                    <Text style={styles.emptyText}>No tenants found</Text>
                  </View>
                ) : (
                  filtered.map((raw: RawTenant, idx: number) => {
                    const t = normalizeTenant(raw);
                    const key = getSafeKey(t.TenantID, idx);
                    return (
                      <TouchableOpacity
                        key={key}
                        activeOpacity={0.88}
                        onPress={() => onSelect(t)}
                        style={styles.tenantCard}
                        accessibilityRole="button"
                        accessibilityLabel={`Select tenant ${t.Name || key}`}
                      >
                        {/* Avatar with soft gradient */}
                        <LinearGradient
                          colors={["#eef2ff", "#fef3c7"]}
                          start={{ x: 0, y: 0 }}
                          end={{ x: 1, y: 1 }}
                          style={styles.tenantAvatarWrap}
                        >
                          <Text style={styles.tenantAvatarText}>{initials(t.Name)}</Text>
                        </LinearGradient>

                        <Text numberOfLines={2} style={styles.tenantName}>
                          {t.Name || "—"}
                        </Text>

                        {!!t.Role && <Text style={styles.tenantRole}>{t.Role}</Text>}
                      </TouchableOpacity>
                    );
                  })
                )}
              </ScrollView>

              {/* Footer */}
              <View style={styles.modalFooter}>
                <TouchableOpacity onPress={onClose} style={styles.modalCancelBtn} accessibilityRole="button">
                  <Text style={styles.modalCancelText}>Cancel</Text>
                </TouchableOpacity>
              </View>
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
}

/* ------------------ helpers ------------------ */
function normalizeTenant(raw: RawTenant): Tenant {
  return {
    TenantID: raw?.TenantID ?? raw?.tenantId ?? raw?.id ?? raw?.Id ?? 0,
    Name: raw?.Name ?? raw?.name ?? raw?.displayName ?? "",
    Role: raw?.Role ?? raw?.role ?? raw?.tenantRole ?? "",
  };
}

function initials(name?: string) {
  const n = (name || "").trim();
  if (!n) return "?";
  const parts = n.split(/\s+/);
  const a = parts[0]?.[0] || "";
  const b = parts.length > 1 ? parts[parts.length - 1]?.[0] || "" : "";
  return (a + b || a).toUpperCase();
}

/* ------------------ styles ------------------ */
const styles = StyleSheet.create({
  modalBackdropImproved: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 18,
  },
  modalContent: {
    width: "100%",
    maxWidth: 720,
    backgroundColor: "#fff",
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 16,
    maxHeight: "80%",
    // subtle shadow
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 8,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingBottom: 8,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#0f172a",
  },
  modalCloseBtn: {
    position: "absolute",
    right: 6,
    top: 2,
    padding: 6,
    borderRadius: 8,
  },
  modalSearchRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f8fafc",
    paddingHorizontal: 12,
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#eef2ff",
    marginBottom: 12,
  },
  modalSearchInput: {
    flex: 1,
    height: "100%",
    fontSize: 14,
    color: "#0f172a",
  },
  tenantGrid: {
    // using padding and margin for spacing rather than gap
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    paddingBottom: 8,
  },
  tenantCard: {
    width: "48%",
    backgroundColor: "#fff",
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 10,
    marginBottom: 12,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#f1f5f9",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  tenantAvatarWrap: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  tenantAvatarText: {
    fontSize: 22,
    fontWeight: "800",
    color: "#111827",
  },
  tenantName: {
    fontWeight: "800",
    fontSize: 15,
    color: "#0f172a",
    textAlign: "center",
  },
  tenantRole: {
    fontSize: 12,
    color: "#6b7280",
    marginTop: 6,
    textAlign: "center",
  },
  modalFooter: {
    paddingTop: 8,
    borderTopWidth: 1,
    borderColor: "#f3f4f6",
    marginTop: 6,
  },
  modalCancelBtn: {
    paddingVertical: 12,
    alignItems: "center",
  },
  modalCancelText: {
    color: "#6d28d9",
    fontWeight: "800",
  },

  /* small helpers */
  emptyBox: {
    paddingVertical: 24,
    width: "100%",
    alignItems: "center",
  },
  emptyText: {
    color: "#6b7280",
    textAlign: "center",
  },
});
