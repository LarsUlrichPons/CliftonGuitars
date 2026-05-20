import { ChatBubble } from "@/components/chatbubble";
import WebHeader from "@/components/header";
import ProfileSidebar from "@/components/ProfileSidebar";
import { supabase } from "@/lib/supabase";
import { Feather, Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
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
type OrderItem = {
  quantity: number;
  price_at_purchase: number;
  products: {
    product_name: string;
    image_url: string | null;
  } | null;
};

type Order = {
  id: number;
  status: string;
  total_amount: number;
  payment_method: string;
  cancellation_status: string | null;
  created_at: string;
  updated_at: string | null;
  shipping_address: string | null;
  user_id: string;
  shipments: any;
  order_items: OrderItem[];
};

const ORDER_STEPS = [
  { label: "Order Placed", status: "To Pay" },
  { label: "Payment Confirm", status: "To Ship" },
  { label: "Shipped Out", status: "To Receive" },
  { label: "Order Received", status: "Completed" },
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
            className={`w-full py-3 rounded-lg items-center ${isError ? "bg-red-500" : "bg-[#FF9500]"}`}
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

export default function OrderDetailsWeb() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const { width } = useWindowDimensions();
  const isMobile = width < 768;
  const orderId = params.id as string;

  // --- STATE ---
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [order, setOrder] = useState<Order | null>(null);
  const [profileData, setProfileData] = useState<any>(null);
  const [customer, setCustomer] = useState<any>(null);

  // Modal State
  const [modalVisible, setModalVisible] = useState(false);
  const [modalConfig, setModalConfig] = useState({
    title: "",
    message: "",
    type: "success" as "success" | "error",
    onConfirm: () => {},
  });

  const showModal = (
    title: string,
    message: string,
    type: "success" | "error",
    onConfirm?: () => void,
  ) => {
    setModalConfig({
      title,
      message,
      type,
      onConfirm: onConfirm || (() => setModalVisible(false)),
    });
    setModalVisible(true);
  };

  // --- LOGIC ---
  useEffect(() => {
    const fetchData = async () => {
      if (!orderId) return;

      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) {
          router.replace("/Client_side/login");
          return;
        }

        // 1. Fetch Profile (Sidebar)
        const { data: profile } = await supabase
          .from("customers")
          .select("first_name, last_name, avatar_url")
          .eq("user_id", user.id)
          .single();
        setProfileData(profile);

        // 2. Fetch Order
        const { data: orderData, error: orderError } = await supabase
          .from("orders")
          .select(
            `
              *,
              shipments ( tracking_number, courier, status, actual_delivery_date ),
              order_items (
                  quantity,
                  price_at_purchase,
                  products ( product_name, image_url )
              )
            `,
          )
          .eq("id", parseInt(orderId))
          .single();

        if (orderError) throw orderError;
        setOrder(orderData as unknown as Order);

        // 3. Fetch Customer Contact
        const { data: userData } = await supabase
          .from("customers")
          .select("first_name, last_name, contact_num")
          .eq("user_id", orderData.user_id)
          .single();
        setCustomer(userData);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [orderId]);

  const getStepStatus = (stepIndex: number, currentStatus: string) => {
    const statusMap: { [key: string]: number } = {
      "To Pay": 0,
      "To Ship": 1,
      "To Receive": 2,
      Completed: 3,
      Cancelled: -1,
      "Return/Refunded": -1,
    };

    const currentIndex = statusMap[currentStatus] ?? 0;
    if (currentStatus === "Cancelled" || currentStatus === "Return/Refunded")
      return "cancelled";
    if (stepIndex < currentIndex) return "completed";
    if (stepIndex === currentIndex) return "active";
    return "pending";
  };

  // --- ACTION: MARK ORDER RECEIVED ---
  const handleOrderReceived = async () => {
    if (!order) return;
    setIsSubmitting(true);
    try {
      const { error } = await supabase
        .from("orders")
        .update({ status: "Completed" })
        .eq("id", order.id);

      if (error) throw error;

      setOrder({ ...order, status: "Completed" });
      showModal(
        "Order Completed!",
        "Thank you for confirming your order. You can now leave a review for your items.",
        "success",
        () => {
          setModalVisible(false);
          router.replace({
            pathname: "/(tabs)/profile",
            params: { activeTab: "Completed" },
          });
        },
      );
    } catch (error: any) {
      showModal(
        "Error",
        error.message || "Failed to update order status.",
        "error",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return (
      <View className="flex-1 bg-[#121212] items-center justify-center">
        <ActivityIndicator size="large" color="#FF9500" />
      </View>
    );
  }

  if (!order) return null;

  const shipmentInfo = Array.isArray(order.shipments)
    ? order.shipments[0]
    : order.shipments;

  // Check if Admin has marked it as Delivered
  const isShipmentDelivered =
    shipmentInfo?.status === "Delivered" ||
    shipmentInfo?.actual_delivery_date !== null;

  const subtotal = order.order_items.reduce(
    (sum, item) => sum + item.price_at_purchase * item.quantity,
    0,
  );
  const shippingFee = Math.max(0, order.total_amount - subtotal);
  const cancelStatus = order.cancellation_status;
  const isRequestActive =
    cancelStatus === "Pending" || cancelStatus === "Processing";

  // --- SYNCED: DYNAMIC BANNER LOGIC ---
  let bannerConfig = null;
  if (cancelStatus === "Pending" || cancelStatus === "Processing") {
    bannerConfig = {
      bg: "bg-[#1E293B]",
      icon: "clock",
      color: "#3B82F6",
      textClass: "text-[#3B82F6]",
      text: "UPON INSPECTION - Reviewing your request",
      borderClass: "border-blue-500/30",
    };
  } else if (cancelStatus === "Approved") {
    bannerConfig = {
      bg: "bg-green-500/10",
      icon: "check-circle",
      color: "#22C55E",
      textClass: "text-green-500",
      text: "REQUEST ACCEPTED - Processed successfully",
      borderClass: "border-green-500/30",
    };
  } else if (cancelStatus === "Rejected") {
    bannerConfig = {
      bg: "bg-red-500/10",
      icon: "x-circle",
      color: "#EF4444",
      textClass: "text-red-500",
      text: "REQUEST DENIED - Your request was not approved",
      borderClass: "border-red-500/30",
    };
  } else if (order.status === "Cancelled") {
    // NEW: Catch-all for when Admin completely cancels the order
    bannerConfig = {
      bg: "bg-red-500/10",
      icon: "slash",
      color: "#EF4444",
      textClass: "text-red-500",
      text: "ORDER CANCELLED",
      borderClass: "border-red-500/30",
    };
  }

  return (
    <View className="flex-1 bg-[#121212]">
      <ChatBubble />
      <WebHeader />

      <CustomModal
        visible={modalVisible}
        title={modalConfig.title}
        message={modalConfig.message}
        type={modalConfig.type}
        onConfirm={modalConfig.onConfirm}
      />

      {/* --- SYNCED: HEIGHT & PADDING TO MATCH PROFILEWEB --- */}
      <ScrollView
        className="flex-1 pt-14"
        contentContainerStyle={{ flexGrow: 1, alignItems: "center" }}
        showsVerticalScrollIndicator={false}
      >
        <View
          className={`w-full max-w-[1200px] pt-[85px] py-10 px-6 mx-auto gap-6 ${isMobile ? "flex-col" : "flex-row items-start"}`}
        >
          <ProfileSidebar
            profile={profileData}
            activeMenu="My Order"
            isMobile={isMobile}
            onMenuPress={(item) => {
              if (item.route) router.push(item.route as any);
            }}
          />

          <View className="flex-1">
            {/* --- STATUS & ADDRESS --- */}
            <View className="bg-[#1A1A1A] rounded-xl border border-white/5 p-8 mb-6 shadow-xl">
              <View className="flex-row justify-between items-center mb-8 border-b border-white/10 pb-4">
                <Text className="text-white text-lg font-bold">
                  Order ID: #{order.id}
                </Text>
                <Text className="text-[#FF9500] uppercase font-bold tracking-widest text-sm">
                  {isRequestActive
                    ? cancelStatus === "Pending"
                      ? "Cancellation Requested"
                      : "Return Processing"
                    : order.status}
                </Text>
              </View>

              {order.status !== "Cancelled" &&
                order.status !== "Return/Refunded" && (
                  <View className="flex-row justify-between items-start mb-10 px-4 relative">
                    <View className="absolute top-[18px] left-10 right-10 h-[2px] bg-white/5 z-0" />
                    {ORDER_STEPS.map((step, index) => {
                      const state = getStepStatus(index, order.status);
                      const isDone =
                        state === "completed" || state === "active";
                      const isActive = state === "active";
                      return (
                        <View
                          key={index}
                          className="items-center z-10 bg-[#1A1A1A] px-2"
                        >
                          <View
                            className={`w-10 h-10 rounded-full items-center justify-center border-2 mb-2 ${isDone ? "border-[#FF9500] bg-[#FF9500]" : "border-white/10 bg-[#1A1A1A]"}`}
                          >
                            <Ionicons
                              name={
                                index === 0
                                  ? "receipt-outline"
                                  : index === 1
                                    ? "card-outline"
                                    : index === 2
                                      ? "bus-outline"
                                      : "checkmark-done"
                              }
                              size={18}
                              color={isDone ? "black" : "#444"}
                            />
                          </View>
                          <Text
                            className={`text-[10px] uppercase font-bold text-center w-20 ${isActive ? "text-[#FF9500]" : isDone ? "text-white" : "text-gray-600"}`}
                          >
                            {step.label}
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                )}

              <View className="bg-[#252525] p-5 rounded-lg border border-white/5">
                <Text className="text-gray-500 text-xs font-bold mb-3 uppercase tracking-widest">
                  Delivery Address
                </Text>
                {customer && (
                  <Text className="text-white font-bold mb-1">
                    {customer.first_name} {customer.last_name}{" "}
                    <Text className="text-gray-400 font-normal">
                      ({customer.contact_num})
                    </Text>
                  </Text>
                )}
                <Text className="text-gray-400 text-sm leading-5">
                  {order.shipping_address}
                </Text>
              </View>

              {shipmentInfo?.tracking_number && (
                <View className="mt-4 p-4 border border-[#FF9500]/20 rounded-lg flex-row justify-between items-center">
                  <View>
                    <Text className="text-gray-500 text-[10px] uppercase font-bold">
                      Tracking Number
                    </Text>
                    <Text className="text-white font-mono">
                      {shipmentInfo.tracking_number}
                    </Text>
                  </View>
                  <View className="items-end">
                    <Text className="text-gray-500 text-[10px] uppercase font-bold">
                      Courier
                    </Text>
                    <Text className="text-[#FF9500] font-bold">
                      {shipmentInfo.courier || "Standard Delivery"}
                    </Text>
                  </View>
                </View>
              )}
            </View>

            {/* --- PRODUCTS & TOTALS --- */}
            <View className="bg-[#1A1A1A] rounded-xl border border-white/5 p-8 shadow-xl">
              <View className="border-b border-white/10 pb-6 mb-6">
                {order.order_items.map((item, index) => (
                  <View
                    key={index}
                    className="flex-row items-center justify-between mb-6 last:mb-0"
                  >
                    <View className="flex-row items-center gap-4 flex-1">
                      <Image
                        source={{
                          uri:
                            item.products?.image_url ||
                            "https://via.placeholder.com/150",
                        }}
                        className="w-16 h-16 rounded bg-[#252525]"
                        resizeMode="contain"
                      />
                      <View>
                        <Text className="text-white font-bold text-base">
                          {item.products?.product_name}
                        </Text>
                        <Text className="text-gray-500 text-sm">
                          x{item.quantity}
                        </Text>
                      </View>
                    </View>
                    <Text className="text-white font-bold text-base">
                      ₱
                      {(
                        item.price_at_purchase * item.quantity
                      ).toLocaleString()}
                    </Text>
                  </View>
                ))}
              </View>

              <View className="items-end gap-2">
                <View className="flex-row w-64 justify-between">
                  <Text className="text-gray-500">Subtotal</Text>
                  <Text className="text-gray-300">
                    ₱{subtotal.toLocaleString()}
                  </Text>
                </View>
                <View className="flex-row w-64 justify-between">
                  <Text className="text-gray-500">Shipping Fee</Text>
                  <Text className="text-gray-300">
                    ₱{shippingFee.toLocaleString()}
                  </Text>
                </View>
                <View className="flex-row w-64 justify-between pt-4 mt-2 border-t border-white/10">
                  <Text className="text-white font-bold text-lg">
                    Total Payment
                  </Text>
                  <Text className="text-[#FF9500] font-bold text-2xl">
                    ₱{order.total_amount.toLocaleString()}
                  </Text>
                </View>
                <Text className="text-gray-600 text-[10px] uppercase font-bold mt-2">
                  Method: {order.payment_method}
                </Text>
              </View>

              {/* --- ACTION BUTTONS (ORDER RECEIVED) --- */}
              {!cancelStatus && order.status === "To Receive" && (
                <View className="mt-8 border-t border-white/5 pt-6">
                  {isShipmentDelivered ? (
                    <TouchableOpacity
                      onPress={handleOrderReceived}
                      disabled={isSubmitting}
                      className={`w-full py-4 rounded-xl items-center shadow-lg flex-row justify-center ${isSubmitting ? "bg-gray-700 opacity-50" : "bg-[#FF9500] hover:bg-[#E68600]"}`}
                    >
                      {isSubmitting ? (
                        <ActivityIndicator color="black" />
                      ) : (
                        <>
                          <Ionicons
                            name="checkmark-done"
                            size={20}
                            color="black"
                            style={{ marginRight: 8 }}
                          />
                          <Text className="text-black font-bold uppercase tracking-widest text-base">
                            Order Received
                          </Text>
                        </>
                      )}
                    </TouchableOpacity>
                  ) : (
                    <View className="w-full bg-[#252525] border border-white/10 py-4 rounded-xl items-center flex-row justify-center">
                      <Ionicons
                        name="time-outline"
                        size={18}
                        color="#9CA3AF"
                        style={{ marginRight: 8 }}
                      />
                      <Text className="text-gray-400 font-bold uppercase tracking-widest text-sm">
                        Waiting for Delivery Confirmation
                      </Text>
                    </View>
                  )}
                </View>
              )}

              {/* --- DYNAMIC STATUS BANNER --- */}
              {bannerConfig && (
                <View
                  className={`mt-8 ${bannerConfig.bg} py-4 px-4 items-center flex-row justify-center rounded-xl border ${bannerConfig.borderClass}`}
                >
                  <Feather
                    name={bannerConfig.icon as any}
                    size={18}
                    color={bannerConfig.color}
                  />
                  <Text
                    className={`${bannerConfig.textClass} ml-2 text-sm font-bold uppercase tracking-widest`}
                  >
                    {bannerConfig.text}
                  </Text>
                </View>
              )}
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
