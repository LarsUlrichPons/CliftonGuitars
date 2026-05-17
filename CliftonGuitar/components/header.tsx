import { supabase } from "@/lib/supabase";
import { Feather, Ionicons } from "@expo/vector-icons";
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
  type?: string;
}

// --- LIVE COUNTDOWN CALCULATOR ---
const getCountdown = (endDateStr: string | null, now: Date) => {
  if (!endDateStr) return null; // No timer if no end date is set
  const end = new Date(endDateStr).getTime();
  const diff = end - now.getTime();

  if (diff <= 0) return { expired: true, text: "00:00:00" };

  const d = Math.floor(diff / (1000 * 60 * 60 * 24));
  const h = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const m = Math.floor((diff / 1000 / 60) % 60);
  const s = Math.floor((diff / 1000) % 60);

  const format = (num: number) => num.toString().padStart(2, "0");

  if (d > 0)
    return {
      expired: false,
      text: `${d}d ${format(h)}h ${format(m)}m ${format(s)}s`,
    };
  return { expired: false, text: `${format(h)}h ${format(m)}m ${format(s)}s` };
};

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

  // --- PROMO BANNER STATES ---
  const [promoActive, setPromoActive] = useState(false);
  const [promoMessage, setPromoMessage] = useState("");
  const [promoEndDate, setPromoEndDate] = useState<string | null>(null);

  // --- LIVE CLOCK STATE ---
  const [currentTime, setCurrentTime] = useState(new Date());

  // 1-Second tick for the live countdown
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Calculate the live countdown object
  const countdown = getCountdown(promoEndDate, currentTime);

  // Auto-hide the banner if the timer hits zero!
  const isPromoVisible = promoActive && (!countdown || !countdown.expired);

  // -------------------- FETCH DATA --------------------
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

  const fetchPromo = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from("store_settings" as any)
        .select("is_free_shipping, announcement_message, promo_end_date")
        .eq("id", 1)
        .single();

      if (data && !error) {
        const settings = data as any;
        setPromoActive(settings.is_free_shipping);
        setPromoMessage(settings.announcement_message);
        setPromoEndDate(settings.promo_end_date);
      }
    } catch (error) {
      console.error("Promo Fetch Error:", error);
    }
  }, []);

  useEffect(() => {
    fetchNotifications();
    fetchPromo();

    // Real-time listener for Notifications
    const notifSub = supabase
      .channel("header-notifications")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "notifications" },
        () => fetchNotifications(),
      )
      .subscribe();

    // Real-time listener for the Admin Promo Toggle
    const promoSub = supabase
      .channel("header-promo")
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "store_settings" },
        (payload) => {
          setPromoActive(payload.new.is_free_shipping);
          setPromoMessage(payload.new.announcement_message);
          setPromoEndDate(payload.new.promo_end_date);
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(notifSub);
      supabase.removeChannel(promoSub);
    };
  }, [fetchNotifications, fetchPromo]);

  // -------------------- HANDLERS --------------------
  const handleMarkAsRead = async (id: number, type?: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)),
    );
    await supabase.from("notifications").update({ is_read: true }).eq("id", id);
    if (type === "sale") setShowNotifications(false);
  };

  const handleReadAll = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      await supabase
        .from("notifications")
        .update({ is_read: true })
        .eq("user_id", user.id)
        .eq("is_read", false);
    }
  };

  const handleSearchChange = async (text: string) => {
    setSearchQuery(text);
    if (text.length > 0) {
      setShowResults(true);
      const { data } = await supabase
        .from("products")
        .select("*")
        .ilike("product_name", `%${text}%`)
        .eq("is_active", true)
        .limit(5);
      if (data) setSearchResults(data);
    } else {
      setShowResults(false);
    }
  };

  const submitSearch = () => {
    if (searchQuery.trim()) {
      setShowResults(false);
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
        router.push({
          pathname: "/Client_side/products",
          params: { search: searchQuery },
        });
      }
    }
  };

  return (
    <View className="absolute top-0 left-0 right-0 z-[100]">
      {/* --- GLOBAL PROMO BANNER WITH COUNTDOWN --- */}
      {isPromoVisible && promoMessage && (
        <View className="w-full bg-[#FF9500] py-2 flex-row justify-center items-center shadow-md flex-wrap px-4">
          <Feather name="zap" size={14} color="#121212" />
          <Text className="text-[#121212] font-extrabold text-[10px] sm:text-[11px] tracking-[0.2em] uppercase ml-2 text-center">
            {promoMessage}
          </Text>

          {countdown && !countdown.expired && (
            <View className="ml-3 bg-[#121212] px-2.5 py-1 rounded shadow-sm flex-row items-center">
              <Feather
                name="clock"
                size={10}
                color="#FF9500"
                style={{ marginRight: 4 }}
              />
              <Text className="text-[#FF9500] font-extrabold text-[10px] tracking-widest uppercase">
                ENDS IN: {countdown.text}
              </Text>
            </View>
          )}
        </View>
      )}

      {/* --- MAIN HEADER NAVIGATION --- */}
      <View className="flex-row justify-between items-center px-6 pt-4 pb-4 bg-[#1A1A1A]/95 backdrop-blur-md border-b border-white/5">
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
            <View className="flex-row items-center bg-[#2A2A2A] rounded-full px-6 py-2.5 border border-white/10">
              <TextInput
                className="flex-1 text-white text-[15px] mr-2"
                placeholder="Search gear..."
                placeholderTextColor="#9CA3AF"
                value={searchQuery}
                onChangeText={handleSearchChange}
                onSubmitEditing={submitSearch}
                style={{ outlineStyle: "none" } as any}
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
              <View className="absolute top-[50px] left-0 right-0 bg-[#2A2A2A] rounded-xl shadow-2xl border border-white/10 overflow-hidden z-50">
                <ScrollView
                  className="max-h-[400px]"
                  showsVerticalScrollIndicator={true}
                  keyboardShouldPersistTaps="handled"
                >
                  {searchResults.map((result) => (
                    <TouchableOpacity
                      key={result.product_id}
                      onPress={() => {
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
                        setSearchQuery("");
                      }}
                      className="flex-row items-center px-5 py-3 border-b border-white/5 hover:bg-white/5 transition-colors"
                    >
                      <Image
                        source={{
                          uri:
                            result.image_url ||
                            "https://via.placeholder.com/150",
                        }}
                        className="w-12 h-12 rounded bg-gray-700"
                        resizeMode="cover"
                      />
                      <View className="ml-4 flex-1 justify-center">
                        <Text
                          className="text-white text-sm font-medium"
                          numberOfLines={1}
                        >
                          {result.product_name}
                        </Text>
                        <Text className="text-[#FF9500] text-xs font-bold mt-1">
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
                <View className="absolute -top-1 -right-1 bg-red-500 rounded-full w-4 h-4 justify-center items-center border border-[#1A1A1A]">
                  <Text className="text-white text-[10px] font-bold">
                    {unreadCount > 9 ? "9+" : unreadCount}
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
          <View className="absolute top-[75px] right-6 w-[380px] bg-[#1A1A1A] rounded-2xl border border-white/10 shadow-2xl overflow-hidden z-[102]">
            <View className="flex-row justify-between items-center p-5 border-b border-white/5 bg-[#222]">
              <Text className="text-white text-lg font-bold">
                Notifications
              </Text>
              {unreadCount > 0 && (
                <TouchableOpacity onPress={handleReadAll}>
                  <Text className="text-[#FF9500] text-xs font-bold uppercase tracking-wider">
                    Mark all as read
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            <ScrollView
              className="max-h-[400px]"
              showsVerticalScrollIndicator={false}
            >
              {notifications.length > 0 ? (
                notifications.map((n) => {
                  const isSale = n.type === "sale";
                  const iconName = isSale ? "zap" : "box";
                  const iconColor = isSale ? "#FF9500" : "#3B82F6";
                  const iconBg = isSale ? "bg-[#FF9500]/20" : "bg-blue-500/20";

                  return (
                    <TouchableOpacity
                      key={n.id}
                      onPress={() => handleMarkAsRead(n.id, n.type)}
                      className={`p-4 border-b border-white/5 flex-row items-start gap-4 transition-colors ${n.is_read ? "bg-transparent hover:bg-white/5" : "bg-[#252525] border-l-2 border-l-[#FF9500]"}`}
                    >
                      <View
                        className={`w-10 h-10 rounded-full items-center justify-center mt-1 ${iconBg}`}
                      >
                        <Feather name={iconName} size={18} color={iconColor} />
                      </View>
                      <View className="flex-1">
                        <Text
                          className={`${n.is_read ? "text-gray-300 font-medium" : "text-white font-bold"} text-sm leading-5`}
                        >
                          {n.title}
                        </Text>
                        <Text className="text-gray-400 text-xs mt-1 leading-4">
                          {n.message}
                        </Text>
                        <Text className="text-[10px] text-gray-500 mt-2 font-medium">
                          {new Date(n.created_at).toLocaleDateString()} at{" "}
                          {new Date(n.created_at).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </Text>
                      </View>
                      {!n.is_read && (
                        <View className="w-2 h-2 rounded-full bg-[#FF9500] mt-2" />
                      )}
                    </TouchableOpacity>
                  );
                })
              ) : (
                <View className="p-8 items-center justify-center">
                  <Ionicons
                    name="notifications-off-outline"
                    size={48}
                    color="#444"
                  />
                  <Text className="text-gray-400 text-center mt-4">
                    You&apos;re all caught up!
                  </Text>
                </View>
              )}
            </ScrollView>
          </View>
        )}
      </View>
    </View>
  );
}
