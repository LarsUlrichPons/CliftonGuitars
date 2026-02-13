import { Feather } from "@expo/vector-icons";
import { Stack, useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
    ActivityIndicator,
    Image,
    ScrollView,
    StatusBar,
    Text,
    TouchableOpacity,
    useWindowDimensions,
    View,
} from "react-native";
import { LineChart } from "react-native-chart-kit";
import AdminSidebar from "../../components/AdminSidebar";
import { supabase } from "../../lib/supabase";

const getMonthName = (monthIndex: number) =>
  [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ][monthIndex];

export default function Admin_DashBoard() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 1024;

  // 1. TIME RANGE STATE

  const [selectedRange, setSelectedRange] = useState<"week" | "month" | "year">(
    "week",
  );

  // Stats State
  const [stats, setStats] = useState({
    revenue: 0,
    orders: 0,
    users: 0,
    pendingShipments: 0,
  });

  // Widget Data States
  const [lowStockItems, setLowStockItems] = useState<any[]>([]);
  const [recentChats, setRecentChats] = useState<any[]>([]);
  const [attentionOrders, setAttentionOrders] = useState<{
    cancellations: number;
    refunds: number;
  }>({ cancellations: 0, refunds: 0 });

  // Chart Data
  const [revenueChartData, setRevenueChartData] = useState<{
    labels: string[];
    datasets: { data: number[] }[];
  }>({
    labels: [],
    datasets: [{ data: [0] }],
  });

  const [recentOrders, setRecentOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState<any>(null);

  // Responsive Chart Width
  const chartWidth = isDesktop ? width - 350 : width - 48;

  useEffect(() => {
    const fetchUser = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) setCurrentUser(user);
    };
    fetchUser();
  }, []);

  useFocusEffect(
    useCallback(() => {
      let subscription: any;

      const fetchStats = async () => {
        try {
          // --- A. CALCULATE DATE RANGE ---
          const now = new Date();
          let startDate = new Date();
          if (selectedRange === "week") startDate.setDate(now.getDate() - 6);
          else if (selectedRange === "month")
            startDate = new Date(now.getFullYear(), now.getMonth(), 1);
          else if (selectedRange === "year")
            startDate = new Date(now.getFullYear(), 0, 1);
          const startDateStr = startDate.toISOString();

          // --- B. MAIN STATS ---
          const { data: revenueData } = await supabase
            .from("orders")
            .select("total_amount, created_at")
            .eq("status", "Completed")
            .gte("created_at", startDateStr);
          const { count: ordersCount } = await supabase
            .from("orders")
            .select("*", { count: "exact", head: true })
            .gte("created_at", startDateStr);
          const { count: usersCount } = await supabase
            .from("customers")
            .select("*", { count: "exact", head: true });
          const { count: pendingCount } = await supabase
            .from("orders")
            .select("*", { count: "exact", head: true })
            .eq("status", "To Ship");
          const totalRevenue =
            revenueData?.reduce((sum, order) => sum + order.total_amount, 0) ||
            0;

          setStats({
            revenue: totalRevenue,
            orders: ordersCount || 0,
            users: usersCount || 0,
            pendingShipments: pendingCount || 0,
          });

          // --- C. CHART DATA ---
          if (revenueData) {
            let labels: string[] = [];
            let dataPoints: number[] = [];
            if (selectedRange === "year") {
              labels = Array.from({ length: 12 }, (_, i) => getMonthName(i));
              dataPoints = new Array(12).fill(0);
              revenueData.forEach((order) => {
                if (order.created_at)
                  dataPoints[new Date(order.created_at).getMonth()] +=
                    order.total_amount;
              });
            } else {
              const daysMap = new Map<string, number>();
              const d = new Date(startDate);
              while (d <= now) {
                daysMap.set(d.toISOString().split("T")[0], 0);
                d.setDate(d.getDate() + 1);
              }
              revenueData.forEach((order) => {
                const key = order.created_at
                  ? new Date(order.created_at).toISOString().split("T")[0]
                  : "";
                if (daysMap.has(key))
                  daysMap.set(
                    key,
                    (daysMap.get(key) || 0) + order.total_amount,
                  );
              });
              const sortedDates = Array.from(daysMap.keys()).sort();
              dataPoints = sortedDates.map((date) => daysMap.get(date) || 0);
              labels = sortedDates.map((date) =>
                selectedRange === "week"
                  ? new Date(date).toLocaleDateString("en-US", {
                      weekday: "short",
                    })
                  : new Date(date).getDate().toString(),
              );
            }
            if (selectedRange === "month")
              labels = labels.map((l, i) =>
                i % 5 === 0 || i === labels.length - 1 ? l : "",
              );
            setRevenueChartData({
              labels: labels,
              datasets: [{ data: dataPoints }],
            });
          }

          // --- D. WIDGET DATA ---
          const { count: cancelCount } = await supabase
            .from("orders")
            .select("*", { count: "exact", head: true })
            .eq("cancellation_status", "Pending");
          const { count: refundCount } = await supabase
            .from("orders")
            .select("*", { count: "exact", head: true })
            .eq("cancellation_status", "Processing");
          setAttentionOrders({
            cancellations: cancelCount || 0,
            refunds: refundCount || 0,
          });

          const { data: stockData } = await supabase
            .from("inventory")
            .select(`stock_quantity, products ( product_name, image_url )`)
            .lt("stock_quantity", 10)
            .order("stock_quantity", { ascending: true })
            .limit(5);
          setLowStockItems(stockData || []);

          const { data: chatData } = await supabase
            .from("admin_chat_list")
            .select("*")
            .order("last_message_at", { ascending: false })
            .limit(3);
          setRecentChats(chatData || []);

          const { data: recentData } = await supabase
            .from("orders")
            .select(
              `id, total_amount, status, customers ( first_name, last_name ), order_items ( products ( product_name ) )`,
            )
            .order("created_at", { ascending: false })
            .limit(5);
          setRecentOrders(recentData || []);
        } catch (error) {
          console.error("Dashboard Error:", error);
        } finally {
          setLoading(false);
        }
      };

      fetchStats();
      subscription = supabase
        .channel("admin_dashboard_realtime")
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "orders" },
          fetchStats,
        )
        .subscribe();
      return () => {
        if (subscription) supabase.removeChannel(subscription);
      };
    }, [selectedRange]),
  );

  const businessStats = [
    {
      label: `${selectedRange === "year" ? "Yearly" : selectedRange === "month" ? "Monthly" : "Weekly"} Revenue`,
      value: `₱${stats.revenue.toLocaleString()}`,
      icon: "trending-up",
      color: "#10B981",
      bg: "bg-emerald-50",
    },
    {
      label: "Orders (Period)",
      value: stats.orders.toString(),
      icon: "shopping-cart",
      color: "#3B82F6",
      bg: "bg-blue-50",
    },
    {
      label: "Total Active Users",
      value: stats.users.toString(),
      icon: "users",
      color: "#F59E0B",
      bg: "bg-amber-50",
    },
    {
      label: "Pending Shipments",
      value: stats.pendingShipments.toString(),
      icon: "package",
      color: "#6366F1",
      bg: "bg-indigo-50",
    },
  ];

  return (
    <View className="flex-1 bg-gray-50 flex-row">
      <Stack.Screen options={{ headerShown: false }} />
      <StatusBar barStyle="dark-content" />

      <AdminSidebar
        activeTab="dashboard"
        isSidebarOpen={isSidebarOpen}
        setIsSidebarOpen={setIsSidebarOpen}
        currentUser={currentUser}
      />

      <View className="flex-1 h-full">
        <View className="bg-white h-16 border-b border-gray-200 flex-row items-center justify-between px-6 shadow-sm">
          <View className="flex-row items-center">
            {!isDesktop && (
              <TouchableOpacity
                onPress={() => setIsSidebarOpen(true)}
                className="mr-4"
              >
                <Feather name="menu" size={24} color="#374151" />
              </TouchableOpacity>
            )}
            <Text className="text-xl font-bold text-gray-800 capitalize">
              Dashboard
            </Text>
          </View>
        </View>

        <ScrollView className="flex-1 p-6" showsVerticalScrollIndicator={false}>
          {loading ? (
            <ActivityIndicator size="large" color="#F59E0B" className="mt-20" />
          ) : (
            <>
              {/* 1. MAIN STATS GRID */}
              <View className="flex-row flex-wrap gap-6 mb-8">
                {businessStats.map((stat, index) => (
                  <View
                    key={index}
                    className="bg-white p-6 rounded-xl border border-gray-100 shadow-sm flex-1 min-w-[220px]"
                  >
                    <View className="flex-row justify-between items-start mb-4">
                      <View className={`p-3 rounded-lg ${stat.bg}`}>
                        <Feather
                          name={stat.icon as any}
                          size={22}
                          color={stat.color}
                        />
                      </View>
                    </View>
                    <Text className="text-3xl font-bold text-gray-900 mb-1">
                      {stat.value}
                    </Text>
                    <Text className="text-gray-500 font-medium">
                      {stat.label}
                    </Text>
                  </View>
                ))}
              </View>

              {/* 2. ATTENTION NEEDED WIDGETS ROW (Responsive Wrap) */}
              <View className="flex-row flex-wrap gap-6 mb-8">
                {/* A. CANCELLATION / REFUND ALERTS */}
                <View className="bg-white p-5 rounded-xl border border-red-100 shadow-sm flex-1 min-w-[300px]">
                  <View className="flex-row items-center mb-4 border-b border-gray-100 pb-3">
                    <Feather
                      name="alert-circle"
                      size={20}
                      color="#EF4444"
                      style={{ marginRight: 8 }}
                    />
                    <Text className="text-lg font-bold text-gray-900">
                      Attention Needed
                    </Text>
                  </View>
                  <View className="flex-row gap-4">
                    <TouchableOpacity
                      onPress={() => router.push("/Admin_side/Admin_Orders")}
                      className="flex-1 bg-red-50 p-4 rounded-xl border border-red-100 items-center"
                    >
                      <Text className="text-2xl font-bold text-red-600">
                        {attentionOrders.cancellations}
                      </Text>
                      <Text className="text-xs font-bold text-red-400 uppercase mt-1 text-center">
                        Pending Cancels
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => router.push("/Admin_side/Admin_Orders")}
                      className="flex-1 bg-orange-50 p-4 rounded-xl border border-orange-100 items-center"
                    >
                      <Text className="text-2xl font-bold text-orange-600">
                        {attentionOrders.refunds}
                      </Text>
                      <Text className="text-xs font-bold text-orange-400 uppercase mt-1 text-center">
                        Return Requests
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>

                {/* B. LOW STOCK ALERTS (Responsive & Vertical Scroll) */}
                <View className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm flex-1 min-w-[300px]">
                  <View className="flex-row justify-between items-center mb-4 border-b border-gray-100 pb-3">
                    <View className="flex-row items-center">
                      <Feather
                        name="package"
                        size={20}
                        color="#F59E0B"
                        style={{ marginRight: 8 }}
                      />
                      <Text className="text-lg font-bold text-gray-900">
                        Low Stock Alerts
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => router.push("/Admin_side/Admin_Products")}
                    >
                      <Text className="text-blue-600 text-xs font-bold">
                        Manage
                      </Text>
                    </TouchableOpacity>
                  </View>
                  {lowStockItems.length === 0 ? (
                    <View className="items-center py-4">
                      <Text className="text-gray-400 italic">
                        Inventory looks good.
                      </Text>
                    </View>
                  ) : (
                    // Added explicit height limit and nested scrolling for vertical lists
                    <ScrollView
                      style={{ maxHeight: 240 }}
                      nestedScrollEnabled={true}
                      showsVerticalScrollIndicator={true}
                    >
                      <View className="flex-col gap-2">
                        {lowStockItems.map((item, i) => (
                          <View
                            key={i}
                            className="flex-row items-center p-3 bg-red-50/50 rounded-lg border border-red-100"
                          >
                            <Image
                              source={{
                                uri:
                                  item.products?.image_url ||
                                  "https://via.placeholder.com/50",
                              }}
                              className="w-10 h-10 rounded mr-3 bg-white"
                              resizeMode="cover"
                            />
                            <View className="flex-1 mr-2">
                              <Text
                                className="text-sm font-semibold text-gray-800"
                                numberOfLines={1}
                              >
                                {item.products?.product_name}
                              </Text>
                            </View>
                            <View className="items-end">
                              <Text className="text-base font-bold text-red-600">
                                {item.stock_quantity}
                              </Text>
                              <Text className="text-[10px] text-red-400 font-bold uppercase">
                                Left
                              </Text>
                            </View>
                          </View>
                        ))}
                      </View>
                    </ScrollView>
                  )}
                </View>

                {/* C. RECENT CHATS (Responsive) */}
                <View className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm flex-1 min-w-[300px]">
                  <View className="flex-row justify-between items-center mb-4 border-b border-gray-100 pb-3">
                    <View className="flex-row items-center">
                      <Feather
                        name="message-circle"
                        size={20}
                        color="#3B82F6"
                        style={{ marginRight: 8 }}
                      />
                      <Text className="text-lg font-bold text-gray-900">
                        New Messages
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => router.push("/Admin_side/Admin_Messages")}
                    >
                      <Text className="text-blue-600 text-xs font-bold">
                        View All
                      </Text>
                    </TouchableOpacity>
                  </View>
                  <ScrollView
                    style={{ maxHeight: 240 }}
                    nestedScrollEnabled={true}
                  >
                    <View className="gap-2">
                      {recentChats.length === 0 ? (
                        <Text className="text-gray-400 italic text-center py-4">
                          No recent messages.
                        </Text>
                      ) : (
                        recentChats.map((chat) => (
                          <TouchableOpacity
                            key={chat.user_id}
                            onPress={() =>
                              router.push("/Admin_side/Admin_Messages")
                            }
                            className="flex-row items-center p-2 hover:bg-gray-50 rounded-lg border border-transparent hover:border-gray-100"
                          >
                            <View className="w-8 h-8 bg-gray-200 rounded-full items-center justify-center mr-3">
                              {chat.avatar_url ? (
                                <Image
                                  source={{ uri: chat.avatar_url }}
                                  className="w-full h-full rounded-full"
                                />
                              ) : (
                                <Text className="font-bold text-xs">
                                  {chat.first_name?.[0]}
                                </Text>
                              )}
                            </View>
                            <View className="flex-1">
                              <Text className="text-xs font-bold text-gray-900">
                                {chat.first_name} {chat.last_name}
                              </Text>
                              <Text
                                className="text-[10px] text-gray-500"
                                numberOfLines={1}
                              >
                                {chat.last_message}
                              </Text>
                            </View>
                            <Text className="text-[10px] text-gray-400">
                              {new Date(
                                chat.last_message_at,
                              ).toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </Text>
                          </TouchableOpacity>
                        ))
                      )}
                    </View>
                  </ScrollView>
                </View>
              </View>

              {/* 3. REVENUE CHART */}
              <View className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm mb-8">
                <View className="flex-row justify-between items-center mb-6 flex-wrap gap-4">
                  <View>
                    <Text className="text-lg font-bold text-gray-900">
                      Revenue Overview
                    </Text>
                    <Text className="text-sm text-gray-500 capitalize">
                      Performance for this {selectedRange}
                    </Text>
                  </View>
                  <View className="flex-row bg-gray-100 p-1 rounded-lg">
                    {["week", "month", "year"].map((range) => (
                      <TouchableOpacity
                        key={range}
                        onPress={() => setSelectedRange(range as any)}
                        className={`px-4 py-1.5 rounded-md ${selectedRange === range ? "bg-white shadow-sm" : ""}`}
                      >
                        <Text
                          className={`text-xs font-bold capitalize ${selectedRange === range ? "text-gray-900" : "text-gray-500"}`}
                        >
                          {range}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
                <ScrollView
                  horizontal={!isDesktop}
                  showsHorizontalScrollIndicator={false}
                >
                  <LineChart
                    data={revenueChartData}
                    width={chartWidth}
                    height={220}
                    yAxisLabel="₱"
                    yAxisSuffix=""
                    yAxisInterval={1}
                    chartConfig={{
                      backgroundColor: "#ffffff",
                      backgroundGradientFrom: "#ffffff",
                      backgroundGradientTo: "#ffffff",
                      decimalPlaces: 0,
                      color: (opacity = 1) => `rgba(16, 185, 129, ${opacity})`,
                      labelColor: (opacity = 1) =>
                        `rgba(107, 114, 128, ${opacity})`,
                      style: { borderRadius: 16 },
                      propsForDots: {
                        r: "4",
                        strokeWidth: "2",
                        stroke: "#10B981",
                      },
                    }}
                    bezier
                    style={{ marginVertical: 8, borderRadius: 16 }}
                  />
                </ScrollView>
              </View>

              {/* 4. RECENT ORDERS TABLE */}
              <View className="bg-white rounded-xl border border-gray-200 shadow-sm mb-10 overflow-hidden">
                <View className="p-6 border-b border-gray-100 flex-row justify-between items-center">
                  <Text className="text-lg font-bold text-gray-900">
                    Recent Orders
                  </Text>
                  <TouchableOpacity
                    onPress={() => router.push("/Admin_side/Admin_Orders")}
                  >
                    <Text className="text-blue-600 font-medium">View All</Text>
                  </TouchableOpacity>
                </View>
                <View className="flex-row bg-gray-50 px-6 py-3 border-b border-gray-100">
                  <Text className="flex-1 font-semibold text-gray-500 text-xs uppercase">
                    Order ID
                  </Text>
                  <Text className="flex-1 font-semibold text-gray-500 text-xs uppercase">
                    Customer
                  </Text>
                  <Text className="flex-1 font-semibold text-gray-500 text-xs uppercase">
                    Product
                  </Text>
                  <Text className="flex-1 font-semibold text-gray-500 text-xs uppercase text-right">
                    Amount
                  </Text>
                  <Text className="flex-1 font-semibold text-gray-500 text-xs uppercase text-right">
                    Status
                  </Text>
                </View>
                {recentOrders.map((order) => {
                  const firstItem = order.order_items?.[0];
                  const productName =
                    firstItem?.products?.product_name || "Unknown Product";
                  const moreCount = (order.order_items?.length || 0) - 1;
                  const displayProduct =
                    moreCount > 0
                      ? `${productName} +${moreCount} more`
                      : productName;

                  return (
                    <View
                      key={order.id}
                      className="flex-row px-6 py-4 border-b border-gray-50 hover:bg-gray-50 items-center"
                    >
                      <Text className="flex-1 font-medium text-gray-900">
                        #{order.id}
                      </Text>
                      <View className="flex-1 flex-row items-center">
                        <View className="w-6 h-6 bg-gray-200 rounded-full mr-2 items-center justify-center">
                          <Text className="text-[10px] font-bold text-gray-500">
                            {order.customers?.first_name?.[0] || "?"}
                          </Text>
                        </View>
                        <Text className="text-gray-600">
                          {order.customers?.first_name || "Guest"}{" "}
                          {order.customers?.last_name || ""}
                        </Text>
                      </View>
                      <Text
                        className="flex-1 text-gray-800 text-sm font-medium"
                        numberOfLines={1}
                      >
                        {displayProduct}
                      </Text>
                      <Text className="flex-1 font-bold text-gray-900 text-right">
                        ₱{order.total_amount.toLocaleString()}
                      </Text>
                      <View className="flex-1 items-end">
                        <View
                          className={`px-3 py-1 rounded-full ${
                            order.status === "Completed"
                              ? "bg-green-100"
                              : order.status === "To Pay"
                                ? "bg-gray-100"
                                : order.status === "To Ship"
                                  ? "bg-blue-100"
                                  : "bg-orange-100"
                          }`}
                        >
                          <Text
                            className={`text-xs font-bold ${
                              order.status === "Completed"
                                ? "text-green-700"
                                : order.status === "To Pay"
                                  ? "text-gray-700"
                                  : order.status === "To Ship"
                                    ? "text-blue-700"
                                    : "text-orange-700"
                            }`}
                          >
                            {order.status}
                          </Text>
                        </View>
                      </View>
                    </View>
                  );
                })}
                {recentOrders.length === 0 && (
                  <View className="p-6 items-center">
                    <Text className="text-gray-400">No recent orders</Text>
                  </View>
                )}
              </View>
            </>
          )}
        </ScrollView>
      </View>
    </View>
  );
}
