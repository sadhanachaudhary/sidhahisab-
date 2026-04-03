// src/app/(tabs)/home.tsx (your Home component)
import { default as styles } from '@/app/tabStyles/home.styles';
import ScrollContainer from '@/components/RnScrollContainer';
import RnText from '@/components/RnText';
import KpiGrid from '@/components/ui/piGrid';
import { Colors } from '@/constants/Colors';
import inventoryService from '@/services/inventoryService';
import { useTenant } from '@/context/TenantContext';
import { Entypo, FontAwesome5, Ionicons, MaterialIcons } from '@expo/vector-icons';
import { useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from 'react';
import { Dimensions, Modal, Pressable, TouchableOpacity, View } from 'react-native';
import { LineChart, PieChart } from "react-native-chart-kit";

const featureActions = [
  { title: 'New Sales Order', icon: 'add-shopping-cart' },
  { title: 'Add Customer', icon: 'receipt' },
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
  const { selectedTenant } = useTenant();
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
        const tenant = selectedTenant;
        if (!tenant) return;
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
  }, [selectedTenant]);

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
  const trendLabels =
    kpi.trend.length ? kpi.trend.slice(-6).slice(-4).map(t => t.label) :
      ["Jan", "Feb", "Mar", "Apr", "May", "Jun"];
  const trendValues =
    kpi.trend.slice(-6).length ? kpi.trend.slice(-6).map(t => t.value) :
      [20, 45, 28, 80, 99, 43];

  return (
    <View style={{ flex: 1, backgroundColor: Colors.light.background }}>
      <TouchableOpacity
        style={styles.floatingButton}
        onPress={() => setModalVisible(true)}
        activeOpacity={0.9}
      >
        <Entypo name="plus" size={28} color="#fff" />
      </TouchableOpacity>

      <ScrollContainer>
        {/* KPI Cards */}

        <View style={{ marginTop: 4 }}>
          <KpiGrid
            items={dashboardCards}
            loading={loadingKpi}
            columns={2}             // keep your 2-col layout
            cardWidth={cardWidth}   // you already compute this
          />
        </View>

        {/* Charts */}
        <View style={{ paddingHorizontal: 16, marginTop: 20 }}>
          <RnText style={{ fontSize: 16, fontWeight: "700", color: "#1e293b" }}>
            Sales Trend
          </RnText>
          <LineChart
            data={{
              labels: trendLabels,
              datasets: [{ data: trendValues, strokeWidth: 2 }],
            }}
            width={screenWidth}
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
            style={{ borderRadius: 12, marginVertical: 8, alignSelf: 'center' }}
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
                    } else if (action.title === 'Add Customer') {
                      router.push('/partners/AddCustomerFormScreen');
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
