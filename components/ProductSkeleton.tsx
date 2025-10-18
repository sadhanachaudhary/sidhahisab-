import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect, useRef } from "react";
import { Animated, Dimensions, StyleSheet, View } from "react-native";

const { width: screenWidth } = Dimensions.get("window");

/**
 * Reusable shimmer skeleton for product card placeholders.
 * You can customize height/shape as needed.
 */
export const ProductSkeleton: React.FC = () => {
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
      {/* Content skeleton layout */}
      <View style={styles.row}>
        <View style={styles.imagePlaceholder} />
        <View style={{ flex: 1 }}>
          <View style={[styles.bar, { width: "60%" }]} />
          <View style={[styles.bar, { width: "40%" }]} />
          <View style={[styles.bar, { width: "30%" }]} />
          <View style={[styles.bar, { width: "50%", marginTop: 12 }]} />
        </View>
        <View style={styles.actionPlaceholder} />
      </View>

      {/* shimmer overlay */}
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          {
            transform: [{ translateX }],
          },
        ]}
      >
        <LinearGradient
          colors={[
            "rgba(255,255,255,0)",
            "rgba(255,255,255,0.5)",
            "rgba(255,255,255,0)",
          ]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
    </View>
  );
};

/** Wrapper to render a list of skeletons */
export const SkeletonList: React.FC<{ count?: number }> = ({ count = 6 }) => {
  return (
    <View style={{ paddingHorizontal: 16 }}>
      {Array.from({ length: count }).map((_, i) => (
        <ProductSkeleton key={i} />
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    overflow: "hidden",
  },
  row: { flexDirection: "row", alignItems: "flex-start" },
  imagePlaceholder: {
    width: 60,
    height: 60,
    borderRadius: 12,
    backgroundColor: "#f0f0f0",
    marginRight: 12,
  },
  actionPlaceholder: {
    width: 40,
    height: 40,
    borderRadius: 8,
    backgroundColor: "#f0f0f0",
    marginLeft: 8,
  },
  bar: {
    height: 12,
    borderRadius: 6,
    backgroundColor: "#f0f0f0",
    marginBottom: 6,
  },
});
