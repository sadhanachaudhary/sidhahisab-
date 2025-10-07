import ScrollContainer from "@/components/RnScrollContainer";
import RnText from "@/components/RnText";
import { Colors } from "@/constants/Colors";
import authService from "@/services/authService";
import {
  clearSelectedTenant,
  getSelectedTenant,
  getUserId
} from "@/services/TenantService";
import tenentService from "@/services/tenentService";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect } from "@react-navigation/native";
import { router } from "expo-router";
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Share,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";

const ASSET_BASE = "https://crossbiz-api.apexpath.com/uploads/";

/** Build absolute URL from API field which might be a filename or full URL */
const fileUrl = (maybePath?: string | null) => {
  if (!maybePath) return null;
  if (/^https?:\/\//i.test(maybePath)) return maybePath; // already absolute
  return `${ASSET_BASE}${maybePath}`; // relative filename
};

export default function Profile() {
  const [banner, setBanner] = useState<string | null>(null);
  const [logo, setLogo] = useState<string | null>(null);
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [businessName, setBusinessName] = useState("Business");
  const [businessUrl, setBusinessUrl] = useState("example.com");

  const [gstNo, setGstNo] = useState<string | null>(null);
  const [address, setAddress] = useState<string | null>(null);
  const [planName, setPlanName] = useState<string | null>(null);
  const [planExpire, setPlanExpire] = useState<boolean | null>(null);
  const [subscriptionStart, setSubscriptionStart] = useState<string | null>(null);
  const [subscriptionEnd, setSubscriptionEnd] = useState<string | null>(null);

  const [loadingLogout, setLoadingLogout] = useState(false);
  const [loadingProfile, setLoadingProfile] = useState(true);

  useLayoutEffect(() => {
    // Keep as-is; AppHeader handles chrome
  }, []);

  const fullUrl = useMemo(() => {
    const u = (businessUrl || "").trim();
    if (!u) return "";
    if (/^https?:\/\//i.test(u)) return u;
    return `https://${u}`;
  }, [businessUrl]);


  const handleLogout = useCallback(async () => {
    try {
      setLoadingLogout(true);
      await authService.logout().catch(() => { }); // ignore server fail, still clear
      await AsyncStorage.removeItem("token");
      await AsyncStorage.removeItem("refreshToken");
      await clearSelectedTenant();
      router.replace("/auth/loginwithemail");
    } catch (error) {
      Alert.alert("Logout Failed", "Something went wrong.");
    } finally {
      setLoadingLogout(false);
    }
  }, []);

  const openUrl = useCallback(async () => {
    if (!fullUrl) return;
    const can = await Linking.canOpenURL(fullUrl);
    if (can) Linking.openURL(fullUrl);
  }, [fullUrl]);

  const copyUrl = useCallback(async () => {
    if (!fullUrl) return;
    // Avoid extra dependency: Share a message as a simple "copy" alternative UX
    try {
      await Share.share({ message: fullUrl });
    } catch { }
  }, [fullUrl]);

  const shareQr = useCallback(async () => {
    if (!qrCode) return;
    try {
      await Share.share({ message: `Scan to pay / visit: ${fullUrl}\n${qrCode}` });
    } catch { }
  }, [qrCode, fullUrl]);

  const fetchProfileData = useCallback(async () => {
    try {
      setLoadingProfile(true);
      const selected = await getSelectedTenant();
      console.log("Selected tenant from storage:", selected);
      const tenantRef: string =
        selected?.TenantID ||
        "c6142cc8-4977-4b2f-92bf-b5f89a94a8fa";
      console.log("Selected tenantRef:", tenantRef);
      // 2) Fetch tenant details from API
      const res = await tenentService.getTenantDetails(tenantRef);
      const payload = res?.data;
      console.log("Fetched tenant profile:", payload);
      // Expected shape based on your sample
      const t = payload?.tenant;
      const planNameApi = payload?.planName ?? payload?.planprice?.planName ?? null;

      // 3) Map fields to UI
      setBusinessName(t?.name || "Business");
      setBusinessUrl(t?.domain || "example.com");

      setLogo(fileUrl(t?.logo));
      setQrCode(fileUrl(t?.qrPaymentcode));
      setBanner(fileUrl(t?.businessCover));

      setGstNo(t?.gstNo ?? null);
      setAddress(
        [
          t?.streetNo,
          t?.streetAddress,
          t?.nearby,
          t?.city,
          t?.state,
          t?.pinCode,
          t?.country,
        ]
          .filter(Boolean)
          .join(", ")
      );

      setPlanName(planNameApi);
      setPlanExpire(Boolean(payload?.planExpire));
      setSubscriptionStart(t?.subscriptionStartDate ?? null);
      setSubscriptionEnd(t?.subscriptionExpiryDate ?? null);

      await getUserId().catch(() => { });
    } catch (error) {
      console.error("Failed to fetch tenant profile", error);
    } finally {
      setLoadingProfile(false);
    }

  }, []);



  useFocusEffect(
    React.useCallback(() => {
      fetchProfileData();
    }, [fetchProfileData])
  );





  return (
    <ScrollContainer>
      <View style={styles.container}>
        {/* <AppHeader /> */}
        {/* HERO / HEADER */}
        <View style={{ height: 16 }} />
        <View style={styles.headerRow}>
          {/* Left: Logo / User Image */}
          <View style={styles.logoWrap}>
            {logo ? (
              <Image source={{
                uri: "https://avatar.iran.liara.run/public/boy"
                //  logo
              }} style={styles.logoImage} />
            ) : (
              <View style={[styles.logoImage, styles.logoPlaceholder]}>
                <Ionicons name="image" size={24} color={Colors.light.greenText} />
              </View>
            )}
          </View>

          {/* Right: Business Info */}
          <View style={styles.infoWrap}>
            <RnText style={styles.businessName}>{businessName}</RnText>
            <TouchableOpacity onPress={openUrl} activeOpacity={0.8}>
              <RnText style={styles.businessUrl}>{businessUrl}</RnText>
            </TouchableOpacity>
          </View>
        </View>

        {/* CARD: QR + Quick Actions */}
        <View>
          <View style={styles.linkCard}>
            <RnText style={styles.cardLabel}>Business Link</RnText>
            <View style={styles.linkRow}>
              <Ionicons name="globe-outline" size={16} color="#64748b" />
              <RnText numberOfLines={1} style={styles.linkText}>
                {fullUrl || "—"}
              </RnText>
            </View>
            <View style={styles.linkActions}>
              <TouchableOpacity style={styles.linkBtn} onPress={openUrl} disabled={!fullUrl}>
                <Ionicons name="open-outline" size={16} color="#0ea5e9" />
                <RnText style={[styles.linkBtnText, { color: "#0ea5e9" }]}>Open</RnText>
              </TouchableOpacity>
              <TouchableOpacity style={styles.linkBtn} onPress={copyUrl} disabled={!fullUrl}>
                <Ionicons name="copy-outline" size={16} color="#16a34a" />
                <RnText style={[styles.linkBtnText, { color: "#16a34a" }]}>Copy</RnText>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* MENU */}
        <View style={{ marginTop: 16 }}>
          <MenuItem
            label="My Profile"
            subMenuLabel="View and edit your profile"
            onPress={() => router.push("/others/userprofile")}
          />
          <MenuItem
            label="Change Password"
            subMenuLabel="Update your password"
            onPress={() => router.push("/others/changepassword")}
          />
        </View>
        {/* LOGOUT */}
        <TouchableOpacity
          style={styles.logoutBtn}
          onPress={handleLogout}
          disabled={loadingLogout}
          activeOpacity={0.8}
        >
          <View style={{ flex: 1 }}>
            {loadingLogout ? (
              <ActivityIndicator size="small" color={Colors.dark.primary} />
            ) : (
              <RnText style={styles.logoutText}>Logout</RnText>
            )}
            <RnText style={styles.subMenuText}>Logout from app</RnText>
          </View>
          <Ionicons name="chevron-forward" size={18} color="#9ca3af" />
        </TouchableOpacity>
        {/* Loading overlay for profile fetch */}
        {loadingProfile && (
          <View style={styles.loadingOverlay}>
            <ActivityIndicator size="large" color={Colors.light.primary} />
          </View>
        )}
      </View>
    </ScrollContainer>
  );
}

/* ---------- small menu item ---------- */
const MenuItem = ({
  label,
  subMenuLabel,
  onPress,
}: {
  label: string;
  subMenuLabel: string;
  onPress: () => void;
}) => (
  <TouchableOpacity style={styles.menuItem} onPress={onPress} activeOpacity={0.8}>
    <View style={{ flex: 1 }}>
      <RnText style={styles.menuText}>{label}</RnText>
      <RnText style={styles.subMenuText}>{subMenuLabel}</RnText>
    </View>
    <Ionicons name="chevron-forward" size={18} color="#9ca3af" />
  </TouchableOpacity>
);

const styles = StyleSheet.create({
  container: {
    paddingBottom: 30,
    paddingHorizontal: 16,
  },

  /* BANNER + LOGO */
  bannerWrap: { marginBottom: 52, position: "relative" },
  banner: {
    width: "100%",
    height: 180,
    resizeMode: "cover",
    borderRadius: 12,
    borderColor: "#e5e7eb",
    borderWidth: 1,
    backgroundColor: "#f9faf9",
  },
  bannerOverlay: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 12,
    backgroundColor: "rgba(0,0,0,0.25)",
  },
  bannerTextWrap: {
    position: "absolute",
    left: 14,
    bottom: 14,
  },
  /* QR + LINK CARDS */
  cardRow: {
    flexDirection: "row",
    gap: 10,
  },
  qrCard: {
    flex: 1,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 10,
    padding: 12,
  },
  linkCard: {
    flex: 1,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 10,
    padding: 12,
  },
  cardLabel: {
    fontWeight: "800",
    color: "#334155",
    marginBottom: 6,
  },
  qrBox: {
    marginVertical: 6,
  },
  qrImage: {
    width: 110,
    height: 110,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#e5e7eb",
  },
  qrPlaceholder: {
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  qrActions: {
    marginTop: 8,
    marginLeft: 8,
    flexDirection: "row",
    gap: 10,
  },
  qrBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: "#eef2ff",
    height: 32,
  },
  qrBtnText: { color: Colors.light.primary, fontWeight: "700" },

  linkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 8,
  },
  linkText: { color: "#111", fontWeight: "600", flex: 1 },

  linkActions: {
    marginTop: 8,
    flexDirection: "row",
    gap: 10,
  },
  linkBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: "#f0fdf4",
  },
  linkBtnText: { fontWeight: "700" },

  /* MENUS + LOGOUT */
  menuItem: {
    flexDirection: "row",
    backgroundColor: "#fff",
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 10,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    alignItems: "center",
  },
  menuText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#111",
  },
  subMenuText: {
    fontSize: 12,
    fontWeight: "600",
    color: Colors.light.primary,
    marginTop: 2,
  },
  logoutBtn: {
    flexDirection: "row",
    backgroundColor: "#fff",
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 10,
    marginTop: 6,
    borderWidth: 1,
    borderColor: "#fee2e2",
    alignItems: "center",
    gap: 8,
  },
  logoutText: {
    color: Colors.light.redText,
    fontWeight: "800",
    fontSize: 15,
  },

  /* Loading overlay */
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.6)",
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 16,
    paddingHorizontal: 12,
    backgroundColor: "#fff",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    marginBottom: 20,
  },

  logoWrap: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 2,
    borderColor: Colors.light.greenText,
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
    marginRight: 16,
  },
  logoImage: {
    width: "100%",
    height: "100%",
    borderRadius: 40,
  },
  logoPlaceholder: {
    backgroundColor: "#f1f5f9",
    justifyContent: "center",
    alignItems: "center",
  },

  infoWrap: {
    flex: 1,
    justifyContent: "center",
  },
  businessName: {
    fontWeight: "800",
    fontSize: 20,
    color: "#111",
  },
  businessUrl: {
    color: Colors.light.primary,
    fontSize: 14,
    marginTop: 4,
    textDecorationLine: "underline",
  },

});

