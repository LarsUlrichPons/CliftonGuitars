import { ChatBubble } from "@/components/chatbubble";
import WebHeader from "@/components/header";
import ProfileSidebar from "@/components/ProfileSidebar";
import { supabase } from "@/lib/supabase";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View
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
  let iconColor = "#4ADE80";
  if (type === "error") {
    iconName = "alert-circle";
    iconColor = "#EF4444";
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

export default function RateProductWeb() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const { width } = useWindowDimensions();
  const isMobile = width < 768;

  const productId = params.productId ? parseInt(params.productId as string) : 0;
  const orderId = params.orderId ? parseInt(params.orderId as string) : 0;

  // --- STATE ---
  const [loading, setLoading] = useState(true);
  const [profileData, setProfileData] = useState<any>(null);
  const [productData, setProductData] = useState({
    name: "Loading Product...",
    price: 0,
    imageUrl: "",
  });

  const [rating, setRating] = useState(0);
  const [review, setReview] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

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

  useEffect(() => {
    const fetchData = async () => {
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

        if (productId) {
          const { data: product, error } = await supabase
            .from("products")
            .select("product_name, price, image_url")
            .eq("product_id", productId)
            .single();

          if (error) throw error;
          if (product) {
            setProductData({
              name: product.product_name,
              price: product.price,
              imageUrl: product.image_url || "https://via.placeholder.com/150",
            });
          }
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [productId]);

  const handleSubmit = async () => {
    if (rating === 0) {
      showModal("Rating Required", "Please select a star rating.", "error");
      return;
    }
    if (review.trim().length < 5) {
      showModal(
        "Review Too Short",
        "Please write at least 5 characters.",
        "error",
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Not logged in");

      const { error: ratingError } = await supabase
        .from("product_ratings")
        .insert({
          user_id: user.id,
          product_id: productId,
          order_id: orderId,
          rating: rating,
          review: review,
        });

      if (ratingError) {
        if (ratingError.code === "23505")
          throw new Error("You have already rated this product.");
        throw ratingError;
      }

      await supabase
        .from("order_items")
        .update({ is_rated: true })
        .eq("order_id", orderId)
        .eq("product_id", productId);

      setIsSuccess(true);
      showModal("Success!", "Review submitted! Thank you.", "success", () => {
        setModalVisible(false);
        router.replace({
          pathname: "/(tabs)/profile",
          params: { activeTab: "Completed" },
        });
      });
    } catch (error: any) {
      showModal("Error", error.message || "Failed to submit review.", "error");
      setIsSubmitting(false);
    }
  };

  const RatingStar = ({
    filled,
    onPress,
  }: {
    filled: boolean;
    onPress: () => void;
  }) => (
    <TouchableOpacity onPress={onPress} className="p-1">
      <MaterialCommunityIcons
        name={filled ? "star" : "star-outline"}
        size={40}
        color={filled ? "#FFD700" : "#444"}
      />
    </TouchableOpacity>
  );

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
      >
        <View
          className={`w-full max-w-[1200px] pb-10 px-6 mx-auto gap-6 ${isMobile ? "flex-col" : "flex-row items-start"}`}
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
            <View className="flex-row items-center gap-4 mb-6">
              <TouchableOpacity onPress={() => router.back()}>
                <MaterialCommunityIcons
                  name="arrow-left"
                  size={24}
                  color="white"
                />
              </TouchableOpacity>
              <Text className="text-white text-2xl font-medium">
                Write a Review
              </Text>
            </View>

            {loading ? (
              <View className="h-96 justify-center items-center">
                <ActivityIndicator size="large" color="#FF9500" />
              </View>
            ) : (
              <View className="bg-[#1A1A1A] rounded-lg border border-white/5 p-8">
                <View className="flex-row items-center bg-[#252525] p-4 rounded border border-white/5 mb-8">
                  <Image
                    source={{ uri: productData.imageUrl }}
                    className="w-16 h-16 rounded bg-gray-800 mr-4"
                    resizeMode="contain"
                  />
                  <View className="flex-1">
                    <Text className="text-white font-bold text-lg">
                      {productData.name}
                    </Text>
                    <Text className="text-[#FF9500] font-bold">
                      ₱{productData.price.toLocaleString("en-PH")}
                    </Text>
                  </View>
                </View>

                <View className="max-w-3xl">
                  <View className="mb-8 items-center md:items-start">
                    <Text className="text-white text-lg font-bold mb-4">
                      Your Rating
                    </Text>
                    <View className="flex-row items-center gap-2 mb-2">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <RatingStar
                          key={star}
                          filled={star <= rating}
                          onPress={() => setRating(star)}
                        />
                      ))}
                    </View>
                    <Text className="text-[#FF9500] font-bold uppercase tracking-widest text-xs mt-2">
                      {rating === 0
                        ? "Select Stars"
                        : ["Poor", "Fair", "Good", "Very Good", "Excellent"][
                            rating - 1
                          ]}
                    </Text>
                  </View>

                  <View className="mb-8">
                    <Text className="text-white text-lg font-bold mb-3">
                      Your Feedback
                    </Text>
                    <TextInput
                      multiline
                      numberOfLines={6}
                      placeholder="How was the product? Quality, sound, feel..."
                      placeholderTextColor="#555"
                      value={review}
                      onChangeText={setReview}
                      className="bg-[#252525] border border-white/10 text-white rounded-xl p-4 min-h-[150px] outline-none focus:border-[#FF9500]"
                    />
                    <Text className="text-gray-500 text-xs text-right mt-2">
                      {review.length}/500
                    </Text>
                  </View>

                  <TouchableOpacity
                    onPress={handleSubmit}
                    disabled={isSubmitting || rating === 0}
                    className={`py-4 rounded-lg items-center ${isSubmitting || rating === 0 ? "bg-gray-700 opacity-50" : "bg-[#FF9500]"}`}
                  >
                    {isSubmitting ? (
                      <ActivityIndicator color="black" />
                    ) : (
                      <Text className="text-black font-bold uppercase tracking-widest">
                        Submit Review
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
