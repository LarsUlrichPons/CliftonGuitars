import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter, useFocusEffect } from "expo-router";
import React, { useMemo, useRef, useState, useEffect, useCallback } from "react";
import {
  Animated,
  LayoutChangeEvent,
  PanResponder,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
  ActivityIndicator,
  Alert
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { supabase } from "../../lib/supabase";

// Notification type definition matching DB
interface NotificationItem {
  id: number;
  type: "sale" | "update" | "system";
  title: string;
  message: string;
  created_at: string;
  is_read: boolean;
}

// Helper for notification icon/dot
const getNotificationStyles = (type: NotificationItem["type"]) => {
  switch (type) {
    case "sale":
      return { dot: "bg-red-500", icon: "sale-outline" };
    case "update":
      return { dot: "bg-blue-500", icon: "truck-check-outline" };
    case "system":
      return { dot: "bg-gray-400", icon: "cog-outline" };
    default:
      return { dot: "bg-gray-400", icon: "bell-outline" };
  }
};

// Helper for relative time (e.g. "2h ago")
const getRelativeTime = (dateString: string) => {
    if (!dateString) return "";
    const date = new Date(dateString);
    const now = new Date();
    const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);
    
    let interval = seconds / 31536000;
    if (interval > 1) return Math.floor(interval) + "y ago";
    interval = seconds / 2592000;
    if (interval > 1) return Math.floor(interval) + "mo ago";
    interval = seconds / 86400;
    if (interval > 1) return Math.floor(interval) + "d ago";
    interval = seconds / 3600;
    if (interval > 1) return Math.floor(interval) + "h ago";
    interval = seconds / 60;
    if (interval > 1) return Math.floor(interval) + "m ago";
    return "Just now";
};

// --- Swipeable Notification Item ---
const SwipeableNotification = ({
  notification,
  onDelete,
}: {
  notification: NotificationItem;
  onDelete: () => void;
}) => {
  const translateX = useRef(new Animated.Value(0)).current;
  const [layoutWidth, setLayoutWidth] = useState(0);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_, gestureState) =>
          Math.abs(gestureState.dx) > Math.abs(gestureState.dy * 2),
        onPanResponderMove: (_, gestureState) => {
          if (gestureState.dx < 0) translateX.setValue(gestureState.dx);
        },
        onPanResponderRelease: (_, gestureState) => {
          const swipeThreshold = -80;
          if (gestureState.dx < swipeThreshold) {
            Animated.timing(translateX, {
              toValue: -layoutWidth,
              duration: 200,
              useNativeDriver: true,
            }).start(onDelete);
          } else {
            Animated.spring(translateX, { toValue: 0, useNativeDriver: true }).start();
          }
        },
        onPanResponderTerminate: () => {
          Animated.spring(translateX, { toValue: 0, useNativeDriver: true }).start();
        },
      }),
    [translateX, layoutWidth]
  );

  const { dot, icon } = getNotificationStyles(notification.type);

  const handleLayout = (event: LayoutChangeEvent) => {
    setLayoutWidth(event.nativeEvent.layout.width);
  };

  return (
    <View
      onLayout={handleLayout}
      className="bg-white border-b border-gray-100 overflow-hidden"
    >
      {/* Delete Background */}
      <View className="absolute right-0 top-0 bottom-0 w-20 bg-red-500 items-center justify-center">
        <Text className="text-white font-bold">DELETE</Text>
      </View>

      {/* Notification Content */}
      <Animated.View
        style={{ transform: [{ translateX }] }}
        {...panResponder.panHandlers}
        className={`flex-row p-4 items-start ${!notification.is_read ? "bg-blue-50" : "bg-white"}`}
      >
        {/* Status Dot & Icon */}
        <View className="flex-col items-center mr-3 pt-1">
          <View className={`w-2 h-2 rounded-full ${!notification.is_read ? dot : "bg-transparent"} mb-2`} />
          <MaterialCommunityIcons name={icon as any} size={26} color={!notification.is_read ? dot.replace("bg-", "#") : "#6b7280"} />
        </View>

        {/* Text Content */}
        <View className="flex-1">
          <Text className={`text-base text-[#1a1a1a] ${!notification.is_read ? "font-extrabold" : "font-semibold"}`}>
            {notification.title}
          </Text>
          <Text className="text-sm text-gray-600 mt-1">{notification.message}</Text>
          <Text className="text-xs text-gray-400 mt-2">{getRelativeTime(notification.created_at)}</Text>
        </View>
      </Animated.View>
    </View>
  );
};

