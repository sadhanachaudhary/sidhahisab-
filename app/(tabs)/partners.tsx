import { CustomerSkeletonList } from '@/components/CustomerSkeleton';
import RnText from '@/components/RnText';
import { Colors } from '@/constants/Colors';
import { useCustomers } from '@/context/CustomersContext';
import { getSafeKey } from '@/utils/key';
import { Entypo, Ionicons, MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect } from 'react';
import { FlatList, StyleSheet, TextInput, TouchableOpacity, View } from 'react-native';

type APICustomer = {
  TotalDebit?: number;
  TotalCredit?: number;
  CreatedDate?: string;
  GST?: string;
  CurrentBalance?: number;
  CustomerId: number;
  CustomerName?: string;
  Email?: string;
  Phone?: string;
  Address?: string;
  BillingAddress?: string;
  ShippingAddress?: string;
  IsActive?: boolean;
};

type PagedResponse<T> = {
  results: T[];
  currentPage: number;
  pageCount: number;
  rowCount: number;
  pageSize: number;
};

export default function Partners() {
  const router = useRouter();
  const { items,
    loading,
    loadingInitial,
    page,
    pageCount,
    rowCount,
    pageSize,
    search,
    setSearch,
    fetchCustomers,
    deleteCustomer,
    setItems,
    push,
    update,
    remove,
    refreshIfEmpty,
    forceRefresh } = useCustomers();


  useEffect(() => {
    fetchCustomers(1, search);
  }, [search]);

  const onSearchChange = (text: string) => {
    setSearch(text);
    fetchCustomers(1, text);
  };


  const fmtPhone = (p?: string) => (p?.trim() ? p : '0000000000');
  const fmtDate = (iso?: string) => {
    if (!iso) return '00:00:00';
    const d = new Date(iso);
    return isNaN(d.getTime())
      ? iso
      : `${d.toLocaleDateString()} · ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  };
  const money = (n?: number) => (Number.isFinite(Number(n)) ? `₹${Number(n).toFixed(2)}` : '₹0.00');

  const renderItem = ({ item }: { item: APICustomer }) => {
    const initial = (item.CustomerName ?? 'U').trim().charAt(0).toUpperCase();
    const inactive = item.IsActive === false;
    const balance = Number(item.CurrentBalance ?? 0);
    const balanceColor = balance > 0 ? '#16a34a' : balance < 0 ? '#dc2626' : '#475569';

    return (
      <TouchableOpacity
        style={[styles.card, inactive && { opacity: 0.7 }]}
        activeOpacity={0.9}
        onPress={() =>
          router.push({
            pathname: '/partners/customerDetails',
            params: { id: String(item.CustomerId) },
          })
        }
      >
        <View style={[styles.avatar, { backgroundColor: Colors.light.primary }]}>
          <RnText style={styles.avatarText}>{initial}</RnText>
        </View>
        <View style={styles.infoCol}>
          <View style={styles.nameRow}>
            <RnText style={styles.customerName} numberOfLines={1}>
              {item.CustomerName ?? 'No Name'}
            </RnText>
          </View>
          <View style={styles.metaRow}>
            <Ionicons name="call-outline" size={14} color="#64748b" style={{ marginRight: 4 }} />
            <RnText style={styles.metaText} numberOfLines={1}>
              {fmtPhone(item.Phone)}
            </RnText>
          </View>
          <View style={styles.metaRow}>
            <Ionicons name="calendar-outline" size={14} color="#64748b" style={{ marginRight: 4 }} />
            <RnText style={styles.metaText} numberOfLines={1}>
              {fmtDate(item.CreatedDate)}
            </RnText>
            {!!item.GST && (
              <>
                <RnText style={styles.dot}>•</RnText>
                <RnText style={styles.metaText} numberOfLines={1}>
                  GST: {item.GST}
                </RnText>
              </>
            )}
          </View>
          {!!item.Address && (
            <View style={styles.metaRow}>
              <Ionicons name="location-outline" size={14} color="#64748b" style={{ marginRight: 4 }} />
              <RnText style={styles.metaText} numberOfLines={1}>
                {item.Address}
              </RnText>
            </View>
          )}
          <View style={styles.chipsRow}>
            <View style={styles.chip}>
              <RnText style={styles.chipLabel}>Credit</RnText>
              <RnText style={styles.chipValue}>{money(item.TotalCredit)}</RnText>
            </View>
            <View style={styles.chip}>
              <RnText style={styles.chipLabel}>Debit</RnText>
              <RnText style={styles.chipValue}>{money(item.TotalDebit)}</RnText>
            </View>
            <View style={styles.chip}>
              <RnText style={[styles.chipLabel, { color: balanceColor }]}>Balance</RnText>
              <RnText style={[styles.chipValue, { color: balanceColor }]}>{money(balance)}</RnText>
            </View>
            <View
              style={[
                styles.chip,
                { backgroundColor: inactive ? '#FEE2E2' : '#ECFDF5', borderColor: inactive ? '#FCA5A5' : '#A7F3D0' },
              ]}
            >
              <RnText style={[styles.badgeText, { color: inactive ? '#b91c1c' : '#065f46' }]}>
                {inactive ? 'Inactive' : 'Active'}
              </RnText>
            </View>
          </View>
        </View>
        <View style={styles.actionContainer}>
          <TouchableOpacity
            onPress={() =>
              router.push({
                pathname: '/partners/AddCustomerFormScreen',
                params: { id: String(item.CustomerId) },
              })
            }
            style={styles.actionBtn}
            activeOpacity={0.8}
          >
            <MaterialIcons name="edit" size={20} color={Colors.light.primary} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => deleteCustomer(item.CustomerId)}
            style={styles.actionBtn}
            activeOpacity={0.8}
          >
            <MaterialIcons name="delete" size={20} color="#d9534f" />
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    );
  };

  const listData = items ?? [];
  const showSkeleton = loadingInitial && (!listData || listData.length === 0);

  return (
    <View style={{ flex: 1, backgroundColor: Colors.light.background }}>
      <TouchableOpacity
        style={styles.floatingButton}
        onPress={() => router.push('/partners/AddCustomerFormScreen')}
      >
        <Entypo name="plus" size={24} color="#fff" />
      </TouchableOpacity>

      {/* Search */}
      <View style={styles.searchContainer}>
        {search.length > 0 ? (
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
          placeholder="Search partners..."
          style={styles.searchInput}
          value={search}
          onChangeText={onSearchChange}
          placeholderTextColor="#94a3b8"
        />
        {search.length > 0 && (
          <TouchableOpacity
            onPress={() => onSearchChange("")}
            style={styles.clearButton}
          >
            <Ionicons name="close-circle" size={18} color="#94a3b8" />
          </TouchableOpacity>
        )}
      </View>

      {loadingInitial ? (
        // 👇 Only show big shimmer for first load
        <CustomerSkeletonList count={6} />
      ) : (
        <FlatList
          data={listData as any}
          renderItem={renderItem}
          keyExtractor={(item: any, index) => getSafeKey(item.CustomerId, index)}
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (!loading && page < pageCount) {
              fetchCustomers(page + 1, search);
            }
          }}
          ListFooterComponent={
            loading && page < pageCount ? (
              <View style={{ paddingVertical: 20 }}>
                <CustomerSkeletonList count={2} />
              </View>
            ) : null
          }
          ListEmptyComponent={
            !loading && listData.length === 0 ? (
              <View style={styles.emptyRow}>
                <MaterialIcons name="person-off" size={48} color="#cbd5e1" />
                <RnText style={styles.emptyTitle}>No partners found</RnText>
                <RnText style={styles.emptyText}>Try adjusting your search query</RnText>
                {search.length > 0 && (
                  <TouchableOpacity
                    onPress={() => onSearchChange("")}
                    style={styles.clearSearchBtn}
                  >
                    <RnText style={styles.clearSearchText}>Clear Search</RnText>
                  </TouchableOpacity>
                )}
              </View>
            ) : null
          }
        />
      )}

      {/* <View style={styles.floatingButton1} >
        <RnText style={{ fontSize: 12, marginTop: 0, color: "white" }}>
          Page {page} of {pageCount ?? "?"} - {rowCount} Customers
        </RnText>
      </View> */}

    </View>
  );
}

/* ---------------- styles (unchanged) ---------------- */
const styles = StyleSheet.create({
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
  topBar: {
    flexDirection: "row",
    flexWrap: "wrap",
    paddingVertical: 12,
    paddingHorizontal: 16,
    gap: 10,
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
  searchBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.light.primary,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 8,
    gap: 6,
  },
  searchBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  // Floating +
  floatingButton: {
    position: 'absolute',
    bottom: 16,
    right: 20,
    backgroundColor: Colors.light.primary,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.5,
    elevation: 5,
    zIndex: 10,
  },

  // Modal
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.3)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    padding: 20,
  },
  modalItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomColor: '#eee',
    borderBottomWidth: 1,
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginRight: 77,
    marginBottom: 0,
  },
  pageMeta: { color: '#475569', fontSize: 12 },
  pageBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#f1f5f9',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  pageBtnDisabled: { opacity: 0.5 },
  pageBtnText: { fontWeight: '700', color: '#0f172a' },
  card: {
    flexDirection: "row",
    padding: 14,
    marginHorizontal: 16,
    marginVertical: 6,
    backgroundColor: "#fff",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 2,
    alignItems: "flex-start",
  },
  avatar: {
    width: 44, height: 44, borderRadius: 22,
    alignItems: "center", justifyContent: "center",
    marginRight: 12,
  },
  avatarText: { color: "#fff", fontWeight: "800", fontSize: 18 },

  infoCol: { flex: 1 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  customerName: { fontWeight: "800", color: "#111827", fontSize: 16, flex: 1 },

  badge: {
    paddingHorizontal: 8, paddingVertical: 1,
    borderRadius: 999, borderWidth: 1,
  },
  badgeText: { fontSize: 11, fontWeight: "700" },

  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 2,
    gap: 4,
  },
  metaText: { fontSize: 12, color: "#64748b", flex: 1 },
  dot: { marginHorizontal: 4, color: "#94a3b8" },

  chipsRow: { flexDirection: "row", gap: 8, marginTop: 8, flexWrap: "wrap" },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    backgroundColor: "#f8fafc",
  },
  chipLabel: { fontSize: 11, color: "#475569", fontWeight: "700" },
  chipValue: { fontSize: 12, color: "#0f172a", fontWeight: "700" },

  actionContainer: {
    marginLeft: 12,
    alignItems: "center",
    justifyContent: "flex-start",
    gap: 12,
    paddingVertical: 4,
  },
  actionBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  roundIconBtn: {
    width: 32, height: 32, borderRadius: 16,
    backgroundColor: "#F1F5F9",
    borderWidth: 1, borderColor: "#E5E7EB",
    alignItems: "center", justifyContent: "center",
  },

  paginationContainer: {
    paddingVertical: 10,
    alignItems: "center",
    borderTopWidth: 1,
    borderColor: "#e5e7eb",
    backgroundColor: "#fff",
  },
  pageNumbersRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    flexWrap: "wrap",
    marginVertical: 6,
  },
  pageNumber: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: "#d1d5db",
    borderRadius: 8,
    marginHorizontal: 3,
    backgroundColor: "#f8fafc",
  },
  pageNumberActive: {
    backgroundColor: Colors.light.primary,
    borderColor: Colors.light.primary,
  },
  pageNumberText: {
    color: "#111827",
    fontWeight: "600",
    fontSize: 13,
  },
  pageNumberTextActive: {
    color: "#fff",
  },
  pageInfo: {
    fontSize: 12,
    color: "#475569",
    marginTop: 4,
  },
  floatingButton1: {
    position: "absolute",
    bottom: 25,
    left: 24,
    backgroundColor: Colors.light.primary,
    width: 170,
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

});
