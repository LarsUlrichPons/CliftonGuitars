import { ChatBubble } from "@/components/chatbubble";
import WebHeader from "@/components/header";
import ProfileSidebar from "@/components/ProfileSidebar"; // Ensure path is correct
import { supabase } from "@/lib/supabase";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
    ActivityIndicator,
    Image,
    ScrollView,
    Text,
    useWindowDimensions,
    View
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
  created_at: string;
  updated_at: string | null;
  shipping_address: string | null;
  user_id: string;
  shipments:
    | {
        tracking_number: string | null;
        courier: string | null;
      }
    | {
        tracking_number: string | null;
        courier: string | null;
      }[];
  order_items: OrderItem[];
};

// --- STATUS STEPS CONFIG ---
const ORDER_STEPS = [
  { label: "Order Placed", status: "To Pay" },
  { label: "Payment Confirm", status: "To Ship" }, // Mapped from To Pay -> To Ship logic usually
  { label: "Shipped Out", status: "To Receive" },
  { label: "Order Received", status: "Completed" },
];

export default function OrderDetailsWeb() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const { width } = useWindowDimensions();
  const isMobile = width < 768;
  const orderId = params.id as string;

  // --- STATE ---
  const [loading, setLoading] = useState(true);
  const [order, setOrder] = useState<Order | null>(null);
  const [profileData, setProfileData] = useState<any>(null); // For Sidebar
  const [customer, setCustomer] = useState<any>(null); // For Address display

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
            shipments ( tracking_number, courier ),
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
        // 3. Fetch Customer Contact (for address display)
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

  const handleLogout = async () => {
    if (window.confirm("Are you sure you want to logout?")) {
      await supabase.auth.signOut();
      router.replace("/Client_side/login");
    }
  };

  // --- RENDER HELPERS ---
  const getStepStatus = (stepIndex: number, currentStatus: string) => {
    // Map status string to index for comparison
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

  if (loading) {
    return (
      <View className="flex-1 bg-[#121212] items-center justify-center">
        <ActivityIndicator size="large" color="#FF9500" />
      </View>
    );
  }

  if (!order) return null;

  // Data Prep
  const shipmentInfo = Array.isArray(order.shipments)
    ? order.shipments[0]
    : order.shipments;
  const subtotal = order.order_items.reduce(
    (sum, item) => sum + item.price_at_purchase * item.quantity,
    0,
  );
  const shippingFee = Math.max(0, order.total_amount - subtotal);
  const orderDate = new Date(order.created_at).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <View className="flex-1 bg-[#121212]">
      <ChatBubble />
      <WebHeader />

      <ScrollView
        className="flex-1 pt-24"
        contentContainerStyle={{ flexGrow: 1, alignItems: "center" }}
        showsVerticalScrollIndicator={false}
      >
        <View
          className={`w-full max-w-[1200px] pb-10 px-6 mx-auto gap-6 ${
            isMobile ? "flex-col" : "flex-row items-start"
          }`}
        >
          {/* ================= SIDEBAR ================= */}
          <ProfileSidebar
            profile={profileData}
            activeMenu="My Order"
            isMobile={isMobile}
            onMenuPress={(item) => {
              if (item.route) router.push(item.route as any);
            }}
            onLogout={handleLogout}
          />

          {/* ================= MAIN CONTENT ================= */}
          <View className="flex-1">
            <View className="flex-row items-center gap-4 mb-6">
              <Text className="text-white text-2xl font-medium tracking-wide">
                Order Details
              </Text>
            </View>

            {/* --- CARD 1: STATUS & ADDRESS --- */}
            <View className="bg-[#1A1A1A] rounded-lg border border-white/5 p-8 mb-6">
              <View className="flex-row justify-between items-center mb-8 border-b border-white/10 pb-4">
                <Text className="text-white text-lg font-bold">
                  Order ID: #{order.id}
                </Text>
                <Text className="text-gray-400 text-sm">
                  |{" "}
                  <Text className="text-[#FF9500] uppercase font-bold">
                    {order.status}
                  </Text>
                </Text>
              </View>

              {/* Stepper (Only show if not cancelled) */}
              {order.status !== "Cancelled" &&
                order.status !== "Return/Refunded" && (
                  <View className="flex-row justify-between items-start mb-10 px-4 relative">
                    {/* Connecting Line */}
                    <View className="absolute top-[18px] left-10 right-10 h-[2px] bg-gray-700 z-0" />

                    {ORDER_STEPS.map((step, index) => {
                      const state = getStepStatus(index, order.status);
                      const isCompleted =
                        state === "completed" || state === "active";
                      const isActive = state === "active";

                      return (
                        <View
                          key={index}
                          className="items-center z-10 bg-[#1A1A1A] px-2"
                        >
                          <View
                            className={`w-10 h-10 rounded-full items-center justify-center border-2 mb-2 ${
                              isCompleted
                                ? "border-[#FF9500] bg-[#FF9500]"
                                : "border-gray-600 bg-[#1A1A1A]"
                            }`}
                          >
                            <MaterialCommunityIcons
                              name={
                                index === 0
                                  ? "file-document-outline"
                                  : index === 1
                                    ? "credit-card-outline"
                                    : index === 2
                                      ? "truck-delivery-outline"
                                      : "package-variant-closed"
                              }
                              size={20}
                              color={isCompleted ? "white" : "#666"}
                            />
                          </View>
                          <Text
                            className={`text-xs text-center w-24 ${
                              isActive
                                ? "text-[#FF9500] font-bold"
                                : isCompleted
                                  ? "text-white"
                                  : "text-gray-600"
                            }`}
                          >
                            {step.label}
                          </Text>
                          {isActive && (
                            <Text className="text-[10px] text-gray-500 mt-1">
                              {orderDate}
                            </Text>
                          )}
                        </View>
                      );
                    })}
                  </View>
                )}

              {/* Address Section */}
              <View className="bg-[#222] p-5 rounded border border-white/5">
                <Text className="text-gray-400 text-sm font-bold mb-2 uppercase tracking-wide">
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
                  {order.shipping_address || "No address provided"}
                </Text>
              </View>

              {/* Shipment Info (If available) */}
              {shipmentInfo &&
                (shipmentInfo.tracking_number || shipmentInfo.courier) && (
                  <View className="mt-4 pt-4 border-t border-white/5 flex-row gap-8">
                    {shipmentInfo.courier && (
                      <View>
                        <Text className="text-gray-500 text-xs">Courier</Text>
                        <Text className="text-white font-medium">
                          {shipmentInfo.courier}
                        </Text>
                      </View>
                    )}
                    {shipmentInfo.tracking_number && (
                      <View>
                        <Text className="text-gray-500 text-xs">
                          Tracking #
                        </Text>
                        <Text className="text-white font-medium">
                          {shipmentInfo.tracking_number}
                        </Text>
                      </View>
                    )}
                  </View>
                )}
            </View>

            {/* --- CARD 2: PRODUCTS & TOTALS --- */}
            <View className="bg-[#1A1A1A] rounded-lg border border-white/5 p-8">
              {/* Product List */}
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
                            "https://via.placeholder.com/100",
                        }}
                        className="w-16 h-16 rounded bg-gray-800"
                      />
                      <View>
                        <Text className="text-white font-bold text-base">
                          {item.products?.product_name || "Unknown Item"}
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

              {/* Totals */}
              <View className="items-end gap-2">
                <View className="flex-row w-64 justify-between">
                  <Text className="text-gray-400">Product Subtotal</Text>
                  <Text className="text-gray-200">
                    ₱{subtotal.toLocaleString()}
                  </Text>
                </View>
                <View className="flex-row w-64 justify-between">
                  <Text className="text-gray-400">Shipping Fee</Text>
                  <Text className="text-gray-200">
                    ₱{shippingFee.toLocaleString()}
                  </Text>
                </View>
                <View className="flex-row w-64 justify-between pt-4 mt-2 border-t border-white/10">
                  <Text className="text-white font-bold text-lg">Total</Text>
                  <Text className="text-[#FF9500] font-bold text-2xl">
                    ₱{order.total_amount.toLocaleString()}
                  </Text>
                </View>
                <Text className="text-gray-500 text-xs mt-1">
                  Payment Method: {order.payment_method}
                </Text>
              </View>
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
