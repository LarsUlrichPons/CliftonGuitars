import { ChatBubble } from "@/components/chatbubble";
import WebHeader from "@/components/header";
import ProfileSidebar from "@/components/ProfileSidebar";
import { supabase } from "@/lib/supabase";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { Stack, useRouter } from "expo-router";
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
type WishlistItem = {
  id: number;
  product_id: number;
  product: {
    product_id: number;
    product_name: string;
    price: number;
    image_url: string | null;
    inventory: { stock_quantity: number | null }[];
    is_active: boolean | null;
  };
};

// --- COMPONENT: CUSTOM MODAL ---
const CustomModal = ({
  visible,
  title,
  message,
  type,
  onConfirm,
  onCancel,
}: {
  visible: boolean;
  title: string;
  message: string;
  type: "success" | "error" | "confirm";
  onConfirm: () => void;
  onCancel?: () => void;
}) => {
  if (!visible) return null;

  let iconName: any = "checkmark-circle";
  let iconColor = "#4ADE80"; // Green
  if (type === "error") {
    iconName = "alert-circle";
    iconColor = "#EF4444"; // Red
  } else if (type === "confirm") {
    iconName = "help-circle-outline";
    iconColor = "#FF9500"; // Orange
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

          {type === "confirm" ? (
            <View className="flex-row gap-4 w-full">
              <TouchableOpacity
                onPress={onCancel}
                className="flex-1 py-3 rounded-lg border border-white/10 items-center"
              >
                <Text className="text-white font-bold">Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={onConfirm}
                className="flex-1 py-3 rounded-lg bg-[#FF9500] items-center"
              >
                <Text className="text-black font-bold">Confirm</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity
              onPress={onConfirm}
              className="w-full py-3 rounded-lg bg-[#FF9500] items-center"
            >
              <Text className="text-black font-bold uppercase tracking-widest text-sm">
                OK
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </Modal>
  );
};

export default function WishlistWeb() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isMobile = width < 768;

  const [loading, setLoading] = useState(true);
  const [profileData, setProfileData] = useState<any>(null);
  const [wishlist, setWishlist] = useState<WishlistItem[]>([]);

  // Modal State
  const [modalVisible, setModalVisible] = useState(false);
  const [modalConfig, setModalConfig] = useState({
    title: "",
    message: "",
    type: "success" as "success" | "error" | "confirm",
    onConfirm: () => {},
    onCancel: () => {},
  });

  const showModal = (
    title: string,
    message: string,
    type: "success" | "error" | "confirm",
    onConfirm?: () => void,
    onCancel?: () => void,
  ) => {
    setModalConfig({
      title,
      message,
      type,
      onConfirm: onConfirm || (() => setModalVisible(false)),
      onCancel: onCancel || (() => setModalVisible(false)),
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

        const { data: wishlistData, error } = await supabase
          .from("wishlist")
          .select(
            `id, product_id, product: products (product_id, product_name, price, image_url, is_active, inventory ( stock_quantity ))`,
          )
          .eq("user_id", user.id)
          .order("date_added", { ascending: false });

        if (error) throw error;
        setWishlist((wishlistData || []).filter((item: any) => item.product));
      } catch (error) {
        console.error("Error fetching data:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const handleAddToCart = async (item: WishlistItem) => {
    const product = item.product;
    const stock = product.inventory?.[0]?.stock_quantity || 0;

    if (stock <= 0 || !product.is_active) {
      showModal(
        "Unavailable",
        "This product is currently out of stock.",
        "error",
      );
      return;
    }

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Not logged in");

      const { data: existingItem } = await supabase
        .from("cart_items")
        .select("id, quantity")
        .eq("user_id", user.id)
        .eq("product_id", item.product_id)
        .maybeSingle();

      if (existingItem) {
        await supabase
          .from("cart_items")
          .update({ quantity: (existingItem.quantity || 0) + 1 })
          .eq("id", existingItem.id);
      } else {
        await supabase.from("cart_items").insert({
          user_id: user.id,
          product_id: item.product_id,
          quantity: 1,
        });
      }
      showModal(
        "Added to Cart",
        `"${product.product_name}" is now in your cart!`,
        "success",
      );
    } catch (error) {
      showModal("Error", "Failed to add item to cart.", "error");
    }
  };

  const handleRemove = async (id: number) => {
    showModal(
      "Remove Item",
      "Are you sure you want to remove this from your wishlist?",
      "confirm",
      async () => {
        setModalVisible(false);
        setWishlist((prev) => prev.filter((item) => item.id !== id));
        await supabase.from("wishlist").delete().eq("id", id);
      },
    );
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
        onCancel={modalConfig.onCancel}
      />

      <ScrollView
        className="flex-1 pt-24"
        contentContainerStyle={{ flexGrow: 1, alignItems: "center" }}
        showsVerticalScrollIndicator={false}
      >
        <View
          className={`w-full max-w-[1200px]  pt-[40px] pb-10 px-6 mx-auto gap-6 ${isMobile ? "flex-col" : "flex-row items-start"}`}
        >
          <ProfileSidebar
            profile={profileData}
            activeMenu="Wish List"
            isMobile={isMobile}
            onMenuPress={(item) => {
              if (item.route) router.push(item.route as any);
            }}
          />

          <View className="flex-1 min-h-[600px]">
            <View className="mb-6">
              <Text className="text-white text-2xl font-bold tracking-wide">
                My Wishlist
              </Text>
            </View>

            {loading ? (
              <View className="flex-1 items-center justify-center">
                <ActivityIndicator size="large" color="#FF9500" />
              </View>
            ) : wishlist.length === 0 ? (
              <View className="flex-1 items-center justify-center bg-[#1A1A1A] rounded-xl border border-white/5 py-20">
                <MaterialCommunityIcons
                  name="heart-broken"
                  size={64}
                  color="#333"
                />
                <Text className="text-gray-500 mt-4 text-lg">
                  Your wishlist is empty
                </Text>
                <TouchableOpacity
                  onPress={() => router.push("/(tabs)/home")}
                  className="mt-6 bg-[#FF9500] px-8 py-3 rounded-lg"
                >
                  <Text className="text-black font-bold uppercase tracking-widest text-xs">
                    Start Shopping
                  </Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View className="gap-4">
                {wishlist.map((item) => (
                  <WishlistItemCard
                    key={item.id}
                    item={item}
                    isMobile={isMobile}
                    onAddToCart={() => handleAddToCart(item)}
                    onRemove={() => handleRemove(item.id)}
                    onPress={() =>
                      router.push({
                        pathname: "/Client_side/products_detail",
                        params: { id: item.product_id },
                      })
                    }
                  />
                ))}
              </View>
            )}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const WishlistItemCard = ({ item, onAddToCart, onRemove, onPress, isMobile }: any) => {
  const product = item.product;
  const stock = product.inventory?.[0]?.stock_quantity || 0;
  const inStock = stock > 0 && product.is_active;

  return (
    <View 
      className={`bg-[#1A1A1A] rounded-xl border border-white/5 p-4 sm:p-6 shadow-sm ${
        isMobile ? "flex-col items-center" : "flex-row items-center"
      } gap-4 sm:gap-6`}
    >
      <TouchableOpacity
        onPress={onPress}
        className={`${isMobile ? "w-40 h-40" : "w-24 h-24"} bg-white rounded-lg overflow-hidden border border-white/5`}
      >
        <Image
          source={{
            uri: product.image_url || "https://via.placeholder.com/150",
          }}
          className={`w-full h-full ${!inStock ? "opacity-40" : ""}`}
          resizeMode="contain"
        />
        {!inStock && (
          <View className="absolute inset-0 bg-black/60 items-center justify-center">
            <Text className="text-white text-[10px] font-bold uppercase">
              Sold Out
            </Text>
          </View>
        )}
      </TouchableOpacity>

      <View className={`flex-1 ${isMobile ? "items-center w-full" : ""}`}>
        <TouchableOpacity onPress={onPress}>
          <Text 
            className={`text-white font-bold mb-1 ${isMobile ? "text-xl text-center" : "text-lg"}`} 
            numberOfLines={2}
          >
            {product.product_name}
          </Text>
        </TouchableOpacity>
        <Text className={`text-[#FF9500] font-bold mb-2 ${isMobile ? "text-2xl" : "text-xl"}`}>
          ₱{product.price.toLocaleString("en-PH")}
        </Text>
        <Text
          className={
            inStock
              ? "text-green-500 text-[10px] font-bold uppercase"
              : "text-red-500 text-[10px] font-bold uppercase"
          }
        >
          {inStock ? "In Stock" : "Unavailable"}
        </Text>
      </View>

      <View className={`${isMobile ? "flex-row w-full gap-3 mt-4" : "items-end gap-3"}`}>
        <TouchableOpacity
          onPress={onRemove}
          className={`p-2 bg-white/5 rounded-full ${isMobile ? "flex-1 items-center justify-center py-3" : ""}`}
        >
          <MaterialCommunityIcons
            name="trash-can-outline"
            size={24}
            color="#EF4444"
          />
        </TouchableOpacity>
        <TouchableOpacity
          onPress={onAddToCart}
          disabled={!inStock}
          className={`flex-row items-center px-5 py-2.5 rounded-lg gap-2 ${
            inStock ? "bg-[#FF9500]" : "bg-gray-800 opacity-50"
          } ${isMobile ? "flex-[4] justify-center py-3" : ""}`}
        >
          <MaterialCommunityIcons name="cart-outline" size={20} color="black" />
          <Text className="text-black font-bold text-xs uppercase">
            Add to Cart
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};
