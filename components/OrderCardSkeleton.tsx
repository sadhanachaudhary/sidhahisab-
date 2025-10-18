import React from "react";
import { StyleSheet, View } from "react-native";

export default function OrderCardSkeleton() {
  return (
    <View style={styles.card}>
      {/* Row 1 */}
      <View style={styles.rowTop}>
        <View style={styles.textSkeleton} />
        <View style={[styles.chipSkeleton,{marginLeft:8}]} />
      </View>

      {/* Row 2 */}
      <View style={styles.metaRow}>
        <View style={styles.chipSkeletonSmall} />
        <View style={styles.textSkeletonSmall} />
        <View style={styles.textSkeletonSmall} />
      </View>

      {/* Row 3 */}
      <View style={styles.actionRow}>
        <View style={styles.actionSkeleton} />
        <View style={styles.actionSkeleton} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#fff",
    marginHorizontal: 10,
    marginBottom: 12,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#eee",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 2,
  },
  rowTop: { flexDirection: "row", justifyContent: "space-between", marginBottom: 8 },
  metaRow: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginBottom: 8 },
  actionRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 6 },

  textSkeleton: {
    height: 20,
    flex: 1,
    borderRadius: 6,
    backgroundColor: "#e5e7eb",
  },
  chipSkeleton: { width: 60, height: 20, borderRadius: 10, backgroundColor: "#e5e7eb" },
  chipSkeletonSmall: { width: 50, height: 16, borderRadius: 8, backgroundColor: "#e5e7eb" },
  textSkeletonSmall: { width: 40, height: 16, borderRadius: 6, backgroundColor: "#e5e7eb" },
  actionSkeleton: { width: 80, height: 30, borderRadius: 12, backgroundColor: "#e5e7eb" },
});
