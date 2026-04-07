import { Colors } from "@/constants/Colors";
import NotificationService from "@/services/NotificationService";
import { useTenant } from "@/context/TenantContext";
import {
  getTenants,
} from "@/services/TenantService";
import { hp, wp } from "@/utils";
import { getSafeKey } from "@/utils/key";
import { MaterialIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  FlatList,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

const ProfileHeader = () => {
  const router = useRouter();
  const { selectedTenant, updateSelectedTenant } = useTenant();
  const [tenantList, setTenantList] = useState<any[]>([]);
  const [modalVisible, setModalVisible] = useState(false);

  const [unread, setUnread] = useState(0);

  useEffect(() => {
    const loadTenants = async () => {
      const tenants = await getTenants();
      if (tenants?.length > 0) setTenantList(tenants);
    };
    loadTenants();
  }, []);

  useEffect(() => {
    const fetchUnread = async () => {
      try {
        const res = await NotificationService.getUnreadCount();
        setUnread(res?.data ?? 0);
      } catch {
        // If endpoint not available, you could fetch all and count client-side:
        // const list = (await NotificationService.getNotifications()).data ?? [];
        // setUnread(list.filter(n => !n.read).length);
      }
    };
    fetchUnread();
  }, []);

  const handleTenantSelect = async (tenant: any) => {
    await updateSelectedTenant(tenant);
    setModalVisible(false);
  };

  return (
    <>
      <View style={styles.titleContainer}>
        {/* Tenant Dropdown */}
        <TouchableOpacity onPress={() => setModalVisible(true)}>
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <Text style={styles.title}>
              {selectedTenant ? selectedTenant.Name : "Select Tenant"}
            </Text>
            <MaterialIcons name="arrow-drop-down" size={24} color="#a64cf2" />
          </View>
          <Text style={styles.roleText}>
            {selectedTenant ? selectedTenant.Role : ""}
          </Text>
        </TouchableOpacity>

        {/* Notifications -> navigates to /notifications */}
        {/* <TouchableOpacity
          style={styles.notificationContainer}
          onPress={() => router.push("/notifications")}
          activeOpacity={0.8}
        >
          <MaterialIcons
            name="notifications-none"
            size={24}
            color={Colors.dark.greenText}
          />
          {unread > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>
                {unread > 99 ? "99+" : unread}
              </Text>
            </View>
          )}
        </TouchableOpacity> */}
      </View>

      {/* Tenant Selection Modal */}
      <Modal 
        visible={modalVisible} 
        animationType="slide" 
        transparent 
        onRequestClose={() => setModalVisible(false)}
      >
        <TouchableOpacity 
          activeOpacity={1} 
          style={styles.modalBackdrop} 
          onPress={() => setModalVisible(false)}
        >
          <View style={styles.modalSheet} onStartShouldSetResponder={() => true}>
            <Text style={styles.modalTitle}>Switch Tenant</Text>
            <FlatList
              data={tenantList}
              keyExtractor={(item, index) => getSafeKey(item.TenantID || item.id, index)}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.modalItem}
                  onPress={() => handleTenantSelect(item)}
                >
                  <View style={styles.tenantAvatar}>
                    <Text style={{ fontWeight: "bold", color: "#555" }}>
                      {item.Name?.[0] ?? "?"}
                    </Text>
                  </View>
                  <View>
                    <Text style={{ fontSize: 16, fontWeight: "600" }}>
                      {item.Name}
                    </Text>
                    <Text style={{ fontSize: 14, color: "#666" }}>
                      {item.Role}
                    </Text>
                  </View>
                </TouchableOpacity>
              )}
            />
          </View>
        </TouchableOpacity>
      </Modal>
    </>
  );
};

export default ProfileHeader;

const styles = StyleSheet.create({
  title: { fontSize: 20, fontWeight: "800", color: "#a64cf2" },
  roleText: { fontSize: 14, fontWeight: "600", color: "#555" },
  titleContainer: {
    flexDirection: "row",
    paddingVertical: hp(1),
    alignItems: "center",
    justifyContent: "space-between",
  },
  notificationContainer: {
    padding: wp(2),
    borderRadius: wp(6),
    borderColor: Colors.light.greenText,
    borderWidth: 1,
    position: "relative",
  },
  badge: {
    position: "absolute",
    top: -4,
    right: -4,
    backgroundColor: "#ef4444",
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: { color: "#fff", fontSize: 10, fontWeight: "700" },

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
    maxHeight: "60%",
  },
  modalItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    borderBottomColor: "#eee",
    borderBottomWidth: 1,
  },
  modalTitle: { fontSize: 18, fontWeight: "bold", marginBottom: 12 },
  tenantAvatar: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: "#eee",
    justifyContent: "center", alignItems: "center", marginRight: 12,
  },
});
