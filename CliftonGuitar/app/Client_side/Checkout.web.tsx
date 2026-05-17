import WebFooter from "@/components/footer";
import WebHeader from "@/components/header";
import { supabase } from "@/lib/supabase";
import { Feather, Ionicons, MaterialIcons } from "@expo/vector-icons";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  ScrollView,
  Text,
  TextInput,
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

interface StoreSettings {
  id: number;
  is_free_shipping: boolean;
  announcement_title: string;
  announcement_message: string;
  free_shipping_threshold: number; // Added threshold
}

// --- HELPERS ---
const toTitleCase = (str: string) => {
  if (!str) return "";
  return str
    .toLowerCase()
    .split(" ")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
};

const calculateShippingFee = (address: string, rates: any[]): number => {
  const lowerAddress = address.toLowerCase();
  const matchedRate = rates.find((rate) => {
    if (rate.is_default) return false;
    return rate.keywords.some((keyword: string) =>
      lowerAddress.includes(keyword.toLowerCase()),
    );
  });
  if (matchedRate) return Number(matchedRate.fee);
  const defaultRate = rates.find((rate) => rate.is_default);
  return defaultRate ? Number(defaultRate.fee) : 300;
};

// --- COMPONENT: INLINE INPUT FIELD ---
const InputField = ({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType = "default",
  maxLength,
  isTitleCase = false,
}: any) => (
  <View className="mb-4">
    <Text className="text-gray-400 text-xs font-bold uppercase mb-2 ml-1">
      {label}
    </Text>
    <TextInput
      value={isTitleCase ? toTitleCase(value) : value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor="#555"
      keyboardType={keyboardType}
      maxLength={maxLength}
      className="bg-[#252525] border border-white/10 text-white rounded-lg px-4 h-12 focus:border-[#FF9500] outline-none"
      style={Platform.select({ web: { outlineStyle: "none" } as any })}
    />
  </View>
);

// --- COMPONENT: ADDRESS MODAL ---
const AddressEditModal = ({ visible, onClose, onSave, initialData }: any) => {
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    fullName: "",
    phone: "",
    street: "",
    city: "",
    zip: "",
  });

  useEffect(() => {
    if (visible && initialData) {
      const addr = initialData.address || "";
      let street = addr,
        city = "",
        zip = "";
      if (addr.includes(",")) {
        const parts = addr.split(",").map((p: string) => p.trim());
        if (parts.length >= 3) {
          zip = parts.pop() || "";
          city = parts.pop() || "";
          street = parts.join(", ");
        }
      }
      setFormData({
        fullName: initialData.name || "",
        phone: initialData.phone || "",
        street,
        city,
        zip,
      });
    }
  }, [visible, initialData]);

  const handleSave = async () => {
    if (
      !formData.fullName ||
      !formData.street ||
      !formData.city ||
      !formData.zip
    ) {
      alert("Please fill in all fields.");
      return;
    }
    if (formData.phone.length !== 11) {
      alert("Phone number must be 11 digits.");
      return;
    }

    setLoading(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const nameParts = formData.fullName.trim().split(" ");
      const fName = nameParts[0];
      const lName = nameParts.slice(1).join(" ");
      const combinedAddress =
        `${formData.street.trim()}, ${formData.city.trim()}, ${formData.zip.trim()}`.toLowerCase();

      const { error } = await supabase
        .from("customers")
        .update({
          first_name: fName,
          last_name: lName,
          contact_num: formData.phone,
          address: combinedAddress,
        })
        .eq("user_id", user.id);

      if (error) throw error;
      onSave({
        name: formData.fullName,
        phone: formData.phone,
        address: combinedAddress,
      });
      onClose();
    } catch (e: any) {
      alert(e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View className="flex-1 bg-black/80 justify-center items-center p-6">
        <View className="bg-[#1A1A1A] w-full max-w-lg rounded-2xl border border-white/10 shadow-2xl overflow-hidden">
          <View className="p-6 border-b border-white/5 flex-row justify-between items-center bg-[#1A1A1A]">
            <Text className="text-white text-xl font-bold">
              Shipping Information
            </Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={24} color="white" />
            </TouchableOpacity>
          </View>
          <ScrollView className="p-6 max-h-[500px]">
            <InputField
              label="Full Name"
              isTitleCase
              value={formData.fullName}
              onChangeText={(t: string) =>
                setFormData({ ...formData, fullName: t })
              }
              placeholder="John Doe"
            />
            <InputField
              label="Phone Number"
              value={formData.phone}
              onChangeText={(t: string) =>
                setFormData({
                  ...formData,
                  phone: t.replace(/\D/g, "").slice(0, 11),
                })
              }
              placeholder="09123456789"
              keyboardType="numeric"
              maxLength={11}
            />
            <InputField
              label="Street Address"
              isTitleCase
              value={formData.street}
              onChangeText={(t: string) =>
                setFormData({ ...formData, street: t })
              }
              placeholder="House No., Street Name, Barangay"
            />
            <View className="flex-row gap-4">
              <View className="flex-1">
                <InputField
                  label="City"
                  isTitleCase
                  value={formData.city}
                  onChangeText={(t: string) =>
                    setFormData({ ...formData, city: t })
                  }
                  placeholder="Quezon City"
                />
              </View>
              <View className="w-32">
                <InputField
                  label="ZIP"
                  value={formData.zip}
                  onChangeText={(t: string) =>
                    setFormData({
                      ...formData,
                      zip: t.replace(/\D/g, "").slice(0, 4),
                    })
                  }
                  placeholder="1100"
                  keyboardType="numeric"
                  maxLength={4}
                />
              </View>
            </View>
          </ScrollView>
          <View className="p-6 bg-[#121212] flex-row gap-4">
            <TouchableOpacity
              onPress={onClose}
              className="flex-1 h-12 justify-center items-center rounded-lg border border-white/10"
            >
              <Text className="text-white font-bold">Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handleSave}
              disabled={loading}
              className="flex-1 h-12 justify-center items-center rounded-lg bg-[#FF9500]"
            >
              {loading ? (
                <ActivityIndicator color="black" />
              ) : (
                <Text className="text-black font-bold uppercase">
                  Save & Use
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

// --- COMPONENT: SUCCESS MODAL ---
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
            <View className="flex-row justify-between py-2">
              <Text className="text-gray-400">Total</Text>
              <Text className="font-bold text-[#FF9500]">
                ₱{details.totalAmount}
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

// --- COMPONENT: RADIO BUTTON ---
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
    className={`flex-row items-center p-4 rounded-lg mb-3 border transition-all ${isSelected ? "bg-[#252525] border-[#FF9500]" : "bg-[#1A1A1A] border-white/5 hover:border-white/10"}`}
  >
    <View className="mr-4">{icon}</View>
    <Text className="flex-1 text-base text-white font-medium tracking-wide">
      {name}
    </Text>
    <View
      className={`w-5 h-5 rounded-full border items-center justify-center ${isSelected ? "border-[#FF9500]" : "border-gray-500"}`}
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

  const checkoutItems: CartItem[] = params.selectedItems
    ? JSON.parse(params.selectedItems as string)
    : [];
  const subtotal = Number(params.subtotal || 0);

  // --- STATE ---
  const [selectedPayment, setSelectedPayment] = useState("");
  const [showOrderSuccess, setShowOrderSuccess] = useState(false);
  const [showAddressModal, setShowAddressModal] = useState(false);
  const [placingOrder, setPlacingOrder] = useState(false);
  const [recipientName, setRecipientName] = useState("Loading...");
  const [recipientPhone, setRecipientPhone] = useState("");
  const [recipientAddress, setRecipientAddress] = useState(
    "Fetching address...",
  );
  const [loadingAddress, setLoadingAddress] = useState(true);

  // --- SHIPPING & PROMO STATES ---
  const [shippingRates, setShippingRates] = useState<any[]>([]);
  const [originalShippingFee, setOriginalShippingFee] = useState(0);
  const [isFreeShippingGlobal, setIsFreeShippingGlobal] = useState(false);
  const [promoMessage, setPromoMessage] = useState("");
  const [shippingThreshold, setShippingThreshold] = useState(0);

  // --- DERIVED TOTALS ---
  const thresholdReached = subtotal >= shippingThreshold;
  const isShippingActuallyFree =
    isFreeShippingGlobal || (thresholdReached && shippingThreshold > 0);
  const effectiveShippingFee = isShippingActuallyFree ? 0 : originalShippingFee;
  const total = subtotal + effectiveShippingFee;

  const [finalOrderDetails, setFinalOrderDetails] = useState<OrderDetails>({
    orderNumber: "...",
    totalAmount: "0",
    paymentMethod: "",
    estimatedDelivery: "",
  });

  const fetchCheckoutData = async () => {
    setLoadingAddress(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const [customerRes, ratesRes, settingsRes] = await Promise.all([
        supabase
          .from("customers")
          .select("first_name, last_name, contact_num, address")
          .eq("user_id", user.id)
          .single(),
        supabase.from("shipping_rates" as any).select("*"),
        supabase
          .from("store_settings" as any)
          .select("*")
          .eq("id", 1)
          .single(),
      ]);

      const fetchedRates = ratesRes.data || [];
      setShippingRates(fetchedRates);

      const settingsData = settingsRes.data as StoreSettings | null;
      setIsFreeShippingGlobal(settingsData?.is_free_shipping || false);
      setPromoMessage(settingsData?.announcement_message || "");
      setShippingThreshold(settingsData?.free_shipping_threshold || 5000);

      if (customerRes.data) {
        const fullAddr = customerRes.data.address || "No address set";
        setRecipientName(
          `${customerRes.data.first_name} ${customerRes.data.last_name}`,
        );
        setRecipientPhone(customerRes.data.contact_num || "");
        setRecipientAddress(fullAddr);

        if (fullAddr !== "No address set") {
          setOriginalShippingFee(calculateShippingFee(fullAddr, fetchedRates));
        }
      }
    } catch (error) {
      console.log("Fetch error:", error);
    } finally {
      setLoadingAddress(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchCheckoutData();
    }, [subtotal]),
  );

  const onAddressSaved = (newData: any) => {
    setRecipientName(newData.name);
    setRecipientPhone(newData.phone);
    setRecipientAddress(newData.address);
    setOriginalShippingFee(
      calculateShippingFee(newData.address, shippingRates),
    );
  };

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

      const shippingPerOrder = effectiveShippingFee / checkoutItems.length;

      for (const item of checkoutItems) {
        const itemSpecificTotal = item.price * item.quantity + shippingPerOrder;

        const { data: orderData, error: orderError } = await supabase
          .from("orders")
          .insert({
            user_id: user.id,
            total_amount: itemSpecificTotal,
            payment_method: selectedPayment,
            shipping_address: recipientAddress,
            status: status,
          })
          .select()
          .single();

        if (orderError) throw orderError;
        lastOrderId = orderData.id.toString();

        await supabase.from("order_items").insert({
          order_id: orderData.id,
          product_id: item.id,
          quantity: item.quantity,
          price_at_purchase: item.price,
        });

        await supabase.rpc("decrease_stock", {
          product_id_input: item.id,
          quantity_input: item.quantity,
        });
      }

      const cartIdsToDelete = checkoutItems
        .map((item) => item.cart_item_id)
        .filter((id) => id !== undefined);
      if (cartIdsToDelete.length > 0)
        await supabase.from("cart_items").delete().in("id", cartIdsToDelete);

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
    if (total === 0 && subtotal === 0) return alert("Cart is empty.");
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
      >
        {/* --- PROMO BANNER --- */}
        {isFreeShippingGlobal && promoMessage && (
          <View className="w-full bg-blue-600 py-3 mt-[85px] z-50 flex-row justify-center items-center shadow-lg">
            <Feather name="zap" size={16} color="white" />
            <Text className="text-white font-bold text-sm ml-2 tracking-widest uppercase text-center">
              {promoMessage}
            </Text>
          </View>
        )}

        <View
          className={`max-w-7xl mx-auto w-full px-6 ${isFreeShippingGlobal ? "pt-8" : "pt-32"}`}
        >
          <View
            className={`flex-1 ${isDesktop ? "flex-row gap-10" : "flex-col gap-6"}`}
          >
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
                  <TouchableOpacity onPress={() => setShowAddressModal(true)}>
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
                      {toTitleCase(recipientAddress)}
                    </Text>
                  </View>
                )}
              </View>

              {/* Product List */}
              <View className="bg-[#1A1A1A] rounded-lg border border-white/5 overflow-hidden">
                {checkoutItems.map((item, index) => (
                  <View
                    key={item.id}
                    className={`flex-row p-5 gap-5 ${index !== checkoutItems.length - 1 ? "border-b border-white/5" : ""}`}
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

            {/* Right Column */}
            <View className={isDesktop ? "w-[400px]" : "w-full"}>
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

                {/* --- SHIPPING FEE DISPLAY WITH THRESHOLD CHECK --- */}
                <View className="flex-row justify-between mb-6 items-center">
                  <Text className="text-gray-400">Shipping Fee</Text>
                  {loadingAddress ? (
                    <ActivityIndicator size="small" color="#FF9500" />
                  ) : isShippingActuallyFree ? (
                    <View className="flex-row items-center gap-2">
                      <Text className="text-gray-500 line-through text-xs">
                        ₱{originalShippingFee.toLocaleString("en-PH")}
                      </Text>
                      <Text className="text-green-500 font-bold uppercase tracking-widest">
                        Free
                      </Text>
                    </View>
                  ) : (
                    <Text className="text-white font-medium">
                      ₱{originalShippingFee.toLocaleString("en-PH")}
                    </Text>
                  )}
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
                  className={`w-full py-4 rounded-lg items-center shadow-lg ${placingOrder ? "bg-gray-700" : "bg-[#FF9500] hover:bg-[#E68A00]"}`}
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
      <AddressEditModal
        visible={showAddressModal}
        onClose={() => setShowAddressModal(false)}
        onSave={onAddressSaved}
        initialData={{
          name: recipientName,
          phone: recipientPhone,
          address: recipientAddress,
        }}
      />
    </View>
  );
}
