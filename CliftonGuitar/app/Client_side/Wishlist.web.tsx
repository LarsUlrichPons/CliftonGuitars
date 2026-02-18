import { ChatBubble } from "@/components/chatbubble";
import WebHeader from "@/components/header";
import ProfileSidebar from "@/components/ProfileSidebar"; // Ensure path is correct
import { supabase } from "@/lib/supabase";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Stack, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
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

export default function WishlistWeb() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isMobile = width < 768;

  const [loading, setLoading] = useState(true);
  const [profileData, setProfileData] = useState<any>(null);
  const [wishlist, setWishlist] = useState<WishlistItem[]>([]);

  // 1. Fetch Data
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
            `
            id,
            product_id,
            product: products (
              product_id,
              product_name,
              price,
              image_url,
              is_active,
              inventory ( stock_quantity )
            )
          `,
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

  // 2. Add to Cart Logic
  const handleAddToCart = async (item: WishlistItem) => {
    const product = item.product;
    const stock = product.inventory?.[0]?.stock_quantity || 0;

    if (stock <= 0 || !product.is_active) {
      window.alert("This product is currently unavailable.");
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
      window.alert(`"${product.product_name}" added to cart!`);
    } catch (error) {
      console.error(error);
      window.alert("Failed to add to cart.");
    }
  };

  // 3. Remove Item
  const handleRemove = async (id: number) => {
    if (!window.confirm("Remove this item from your wishlist?")) return;
    setWishlist((prev) => prev.filter((item) => item.id !== id));
    try {
      await supabase.from("wishlist").delete().eq("id", id);
    } catch (error) {
      console.error(error);
      window.alert("Failed to remove item.");
    }
  };

  return (
    <View className="flex-1 bg-[#121212]">
      <Stack.Screen options={{ headerShown: false }} />
      <ChatBubble />
      <WebHeader />

      <ScrollView
        className="flex-1 pt-24"
        contentContainerStyle={{ flexGrow: 1, alignItems: "center" }}
        showsVerticalScrollIndicator={false}
      >
        <View
          className={`w-full max-w-[1200px] pb-10 px-6 mx-auto gap-6 ${isMobile ? "flex-col" : "flex-row items-start"}`}
        >
          {/* SIDEBAR */}
          <ProfileSidebar
            profile={profileData}
            activeMenu="Wish List"
            isMobile={isMobile}
            onMenuPress={(item) => {
              if (item.route) router.push(item.route as any);
            }}
            onLogout={async () => {
              await supabase.auth.signOut();
              router.replace("/Client_side/login");
            }}
          />

          {/* MAIN CONTENT */}
          <View className="flex-1 min-h-[600px]">
            <View className="mb-6">
              <Text className="text-white text-2xl font-medium tracking-wide">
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
                  className="mt-6 bg-[#FF9500] px-6 py-2 rounded"
                >
                  <Text className="text-white font-bold text-sm">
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

// --- SEPARATE COMPONENT FOR PRODUCT CARD ---
const WishlistItemCard = ({
  item,
  onAddToCart,
  onRemove,
  onPress,
}: {
  item: WishlistItem;
  onAddToCart: () => void;
  onRemove: () => void;
  onPress: () => void;
}) => {
  const product = item.product;
  const stock = product.inventory?.[0]?.stock_quantity || 0;
  const inStock = stock > 0 && product.is_active;

  return (
    <View className="bg-[#1A1A1A] rounded-lg border border-white/5 p-6 flex-row items-center gap-6 shadow-sm hover:border-white/10 transition-all">
      {/* Product Image */}
      <TouchableOpacity
        onPress={onPress}
        className="w-24 h-24 bg-white rounded-lg overflow-hidden border border-white/5"
      >
        <Image
          source={{
            uri: product.image_url || "https://via.placeholder.com/150",
          }}
          className={`w-full h-full ${!inStock ? "opacity-50" : ""}`}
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

      {/* Info Section */}
      <View className="flex-1 justify-between h-24 py-1">
        <View>
          <TouchableOpacity onPress={onPress}>
            <Text
              className="text-white text-lg font-bold mb-1 hover:text-[#FF9500] transition-colors"
              numberOfLines={1}
            >
              {product.product_name}
            </Text>
          </TouchableOpacity>
          <Text className="text-[#FF9500] text-xl font-bold">
            ₱{product.price.toLocaleString("en-PH")}
          </Text>
        </View>

        <View className="flex-row items-center gap-2">
          {!inStock ? (
            <Text className="text-red-500 text-xs font-bold uppercase tracking-wide">
              Currently Unavailable
            </Text>
          ) : (
            <Text className="text-green-500 text-xs font-bold uppercase tracking-wide">
              In Stock
            </Text>
          )}
        </View>
      </View>

      {/* Actions (Right Side) */}
      <View className="items-end gap-3">
        <TouchableOpacity
          onPress={onRemove}
          className="p-2 rounded hover:bg-white/5 group transition-colors"
        >
          <MaterialCommunityIcons
            name="trash-can-outline"
            size={20}
            color="#666"
            className="group-hover:text-red-500"
          />
        </TouchableOpacity>

        <TouchableOpacity
          onPress={onAddToCart}
          disabled={!inStock}
          className={`flex-row items-center px-5 py-2.5 rounded-lg gap-2 shadow-md ${
            inStock
              ? "bg-[#FF9500] hover:bg-[#E68600]"
              : "bg-gray-700 opacity-50 cursor-not-allowed"
          }`}
        >
          <MaterialCommunityIcons name="cart-outline" size={18} color="white" />
          <Text className="text-white font-bold text-xs uppercase tracking-wider">
            Add to Cart
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};
