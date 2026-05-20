import { ChatBubble } from "@/components/chatbubble";
import WebHeader from "@/components/header";
import ProfileSidebar from "@/components/ProfileSidebar";
import { supabase } from "@/lib/supabase";
import { Feather, Ionicons } from "@expo/vector-icons";
import { Stack, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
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

// --- COMPONENT: CUSTOM MODAL ---
const CustomModal = ({
  visible,
  title,
  message,
  type,
  onConfirm,
}: {
  visible: boolean;
  title: string;
  message: string;
  type: "success" | "error";
  onConfirm: () => void;
}) => {
  if (!visible) return null;
  const isError = type === "error";

  return (
    <Modal animationType="fade" transparent={true} visible={visible}>
      <View className="flex-1 items-center justify-center bg-black/80 p-6 z-50">
        <View className="bg-[#1A1A1A] rounded-xl w-full max-w-sm p-8 border border-white/10 shadow-2xl items-center">
          <Ionicons
            name={isError ? "alert-circle" : "checkmark-circle"}
            size={56}
            color={isError ? "#EF4444" : "#4ADE80"}
            className="mb-4"
          />
          <Text className="text-xl font-bold text-white text-center mb-2">
            {title}
          </Text>
          <Text className="text-gray-400 text-center mb-8 leading-5">
            {message}
          </Text>
          <TouchableOpacity
            onPress={onConfirm}
            className="w-full py-3 rounded-lg bg-[#FF9500] hover:bg-[#e68600] items-center transition-colors"
          >
            <Text className="text-black font-bold uppercase tracking-widest text-sm">
              OK
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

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

  // Interaction States
  const [confirmingOrderId, setConfirmingOrderId] = useState<number | null>(
    null,
  );
  const [processingId, setProcessingId] = useState<number | null>(null);

  // Modal State
  const [modalVisible, setModalVisible] = useState(false);
  const [modalConfig, setModalConfig] = useState({
    title: "",
    message: "",
    type: "success" as "success" | "error",
  });

  const showModal = (
    title: string,
    message: string,
    type: "success" | "error",
  ) => {
    setModalConfig({ title, message, type });
    setModalVisible(true);
  };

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
  }, [router]);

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
      showModal(
        "Success!",
        "Order marked as received. You can now rate your items.",
        "success",
      );
    } catch (error: any) {
      showModal("Error", error.message, "error");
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

      <CustomModal
        visible={modalVisible}
        title={modalConfig.title}
        message={modalConfig.message}
        type={modalConfig.type}
        onConfirm={() => setModalVisible(false)}
      />

      <ScrollView
        className="flex-1 pt-14"
        contentContainerStyle={{ flexGrow: 1, alignItems: "center" }}
        showsVerticalScrollIndicator={false}
      >
        <View
          className={`w-full max-w-[1200px] pt-[85px] py-10 px-6 mx-auto gap-6 ${isMobile ? "flex-col" : "flex-row items-start"}`}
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
          />

          <View className="flex-1 bg-[#1A1A1A] rounded-xl border border-white/5 min-h-[600px] overflow-hidden shadow-xl">
            <View className="p-6 border-b border-white/10">
              <Text className="text-white text-xl font-bold">My Orders</Text>
            </View>

            <View className="flex-row border-b border-white/10 px-6">
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {ORDER_TABS.map((tab) => (
                  <TouchableOpacity
                    key={tab}
                    onPress={() => setActiveTab(tab)}
                    className={`mr-8 py-4 border-b-2 transition-colors ${activeTab === tab ? "border-[#FF9500]" : "border-transparent hover:border-white/20"}`}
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

            <View className="p-4 md:p-6 flex-1 bg-[#1A1A1A]">
              {loading ? (
                <ActivityIndicator
                  size="large"
                  color="#FF9500"
                  className="mt-20"
                />
              ) : filteredOrders.length === 0 ? (
                <View className="flex-1 items-center justify-center py-20 opacity-30">
                  <Feather name="shopping-bag" size={64} color="#fff" />
                  <Text className="text-gray-400 mt-4 font-medium tracking-wide">
                    No orders found
                  </Text>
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

                    const cancelStatus = order.cancellation_status;
                    const isRequestActive =
                      cancelStatus === "Pending" ||
                      cancelStatus === "Processing";

                    // --- UPDATED: DYNAMIC BANNER LOGIC ---
                    let bannerConfig = null;
                    if (
                      cancelStatus === "Pending" ||
                      cancelStatus === "Processing"
                    ) {
                      bannerConfig = {
                        bg: "bg-blue-500/10",
                        icon: "clock",
                        color: "#3B82F6",
                        textClass: "text-blue-500",
                        text: "UPON INSPECTION - Reviewing your request",
                      };
                    } else if (cancelStatus === "Approved") {
                      bannerConfig = {
                        bg: "bg-green-500/10",
                        icon: "check-circle",
                        color: "#22C55E",
                        textClass: "text-green-500",
                        text: "REQUEST ACCEPTED - Processed successfully",
                      };
                    } else if (cancelStatus === "Rejected") {
                      bannerConfig = {
                        bg: "bg-red-500/10",
                        icon: "x-circle",
                        color: "#EF4444",
                        textClass: "text-red-500",
                        text: "REQUEST DENIED - Your request was not approved",
                      };
                    } else if (order.status === "Cancelled") {
                      // NEW: Catch-all for when the Admin directly rejects a To-Pay order!
                      bannerConfig = {
                        bg: "bg-red-500/10",
                        icon: "slash",
                        color: "#EF4444",
                        textClass: "text-red-500",
                        text: "ORDER CANCELLED",
                      };
                    }

                    return (
                      <View
                        key={order.id}
                        className={`bg-[#222] rounded-lg border overflow-hidden shadow-md ${bannerConfig && (cancelStatus === "Rejected" || order.status === "Cancelled") ? "border-red-500/30" : bannerConfig && cancelStatus === "Approved" ? "border-green-500/30" : "border-white/5"}`}
                      >
                        <View className="p-5">
                          <View className="flex-row justify-between mb-4 pb-3 border-b border-white/5">
                            <View className="flex-row items-center gap-3">
                              <Text className="text-white text-xs font-bold uppercase tracking-wider">
                                {cancelStatus === "Pending"
                                  ? "Cancellation Requested"
                                  : cancelStatus === "Processing"
                                    ? "Return Processing"
                                    : `Order #${order.id}`}
                              </Text>
                            </View>
                            {!isRequestActive && (
                              <Text className="text-[#FF9500] text-xs font-bold uppercase tracking-widest">
                                {order.status}
                              </Text>
                            )}
                          </View>

                          <TouchableOpacity
                            onPress={() =>
                              router.push({
                                pathname: "/Client_side/OrderDetails",
                                params: { id: order.id },
                              })
                            }
                            className="flex-row items-center hover:opacity-80 transition-opacity"
                          >
                            <Image
                              source={{
                                uri:
                                  product?.image_url ||
                                  "https://via.placeholder.com/100",
                              }}
                              className="w-16 h-16 rounded bg-[#111] border border-white/5"
                              resizeMode="contain"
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
                              <Text className="text-[#FF9500] font-bold mt-1 tracking-wide">
                                ₱{order.total_amount.toLocaleString()}
                              </Text>
                            </View>
                            <Feather
                              name="chevron-right"
                              size={20}
                              color="#555"
                            />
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
                                      className="px-3 py-1.5 hover:bg-white/10 rounded transition-colors"
                                    >
                                      <Text className="text-gray-500 text-xs font-bold">
                                        Cancel
                                      </Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                      onPress={() =>
                                        handleConfirmReceipt(order.id)
                                      }
                                      className="bg-[#FF9500] px-4 py-1.5 rounded shadow-sm hover:bg-[#e68600] transition-colors"
                                    >
                                      {processingId === order.id ? (
                                        <ActivityIndicator
                                          size="small"
                                          color="white"
                                        />
                                      ) : (
                                        <Text className="text-[#121212] text-xs font-bold">
                                          Confirm
                                        </Text>
                                      )}
                                    </TouchableOpacity>
                                  </View>
                                </View>
                              ) : (
                                <View className="flex-row justify-end gap-3 flex-wrap">
                                  <TouchableOpacity
                                    onPress={() =>
                                      router.push({
                                        pathname: "/Client_side/OrderDetails",
                                        params: { id: order.id },
                                      })
                                    }
                                    className="px-4 py-2 rounded border border-white/10 bg-[#252525] hover:bg-[#333] transition-colors"
                                  >
                                    <Text className="text-white text-xs font-medium">
                                      Details
                                    </Text>
                                  </TouchableOpacity>

                                  {/* UPDATED: Hide Cancel if already rejected to prevent spam */}
                                  {activeTab === "To Pay" &&
                                    cancelStatus !== "Rejected" && (
                                      <TouchableOpacity
                                        onPress={() =>
                                          router.push(
                                            `/Client_side/CancelOrder?orderId=${order.id}`,
                                          )
                                        }
                                        className="px-4 py-2 rounded border border-red-500/20 bg-red-500/10 hover:bg-red-500/20 transition-colors"
                                      >
                                        <Text className="text-red-500 font-bold text-xs tracking-wider">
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
                                      className={`px-6 py-2 rounded-lg transition-colors ${isShipmentDelivered ? "bg-[#FF9500] hover:bg-[#e68600]" : "bg-white/5 opacity-40"}`}
                                    >
                                      <Text
                                        className={`font-bold text-xs ${isShipmentDelivered ? "text-[#121212]" : "text-gray-500"}`}
                                      >
                                        Order Received
                                      </Text>
                                    </TouchableOpacity>
                                  )}

                                  {activeTab === "Completed" && (
                                    <>
                                      {/* UPDATED: Hide Return if already rejected */}
                                      {cancelStatus !== "Rejected" && (
                                        <TouchableOpacity
                                          onPress={() =>
                                            router.push(
                                              `/Client_side/Return_Refunded?orderId=${order.id}`,
                                            )
                                          }
                                          className="px-4 py-2 rounded border border-white/10 bg-[#252525] hover:bg-[#333] transition-colors"
                                        >
                                          <Text className="text-gray-400 font-medium text-xs">
                                            Return/Refund
                                          </Text>
                                        </TouchableOpacity>
                                      )}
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
                                        className={`px-4 py-2 rounded transition-colors ${isRated ? "bg-green-500/10 border border-green-500/20" : "bg-[#FF9500] hover:bg-[#e68600]"}`}
                                      >
                                        <Text
                                          className={`font-bold text-xs ${isRated ? "text-green-500" : "text-[#121212]"}`}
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

                        {/* --- DYNAMIC STATUS BANNER --- */}
                        {bannerConfig && (
                          <View
                            className={`${bannerConfig.bg} py-3 px-4 items-center flex-row justify-center border-t border-white/5`}
                          >
                            <Feather
                              name={bannerConfig.icon as any}
                              size={14}
                              color={bannerConfig.color}
                            />
                            <Text
                              className={`${bannerConfig.textClass} ml-2 text-xs font-bold uppercase tracking-widest`}
                            >
                              {bannerConfig.text}
                            </Text>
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
