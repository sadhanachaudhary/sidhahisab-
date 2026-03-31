import ScrollContainer from '@/components/RnScrollContainer';
import RnText from '@/components/RnText';
import { Colors } from '@/constants/Colors';
import inventoryService from '@/services/inventoryService';
import { getSelectedTenant } from '@/services/TenantService';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useNavigation } from 'expo-router';
import React, { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  ScrollView,
  Share,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';

type Txn = {
  TransactionID: number;
  PartyId: number;
  PartyType: 'Customer' | 'Vendor' | string;
  TransactionType: 'Credit' | 'Debit' | string;
  Amount: number;
  TransactionDate: string; // ISO
  Remarks?: string | null;
  CustomerName?: string | null;
  CustomerPhone?: string | null;
  Balance?: number | null;
};

function money(n?: number | null) {
  if (typeof n !== "number" || Number.isNaN(n)) return "₹0.00";
  return `₹${n.toFixed(2)}`;
}

const fmtDate = (iso?: string | null) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return String(iso);
  const day = d.getDate().toString().padStart(2, '0');
  const month = d.toLocaleString('en-IN', { month: 'short' });
  const year = d.getFullYear();
  return `${day}-${month}-${year}`;
};

const get = (obj: any, ...keys: string[]) =>
  keys.reduce<any>((val, k) => (val ?? obj?.[k]), undefined);

