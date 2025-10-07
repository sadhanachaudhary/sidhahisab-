import ScrollContainer from "@/components/RnScrollContainer";
import RnText from "@/components/RnText";
import { Colors } from "@/constants/Colors";
import { getSelectedTenant } from "@/services/TenantService";
import tenentService from "@/services/tenentService";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import { useNavigation, useRouter } from "expo-router";
import React, { useCallback, useLayoutEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  ImageBackground,
  Linking,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";

type TenantPayload = {
  tenant: {
    name?: string | null;
    email?: string | null;
    mobile?: string | null;
    domain?: string | null;

    logo?: string | null;
    businessCover?: string | null;
    qrPaymentcode?: string | null;

    // Address
    streetNo?: string | null;
    streetAddress?: string | null;
    nearby?: string | null;
    pinCode?: string | null;
    city?: string | null;
    state?: string | null;
    country?: string | null;

    // Bank
    accountHolderName?: string | null;
    accountNumber?: string | null;
    ifscCode?: string | null;
    bankName?: string | null;
    branchName?: string | null;

    // GST
    gstNo?: string | null;

    // Dates
    subscriptionStartDate?: string | null;
    subscriptionExpiryDate?: string | null;
  };
  mobile?: string | null;
  planName?: string | null;
  planExpire?: boolean | null;
  planprice?: {
    planName?: string | null;
    yearlyPrice?: number | null;
    monthlyPrice?: number | null;
  };
};

export default function UserProfile() {
  const navigation = useNavigation();
  const router = useRouter();

  useLayoutEffect(() => {
    navigation.setOptions({
      title: "My Profile",
      headerStyle: { backgroundColor: Colors.dark.primary },
      headerTintColor: Colors.dark.white,
    });
  }, [navigation]);

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<TenantPayload | null>(null);

  // computed
  const logoUrl = useMemo(() => buildAssetUrl(data?.tenant?.logo), [data?.tenant?.logo]);
  const bannerUrl = useMemo(() => buildAssetUrl(data?.tenant?.businessCover), [data?.tenant?.businessCover]);

  const profileName = data?.tenant?.name || "-";
  const email = data?.tenant?.email || "";
  const primaryPhone = data?.tenant?.mobile || data?.mobile || "";
  const domain = (data?.tenant?.domain || "").trim();
  const fullUrl = useMemo(() => {
    if (!domain) return "";
    if (/^https?:\/\//i.test(domain)) return domain;
    return `https://${domain}`;
  }, [domain]);

  // address
  const addr = {
    streetNo: data?.tenant?.streetNo || "",
    streetAddress: data?.tenant?.streetAddress || "",
    nearby: data?.tenant?.nearby || "",
    pinCode: data?.tenant?.pinCode || "",
    city: data?.tenant?.city || "",
    state: data?.tenant?.state || "",
    country: data?.tenant?.country || "",
  };

  // bank
  const bank = {
    accountHolderName: data?.tenant?.accountHolderName || "",
    accountNumber: data?.tenant?.accountNumber || "",
    ifscCode: data?.tenant?.ifscCode || "",
    bankName: data?.tenant?.bankName || "",
    branchName: data?.tenant?.branchName || "",
    gstNo: data?.tenant?.gstNo || "",
  };

  // plan & subscription
  const planName = data?.planName || data?.planprice?.planName || "";
  const subStart = data?.tenant?.subscriptionStartDate || "";
  const subEnd = data?.tenant?.subscriptionExpiryDate || "";
  const expireState = data?.planExpire === true ? "Expired" : "Active";





  const fetchProfileData = useCallback(async () => {
    try {
      setLoading(true);
      const selected = await getSelectedTenant();
      // NOTE: Your earlier logs showed tenantReference usage,
      // here the code expects selected.TenantID. Keep whichever is correct in your app.
      const tenantRef = selected?.TenantID;
      if (!tenantRef) {
        setLoading(false);
        Alert.alert("Missing tenant", "No tenant selected in storage.");
        return;
      }
      const res = await tenentService.getTenantDetails(tenantRef);
      setData(res?.data as TenantPayload);
    } catch (e) {
      console.error("Fetch tenant profile failed:", e);
      Alert.alert("Error", "Unable to load profile.");
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    React.useCallback(() => {
      fetchProfileData();
    }, [fetchProfileData])
  );



  const handleEditProfile = () => router.push("/others/EditProfile");
  const onCall = () => {
    if (!primaryPhone) return;
    Linking.openURL(`tel:${primaryPhone}`);
  };
  const onEmail = () => {
    if (!email) return;
    Linking.openURL(`mailto:${email}`);
  };
  const onOpenSite = () => {
    if (!fullUrl) return;
    Linking.openURL(fullUrl);
  };

  return (
    <ScrollContainer>
      <View style={styles.screen}>
        {/* ---------- HERO ---------- */}
        <View style={styles.heroCard}>
          <ImageBackground
            source={{
              uri: "https://plus.unsplash.com/premium_photo-1676654935937-109c7936b8ff?q=80&w=1171&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D"
              //  bannerUrl
              //   || "https://images.unsplash.com/photo-1507525428034-b723cf961d3e"
            }}
            style={styles.banner}
            imageStyle={styles.bannerImage}
            blurRadius={bannerUrl ? 6 : 2}
          >
            <View style={styles.bannerOverlay} />
            <View style={styles.heroRow}>
              <View style={styles.avatarWrap}>
                <Image
                  source={{
                    uri: "https://avatar.iran.liara.run/public/boy"
                    // logoUrl || "https://avatar.iran.liara.run/public/boy" 
                  }}
                  style={styles.avatar}
                />
              </View>

              <View style={styles.heroInfo}>
                <RnText style={styles.name}>{profileName}</RnText>
                {!!domain && (
                  <TouchableOpacity onPress={onOpenSite} activeOpacity={0.85}>
                    <RnText style={styles.domain}>{domain}</RnText>
                  </TouchableOpacity>
                )}

                {/* chips */}
                <View style={styles.chipsRow}>
                  {!!planName && (
                    <View style={[styles.chip, { backgroundColor: "#eef2ff" }]}>
                      <Ionicons name="ribbon-outline" size={14} color={Colors.light.primary} />
                      <RnText style={[styles.chipText, { color: Colors.light.primary }]}>{planName}</RnText>
                    </View>
                  )}
                  {!!subStart && (
                    <View style={styles.chip}>
                      <Ionicons name="calendar-outline" size={14} color="#334155" />
                      <RnText style={styles.chipText}>{formatDate(subStart)} → {formatDate(subEnd)}</RnText>
                    </View>
                  )}
                  <View style={[styles.chip, expireState === "Active" ? styles.chipActive : styles.chipDanger]}>
                    <Ionicons
                      name={expireState === "Active" ? "checkmark-circle-outline" : "alert-circle-outline"}
                      size={14}
                      color={expireState === "Active" ? "#166534" : "#991b1b"}
                    />
                    <RnText style={[
                      styles.chipText,
                      { color: expireState === "Active" ? "#166534" : "#991b1b" }
                    ]}>
                      {expireState}
                    </RnText>
                  </View>
                </View>
              </View>
            </View>
          </ImageBackground>

          {/* quick actions */}
          <View style={styles.quickRow}>
            <ActionChip
              icon="call-outline"
              label={primaryPhone || "No Phone"}
              onPress={onCall}
              disabled={!primaryPhone}
            />
          </View>
          <View style={styles.quickRow}>
            <ActionChip
              icon="mail-outline"
              label={email || "No Email"}
              onPress={onEmail}
              disabled={!email}
            />

          </View>

          <View style={styles.quickRow}>
            <ActionChip
              icon="globe-outline"
              label={domain || "No Website"}
              onPress={onOpenSite}
              disabled={!fullUrl}
            />
          </View>
        </View>

        {/* ---------- PROFILE DETAILS ---------- */}
        <Section title="Profile Details">
          <GridDetail label="Name" value={profileName} icon="person-outline" />
          <GridDetail label="Email" value={email} icon="mail-outline" />
          <GridDetail label="Phone" value={primaryPhone} icon="call-outline" />
        </Section>

        {/* ---------- ADDRESS DETAILS ---------- */}
        <Section title="Address Details">
          <GridDetail label="Street No" value={addr.streetNo} icon="home-outline" />
          <GridDetail label="Street Address" value={addr.streetAddress} icon="map-outline" />
          <GridDetail label="Near By" value={addr.nearby} icon="pin-outline" />
          <GridDetail label="Pin Code" value={addr.pinCode} icon="pricetag-outline" />
          <GridDetail label="City" value={addr.city} icon="business-outline" />
          <GridDetail label="State" value={addr.state} icon="flag-outline" />
          <GridDetail label="Country" value={addr.country} icon="earth-outline" />
        </Section>

        {/* ---------- BANK DETAILS ---------- */}
        <Section title="Bank Details">
          <GridDetail label="Account Holder Name" value={bank.accountHolderName} icon="person-circle-outline" />
          <GridDetail label="Account Number" value={maskAccount(bank.accountNumber)} icon="card-outline" />
          <GridDetail label="IFSC Code" value={bank.ifscCode} icon="key-outline" />
          <GridDetail label="Bank Name" value={bank.bankName} icon="cash-outline" />
          <GridDetail label="Branch Name" value={bank.branchName} icon="business-outline" />
          <GridDetail label="GST No" value={bank.gstNo} icon="receipt-outline" />
        </Section>

        {/* Edit button */}
        <TouchableOpacity style={styles.editBtn} onPress={handleEditProfile} disabled={loading} activeOpacity={0.9}>
          {loading ? <ActivityIndicator color="#fff" /> : <RnText style={styles.editBtnText}>Edit Profile</RnText>}
        </TouchableOpacity>

        {loading && (
          <View style={styles.loadingOverlay}>
            <ActivityIndicator size="large" color={Colors.light.primary} />
          </View>
        )}
      </View>
    </ScrollContainer>
  );
}

/* ---------------- components ---------------- */

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <>
    <RnText style={styles.sectionTitle}>{title}</RnText>
    <View style={styles.card}>
      <View style={styles.grid}>{children}</View>
    </View>
  </>
);

const GridDetail = ({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon?: keyof typeof Ionicons.glyphMap;
}) => {
  const v = (value || "").trim() ? value : "—";
  return (
    <View style={styles.gridItem}>
      <View style={styles.gridLabelRow}>
        {icon ? <Ionicons name={icon} size={14} color="#64748b" style={{ marginRight: 6 }} /> : null}
        <RnText style={styles.gridLabel}>{label}</RnText>
      </View>
      <RnText style={styles.gridValue}>{v}</RnText>
    </View>
  );
};

const ActionChip = ({
  icon,
  label,
  onPress,
  disabled,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) => (
  <TouchableOpacity
    onPress={onPress}
    disabled={disabled}
    style={[styles.actionChip, disabled && { opacity: 0.5 }]}
    activeOpacity={0.85}
  >
    <Ionicons name={icon} size={16} color="#0f172a" />
    <RnText style={styles.actionChipText} numberOfLines={1}>
      {label || "—"}
    </RnText>
  </TouchableOpacity>
);

/* ---------------- helpers ---------------- */

function buildAssetUrl(fileName?: string | null) {
  if (!fileName) return null;
  return `https://crossbiz-api.apexpath.com/tenant-service/uploads/${fileName}`;
}
function maskAccount(acc?: string | null) {
  if (!acc) return "—";
  const trimmed = acc.replace(/\s+/g, "");
  if (trimmed.length <= 4) return trimmed;
  return `•••• •••• •••• ${trimmed.slice(-4)}`;
}
function formatDate(iso?: string | null) {
  if (!iso) return "—";
  const d = new Date(iso);
  return isNaN(d.getTime()) ? "—" : d.toLocaleDateString();
}

/* ---------------- styles ---------------- */

const styles = StyleSheet.create({
  screen: { gap: 0, paddingBottom: 32, paddingHorizontal: 10, paddingTop: 12 },

  heroCard: {
    marginBottom: 16,
    borderRadius: 12,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#e5e7eb",
    backgroundColor: "#fff",
  },
  banner: {
    width: "100%",
    minHeight: 140,
    justifyContent: "flex-end",
  },
  bannerImage: { resizeMode: "cover" },
  bannerOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.25)",
  },
  heroRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
  },
  avatarWrap: {
    width: 72, height: 72, borderRadius: 36,
    borderWidth: 2, borderColor: "#fff",
    overflow: "hidden", marginRight: 12,
    backgroundColor: "#f8fafc",
  },
  avatar: { width: "100%", height: "100%" },

  heroInfo: { flex: 1 },
  name: { color: "#fff", fontSize: 18, fontWeight: "800" },
  domain: { color: "#e5e7eb", marginTop: 2, textDecorationLine: "underline" },

  chipsRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 8 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#f1f5f9",
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 999,
  },
  chipText: { color: "#334155", fontSize: 12, fontWeight: "700" },
  chipActive: { backgroundColor: "#dcfce7" },
  chipDanger: { backgroundColor: "#fee2e2" },

  quickRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderColor: "#e5e7eb",
  },
  actionChip: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#f8fafc",
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
  },
  actionChipText: { color: "#0f172a", fontWeight: "700" },

  sectionTitle: {
    fontSize: 15,
    fontWeight: "800",
    marginBottom: 8,
    color: Colors.light.primary,
    paddingHorizontal: 2,
  },
  card: {
    backgroundColor: "#fff",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    padding: 12,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 1,
  },

  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: 14,
    rowGap: 12,
  },
  gridItem: {
    width: "48%",
    borderBottomWidth: 1,
    borderBottomColor: "#f1f5f9",
    paddingBottom: 8,
  },
  gridLabelRow: { flexDirection: "row", alignItems: "center", marginBottom: 4 },
  gridLabel: { fontSize: 12, color: "#64748b", fontWeight: "700" },
  gridValue: { fontSize: 14, color: "#0f172a", fontWeight: "600" },

  divider: { width: 1, height: 20, backgroundColor: "#e5e7eb", marginHorizontal: 10 },

  editBtn: {
    marginHorizontal: 4,
    marginTop: 6,
    marginBottom: 26,
    backgroundColor: Colors.light.primary,
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: "center",
  },
  editBtnText: { color: "#fff", fontSize: 15, fontWeight: "800" },

  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.5)",
  },
});
