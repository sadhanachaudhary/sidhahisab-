import ScrollContainer from "@/components/RnScrollContainer";
import RnText from "@/components/RnText";
import { Colors } from "@/constants/Colors";
import NotificationService, { NotificationItem } from "@/services/NotificationService";
import { MaterialIcons } from "@expo/vector-icons";
import { getSafeKey } from "@/utils/key";
import { useNavigation } from "expo-router";
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useState } from "react";
import {
    FlatList,
    RefreshControl,
    StyleSheet,
    TouchableOpacity,
    View,
} from "react-native";

/** Dummy fallback notifications */
const DUMMY_NOTIFICATIONS: NotificationItem[] = [
    {
        id: 1,
        title: "Order Confirmed",
        message: "Your order ORD-2025012341 has been confirmed.",
        createdAt: new Date(Date.now() - 1000 * 60 * 5).toISOString(), // 5 min ago
        read: false,
    },
    {
        id: 2,
        title: "Payment Received",
        message: "₹1,250.00 received for invoice INV-0098.",
        createdAt: new Date(Date.now() - 1000 * 60 * 60).toISOString(), // 1 hr ago
        read: false,
    },
    {
        id: 3,
        title: "Low Stock Alert",
        message: "Paracetamol 500mg is low on stock. Consider reordering.",
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(), // 1 day ago
        read: true,
    },
];

export default function NotificationsScreen() {
    const navigation = useNavigation();
    useLayoutEffect(() => {
        navigation.setOptions({
            title: "Notifications",
            headerStyle: { backgroundColor: Colors.dark.primary },
            headerTintColor: Colors.dark.white,
        });
    }, [navigation]);

    const [list, setList] = useState<NotificationItem[]>([]);
    const [loading, setLoading] = useState(false);
    const [refreshing, setRefreshing] = useState(false);

    const fetchList = useCallback(async () => {
        setLoading(true);
        try {
            const res = await NotificationService.getNotifications();
            const data = Array.isArray(res?.data) ? res.data : [];
            const rows = data.length ? data : DUMMY_NOTIFICATIONS; // fallback to dummy
            rows.sort((a, b) => {
                const da = new Date(a?.createdAt ?? 0).getTime();
                const db = new Date(b?.createdAt ?? 0).getTime();
                return db - da;
            });
            setList(rows);
        } catch {
            // No alerts — just show dummy data
            setList(DUMMY_NOTIFICATIONS);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchList();
    }, [fetchList]);

    const onRefresh = useCallback(async () => {
        setRefreshing(true);
        await fetchList();
        setRefreshing(false);
    }, [fetchList]);

    const unreadCount = useMemo(() => list.filter((n) => !n.read).length, [list]);

    const markRead = useCallback(async (id: number | string) => {
        // optimistic UI
        let existed = false;
        setList((prev) =>
            prev.map((n) => {
                if (n.id === id) {
                    existed = true;
                    return { ...n, read: true };
                }
                return n;
            })
        );
        if (!existed) return;

        // Try server; ignore errors silently
        try {
            await NotificationService.markRead(id);
        } catch { }
    }, []);

    const markAllRead = useCallback(async () => {
        if (unreadCount === 0) return;
        const prev = list;
        setList((p) => p.map((n) => ({ ...n, read: true })));
        try {
            await NotificationService.markAllRead();
        } catch {
            // silently revert if needed
            setList(prev);
        }
    }, [list, unreadCount]);

    const renderItem = useCallback(
        ({ item }: { item: NotificationItem }) => {
            const date = safeDate(item?.createdAt);
            const title = item?.title ?? "Notification";
            const message = item?.message ?? "";

            return (
                <TouchableOpacity
                    style={[styles.card, !item.read && styles.cardUnread]}
                    activeOpacity={0.8}
                    onPress={() => markRead(item.id)}
                >
                    <View style={styles.cardRow}>
                        <View style={styles.iconWrap}>
                            <MaterialIcons
                                name={item.read ? "notifications-none" : "notifications"}
                                size={20}
                                color={item.read ? "#64748b" : Colors.light.primary}
                            />
                        </View>

                        <View style={{ flex: 1 }}>
                            <RnText style={styles.title}>{title}</RnText>
                            {!!message && (
                                <RnText style={styles.message} numberOfLines={2}>
                                    {message}
                                </RnText>
                            )}
                            <RnText style={styles.meta}>{date}</RnText>
                        </View>

                        {!item.read && <View style={styles.dot} />}
                    </View>
                </TouchableOpacity>
            );
        },
        [markRead]
    );

    return (
        <View style={{ flex: 1, backgroundColor: Colors.light.background }}>
            <ScrollContainer>
                {/* Native header is set via useLayoutEffect; no in-screen top bar */}

                <View style={styles.actionsBar}>
                    <TouchableOpacity
                        onPress={markAllRead}
                        style={[
                            styles.markAllBtn,
                            { opacity: unreadCount ? 1 : 0.5 },
                        ]}
                        disabled={unreadCount === 0}
                    >
                        <MaterialIcons
                            name="done-all"
                            size={18}
                            color={unreadCount ? Colors.light.primary : "#9ca3af"}
                        />
                        <RnText style={[styles.markAllText, { color: unreadCount ? Colors.light.primary : "#9ca3af" }]}>
                            Mark all read
                        </RnText>
                    </TouchableOpacity>
                </View>

                <FlatList
                    data={list}
                    keyExtractor={(item, idx) => getSafeKey(item?.id, idx)}
                    renderItem={renderItem}
                    contentContainerStyle={{ padding: 12, paddingBottom: 40 }}
                    refreshControl={
                        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
                    }
                    ListEmptyComponent={
                        !loading ? (
                            <View style={styles.empty}>
                                <MaterialIcons name="inbox" size={48} color="#cbd5e1" />
                                <RnText style={styles.emptyText}>No notifications</RnText>
                            </View>
                        ) : null
                    }
                />
            </ScrollContainer>
        </View>
    );
}

/* ---------- helpers ---------- */
function safeDate(iso?: string) {
    if (!iso) return "-";
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    return `${d.toLocaleDateString()} ${d.toLocaleTimeString()}`;
}

/* ---------- styles ---------- */
const styles = StyleSheet.create({
    actionsBar: {
        paddingHorizontal: 12,
        paddingTop: 8,
        paddingBottom: 4,
        alignItems: "flex-end",
    },
    markAllBtn: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        backgroundColor: "#eef2ff",
        paddingHorizontal: 10,
        paddingVertical: 8,
        borderRadius: 8,
    },
    markAllText: { fontWeight: "700" },

    card: {
        backgroundColor: "#fff",
        borderRadius: 10,
        borderWidth: 1,
        borderColor: "#e5e7eb",
        padding: 12,
        marginBottom: 10,
    },
    cardUnread: {
        borderColor: "#c7d2fe",
        backgroundColor: "#f8fafc",
    },
    cardRow: { flexDirection: "row", alignItems: "center" },
    iconWrap: {
        width: 36,
        height: 36,
        borderRadius: 18,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "#f1f5f9",
        marginRight: 10,
    },
    title: { fontWeight: "700", color: "#111827", marginBottom: 2 },
    message: { color: "#374151" },
    meta: { marginTop: 4, fontSize: 12, color: "#6b7280" },
    dot: {
        width: 10,
        height: 10,
        borderRadius: 6,
        backgroundColor: Colors.light.primary,
        marginLeft: 8,
    },

    empty: {
        alignItems: "center",
        justifyContent: "center",
        paddingVertical: 40,
        gap: 8,
    },
    emptyText: { color: "#94a3b8" },
});
