// components/KpiGrid.tsx
import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect, useRef } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";

type KpiItem = {
  title: string;
  value: number | string;
  colorFrom?: string; // gradient start
  colorTo?: string;   // gradient end
  icon: React.ReactNode;
  sub?: string;       // optional subtitle eg. “vs. last week”
  trend?: "up" | "down" | "flat"; // optional mini trend
  onPress?: () => void;
};

type Props = {
  items: KpiItem[];
  loading?: boolean;
  columns?: 2 | 3;
  cardWidth: number; // pass the computed width you already have
};

const KpiSkeleton = ({ cardWidth }: { cardWidth: number }) => {
  const shimmer = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(shimmer, { toValue: 1, duration: 1000, useNativeDriver: true }),
        Animated.timing(shimmer, { toValue: 0, duration: 1000, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [shimmer]);

  const opacity = shimmer.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] });

  return (
    <Animated.View style={[styles.card, { width: cardWidth, opacity }]}>
      <View style={[styles.skelIcon, styles.skel]} />
      <View style={{ height: 10 }} />
      <View style={[styles.skelLine, styles.skel, { width: "60%" }]} />
      <View style={{ height: 6 }} />
      <View style={[styles.skelLine, styles.skel, { width: "40%", height: 22 }]} />
      <View style={{ height: 6 }} />
      <View style={[styles.skelLine, styles.skel, { width: "50%" }]} />
    </Animated.View>
  );
};

const KpiGrid: React.FC<Props> = ({ items, loading, columns = 2, cardWidth }) => {
  // fallback gradients if none passed
  const palette = [
    ["#FFE7EA", "#FFD5DA"],
    ["#E9F7EE", "#D7F1E3"],
    ["#EFE6FF", "#E4D8FF"],
    ["#E7F0FF", "#D5E6FF"],
  ];

  const rows = Math.ceil(items.length / columns);

  return (
    <View style={styles.grid}>
      {Array.from({ length: rows }).map((_, r) => (
        <View key={r} style={styles.row}>
          {items.slice(r * columns, r * columns + columns).map((item, idx) => {
            const [from, to] = item.colorFrom && item.colorTo
              ? [item.colorFrom, item.colorTo]
              : palette[(r * columns + idx) % palette.length];

            if (loading) return <KpiSkeleton key={idx} cardWidth={cardWidth} />;

            const trendColor =
              item.trend === "up" ? "#059669" :
                item.trend === "down" ? "#DC2626" :
                  "#6B7280";

            const trendArrow =
              item.trend === "up" ? "↑" :
                item.trend === "down" ? "↓" : "–";

            return (
              <Pressable
                key={idx}
                onPress={item.onPress}
                android_ripple={{ color: "rgba(0,0,0,0.06)" }}
                style={{ borderRadius: 16, overflow: "hidden", width: cardWidth, marginRight: idx % columns === 0 ? 10 : 0 }}
              >
                <LinearGradient
                  colors={[from, to]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={[styles.card]}
                >
                  <View style={{ flexDirection: 'row' }}>
                    <View style={styles.iconWrap}>{item.icon}</View>
                    <Text style={[styles.value,{marginLeft:16}]} numberOfLines={1}>
                      {formatValue(item.value)}
                    </Text>
                  </View>

                  <Text style={styles.title} numberOfLines={1}>{item.title}</Text>

                  {(item.sub || item.trend) && (
                    <View style={styles.subRow}>
                      {item.trend && (
                        <Text style={[styles.trend, { color: trendColor }]}>{trendArrow}</Text>
                      )}
                      {!!item.sub && (
                        <Text style={styles.sub} numberOfLines={1}>{item.sub}</Text>
                      )}
                    </View>
                  )}
                </LinearGradient>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
};

export default KpiGrid;

const styles = StyleSheet.create({
  grid: { marginTop: 8 },
  row: { flexDirection: "row", marginBottom: 12 },
  card: {
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.04)",
  },
  iconWrap: {
    width: 36, height: 36, borderRadius: 10,
    backgroundColor: "rgba(255,255,255,0.8)",
    alignItems: "center", justifyContent: "center",
    marginBottom: 8,
  },
  title: { fontSize: 12, color: "#374151", fontWeight: "600" },
  value: { fontSize: 22, fontWeight: "800", color: "#111827", marginTop: 2 },
  subRow: { flexDirection: "row", alignItems: "center", marginTop: 4 },
  trend: { fontSize: 12, marginRight: 6, fontWeight: "700" },
  sub: { fontSize: 12, color: "#4B5563", flexShrink: 1 },

  // skeleton
  skel: { backgroundColor: "rgba(0,0,0,0.06)", borderRadius: 8 },
  skelIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: "rgba(0,0,0,0.06)" },
  skelLine: { height: 14 },
});

// small helper: compact money, leave plain numbers as-is
function formatValue(v: number | string) {
  if (typeof v === "string") return v;
  if (Number.isFinite(v)) {
    if (v >= 1_000_000) return `₹${(v / 1_000_000).toFixed(1)}M`;
    if (v >= 1_000) return `₹${(v / 1_000).toFixed(1)}k`;
    return `₹${v}`;
  }
  return String(v ?? "");
}
