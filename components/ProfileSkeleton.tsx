import React from "react";
import { Dimensions, StyleSheet, View } from "react-native";

const { width } = Dimensions.get("window");

export default function ProfileSkeleton() {
  return (
    <View style={styles.container}>
      {/* Header Row */}
      <View style={styles.headerRow}>
        <View style={styles.logoSkeleton} />
        <View style={styles.infoSkeleton}>
          <View style={styles.businessNameSkeleton} />
          <View style={styles.businessUrlSkeleton} />
        </View>
      </View>

      {/* Link Card */}
      <View style={styles.cardSkeleton}>
        <View style={styles.cardLabelSkeleton} />
        <View style={styles.linkRowSkeleton} />
        <View style={styles.linkActionsSkeleton}>
          <View style={styles.linkBtnSkeleton} />
          <View style={styles.linkBtnSkeleton} />
        </View>
      </View>

      {/* Menu Items */}
      {[...Array(2)].map((_, i) => (
        <View key={i} style={styles.menuItemSkeleton}>
          <View style={{ flex: 1 }}>
            <View style={styles.menuTextSkeleton} />
            <View style={styles.subMenuTextSkeleton} />
          </View>
        </View>
      ))}

      {/* Logout */}
      <View style={styles.logoutSkeleton}>
        <View style={{ flex: 1 }}>
          <View style={styles.logoutTextSkeleton} />
          <View style={styles.subMenuTextSkeleton} />
        </View>
      </View>
    </View>
  );
}

const shimmer = ["#e0e0e0", "#f0f0f0", "#e0e0e0"];

const styles = StyleSheet.create({
  container: { paddingHorizontal: 16, paddingBottom: 30, marginTop: 16 },
  headerRow: { flexDirection: "row", alignItems: "center", marginBottom: 20 },
  logoSkeleton: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "#e0e0e0",
    marginRight: 16,
  },
  infoSkeleton: { flex: 1 },
  businessNameSkeleton: { height: 22, width: width * 0.5, borderRadius: 6, backgroundColor: "#e0e0e0", marginBottom: 6 },
  businessUrlSkeleton: { height: 16, width: width * 0.3, borderRadius: 6, backgroundColor: "#e0e0e0" },

  cardSkeleton: {
    backgroundColor: "#fff",
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: "#eee",
    marginBottom: 16,
  },
  cardLabelSkeleton: { height: 14, width: width * 0.3, borderRadius: 6, backgroundColor: "#e0e0e0", marginBottom: 8 },
  linkRowSkeleton: { height: 16, width: width * 0.6, borderRadius: 6, backgroundColor: "#e0e0e0", marginBottom: 8 },
  linkActionsSkeleton: { flexDirection: "row", gap: 10 },
  linkBtnSkeleton: { width: 80, height: 30, borderRadius: 8, backgroundColor: "#e0e0e0" },

  menuItemSkeleton: {
    flexDirection: "row",
    backgroundColor: "#fff",
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#eee",
    alignItems: "center",
    marginBottom: 10,
  },
  menuTextSkeleton: { height: 16, width: width * 0.4, borderRadius: 6, backgroundColor: "#e0e0e0", marginBottom: 4 },
  subMenuTextSkeleton: { height: 12, width: width * 0.25, borderRadius: 6, backgroundColor: "#e0e0e0" },

  logoutSkeleton: {
    flexDirection: "row",
    backgroundColor: "#fff",
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#fee2e2",
    alignItems: "center",
    marginTop: 6,
    gap: 8,
  },
  logoutTextSkeleton: { height: 16, width: width * 0.3, borderRadius: 6, backgroundColor: "#e0e0e0", marginBottom: 4 },
});
