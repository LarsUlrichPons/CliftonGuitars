import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import {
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
      className={`h-full bg-white border-r border-gray-200 z-50 ${isDesktop ? "w-64" : "absolute w-64 shadow-2xl"}`}
    >
      {/* 1. Logo Header */}
      <View className="p-6 border-b border-gray-100 flex-row items-center justify-between">
        <View className="flex-row items-center">
          <View className="w-8 h-8 bg-yellow-400 rounded-lg items-center justify-center mr-3">
            <Text className="font-bold text-lg">C</Text>
          </View>
          <Text className="text-xl font-extrabold text-gray-900">
            Cliftunes
          </Text>
        </View>
        {!isDesktop && (
          <TouchableOpacity onPress={() => setIsSidebarOpen(false)}>
            <Feather name="x" size={24} color="#9CA3AF" />
          </TouchableOpacity>
        )}
      </View>

      {/* 2. User Profile Card */}
      {currentUser && (
        <View className="px-4 py-6 border-b border-gray-50 bg-gray-50/50">
          <View className="flex-row items-center">
            <View className="w-10 h-10 bg-blue-600 rounded-full items-center justify-center shadow-sm">
              <Text className="text-white font-bold text-lg">
                {(currentUser?.user_metadata?.username || currentUser?.email)
                  ?.charAt(0)
                  .toUpperCase() || "A"}
              </Text>
            </View>
            <View className="ml-3">
              <Text
                className="text-sm font-bold text-gray-900"
                numberOfLines={1}
              >
                {currentUser.user_metadata?.username || "Admin User"}
              </Text>
              <Text className="text-xs text-gray-500" numberOfLines={1}>
                {currentUser.email}
              </Text>
            </View>
          </View>
        </View>
      )}

      {/* 3. Navigation Links */}
      <ScrollView className="flex-1 px-3 pt-6">
        <Text className="text-xs font-bold text-gray-400 uppercase mb-4 ml-3">
          Admin Menu
        </Text>
        {menuItems.map((item) => (
          <TouchableOpacity
            key={item.id}
            onPress={() => handleMenuPress(item.route)}
            className={`flex-row items-center px-4 py-3 mb-1 rounded-lg transition-all ${
              activeTab === item.id ? "bg-yellow-50" : "hover:bg-gray-50"
            }`}
          >
            <Feather
              name={item.icon as any}
              size={20}
              color={activeTab === item.id ? "#F59E0B" : "#6B7280"}
            />
            <Text
              className={`ml-3 font-medium ${
                activeTab === item.id ? "text-yellow-600" : "text-gray-600"
              }`}
            >
              {item.name}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* 4. Logout Footer */}
      <View className="p-4 border-t border-gray-100">
        <TouchableOpacity
          onPress={handleLogout}
          className="flex-row items-center px-4 py-2 text-red-500 hover:bg-red-50 rounded-lg"
        >
          <Feather name="log-out" size={20} color="#EF4444" />
          <Text className="ml-3 font-medium text-red-500">Sign Out</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
