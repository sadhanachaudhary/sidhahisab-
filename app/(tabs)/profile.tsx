import ProfileSkeleton from "@/components/ProfileSkeleton";
import ScrollContainer from "@/components/RnScrollContainer";
import RnText from "@/components/RnText";
import { Colors } from "@/constants/Colors";
import { useProfile } from "@/context/ProfileContext";
import authService from "@/services/authService";
import { clearSelectedTenant } from "@/services/TenantService";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import React, { useEffect, useState } from "react";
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

export default function Profile() {
  const { profile, loading, refreshProfile } = useProfile();
  const [loadingLogout, setLoadingLogout] = useState(false);

  useEffect(() => {
    // Fetch once if not already loaded
    if (!profile) refreshProfile();
  }, [profile]);

  const handleLogout = async () => {
    try {
      setLoadingLogout(true);
      await authService.logout().catch(() => { });
      await AsyncStorage.multiRemove(["token", "refreshToken"]);
      await clearSelectedTenant();
      router.replace("/auth/loginwithemail");
    } catch (err) {
      Alert.alert("Logout Failed", "Something went wrong.");
    } finally {
      setLoadingLogout(false);
    }
  };

  const fullUrl =
    profile?.businessUrl && !/^https?:\/\//i.test(profile.businessUrl)
      ? `https://${profile.businessUrl}`
      : profile?.businessUrl;

  const openUrl = async () => {
    if (!fullUrl) return;
    const canOpen = await Linking.canOpenURL(fullUrl);
    if (canOpen) Linking.openURL(fullUrl);
  };

  const copyUrl = async () => {
    if (!fullUrl) return;
    try {
      await Share.share({ message: fullUrl });
    } catch { }
  };

  if (loading || !profile) return <ProfileSkeleton />;

  return (
    <ScrollContainer>
      <View style={styles.container}>
        {/* HEADER */}
        <View style={styles.headerRow}>
          <View style={styles.logoWrap}>
            {profile.logo ? (
              <Image source={{ uri: "https://avatar.iran.liara.run/public/boy" }} style={styles.logoImage} />
            ) : (
              <View style={[styles.logoImage, styles.logoPlaceholder]}>
                <Ionicons name="image" size={24} color={Colors.light.greenText} />
              </View>
            )}
          </View>
          <View style={styles.infoWrap}>
            <RnText style={styles.businessName}>{profile.businessName}</RnText>
            <TouchableOpacity onPress={openUrl} activeOpacity={0.8}>
              <RnText style={styles.businessUrl}>{profile.businessUrl}</RnText>
            </TouchableOpacity>
          </View>
        </View>

        {/* LINK CARD */}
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
    paddingHorizontal: 5,
  },
  headerRow: {
    marginTop: 16,
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 16,
    paddingHorizontal: 16,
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
  logoImage: { width: "100%", height: "100%", borderRadius: 40 },
  logoPlaceholder: {
    backgroundColor: "#f1f5f9",
    justifyContent: "center",
    alignItems: "center",
  },
  infoWrap: { flex: 1, justifyContent: "center" },
  businessName: { fontWeight: "800", fontSize: 20, color: "#111" },
  businessUrl: {
    color: Colors.light.primary,
    fontSize: 14,
    marginTop: 4,
    textDecorationLine: "underline",
  },
  linkCard: {
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 10,
    padding: 16,
  },
  cardLabel: { fontWeight: "800", color: "#334155", marginBottom: 6 },
  linkRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 8 },
  linkText: { color: "#111", fontWeight: "600", flex: 1 },
  linkActions: { marginTop: 8, flexDirection: "row", gap: 10 },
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
  menuText: { fontSize: 15, fontWeight: "700", color: "#111" },
  subMenuText: { fontSize: 12, fontWeight: "600", color: Colors.light.primary, marginTop: 2 },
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
  logoutText: { color: Colors.light.redText, fontWeight: "800", fontSize: 15 },
});
