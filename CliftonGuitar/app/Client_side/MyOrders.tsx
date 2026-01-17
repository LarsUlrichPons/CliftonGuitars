import { MaterialCommunityIcons, Feather } from "@expo/vector-icons";
import { useRouter, useLocalSearchParams, useFocusEffect } from "expo-router";
import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StatusBar,
  ScrollView,
  Platform,
  Image,
  Modal,
  Animated,
  ActivityIndicator,
  Alert,
  RefreshControl
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { BackHandler } from "react-native";
import { supabase } from "../../lib/supabase";

// --- Type Definitions ---
type Order = {
  id: number;
  status: string | null;
  total_amount: number;
  payment_method: string | null;
  cancellation_status: string | null;
  cancellation_reason: string | null;
  created_at: string | null;
  order_items: {
    quantity: number | null;
    product_id: number;
    products: {
      product_id: number; 
      product_name: string | null;
      image_url: string | null;
      price: number;
    } | null;
    is_rated: boolean | null;
  }[];
  shipments: {
    status: string | null;
    actual_delivery_date: string | null;
  }[];
};

const TABS = [
  "To Pay",
  "To Ship",
  "To Receive",
  "Completed",
  "Return/Refunded",
  "Cancelled",
];

export default function MyOrders() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const initialTab = (params.activeTab as string) || "To Pay";

  const [activeTab, setActiveTab] = useState(initialTab);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [refreshing, setRefreshing] = useState(false);
  
  // Popup States
  const [showConfirmPopup, setShowConfirmPopup] = useState(false);
  const [showSuccessPopup, setShowSuccessPopup] = useState(false);
  const [selectedOrderId, setSelectedOrderId] = useState<number | null>(null);
  
  const [fadeAnim] = useState(new Animated.Value(0));

  const HEADER_TOP_PADDING = Platform.OS === "android" ? (StatusBar.currentHeight || 50) + 10 : 60;

  // Modified Fetch to include shipments
  const fetchOrders = async (isRefreshing = false) => {
    if (!isRefreshing) setLoading(true);
    
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from('orders')
        .select(`
          id,
          status,
          total_amount,
          payment_method,
          cancellation_status,
          cancellation_reason,
          created_at,
          order_items (
            quantity,
            is_rated,
            product_id,
            products (
              product_id,
              product_name,
              image_url,
              price
            )
          ),
          shipments (
            status,
            actual_delivery_date
          )
        `)
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setOrders(data as Order[]); 

    } catch (error) {
      console.error("Error fetching orders:", error);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchOrders(true);
    setRefreshing(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchOrders();
      const onBackPress = () => {
        router.replace("/(tabs)/profile");
        return true;
      };
      const backHandler = BackHandler.addEventListener("hardwareBackPress", onBackPress);
      return () => backHandler.remove();
    }, [])
  );

  useEffect(() => {
    fetchOrders();
  }, [activeTab]);

  // --- FILTER LOGIC ---
  const filteredOrders = orders.filter((order) => {
    const isPendingCancel = order.cancellation_status === 'Pending';
    
    if (activeTab === "Cancelled") {
        return order.status === "Cancelled" || isPendingCancel;
    }

    if (activeTab === "Return/Refunded") {
        return order.status === "Return/Refunded";
    }

    if ((order.status || 'To Pay') === activeTab) {
        if (isPendingCancel) return false;
        return true;
    }
    
    return false;
  });

  const scrollRef = React.useRef<ScrollView>(null);

  useEffect(() => {
    const index = TABS.findIndex(tab => tab === activeTab);
    if (scrollRef.current && index >= 0) {
      scrollRef.current.scrollTo({ x: index * 100, animated: true });
    }
  }, [activeTab]);

  const handleOrderPress = (orderId: number, currentStatus: string | null) => {
    router.push(`/Client_side/OrderDetails?id=${orderId}&status=${currentStatus || ''}`);
  };

  // ACTION: Click "Order Received"
  const handleOrderReceivedPress = (orderId: number) => {
    setSelectedOrderId(orderId);
    setShowConfirmPopup(true);
    Animated.timing(fadeAnim, { toValue: 1, duration: 200, useNativeDriver: true }).start();
  };

  // ACTION: Confirm Receipt (Updates Database)
  const confirmReceipt = async () => {
    if (!selectedOrderId) return;

    try {
        const { error } = await supabase
            .from('orders')
            .update({ status: 'Completed' })
            .eq('id', selectedOrderId);

        if (error) throw error;

        setOrders(prev => prev.map(o => o.id === selectedOrderId ? { ...o, status: 'Completed' } : o));
        
        setShowConfirmPopup(false);
        setTimeout(() => {
             setShowSuccessPopup(true);
             Animated.timing(fadeAnim, { toValue: 1, duration: 200, useNativeDriver: true }).start();
        }, 300);

    } catch (error: any) {
        Alert.alert("Error", error.message);
        setShowConfirmPopup(false);
    }
  };

  const closeSuccessPopup = () => {
      setShowSuccessPopup(false);
      setActiveTab('Completed');
  };
  
  const handleCancelOrder = (orderId: number) => {
    router.push(`/Client_side/CancelOrder?orderId=${orderId}`);
};

  const handleRateProduct = (orderId: number, productId: number) => {
    router.push({
      pathname: "/Client_side/RateProduct",
      params: { 
          orderId: orderId.toString(),
          productId: productId.toString()
      }
    });
};

  const handleRequestRefundReturn = (orderId: number) => {
      router.push(`/Client_side/Return_Refunded?orderId=${orderId}`);
  };

  const getCancellationStatusColor = (status: string | null) => {
    switch (status) {
      case "Pending": return "bg-orange-100";
      case "Processing": return "bg-blue-100";
      case "Cancelled": return "bg-green-100";
      case "Rejected": return "bg-red-100";
      default: return "bg-gray-100";
    }
  };

  const getCancellationStatusText = (status: string | null, type: "cancel" | "return" = "cancel") => {
    switch (status) {
      case "Pending": return "Waiting for Approval";
      case "Processing": return type === "return" ? "Processing Return" : "Processing Cancellation";
      case "Cancelled": return type === "return" ? "Return Successful" : "Successfully Cancelled";
      case "Rejected": return type === "return" ? "Return Rejected" : "Cancellation Rejected";
      default: return type === "return" ? "Returned" : "Cancelled";
    }
  };
  
  const getTextColor = (status: string | null) => {
     switch (status) {
      case "Pending": return "text-orange-600";
      case "Processing": return "text-blue-600";
      case "Cancelled": return "text-green-600";
      case "Rejected": return "text-red-600";
      default: return "text-gray-600";
    } 
  }

  const OrderCard = ({ order }: { order: Order }) => {
    const firstItem = order.order_items?.[0];
    const productInfo = firstItem?.products;
    const isRated = firstItem?.is_rated;

    const isPayable = order.status === "To Pay";
    const isCompleted = order.status === "Completed";
    const isToReceive = order.status === "To Receive";
    const isCancelled = order.status === "Cancelled";
    const isReturned = order.status === "Return/Refunded";
    const isPendingCancel = order.cancellation_status === "Pending";
    const canCancel = order.status === "To Pay" && !isPendingCancel;

    // --- NEW LOGIC: Check if shipment is marked as 'Delivered' ---
    const isShipmentDelivered = order.shipments?.some(
        s => s.status === 'Delivered'
    );

    return (
      <TouchableOpacity 
        onPress={() => handleOrderPress(order.id, order.status)}
        className="bg-white mx-4 mb-4 rounded-xl shadow-sm border border-gray-100 overflow-hidden"
      >
        <View className="flex-row justify-between items-center p-4 border-b border-gray-100">
          <View className="flex-row items-center">
            <Text className="text-sm font-semibold text-gray-500 mr-2">
              {isPendingCancel ? 'Cancellation Requested' : order.status}
            </Text>
            {(isCancelled || isReturned || isPendingCancel) && order.cancellation_status && (
              <View className={`px-2 py-1 rounded-full ${getCancellationStatusColor(order.cancellation_status)}`}>
                <Text className={`text-xs font-medium ${getTextColor(order.cancellation_status)}`}>
                  {getCancellationStatusText(order.cancellation_status, isReturned ? "return" : "cancel")}
                </Text>
              </View>
            )}
          </View>
          <Feather name="chevron-right" size={18} color="#9ca3af" />
        </View>

        <View className="flex-row items-center p-4">
          <Image
            source={{ uri: productInfo?.image_url || 'https://via.placeholder.com/100' }}
            className="w-16 h-16 rounded mr-4 bg-gray-100"
            resizeMode="cover"
          />
          <View className="flex-1">
            <Text className="text-base font-medium text-black mb-1" numberOfLines={1}>
              {productInfo?.product_name || 'Unknown Product'}
            </Text>
            <Text className="text-xl font-medium text-red-600">
              ₱{(order.total_amount || 0).toLocaleString("en-PH")}
            </Text>
            <Text className="text-sm text-gray-500 mt-1">
              Quantity: x{firstItem?.quantity || 1} {order.order_items.length > 1 ? `(+${order.order_items.length - 1} more)` : ''}
            </Text>
          </View>
        </View>

        {/* Actions */}
        <View className="flex-row justify-end p-4 border-t border-gray-100">
          {canCancel && (
            <TouchableOpacity
              onPress={(e) => {
                e.stopPropagation();
                handleCancelOrder(order.id);
              }}
              className="bg-red-500 px-4 py-2 rounded-lg mr-3"
            >
              <Text className="text-white font-medium">Cancel</Text>
            </TouchableOpacity>
          )}

            {isToReceive && (
              <TouchableOpacity
                onPress={(e) => {
                  e.stopPropagation();
                  // Only allow action if delivered
                  if (isShipmentDelivered) {
                    handleOrderReceivedPress(order.id);
                  }
                }}
                disabled={!isShipmentDelivered}
                className={`px-4 py-2 rounded-lg mr-3 ${
                    isShipmentDelivered ? "bg-[#2E2F2A]" : "bg-gray-300"
                }`}
              >
                <Text className={`font-medium ${
                    isShipmentDelivered ? "text-white" : "text-gray-500"
                }`}>
                    Order Received
                </Text>
              </TouchableOpacity>
            )}

            {isCompleted && (
              <>
                <TouchableOpacity
                  onPress={(e) => {
                    e.stopPropagation();
                    handleRateProduct(order.id, firstItem?.product_id || 0);
                  }}
                  disabled={isRated || !firstItem}
                  className={`px-4 py-2 rounded-lg mr-3 ${
                    isRated 
                      ? 'bg-green-100 border border-green-300' 
                      : !firstItem 
                        ? 'bg-gray-300' 
                        : 'bg-yellow-400'
                  }`}
                >
                  <Text className={`font-medium ${
                    isRated 
                      ? 'text-green-700' 
                      : !firstItem 
                        ? 'text-gray-500' 
                        : 'text-black'
                  }`}>
                    {isRated ? '✓ Product Rated' : 'Rate Product'}
                  </Text>
                </TouchableOpacity>
                
                <TouchableOpacity
                  onPress={(e) => {
                    e.stopPropagation();
                    handleRequestRefundReturn(order.id);
                  }}
                  className="bg-gray-600 px-4 py-2 rounded-lg"
                >
                  <Text className="text-white font-medium">Refund/Return</Text>
                </TouchableOpacity>
              </>
            )}
        </View>

        {/* Info Messages */}
        {(isCancelled || isReturned || isPendingCancel) && (order.cancellation_status === "Processing" || order.cancellation_status === "Pending") && (
          <View className="px-4 py-3 bg-blue-50 border-t border-blue-100">
            <Text className="text-sm text-blue-700 text-center">
              {isReturned
                ? "Your return request is being reviewed by the seller"
                : "Your cancellation request is being reviewed by the seller"}
            </Text>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-white">
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
      <View className="flex-1 bg-gray-100">
        {/* HEADER */}
        <View
          style={{ paddingTop: HEADER_TOP_PADDING }}
          className="flex-row items-center justify-start bg-white px-4 py-4 border-b border-gray-200"
        >
          <TouchableOpacity onPress={() => router.replace("/(tabs)/profile")} className="p-2 mr-3">
            <MaterialCommunityIcons name="chevron-left" size={28} color="#1a1a1a" />
          </TouchableOpacity>
          <Text className="text-xl font-bold text-black">My Purchase</Text>
        </View>

        {/* TABS */}
        <View className="bg-white border-b border-gray-200">
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            className="mt-2"
            ref={scrollRef}
            contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 10, gap: 14 }}
          >
            {TABS.map((tab) => (
              <TouchableOpacity
                key={tab}
                onPress={() => setActiveTab(tab)}
                className={`py-2 rounded-full border ${
                  activeTab === tab ? "border-[#FF9500] bg-[#FFF4E5]" : "border-gray-300 bg-transparent"
                }`}
                style={{ paddingHorizontal: 20 }}
              >
                <Text className={`text-sm font-semibold ${activeTab === tab ? "text-[#FF9500]" : "text-gray-700"}`} numberOfLines={1}>
                  {tab}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* LIST */}
        {/* 5. Attached RefreshControl */}
        <ScrollView 
          className="flex-1 pt-3"
          refreshControl={
            <RefreshControl 
              refreshing={refreshing} 
              onRefresh={onRefresh}
              colors={['#FF9500']} 
              tintColor="#FF9500"
            />
          }
        >
          {loading ? (
             <View className="pt-20"><ActivityIndicator size="large" color="#FF9500" /></View>
          ) : filteredOrders.length > 0 ? (
            filteredOrders.map((order) => (
              <OrderCard key={order.id} order={order} />
            ))
          ) : (
            <View className="items-center justify-center p-10 mt-10">
              <Text className="text-gray-500 text-lg">No orders found in {activeTab}.</Text>
            </View>
          )}
          <View className="h-20" />
        </ScrollView>

        {/* 1. CONFIRMATION MODAL */}
        <Modal visible={showConfirmPopup} transparent animationType="none" onRequestClose={() => setShowConfirmPopup(false)}>
            <View className="flex-1 justify-center items-center bg-black/50">
                <Animated.View 
                  style={{ opacity: fadeAnim, transform: [{ scale: fadeAnim.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) }] }}
                  className="bg-white rounded-2xl p-6 mx-4 w-80 shadow-lg"
                >
                  <View className="items-center mb-4">
                    <View className="w-12 h-12 bg-orange-100 rounded-full items-center justify-center mb-3">
                      <Feather name="package" size={24} color="#F59E0B" />
                    </View>
                    <Text className="text-xl font-bold text-gray-800">Order Received?</Text>
                  </View>
                  <View className="items-center mb-6">
                    <Text className="text-base text-gray-600 text-center leading-6">
                        Have you received your order? This action is final and cannot be undone.
                    </Text>
                  </View>
                  
                  <View className="flex-row gap-3">
                      <TouchableOpacity onPress={() => setShowConfirmPopup(false)} className="flex-1 bg-gray-200 py-3 rounded-xl">
                        <Text className="text-gray-700 text-center font-bold text-base">Cancel</Text>
                      </TouchableOpacity>
                      <TouchableOpacity onPress={confirmReceipt} className="flex-1 bg-green-600 py-3 rounded-xl">
                        <Text className="text-white text-center font-bold text-base">Confirm</Text>
                      </TouchableOpacity>
                  </View>
                </Animated.View>
            </View>
        </Modal>

        {/* 2. SUCCESS MODAL */}
        <Modal visible={showSuccessPopup} transparent animationType="none" onRequestClose={closeSuccessPopup}>
            <View className="flex-1 justify-center items-center bg-black/50">
                <Animated.View 
                  style={{ opacity: fadeAnim, transform: [{ scale: fadeAnim.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) }] }}
                  className="bg-white rounded-2xl p-6 mx-4 w-80 shadow-lg"
                >
                  <View className="items-center mb-4">
                    <View className="w-12 h-12 bg-green-100 rounded-full items-center justify-center mb-3">
                      <Feather name="check-circle" size={24} color="#10B981" />
                    </View>
                    <Text className="text-xl font-bold text-gray-800">Completed</Text>
                  </View>
                  <View className="items-center mb-6">
                    <Text className="text-base text-gray-600 text-center leading-6">
                        Thank you for shopping with us, You can now rate your products.
                    </Text>
                  </View>
                  <TouchableOpacity onPress={closeSuccessPopup} className="bg-green-500 py-3 rounded-xl mt-2 w-full">
                    <Text className="text-white text-center font-bold text-base">OK</Text>
                  </TouchableOpacity>
                </Animated.View>
            </View>
        </Modal>

      </View>
    </SafeAreaView>
  );
}