// screens/Products.tsx
import { SkeletonList } from "@/components/ProductSkeleton";
import RnText from "@/components/RnText";
import { Colors } from "@/constants/Colors";
import { useProducts } from "@/context/ProductsContext";
import { hp, wp } from "@/utils/Dimensions";
import { getSafeKey } from "@/utils/key";
import { Entypo, Ionicons, MaterialIcons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useRef, useState } from "react";
import {
  Alert,
  FlatList,
  Image,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View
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
  const [localSearch, setLocalSearch] = useState(contextSearch || "");
  const [searching, setSearching] = useState(false);
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flatListRef = useRef<FlatList<any>>(null);
  const scrollOffset = useRef(0);

  const searchRef = useRef<string>(localSearch);
  searchRef.current = localSearch;

  const onSearchChange = (text: string) => {
    setLocalSearch(text);

    if (debounceTimer.current) clearTimeout(debounceTimer.current);

    debounceTimer.current = setTimeout(async () => {
      setSearching(true);
      setSearch(text);
      await fetchProducts(1, text);
      setSearching(false);
    }, 600);
  };
  const { refreshed } = useLocalSearchParams();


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
                  params: { mode: "edit", productId: String(item.Product_Id), from: "products" },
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
      <View style={styles.searchContainer}>
        {localSearch.length > 0 ? (
          <TouchableOpacity
            onPress={() => onSearchChange("")}
            style={styles.searchIcon}
          >
            <Ionicons name="arrow-back" size={20} color={Colors.light.primary} />
          </TouchableOpacity>
        ) : (
          <Ionicons name="search" size={18} color="#94a3b8" style={styles.searchIcon} />
        )}
        <TextInput
          placeholder="Search products..."
          style={styles.searchInput}
          value={localSearch}
          onChangeText={onSearchChange}
          placeholderTextColor="#94a3b8"
        />
        {localSearch.length > 0 && (
          <TouchableOpacity
            onPress={() => onSearchChange("")}
            style={styles.clearButton}
          >
            <Ionicons name="close-circle" size={18} color="#94a3b8" />
          </TouchableOpacity>
        )}
      </View>
      {searching && (
        <View style={{ paddingVertical: 10 }}>
          <SkeletonList count={10} />
        </View>
      )}


      {/* List */}
      {showSkeleton ? (
        <SkeletonList count={6} />
      ) : (
        // <>
          <FlatList
            ref={flatListRef}
            data={listData}
            onScroll={(event) => {
              scrollOffset.current = event.nativeEvent.contentOffset.y;
            }}
            scrollEventThrottle={16}
            keyExtractor={(item, index) => getSafeKey(item.Product_Id, index)}
            renderItem={renderItem}
            ListEmptyComponent={
              <View style={styles.emptyRow}>
                <MaterialIcons name="search-off" size={48} color="#cbd5e1" />
                <RnText style={styles.emptyTitle}>No products found</RnText>
                <RnText style={styles.emptyText}>Try adjusting your search query</RnText>
                {localSearch.length > 0 && (
                  <TouchableOpacity 
                    onPress={() => onSearchChange("")}
                    style={styles.clearSearchBtn}
                  >
                    <RnText style={styles.clearSearchText}>Clear Search</RnText>
                  </TouchableOpacity>
                )}
              </View>
            }
            contentContainerStyle={styles.listContainer}
            onEndReachedThreshold={0.5}
            onEndReached={() => {
              if (!loading && currentPage < pageCount) {
                fetchProducts(currentPage + 1, localSearch);
              }
            }}
            ListFooterComponent={
              loading && currentPage < pageCount ? (
                <View style={{ paddingVertical: 20 }}>
                  <SkeletonList count={2} />
                </View>
              ) : null
            }
          />

          // <View style={styles.floatingButton1} >
          //   <RnText style={{ fontSize: 12, marginTop: 0, color: "white" }}>
          //     Page {currentPage} of {pageCount ?? "?"}
          //   </RnText>
          // </View>
        // </>
      )}
    </View>
  );
}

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
  metaText: { fontSize: 12, color: "#64748b", maxWidth: "88%" },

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

  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
  },
  searchIcon: {
    position: "absolute",
    left: 28,
    zIndex: 1,
  },
  clearButton: {
    padding: 4,
    position: "absolute",
    right: 28,
    zIndex: 1,
  },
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
    paddingHorizontal: 38,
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
  floatingButton1: {
    position: "absolute",
    bottom: 25,
    left: 24,
    backgroundColor: Colors.light.primary,
    width: 120,
    height: 30,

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
  emptyRow: { alignItems: "center", marginTop: 60, paddingHorizontal: 20 },
  emptyTitle: { color: "#64748b", fontSize: 16, fontWeight: "700", marginTop: 12 },
  emptyText: { color: "#94a3b8", fontSize: 14, textAlign: "center", marginTop: 4 },
  clearSearchBtn: {
    marginTop: 20,
    backgroundColor: Colors.light.primary,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  clearSearchText: { color: "#fff", fontWeight: "700" },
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
  // pageBtn: {
  //   paddingHorizontal: 12,
  //   paddingVertical: 8,
  //   backgroundColor: "#f1f5f9",
  //   borderRadius: 8,
  //   borderWidth: 1,
  //   borderColor: "#e5e7eb",
  // },
  paginationContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    marginBottom: 12,
    flexWrap: "wrap",
  },

  pageBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: "#f1f5f9",
    borderRadius: 8,
    marginHorizontal: 3,
    borderWidth: 1,
    borderColor: "#e5e7eb",
  },

  pageBtnDisabled: {
    opacity: 0.5,
  },

  pageBtnText: {
    fontWeight: "700",
    color: "#0f172a",
    fontSize: 14,
  },

  pageNumber: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    marginHorizontal: 2,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    backgroundColor: "#fff",
  },

  pageNumberActive: {
    backgroundColor: Colors.light.primary,
    borderColor: Colors.light.primary,
  },

  pageNumberText: {
    fontSize: 14,
    color: "#0f172a",
    fontWeight: "700",
  },

  pageNumberTextActive: {
    color: "#fff",
  },

  dots: {
    marginHorizontal: 4,
    color: "#94a3b8",
    fontSize: 16,
    fontWeight: "600",
  },

  // pageBtnDisabled: { opacity: 0.5 },
  // pageBtnText: { fontWeight: "700", color: "#0f172a" },
});