export default function CustomerDetails() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const navigation = useNavigation();

  const [customer, setCustomer] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  const [txns, setTxns] = useState<Txn[]>([]);
  const [loadingTx, setLoadingTx] = useState(false);

  useLayoutEffect(() => {
    navigation.setOptions({
      title: 'Customer Transactions',
      headerStyle: { backgroundColor: Colors.dark.primary },
      headerTintColor: Colors.dark.white,
    });
  }, [navigation]);

  useEffect(() => {
    (async () => {
      if (!id) return;
      try {
        setLoading(true);
        const tenant = await getSelectedTenant();
        const res = await inventoryService.getCustomerById(String(id), tenant?.TenantID);
        setCustomer(res?.data ?? null);
      } catch (e) {
        console.error('Error fetching customer:', e);
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  useEffect(() => {
    (async () => {
      if (!id) return;
      try {
        setLoadingTx(true);
        const tenant = await getSelectedTenant();

        // Build the same payload you showed from the web
        const filter = {
          columns: '*',
          pageNumber: 1,
          pageSize: 50,
          sortData: ' [TransactionID] desc',
          additionalWhere: '',
          searchParams: JSON.stringify([
            {
              columnName: 'PartyId',
              value: String(id),
              operator: '=',
              dataType: 'varchar(MAX)',
              logicOperator: 'AND',
            },
          ]),
          tableName: '',
          sortBy: 'DESC',
          qID: 0,
        };

        const resp = await inventoryService.getTransactions(filter, tenant?.TenantID);
        const list: Txn[] = resp?.data?.results ?? [];
        setTxns(list);
      } catch (e) {
        console.warn('Transaction fetch failed:', e);
      } finally {
        setLoadingTx(false);
      }
    })();
  }, [id]);

  const totals = useMemo(() => {
    let credit = 0, debit = 0, balance: number | null = null;
    txns.forEach(t => {
      if (String(t.TransactionType).toLowerCase() === 'credit') credit += Number(t.Amount || 0);
      else if (String(t.TransactionType).toLowerCase() === 'debit') debit += Number(t.Amount || 0);
      // use last balance received from API if present
      if (typeof t.Balance === 'number') balance = t.Balance;
    });
    // fallback balance if API didn’t give one
    if (balance === null) balance = credit - debit;
    return { credit, debit, balance };
  }, [txns]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={Colors.light.primary} />
      </View>
    );
  }

  if (!customer) {
    return (
      <View style={styles.center}>
        <RnText>No customer found</RnText>
      </View>
    );
  }

  // read customer fields robustly (works for camelCase or PascalCase)
  const name = get(customer, 'CustomerName', 'name') ?? '—';
  const phone = get(customer, 'Phone', 'phone') ?? '—';
  const email = get(customer, 'Email', 'email') ?? '—';
  const address = get(customer, 'Address', 'address') ?? '—';
  const billingAddress = get(customer, 'BillingAddress', 'billingAddress') ?? '—';
  const shippingAddress = get(customer, 'ShippingAddress', 'shippingAddress') ?? '—';
  const gst = get(customer, 'GST', 'gstNo') ?? '—';
  const isActive = (get(customer, 'IsActive', 'isActive') ?? true) ? 'Yes' : 'No';
  const createdDate = fmtDate(get(customer, 'CreatedDate', 'createdDate'));
  const updatedDate = fmtDate(get(customer, 'UpdatedDate', 'updatedDate'));

  const onCall = () => {
    if (phone && phone !== '—') Linking.openURL(`tel:${phone}`).catch(() => { });
  };

  const onShare = async () => {
    try {
      const text = `Customer: ${name}
Phone: ${phone}
Email: ${email}
Address: ${address}

Totals:
Credit: ${money(totals.credit)}
Debit: ${money(totals.debit)}
Balance: ${money(totals.balance)}`;
      await Share.share({ message: text });
    } catch { }
  };

  const renderField = (label: string, value: any) => (
    <View style={styles.fieldRow} key={label}>
      <RnText style={styles.label}>{label}</RnText>
      <RnText style={styles.value}>{value || '—'}</RnText>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: Colors.light.background }}>
      <ScrollContainer>
        <ScrollView style={styles.container}>

          <View style={styles.card}>
            <RnText style={styles.h2}>Results for: {name}</RnText>
            {renderField('Phone', phone)}
            {renderField('Email', email)}
            {renderField('GST No', gst)}
            {renderField('Status', isActive === 'Yes' ? 'Active' : 'Inactive')}
            {renderField('Created', createdDate)}
          </View>

          {/* -------- Addresses -------- */}
          <View style={styles.card}>
            <RnText style={styles.h2}>Addresses</RnText>
            {renderField('Address', address)}
            {renderField('Billing', billingAddress)}
            {renderField('Shipping', shippingAddress)}
          </View>

          {/* -------- Transactions -------- */}
          <View style={styles.card}>
            <RnText style={styles.h2}>Transactions</RnText>

            {/* Table header */}
            <View style={[styles.row, styles.thRow]}>
              <RnText style={[styles.th, { flex: 1.1 }]}>ID</RnText>
              <RnText style={[styles.th, { flex: 1.3 }]}>Date</RnText>
              <RnText style={[styles.th, { flex: 1.4 }]}>Type</RnText>
              <RnText style={[styles.th, { flex: 1.4, textAlign: 'right' }]}>Amount</RnText>
              <RnText style={[styles.th, { flex: 1.4, textAlign: 'right' }]}>Balance</RnText>
            </View>

            {loadingTx ? (
              <View style={{ paddingVertical: 16 }}>
                <ActivityIndicator color={Colors.light.primary} />
              </View>
            ) : txns.length === 0 ? (
              <View style={{ paddingVertical: 12 }}>
                <RnText style={{ color: '#64748b' }}>No transactions</RnText>
              </View>
            ) : (
              txns.map((t) => {
                const isCredit = String(t.TransactionType).toLowerCase() === 'credit';
                return (
                  <View key={t.TransactionID} style={[styles.row, styles.tdRow]}>
                    <RnText style={[styles.td, { flex: 1.1 }]} numberOfLines={1}>
                      {t.TransactionID}
                    </RnText>
                    <RnText style={[styles.td, { flex: 1.3 }]} numberOfLines={1}>
                      {fmtDate(t.TransactionDate)}
                    </RnText>
                    <RnText
                      style={[
                        styles.td,
                        { flex: 1.4, color: isCredit ? '#16a34a' : '#dc2626', fontWeight: '700' },
                      ]}
                      numberOfLines={1}
                    >
                      {t.TransactionType}
                    </RnText>
                    <RnText
                      style={[
                        styles.td,
                        { flex: 1.4, textAlign: 'right', color: isCredit ? '#16a34a' : '#dc2626' },
                      ]}
                      numberOfLines={1}
                    >
                      {`${isCredit ? '+' : '-'} ${money(t.Amount)}`}
                    </RnText>
                    <RnText
                      style={[styles.td, { flex: 1.4, textAlign: 'right', color: '#0f172a' }]}
                      numberOfLines={1}
                    >
                      {money(t.Balance)}
                    </RnText>
                  </View>
                );
              })
            )}

            {/* Totals row */}
            <View style={[styles.row, styles.totalRow]}>
              <RnText style={[styles.td, { flex: 1.1, fontWeight: '800' }]}>Totals</RnText>
              <RnText style={[styles.td, { flex: 1.3 }]} children={undefined} />
              <RnText style={[styles.td, { flex: 1.4, color: '#16a34a', fontWeight: '800' }]}>
                Credit
              </RnText>
              <RnText style={[styles.td, { flex: 1.4, textAlign: 'right', color: '#16a34a' }]}>
                {money(totals.credit)}
              </RnText>
              <RnText style={[styles.td, { flex: 1.4, textAlign: 'right', color: '#16a34a' }]}>
                {money(totals.balance)}
              </RnText>
            </View>
            <View style={{ height: 1, backgroundColor: '#d1d7deff', marginTop: 16 }}></View>
            {/* Overall summary line */}
            <View style={styles.overallRow}>
              <RnText style={[styles.overallChip, { color: '#16a34a' }]}>
                OverAll Credit: {money(totals.credit)}
              </RnText>
            </View>

            {/* Overall summary line */}
            <View style={styles.overallRow}>
              <RnText style={[styles.overallChip, { color: '#dc2626' }]}>
                OverAll Debit: {money(totals.debit)}
              </RnText>
            </View>

            {/* Overall summary line */}
            <View style={styles.overallRow}>
              <RnText style={[styles.overallChip, { color: '#16a34a' }]}>
                OverAll Balance: {money(totals.balance)}
              </RnText>
            </View>
          </View>

          {/* Footer actions */}
          <View style={styles.footerActions}>
            <TouchableOpacity onPress={onCall} style={[styles.actionBtn, { backgroundColor: '#10b981' }]}>
              <Ionicons name="call" color="#fff" size={18} />
              <RnText style={styles.actionText}>Call</RnText>
            </TouchableOpacity>

            <TouchableOpacity onPress={onShare} style={[styles.actionBtn, { backgroundColor: '#3b82f6' }]}>
              <Ionicons name="share-social" color="#fff" size={18} />
              <RnText style={styles.actionText}>Share</RnText>
            </TouchableOpacity>
          </View>
          <View style={{ height: 50 }} />
        </ScrollView>
      </ScrollContainer>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16 },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.light.background,
  },

  card: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 12,
    padding: 14,
    marginBottom: 14,
  },
  h2: { fontWeight: '800', color: Colors.dark.primary, fontSize: 16, marginBottom: 8 },

  fieldRow: { marginBottom: 10 },
  label: { fontSize: 13, fontWeight: '700', color: '#374151' },
  value: { fontSize: 13, color: '#4b5563', marginTop: 2 },

  row: { flexDirection: 'row', alignItems: 'center' },
  thRow: {
    borderBottomWidth: 1, borderBottomColor: '#e5e7eb',
    paddingBottom: 8, marginBottom: 4,
  },
  th: { fontSize: 12, fontWeight: '800', color: '#111827' },

  tdRow: {
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#e5e7eb',
  },
  td: { fontSize: 12, color: '#374151' },

  totalRow: {
    paddingTop: 8,
    marginTop: 4,
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
  },

  overallRow: {
    marginTop: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  overallChip: { fontWeight: '800', fontSize: 12 },

  footerActions: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 14,
    marginTop: 6, marginBottom: 20,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 999,
    elevation: 1,
  },
  actionText: { color: '#fff', fontWeight: '800' },
});
