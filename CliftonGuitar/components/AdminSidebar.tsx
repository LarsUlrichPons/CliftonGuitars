import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  Alert,
  Image,
  ScrollView,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { supabase } from "../lib/supabase";

type SidebarProps = {
  activeTab: string;
  isSidebarOpen: boolean;
  setIsSidebarOpen: (value: boolean) => void;
  currentUser: any;
};

// --- Small reusable red badge ---
const Badge = ({ count }: { count: number }) => {
  if (count <= 0) return null;
  return (
    <View
      style={{
        position: "absolute",
        top: -6,
        right: -8,
        backgroundColor: "#EF4444",
        borderRadius: 10,
        minWidth: 18,
        height: 18,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: 4,
        borderWidth: 1.5,
        borderColor: "#fff",
      }}
    >
      <Text
        style={{
          color: "#fff",
          fontSize: 10,
          fontWeight: "bold",
          lineHeight: 12,
        }}
      >
        {count > 99 ? "99+" : count}
      </Text>
    </View>
  );
};

export default function AdminSidebar({
  activeTab,
  isSidebarOpen,
  setIsSidebarOpen,
  currentUser,
}: SidebarProps) {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 1024;
  const showSidebar = isDesktop || isSidebarOpen;

  // ── Self-contained live counts ──────────────────────────────────────────────
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [newOrders, setNewOrders] = useState(0);

  // The statuses you care about for badge counting
  const targetOrderStatuses = [
    "To Pay",
    "Cancelled",
    "Return/Refunded",
  ] as const;

  // Count unread customer messages
  const fetchUnreadMessages = async () => {
    const { count, error } = await supabase
      .from("conversation_log")
      .select("*", { count: "exact", head: true })
      .eq("sender_type", "Customer")
      .eq("is_read", false);

    if (error) {
      console.error("Error fetching messages count:", error);
      return;
    }
    setUnreadMessages(count ?? 0);
  };

  // Count unviewed orders ONLY if they match specific statuses
  const fetchNewOrders = async () => {
    const { count, error } = await supabase
      .from("orders")
      .select("*", { count: "exact", head: true })
      .eq("is_viewed", false)
      .in("status", targetOrderStatuses);

    if (error) {
      console.error("Error fetching orders count:", error);
      return;
    }
    setNewOrders(count ?? 0);
  };

  useEffect(() => {
    fetchUnreadMessages();
    fetchNewOrders();

    // Listen for ALL changes to messages and handle notifications
    const msgChannel = supabase
      .channel("sidebar_messages")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "conversation_log" },
        (payload) => {
          fetchUnreadMessages();

          if (payload.eventType === "INSERT") {
            if (payload.new.sender_type === "Customer") {
              Alert.alert(
                "💬 New Message!",
                "You have received a new message from a customer.",
              );
            }
          }
        },
      )
      .subscribe();

    // Listen for ALL changes to orders to simply update the badge count
    const orderChannel = supabase
      .channel("sidebar_orders")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "orders" },
        () => {
          fetchNewOrders();
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(msgChannel);
      supabase.removeChannel(orderChannel);
    };
  }, []);

  // ── Menu definition ─────────────────────────────────────────────────────────
  const menuItems = [
    {
      id: "dashboard",
      name: "Dashboard",
      icon: "grid",
      route: "/Admin_side/Admin_DashBoard",
    },
    {
      id: "messages",
      name: "Messages",
      icon: "message-square",
      route: "/Admin_side/Admin_Messages",
    },
    {
      id: "products",
      name: "Products",
      icon: "package",
      route: "/Admin_side/Admin_Products",
    },
    {
      id: "orders",
      name: "Orders",
      icon: "shopping-cart",
      route: "/Admin_side/Admin_Orders",
    },
    {
      id: "customers",
      name: "Customers",
      icon: "users",
      route: "/Admin_side/Admin_Customers",
    },
    {
      id: "reports",
      name: "Reports",
      icon: "bar-chart-2",
      route: "/Admin_side/Admin_Reports",
    },
  ];

  const getBadgeCount = (id: string) => {
    if (id === "messages") return unreadMessages;
    if (id === "orders") return newOrders;
    return 0;
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.replace("/Admin_side/Admin_Login");
  };

  const handleMenuPress = (route: string) => {
    router.push(route as any);
    if (!isDesktop) setIsSidebarOpen(false);
  };

  if (!showSidebar) return null;

  return (
    <View
      className={`h-full bg-white border-r border-gray-200 z-50 ${
        isDesktop ? "w-64" : "absolute w-64 shadow-2xl"
      }`}
    >
      {/* ── Logo ── */}
      <View className="p-6 border-b border-gray-100 flex-row items-center justify-between">
        <Image
          source={require("@/assets/images/cliftunes_logo.png")}
          style={{ width: 64, height: 64 }}
          className="rounded-lg"
          resizeMode="cover"
        />
        {!isDesktop && (
          <TouchableOpacity onPress={() => setIsSidebarOpen(false)}>
            <Feather name="x" size={24} color="#9CA3AF" />
          </TouchableOpacity>
        )}
      </View>

      {/* ── Admin name ── */}
      {currentUser && (
        <View className="px-6 py-5 border-b border-gray-50 bg-gray-50/50">
          <Text
            className="text-sm font-bold text-gray-900 uppercase tracking-widest"
            numberOfLines={1}
          >
            {currentUser.user_metadata?.username || "Admin"}
          </Text>
        </View>
      )}

      {/* ── Nav links ── */}
      <ScrollView className="flex-1 px-3 pt-6">
        <Text className="text-xs font-bold text-gray-400 uppercase mb-4 ml-3">
          Admin Menu
        </Text>

        {menuItems.map((item) => {
          const count = getBadgeCount(item.id);
          const isActive = activeTab === item.id;

          return (
            <TouchableOpacity
              key={item.id}
              onPress={() => handleMenuPress(item.route)}
              className={`flex-row items-center px-4 py-3 mb-1 rounded-lg transition-all ${
                isActive ? "bg-yellow-50" : "hover:bg-gray-50"
              }`}
            >
              {/* Icon + dot badge */}
              <View style={{ position: "relative" }}>
                <Feather
                  name={item.icon as any}
                  size={20}
                  color={isActive ? "#F59E0B" : "#6B7280"}
                />
                <Badge count={count} />
              </View>

              {/* Label */}
              <Text
                className={`ml-3 font-medium ${
                  isActive ? "text-yellow-600" : "text-gray-600"
                }`}
              >
                {item.name}
              </Text>

              {/* Pill count on the right side of the row */}
              {count > 0 && (
                <View className="ml-auto bg-red-100 rounded-full px-2 py-0.5">
                  <Text className="text-red-600 text-xs font-bold">
                    {count > 99 ? "99+" : count}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* ── Logout ── */}
      <View className="p-4 border-t border-gray-100">
        <TouchableOpacity
          onPress={handleLogout}
          className="flex-row items-center px-4 py-2 hover:bg-red-50 rounded-lg"
        >
          <Feather name="log-out" size={20} color="#EF4444" />
          <Text className="ml-3 font-medium text-red-500">Sign Out</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
