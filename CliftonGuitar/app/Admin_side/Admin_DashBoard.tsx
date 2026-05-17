import { Feather } from "@expo/vector-icons";
import { Stack, useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Platform,
  ScrollView,
  StatusBar,
  Text,
  TextInput,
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

const CATEGORIES = [
  "Acoustic Guitar",
  "Electric Guitar",
  "Bass Guitar",
  "Ukulele",
  "Drums",
  "Percussion",
  "Piano",
  "Keyboards",
  "Synthesizers",
  "Violin",
  "Cello",
  "Trumpet",
  "Saxophone",
  "Flute",
  "Amplifiers",
  "Microphones",
  "Studio Gear",
  "Accessories",
  "Other",
];

// --- INTERFACES ---
interface NotificationItem {
  id: string;
  title: string;
  message: string;
  time: Date;
  read: boolean;
  type: "order" | "message" | "system";
}

interface StoreSettings {
  id: number;
  is_free_shipping: boolean;
  announcement_title: string;
  announcement_message: string;
  promo_end_date: string | null;
}

interface ActiveSale {
  category: string;
  discount: number;
  end_date: string | null;
}

// --- HELPERS ---
const formatForInput = (isoString: string | null) => {
  if (!isoString) return "";
  const d = new Date(isoString);
  if (isNaN(d.getTime())) return "";
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
};

const addDaysToNow = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString();
};

const formatDisplayDate = (isoString: string | null) => {
  if (!isoString) return "No end date set";
  const d = new Date(isoString);
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
};

// --- UPDATED LIVE TICKING COUNTDOWN CALCULATOR ---
const getCountdown = (endDateStr: string | null, now: Date) => {
  if (!endDateStr) return "ONGOING (NO END DATE)";
  const end = new Date(endDateStr).getTime();
  const diff = end - now.getTime();

  if (diff <= 0) return "EXPIRED (REQUIRES RESET)";

  const d = Math.floor(diff / (1000 * 60 * 60 * 24));
  const h = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const m = Math.floor((diff / 1000 / 60) % 60);
  const s = Math.floor((diff / 1000) % 60);

  const format = (num: number) => num.toString().padStart(2, "0");

  if (d > 0) return `ENDS IN: ${d}d ${format(h)}h ${format(m)}m ${format(s)}s`;
  return `ENDS IN: ${format(h)}h ${format(m)}m ${format(s)}s`;
};

// --- NATIVE WEB DATE PICKER COMPONENT ---
const WebDatePicker = ({
  value,
  onChange,
  min,
}: {
  value: string;
  onChange: (val: string) => void;
  min?: string;
}) => {
  if (Platform.OS === "web") {
    return React.createElement("input", {
      type: "datetime-local",
      value: value,
      min: min,
      onChange: (e: any) => onChange(e.target.value),
      style: {
        padding: "12px",
        borderRadius: "8px",
        border: "1px solid #E5E7EB",
        backgroundColor: "#F9FAFB",
        color: "#1F2937",
        outline: "none",
        width: "100%",
        fontFamily: "inherit",
        fontSize: "14px",
      },
    });
  }
  return (
    <TextInput
      value={value}
      onChangeText={onChange}
      placeholder="YYYY-MM-DD HH:MM"
      className="bg-gray-50 border border-gray-200 rounded-lg p-3 text-gray-800"
    />
  );
};

