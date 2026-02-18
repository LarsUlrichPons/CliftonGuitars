import { ChatBubble } from "@/components/chatbubble";
import WebHeader from "@/components/header";
import ProfileSidebar from "@/components/ProfileSidebar"; // Ensure path is correct
import { supabase } from "@/lib/supabase";
import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import { decode } from "base64-arraybuffer";
import * as ImagePicker from "expo-image-picker";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
    ActivityIndicator,
    Image,
    Platform,
    ScrollView,
    Text,
    TextInput,
    TouchableOpacity,
    useWindowDimensions,
    View,
} from "react-native";

// --- TYPES ---
interface SuccessModalProps {
  visible: boolean;
  onClose: () => void;
}

export default function ReturnRefundedWeb() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const { width } = useWindowDimensions();
  const isMobile = width < 768;

  // Get Order ID safely
  const orderId = params.orderId
    ? parseInt(
        Array.isArray(params.orderId) ? params.orderId[0] : params.orderId,
      )
    : 0;

  // --- STATE ---
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [orderDetails, setOrderDetails] = useState<any>(null);
  const [profileData, setProfileData] = useState<any>(null);

  // Form State
  const [selectedReason, setSelectedReason] = useState<string>("");
  const [additionalComments, setAdditionalComments] = useState("");
  const [proofImage, setProofImage] = useState<string | null>(null);
  const [base64Proof, setBase64Proof] = useState<string | null>(null);
  const [isConfirmed, setIsConfirmed] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [showSuccessPopup, setShowSuccessPopup] = useState(false);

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

  // --- LOGIC ---

  // 1. Fetch Data
  useEffect(() => {
    const fetchData = async () => {
      if (!orderId) {
        setLoading(false);
        return;
      }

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

        // Fetch Order
        const { data: orderData, error } = await supabase
          .from("orders")
          .select(
            `
            *,
            order_items (
              quantity,
              price_at_purchase,
              products ( product_name, image_url )
            )
          `,
          )
          .eq("id", orderId)
          .single();

        if (error) throw error;
        setOrderDetails(orderData);
      } catch (err: any) {
        console.error("Error fetching data:", err);
        window.alert("Could not load order details.");
        router.back();
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [orderId]);

  // 2. Image Picker
  const pickImage = async () => {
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
  };

  // 3. Upload Logic
  const uploadProofImage = async (userId: string) => {
    if (!base64Proof) return null;
    try {
      const fileName = `${userId}/${Date.now()}_return.jpg`;
      const { error } = await supabase.storage
        .from("return_refunds")
        .upload(fileName, decode(base64Proof), { contentType: "image/jpeg" });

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

  // 4. Submit Return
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
        .eq("id", orderId);

      if (error) throw error;

      setShowSuccessPopup(true);
    } catch (error: any) {
      console.error("Return error:", error);
      window.alert(error.message || "Failed to submit request");
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    if (window.confirm("Are you sure you want to logout?")) {
      await supabase.auth.signOut();
      router.replace("/Client_side/login");
    }
  };

  const SuccessPopup = ({ visible, onClose }: SuccessModalProps) => {
    if (!visible) return null;
    return (
      <View className="absolute inset-0 z-50 items-center justify-center bg-black/70">
        <View className="bg-[#1A1A1A] border border-white/10 rounded-xl p-8 max-w-sm w-full items-center shadow-2xl">
          <View className="w-16 h-16 bg-[#FF9500]/20 rounded-full items-center justify-center mb-4 border border-[#FF9500]/50">
            <Feather name="check-circle" size={32} color="#FF9500" />
          </View>
          <Text className="text-xl font-bold text-white text-center mb-2">
            Request Submitted
          </Text>
          <Text className="text-gray-400 text-center mb-6">
            Your return/refund request is being processed.
          </Text>
          <TouchableOpacity
            onPress={onClose}
            className="bg-[#FF9500] hover:bg-[#E68600] py-3 rounded-lg w-full"
          >
            <Text className="text-white text-center font-bold">
              Return to Profile
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  // Helper Data Extraction
  const firstItem = orderDetails?.order_items?.[0];
  const productName = firstItem?.products?.product_name || "Product Name";
  const imageUrl = firstItem?.products?.image_url;
  const displayPrice = orderDetails?.total_amount || 0;
  const itemCount = orderDetails?.order_items?.length || 0;

  return (
    <View className="flex-1 bg-[#121212]">
      <ChatBubble />
      <WebHeader />
      <SuccessPopup
        visible={showSuccessPopup}
        onClose={() => router.replace("/(tabs)/profile")}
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
            onLogout={handleLogout}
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

            {loading ? (
              <View className="h-96 items-center justify-center">
                <ActivityIndicator size="large" color="#FF9500" />
              </View>
            ) : (
              <View className="bg-[#1A1A1A] rounded-lg border border-white/5 p-8">
                {/* Product Card */}
                <View className="flex-row bg-[#222] p-4 rounded border border-white/5 mb-8">
                  <Image
                    source={{
                      uri: imageUrl || "https://via.placeholder.com/100",
                    }}
                    className="w-20 h-20 rounded bg-gray-800 mr-4"
                    resizeMode="cover"
                  />
                  <View className="flex-1 justify-center">
                    <Text className="text-white font-bold text-lg mb-1">
                      {productName}
                    </Text>
                    {itemCount > 1 && (
                      <Text className="text-gray-500 text-sm mb-1">
                        (+{itemCount - 1} more items in this order)
                      </Text>
                    )}
                    <Text className="text-[#FF9500] font-bold text-xl">
                      ₱{displayPrice.toLocaleString("en-PH")}
                    </Text>
                  </View>
                </View>

                {/* --- FORM SECTION --- */}
                <View className="max-w-2xl">
                  {/* Reason Dropdown */}
                  <View className="mb-6 relative z-20">
                    <Text className="text-gray-400 text-sm mb-2 font-bold">
                      Reason for Return
                    </Text>
                    <TouchableOpacity
                      onPress={() => setShowDropdown(!showDropdown)}
                      className="flex-row justify-between items-center bg-[#252525] border border-white/10 rounded px-4 h-12"
                    >
                      <Text
                        className={`text-base ${
                          selectedReason ? "text-white" : "text-gray-500"
                        }`}
                      >
                        {selectedReason || "Select a reason"}
                      </Text>
                      <Feather
                        name={showDropdown ? "chevron-up" : "chevron-down"}
                        size={20}
                        color="#666"
                      />
                    </TouchableOpacity>

                    {/* Dropdown Options */}
                    {showDropdown && (
                      <View className="absolute top-full left-0 right-0 mt-1 bg-[#252525] border border-white/10 rounded shadow-xl z-50">
                        {returnReasons.map((reason, index) => (
                          <TouchableOpacity
                            key={reason}
                            onPress={() => {
                              setSelectedReason(reason);
                              setShowDropdown(false);
                            }}
                            className={`p-3 hover:bg-[#333] transition-colors ${
                              index !== returnReasons.length - 1
                                ? "border-b border-white/5"
                                : ""
                            }`}
                          >
                            <Text className="text-white text-sm">{reason}</Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    )}
                  </View>

                  {/* Comments */}
                  <View className="mb-6">
                    <Text className="text-gray-400 text-sm mb-2 font-bold">
                      Additional Comments
                    </Text>
                    <TextInput
                      multiline
                      numberOfLines={4}
                      placeholder="Describe the issue in detail..."
                      placeholderTextColor="#555"
                      value={additionalComments}
                      onChangeText={setAdditionalComments}
                      className="bg-[#252525] border border-white/10 text-white rounded p-4 min-h-[120px] focus:border-[#FF9500] outline-none"
                      style={Platform.select({
                        web: { outlineStyle: "none" } as any,
                      })}
                    />
                  </View>

                  {/* Image Upload */}
                  <View className="mb-8">
                    <Text className="text-gray-400 text-sm mb-2 font-bold">
                      Attach Proof (Optional)
                    </Text>
                    <TouchableOpacity
                      onPress={pickImage}
                      className="border-2 border-dashed border-white/10 rounded-lg p-6 items-center justify-center bg-[#252525] hover:bg-[#2A2A2A] transition-colors h-48"
                    >
                      {proofImage ? (
                        <Image
                          source={{ uri: proofImage }}
                          className="w-full h-full rounded-lg"
                          resizeMode="contain"
                        />
                      ) : (
                        <View className="items-center">
                          <Feather name="camera" size={32} color="#9CA3AF" />
                          <Text className="text-gray-500 text-sm mt-2">
                            Click to upload photo
                          </Text>
                        </View>
                      )}
                    </TouchableOpacity>
                  </View>

                  {/* Checkbox */}
                  <TouchableOpacity
                    onPress={() => setIsConfirmed(!isConfirmed)}
                    className="flex-row items-center mb-8 cursor-pointer"
                  >
                    <View
                      className={`w-5 h-5 rounded border items-center justify-center mr-3 ${
                        isConfirmed
                          ? "bg-[#FF9500] border-[#FF9500]"
                          : "bg-transparent border-gray-500"
                      }`}
                    >
                      {isConfirmed && (
                        <Feather name="check" size={14} color="white" />
                      )}
                    </View>
                    <Text className="text-gray-300 select-none">
                      I confirm this request is accurate
                    </Text>
                  </TouchableOpacity>

                  {/* Submit Button */}
                  <TouchableOpacity
                    onPress={handleSubmitReturn}
                    disabled={!selectedReason || !isConfirmed || submitting}
                    className={`py-4 rounded shadow-lg items-center ${
                      selectedReason && isConfirmed && !submitting
                        ? "bg-[#FF9500] hover:bg-[#E68600]"
                        : "bg-gray-700 cursor-not-allowed opacity-50"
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
