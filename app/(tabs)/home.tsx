// src/app/(tabs)/home.tsx (your Home component)
import { default as styles } from '@/app/tabStyles/home.styles';
import ScrollContainer from '@/components/RnScrollContainer';
import RnText from '@/components/RnText';
import { Colors } from '@/constants/Colors';
import inventoryService from '@/services/inventoryService';
import { getSelectedTenant, getUserId } from '@/services/TenantService';
import { Entypo, FontAwesome5, Ionicons, MaterialIcons } from '@expo/vector-icons';
import { useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from 'react';
import { Dimensions, Modal, Pressable, TouchableOpacity, View } from 'react-native';
import { LineChart, PieChart } from "react-native-chart-kit";

const featureActions = [
  { title: 'New Sales Order', icon: 'add-shopping-cart' },
  { title: 'New Purchase Order', icon: 'receipt' },
  { title: 'Add Product', icon: 'add-box' },
];

const screenWidth = Dimensions.get('window').width;
const cardWidth = (screenWidth - 48) / 2;

type KpiState = {
  orders: number;
  quotations: number;
  customers: number;
  revenue: number; // numeric (₹ stripped)
  trend: { label: string; value: number }[];
};

export default function Home() {
  const router = useRouter();
  const [modalVisible, setModalVisible] = useState(false);

  // ---- KPI state
  const [kpi, setKpi] = useState<KpiState>({
    orders: 0,
    quotations: 0,
    customers: 0,
    revenue: 0,
    trend: [],
  });
  const [loadingKpi, setLoadingKpi] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        setLoadingKpi(true);
        const tenant = await getSelectedTenant();
        // same body you posted in your request logs
        const filter = {
          columns: "*",
          pageNumber: 1,
          pageSize: 5000,
          sortData: "",
          additionalWhere: "",
          searchParams: "[]",
          tableName: "",
          sortBy: "DESC",
          qID: 0,
        };

        const res = await inventoryService.getDashboardKPI(tenant?.TenantID, filter);
        const results: any[] = res?.data?.results ?? [];

        // Helpers
        const getTotal = (kpiType: string) => {
          const row = results.find(r => r.KPIType === kpiType && r.DataType === "Total");
          // Value can be string with currency (eg. "₹0.00") or OriginalValue number
          if (!row) return 0;
          if (typeof row.OriginalValue === "number") return row.OriginalValue || 0;
          if (typeof row.Value === "string") return Number(row.Value.replace(/[^\d.-]/g, "")) || 0;
          return Number(row.Value ?? 0) || 0;
        };

        const parsed: KpiState = {
          orders: getTotal("Total Orders"),
          quotations: getTotal("Total Quotations"),
          customers: getTotal("Total Customers"),
          revenue: getTotal("Total Revenue"),
          // Optional: if API returns Trend rows (e.g., per day-of-week), parse them here
          trend: results
            .filter(r => r.DataType === "Trend")
            .map(r => ({ label: r.DayOfWeek || "", value: Number(r.OriginalValue || 0) })),
        };

        setKpi(parsed);
      } catch (e) {
        console.log("🔴 KPI fetch error:", e);
      } finally {
        setLoadingKpi(false);
      }
    })();
  }, []);

  // Cards derived from KPI
  const dashboardCards = useMemo(
    () => [
      {
        title: 'Orders',
        value: kpi.orders,
        color: '#FFE5E5',
        icon: <FontAwesome5 name="box" size={20} color="#FF5862" />,
      },
      {
        title: 'Quotations',
        value: kpi.quotations,
        color: '#E8F9F1',
        icon: <Ionicons name="document-text-outline" size={20} color="#00B894" />,
      },
      {
        title: 'Customers',
        value: kpi.customers,
        color: '#F4E8FF',
        icon: <FontAwesome5 name="users" size={20} color="#A66DD4" />,
      },
      {
        title: 'Revenue',
        value: `₹${kpi.revenue.toFixed(2)}`,
        color: '#FFF7E6',
        icon: <MaterialIcons name="payments" size={20} color="#F59E0B" />,
      },
    ],
    [kpi]
  );

  // Trend chart data (fallback if empty)
  const trendLabels = kpi.trend.length ? kpi.trend.map(t => t.label) : ["Jan", "Feb", "Mar", "Apr", "May", "Jun"];
  const trendValues = kpi.trend.length ? kpi.trend.map(t => t.value) : [20, 45, 28, 80, 99, 43];

  return (
    <View style={{ flex: 1, backgroundColor: Colors.light.background }}>
      <TouchableOpacity
        style={styles.floatingButton}
        onPress={() => setModalVisible(true)}
      >
        <Entypo name="plus" size={24} color="#fff" />
      </TouchableOpacity>

      <ScrollContainer>
        {/* KPI Cards */}
        <View style={styles.cardWrapper}>
          {Array.from({ length: Math.ceil(dashboardCards.length / 2) }).map((_, rowIndex) => (
            <View key={rowIndex} style={styles.row}>
              {dashboardCards.slice(rowIndex * 2, rowIndex * 2 + 2).map((item, index) => (
                <View
                  key={index}
                  style={[
                    styles.cardContainer,
                    {
                      backgroundColor: item.color,
                      width: cardWidth,
                      marginRight: index === 0 ? 10 : 0,
                      opacity: loadingKpi ? 0.6 : 1,
                    },
                  ]}
                >
                  <View style={styles.cardIconWrapper}>{item.icon}</View>
                  <RnText style={styles.cardTitle}>{item.title}</RnText>
                  <RnText style={styles.cardValue}>{item.value}</RnText>
                </View>
              ))}
            </View>
          ))}
        </View>

        {/* Charts */}
        <View style={{ paddingHorizontal: 16, marginTop: 20 }}>
          <RnText style={{ fontSize: 16, fontWeight: "bold", marginBottom: 8 }}>
            Sales Trend
          </RnText>
          <LineChart
            data={{
              labels: trendLabels,
              datasets: [{ data: trendValues, strokeWidth: 2 }],
            }}
            width={screenWidth - 32}
            height={220}
            yAxisLabel="₹"
            chartConfig={{
              backgroundColor: "#fff",
              backgroundGradientFrom: "#fff",
              backgroundGradientTo: "#fff",
              decimalPlaces: 0,
              color: (opacity = 1) => `rgba(0, 122, 255, ${opacity})`,
              labelColor: (opacity = 1) => `rgba(0, 0, 0, ${opacity})`,
            }}
            bezier
            style={{ borderRadius: 8 }}
          />

          <RnText style={{ fontSize: 16, fontWeight: "bold", marginVertical: 8 }}>
            Orders Distribution
          </RnText>
          <PieChart
            data={[
              { name: "Completed", population: 40, color: "#4CAF50", legendFontColor: "#333", legendFontSize: 12 },
              { name: "Pending", population: 25, color: "#FFC107", legendFontColor: "#333", legendFontSize: 12 },
              { name: "Cancelled", population: 10, color: "#F44336", legendFontColor: "#333", legendFontSize: 12 },
            ]}
            width={screenWidth - 32}
            height={200}
            chartConfig={{
              backgroundColor: "#fff",
              backgroundGradientFrom: "#fff",
              backgroundGradientTo: "#fff",
              color: (opacity = 1) => `rgba(0, 0, 0, ${opacity})`,
            }}
            accessor={"population"}
            backgroundColor={"transparent"}
            paddingLeft={"15"}
            absolute
          />
        </View>

        {/* Floating + Modal */}
        <Modal visible={modalVisible} animationType="fade" transparent>
          <Pressable onPress={() => setModalVisible(false)} style={styles.modalBackdrop}>
            <View style={styles.modalSheet}>
              {featureActions.map((action, idx) => (
                <TouchableOpacity
                  key={idx}
                  style={styles.modalItem}
                  onPress={() => {
                    setModalVisible(false);
                    if (action.title === 'New Sales Order') {
                      router.push('/orders/CreateOrderFormScreen');
                    } else if (action.title === 'New Purchase Order') {
                      router.push('/orders/NewPurchageOrderFormScreen');
                    } else if (action.title === 'Add Product') {
                      router.push('/products/AddProductFormScreen');
                    }
                  }}
                >
                  <MaterialIcons name={action.icon as any} size={22} color={Colors.light.primary} style={{ marginRight: 10 }} />
                  <RnText>{action.title}</RnText>
                </TouchableOpacity>
              ))}
            </View>
          </Pressable>
        </Modal>
      </ScrollContainer>
    </View>
  );
}
