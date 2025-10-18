// screens/Products.tsx
import { SkeletonList } from "@/components/ProductSkeleton";
import RnText from "@/components/RnText";
import { Colors } from "@/constants/Colors";
import { useProducts } from "@/context/ProductsContext";
import { hp, wp } from "@/utils/Dimensions";
import { Entypo, MaterialIcons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import { useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
  Alert,
  FlatList,
  Image,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

/* -------------------- types (local/for typings) ------------------- */
type APIProduct = {
  Product_Id: number;
  Product_Name: string;
  Product_Price?: number | null;
  Product_Description?: string | null;
  Product_IsActive?: boolean | null;
  HSNCode?: string | null;
  UnitName?: string | null;
  Inventory_Quantity?: number | null;
  ImagePath?: string | null;
  Category_Name?: string | null;
};

/* ------------------ component ------------------ */
export default function Products() {
  const router = useRouter();

  const {
    products,
    loading,
    loadingInitial,
    page: currentPage,
    pageCount,
    rowCount,
    pageSize,
    search: contextSearch,
    setSearch,
    fetchProducts,
    deleteProduct,
    refreshIfEmpty,
    forceRefresh,
  } = useProducts();

  // local search text (debounced before firing server fetch)
  const [localSearch, setLocalSearch] = useState<string>(contextSearch || "");
  const searchRef = useRef<string>(localSearch);
  searchRef.current = localSearch;

  // ensure provider loads initial data if empty on focus, and fetch first page
  useFocusEffect(
    React.useCallback(() => {
      (async () => {
        await refreshIfEmpty();
        // fetch page 1 with current search
        await fetchProducts(1, localSearch);
      })();
    }, [refreshIfEmpty, fetchProducts, localSearch])
  );

  // debounce search input -> call server
  useEffect(() => {
    const t = setTimeout(() => {
      // update context search (optional) and fetch page 1
      setSearch(localSearch);
      fetchProducts(1, localSearch);
    }, 250);
    return () => clearTimeout(t);
  }, [localSearch, fetchProducts, setSearch]);

  const onSearchChange = (text: string) => {
    setLocalSearch(text);
  };

  const handleDelete = async (item: APIProduct) => {
    Alert.alert("Delete Product", `Delete "${item.Product_Name}"?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            await deleteProduct(item.Product_Id);
            // deleteProduct implementation in context refetches current page
          } catch (err) {
            console.error("deleteProduct error", err);
            Alert.alert("Error", "Could not delete product");
          }
        },
      },
    ]);
  };

  const renderItem = ({ item }: { item: APIProduct }) => {
    const fallbackImg = "https://www.sidhahisab.com/assets/images/productdummy.png";
    const img = item.ImagePath && item.ImagePath.length > 0 ? item.ImagePath : fallbackImg;

    return (
      <View style={styles.card}>
        <View style={styles.topRow}>
          <Image source={{ uri: img }} style={styles.image} />

          <View style={styles.midCol}>
            <RnText style={styles.productName} numberOfLines={1}>
              {item.Product_Name}
            </RnText>
            {!!item.Category_Name && (
              <RnText style={styles.category} numberOfLines={1}>
                {item.Category_Name}
              </RnText>
            )}
            {!!item.Product_Description && item.Product_Description !== "null" && (
              <RnText style={styles.productDesc} numberOfLines={2}>
                {item.Product_Description}
              </RnText>
            )}

            <View style={styles.priceRow}>
              <RnText style={styles.priceText}>₹ {item.Product_Price ?? 0}</RnText>
              {item.Product_IsActive !== null && item.Product_IsActive !== undefined && (
                <View
                  style={[
                    styles.badge,
                    { backgroundColor: item.Product_IsActive ? "#e8f7ef" : "#f3f4f6" },
                  ]}
                >
                  <RnText
                    style={[
                      styles.badgeText,
                      { color: item.Product_IsActive ? "#10b981" : "#64748b" },
                    ]}
                  >
                    {item.Product_IsActive ? "Active" : "Inactive"}
                  </RnText>
                </View>
              )}
            </View>
          </View>

          <View style={styles.actionsCol}>
            <TouchableOpacity
              onPress={() =>
                router.push({
                  pathname: "/products/AddProductFormScreen",
                  params: { mode: "edit", productId: String(item.Product_Id) },
                })
              }
              style={styles.iconButton}
              activeOpacity={0.8}
            >
              <MaterialIcons name="edit" size={18} color={Colors.light.primary} />
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => handleDelete(item)}
              style={[styles.iconButton, { marginTop: 8 }]}
              activeOpacity={0.8}
            >
              <MaterialIcons name="delete" size={18} color="#ef4444" />
            </TouchableOpacity>
          </View>
        </View>

        <View style={[styles.bottomRow, { width: "100%" }]}>
          <View style={styles.chip}>
            <RnText style={styles.chipLabel}>HSN : </RnText>
            <RnText style={styles.chipValue}>{item.HSNCode || "—"}</RnText>
          </View>

          <View style={styles.chip}>
            <RnText style={styles.chipLabel}>Unit : </RnText>
            <RnText style={styles.chipValue}>{item.UnitName || "—"}</RnText>
          </View>

          <View style={styles.chip}>
            <RnText style={styles.chipLabel}>Qty : </RnText>
            <RnText style={styles.chipValue}>{item.Inventory_Quantity ?? 0}</RnText>
          </View>
        </View>
      </View>
    );
  };

  const showSkeleton = loadingInitial && (!products || products.length === 0);
  const listData = products ?? [];

  return (
    <View style={{ flex: 1, backgroundColor: Colors.light.background }}>
      {/* Floating Add */}
      <TouchableOpacity
        style={styles.floatingButton}
        onPress={() => router.push("/products/AddProductFormScreen")}
      >
        <Entypo name="plus" size={24} color="#fff" />
      </TouchableOpacity>

      {/* Search */}
      <View style={[styles.topBar, { paddingHorizontal: 16 }]}>
        <TextInput
          placeholder="Search by Product or Category"
          style={styles.searchInput}
          value={localSearch}
          onChangeText={onSearchChange}
        />
      </View>

      {/* List */}
      {showSkeleton ? (
        <SkeletonList count={6} />
      ) : (
        <>
          <FlatList
            data={listData}
            keyExtractor={(item) => String(item.Product_Id)}
            renderItem={renderItem}
            ListEmptyComponent={
              <View style={styles.emptyRow}>
                <RnText style={styles.emptyText}>No products found</RnText>
              </View>
            }
            contentContainerStyle={styles.listContainer}
          />

          {/* Pagination footer (server-driven) */}
          <View style={styles.pagination}>
            <RnText style={styles.pageMeta}>
              Page {currentPage} of {pageCount} · {rowCount} products
            </RnText>
            <View style={{ flexDirection: "row" }}>
              <TouchableOpacity
                disabled={currentPage <= 1 || loading}
                onPress={() => fetchProducts(Math.max(1, currentPage - 1), localSearch)}
                style={[styles.pageBtn, (currentPage <= 1 || loading) && styles.pageBtnDisabled]}
              >
                <RnText style={styles.pageBtnText}>Prev</RnText>
              </TouchableOpacity>
              <View style={{ width: 8 }} />
              <TouchableOpacity
                disabled={currentPage >= pageCount || loading}
                onPress={() => fetchProducts(Math.min(pageCount, currentPage + 1), localSearch)}
                style={[styles.pageBtn, (currentPage >= pageCount || loading) && styles.pageBtnDisabled]}
              >
                <RnText style={styles.pageBtnText}>Next</RnText>
              </TouchableOpacity>
            </View>
          </View>
        </>
      )}
    </View>
  );
}

/* ---------------- styles (reused + slight tweaks) ---------------- */
const styles = StyleSheet.create({
  listContainer: {
    paddingHorizontal: wp(3),
    paddingBottom: hp(5),
  },

  card: {
    backgroundColor: "#fff",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    padding: 14,
    marginHorizontal: 10,
    marginBottom: 14,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 5,
    elevation: 2,
  },
  topRow: { flexDirection: "row", alignItems: "flex-start" },
  image: {
    width: 60,
    height: 60,
    borderRadius: 12,
    resizeMode: "cover",
    marginRight: 12,
    backgroundColor: "#f3f4f6",
  },

  midCol: { flex: 1, minHeight: 68 },
  productName: { color: Colors.light.primary, fontWeight: "800", fontSize: 16 },
  category: { color: "#64748b", fontWeight: "600", fontSize: 12, marginTop: 2 },
  productDesc: { fontSize: 13, color: "#4B5563", marginTop: 2 },

  priceRow: {
    marginTop: 8,
    flexDirection: "row",
    alignItems: "center",
  },
  priceText: { fontSize: 16, fontWeight: "800", color: Colors.light.primary },

  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  badgeText: { fontSize: 11, fontWeight: "700" },

  actionsCol: { marginLeft: 8, alignItems: "flex-end" },
  iconButton: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: "#f3f4f6",
  },

  bottomRow: {
    marginTop: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexWrap: "wrap",
  },

  chip: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 5,
    paddingHorizontal: 10,
    backgroundColor: "#f8fafc",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e5e7eb",
  },
  chipLabel: {
    fontSize: 11,
    color: "#6b7280",
    marginRight: 4,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  chipValue: { fontSize: 12, color: "#111827", fontWeight: "600" },

  // Header & Search
  topBar: {
    flexDirection: "row",
    flexWrap: "wrap",
    padding: 12,
    alignItems: "center",
  },
  searchInput: {
    flex: 1,
    height: 42,
    borderWidth: 1,
    borderColor: "#d1d5db",
    borderRadius: 12,
    paddingHorizontal: 14,
    backgroundColor: "#f9fafb",
    fontSize: 14,
    color: "#111827",
    shadowColor: "#000",
    shadowOpacity: 0.03,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
    elevation: 1,
  },

  // Floating +
  floatingButton: {
    position: "absolute",
    bottom: 16,
    right: 24,
    backgroundColor: Colors.light.primary,
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 6,
    zIndex: 10,
  },

  // Empty
  emptyRow: { alignItems: "center", marginTop: 20 },
  emptyText: { color: "#999", fontSize: 14, fontStyle: "italic" },
  // Pagination
  pagination: {
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 0,
    marginRight: 77,
  },
  pageMeta: { color: "#475569", fontSize: 12 },
  pageBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: "#f1f5f9",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#e5e7eb",
  },
  pageBtnDisabled: { opacity: 0.5 },
  pageBtnText: { fontWeight: "700", color: "#0f172a" },
});