export default function Admin_DashBoard() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 1024;

  const currentLocalTime = new Date(
    new Date().getTime() - new Date().getTimezoneOffset() * 60000,
  )
    .toISOString()
    .slice(0, 16);
  const [currentTime, setCurrentTime] = useState(new Date());

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [isNotifMenuOpen, setIsNotifMenuOpen] = useState(false);
  const unreadCount = notifications.filter((n) => !n.read).length;

  const [alertInfo, setAlertInfo] = useState({ message: "", visible: false });
  const [selectedRange, setSelectedRange] = useState<"week" | "month" | "year">(
    "week",
  );
  const [stats, setStats] = useState({
    revenue: 0,
    orders: 0,
    users: 0,
    pendingShipments: 0,
  });

  // --- PROMOTION STATES ---
  const [isFreeShipping, setIsFreeShipping] = useState(false);
  const [promoTitle, setPromoTitle] = useState("Free Shipping Day!");
  const [promoMsg, setPromoMessage] = useState(
    "Enjoy free shipping on all orders today only!",
  );
  const [promoEndDate, setPromoEndDate] = useState<string>("");
  const [updatingPromo, setUpdatingPromo] = useState(false);

  // --- CATEGORY SALE STATES ---
  const [bulkCategory, setBulkCategory] = useState("");
  const [bulkDiscount, setBulkDiscount] = useState("0");
  const [saleEndDate, setSaleEndDate] = useState<string>("");
  const [updatingSale, setUpdatingSale] = useState(false);

  const [activeCategorySales, setActiveCategorySales] = useState<ActiveSale[]>(
    [],
  );

  // Widget Data States
  const [lowStockItems, setLowStockItems] = useState<any[]>([]);
  const [recentChats, setRecentChats] = useState<any[]>([]);
  const [attentionOrders, setAttentionOrders] = useState({
    cancellations: 0,
    refunds: 0,
  });
  const [revenueChartData, setRevenueChartData] = useState<{
    labels: string[];
    datasets: { data: number[] }[];
  }>({
    labels: [" "],
    datasets: [{ data: [0] }],
  });
  const [recentOrders, setRecentOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState<any>(null);

  const chartWidth = isDesktop ? width - 350 : width - 48;

  // --- 1-SECOND TICKING CLOCK ---
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const fetchUser = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) setCurrentUser(user);
    };
    fetchUser();
  }, []);

  const fetchActiveSales = async () => {
    const { data, error } = await supabase
      .from("products")
      .select("category, discount_percent, discount_end_date")
      .gt("discount_percent", 0);

    // Added !error check, and cast data 'as any[]' to silence the strict TS error
    if (data && !error) {
      const salesMap = new Map<string, ActiveSale>();

      (data as any[]).forEach((item) => {
        if (item.category && !salesMap.has(item.category)) {
          salesMap.set(item.category, {
            category: item.category,
            discount: item.discount_percent || 0,
            end_date: item.discount_end_date,
          });
        }
      });
      setActiveCategorySales(Array.from(salesMap.values()));
    }
  };

  const fetchPromoSettings = async () => {
    const { data } = await supabase
      .from("store_settings" as any)
      .select("*")
      .eq("id", 1)
      .single();
    if (data) {
      const settings = data as unknown as StoreSettings;
      setIsFreeShipping(settings.is_free_shipping);
      setPromoTitle(settings.announcement_title);
      setPromoMessage(settings.announcement_message);
      setPromoEndDate(settings.promo_end_date || "");
    }
  };

  const pushNotification = (
    title: string,
    message: string,
    type: "order" | "message" | "system",
  ) => {
    setNotifications((prev) => [
      {
        id: Date.now().toString() + Math.random().toString(),
        title,
        message,
        time: new Date(),
        read: false,
        type,
      },
      ...prev,
    ]);
    setAlertInfo({ message: title, visible: true });
    setTimeout(
      () => setAlertInfo((current) => ({ ...current, visible: false })),
      4000,
    );
  };

  const toggleFreeShipping = async () => {
    setUpdatingPromo(true);
    try {
      const newState = !isFreeShipping;
      let finalISODate = null;
      if (promoEndDate) {
        const parsedDate = new Date(promoEndDate);
        if (!isNaN(parsedDate.getTime()))
          finalISODate = parsedDate.toISOString();
      }

      const { error } = await supabase
        .from("store_settings" as any)
        .update({
          is_free_shipping: newState,
          announcement_title: promoTitle,
          announcement_message: promoMsg,
          promo_end_date: finalISODate,
        })
        .eq("id", 1);

      if (error) throw error;

      if (newState) {
        const { data: users } = await supabase
          .from("customers")
          .select("user_id");
        if (users && users.length > 0) {
          const notifications = users.map((u) => ({
            user_id: u.user_id,
            title: promoTitle,
            message: promoMsg,
            type: "sale",
          }));
          await supabase.from("notifications").insert(notifications);
        }
        if (Platform.OS !== "web")
          Alert.alert("Success", "Free shipping activated!");
        else window.alert("Free shipping activated!");
      } else {
        if (Platform.OS !== "web")
          Alert.alert("Deactivated", "Standard shipping rates restored.");
        else window.alert("Standard shipping rates restored.");
      }
      setIsFreeShipping(newState);
    } catch (err: any) {
      if (Platform.OS !== "web") Alert.alert("Error", err.message);
      else window.alert("Error: " + err.message);
    } finally {
      setUpdatingPromo(false);
    }
  };

  const handleApplyCategorySale = async () => {
    if (!bulkCategory) {
      if (Platform.OS !== "web")
        Alert.alert("Error", "Please select a category first.");
      else window.alert("Please select a category first.");
      return;
    }

    setUpdatingSale(true);
    try {
      const discountValue = parseInt(bulkDiscount) || 0;
      let finalISODate = null;
      if (saleEndDate) {
        const parsedDate = new Date(saleEndDate);
        if (!isNaN(parsedDate.getTime()))
          finalISODate = parsedDate.toISOString();
      }

      const { error: updateError } = await supabase
        .from("products")
        .update({
          discount_percent: discountValue,
          discount_end_date: finalISODate,
        })
        .eq("category", bulkCategory);

      if (updateError) throw updateError;

      if (discountValue > 0) {
        const { data: users } = await supabase
          .from("customers")
          .select("user_id");
        if (users && users.length > 0) {
          const notifications = users.map((u) => ({
            user_id: u.user_id,
            title: `${bulkCategory} Sale! 🎸`,
            message: `Massive drop! Get ${discountValue}% OFF on all ${bulkCategory} for a limited time!`,
            type: "sale",
          }));
          await supabase.from("notifications").insert(notifications);
        }
      }

      setBulkCategory("");
      setBulkDiscount("0");
      setSaleEndDate("");
      fetchActiveSales();

      const statusMsg =
        discountValue === 0
          ? `Sale removed from all ${bulkCategory} products.`
          : `${discountValue}% OFF applied to ${bulkCategory} and broadcasted!`;

      if (Platform.OS !== "web") Alert.alert("Success", statusMsg);
      else window.alert(statusMsg);
    } catch (error: any) {
      if (Platform.OS !== "web") Alert.alert("Error", error.message);
      else window.alert("Error: " + error.message);
    } finally {
      setUpdatingSale(false);
    }
  };

  useEffect(() => {
    fetchPromoSettings();
    fetchActiveSales();
  }, []);

  useFocusEffect(
    useCallback(() => {
      let ordersSubscription: any;
      let messagesSubscription: any;

      const fetchStats = async () => {
        try {
          const now = new Date();
          let startDate = new Date();
          if (selectedRange === "week") startDate.setDate(now.getDate() - 6);
          else if (selectedRange === "month")
            startDate = new Date(now.getFullYear(), now.getMonth(), 1);
          else if (selectedRange === "year")
            startDate = new Date(now.getFullYear(), 0, 1);
          const startDateStr = startDate.toISOString();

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
              labels,
              datasets: [{ data: dataPoints.length > 0 ? dataPoints : [0] }],
            });
          }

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

      ordersSubscription = supabase
        .channel("admin_dashboard_orders")
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "orders" },
          (payload) => {
            if (payload.eventType === "INSERT")
              pushNotification(
                "New Order Received!",
                `Order #${payload.new.id} has been placed.`,
                "order",
              );
            else if (payload.eventType === "UPDATE")
              pushNotification(
                "Order Updated",
                `Order #${payload.new.id} status is now ${payload.new.status}`,
                "order",
              );
            fetchStats();
          },
        )
        .subscribe();

      messagesSubscription = supabase
        .channel("admin_dashboard_messages")
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "messages" },
          () => {
            pushNotification(
              "New Message",
              "You have a new customer message.",
              "message",
            );
            fetchStats();
          },
        )
        .subscribe();

      return () => {
        if (ordersSubscription) supabase.removeChannel(ordersSubscription);
        if (messagesSubscription) supabase.removeChannel(messagesSubscription);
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
      onPress: () => router.push("/Admin_side/Admin_Orders"),
      actionText: "View Orders",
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
      onPress: () => router.push("/Admin_side/Admin_Orders"),
      actionText: "Process Now",
    },
  ];

  return (
    <View className="flex-1 bg-gray-50 flex-row relative">
      <Stack.Screen options={{ headerShown: false }} />
      <StatusBar barStyle="dark-content" />

      {alertInfo.visible && (
        <View className="absolute top-6 right-6 z-[100] bg-gray-800 flex-row items-center px-4 py-3 rounded-lg shadow-xl border border-gray-700">
          <Feather
            name="bell"
            size={18}
            color="#FBBF24"
            style={{ marginRight: 10 }}
          />
          <Text className="text-white font-medium">{alertInfo.message}</Text>
          <TouchableOpacity
            onPress={() => setAlertInfo({ message: "", visible: false })}
            className="ml-4"
          >
            <Feather name="x" size={16} color="#9CA3AF" />
          </TouchableOpacity>
        </View>
      )}

      <AdminSidebar
        activeTab="dashboard"
        isSidebarOpen={isSidebarOpen}
        setIsSidebarOpen={setIsSidebarOpen}
        currentUser={currentUser}
      />

      <View className="flex-1 h-full">
        {/* HEADER */}
        <View className="bg-white h-16 border-b border-gray-200 flex-row items-center justify-between px-6 shadow-sm z-50">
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
          <View className="relative">
            <TouchableOpacity
              onPress={() => setIsNotifMenuOpen(!isNotifMenuOpen)}
              className="p-2 rounded-full hover:bg-gray-100"
            >
              <Feather name="bell" size={22} color="#4B5563" />
              {unreadCount > 0 && (
                <View className="absolute top-1 right-2 bg-red-500 w-4 h-4 rounded-full items-center justify-center border border-white">
                  <Text className="text-white text-[10px] font-bold">
                    {unreadCount}
                  </Text>
                </View>
              )}
            </TouchableOpacity>

            {isNotifMenuOpen && (
              <View className="absolute top-12 right-0 w-80 bg-white rounded-xl shadow-2xl border border-gray-200 overflow-hidden z-50">
                <View className="p-4 border-b border-gray-100 flex-row justify-between items-center bg-gray-50">
                  <Text className="font-bold text-gray-800">Notifications</Text>
                  {unreadCount > 0 && (
                    <TouchableOpacity
                      onPress={() =>
                        setNotifications((prev) =>
                          prev.map((n) => ({ ...n, read: true })),
                        )
                      }
                    >
                      <Text className="text-xs text-blue-600 font-semibold">
                        Mark all as read
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
                <ScrollView
                  style={{ maxHeight: 300 }}
                  nestedScrollEnabled={true}
                >
                  {notifications.length === 0 ? (
                    <Text className="p-6 text-center text-gray-500 italic text-sm">
                      No recent notifications
                    </Text>
                  ) : (
                    notifications.map((notif) => (
                      <View
                        key={notif.id}
                        className={`p-4 border-b border-gray-50 flex-row items-start ${!notif.read ? "bg-blue-50/30" : "bg-white"}`}
                      >
                        <View
                          className={`w-8 h-8 rounded-full items-center justify-center mr-3 mt-1 ${notif.type === "order" ? "bg-green-100" : notif.type === "message" ? "bg-blue-100" : "bg-gray-100"}`}
                        >
                          <Feather
                            name={
                              notif.type === "order"
                                ? "shopping-bag"
                                : notif.type === "message"
                                  ? "message-square"
                                  : "info"
                            }
                            size={14}
                            color={
                              notif.type === "order"
                                ? "#10B981"
                                : notif.type === "message"
                                  ? "#3B82F6"
                                  : "#6B7280"
                            }
                          />
                        </View>
                        <View className="flex-1">
                          <Text
                            className={`text-sm ${!notif.read ? "font-bold text-gray-900" : "font-semibold text-gray-700"}`}
                          >
                            {notif.title}
                          </Text>
                          <Text className="text-xs text-gray-500 mt-1">
                            {notif.message}
                          </Text>
                        </View>
                        {!notif.read && (
                          <View className="w-2 h-2 bg-blue-500 rounded-full mt-2" />
                        )}
                      </View>
                    ))
                  )}
                </ScrollView>
              </View>
            )}
          </View>
        </View>

        <ScrollView className="flex-1 p-6" showsVerticalScrollIndicator={false}>
          {loading ? (
            <ActivityIndicator size="large" color="#F59E0B" className="mt-20" />
          ) : (
            <>
              {/* 1. MAIN STATS GRID */}
              <View className="flex-row flex-wrap gap-6 mb-8">
                {businessStats.map((stat, index) => {
                  const Wrapper = stat.onPress ? TouchableOpacity : View;
                  return (
                    <Wrapper
                      key={index}
                      onPress={stat.onPress}
                      activeOpacity={stat.onPress ? 0.7 : 1}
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
                      <View className="flex-row items-center justify-between mt-1">
                        <Text className="text-gray-500 font-medium">
                          {stat.label}
                        </Text>
                      </View>
                    </Wrapper>
                  );
                })}
              </View>

              {/* 2. LIVE PROMOTIONS TRACKER (TICKING CLOCK) */}
              <View className="mb-6 bg-white p-6 rounded-xl border border-green-100 shadow-sm w-full">
                <View className="flex-row justify-between items-center mb-6">
                  <View className="flex-row items-center">
                    <View className="bg-green-100 p-2 rounded-lg mr-3">
                      <Feather name="activity" size={20} color="#10B981" />
                    </View>
                    <View>
                      <Text className="text-lg font-bold text-gray-900">
                        Live Promotions Status
                      </Text>
                      <Text className="text-xs text-gray-500">
                        Currently active on the store
                      </Text>
                    </View>
                  </View>
                </View>

                {!isFreeShipping && activeCategorySales.length === 0 ? (
                  <View className="items-center py-6 opacity-60">
                    <Feather name="moon" size={32} color="#9CA3AF" />
                    <Text className="text-gray-500 font-medium mt-3 text-sm">
                      No active promotions
                    </Text>
                  </View>
                ) : (
                  <View className="flex-row flex-wrap gap-4">
                    {/* Free Shipping Tracker */}
                    {isFreeShipping && (
                      <View className="flex-1 min-w-[250px] p-4 bg-blue-50 border border-blue-200 rounded-xl">
                        <View className="flex-row justify-between items-start mb-2">
                          <Text className="text-blue-900 font-extrabold text-sm tracking-wide">
                            Free Shipping
                          </Text>
                          <Text className="text-[10px] font-bold bg-blue-600 text-white px-2 py-0.5 rounded uppercase">
                            Store-wide
                          </Text>
                        </View>
                        <Text className="text-xs text-blue-700 font-medium mb-3">
                          {promoTitle}
                        </Text>
                        <View className="flex-row items-center bg-gray-900 p-2.5 rounded-lg border border-gray-800 shadow-sm justify-center">
                          <Feather
                            name="clock"
                            size={14}
                            color="#FF9500"
                            style={{ marginRight: 8 }}
                          />
                          <Text className="text-sm font-extrabold text-[#FF9500] tracking-widest">
                            {getCountdown(promoEndDate, currentTime)}
                          </Text>
                        </View>
                      </View>
                    )}

                    {/* Category Sales Tracker */}
                    {activeCategorySales.map((sale, i) => (
                      <View
                        key={i}
                        className="flex-1 min-w-[250px] p-4 bg-orange-50 border border-orange-200 rounded-xl"
                      >
                        <View className="flex-row justify-between items-start mb-2">
                          <Text className="text-orange-900 font-extrabold text-sm tracking-wide">
                            {sale.category}
                          </Text>
                          <Text className="text-[10px] font-bold bg-red-600 text-white px-2 py-0.5 rounded uppercase shadow-sm">
                            -{sale.discount}% OFF
                          </Text>
                        </View>
                        <View className="flex-row items-center bg-gray-900 p-2.5 rounded-lg border border-gray-800 shadow-sm justify-center mt-3">
                          <Feather
                            name="clock"
                            size={14}
                            color="#FF9500"
                            style={{ marginRight: 8 }}
                          />
                          <Text className="text-sm font-extrabold text-[#FF9500] tracking-widest">
                            {getCountdown(sale.end_date, currentTime)}
                          </Text>
                        </View>
                      </View>
                    ))}
                  </View>
                )}
              </View>

              {/* 3. PROMOTIONS COMMAND CENTER (CONTROLS) */}
              <View className="mb-8 flex-row flex-wrap gap-6">
                {/* GLOBAL FREE SHIPPING WIDGET */}
                <View className="bg-white p-6 rounded-xl border border-blue-100 shadow-sm flex-[1.5] min-w-[300px]">
                  <View className="flex-row justify-between items-center mb-6">
                    <View className="flex-row items-center">
                      <View className="bg-blue-100 p-2 rounded-lg mr-3">
                        <Feather name="zap" size={20} color="#3B82F6" />
                      </View>
                      <View>
                        <Text className="text-lg font-bold text-gray-900">
                          Free Shipping Event
                        </Text>
                        <Text className="text-xs text-gray-500">
                          Store-wide override
                        </Text>
                      </View>
                    </View>
                    {/* VISUAL ONLY TOGGLE */}
                    <View className="flex-row items-center bg-gray-50 px-4 py-2 rounded-full border border-gray-100">
                      <Text
                        className={`text-[10px] font-bold mr-3 ${isFreeShipping ? "text-green-600" : "text-gray-400"}`}
                      >
                        {isFreeShipping ? "ACTIVE" : "OFF"}
                      </Text>
                      <View
                        className={`w-10 h-5 rounded-full px-1 justify-center ${isFreeShipping ? "bg-green-500" : "bg-gray-300"}`}
                      >
                        <View
                          className={`w-3 h-3 rounded-full bg-white transition-all ${isFreeShipping ? "self-end" : "self-start"}`}
                        />
                      </View>
                    </View>
                  </View>
                  <View className="gap-4">
                    <View>
                      <Text className="text-xs font-bold text-gray-400 uppercase mb-1">
                        Banner Title
                      </Text>
                      <TextInput
                        value={promoTitle}
                        onChangeText={setPromoTitle}
                        className="bg-gray-50 border border-gray-200 rounded-lg p-2.5 text-gray-800 text-sm"
                        style={
                          Platform.OS === "web"
                            ? ({ outlineStyle: "none" } as any)
                            : {}
                        }
                      />
                    </View>
                    <View>
                      <Text className="text-xs font-bold text-gray-400 uppercase mb-1">
                        Banner Message
                      </Text>
                      <TextInput
                        value={promoMsg}
                        onChangeText={setPromoMessage}
                        className="bg-gray-50 border border-gray-200 rounded-lg p-2.5 text-gray-800 text-sm"
                        style={
                          Platform.OS === "web"
                            ? ({ outlineStyle: "none" } as any)
                            : {}
                        }
                      />
                    </View>
                    <View>
                      <Text className="text-xs font-bold text-gray-400 uppercase mb-2 flex-row items-center">
                        <Feather
                          name="clock"
                          size={10}
                          color="#9CA3AF"
                          style={{ marginRight: 4 }}
                        />{" "}
                        Auto-End Date
                      </Text>

                      <View className="bg-gray-100 p-2.5 rounded-lg mb-2 border border-gray-200">
                        <Text
                          className={`text-sm ${promoEndDate ? "text-gray-900 font-bold" : "text-gray-500 italic"}`}
                        >
                          {formatDisplayDate(promoEndDate)}
                        </Text>
                      </View>

                      <View className="flex-row flex-wrap gap-2 mt-1">
                        {[
                          { label: "+1 Day", days: 1 },
                          { label: "+3 Days", days: 3 },
                          { label: "+1 Wk", days: 7 },
                          { label: "+2 Wks", days: 14 },
                        ].map((preset) => (
                          <TouchableOpacity
                            key={preset.label}
                            onPress={() =>
                              setPromoEndDate(addDaysToNow(preset.days))
                            }
                            className="bg-blue-50 px-2.5 py-1.5 rounded-md border border-blue-100 hover:bg-blue-100 transition-colors"
                          >
                            <Text className="text-[10px] font-bold text-blue-600">
                              {preset.label}
                            </Text>
                          </TouchableOpacity>
                        ))}
                        <TouchableOpacity
                          onPress={() => setPromoEndDate("")}
                          className="bg-gray-100 px-2.5 py-1.5 rounded-md border border-gray-200 hover:bg-gray-200 transition-colors"
                        >
                          <Text className="text-[10px] font-bold text-gray-600">
                            Clear
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </View>

                    {/* DYNAMIC SUBMIT BUTTON */}
                    <TouchableOpacity
                      onPress={toggleFreeShipping}
                      disabled={updatingPromo}
                      className={`py-3 mt-2 rounded-lg flex-row justify-center items-center ${isFreeShipping ? "bg-red-600 hover:bg-red-700" : "bg-blue-600 hover:bg-blue-700"}`}
                    >
                      {updatingPromo ? (
                        <ActivityIndicator color="white" size="small" />
                      ) : (
                        <>
                          <Feather
                            name={isFreeShipping ? "x-square" : "save"}
                            size={16}
                            color="white"
                            style={{ marginRight: 8 }}
                          />
                          <Text className="text-white font-bold">
                            {isFreeShipping
                              ? "Deactivate Event"
                              : "Launch Event & Notify"}
                          </Text>
                        </>
                      )}
                    </TouchableOpacity>
                  </View>
                </View>

                {/* CATEGORY FLASH SALE WIDGET */}
                <View className="bg-white p-6 rounded-xl border border-orange-100 shadow-sm flex-1 min-w-[300px]">
                  <View className="flex-row justify-between items-center mb-6">
                    <View className="flex-row items-center">
                      <View className="bg-orange-100 p-2 rounded-lg mr-3">
                        <Feather name="percent" size={20} color="#EA580C" />
                      </View>
                      <View>
                        <Text className="text-lg font-bold text-gray-900">
                          Category Flash Sale
                        </Text>
                        <Text className="text-xs text-gray-500">
                          Mass discount engine
                        </Text>
                      </View>
                    </View>
                  </View>
                  <View className="gap-4">
                    <View>
                      <Text className="text-xs font-bold text-gray-400 uppercase mb-1">
                        1. Select Category
                      </Text>
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        className="flex-row py-1"
                      >
                        {CATEGORIES.map((cat) => (
                          <TouchableOpacity
                            key={cat}
                            onPress={() => setBulkCategory(cat)}
                            className={`px-3 py-1.5 mr-2 rounded-lg border ${bulkCategory === cat ? "bg-orange-100 border-orange-400" : "bg-white border-gray-200"}`}
                          >
                            <Text
                              className={`text-xs font-medium ${bulkCategory === cat ? "text-orange-800" : "text-gray-600"}`}
                            >
                              {cat}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </ScrollView>
                    </View>
                    <View>
                      <Text className="text-xs font-bold text-gray-400 uppercase mb-1">
                        2. Select Discount
                      </Text>
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        className="flex-row py-1"
                      >
                        {["0", "10", "15", "20", "30", "40", "50", "75"].map(
                          (percent) => (
                            <TouchableOpacity
                              key={percent}
                              onPress={() => setBulkDiscount(percent)}
                              className={`px-3 py-1.5 mr-2 rounded-lg border ${bulkDiscount === percent ? "bg-orange-500 border-orange-500 shadow-sm" : "bg-white border-gray-200"}`}
                            >
                              <Text
                                className={`text-xs font-bold ${bulkDiscount === percent ? "text-white" : "text-gray-700"}`}
                              >
                                {percent === "0" ? "Reset" : `${percent}%`}
                              </Text>
                            </TouchableOpacity>
                          ),
                        )}
                      </ScrollView>
                    </View>
                    <View>
                      <Text className="text-xs font-bold text-gray-400 uppercase mb-2 flex-row items-center">
                        <Feather
                          name="clock"
                          size={10}
                          color="#9CA3AF"
                          style={{ marginRight: 4 }}
                        />{" "}
                        Auto-End Date
                      </Text>

                      <View className="bg-gray-100 p-2.5 rounded-lg mb-2 border border-gray-200">
                        <Text
                          className={`text-sm ${saleEndDate ? "text-gray-900 font-bold" : "text-gray-500 italic"}`}
                        >
                          {formatDisplayDate(saleEndDate)}
                        </Text>
                      </View>

                      <View className="flex-row flex-wrap gap-2 mt-1">
                        {[
                          { label: "+1 Day", days: 1 },
                          { label: "+3 Days", days: 3 },
                          { label: "+1 Wk", days: 7 },
                          { label: "+2 Wks", days: 14 },
                        ].map((preset) => (
                          <TouchableOpacity
                            key={preset.label}
                            onPress={() =>
                              setSaleEndDate(addDaysToNow(preset.days))
                            }
                            className="bg-orange-50 px-2.5 py-1.5 rounded-md border border-orange-100 hover:bg-orange-100 transition-colors"
                          >
                            <Text className="text-[10px] font-bold text-orange-600">
                              {preset.label}
                            </Text>
                          </TouchableOpacity>
                        ))}
                        <TouchableOpacity
                          onPress={() => setSaleEndDate("")}
                          className="bg-gray-100 px-2.5 py-1.5 rounded-md border border-gray-200 hover:bg-gray-200 transition-colors"
                        >
                          <Text className="text-[10px] font-bold text-gray-600">
                            Clear
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                    <TouchableOpacity
                      onPress={handleApplyCategorySale}
                      disabled={updatingSale || !bulkCategory}
                      className={`py-3 mt-2 rounded-lg flex-row justify-center items-center ${updatingSale || !bulkCategory ? "bg-orange-300" : "bg-orange-600"}`}
                    >
                      {updatingSale ? (
                        <ActivityIndicator color="white" size="small" />
                      ) : (
                        <>
                          <Feather
                            name="zap"
                            size={16}
                            color="white"
                            style={{ marginRight: 8 }}
                          />
                          <Text className="text-white font-bold">
                            Launch Flash Sale
                          </Text>
                        </>
                      )}
                    </TouchableOpacity>
                  </View>
                </View>
              </View>

              {/* 4. ATTENTION WIDGETS ROW */}
              <View className="flex-row flex-wrap gap-6 mb-8">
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

                {/* LOW STOCK WIDGET */}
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
                    <ScrollView
                      style={{ maxHeight: 240 }}
                      nestedScrollEnabled={true}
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

                {/* MESSAGES WIDGET */}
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

              {/* 5. REVENUE CHART */}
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

              {/* 6. RECENT ORDERS TABLE */}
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
                  <Text className="flex-[1.5] font-semibold text-gray-500 text-xs uppercase">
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
                          {order.customers?.first_name || "Guest"}
                        </Text>
                      </View>
                      <Text
                        className="flex-[1.5] text-gray-800 text-sm font-medium"
                        numberOfLines={1}
                      >
                        {displayProduct}
                      </Text>
                      <Text className="flex-1 font-bold text-gray-900 text-right">
                        ₱{order.total_amount.toLocaleString()}
                      </Text>
                      <View className="flex-1 items-end">
                        <View
                          className={`px-3 py-1 rounded-full ${order.status === "Completed" ? "bg-green-100" : order.status === "To Pay" ? "bg-gray-100" : order.status === "To Ship" ? "bg-blue-100" : "bg-orange-100"}`}
                        >
                          <Text
                            className={`text-xs font-bold ${order.status === "Completed" ? "text-green-700" : order.status === "To Pay" ? "text-gray-700" : order.status === "To Ship" ? "text-blue-700" : "text-orange-700"}`}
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
