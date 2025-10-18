// screens/AddCustomerFormScreen.tsx
import { OrderForSkeletonList } from '@/components/OrderFormSkelton';
import ScrollContainer from '@/components/RnScrollContainer';
import CustomInput from '@/components/ui/CustomInput';
import { Colors } from '@/constants/Colors';
import { useCustomers } from '@/context/CustomersContext';
import inventoryService from '@/services/inventoryService';
import { getSelectedTenant } from '@/services/TenantService';
import Checkbox from 'expo-checkbox';
import { useLocalSearchParams, useNavigation } from 'expo-router';
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

type Errors = Partial<Record<
  'customerName' | 'phone' | 'email' | 'address' | 'billingAddress' | 'shippingAddress',
  string
>>;

export default function AddCustomerFormScreen() {
  const navigation = useNavigation();
  const { id } = useLocalSearchParams();
const { push, update, forceRefresh } = useCustomers();
  // form state
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [email, setEmail] = useState('');
  const [gst, setGst] = useState('');
  const [billingAddress, setBillingAddress] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [sameAsAddress, setSameAsAddress] = useState(false);
  const [sameAsBilling, setSameAsBilling] = useState(false);
  const [isActive, setIsActive] = useState(false);

  // ui state
  const [loading, setLoading] = useState(false);         // fetch / save
  const [initializing, setInitializing] = useState(false); // first fetch
  const [errors, setErrors] = useState<Errors>({});

  // ===== Helpers =====
  const validate = useCallback((): boolean => {
    const next: Errors = {};
    if (!customerName.trim()) next.customerName = 'Customer name is required';
    if (!phone.trim()) next.phone = 'Phone is required';
    else if (!/^[0-9+\-\s()]{7,15}$/.test(phone.trim())) next.phone = 'Enter a valid phone';
    if (email.trim() && !/^\S+@\S+\.\S+$/.test(email.trim())) next.email = 'Enter a valid email';
    if (!address.trim()) next.address = 'Address is required';
    if (!billingAddress.trim()) next.billingAddress = 'Billing address is required';
    if (!shippingAddress.trim()) next.shippingAddress = 'Shipping address is required';
    setErrors(next);
    return Object.keys(next).length === 0;
  }, [customerName, phone, email, address, billingAddress, shippingAddress]);

  // ===== Save (stable) =====
  const handleSave = useCallback(async () => {
    if (!validate()) return;

    try {
      setLoading(true);

      const formData: any = new FormData();
      formData.append('Name', customerName.trim());
      formData.append('Phone', phone.trim());
      formData.append('Address', address.trim());
      formData.append('Email', email.trim());
      formData.append('GST', gst.trim());
      formData.append('BillingAddress', billingAddress.trim());
      formData.append('ShippingAddress', shippingAddress.trim());
      formData.append('IsActive', isActive ? 'true' : 'false');

      // optional/extras
      formData.append('CustomerType', 'gt');
      formData.append('ImageURL', 'dummy.png');
      formData.append('UploadDocument', 'doc.pdf');
      formData.append('DomainName', 'example.com');

      const tenantId = await getSelectedTenant();
      if (!tenantId?.TenantID) throw new Error('Missing tenant');

      if (id) {
        // Update existing customer
        const res = await inventoryService.updateCustomer(id as string, formData, tenantId.TenantID);
        const payload = res?.data ?? {};

        // Attempt to extract updated customer
        const updatedCustomer = payload?.result ?? payload?.data ?? payload ?? null;

        if (updatedCustomer && typeof updatedCustomer === 'object' && updatedCustomer.CustomerId) {
          update(Number(updatedCustomer.CustomerId), updatedCustomer); // update context
        } else {
          await forceRefresh(); // fallback if id not found
        }

        Alert.alert('Success', 'Customer updated successfully!');
      } else {
        // Create new customer
        const res = await inventoryService.createCustomer(formData, tenantId.TenantID);
        const payload = res?.data ?? {};

        const createdCustomer = payload?.result ?? payload?.data ?? payload ?? null;

        if (createdCustomer && typeof createdCustomer === 'object') {
          const customerId =
            createdCustomer.CustomerId ??
            createdCustomer.ID ??
            createdCustomer.id;

          if (customerId) {
            // normalize minimal shape for context
            const newCustomer = {
              CustomerId: Number(customerId),
              Name: createdCustomer.Name ?? createdCustomer.CustomerName ?? customerName,
              Phone: createdCustomer.Phone ?? phone,
              Address: createdCustomer.Address ?? address,
              Email: createdCustomer.Email ?? email,
              GST: createdCustomer.GST ?? gst,
              BillingAddress: createdCustomer.BillingAddress ?? billingAddress,
              ShippingAddress: createdCustomer.ShippingAddress ?? shippingAddress,
              IsActive: createdCustomer.IsActive ?? isActive,
            };
            push(newCustomer); // add to context
          } else {
            await forceRefresh(); // fallback
          }
        } else {
          await forceRefresh(); // fallback
        }

        Alert.alert('Success', 'Customer created successfully!');
      }

      navigation.goBack();
    } catch (error: any) {
      console.error('Error saving customer:', error?.response?.data || error?.message);
      Alert.alert('Error', error?.response?.data?.message || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  }, [
    id,
    validate,
    customerName,
    phone,
    address,
    email,
    gst,
    billingAddress,
    shippingAddress,
    isActive,
    navigation,
    push,
    update,
    forceRefresh,
  ]);


  // Put header setup AFTER handleSave is defined and include handleSave + loading in deps
  useLayoutEffect(() => {
    navigation.setOptions({
      title: id ? 'Edit Customer' : 'Add Customer',
      headerStyle: { backgroundColor: Colors.dark.primary },
      headerTintColor: Colors.dark.white,
      headerRight: () => (
        <View style={{ backgroundColor: Colors.dark.white, paddingHorizontal: 2, paddingVertical: 2, borderRadius: 18, borderColor: Colors.dark.white, }}>
          <TouchableOpacity
            onPress={handleSave}
            disabled={loading}
            style={{
              width: '100%',
              marginRight: 12,
              backgroundColor: Colors.light.primary,
              paddingHorizontal: 14,
              paddingVertical: 8,
              borderRadius: 18,
              opacity: loading ? 0.7 : 1,
            }}
            activeOpacity={0.85}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={{ color: "#fff", fontWeight: "800" }}>
                {id ? "Update" : "Save"}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      ),
    });
  }, [navigation, id, handleSave, loading]);

  // auto-copy: address -> billing
  useEffect(() => {
    if (sameAsAddress) setBillingAddress(address);
  }, [address, sameAsAddress]);

  // auto-copy: billing -> shipping
  useEffect(() => {
    if (sameAsBilling) setShippingAddress(billingAddress);
  }, [billingAddress, sameAsBilling]);

  // ===== Fetch for edit =====
  const fetchCustomer = useCallback(async () => {
    if (!id) return;
    try {
      setInitializing(true);
      const tenantId = await getSelectedTenant();
      if (!tenantId?.TenantID) throw new Error('Missing tenant');
      const response = await inventoryService.getCustomerById(id as string, tenantId.TenantID);
      const data = response?.data ?? {};

      setCustomerName(data?.name ?? data?.Name ?? '');
      setPhone(data?.phone ?? data?.Phone ?? '');
      setAddress(data?.address ?? data?.Address ?? '');
      setEmail(data?.email ?? data?.Email ?? '');
      setGst(data?.gst ?? data?.GST ?? '');
      setBillingAddress(data?.billingAddress ?? data?.BillingAddress ?? '');
      setShippingAddress(data?.shippingAddress ?? data?.ShippingAddress ?? '');
      setIsActive(Boolean(data?.isActive ?? data?.IsActive ?? false));

      // try to infer "same as" toggles for nicer UX
      if ((data?.billingAddress ?? data?.BillingAddress) === (data?.address ?? data?.Address)) {
        setSameAsAddress(true);
      }
      if ((data?.shippingAddress ?? data?.ShippingAddress) === (data?.billingAddress ?? data?.BillingAddress)) {
        setSameAsBilling(true);
      }
    } catch (error) {
      console.error('Error fetching customer:', error);
      Alert.alert('Error', 'Failed to load customer.');
    } finally {
      setInitializing(false);
    }
  }, [id]);

  useEffect(() => {
    if (id) fetchCustomer();
  }, [id, fetchCustomer]);

  const disabled = useMemo(() => loading || initializing, [loading, initializing]);

  // show skeleton only while initializing/loading
  if (loading || initializing) {
    return (
      <View style={{ flex: 1 }}>
        <OrderForSkeletonList count={10} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollContainer>
        <View style={styles.container}>
          {/* Identity */}
          <Field
            label="Customer Name"
            value={customerName}
            onChangeText={setCustomerName}
            error={errors.customerName}
            placeholder="e.g. John Traders"
            disabled={disabled}
          />
          <Field
            label="Email"
            value={email}
            onChangeText={setEmail}
            error={errors.email}
            placeholder="name@email.com"
            keyboardType="email-address"
            disabled={disabled}
          />
          <Field
            label="Phone"
            value={phone}
            onChangeText={setPhone}
            error={errors.phone}
            placeholder="+91 98765 43210"
            keyboardType="phone-pad"
            disabled={disabled}
          />
          <Field
            label="GST"
            value={gst}
            onChangeText={setGst}
            placeholder="Optional"
            disabled={disabled}
          />

          {/* Addresses */}
          <Field
            label="Address"
            value={address}
            onChangeText={(t) => {
              setAddress(t);
              if (sameAsAddress) setBillingAddress(t);
            }}
            error={errors.address}
            placeholder="Street, City, State, ZIP"
            multiline
            disabled={disabled}
          />

          <View style={styles.rowBetween}>
            <TouchableOpacity
              style={styles.checkboxRow}
              onPress={() => {
                const newVal = !sameAsAddress;
                setSameAsAddress(newVal);
                if (newVal) setBillingAddress(address);
              }}
              activeOpacity={0.8}
              disabled={disabled}
            >
              <Checkbox
                value={sameAsAddress}
                onValueChange={(val) => {
                  setSameAsAddress(val);
                  if (val) setBillingAddress(address);
                }}
                style={styles.checkbox}
                disabled={disabled}
              />
              <Text
                style={[
                  styles.statusText,
                  { color: sameAsAddress ? "#0ea5e9" : "#64748b" },
                ]}
              >
                Billing same as Address
              </Text>
            </TouchableOpacity>
          </View>

          <Field
            label="Billing Address"
            value={billingAddress}
            onChangeText={(t) => {
              setBillingAddress(t);
              if (sameAsBilling) setShippingAddress(t);
            }}
            error={errors.billingAddress}
            placeholder="Billing address"
            multiline
            editable={!sameAsAddress && !disabled}
          />

          <View style={styles.rowBetween}>
            <TouchableOpacity
              style={styles.checkboxRow}
              onPress={() => {
                const newVal = !sameAsBilling;
                setSameAsBilling(newVal);
                if (newVal) setShippingAddress(billingAddress);
              }}
              activeOpacity={0.8}
              disabled={disabled}
            >
              <Checkbox
                value={sameAsBilling}
                onValueChange={(val) => {
                  setSameAsBilling(val);
                  if (val) setShippingAddress(billingAddress);
                }}
                style={styles.checkbox}
                disabled={disabled}
              />
              <Text
                style={[
                  styles.statusText,
                  { color: sameAsBilling ? "#0ea5e9" : "#64748b" },
                ]}
              >
                Shipping same as Billing
              </Text>
            </TouchableOpacity>
          </View>

          <Field
            label="Shipping Address"
            value={shippingAddress}
            onChangeText={setShippingAddress}
            error={errors.shippingAddress}
            placeholder="Shipping address"
            multiline
            editable={!sameAsBilling && !disabled}
          />

          <View style={{ height: 8 }} />
          {/* Status */}
          <TouchableOpacity
            style={styles.checkboxRow}
            onPress={() => setIsActive(!isActive)}
            activeOpacity={0.8}
            disabled={disabled}
          >
            <Checkbox
              value={isActive}
              onValueChange={setIsActive}
              style={styles.checkbox}
              disabled={disabled}
            />
            <Text
              style={[
                styles.statusText,
                { color: isActive ? "#0ea5e9" : "#64748b" },
              ]}
            >
              {isActive ? "Marked As ACTIVE" : "Mark As Active"}
            </Text>
          </TouchableOpacity>

          <View style={{ height: 8 }} />

          {/* Footer buttons */}
          <View style={styles.footerRow}>
            <TouchableOpacity
              style={[styles.saveBtn, disabled && { opacity: 0.7 }]}
              onPress={handleSave}
              disabled={disabled}
            >
              <Text style={styles.saveText}>{id ? 'Update Customer' : 'Save Customer'}</Text>
            </TouchableOpacity>
          </View>

          <View style={{ height: 64 }} />
        </View>
      </ScrollContainer>
    </KeyboardAvoidingView>
  );
}

/** Small field wrapper to render label + CustomInput + error */
function Field({
  label,
  error,
  editable = true,
  disabled,
  ...rest
}: {
  label: string;
  error?: string;
  editable?: boolean;
  disabled?: boolean;
} & React.ComponentProps<typeof CustomInput>) {
  const showError = Boolean(error);
  return (
    <View style={{ marginBottom: 10 }}>
      <Text style={styles.label}>{label}</Text>
      <CustomInput
        {...rest}
        // editable={editable && !disabled}
        style={[
          showError && { borderColor: '#ef4444', backgroundColor: '#fff' },
          rest.style,
        ]}
      />
      {showError ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 14 },
  h1: { fontSize: 20, fontWeight: '800', color: '#111' },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },

  statusPill: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 16, borderWidth: 1, borderColor: '#e5e7eb' },
  statusText: { fontSize: 12, fontWeight: '800' },

  card: {
    marginBottom: 14,
    backgroundColor: '#fff',
    borderColor: '#e5e7eb',
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 1,
  },

  sectionTitle: { fontWeight: '800', color: '#222', marginBottom: 10 },
  label: { fontSize: 13, fontWeight: '700', marginBottom: 6, color: '#374151' },

  input: {
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 8,
    padding: 10,
    minWidth: 60,
    backgroundColor: '#fff',
  },

  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 4 },
  checkboxRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6, marginBottom: 8 },
  checkbox: { width: 20, height: 20 },

  footerRow: { flexDirection: 'row', gap: 10, marginTop: 6 },
  resetBtn: { flex: 1, backgroundColor: '#f1f5f9', padding: 12, borderRadius: 8, alignItems: 'center', borderWidth: 1, borderColor: '#e5e7eb' },
  resetText: { color: '#111', fontWeight: '700' },
  saveBtn: { flex: 1, backgroundColor: Colors.light.primary, padding: 12, borderRadius: 8, alignItems: 'center' },
  saveText: { color: '#fff', fontWeight: '800' },

  errorText: { color: '#ef4444', fontSize: 12, marginTop: 4 },

  // centered full screen loader
  loaderOverlay: {
    position: 'absolute',
    top: 0, right: 0, bottom: 0, left: 0,
    backgroundColor: 'rgba(255,255,255,0.75)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 5,
  },
});
