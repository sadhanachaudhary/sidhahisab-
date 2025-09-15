import AppHeader from '@/components/AppHeader';
import ScrollContainer from '@/components/RnScrollContainer';
import RnText from '@/components/RnText';
import { Colors } from '@/constants/Colors';
import inventoryService from '@/services/inventoryService';
import { getSelectedTenant, getUserId } from '@/services/TenantService';
import { Entypo, MaterialIcons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useRouter } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

type APICustomer = {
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

      const id = await getUserId();
      const tenantId = await getSelectedTenant();
      console.log(id);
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

      const res = await inventoryService.getCustomers(filterData, id!, tenantId.TenantID);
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
            await inventoryService.deleteCustomer(String(customerId));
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

  const renderItem = ({ item }: { item: APICustomer }) => (
    <TouchableOpacity
      style={styles.card}
      activeOpacity={0.9}
      onPress={() =>
        router.push({
          pathname: '/partners/customerDetails',
          params: { id: String(item.CustomerId) },
        })
      }
    >
      {/* Avatar */}
      <View
        style={[
          styles.avatar,
          { backgroundColor: Colors.light.primary, opacity: item.IsActive === false ? 0.5 : 1 },
        ]}
      >
        <RnText style={styles.avatarText}>
          {(item.CustomerName ?? 'U').trim().charAt(0).toUpperCase()}
        </RnText>
      </View>

      {/* Info */}
      <View style={styles.infoCol}>
        <RnText style={styles.customerName} numberOfLines={1}>
          {item.CustomerName ?? '—'}
        </RnText>

        <View style={styles.metaRow}>
          <RnText style={styles.metaText} numberOfLines={1}>
            {item.Phone || '—'}
          </RnText>
          <RnText style={[styles.metaText, styles.dot]}>•</RnText>
          <RnText style={styles.metaText} numberOfLines={1}>
            {item.Email || '—'}
          </RnText>
        </View>

        {!!item.CustomerType && (
          <View style={styles.badge}>
            <RnText style={styles.badgeText}>{item.CustomerType}</RnText>
          </View>
        )}
      </View>

      {/* Actions */}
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
          <MaterialIcons name="edit" size={18} color={Colors.light.primary} />
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => handleDelete(item.CustomerId)}
          style={[styles.actionBtn, { marginLeft: 8 }]}
          activeOpacity={0.8}
        >
          <MaterialIcons name="delete" size={18} color="#d9534f" />
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );

  return (
    <View style={{ flex: 1, backgroundColor: Colors.light.background }}>
      {/* Floating Add Button */}
      <TouchableOpacity style={styles.floatingButton} onPress={() => setModalVisible(true)}>
        <Entypo name="plus" size={24} color="#fff" />
      </TouchableOpacity>

      <View style={{ paddingHorizontal: 16 }}>
        <AppHeader />
      </View>

      {/* Top Bar */}
      <View style={[styles.topBar, { paddingHorizontal: 16 }]}>
        <TextInput
          placeholder="Search by name, email or phone"
          style={styles.searchInput}
          value={search}
          onChangeText={setSearch}
        />
        <TouchableOpacity style={styles.searchBtn} onPress={() => { }}>
          <MaterialIcons name="search" size={18} color="#fff" />
          <RnText style={styles.searchBtnText}>Search</RnText>
        </TouchableOpacity>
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
        <ScrollContainer>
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
              Page {page} of {pageCount} · {rowCount} customers
            </RnText>
            <View style={{ flexDirection: 'row', gap: 8 }}>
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
        </ScrollContainer>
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
    height: 42,
    borderWidth: 1,
    borderColor: '#ddd',
    paddingLeft: 12,
    paddingRight: 12,
    borderRadius: 20,
    backgroundColor: '#f9f9f9',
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

  // Card
  card: {
    width: '100%',
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#eee',
    padding: 12,
    marginBottom: 12,
    alignItems: 'flex-start',
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  avatarText: { color: '#fff', fontSize: 18, fontWeight: '800' },
  infoCol: { flex: 1, gap: 4 },
  customerName: { fontSize: 16, fontWeight: '800', color: '#111827' },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  metaText: { fontSize: 12, color: '#475569', maxWidth: '48%' },
  dot: { color: '#cbd5e1' },

  badge: {
    alignSelf: 'flex-start',
    backgroundColor: '#eef2ff',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 4,
    marginTop: 2,
    borderWidth: 1,
    borderColor: '#e0e7ff',
  },
  badgeText: { color: Colors.light.primary, fontSize: 11, fontWeight: '700' },

  actionContainer: { flexDirection: 'row', alignItems: 'center', marginLeft: 8 },
  actionBtn: { padding: 6, borderRadius: 8, backgroundColor: '#f3f4f6' },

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
});
