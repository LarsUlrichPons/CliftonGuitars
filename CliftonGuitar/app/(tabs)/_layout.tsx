import { supabase } from "@/lib/supabase";
import { Ionicons } from "@expo/vector-icons";
import { Tabs, usePathname } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { BackHandler, Platform, Text, ToastAndroid, View } from "react-native";

const TabLayout = () => {
  const [unreadCount, setUnreadCount] = useState(0);
  const pathname = usePathname();
  const lastBackButtonPress = useRef(0);

  // --- DOUBLE BACK TO EXIT LOGIC ---
  useEffect(() => {
    const onBackPress = () => {
      const isTargetTab =
        pathname.includes("/home") || pathname.includes("/profile");

      if (isTargetTab) {
        const now = Date.now();
        const DOUBLE_PRESS_DELAY = 2000;

        if (now - lastBackButtonPress.current < DOUBLE_PRESS_DELAY) {
          BackHandler.exitApp();
          return true;
        }

        lastBackButtonPress.current = now;
        if (Platform.OS === "android") {
          ToastAndroid.show("Press back again to exit", ToastAndroid.SHORT);
        }
        return true;
      }
      return false;
    };

    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      onBackPress,
    );
    return () => subscription.remove();
  }, [pathname]);

  // --- NOTIFICATION COUNT LOGIC ---
  const fetchUnreadCount = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { count, error } = await supabase
        .from("notifications")
        .select("*", { count: "exact", head: true })
        .eq("user_id", user.id)
        .eq("is_read", false);

      if (error) throw error;
      setUnreadCount(count || 0);
    } catch (error) {
      console.error("Error fetching unread count:", error);
    }
  };

  useEffect(() => {
    fetchUnreadCount();

    const subscription = supabase
      .channel("public:notifications")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "notifications",
        },
        () => {
          fetchUnreadCount();
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(subscription);
    };
  }, []);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: "white",
        tabBarInactiveTintColor: "#9ca3af",
        tabBarShowLabel: false,
        // --- UPDATED SECTION START ---
        tabBarStyle: Platform.select({
          web: {
            display: "none", // Completely hides the tab bar on Web
          },
          default: {
            // Your original mobile styles
            backgroundColor: "#2E2F2A",
            height: 80,
            borderTopWidth: 0,
            shadowColor: "#000",
            shadowOpacity: 0.1,
            elevation: 5,
          },
        }),
        // --- UPDATED SECTION END ---
        tabBarIconStyle: {
          marginTop: 7,
        },
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: "Home",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? "home" : "home-outline"}
              color={color}
              size={28}
            />
          ),
        }}
      />

      <Tabs.Screen
        name="cart"
        options={{
          title: "Cart",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? "cart" : "cart-outline"}
              color={color}
              size={28}
            />
          ),
        }}
      />

      <Tabs.Screen
        name="notification"
        options={{
          title: "Notifications",
          tabBarIcon: ({ color, focused }) => (
            <View className="relative">
              <Ionicons
                name={focused ? "notifications" : "notifications-outline"}
                color={color}
                size={28}
              />
              {unreadCount > 0 && (
                <View className="absolute -top-1 -right-1 bg-red-500 rounded-full min-w-[18px] h-[18px] items-center justify-center">
                  <Text className="text-white text-xs font-bold px-1">
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </Text>
                </View>
              )}
            </View>
          ),
        }}
      />

      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? "person" : "person-outline"}
              color={color}
              size={28}
            />
          ),
        }}
      />
    </Tabs>
  );
};

export default TabLayout;
