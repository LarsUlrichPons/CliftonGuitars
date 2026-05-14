import { ChatBubble } from "@/components/chatbubble";
import WebHeader from "@/components/header";
import ProfileSidebar from "@/components/ProfileSidebar"; // Ensure path is correct
import { supabase } from "@/lib/supabase";
import { Feather, Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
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

  let iconName: any = "checkmark-circle";
  let iconColor = "#4ADE80"; // Green for success
  if (type === "error") {
    iconName = "alert-circle";
    iconColor = "#EF4444"; // Red for error
  }

  return (
    <Modal animationType="fade" transparent={true} visible={visible}>
      <View className="flex-1 items-center justify-center bg-black/80 p-6 z-50">
        <View className="bg-[#1A1A1A] rounded-xl w-full max-w-sm p-8 border border-white/10 shadow-2xl items-center">
          <Ionicons
            name={iconName}
            size={56}
            color={iconColor}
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
            className="w-full py-3 rounded-lg bg-[#FF9500] hover:bg-[#E68A00] items-center transition-colors"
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

export default function CancelOrderWeb() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isMobile = width < 768;
  const params = useLocalSearchParams();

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
  const [isConfirmed, setIsConfirmed] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);

  // Modal State
  const [modalVisible, setModalVisible] = useState(false);
  const [modalConfig, setModalConfig] = useState({
    title: "",
    message: "",
    type: "success" as "success" | "error",
    onConfirm: () => {},
  });

  const cancellationReasons = [
    "Ordered by mistake",
    "Changed my mind",
    "Found a Better Price",
    "Item too expensive",
    "Delivery takes too long",
    "Duplicate order",
    "Other reason",
  ];

  // --- LOGIC ---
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

        const { data: profile } = await supabase
          .from("customers")
          .select("first_name, last_name, avatar_url")
          .eq("user_id", user.id)
          .single();
        setProfileData(profile);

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
        showModal("Error", "Could not load order details.", "error", () => {
          setModalVisible(false);
          router.back();
        });
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [orderId]);

  const handleSubmitCancellation = async () => {
    if (!selectedReason || !isConfirmed) return;

    setSubmitting(true);
    try {
      const fullReason = additionalComments
        ? `${selectedReason}\n\nUser Notes: ${additionalComments}`
        : selectedReason;

      const { error } = await supabase
        .from("orders")
        .update({
          cancellation_status: "Pending",
          cancellation_reason: fullReason,
          updated_at: new Date().toISOString(),
        })
        .eq("id", orderId);

      if (error) throw error;

      showModal(
        "Request Submitted",
        "Your cancellation request is pending admin approval.",
        "success",
        () => {
          setModalVisible(false);
          router.replace("/(tabs)/profile");
        },
      );
    } catch (error: any) {
      console.error("Cancellation error:", error);
      showModal("Error", error.message || "Failed to submit request", "error");
      setSubmitting(false);
    }
  };

  const firstItem = orderDetails?.order_items?.[0];
  const productName = firstItem?.products?.product_name || "Product Name";
  const imageUrl = firstItem?.products?.image_url;
  const displayPrice = orderDetails?.total_amount || 0;
  const itemCount = orderDetails?.order_items?.length || 0;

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
          <View className="flex-1 w-full">
            <View className="flex-row items-center gap-4 mb-6">
              <Text className="text-white text-2xl font-medium tracking-wide">
                Request Cancellation
              </Text>
            </View>

            {loading ? (
              <View className="h-96 items-center justify-center">
                <ActivityIndicator size="large" color="#FF9500" />
              </View>
            ) : (
              <View className="bg-[#1A1A1A] w-full rounded-lg border border-white/5 p-8">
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
                <View className="w-full max-w-2xl">
                  {/* Reason Dropdown */}
                  <View className="mb-6 relative z-20">
                    <Text className="text-gray-400 text-sm mb-2 font-bold">
                      Reason for Cancellation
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
                        {cancellationReasons.map((reason, index) => (
                          <TouchableOpacity
                            key={reason}
                            onPress={() => {
                              setSelectedReason(reason);
                              setShowDropdown(false);
                            }}
                            className={`p-3 hover:bg-[#333] transition-colors ${
                              index !== cancellationReasons.length - 1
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
                      Additional Comments (Optional)
                    </Text>
                    <TextInput
                      multiline
                      numberOfLines={4}
                      placeholder="Details about why you want to cancel..."
                      placeholderTextColor="#555"
                      value={additionalComments}
                      onChangeText={setAdditionalComments}
                      className="bg-[#252525] border border-white/10 text-white rounded p-4 min-h-[120px] focus:border-[#FF9500] outline-none"
                      style={Platform.select({
                        web: { outlineStyle: "none" } as any,
                      })}
                    />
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
                      I confirm this cancellation request
                    </Text>
                  </TouchableOpacity>

                  {/* Submit Button */}
                  <TouchableOpacity
                    onPress={handleSubmitCancellation}
                    disabled={!selectedReason || !isConfirmed || submitting}
                    className={`py-4 rounded shadow-lg items-center ${
                      selectedReason && isConfirmed && !submitting
                        ? "bg-red-600 hover:bg-red-700"
                        : "bg-gray-700 cursor-not-allowed opacity-50"
                    }`}
                  >
                    {submitting ? (
                      <ActivityIndicator color="white" size="small" />
                    ) : (
                      <Text className="text-white font-bold text-base uppercase tracking-wider">
                        Submit Cancellation Request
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
