import RnText from '@/components/RnText';
import { Colors } from '@/constants/Colors';
import inventoryService from '@/services/inventoryService';
import { getSelectedTenant } from '@/services/TenantService';
import { Entypo, Ionicons, MaterialCommunityIcons, MaterialIcons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useRouter } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Linking,
  Modal,
  Pressable,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
type APICustomer = {
  TotalDebit: number | null | undefined;
  TotalCredit: number | null | undefined;
  CreatedDate: string | null | undefined;
  GST: any;
  CurrentBalance: number;
  CustomerId: number;
  CustomerName: string | null;
  Email?: string | null;
  Phone?: string | null;
  Address?: string | null;
  BillingAddress?: string | null;
  ShippingAddress?: string | null;
  ImageURL?: string | null;
  IsDeleted?: boolean | null;
  IsActive?: boolean | null;
  CustomerType?: string | null;
};

type PagedResponse<T> = {
  results: T[];
  currentPage: number;
  pageCount: number;
  pageSize: number;
  rowCount: number;
};

export default function Partners() {
  const router = useRouter();

  const [search, setSearch] = useState('');
  const [customers, setCustomers] = useState<APICustomer[]>([]);
  const [loading, setLoading] = useState(false);

  // pagination
  const [page, setPage] = useState(1);
  const [pageCount, setPageCount] = useState(1);
  const [rowCount, setRowCount] = useState(0);
  const pageSize = 50;

  const [modalVisible, setModalVisible] = useState(false);

  const featureActions = [
    { title: 'Add New Customer', icon: 'add-shopping-cart' as const },
    { title: 'Excel Template', icon: 'file-download' as const },
    { title: 'Import Customers', icon: 'upload' as const },
  ];

  const fetchCustomers = useCallback(async (pageNumber: number) => {
    try {
      setLoading(true);

      const tenantId = await getSelectedTenant();
      console.log(tenantId.TenantID);

      const filterData = {
        columns: '*',
        pageNumber,
        pageSize,
        sortData: '',
        additionalWhere: "(IsDeleted LIKE '0')",
        searchParams: '[]',
        tableName: '',
        sortBy: 'DESC',
        qID: 0,
      };

      const res = await inventoryService.getCustomers(filterData, tenantId.TenantID);
      const data: PagedResponse<APICustomer> = res?.data ?? {
        results: [],
        currentPage: pageNumber,
        pageCount: 1,
        pageSize,
        rowCount: 0,
      };

      // Some backends return 0 for single-page; guard it
      const pc = data.pageCount && data.pageCount > 0 ? data.pageCount : 1;

      setCustomers(data.results ?? []);
      setPage(data.currentPage ?? pageNumber);
      setPageCount(pc);
      setRowCount(data.rowCount ?? data.results?.length ?? 0);
    } catch (error) {
      console.error('Error fetching customers:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    React.useCallback(() => {
      fetchCustomers(1);
    }, [fetchCustomers])
  );
  // Search within the current page
  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter((c) => {
      const name = (c.CustomerName ?? '').toLowerCase();
      const email = (c.Email ?? '').toLowerCase();
      const phone = (c.Phone ?? '').toLowerCase();
      return name.includes(q) || email.includes(q) || phone.includes(q);
    });
  }, [customers, search]);

  const handleDelete = async (customerId: number) => {
    Alert.alert('Delete Customer', 'Are you sure you want to delete this customer?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            setLoading(true);
            const tenantId = await getSelectedTenant();
            console.log(tenantId.TenantID);
            await inventoryService.deleteCustomer(String(customerId), tenantId.TenantID);
            setCustomers((prev) => prev.filter((c) => c.CustomerId !== customerId));
          } catch (error) {
            console.error('Error deleting customer:', error);
            Alert.alert('Error', 'Failed to delete customer.');
          } finally {
            setLoading(false);
          }
        },
      },
    ]);
  };


  const fmtPhone = (p?: string | null) => (p?.trim() ? p : "0000000000");
  const fmtEmail = (e?: string | null) => (e?.trim() ? e : "no@gmail.com");
  const fmtDate = (iso?: string | null) => {
    if (!iso) return "00:00:00";
    const d = new Date(iso);
    return isNaN(d.getTime())
      ? iso
      : `${d.toLocaleDateString()} · ${d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
  };
  const money = (n?: number | null) => (Number.isFinite(Number(n)) ? `₹${Number(n).toFixed(2)}` : "₹0.00");

  const renderItem = ({ item }: { item: APICustomer }) => {
    const initial = (item.CustomerName ?? "U").trim().charAt(0).toUpperCase();
    const inactive = item.IsActive === false;
    const balance = Number(item.CurrentBalance ?? 0);
    const balanceColor = balance > 0 ? "#16a34a" : balance < 0 ? "#dc2626" : "#475569"; // +green / -red / 0 slate

    return (
      <TouchableOpacity
        style={[styles.card, inactive && { opacity: 0.7 }]}
        activeOpacity={0.9}
        onPress={() =>
          router.push({
            pathname: "/partners/customerDetails",
            params: { id: String(item.CustomerId) },
          })
        }
      >
        {/* Left: Avatar */}
        <View style={[styles.avatar, { backgroundColor: Colors.light.primary }]}>
          <RnText style={styles.avatarText}>{initial}</RnText>
        </View>

        {/* Middle: Info */}
        <View style={styles.infoCol}>
          {/* Name + Type/Active badge row */}
          <View style={styles.nameRow}>
            <RnText style={styles.customerName} numberOfLines={1} >
              {item.CustomerName ?? "No  Name"}
            </RnText>
          </View>

          {/* Phone · Email */}
          <View style={styles.metaRow}>
            <Ionicons name="call-outline" size={14} color="#64748b" style={{ marginRight: 4 }} />
            <RnText style={styles.metaText} numberOfLines={1}>{fmtPhone(item.Phone)}</RnText>

            {/* <RnText style={styles.dot}>•</RnText>

            <Ionicons name="mail-outline" size={14} color="#64748b" style={{ marginRight: 4 }} />
            <RnText style={styles.metaText} numberOfLines={1}>{fmtEmail(item.Email)}</RnText> */}
          </View>



          {/* Created date + GST (if present) */}
          <View style={styles.metaRow}>
            <Ionicons name="calendar-outline" size={14} color="#64748b" style={{ marginRight: 4 }} />
            <RnText style={styles.metaText} numberOfLines={1}>{fmtDate(item.CreatedDate)}</RnText>

            {!!item.GST && (
              <>
                <RnText style={styles.dot}>•</RnText>
                <MaterialCommunityIcons name="calendar-outline" size={14} color="#64748b" style={{ marginRight: 4 }} />
                <RnText style={styles.metaText} numberOfLines={1}>GST: {item.GST}</RnText>
              </>
            )}
          </View>
          {/* Address (single line) */}
          {!!item.Address && (
            <View style={styles.metaRow}>
              <Ionicons name="location-outline" size={14} color="#64748b" style={{ marginRight: 4 }} />
              <RnText style={styles.metaText} numberOfLines={1}>{item.Address}</RnText>
            </View>
          )}

          {/* Chips: Credit / Debit / Balance */}
          <View style={styles.chipsRow}>
            <View style={styles.chip}>
              <RnText style={styles.chipLabel}>Credit</RnText>
              <RnText style={styles.chipValue}>{money(item.TotalCredit)}</RnText>
            </View>
            <View style={styles.chip}>
              <RnText style={styles.chipLabel}>Debit</RnText>
              <RnText style={styles.chipValue}>{money(item.TotalDebit)}</RnText>
            </View>
            <View style={[styles.chip]}>
              <RnText style={[styles.chipLabel, { color: balanceColor }]}>Balance</RnText>
              <RnText style={[styles.chipValue, { color: balanceColor }]}>{money(balance)}</RnText>
            </View>
            <View
              style={[styles.chip,{ backgroundColor: inactive ? "#FEE2E2" : "#ECFDF5", borderColor: inactive ? "#FCA5A5" : "#A7F3D0" }]}

            >
              <RnText style={[styles.badgeText, { color: inactive ? "#b91c1c" : "#065f46" }]}>
                {inactive ? "Inactive" : "Active"}
              </RnText>
            </View>
          </View>
        </View>

        {/* Right: actions */}
        <View style={styles.actionContainer}>
          {/* Quick actions (call / sms) */}
          {/* <View style={{ flexDirection: "row", marginBottom: 6 }}>
          <TouchableOpacity
            onPress={() => item.Phone && Linking.openURL(`tel:${item.Phone}`)}
            style={styles.roundIconBtn}
          >
            <Ionicons name="call" size={16} color="#10b981" />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => item.Phone && Linking.openURL(`sms:${item.Phone}`)}
            style={[styles.roundIconBtn, { marginLeft: 6 }]}
          >
            <Ionicons name="chatbubble-ellipses" size={16} color="#3b82f6" />
          </TouchableOpacity>
        </View> */}

          <TouchableOpacity
            onPress={() =>
              router.push({
                pathname: "/partners/AddCustomerFormScreen",
                params: { id: String(item.CustomerId) },
              })
            }
            style={styles.actionBtn}
            activeOpacity={0.8}
          >
            <MaterialIcons name="edit" size={18} color={Colors.light.primary} />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => handleDelete(item.CustomerId)}
            style={[styles.actionBtn, { marginTop: 8 }]}
            activeOpacity={0.8}
          >
            <MaterialIcons name="delete" size={18} color="#d9534f" />
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: Colors.light.background }}>
      {/* Floating Add Button */}
      <TouchableOpacity style={styles.floatingButton} onPress={() => setModalVisible(true)}>
        <Entypo name="plus" size={24} color="#fff" />
      </TouchableOpacity>

      {/* <View style={{ paddingHorizontal: 16 }}>
        <AppHeader />
      </View> */}

      {/* Top Bar */}
      <View style={[styles.topBar, { paddingHorizontal: 16 }]}>
        <TextInput
          placeholder="Search by name, email or phone"
          style={styles.searchInput}
          value={search}
          onChangeText={setSearch}
        />

      </View>

      {/* Actions Modal */}
      <Modal visible={modalVisible} animationType="slide" transparent>
        <Pressable onPress={() => setModalVisible(false)} style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            {featureActions.map((action, idx) => (
              <TouchableOpacity
                key={idx}
                style={styles.modalItem}
                onPress={() => {
                  setModalVisible(false);
                  if (action.title === 'Add New Customer') {
                    router.push('/partners/AddCustomerFormScreen');
                  }
                }}
              >
                <MaterialIcons
                  name={action.icon}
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
            data={filteredCustomers}
            keyExtractor={(item) => String(item.CustomerId)}
            renderItem={renderItem}
            contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 92, paddingTop: 4 }}
            ListEmptyComponent={
              <View style={styles.emptyRow}>
                <RnText style={styles.emptyText}>No customers found</RnText>
              </View>
            }
          />

          {/* Pagination */}
          <View style={styles.pagination}>
            <RnText style={styles.pageMeta}>
              Page {page} of {pageCount} · {rowCount} Customer
            </RnText>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <TouchableOpacity
                disabled={page <= 1}
                onPress={() => fetchCustomers(page - 1)}
                style={[styles.pageBtn, page <= 1 && styles.pageBtnDisabled]}
              >
                <RnText style={styles.pageBtnText}>Prev</RnText>
              </TouchableOpacity>
              <TouchableOpacity
                disabled={page >= pageCount}
                onPress={() => fetchCustomers(page + 1)}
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

/* ---------------- styles ---------------- */
const styles = StyleSheet.create({
  // Top bar
  topBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingVertical: 10,
    gap: 10,
    alignItems: 'center',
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
    bottom: 24,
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
  emptyRow: { alignItems: 'center', marginTop: 24 },
  emptyText: { color: '#999', fontSize: 14, fontStyle: 'italic' },
  // Pagination
  pagination: {
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 74,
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
    padding: 12,
    marginHorizontal: 12,
    marginVertical: 6,
    backgroundColor: "#fff",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e5e7eb",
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
  customerName: { fontWeight: "800", color: "#111827", fontSize: 16, maxWidth: "80%"},

  badge: {
    paddingHorizontal: 16, paddingVertical: 0,
    borderRadius: 999, borderWidth: 1,
  },
  badgeText: { fontSize: 11, fontWeight: "700" },

  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 4,
    flexWrap: "nowrap",
  },
  metaText: { fontSize: 12, color: "#64748b", maxWidth: "88%" },
  dot: { marginHorizontal: 8, color: "#94a3b8" },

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
    marginLeft: 10,
    alignItems: "flex-end",
    justifyContent: "center",
  },
  actionBtn: {
    paddingVertical: 6, paddingHorizontal: 10,
    borderRadius: 8, backgroundColor: "#F8FAFC",
    borderWidth: 1, borderColor: "#E5E7EB",
    alignItems: "center", justifyContent: "center",
  },
  roundIconBtn: {
    width: 32, height: 32, borderRadius: 16,
    backgroundColor: "#F1F5F9",
    borderWidth: 1, borderColor: "#E5E7EB",
    alignItems: "center", justifyContent: "center",
  },
});
