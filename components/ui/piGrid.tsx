// components/KpiGrid.tsx
import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect, useRef } from "react";
import {
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
  ViewStyle,
  AccessibilityRole,
} from "react-native";

type KpiItem = {
  title: string;
  value: number | string;
  colorFrom?: string; // gradient start
  colorTo?: string; // gradient end
  icon?: React.ReactNode;
  sub?: string; // optional subtitle eg. “vs. last week”
  trend?: "up" | "down" | "flat"; // optional mini trend
  onPress?: () => void;
};

type Props = {
  items: KpiItem[];
  loading?: boolean;
  columns?: 2 | 3;
  cardWidth: number; // pass the computed width you already have
  containerStyle?: ViewStyle;
};

const DEFAULT_PALETTE = [
  ["#FFE7EA", "#FFD5DA"],
  ["#E9F7EE", "#D7F1E3"],
  ["#EFE6FF", "#E4D8FF"],
  ["#E7F0FF", "#D5E6FF"],
];

const KpiSkeleton = ({ cardWidth }: { cardWidth: number }) => {
  const shimmer = useRef(new Animated.Value(-1)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(shimmer, {
        toValue: 1,
        duration: 1100,
        useNativeDriver: true,
      })
    );
    loop.start();
    return () => loop.stop();
  }, [shimmer]);

  // shimmer translate across the card
  const translateX = shimmer.interpolate({
    inputRange: [-1, 1],
    outputRange: [-cardWidth, cardWidth],
  });

  return (
    <View style={[styles.card, styles.cardSkeleton, { width: cardWidth }]}>
      <View style={styles.skelTop}>
        <View style={styles.skelIcon} />
        <View style={{ flex: 1, marginLeft: 12 }}>
          <View style={[styles.skelLine, { width: "55%" }]} />
          <View style={{ height: 8 }} />
          <View style={[styles.skelLine, { width: "35%", height: 18 }]} />
        </View>
      </View>

      <View style={{ height: 14 }} />
      <View style={[styles.skelLine, { width: "70%" }]} />

      {/* shimmer overlay */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.shimmer,
          {
            transform: [{ translateX }],
            width: cardWidth * 0.6,
          },
        ]}
      />
    </View>
  );
};

const TrendPill: React.FC<{ trend?: KpiItem["trend"] }> = ({ trend }) => {
  if (!trend) return null;
  const mapping = {
    up: { label: "↑", color: "#065F46", bg: "rgba(5,150,105,0.12)" },
    down: { label: "↓", color: "#991B1B", bg: "rgba(220,38,38,0.08)" },
    flat: { label: "–", color: "#374151", bg: "rgba(55,65,81,0.06)" },
  } as const;
  const m = mapping[trend];
  return (
    <View style={[styles.trendPill, { backgroundColor: m.bg }]}>
      <Text style={[styles.trendPillText, { color: m.color }]}>{m.label}</Text>
    </View>
  );
};

