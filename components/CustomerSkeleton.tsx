    import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect, useRef } from "react";
import { Animated, Dimensions, StyleSheet, View } from "react-native";

const { width: screenWidth } = Dimensions.get("window");

export const CustomerSkeleton: React.FC = () => {
  const shimmer = useRef(new Animated.Value(-1)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(shimmer, {
        toValue: 1,
        duration: 1000,
        useNativeDriver: true,
      })
    );
    loop.start();
    return () => loop.stop();
  }, [shimmer]);

  const translateX = shimmer.interpolate({
    inputRange: [-1, 1],
    outputRange: [-screenWidth, screenWidth],
  });

  return (
    <View style={styles.card}>
      <View style={styles.row}>
        {/* Avatar */}
        <View style={styles.avatar} />

        {/* Info column */}
        <View style={styles.infoCol}>
          <View style={styles.nameRow}>
            <View style={[styles.bar, { width: "50%" }]} />
          </View>

          <View style={[styles.bar, { width: "30%", marginTop: 6 }]} />
          <View style={[styles.bar, { width: "40%", marginTop: 4 }]} />

          {/* Chips row */}
          <View style={styles.chipsRow}>
            {Array.from({ length: 4 }).map((_, i) => (
              <View key={i} style={styles.chip} />
            ))}
          </View>
        </View>

        {/* Actions column */}
        <View style={styles.actionCol}>
          <View style={styles.actionBtn} />
          <View style={[styles.actionBtn, { marginTop: 8 }]} />
        </View>
      </View>

      {/* Shimmer overlay */}
      <Animated.View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { transform: [{ translateX }] }]}
      >
        <LinearGradient
          colors={["rgba(255,255,255,0)", "rgba(255,255,255,0.5)", "rgba(255,255,255,0)"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
    </View>
  );
};

export const CustomerSkeletonList: React.FC<{ count?: number }> = ({ count = 6 }) => {
  return (
    <View style={{ paddingHorizontal: 12, paddingBottom: 92 }}>
      {Array.from({ length: count }).map((_, i) => (
        <CustomerSkeleton key={i} />
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    padding: 14,
    marginHorizontal: 8,
    marginVertical: 6,
    backgroundColor: "#fff",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    overflow: "hidden",
    alignItems: "flex-start",
  },
  row: { flexDirection: "row", flex: 1 },

  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: "#e0e0e0", marginRight: 12 },

  infoCol: { flex: 1 },
  nameRow: { flexDirection: "row", alignItems: "center" },
  bar: { height: 12, borderRadius: 6, backgroundColor: "#e0e0e0" },

  chipsRow: { flexDirection: "row", gap: 6, marginTop: 8, flexWrap: "wrap" },
  chip: { width: 60, height: 20, borderRadius: 12, backgroundColor: "#e0e0e0" },

  actionCol: { justifyContent: "center", alignItems: "center", marginLeft: 10 },
  actionBtn: { width: 32, height: 32, borderRadius: 8, backgroundColor: "#e0e0e0" },
});
