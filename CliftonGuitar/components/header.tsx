import { supabase } from "@/lib/supabase";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  Image,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

interface NotificationItem {
  id: number;
  title: string;
  message: string;
  created_at: string;
  is_read: boolean;
}

export default function WebHeader() {
  const router = useRouter();

  // Search States
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [showResults, setShowResults] = useState(false);

  // Notification States
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const unreadCount = notifications.filter((n) => !n.is_read).length;

  // -------------------- NOTIFICATIONS --------------------
  const fetchNotifications = useCallback(async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from("notifications")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (!error) setNotifications((data as any) || []);
    } catch (error) {
      console.error("Error:", error);
    }
  }, []);

  useEffect(() => {
    fetchNotifications();

    const subscription = supabase
      .channel("header-notifications")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "notifications" },
        () => fetchNotifications(),
      )
      .subscribe();

    return () => {
      supabase.removeChannel(subscription);
    };
  }, [fetchNotifications]);

  const handleMarkAsRead = async (id: number) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)),
    );
    await supabase.from("notifications").update({ is_read: true }).eq("id", id);
  };

  const handleReadAll = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user)
      await supabase
        .from("notifications")
        .update({ is_read: true })
        .eq("user_id", user.id)
        .eq("is_read", false);
  };

  // -------------------- SEARCH --------------------
  const handleSearchChange = async (text: string) => {
    setSearchQuery(text);

    if (text.length > 0) {
      setShowResults(true);

      // 1. FIX: Select "*" to get description, discount, etc.
      const { data } = await supabase
        .from("products")
        .select("*")
        .ilike("product_name", `%${text}%`)
        .eq("is_active", true) // Ensure we only show active products
        .limit(5);

      if (data) setSearchResults(data);
    } else {
      setShowResults(false);
    }
  };

  const submitSearch = () => {
    if (searchQuery.trim()) {
      setShowResults(false);

      // Check if we have an exact match in our current results to go direct
      const exactMatch = searchResults.find(
        (p) => p.product_name.toLowerCase() === searchQuery.toLowerCase(),
      );

      if (exactMatch) {
        router.push({
          pathname: "/Client_side/products_detail",
          params: {
            id: exactMatch.product_id,
            name: exactMatch.product_name,
            price: exactMatch.price,
            imageUrl: exactMatch.image_url,
            description: exactMatch.description,
            discount: exactMatch.discount || 0,
          },
        });
      } else {
        // Fallback to list view
        router.push({
          pathname: "/Client_side/products",
          params: { search: searchQuery },
        });
      }
    }
  };

  return (
    <View className="absolute top-0 left-0 right-0 z-[100] flex-row justify-between items-center px-6 py-4 bg-[#1A1A1A]/85 backdrop-blur-sm">
      {/* Logo */}
      <TouchableOpacity onPress={() => router.push("/(tabs)/home")}>
        <Image
          source={require("@/assets/images/cliftunes_logo.png")}
          resizeMode="contain"
          className="w-[120px] h-[45px]"
          style={{ width: 120, height: 50 }}
        />
      </TouchableOpacity>

      {/* Icons */}
      <View className="flex-row items-center space-x-6">
        {/* Search Bar */}
        <View className="flex-1 max-w-[1000px] z-[101]">
          <View className="flex-row items-center bg-[#2A2A2A] rounded-full px-10 py-2.5 border border-white/10">
            <TextInput
              className="flex-1 text-white text-[15px] mr-2"
              placeholder="Search..."
              placeholderTextColor="#9CA3AF"
              value={searchQuery}
              onChangeText={handleSearchChange}
              onSubmitEditing={submitSearch}
              style={{ outlineStyle: "none" } as any} // Removes web focus outline
            />

            {searchQuery.length > 0 && (
              <TouchableOpacity
                onPress={() => {
                  setSearchQuery("");
                  setShowResults(false);
                }}
              >
                <Ionicons name="close" size={20} color="#9CA3AF" />
              </TouchableOpacity>
            )}

            <TouchableOpacity onPress={submitSearch} className="ml-2">
              <Ionicons name="search" size={20} color="white" />
            </TouchableOpacity>
          </View>

          {/* Search Results Dropdown */}
          {showResults && searchResults.length > 0 && (
            <View className="absolute top-[60px] left-0 right-0 bg-[#2A2A2A] rounded-xl shadow-2xl border border-white/10 overflow-hidden z-50">
              <ScrollView
                className="max-h-[500px]"
                showsVerticalScrollIndicator={true}
                keyboardShouldPersistTaps="handled"
              >
                {searchResults.map((result) => (
                  <TouchableOpacity
                    key={result.product_id}
                    onPress={() => {
                      // 2. FIX: Pass ALL parameters required by ProductDetailScreenWeb
                      router.push({
                        pathname: "/Client_side/products_detail",
                        params: {
                          id: result.product_id,
                          name: result.product_name,
                          price: result.price,
                          imageUrl: result.image_url,
                          description: result.description,
                          discount: result.discount || 0,
                        },
                      });
                      setShowResults(false);
                      setSearchQuery(""); // Clear search on selection
                    }}
                    className="flex-row items-center px-5 py-4 border-b border-white/5 hover:bg-white/5 transition-colors"
                  >
                    <Image
                      source={{
                        uri:
                          result.image_url || "https://via.placeholder.com/150",
                      }}
                      className="w-16 h-16 rounded-lg bg-gray-700"
                      resizeMode="cover"
                    />
                    <View className="ml-4 flex-1 justify-center">
                      <Text
                        className="text-white text-lg font-medium"
                        numberOfLines={1}
                      >
                        {result.product_name}
                      </Text>
                      <Text className="text-[#FF9500] text-base mt-1">
                        ₱{result.price?.toLocaleString()}
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={16} color="#666" />
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )}
        </View>

        <TouchableOpacity onPress={() => router.push("/(tabs)/cart")}>
          <Ionicons name="bag-outline" size={25} color="white" />
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setShowNotifications(!showNotifications)}
        >
          <View>
            <Ionicons name="notifications-outline" size={25} color="white" />
            {unreadCount > 0 && (
              <View className="absolute -top-1 -right-1 bg-red-500 rounded-full w-4 h-4 justify-center items-center">
                <Text className="text-white text-[10px] font-bold">
                  {unreadCount}
                </Text>
              </View>
            )}
          </View>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => router.push("/(tabs)/profile")}>
          <Ionicons name="person-outline" size={25} color="white" />
        </TouchableOpacity>
      </View>

      {/* Notification Dropdown */}
      {showNotifications && (
        <View className="absolute top-[75px] right-6 w-[350px] bg-[#1A1A1A] rounded-xl p-4 border border-white/10 shadow-2xl">
          <View className="flex-row justify-between mb-4">
            <Text className="text-white text-lg font-bold">Notifications</Text>
            <TouchableOpacity onPress={handleReadAll}>
              <Text className="text-[#FF9500] text-xs">Mark all as read</Text>
            </TouchableOpacity>
          </View>

          <ScrollView
            className="max-h-[350px]"
            showsVerticalScrollIndicator={false}
          >
            {notifications.length > 0 ? (
              notifications.map((n) => (
                <TouchableOpacity
                  key={n.id}
                  onPress={() => handleMarkAsRead(n.id)}
                  className={`p-3 rounded-lg mb-2 ${
                    n.is_read
                      ? "bg-[#2A2A2A]"
                      : "bg-[#333] border-l-4 border-[#FF9500]"
                  }`}
                >
                  <Text
                    className={`${n.is_read ? "font-normal" : "font-bold"} text-white`}
                  >
                    {n.title}
                  </Text>
                  <Text className="text-gray-300 text-xs">{n.message}</Text>
                </TouchableOpacity>
              ))
            ) : (
              <Text className="text-gray-400 text-center">
                No new notifications
              </Text>
            )}
          </ScrollView>
        </View>
      )}
    </View>
  );
}
