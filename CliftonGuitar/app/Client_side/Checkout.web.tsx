import WebFooter from "@/components/footer";
import WebHeader from "@/components/header";
import { supabase } from "@/lib/supabase";
import { Ionicons, MaterialIcons } from "@expo/vector-icons";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";

// --- TYPES ---
interface CartItem {
  id: number;
  name: string;
  price: number;
  quantity: number;
  image: string;
  selected: boolean;
  cart_item_id?: number;
}

interface OrderDetails {
  orderNumber: string;
  totalAmount: string;
  paymentMethod: string;
  estimatedDelivery: string;
}

// --- COMPONENT: SUCCESS MODAL (Dark Mode) ---
const OrderSuccessModal = ({
  visible,
  onClose,
  details,
}: {
  visible: boolean;
  onClose: () => void;
  details: OrderDetails;
}) => {
  useEffect(() => {
    if (visible) {
      const timer = setTimeout(() => onClose(), 4000);
      return () => clearTimeout(timer);
    }
  }, [visible, onClose]);

  if (!visible) return null;

  return (
    <Modal animationType="fade" transparent={true} visible={visible}>
      <View className="flex-1 items-center justify-center bg-black/80 p-6">
        <View className="bg-[#1A1A1A] rounded-xl w-full max-w-sm p-8 border border-white/10 shadow-2xl">
          <View className="items-center mb-6">
            <View className="w-16 h-16 bg-green-500/20 rounded-full items-center justify-center mb-4">
              <Ionicons name="checkmark" size={32} color="#4ADE80" />
            </View>
            <Text className="text-2xl font-bold text-white text-center">
              Order Placed!
            </Text>
            <Text className="text-gray-400 text-center mt-2">
              Your gear is on the way.
            </Text>
          </View>

          <View className="bg-[#121212] p-4 rounded-lg mb-6 border border-white/5">
            <View className="flex-row justify-between py-2 border-b border-white/5">
              <Text className="text-gray-400">Order ID</Text>
              <Text className="font-bold text-white">
                {details.orderNumber}
              </Text>
            </View>
            <View className="flex-row justify-between py-2 border-b border-white/5">
              <Text className="text-gray-400">Total</Text>
              <Text className="font-bold text-[#FF9500]">
                ₱{details.totalAmount}
              </Text>
            </View>
            <View className="flex-row justify-between py-2 pt-2">
              <Text className="text-gray-400">Payment</Text>
              <Text className="font-bold text-white">
                {details.paymentMethod}
              </Text>
            </View>
          </View>

          <Text className="text-xs text-center text-gray-500">
            Redirecting to home...
          </Text>
        </View>
      </View>
    </Modal>
  );
};

// --- COMPONENT: RADIO BUTTON (Figma Style) ---
const RadioButton = ({
  name,
  icon,
  isSelected,
  onPress,
}: {
  name: string;
  icon: React.ReactNode;
  isSelected: boolean;
  onPress: () => void;
}) => (
  <TouchableOpacity
    onPress={onPress}
    activeOpacity={0.8}
    className={`flex-row items-center p-4 rounded-lg mb-3 border transition-all ${
      isSelected
        ? "bg-[#252525] border-[#FF9500]"
        : "bg-[#1A1A1A] border-white/5 hover:border-white/10"
    }`}
  >
    <View className="mr-4">{icon}</View>
    <Text className="flex-1 text-base text-white font-medium tracking-wide">
      {name}
    </Text>
    <View
      className={`w-5 h-5 rounded-full border items-center justify-center ${
        isSelected ? "border-[#FF9500]" : "border-gray-500"
      }`}
    >
      {isSelected && <View className="w-2.5 h-2.5 rounded-full bg-[#FF9500]" />}
    </View>
  </TouchableOpacity>
);

