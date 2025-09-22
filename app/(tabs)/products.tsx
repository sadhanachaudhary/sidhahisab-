import RnText from "@/components/RnText";
import { Colors } from "@/constants/Colors";
import inventoryService from "@/services/inventoryService";
import { forceLogout } from "@/services/logoutHelper";
import { getSelectedTenant, getUserId } from "@/services/TenantService";
import { hp, wp } from "@/utils/Dimensions";
import { Entypo, MaterialIcons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import { useRouter } from "expo-router";
import React, { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Modal,
  Pressable,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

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

type PagedResponse<T> = {
  results: T[];
  currentPage: number;
  pageCount: number;
  pageSize: number;
  rowCount: number;
};

export default function Products() {
  const router = useRouter();

  const featureActions = [
    { title: "Add New Product", icon: "add-shopping-cart" },
    { title: "Download bar code", icon: "receipt" },
    { title: "Import Products", icon: "upload" },
  ];

  const [modalVisible, setModalVisible] = useState(false);
  const [search, setSearch] = useState("");

  const [products, setProducts] = useState<APIProduct[]>([]);
  const [loading, setLoading] = useState(false);

  // pagination
  const [page, setPage] = useState(1);
  const [pageCount, setPageCount] = useState(1);
  const [rowCount, setRowCount] = useState(0);
  const pageSize = 10;

  const fetchProducts = useCallback(async (pageNum: number) => {
    try {
      setLoading(true);
      const tenantId = await getSelectedTenant();
      console.log(tenantId.TenantID);
      const filterData = {
        columns: "*",
        pageNumber: pageNum,
        pageSize,
        sortData: "Product_Name desc",
        searchParams: "[]",
        tableName: "",
        sortBy: "ASC",
        qID: 0,
      };
      const response = await inventoryService.getProducts(filterData, tenantId.TenantID);
      const data: PagedResponse<APIProduct> = response?.data ?? {
        results: [],
        currentPage: pageNum,
        pageCount: 1,
        pageSize,
        rowCount: 0,
      };

      setProducts(data.results ?? []);
      setPage(data.currentPage ?? pageNum);
      setPageCount(data.pageCount ?? 1);
      setRowCount(data.rowCount ?? (data.results?.length ?? 0));
    } catch (error) {
      await forceLogout();
      console.error("Error fetching products:", error);
      // Alert.alert("Error", "Failed to load products");
      throw new Error("Failed to fetch products");

    } finally {
      setLoading(false);
    }
  }, []);



  useFocusEffect(
    React.useCallback(() => {
      fetchProducts(1);
    }, [fetchProducts])
  );

  // search in current page results
  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) => {
      const name = (p.Product_Name ?? "").toLowerCase();
      const cat = (p.Category_Name ?? "").toLowerCase();
      return name.includes(q) || cat.includes(q);
    });
  }, [products, search]);

  // Reusable Button
  function ActionButton({
    title,
    onPress,
    type = "primary",
  }: {
    title: string;
    onPress?: () => void;
    type?: "primary" | "success";
  }) {
    return (
      <TouchableOpacity
        style={[styles.btn, type === "success" && styles.addBtn]}
        onPress={onPress}
      >
        <RnText style={styles.btnText}>{title}</RnText>
      </TouchableOpacity>
    );
  }

  // Item card
  const renderItem = ({ item }: { item: APIProduct }) => {
    const fallbackImg =
      "https://www.sidhahisab.com/assets/images/productdummy.png";
    // If you have a CDN path for ImagePath, prepend it here
    const img = item.ImagePath ? fallbackImg /* replace with `${CDN}/${item.ImagePath}` */ : fallbackImg;

    return (
      <View style={styles.card}>
        {/* TOP: Image + content + actions */}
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
              <RnText style={styles.priceText}>
                ₹ {item.Product_Price ?? 0}
              </RnText>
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
              onPress={() =>
                Alert.alert(
                  "Delete Product",
                  `Are you sure you want to delete "${item.Product_Name}"?`,
                  [
                    { text: "Cancel", style: "cancel" },
                    {
                      text: "Delete",
                      style: "destructive",
                      onPress: async () => {
                        try {
                          const tenantId = await getSelectedTenant();
                          console.log(tenantId.TenantID);
                          await inventoryService.deleteProduct(String(item.Product_Id), tenantId.TenantID);
                          setProducts((prev) =>
                            prev.filter((p) => p.Product_Id !== item.Product_Id)
                          );
                        } catch (error) {
                          console.error("Error deleting product:", error);
                          Alert.alert("Error", "Could not delete product");
                        }
                      },
                    },
                  ]
                )
              }
              style={[styles.iconButton, { marginTop: 8 }]}
              activeOpacity={0.8}
            >
              <MaterialIcons name="delete" size={18} color="#ef4444" />
            </TouchableOpacity>
          </View>
        </View>

        {/* BOTTOM: chips */}
        <View style={[styles.bottomRow, { width: '100%' }]}>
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

  return (
    <View style={{ flex: 1, backgroundColor: Colors.light.background }}>
      {/* Floating Add */}
      <TouchableOpacity
        style={styles.floatingButton}
        onPress={() => setModalVisible(true)}
      >
        <Entypo name="plus" size={24} color="#fff" />
      </TouchableOpacity>

      {/* Header */}
      {/* <View style={{ paddingHorizontal: 16 }}>
        <AppHeader />
      </View> */}

      {/* Search */}
      <View style={[styles.topBar, { paddingHorizontal: 16 }]}>
        <TextInput
          placeholder="Search by Product or Category"
          style={styles.searchInput}
          value={search}
          onChangeText={setSearch}
        />
      </View>

      {/* Modal */}
      <Modal visible={modalVisible} animationType="slide" transparent>
        <Pressable onPress={() => setModalVisible(false)} style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            {featureActions.map((action, idx) => (
              <TouchableOpacity
                key={idx}
                style={styles.modalItem}
                onPress={() => {
                  setModalVisible(false);
                  if (action.title === "Add New Product") {
                    router.push("/products/AddProductFormScreen");
                  }
                }}
              >
                <MaterialIcons
                  name={action.icon as any}
                  size={22}
                  color={Colors.light.primary}
                  style={{ marginRight: 10 }}
                />
                <RnText>{action.title}</RnText>
              </TouchableOpacity>
            ))}
          </View>
        </Pressable>
      </Modal>

      {/* List */}
      {loading ? (
        <ActivityIndicator size="large" color={Colors.light.primary} style={{ marginTop: 16 }} />
      ) : (
        <>
          <FlatList
            data={filteredProducts}
            keyExtractor={(item) => String(item.Product_Id)}
            renderItem={renderItem}
            ListEmptyComponent={
              <View style={styles.emptyRow}>
                <RnText style={styles.emptyText}>No products found</RnText>
              </View>
            }
            contentContainerStyle={styles.listContainer}
          />

          {/* Pagination */}
          <View style={styles.pagination}>
            <RnText style={styles.pageMeta}>
              Page {page} of {pageCount} · {rowCount} products
            </RnText>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <TouchableOpacity
                disabled={page <= 1}
                onPress={() => fetchProducts(page - 1)}
                style={[styles.pageBtn, page <= 1 && styles.pageBtnDisabled]}
              >
                <RnText style={styles.pageBtnText}>Prev</RnText>
              </TouchableOpacity>
              <TouchableOpacity
                disabled={page >= pageCount}
                onPress={() => fetchProducts(page + 1)}
                style={[styles.pageBtn, page >= pageCount && styles.pageBtnDisabled]}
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

const styles = StyleSheet.create({
  listContainer: {
    padding: wp(3),
    paddingBottom: hp(5),
  },

  // Card
  card: {
    backgroundColor: "#fff",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#eee",
    padding: 12,
    marginHorizontal: 10,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 1,
  },
  topRow: { flexDirection: "row", alignItems: "flex-start" },
  image: {
    width: 56,
    height: 56,
    borderRadius: 8,
    resizeMode: "cover",
    marginRight: 10,
    backgroundColor: "#f3f4f6",
  },
  midCol: { flex: 1, minHeight: 64 },
  productName: { color: Colors.light.primary, fontWeight: "800", fontSize: 15 },
  category: { color: "#64748b", fontWeight: "700", fontSize: 12, marginTop: 2 },
  productDesc: { fontSize: 12, color: "#6b7280", marginTop: 2 },

  priceRow: {
    marginTop: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  priceText: { fontSize: 16, fontWeight: "800", color: Colors.light.primary },

  badge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999 },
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
    gap: 8,
    justifyContent: "flex-end",   // ➜ align all chips to the right
    flexWrap: "wrap",              // (optional) wrap if not enough space
  },

  chip: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 6,
    paddingHorizontal: 12,
    backgroundColor: "#f8fafc",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#e5e7eb",
  },
  chipLabel: {
    fontSize: 11,
    color: "#6b7280",
    marginRight: 6,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  chipValue: { fontSize: 12, color: "#111827", fontWeight: "600" },

  // Header & Search
  topBar: {
    flexDirection: "row",
    flexWrap: "wrap",
    padding: 10,
    gap: 10,
    alignItems: "center",
  },
  searchInput: {
    flex: 1,
    height: 40,
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    paddingHorizontal: 12,
    marginHorizontal: 8
  },

  // Buttons
  btn: { backgroundColor: "#007bff", paddingHorizontal: 12, paddingVertical: 10, borderRadius: 6 },
  addBtn: { backgroundColor: "#28a745" },
  btnText: { color: "#fff", fontWeight: "600", fontSize: 13 },

  // Floating +
  floatingButton: {
    position: "absolute",
    bottom: 20,
    right: 20,
    backgroundColor: Colors.light.primary,
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.5,
    elevation: 5,
    zIndex: 10,
  },

  // Modal
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.3)",
    justifyContent: "flex-end",
  },
  modalSheet: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    padding: 20,
  },
  modalItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    borderBottomColor: "#eee",
    borderBottomWidth: 1,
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
    marginBottom: 74,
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