// --- Main Notification Screen ---
const Notification = () => {
  const router = useRouter();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);

  // 1. Fetch Initial Data
  const fetchNotifications = async () => {
      try {
          const { data: { user } } = await supabase.auth.getUser();
          if (!user) return;

          const { data, error } = await supabase
            .from('notifications')
            .select('*')
            .eq('user_id', user.id)
            .order('created_at', { ascending: false });

          if (error) throw error;
          
          // FIX: Cast data to bypass strict null checks from DB types
          setNotifications((data as unknown) as NotificationItem[] || []);

      } catch (error) {
          console.error(error);
      } finally {
          setLoading(false);
      }
  };

  // 2. Realtime Subscription
  useEffect(() => {
      fetchNotifications();

      const subscription = supabase
        .channel('public:notifications')
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'notifications' },
          (payload) => {
              // Add new notification to top of list instantly
              const newNotif = payload.new as NotificationItem;
              setNotifications(prev => [newNotif, ...prev]);
          }
        )
        .subscribe();

      return () => {
          supabase.removeChannel(subscription);
      };
  }, []);

  const handleDelete = async (id: number) => {
      // Optimistic update
      setNotifications(prev => prev.filter(n => n.id !== id));
      // DB update
      await supabase.from('notifications').delete().eq('id', id);
  };

  const handleBack = () => router.back();

  const handleReadAll = async () => {
      // Optimistic update
      setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
      
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
          await supabase
            .from('notifications')
            .update({ is_read: true })
            .eq('user_id', user.id)
            .eq('is_read', false);
      }
  };

  const unreadCount = notifications.filter(n => !n.is_read).length;

  if (loading) {
      return (
          <View className="flex-1 justify-center items-center bg-white">
              <ActivityIndicator size="large" color="#2E2F2A" />
          </View>
      );
  }

  return (
    <View className="flex-1 bg-gray-100">
      {/* Header matches Cart layout */}
      <SafeAreaView edges={["top"]} className="bg-white border-b border-gray-200 z-10">
        <View className="flex-row items-center justify-center py-5 px-4">
          <TouchableOpacity
            onPress={handleBack}
            className="absolute left-4 p-2"
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <MaterialCommunityIcons name="chevron-left" size={30} color="#1a1a1a" />
          </TouchableOpacity>

          <Text className="text-xl font-semibold text-[#1a1a1a]">
            Notifications ({unreadCount})
          </Text>

          <TouchableOpacity
            onPress={handleReadAll}
            className="absolute right-4 p-2"
            disabled={unreadCount === 0}
          >
            <MaterialCommunityIcons
              name="check-all"
              size={22}
              color={unreadCount > 0 ? "#2563eb" : "#9ca3af"}
            />
          </TouchableOpacity>
        </View>
      </SafeAreaView>

      {/* Notifications List */}
      <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
        {notifications.length > 0 ? (
          notifications.map(n => (
            <SwipeableNotification
              key={n.id}
              notification={n}
              onDelete={() => handleDelete(n.id)}
            />
          ))
        ) : (
          <View className="p-8 items-center justify-center bg-white m-4 rounded-xl shadow-md">
            <MaterialCommunityIcons name="bell-off-outline" size={50} color="#9ca3af" />
            <Text className="text-lg font-medium text-gray-500 mt-3">You’re all caught up!</Text>
            <Text className="text-sm text-gray-400 mt-1">No new notifications.</Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
};

export default Notification;