export default function CheckoutWeb() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isDesktop = width > 1024;
  const params = useLocalSearchParams();

  // --- STATE ---
  const [selectedPayment, setSelectedPayment] = useState("");
  const [showOrderSuccess, setShowOrderSuccess] = useState(false);
  const [placingOrder, setPlacingOrder] = useState(false);
  const [recipientName, setRecipientName] = useState("Loading...");
  const [recipientPhone, setRecipientPhone] = useState("");
  const [recipientAddress, setRecipientAddress] = useState(
    "Fetching address...",
  );
  const [loadingAddress, setLoadingAddress] = useState(true);

  // --- PARAMS ---
  const checkoutItems: CartItem[] = params.selectedItems
    ? JSON.parse(params.selectedItems as string)
    : [];
  const subtotal = Number(params.subtotal || 0);
  const shippingFee = Number(params.shippingFee || 0);
  const total = Number(params.total || 0);

  const [finalOrderDetails, setFinalOrderDetails] = useState<OrderDetails>({
    orderNumber: "...",
    totalAmount: "0",
    paymentMethod: "",
    estimatedDelivery: "",
  });

  // --- FETCH ADDRESS ---
  useFocusEffect(
    useCallback(() => {
      const fetchUserAddress = async () => {
        setLoadingAddress(true);
        try {
          const {
            data: { user },
          } = await supabase.auth.getUser();
          if (!user) return;

          const { data, error } = await supabase
            .from("customers")
            .select("first_name, last_name, contact_num, address")
            .eq("user_id", user.id)
            .single();

          if (error) throw error;

          if (data) {
            setRecipientName(`${data.first_name} ${data.last_name}`);
            setRecipientPhone(data.contact_num || "");
            setRecipientAddress(data.address || "No address set");
          }
        } catch (error) {
          console.log("Error fetching address:", error);
          setRecipientAddress("Could not load address.");
        } finally {
          setLoadingAddress(false);
        }
      };
      fetchUserAddress();
    }, []),
  );

  // --- LOGIC: PLACE ORDER ---
  const placeOrder = async () => {
    setPlacingOrder(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("User not authenticated");

      const status =
        selectedPayment === "Cash on Delivery" ? "To Pay" : "To Ship";
      let lastOrderId = "";

      // Loop and create orders
      for (const item of checkoutItems) {
        const distributedShipping = shippingFee / checkoutItems.length;
        const itemTotal = item.price * item.quantity + distributedShipping;

        const { data: orderData, error: orderError } = await supabase
          .from("orders")
          .insert({
            user_id: user.id,
            total_amount: itemTotal,
            payment_method: selectedPayment,
            shipping_address: recipientAddress,
            status: status,
          })
          .select()
          .single();

        if (orderError) throw orderError;
        lastOrderId = orderData.id.toString();

        const { error: itemsError } = await supabase
          .from("order_items")
          .insert({
            order_id: orderData.id,
            product_id: item.id,
            quantity: item.quantity,
            price_at_purchase: item.price,
          });

        if (itemsError) throw itemsError;

        await supabase.rpc("decrease_stock", {
          product_id_input: item.id,
          quantity_input: item.quantity,
        });
      }

      // Cleanup Cart
      const cartIdsToDelete = checkoutItems
        .map((item) => item.cart_item_id)
        .filter((id) => id !== undefined);

      if (cartIdsToDelete.length > 0) {
        await supabase.from("cart_items").delete().in("id", cartIdsToDelete);
      }

      setFinalOrderDetails({
        orderNumber:
          checkoutItems.length > 1
            ? `Multiple (Last: #${lastOrderId})`
            : `#${lastOrderId}`,
        totalAmount: total.toLocaleString("en-PH"),
        paymentMethod: selectedPayment,
        estimatedDelivery: "3-5 Days",
      });
      setShowOrderSuccess(true);
    } catch (error: any) {
      alert("Order Failed: " + error.message);
    } finally {
      setPlacingOrder(false);
    }
  };

  const handleFinalCheckout = () => {
    if (total === 0) return alert("Cart is empty.");
    if (!recipientAddress || recipientAddress === "No address set")
      return alert("Please add a delivery address.");

    if (selectedPayment === "Gcash") {
      router.replace({
        pathname: "/Client_side/PaymentGcash",
        params: {
          total: total.toString(),
          selectedItems: JSON.stringify(checkoutItems),
        },
      });
    } else if (selectedPayment === "Cash on Delivery") {
      placeOrder();
    } else {
      alert("Please select a payment method.");
    }
  };

  const handleModalClose = () => {
    setShowOrderSuccess(false);
    router.replace("/(tabs)/home");
  };

  return (
    <View className="flex-1 bg-[#121212] relative">
      <WebHeader />

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 1 }}
        scrollEnabled={false}
      >
        <View className="max-w-7xl mx-auto w-full px-6 pt-32">
          <View
            className={`flex-1 ${isDesktop ? "flex-row gap-10" : "flex-col gap-6"}`}
          >
            {/* --- LEFT COLUMN: Address & Items --- */}
            <View className="flex-1 gap-6">
              {/* Delivery Address Card */}
              <View className="bg-[#1A1A1A] p-6 rounded-lg border border-white/5">
                <View className="flex-row justify-between items-start mb-4">
                  <View className="flex-row items-center gap-2">
                    <Ionicons
                      name="location-outline"
                      size={20}
                      color="#FF9500"
                    />
                    <Text className="text-white font-bold text-base tracking-wide">
                      Delivery Address
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => router.push("/Client_side/Address")}
                  >
                    <Text className="text-[#FF9500] font-bold text-sm">
                      Edit
                    </Text>
                  </TouchableOpacity>
                </View>

                {loadingAddress ? (
                  <ActivityIndicator color="#FF9500" />
                ) : (
                  <View className="ml-7">
                    <Text className="text-white font-semibold text-sm mb-1">
                      {recipientName}{" "}
                      <Text className="text-gray-500 font-normal">
                        | {recipientPhone}
                      </Text>
                    </Text>
                    <Text className="text-gray-400 text-sm leading-5 w-[80%]">
                      {recipientAddress}
                    </Text>
                  </View>
                )}
              </View>

              {/* Product List */}
              <View className="bg-[#1A1A1A] rounded-lg border border-white/5 overflow-hidden">
                {checkoutItems.map((item, index) => (
                  <View
                    key={item.id}
                    className={`flex-row p-5 gap-5 ${
                      index !== checkoutItems.length - 1
                        ? "border-b border-white/5"
                        : ""
                    }`}
                  >
                    <View className="w-24 h-24 bg-[#121212] rounded-md items-center justify-center p-2">
                      <Image
                        source={{ uri: item.image }}
                        className="w-full h-full"
                        resizeMode="contain"
                      />
                    </View>
                    <View className="flex-1 justify-center">
                      <Text className="text-white font-bold text-lg mb-1">
                        {item.name}
                      </Text>
                      <Text className="text-gray-500 text-xs uppercase tracking-wider mb-3">
                        Single Coil Pickups Electric Guitar
                      </Text>
                      <View className="flex-row items-center justify-between">
                        <Text className="text-[#FF9500] font-bold text-base">
                          ₱{item.price.toLocaleString("en-PH")}
                        </Text>
                        <Text className="text-white font-medium">
                          QTY: {item.quantity}
                        </Text>
                      </View>
                    </View>
                  </View>
                ))}
              </View>
            </View>

            {/* --- RIGHT COLUMN: Payment & Summary --- */}
            <View className={isDesktop ? "w-[400px]" : "w-full"}>
              {/* Payment Methods */}
              <View className="mb-6">
                <Text className="text-white font-bold text-lg mb-4">
                  Select Payment Method
                </Text>

                <RadioButton
                  name="Cash On Delivery"
                  icon={<Ionicons name="cash-outline" size={24} color="#FFF" />}
                  isSelected={selectedPayment === "Cash on Delivery"}
                  onPress={() => setSelectedPayment("Cash on Delivery")}
                />

                <RadioButton
                  name="Gcash"
                  icon={
                    <MaterialIcons name="smartphone" size={24} color="#FFF" />
                  }
                  isSelected={selectedPayment === "Gcash"}
                  onPress={() => setSelectedPayment("Gcash")}
                />
              </View>

              {/* Order Summary */}
              <View className="bg-[#1A1A1A] p-6 rounded-lg border border-white/5 shadow-xl">
                <Text className="text-white font-bold text-lg mb-6 border-b border-white/10 pb-4">
                  Order Summary
                </Text>

                <View className="flex-row justify-between mb-3">
                  <Text className="text-gray-400">Subtotal</Text>
                  <Text className="text-white font-medium">
                    ₱{subtotal.toLocaleString("en-PH")}
                  </Text>
                </View>

                <View className="flex-row justify-between mb-6">
                  <Text className="text-gray-400">Shipping Fee</Text>
                  <Text className="text-white font-medium">
                    ₱{shippingFee.toLocaleString("en-PH")}
                  </Text>
                </View>

                <View className="flex-row justify-between items-center mb-8 pt-4 border-t border-dashed border-white/10">
                  <Text className="text-white text-xl font-bold">
                    Total Payment
                  </Text>
                  <Text className="text-[#FF9500] text-2xl font-extrabold">
                    ₱{total.toLocaleString("en-PH")}
                  </Text>
                </View>

                <TouchableOpacity
                  onPress={handleFinalCheckout}
                  disabled={placingOrder}
                  className={`w-full py-4 rounded-lg items-center shadow-lg transition-all ${
                    placingOrder
                      ? "bg-gray-700"
                      : "bg-[#FF9500] hover:bg-[#E68A00]"
                  }`}
                >
                  {placingOrder ? (
                    <ActivityIndicator color="white" />
                  ) : (
                    <Text className="text-[#121212] font-bold text-base uppercase tracking-widest">
                      Place Order Now
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>

        <View className="mt-20">
          <WebFooter />
        </View>
      </ScrollView>

      <OrderSuccessModal
        visible={showOrderSuccess}
        onClose={handleModalClose}
        details={finalOrderDetails}
      />
    </View>
  );
}
