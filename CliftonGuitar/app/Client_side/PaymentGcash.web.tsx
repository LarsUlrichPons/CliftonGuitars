import WebFooter from "@/components/footer";
import WebHeader from "@/components/header";
import { supabase } from "@/lib/supabase";
import {
  Ionicons,
  MaterialCommunityIcons
} from "@expo/vector-icons";
import { decode } from "base64-arraybuffer";
import * as ImagePicker from "expo-image-picker";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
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
interface OrderDetails {
  orderNumber: string;
  totalAmount: string;
  paymentMethod: string;
  estimatedDelivery: string;
}

interface CartItem {
  id: number;
  name: string;
  price: number;
  quantity: number;
  image: string;
  cart_item_id?: number;
}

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
            className="w-full py-3 rounded-lg bg-[#FF9500] items-center"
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
  if (!visible) return null;

  return (
    <Modal animationType="fade" transparent={true} visible={visible}>
      <View className="flex-1 items-center justify-center bg-black/80 p-6">
        <View className="bg-[#1A1A1A] rounded-xl w-full max-w-sm p-8 border border-white/10 shadow-2xl">
          <View className="items-center mb-6">
            <View className="w-16 h-16 bg-blue-500/20 rounded-full items-center justify-center mb-4">
              <MaterialCommunityIcons
                name="check-decagram"
                size={32}
                color="#3B82F6"
              />
            </View>
            <Text className="text-2xl font-bold text-white text-center">
              Payment Submitted!
            </Text>
            <Text className="text-gray-400 text-center mt-2 text-sm">
              We are verifying your transaction.
            </Text>
          </View>

          <View className="bg-[#121212] p-4 rounded-lg mb-6 border border-white/5">
            <View className="flex-row justify-between py-2 border-b border-white/5">
              <Text className="text-gray-400 text-sm">Order ID</Text>
              <Text className="font-bold text-white text-sm">
                {details.orderNumber}
              </Text>
            </View>
            <View className="flex-row justify-between py-2 border-b border-white/5">
              <Text className="text-gray-400 text-sm">Amount</Text>
              <Text className="font-bold text-[#FF9500] text-sm">
                ₱{details.totalAmount}
              </Text>
            </View>
            <View className="flex-row justify-between py-2 pt-2">
              <Text className="text-gray-400 text-sm">Method</Text>
              <Text className="font-bold text-blue-400 text-sm">GCash</Text>
            </View>
          </View>

          <TouchableOpacity
            onPress={onClose}
            className="bg-[#3B82F6] w-full py-3 rounded-lg items-center"
          >
            <Text className="text-white font-bold">Return to Home</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

export default function PaymentGcashWeb() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const { width } = useWindowDimensions();
  const isDesktop = width > 1024;

  // --- STATE ---
  const [referenceNumber, setReferenceNumber] = useState("");
  const [gcashNumber, setGcashNumber] = useState("");
  const [paymentScreenshot, setPaymentScreenshot] = useState<string | null>(
    null,
  );
  const [base64Image, setBase64Image] = useState<string | null>(null);
  const [showOrderSuccess, setShowOrderSuccess] = useState(false);
  const [submitting, setSubmitting] = useState(false);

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

  // --- DATA ---
  const totalAmount = Number(params.total || 0);
  const amountDueDisplay = totalAmount.toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const checkoutItems: CartItem[] = params.selectedItems
    ? JSON.parse(params.selectedItems as string)
    : [];

  const merchantGcashNumber = "0917 123 4567";
  const merchantGcashName = "Clifton Guitars";

  // --- VALIDATION ---
  const isRefExact =
    referenceNumber.length >= 12 && referenceNumber.length <= 13;
  const isGcashValid =
    gcashNumber.length === 11 && gcashNumber.startsWith("09");
  const hasScreenshot = paymentScreenshot !== null;
  const isFormValid =
    isRefExact && isGcashValid && hasScreenshot && totalAmount > 0;

  const [finalOrderDetails, setFinalOrderDetails] = useState<OrderDetails>({
    orderNumber: "...",
    totalAmount: amountDueDisplay,
    paymentMethod: "GCash",
    estimatedDelivery: "3-5 Days",
  });

  const handleUploadScreenshot = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: false,
        quality: 0.8,
        base64: true,
      });

      if (!result.canceled && result.assets[0]) {
        setPaymentScreenshot(result.assets[0].uri);
        setBase64Image(result.assets[0].base64 || null);
      }
    } catch (error) {
      showModal("Error", "Failed to pick image", "error");
    }
  };

  const uploadProof = async (userId: string) => {
    if (!base64Image) return null;
    try {
      const fileName = `${userId}/${Date.now()}_receipt.jpg`;
      const cleanBase64 = base64Image.includes("base64,")
        ? base64Image.split("base64,")[1]
        : base64Image;
      const { error } = await supabase.storage
        .from("receipts")
        .upload(fileName, decode(cleanBase64), { contentType: "image/jpeg" });
      if (error) throw error;
      const { data } = supabase.storage.from("receipts").getPublicUrl(fileName);
      return data.publicUrl;
    } catch (err: any) {
      console.error(err.message);
      return null;
    }
  };

  const handleSubmitPayment = async () => {
    if (!isFormValid) {
      if (!isRefExact)
        showModal(
          "Reference Number",
          "Reference number must be 12 or 13 digits.",
          "error",
        );
      else if (!isGcashValid)
        showModal(
          "GCash Number",
          "GCash number must be 11 digits starting with 09.",
          "error",
        );
      else if (!hasScreenshot)
        showModal(
          "Missing Proof",
          "Please upload a proof of payment.",
          "error",
        );
      return;
    }

    setSubmitting(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("User not logged in");

      const { data: userData } = await supabase
        .from("customers")
        .select("address")
        .eq("user_id", user.id)
        .single();
      const userAddress = userData?.address || "Address not provided";

      const proofUrl = await uploadProof(user.id);
      if (!proofUrl) throw new Error("Failed to upload screenshot.");

      const { data: orderData, error: orderError } = await supabase
        .from("orders")
        .insert({
          user_id: user.id,
          total_amount: totalAmount,
          payment_method: "Gcash",
          shipping_address: userAddress,
          status: "To Pay",
          payment_proof_url: proofUrl,
          payment_ref_no: referenceNumber,
          payment_phone_no: gcashNumber,
        })
        .select()
        .single();

      if (orderError) throw orderError;

      const orderItemsData = checkoutItems.map((item) => ({
        order_id: orderData.id,
        product_id: item.id,
        quantity: item.quantity,
        price_at_purchase: item.price,
      }));

      const { error: itemsError } = await supabase
        .from("order_items")
        .insert(orderItemsData);
      if (itemsError) throw itemsError;

      for (const item of orderItemsData) {
        await supabase.rpc("decrease_stock", {
          product_id_input: item.product_id,
          quantity_input: item.quantity,
        });
      }

      const cartIds = checkoutItems
        .map((c) => c.cart_item_id)
        .filter((id) => id !== undefined);
      if (cartIds.length > 0)
        await supabase.from("cart_items").delete().in("id", cartIds);

      setFinalOrderDetails({
        orderNumber: `#${orderData.id}`,
        totalAmount: amountDueDisplay,
        paymentMethod: "GCash",
        estimatedDelivery: "3-5 Days",
      });
      setShowOrderSuccess(true);
    } catch (error: any) {
      showModal("Payment Failed", error.message, "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View className="flex-1 bg-[#121212] relative">
      <WebHeader />
      <CustomModal
        visible={modalVisible}
        title={modalConfig.title}
        message={modalConfig.message}
        type={modalConfig.type}
        onConfirm={() => setModalVisible(false)}
      />

      <ScrollView className="flex-1" contentContainerStyle={{ flexGrow: 1 }}>
        <View className="max-w-7xl mx-auto w-full px-6 pt-32 pb-20">
          <View
            className={`flex-1 ${isDesktop ? "flex-row gap-12" : "flex-col gap-8"}`}
          >
            {/* LEFT COLUMN */}
            <View className={`${isDesktop ? "w-[400px]" : "w-full"}`}>
              <View className="bg-[#1A1A1A] p-6 rounded-xl border border-white/5 mb-6 shadow-lg">
                <Text className="text-gray-400 text-xs font-bold uppercase tracking-widest mb-2">
                  Total Amount Due
                </Text>
                <Text className="text-4xl font-extrabold text-[#FF9500]">
                  ₱{amountDueDisplay}
                </Text>
              </View>

              <View className="bg-white p-6 rounded-xl shadow-lg items-center mb-6">
                <View className="w-full aspect-square bg-gray-100 mb-4 rounded-lg overflow-hidden border-2 border-blue-500">
                  <Image
                    source={require("@/assets/images/qrcode.jpg")}
                    className="w-full h-full"
                    resizeMode="contain"
                  />
                </View>
                <Text className="text-gray-800 text-center text-sm mb-4">
                  Send exactly{" "}
                  <Text className="font-bold">₱{amountDueDisplay}</Text> to:
                </Text>
                <View className="bg-blue-50 w-full p-4 rounded-lg items-center border border-blue-100">
                  <Text className="text-blue-900 font-bold text-lg">
                    {merchantGcashName}
                  </Text>
                  <Text className="text-blue-700 font-mono text-xl tracking-widest font-bold mt-1">
                    {merchantGcashNumber}
                  </Text>
                </View>
              </View>
            </View>

            {/* RIGHT COLUMN */}
            <View className="flex-1 bg-[#1A1A1A] p-8 rounded-xl border border-white/5 shadow-xl h-fit">
              <Text className="text-white text-2xl font-bold mb-6">
                Submit Payment Proof
              </Text>

              <View className="mb-6">
                <Text className="text-gray-400 text-xs font-bold uppercase mb-2">
                  GCash Reference No. <Text className="text-red-500">*</Text>
                </Text>
                <TextInput
                  value={referenceNumber}
                  onChangeText={(text) =>
                    setReferenceNumber(text.replace(/[^0-9]/g, ""))
                  }
                  placeholder="13-digit reference number"
                  placeholderTextColor="#444"
                  maxLength={13}
                  className={`w-full h-14 bg-[#121212] border rounded-lg px-4 text-white text-base focus:border-[#FF9500] ${referenceNumber.length > 0 && !isRefExact ? "border-red-500" : "border-white/10"}`}
                  style={Platform.select({
                    web: { outlineStyle: "none" } as any,
                  })}
                />
              </View>

              <View className="mb-6">
                <Text className="text-gray-400 text-xs font-bold uppercase mb-2">
                  Your GCash Number <Text className="text-red-500">*</Text>
                </Text>
                <TextInput
                  value={gcashNumber}
                  onChangeText={(text) =>
                    setGcashNumber(text.replace(/[^0-9]/g, ""))
                  }
                  placeholder="09123456789"
                  placeholderTextColor="#444"
                  maxLength={11}
                  className={`w-full h-14 bg-[#121212] border rounded-lg px-4 text-white text-base focus:border-[#FF9500] ${gcashNumber.length > 0 && !isGcashValid ? "border-red-500" : "border-white/10"}`}
                  style={Platform.select({
                    web: { outlineStyle: "none" } as any,
                  })}
                />
              </View>

              <View className="mb-8">
                <Text className="text-gray-400 text-xs font-bold uppercase mb-2">
                  Payment Screenshot <Text className="text-red-500">*</Text>
                </Text>
                {paymentScreenshot ? (
                  <View className="relative w-full h-64 bg-[#121212] rounded-lg border border-blue-500 overflow-hidden">
                    <Image
                      source={{ uri: paymentScreenshot }}
                      className="w-full h-full"
                      resizeMode="contain"
                    />
                    <TouchableOpacity
                      onPress={() => setPaymentScreenshot(null)}
                      className="absolute top-3 right-3 bg-red-500 p-2 rounded-full"
                    >
                      <MaterialCommunityIcons
                        name="close"
                        size={20}
                        color="white"
                      />
                    </TouchableOpacity>
                  </View>
                ) : (
                  <TouchableOpacity
                    onPress={handleUploadScreenshot}
                    className="w-full h-40 bg-[#121212] border-2 border-dashed border-gray-700 rounded-lg items-center justify-center"
                  >
                    <MaterialCommunityIcons
                      name="cloud-upload-outline"
                      size={40}
                      color="#666"
                    />
                    <Text className="text-gray-500 font-medium mt-3">
                      Click to upload screenshot
                    </Text>
                  </TouchableOpacity>
                )}
              </View>

              <TouchableOpacity
                onPress={handleSubmitPayment}
                disabled={!isFormValid || submitting}
                className={`w-full py-4 rounded-lg items-center ${isFormValid && !submitting ? "bg-[#FF9500]" : "bg-gray-800 opacity-50"}`}
              >
                {submitting ? (
                  <ActivityIndicator color="black" />
                ) : (
                  <Text className="text-black font-bold text-lg uppercase">
                    Submit Payment
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
        <WebFooter />
      </ScrollView>

      <OrderSuccessModal
        visible={showOrderSuccess}
        onClose={() => router.replace("/(tabs)/home")}
        details={finalOrderDetails}
      />
    </View>
  );
}
