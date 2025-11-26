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
  Alert,
  RefreshControl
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

// Custom Alert Component
interface CustomAlertProps {
  visible: boolean;
  title: string;
  message: string;
  type?: "success" | "error" | "info";
  confirmText?: string;
  onConfirm?: () => void;
  onClose?: () => void;
}

const CustomAlert: React.FC<CustomAlertProps> = ({
  visible,
  title,
  message,
  type = "info",
  confirmText = "OK",
  onConfirm,
  onClose
}) => {
  const [fadeAnim] = useState(new Animated.Value(0));

  useEffect(() => {
    if (visible) {
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }).start();
    } else {
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }).start();
    }
  }, [visible]);

  if (!visible) return null;

  const getAlertStyles = () => {
    switch (type) {
      case "success":
        return {
          bgColor: "bg-green-50",
          borderColor: "border-green-200",
          iconColor: "#10B981",
          iconName: "check-circle",
          buttonBg: "bg-green-500",
          textColor: "text-green-800"
        };
      case "error":
        return {
          bgColor: "bg-red-50",
          borderColor: "border-red-200",
          iconColor: "#EF4444",
          iconName: "alert-circle",
          buttonBg: "bg-red-500",
          textColor: "text-red-800"
        };
      default:
        return {
          bgColor: "bg-blue-50",
          borderColor: "border-blue-200",
          iconColor: "#3B82F6",
          iconName: "information",
          buttonBg: "bg-blue-500",
          textColor: "text-blue-800"
        };
    }
  };

  const styles = getAlertStyles();

  const handleConfirm = () => {
    if (onConfirm) {
      onConfirm();
    } else if (onClose) {
      onClose();
    }
  };

  return (
    <View className="absolute inset-0 justify-center items-center bg-black/50 z-50">
      <Animated.View 
        style={{ 
          opacity: fadeAnim,
          transform: [{ 
            scale: fadeAnim.interpolate({ 
              inputRange: [0, 1], 
              outputRange: [0.8, 1] 
            }) 
          }] 
        }}
        className={`bg-white rounded-2xl p-6 mx-4 w-80 shadow-lg border ${styles.borderColor}`}
      >
        <View className="items-center mb-4">
          <View className={`w-12 h-12 ${styles.bgColor} rounded-full items-center justify-center mb-3`}>
            <MaterialCommunityIcons 
              name={styles.iconName as any} 
              size={24} 
              color={styles.iconColor} 
            />
          </View>
          <Text className="text-xl font-bold text-gray-800">{title}</Text>
        </View>
        
        <View className="items-center mb-6">
          <Text className={`text-base text-center leading-6 ${styles.textColor}`}>
            {message}
          </Text>
        </View>
        
        <View className="flex-row gap-3">
          {onClose && (
            <TouchableOpacity 
              onPress={onClose}
              className="flex-1 bg-gray-200 py-3 rounded-xl"
            >
              <Text className="text-gray-700 text-center font-bold text-base">Cancel</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity 
            onPress={handleConfirm}
            className={`flex-1 ${styles.buttonBg} py-3 rounded-xl`}
          >
            <Text className="text-white text-center font-bold text-base">{confirmText}</Text>
          </TouchableOpacity>
        </View>
      </Animated.View>
    </View>
  );
};

// Helper for notification icon/dot
const getNotificationStyles = (type: NotificationItem["type"]) => {
  switch (type) {
    case "sale":
      return { dot: "bg-red-500", icon: "sale-outline", color: "#ef4444" };
    case "update":
      return { dot: "bg-blue-500", icon: "truck-check-outline", color: "#3b82f6" };
    case "system":
      return { dot: "bg-gray-400", icon: "cog-outline", color: "#9ca3af" };
    default:
      return { dot: "bg-gray-400", icon: "bell-outline", color: "#9ca3af" };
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

// --- Notification Item Component ---
const NotificationItem = ({
  notification,
  onMarkAsRead,
}: {
  notification: NotificationItem;
  onMarkAsRead: (id: number) => void;
}) => {
  const [isPressed, setIsPressed] = useState(false);

  const handlePress = () => {
    if (!notification.is_read) {
      setIsPressed(true);
      onMarkAsRead(notification.id);
      // Reset pressed state after animation
      setTimeout(() => setIsPressed(false), 200);
    }
  };

  const { dot, icon, color } = getNotificationStyles(notification.type);

  return (
    <TouchableOpacity
      onPress={handlePress}
      activeOpacity={0.7}
      className={`bg-white border-b border-gray-100 ${isPressed ? "bg-blue-50" : ""}`}
    >
      <View className={`flex-row p-4 items-start ${!notification.is_read ? "bg-blue-50" : "bg-white"}`}>
        {/* Status Dot & Icon */}
        <View className="flex-col items-center mr-3 pt-1">
          <View className={`w-2 h-2 rounded-full ${!notification.is_read ? dot : "bg-transparent"} mb-2`} />
          <MaterialCommunityIcons 
            name={icon as any} 
            size={26} 
            color={!notification.is_read ? color : "#9ca3af"} 
          />
        </View>

        {/* Text Content */}
        <View className="flex-1">
          <Text className={`text-base text-[#1a1a1a] ${!notification.is_read ? "font-extrabold" : "font-semibold"}`}>
            {notification.title}
          </Text>
          <Text className={`text-sm mt-1 ${!notification.is_read ? "text-gray-800" : "text-gray-600"}`}>
            {notification.message}
          </Text>
          <Text className="text-xs text-gray-400 mt-2">
            {getRelativeTime(notification.created_at)}
          </Text>
        </View>

        {/* Read Status Indicator */}
        {!notification.is_read && (
          <View className="ml-2 pt-1">
            <View className="w-3 h-3 rounded-full bg-blue-500" />
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
};

// --- Main Notification Screen ---
const Notification = () => {
  const router = useRouter();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Custom Alert States
  const [showErrorAlert, setShowErrorAlert] = useState(false);
  const [showSuccessAlert, setShowSuccessAlert] = useState(false);
  const [alertConfig, setAlertConfig] = useState({
    title: "",
    message: "",
    type: "info" as "success" | "error" | "info"
  });

  // Show custom alert
  const showAlert = (title: string, message: string, type: "success" | "error" | "info" = "info") => {
    setAlertConfig({ title, message, type });
    if (type === "error") {
      setShowErrorAlert(true);
    } else {
      setShowSuccessAlert(true);
    }
  };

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
          
          setNotifications((data as unknown) as NotificationItem[] || []);

      } catch (error) {
          console.error("Error fetching notifications:", error);
          showAlert("Error", "Failed to load notifications", "error");
      } finally {
          setLoading(false);
          setRefreshing(false);
      }
  };

  // 2. Realtime Subscription
  useEffect(() => {
      fetchNotifications();

      const subscription = supabase
        .channel('public:notifications')
        .on(
          'postgres_changes',
          { 
            event: '*', // Listen to all changes
            schema: 'public', 
            table: 'notifications' 
          },
          (payload) => {
            if (payload.eventType === 'INSERT') {
              // Add new notification to top of list instantly
              const newNotif = payload.new as NotificationItem;
              setNotifications(prev => [newNotif, ...prev]);
            } else if (payload.eventType === 'UPDATE') {
              // Update existing notification
              const updatedNotif = payload.new as NotificationItem;
              setNotifications(prev => 
                prev.map(n => n.id === updatedNotif.id ? updatedNotif : n)
              );
            }
          }
        )
        .subscribe();

      return () => {
          supabase.removeChannel(subscription);
      };
  }, []);

  // Mark single notification as read
  const handleMarkAsRead = async (id: number) => {
    // Optimistic update
    setNotifications(prev => 
      prev.map(n => n.id === id ? { ...n, is_read: true } : n)
    );
    
    try {
      const { error } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('id', id);

      if (error) throw error;
    } catch (error) {
      console.error("Error marking notification as read:", error);
      // Revert optimistic update on error
      setNotifications(prev => 
        prev.map(n => n.id === id ? { ...n, is_read: false } : n)
      );
      showAlert("Error", "Failed to mark notification as read", "error");
    }
  };

  const handleBack = () => router.back();

  const handleReadAll = async () => {
    if (unreadCount === 0) return;

    // Optimistic update
    setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
    
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { error } = await supabase
          .from('notifications')
          .update({ is_read: true })
          .eq('user_id', user.id)
          .eq('is_read', false);

        if (error) throw error;
        
        showAlert("Success", "All notifications marked as read", "success");
      }
    } catch (error) {
      console.error("Error marking all as read:", error);
      // Revert optimistic update on error
      fetchNotifications(); // Reload original state
      showAlert("Error", "Failed to mark all notifications as read", "error");
    }
  };

  const handleRefresh = () => {
    setRefreshing(true);
    fetchNotifications();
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
      {/* Custom Alerts */}
      <CustomAlert
        visible={showErrorAlert}
        title={alertConfig.title}
        message={alertConfig.message}
        type="error"
        confirmText="OK"
        onClose={() => setShowErrorAlert(false)}
      />

      <CustomAlert
        visible={showSuccessAlert}
        title={alertConfig.title}
        message={alertConfig.message}
        type="success"
        confirmText="OK"
        onClose={() => setShowSuccessAlert(false)}
      />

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
            Notifications {unreadCount > 0 && `(${unreadCount})`}
          </Text>

          {unreadCount > 0 && (
            <TouchableOpacity
              onPress={handleReadAll}
              className="absolute right-4 p-2"
            >
              <MaterialCommunityIcons
                name="check-all"
                size={22}
                color="#2563eb"
              />
            </TouchableOpacity>
          )}
        </View>
      </SafeAreaView>

      {/* Notifications List */}
      <ScrollView 
        className="flex-1" 
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={["#2563eb"]}
            tintColor="#2563eb"
          />
        }
      >
        {notifications.length > 0 ? (
          notifications.map(n => (
            <NotificationItem
              key={n.id}
              notification={n}
              onMarkAsRead={handleMarkAsRead}
            />
          ))
        ) : (
          <View className="p-8 items-center justify-center bg-white m-4 rounded-xl shadow-md">
            <MaterialCommunityIcons name="bell-off-outline" size={50} color="#9ca3af" />
            <Text className="text-lg font-medium text-gray-500 mt-3">You re all caught up!</Text>
            <Text className="text-sm text-gray-400 mt-1">No new notifications.</Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
};

export default Notification;