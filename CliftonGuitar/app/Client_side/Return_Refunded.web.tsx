import { ChatBubble } from "@/components/chatbubble";
import WebHeader from "@/components/header";
import ProfileSidebar from "@/components/ProfileSidebar";
import { supabase } from "@/lib/supabase";
import {
  Feather,
  Ionicons,
  MaterialCommunityIcons,
  MaterialIcons,
} from "@expo/vector-icons";
import { decode } from "base64-arraybuffer";
import * as ImagePicker from "expo-image-picker";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";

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
            className={`w-full py-3 rounded-lg items-center ${isError ? "bg-red-500" : "bg-green-500"}`}
          >
            <Text className="text-white font-bold uppercase tracking-widest text-sm">
              OK
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

export default function ReturnRefundWeb() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const { width } = useWindowDimensions();
  const isMobile = width < 768;

  const orderId = params.orderId ? parseInt(params.orderId as string) : 0;

  // --- STATE ---
  const [loadingData, setLoadingData] = useState(true);
  const [profileData, setProfileData] = useState<any>(null);

  // Form State
  const [selectedReason, setSelectedReason] = useState<string>("");
  const [additionalComments, setAdditionalComments] = useState("");
  const [proofImage, setProofImage] = useState<string | null>(null);
  const [base64Proof, setBase64Proof] = useState<string | null>(null);
  const [isConfirmed, setIsConfirmed] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Order Details
  const [orderDetails, setOrderDetails] = useState({
    id: orderId,
    name: "Loading Product...",
    price: 0,
    imageUrl: "",
    status: "",
  });

  // Modal State
  const [modalVisible, setModalVisible] = useState(false);
  const [modalConfig, setModalConfig] = useState({
    title: "",
    message: "",
    type: "success" as "success" | "error",
    onConfirm: () => {},
  });

  const returnReasons = [
    "Product damaged or defective",
    "Wrong item received",
    "Item not as described",
    "Changed my mind",
    "Size doesn't fit",
    "Quality not as expected",
    "Received incomplete order",
    "Other reason",
  ];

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

  // 1. Fetch Initial Data
  useEffect(() => {
    const fetchDetails = async () => {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) {
          router.replace("/Client_side/login");
          return;
        }

        // Fetch Profile for Sidebar
        const { data: profile } = await supabase
          .from("customers")
          .select("first_name, last_name, avatar_url")
          .eq("user_id", user.id)
          .single();
        setProfileData(profile);

        // Fetch Order Info
        if (orderDetails.id) {
          const { data, error } = await supabase
            .from("orders")
            .select(
              `
              total_amount,
              status,
              order_items (
                quantity,
                products ( product_name, image_url )
              )
            `,
            )
            .eq("id", orderDetails.id)
            .single();

          if (error) throw error;

          if (data) {
            const firstItem = data.order_items[0];
            const productInfo = firstItem?.products;

            setOrderDetails({
              id: orderDetails.id,
              name: productInfo?.product_name || "Unknown Item",
              price: data.total_amount,
              imageUrl:
                productInfo?.image_url || "https://via.placeholder.com/150",
              status: data.status || "",
            });
          }
        }
      } catch (err) {
        console.error("Error fetching details:", err);
      } finally {
        setLoadingData(false);
      }
    };

    fetchDetails();
  }, [orderDetails.id]);

  // 2. Image Picker
  const pickImage = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: false,
        quality: 0.5,
        base64: true,
      });

      if (!result.canceled && result.assets[0]) {
        setProofImage(result.assets[0].uri);
        setBase64Proof(result.assets[0].base64 || null);
      }
    } catch (error) {
      showModal("Upload Error", "Failed to access image library.", "error");
    }
  };

  // 3. Upload to Supabase
  const uploadProofImage = async (userId: string) => {
    if (!base64Proof) return null;
    try {
      const fileName = `${userId}/${Date.now()}_return.jpg`;
      const cleanBase64 = base64Proof.includes("base64,")
        ? base64Proof.split("base64,")[1]
        : base64Proof;

      const { error } = await supabase.storage
        .from("return_refunds")
        .upload(fileName, decode(cleanBase64), { contentType: "image/jpeg" });

      if (error) throw error;
      const { data } = supabase.storage
        .from("return_refunds")
        .getPublicUrl(fileName);
      return data.publicUrl;
    } catch (error) {
      console.error("Upload failed:", error);
      return null;
    }
  };

  // 4. Submit Form
  const handleSubmitReturn = async () => {
    if (!selectedReason || !isConfirmed) return;
    setSubmitting(true);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Not logged in");

      let proofUrl = null;
      if (base64Proof) {
        proofUrl = await uploadProofImage(user.id);
      }

      const fullReason = additionalComments
        ? `${selectedReason}\n\nUser Notes: ${additionalComments}`
        : selectedReason;

      const { error } = await supabase
        .from("orders")
        .update({
          status: "Return/Refunded",
          cancellation_status: "Processing",
          cancellation_reason: fullReason,
          cancellation_proof_url: proofUrl,
        })
        .eq("id", orderDetails.id);

      if (error) throw error;

      showModal(
        "Request Submitted",
        "Your return/refund request has been successfully submitted.",
        "success",
        () => {
          setModalVisible(false);
          router.replace({
            pathname: "/(tabs)/profile",
            params: { activeTab: "Return/Refunded" },
          });
        },
      );
    } catch (error: any) {
      showModal("Error", error.message || "Failed to submit request", "error");
    } finally {
      setSubmitting(false);
    }
  };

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
        onConfirm={modalConfig.onConfirm}
      />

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
          />

          {/* ================= MAIN CONTENT ================= */}
          <View className="flex-1">
            <View className="flex-row items-center gap-4 mb-6">
              <TouchableOpacity onPress={() => router.back()}>
                <MaterialCommunityIcons
                  name="arrow-left"
                  size={24}
                  color="white"
                />
              </TouchableOpacity>
              <Text className="text-white text-2xl font-medium tracking-wide">
                Request Return/Refund
              </Text>
            </View>

            {loadingData ? (
              <View className="h-96 items-center justify-center">
                <ActivityIndicator size="large" color="#EF4444" />
              </View>
            ) : (
              <View className="bg-[#1A1A1A] rounded-lg border border-white/5 p-8">
                {/* Warning Banner */}
                <View className="flex-row items-start gap-3 p-4 bg-red-900/10 rounded-lg border border-red-500/20 mb-8">
                  <MaterialIcons
                    name="info-outline"
                    size={20}
                    color="#EF4444"
                  />
                  <Text className="text-red-200 text-sm flex-1 leading-5">
                    You are requesting a return/refund for Order #
                    {orderDetails.id}. Please ensure the item is in its original
                    condition and packaging.
                  </Text>
                </View>

                {/* Product Summary */}
                <Text className="text-white text-lg font-bold mb-4">
                  Item Details
                </Text>
                <View className="flex-row items-center bg-[#252525] p-4 rounded-lg border border-white/5 mb-8">
                  <Image
                    source={{ uri: orderDetails.imageUrl }}
                    className="w-20 h-20 rounded bg-[#121212] mr-4 border border-white/5"
                    resizeMode="contain"
                  />
                  <View className="flex-1">
                    <Text
                      className="text-white font-bold text-lg mb-1"
                      numberOfLines={2}
                    >
                      {orderDetails.name}
                    </Text>
                    <Text className="text-[#FF9500] font-bold text-lg">
                      Refund Amount: ₱
                      {orderDetails.price.toLocaleString("en-PH")}
                    </Text>
                  </View>
                </View>

                {/* Form Area */}
                <View className="max-w-3xl">
                  {/* 1. Reason Dropdown */}
                  <View className="mb-6 z-50">
                    <Text className="text-white text-base font-bold mb-3">
                      Reason for Return <Text className="text-red-500">*</Text>
                    </Text>
                    <TouchableOpacity
                      onPress={() => setShowDropdown(!showDropdown)}
                      className="bg-[#252525] border border-white/10 rounded-xl p-4 flex-row justify-between items-center"
                    >
                      <Text
                        className={`text-base ${selectedReason ? "text-white" : "text-gray-500"}`}
                      >
                        {selectedReason || "Select a reason"}
                      </Text>
                      <Feather
                        name={showDropdown ? "chevron-up" : "chevron-down"}
                        size={20}
                        color="#6b7280"
                      />
                    </TouchableOpacity>

                    {showDropdown && (
                      <View className="absolute top-[85px] left-0 right-0 border border-white/10 bg-[#252525] rounded-xl z-50 shadow-2xl max-h-60 overflow-hidden">
                        <ScrollView nestedScrollEnabled>
                          {returnReasons.map((reason, index) => (
                            <TouchableOpacity
                              key={reason}
                              onPress={() => {
                                setSelectedReason(reason);
                                setShowDropdown(false);
                              }}
                              className={`p-4 border-b border-white/5 ${index === returnReasons.length - 1 ? "border-b-0" : ""} hover:bg-white/5`}
                            >
                              <Text className="text-base text-gray-200">
                                {reason}
                              </Text>
                            </TouchableOpacity>
                          ))}
                        </ScrollView>
                      </View>
                    )}
                  </View>

                  {/* 2. Additional Comments */}
                  <View className="mb-6 z-10">
                    <Text className="text-white text-base font-bold mb-3">
                      Additional Comments
                    </Text>
                    <TextInput
                      multiline
                      numberOfLines={4}
                      placeholder="Describe the issue in detail to help us process your request faster..."
                      placeholderTextColor="#555"
                      value={additionalComments}
                      onChangeText={setAdditionalComments}
                      className="bg-[#252525] border border-white/10 text-white rounded-xl p-4 min-h-[120px] outline-none focus:border-red-500 text-base"
                      style={Platform.select({
                        web: { outlineStyle: "none" } as any,
                      })}
                      maxLength={500}
                    />
                  </View>

                  {/* 3. Image Upload */}
                  <View className="mb-8 z-10">
                    <Text className="text-white text-base font-bold mb-3">
                      Attach Proof (Optional)
                    </Text>
                    {proofImage ? (
                      <View className="relative w-full h-48 bg-[#121212] rounded-lg border border-white/10 overflow-hidden">
                        <Image
                          source={{ uri: proofImage }}
                          className="w-full h-full"
                          resizeMode="contain"
                        />
                        <TouchableOpacity
                          onPress={() => {
                            setProofImage(null);
                            setBase64Proof(null);
                          }}
                          className="absolute top-3 right-3 bg-red-500/90 hover:bg-red-600 p-2 rounded-full shadow-lg"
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
                        onPress={pickImage}
                        className="w-full h-32 bg-[#121212] border-2 border-dashed border-gray-600 rounded-lg items-center justify-center hover:bg-[#1f1f1f] hover:border-gray-500 transition-all cursor-pointer"
                      >
                        <Feather name="camera" size={32} color="#666" />
                        <Text className="text-gray-500 font-medium mt-3">
                          Click to upload photo
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>

                  {/* 4. Confirmation Checkbox */}
                  <TouchableOpacity
                    onPress={() => setIsConfirmed(!isConfirmed)}
                    className="flex-row items-center mb-8 z-10"
                  >
                    <View
                      className={`w-6 h-6 rounded border-2 mr-3 items-center justify-center ${
                        isConfirmed
                          ? "bg-red-500 border-red-500"
                          : "bg-transparent border-gray-500"
                      }`}
                    >
                      {isConfirmed && (
                        <Feather name="check" size={16} color="white" />
                      )}
                    </View>
                    <Text className="text-base text-gray-300 font-medium select-none">
                      I confirm this request and the information provided is
                      accurate
                    </Text>
                  </TouchableOpacity>

                  {/* 5. Submit Button */}
                  <TouchableOpacity
                    onPress={handleSubmitReturn}
                    disabled={!selectedReason || !isConfirmed || submitting}
                    className={`py-4 rounded-lg items-center transition-all z-10 ${
                      !selectedReason || !isConfirmed || submitting
                        ? "bg-gray-800 cursor-not-allowed opacity-50"
                        : "bg-red-600 hover:bg-red-700 shadow-lg shadow-red-900/20"
                    }`}
                  >
                    {submitting ? (
                      <ActivityIndicator color="white" size="small" />
                    ) : (
                      <Text className="text-white font-bold text-base uppercase tracking-wider">
                        Submit Request
                      </Text>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