const KpiGrid: React.FC<Props> = ({
  items,
  loading,
  columns = 2,
  cardWidth,
  containerStyle,
}) => {
  const rows = Math.ceil(items.length / columns);

  return (
    <View style={[styles.grid, containerStyle]}>
      {Array.from({ length: rows }).map((_, r) => (
        <View key={`row-${r}`} style={[styles.row, { gap: 12 }]}>
          {items
            .slice(r * columns, r * columns + columns)
            .map((item, idx) => {
              const globalIndex = r * columns + idx;
              const [from, to] =
                (item.colorFrom && item.colorTo && [item.colorFrom, item.colorTo]) ||
                DEFAULT_PALETTE[globalIndex % DEFAULT_PALETTE.length];

              if (loading) return <KpiSkeleton key={`skel-${globalIndex}`} cardWidth={cardWidth} />;

              // trend color for text (keeps main typography neutral)
              const trendColor =
                item.trend === "up" ? "#059669" : item.trend === "down" ? "#DC2626" : "#6B7280";

              // accessible key
              const key = item.title ? `${item.title}-${globalIndex}` : `kpi-${globalIndex}`;

              // Press animation (scale)
              const scale = useRef(new Animated.Value(1)).current;
              const onPressIn = () => Animated.spring(scale, { toValue: 0.98, useNativeDriver: true }).start();
              const onPressOut = () => Animated.spring(scale, { toValue: 1, useNativeDriver: true }).start();

              const accessibilityLabel = `${item.title}: ${formatValue(item.value)}${item.sub ? `, ${item.sub}` : ""}`;

              return (
                <Animated.View
                  key={key}
                  style={{ transform: [{ scale }], width: cardWidth }}
                >
                  <Pressable
                    onPress={item.onPress}
                    onPressIn={onPressIn}
                    onPressOut={onPressOut}
                    android_ripple={{ color: "rgba(0,0,0,0.06)" }}
                    accessibilityRole={"button" as AccessibilityRole}
                    accessibilityLabel={accessibilityLabel}
                  >
                    <LinearGradient
                      colors={[from, to]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={[styles.card, styles.cardElevated]}
                    >
                      <View style={styles.headerRow}>
                        <View style={styles.leftHeader}>
                          <View style={styles.iconWrap}>{item.icon}</View>
                          <View style={{ marginLeft: 12, flex: 1 }}>
                            <Text style={styles.title} numberOfLines={1}>
                              {item.title}
                            </Text>
                            <Text style={styles.sub} numberOfLines={1}>
                              {item.sub ?? ""}
                            </Text>
                          </View>
                        </View>

                        <View style={styles.rightHeader}>
                          <TrendPill trend={item.trend} />
                        </View>
                      </View>

                      <View style={styles.valueRow}>
                        <Text style={styles.value} numberOfLines={1}>
                          {formatValue(item.value)}
                        </Text>

                        {/* sparkline placeholder — replace with a real sparkline component if available */}
                        <View style={styles.sparklinePlaceholder}>
                          <View style={styles.sparklineBar} />
                          <View style={[styles.sparklineBar, { width: "65%", height: 6 }]} />
                          <View style={[styles.sparklineBar, { width: "90%", height: 6 }]} />
                        </View>
                      </View>
                    </LinearGradient>
                  </Pressable>
                </Animated.View>
              );
            })}
          {/* if last row has fewer items, leave equal spacing by adding invisible filler */}
          {items.slice(r * columns, r * columns + columns).length < columns &&
            Array.from({ length: columns - items.slice(r * columns, r * columns + columns).length }).map(
              (_, fillerIdx) => <View key={`filler-${r}-${fillerIdx}`} style={{ width: cardWidth }} />
            )}
        </View>
      ))}
    </View>
  );
};

export default KpiGrid;

const styles = StyleSheet.create({
  grid: { marginTop: 8 },
  row: { flexDirection: "row", marginBottom: 12, alignItems: "flex-start" },

  card: {
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.04)",
    minHeight: 96,
    justifyContent: "space-between",
  },
  cardElevated: {
    // subtle shadow for iOS / Android
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 12,
    elevation: 3,
  },

  headerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  leftHeader: { flexDirection: "row", alignItems: "center", flex: 1 },
  rightHeader: { marginLeft: 8 },

  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: "rgba(255,255,255,0.9)",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },

  title: { fontSize: 13, color: "#374151", fontWeight: "700" },
  sub: { fontSize: 12, color: "#6B7280", marginTop: 2 },

  valueRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 8 },
  value: { fontSize: 18, fontWeight: "900", color: "#0F172A", maxWidth: "62%" },

  trendPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
  },
  trendPillText: { fontSize: 12, fontWeight: "800" },

  sparklinePlaceholder: {
    width: 70,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  sparklineBar: {
    height: 4,
    width: "45%",
    backgroundColor: "rgba(15,23,42,0.06)",
    borderRadius: 20,
    marginVertical: 3,
  },

  // skeleton
  cardSkeleton: {
    backgroundColor: "rgba(255,255,255,0.6)",
    overflow: "hidden",
    position: "relative",
  },
  skelTop: { flexDirection: "row", alignItems: "center" },
  skelIcon: { width: 40, height: 40, borderRadius: 10, backgroundColor: "rgba(0,0,0,0.06)" },
  skelLine: { height: 12, backgroundColor: "rgba(0,0,0,0.06)", borderRadius: 6 },

  shimmer: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    opacity: 0.12,
    backgroundColor: "#FFFFFF",
    transform: [{ rotate: "15deg" }],
  },
});

// small helper: compact money, leave plain numbers as-is
function formatValue(v: number | string) {
  if (typeof v === "string") return v;
  if (Number.isFinite(v)) {
    const abs = Math.abs(v);
    const sign = v < 0 ? "-" : "";
    if (abs >= 1_000_000) return `${sign}₹${(abs / 1_000_000).toFixed(1)}M`;
    if (abs >= 1_000) return `${sign}₹${(abs / 1_000).toFixed(1)}k`;
    return `${sign}₹${abs}`;
  }
  return String(v ?? "");
}
