import { ChatBubble } from "@/components/chatbubble";
import WebHeader from "@/components/header";
import ProfileSidebar from "@/components/ProfileSidebar";
import { supabase } from "@/lib/supabase";
import { Feather } from "@expo/vector-icons";
import { Stack, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  ScrollView,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";

// --- TYPES ---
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

const ORDER_TABS = [
  "To Pay",
  "To Ship",
  "To Receive",
  "Completed",
  "Return/Refunded",
  "Cancelled",
];

export default function ProfileWebScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isMobile = width < 768;

  // --- STATE ---
  const [profile, setProfile] = useState<any>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("To Pay");
  const [activeMenu, setActiveMenu] = useState("My Order");

  // Inline Interaction States
  const [confirmingOrderId, setConfirmingOrderId] = useState<number | null>(
    null,
  );
  const [successOrderId, setSuccessOrderId] = useState<number | null>(null);
  const [processingId, setProcessingId] = useState<number | null>(null);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        router.replace("/Client_side/login");
        return;
      }

      const { data: profileData } = await supabase
        .from("customers")
        .select("first_name, last_name, avatar_url")
        .eq("user_id", user.id)
        .single();
      setProfile(profileData);

      const { data: ordersData, error: ordersError } = await supabase
        .from("orders")
        .select(
          `
          id, status, total_amount, payment_method, cancellation_status, cancellation_reason, created_at,
          order_items ( quantity, is_rated, product_id, products ( product_id, product_name, image_url, price ) ),
          shipments ( status, actual_delivery_date )
        `,
        )
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (ordersError) throw ordersError;
      setOrders(ordersData as Order[]);
    } catch (error) {
      console.error("Error fetching data:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleConfirmReceipt = async (orderId: number) => {
    setProcessingId(orderId);
    try {
      const { error } = await supabase
        .from("orders")
        .update({ status: "Completed" })
        .eq("id", orderId);
      if (error) throw error;
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, status: "Completed" } : o)),
      );
      setConfirmingOrderId(null);
      setSuccessOrderId(orderId);
      setTimeout(() => setSuccessOrderId(null), 3000);
    } catch (error: any) {
      alert(error.message);
    } finally {
      setProcessingId(null);
    }
  };

  const filteredOrders = orders.filter((order) => {
    const isCancelPending = order.cancellation_status === "Pending";
    const isReturnProcessing = order.cancellation_status === "Processing";

    if (activeTab === "Cancelled")
      return order.status === "Cancelled" || isCancelPending;
    if (activeTab === "Return/Refunded")
      return order.status === "Return/Refunded" || isReturnProcessing;

    if (isCancelPending || isReturnProcessing) return false;

    return (order.status || "To Pay") === activeTab;
  });

  return (
    <View className="flex-1 bg-[#121212]">
      <Stack.Screen options={{ headerShown: false }} />
      <ChatBubble />
      <WebHeader />

      <ScrollView
        className="flex-1 pt-14"
        contentContainerStyle={{ flexGrow: 1, alignItems: "center" }}
        showsVerticalScrollIndicator={false}
      >
        <View
          className={`w-full max-w-[1200px] py-10 px-6 mx-auto gap-6 ${isMobile ? "flex-col" : "flex-row items-start"}`}
        >
          <ProfileSidebar
            profile={profile}
            activeMenu={activeMenu}
            isMobile={isMobile}
            onMenuPress={(item) => {
              setActiveMenu(item.label);
              if (item.action === "filter_completed") setActiveTab("Completed");
              else if (item.route) router.push(item.route as any);
              else setActiveTab("To Pay");
            }}
            onLogout={async () => {
              await supabase.auth.signOut();
              router.replace("/Client_side/login");
            }}
          />

          <View className="flex-1 bg-[#1A1A1A] rounded-xl border border-white/5 min-h-[600px] overflow-hidden">
            <View className="p-6 border-b border-white/10 flex-row justify-between items-center">
              <Text className="text-white text-xl font-bold tracking-tight">
                My Orders
              </Text>
            </View>

            <View className="flex-row border-b border-white/10 px-6">
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {ORDER_TABS.map((tab) => (
                  <TouchableOpacity
                    key={tab}
                    onPress={() => setActiveTab(tab)}
                    className={`mr-8 py-4 border-b-2 ${activeTab === tab ? "border-[#FF9500]" : "border-transparent"}`}
                  >
                    <Text
                      className={`${activeTab === tab ? "text-[#FF9500]" : "text-gray-400"} font-medium text-sm`}
                    >
                      {tab}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>

            <View className="p-6 flex-1 bg-[#1A1A1A]">
              {loading ? (
                <ActivityIndicator
                  size="large"
                  color="#FF9500"
                  className="mt-20"
                />
              ) : filteredOrders.length === 0 ? (
                <View className="flex-1 items-center justify-center py-20 opacity-30">
                  <Feather name="shopping-bag" size={64} color="#fff" />
                  <Text className="text-gray-400 mt-4">No orders found</Text>
                </View>
              ) : (
                <View className="gap-4">
                  {filteredOrders.map((order) => {
                    const firstItem = order.order_items[0];
                    const product = firstItem?.products;
                    const isRated = firstItem?.is_rated;
                    const isShipmentDelivered = order.shipments?.some(
                      (s) => s.status === "Delivered",
                    );
                    const isCancelPending =
                      order.cancellation_status === "Pending";
                    const isReturnProcessing =
                      order.cancellation_status === "Processing";
                    const isRequestActive =
                      isCancelPending || isReturnProcessing;

                    return (
                      <View
                        key={order.id}
                        className="bg-[#222] rounded-lg border border-white/5 overflow-hidden"
                      >
                        {successOrderId === order.id && (
                          <View className="absolute inset-0 z-50 bg-[#10B981] flex-row items-center justify-center gap-3">
                            <Feather
                              name="check-circle"
                              size={20}
                              color="white"
                            />
                            <Text className="text-white font-bold">
                              Order Received Successfully
                            </Text>
                          </View>
                        )}

                        <View className="p-5">
                          <View className="flex-row justify-between mb-4 pb-3 border-b border-white/5">
                            <View className="flex-row items-center gap-3">
                              <Text className="text-white text-xs font-bold uppercase tracking-tight">
                                {isCancelPending
                                  ? "Cancellation Requested"
                                  : isReturnProcessing
                                    ? "Return/Refunded"
                                    : `Order #${order.id}`}
                              </Text>
                              {isCancelPending && (
                                <View className="bg-[#FFA500]/10 px-2 py-0.5 rounded border border-[#FFA500]/30">
                                  <Text className="text-[#FF9500] text-[10px] font-bold uppercase">
                                    Waiting Approval
                                  </Text>
                                </View>
                              )}
                              {isReturnProcessing && (
                                <View className="bg-[#007AFF]/10 px-2 py-0.5 rounded border border-[#007AFF]/30">
                                  <Text className="text-[#007AFF] text-[10px] font-bold uppercase">
                                    Processing Return
                                  </Text>
                                </View>
                              )}
                            </View>
                            {!isRequestActive && (
                              <Text className="text-[#FF9500] text-xs font-bold uppercase tracking-widest">
                                {order.status}
                              </Text>
                            )}
                          </View>

                          {/* --- CLICKABLE PRODUCT AREA --- */}
                          <TouchableOpacity
                            onPress={() =>
                              router.push({
                                pathname: "/Client_side/OrderDetails",
                                params: { id: order.id },
                              })
                            }
                            activeOpacity={0.7}
                            className="flex-row items-center"
                          >
                            <Image
                              source={{
                                uri:
                                  product?.image_url ||
                                  "https://via.placeholder.com/100",
                              }}
                              className="w-16 h-16 rounded bg-[#252525]"
                              resizeMode="cover"
                            />
                            <View className="flex-1 ml-4">
                              <Text
                                className="text-white font-bold text-sm"
                                numberOfLines={1}
                              >
                                {product?.product_name || "Unknown Product"}
                              </Text>
                              <Text className="text-gray-500 text-xs mt-1">
                                Quantity: x{firstItem?.quantity}
                              </Text>
                              <Text className="text-[#FF9500] font-bold mt-1">
                                ₱{order.total_amount.toLocaleString()}
                              </Text>
                            </View>
                            <View className="p-2">
                              <Feather
                                name="chevron-right"
                                size={20}
                                color="#444"
                              />
                            </View>
                          </TouchableOpacity>

                          {!isRequestActive && (
                            <View className="mt-4 pt-4 border-t border-white/5">
                              {confirmingOrderId === order.id ? (
                                <View className="flex-row items-center justify-between bg-white/5 p-3 rounded-lg border border-white/10">
                                  <Text className="text-gray-300 text-xs font-medium">
                                    Confirm you received the items?
                                  </Text>
                                  <View className="flex-row gap-2">
                                    <TouchableOpacity
                                      onPress={() => setConfirmingOrderId(null)}
                                      className="px-3 py-1.5"
                                    >
                                      <Text className="text-gray-500 text-xs font-bold">
                                        Cancel
                                      </Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                      onPress={() =>
                                        handleConfirmReceipt(order.id)
                                      }
                                      className="bg-[#FF9500] px-4 py-1.5 rounded shadow-sm"
                                    >
                                      {processingId === order.id ? (
                                        <ActivityIndicator
                                          size="small"
                                          color="white"
                                        />
                                      ) : (
                                        <Text className="text-white text-xs font-bold">
                                          Confirm
                                        </Text>
                                      )}
                                    </TouchableOpacity>
                                  </View>
                                </View>
                              ) : (
                                <View className="flex-row justify-end gap-3">
                                  {/* View Details Button is redundant if card is clickable, but kept for clarity */}
                                  <TouchableOpacity
                                    onPress={() =>
                                      router.push({
                                        pathname: "/Client_side/OrderDetails",
                                        params: { id: order.id },
                                      })
                                    }
                                    className="px-4 py-2 rounded border border-white/10 bg-[#252525]"
                                  >
                                    <Text className="text-white text-xs font-medium">
                                      Details
                                    </Text>
                                  </TouchableOpacity>

                                  {activeTab === "To Pay" && (
                                    <TouchableOpacity
                                      onPress={() =>
                                        router.push(
                                          `/Client_side/CancelOrder?orderId=${order.id}`,
                                        )
                                      }
                                      className="px-4 py-2 rounded border border-red-500/20 bg-red-500/10"
                                    >
                                      <Text className="text-red-500 font-medium text-xs">
                                        Cancel Order
                                      </Text>
                                    </TouchableOpacity>
                                  )}

                                  {activeTab === "To Receive" && (
                                    <TouchableOpacity
                                      onPress={() =>
                                        isShipmentDelivered &&
                                        setConfirmingOrderId(order.id)
                                      }
                                      disabled={!isShipmentDelivered}
                                      className={`px-6 py-2 rounded-lg ${isShipmentDelivered ? "bg-[#FF9500]" : "bg-white/5 opacity-40"}`}
                                    >
                                      <Text
                                        className={`font-bold text-xs ${isShipmentDelivered ? "text-black" : "text-gray-500"}`}
                                      >
                                        Order Received
                                      </Text>
                                    </TouchableOpacity>
                                  )}

                                  {activeTab === "Completed" && (
                                    <>
                                      <TouchableOpacity
                                        onPress={() =>
                                          router.push(
                                            `/Client_side/Return_Refunded?orderId=${order.id}`,
                                          )
                                        }
                                        className="px-4 py-2 rounded border border-white/10 bg-[#252525]"
                                      >
                                        <Text className="text-gray-400 font-medium text-xs">
                                          Return/Refund
                                        </Text>
                                      </TouchableOpacity>
                                      <TouchableOpacity
                                        onPress={() =>
                                          router.push({
                                            pathname:
                                              "/Client_side/RateProduct",
                                            params: {
                                              orderId: order.id.toString(),
                                              productId:
                                                firstItem?.product_id.toString(),
                                            },
                                          })
                                        }
                                        className={`px-4 py-2 rounded ${isRated ? "bg-green-500/10 border border-green-500/20" : "bg-[#FF9500]"}`}
                                      >
                                        <Text
                                          className={`font-bold text-xs ${isRated ? "text-green-500" : "text-black"}`}
                                        >
                                          {isRated ? "✓ Rated" : "Rate Product"}
                                        </Text>
                                      </TouchableOpacity>
                                    </>
                                  )}
                                </View>
                              )}
                            </View>
                          )}
                        </View>

                        {isRequestActive && (
                          <View className="bg-[#1E293B] py-3 items-center border-t border-white/5">
                            <View className="flex-row items-center gap-2">
                              <Feather name="info" size={14} color="#3B82F6" />
                              <Text className="text-[#3B82F6] text-xs font-medium uppercase tracking-tighter">
                                {isCancelPending
                                  ? "Cancellation request is being reviewed by seller"
                                  : "Return request is being reviewed by seller"}
                              </Text>
                            </View>
                          </View>
                        )}
                      </View>
                    );
                  })}
                </View>
              )}
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
