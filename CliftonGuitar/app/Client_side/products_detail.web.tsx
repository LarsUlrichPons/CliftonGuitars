import { ChatBubble } from "@/components/chatbubble";
import WebFooter from "@/components/footer";
import WebHeader from "@/components/header";
import { supabase } from "@/lib/supabase";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";

// --- TYPES ---
interface ProductDetail {
  id: string;
  name: string;
  price: number;
  originalPrice: number;
  discount: number;
  imageUrl: string;
  displayPrice: string;
  description: string;
}

interface Rating {
  id: number;
  rating: number;
  review: string;
  created_at: string;
  user_id: string;
  customers: {
    first_name: string | null;
    last_name: string | null;
    avatar_url: string | null;
  } | null;
}

// --- HELPER ---
const resolveParamToString = (
  param: string | string[] | null | undefined,
  defaultValue: string,
): string => {
  if (Array.isArray(param)) {
    return param[0] || defaultValue;
  }
  return param?.toString() || defaultValue;
};

const renderStars = (rating: number, size: number = 16) => {
  const stars = [];
  for (let i = 1; i <= 5; i++) {
    const name = i <= Math.round(rating) ? "star" : "star-outline";
    const color = i <= Math.round(rating) ? "#FF9500" : "#555";
    stars.push(
      <MaterialCommunityIcons key={i} name={name} size={size} color={color} />,
    );
  }
  return <View className="flex-row gap-1">{stars}</View>;
};

export default function ProductDetailScreenWeb() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const { width } = useWindowDimensions();

  // --- STATE ---
  const [currentStock, setCurrentStock] = useState<number>(0);
  const [ratings, setRatings] = useState<Rating[]>([]);
  const [averageRating, setAverageRating] = useState<number>(0);
  const [totalRatings, setTotalRatings] = useState<number>(0);
  const [loadingReviews, setLoadingReviews] = useState(true);
  const [isInWishlist, setIsInWishlist] = useState(false);
  const [wishlistLoading, setWishlistLoading] = useState(false);
  const [selectedQuantity, setSelectedQuantity] = useState(1);
  const [addingToCart, setAddingToCart] = useState(false);
  const [heartHovered, setHeartHovered] = useState(false);

  // Related Products State
  const [relatedProducts, setRelatedProducts] = useState<any[]>([]);
  const [loadingRelated, setLoadingRelated] = useState(true);

  // Parse Params
  const rawPrice = Number(
    resolveParamToString(params.price, "0").replace(/[^0-9.]/g, ""),
  );
  const discount = Number(resolveParamToString(params.discount, "0"));
  const finalPrice = discount > 0 ? rawPrice * (1 - discount / 100) : rawPrice;

  const product: ProductDetail = {
    id: resolveParamToString(params.id, "0"),
    name: resolveParamToString(params.name, "Product Name"),
    price: finalPrice,
    originalPrice: rawPrice,
    discount: discount,
    imageUrl: resolveParamToString(
      params.imageUrl,
      "https://via.placeholder.com/500",
    ),
    description: resolveParamToString(
      params.description,
      "No description available.",
    ),
    displayPrice: finalPrice.toLocaleString("en-US", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }),
  };

  // --- FETCH DATA (Matched Mobile Logic) ---
  const fetchProductData = useCallback(async () => {
    const productId = parseInt(product.id);
    if (!productId) return;

    // 1. Stock
    const fetchStock = async () => {
      const { data } = await supabase
        .from("inventory")
        .select("stock_quantity")
        .eq("product_id", productId)
        .single();
      if (data) setCurrentStock(data.stock_quantity || 0);
    };

    // 2. Wishlist
    const checkWishlistStatus = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        setIsInWishlist(false);
        return;
      }
      const { data } = await supabase
        .from("wishlist")
        .select("id")
        .eq("user_id", user.id)
        .eq("product_id", productId)
        .maybeSingle();
      setIsInWishlist(!!data);
    };

    // 3. Ratings
    const fetchRatings = async () => {
      setLoadingReviews(true);
      const { data, error } = await supabase
        .from("product_ratings")
        .select(
          `
            id, rating, review, created_at, user_id,
            customers ( first_name, last_name, avatar_url )
        `,
        )
        .eq("product_id", productId)
        .order("created_at", { ascending: false });

      if (data) {
        setRatings(data as any);
        if (data.length > 0) {
          const total = data.reduce((sum, item) => sum + item.rating, 0);
          setAverageRating(total / data.length);
          setTotalRatings(data.length);
        }
      }
      setLoadingReviews(false);
    };

    // 4. Related Products
    const fetchRelatedProducts = async () => {
      setLoadingRelated(true);

      // First, get the category of the current product
      const { data: currentProductData } = await supabase
        .from("products")
        .select("category")
        .eq("product_id", productId)
        .single();

      if (currentProductData?.category) {
        // Fetch products in the same category, excluding the current one
        const { data: relatedData } = await supabase
          .from("products")
          .select("*, inventory(stock_quantity)")
          .eq("category", currentProductData.category)
          .neq("product_id", productId)
          .eq("is_active", true)
          .limit(4); // Limit to 4 items

        if (relatedData) {
          setRelatedProducts(relatedData);
        }
      }
      setLoadingRelated(false);
    };

    await Promise.all([
      fetchStock(),
      checkWishlistStatus(),
      fetchRatings(),
      fetchRelatedProducts(),
    ]);
  }, [product.id]);

  useEffect(() => {
    fetchProductData();
  }, [fetchProductData]);

  // --- HANDLERS ---
  const handleQuantityChange = (delta: number) => {
    setSelectedQuantity((prev) => {
      const newVal = prev + delta;
      if (newVal > currentStock) return prev;
      if (newVal < 1) return 1;
      return newVal;
    });
  };

  const handleWishlistToggle = async () => {
    // Prevent spam clicking
    if (wishlistLoading) return;
    setWishlistLoading(true);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setWishlistLoading(false);
        Alert.alert(
          "Login Required",
          "Please log in to add items to your wishlist.",
          [
            {
              text: "Login",
              onPress: () => router.push("/Client_side/login"),
            },
            { text: "Cancel" },
          ],
        );
        return;
      }

      const productId = parseInt(product.id);

      if (isInWishlist) {
        const { error } = await supabase
          .from("wishlist")
          .delete()
          .eq("user_id", user.id)
          .eq("product_id", productId);

        if (error) throw error;
        setIsInWishlist(false);
        Alert.alert("Wishlist", "Removed from wishlist");
      } else {
        const { error } = await supabase.from("wishlist").insert({
          user_id: user.id,
          product_id: productId,
        });

        if (error) throw error;
        setIsInWishlist(true);
        Alert.alert("Wishlist", "Added to wishlist");
      }
    } catch (error: any) {
      Alert.alert("Error", error.message || "Failed to update wishlist");
    } finally {
      setWishlistLoading(false);
    }
  };

  const handleAddToCart = async () => {
    if (currentStock <= 0) {
      Alert.alert("Out of Stock", "This item is currently unavailable.");
      return;
    }

    if (selectedQuantity > currentStock) {
      Alert.alert(
        "Insufficient Stock",
        `Only ${currentStock} items available.`,
      );
      return;
    }

    setAddingToCart(true);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setAddingToCart(false);
        Alert.alert(
          "Login Required",
          "Please log in to add items to your cart.",
          [
            {
              text: "Login",
              onPress: () => router.push("/Client_side/login"),
            },
            { text: "Cancel" },
          ],
        );
        return;
      }

      const productId = parseInt(product.id);

      const { data: existingItem, error: fetchError } = await supabase
        .from("cart_items")
        .select("id, quantity")
        .eq("user_id", user.id)
        .eq("product_id", productId)
        .maybeSingle();

      if (fetchError) throw fetchError;

      if (existingItem) {
        const currentQty = existingItem.quantity || 0;
        const newTotal = currentQty + selectedQuantity;

        if (newTotal > currentStock) {
          throw new Error(
            `You already have ${currentQty} in cart. Only ${currentStock} available total.`,
          );
        }

        const { error } = await supabase
          .from("cart_items")
          .update({ quantity: newTotal })
          .eq("id", existingItem.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("cart_items").insert({
          user_id: user.id,
          product_id: productId,
          quantity: selectedQuantity,
        });
        if (error) throw error;
      }

      Alert.alert("Success", "Item has been added to your shopping cart");
      setSelectedQuantity(1);
    } catch (error: any) {
      Alert.alert("Error", error.message);
    } finally {
      setAddingToCart(false);
    }
  };

  const handleBuyNow = () => {
    if (currentStock <= 0) {
      Alert.alert("Out of Stock", "This item is currently unavailable.");
      return;
    }

    const itemForCheckout = [
      {
        id: parseInt(product.id),
        name: product.name,
        price: product.price,
        quantity: selectedQuantity,
        image: product.imageUrl,
        cart_item_id: null,
      },
    ];
    const subtotal = product.price * selectedQuantity;
    const shippingFee = 300;
    const total = subtotal + shippingFee;

    router.push({
      pathname: "/Client_side/Checkout",
      params: {
        selectedItems: JSON.stringify(itemForCheckout),
        subtotal: subtotal.toString(),
        shippingFee: shippingFee.toString(),
        total: total.toString(),
      },
    });
  };

  const isDesktop = width > 768;

  return (
    <View className="flex-1 bg-[#121212]">
      <ChatBubble />
      <WebHeader />

      <ScrollView
        className="flex-1 "
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 1 }}
      >
        {/* --- MAIN CONTAINER --- */}
        <View className="max-w-7xl mx-auto w-full px-6 pt-40 ">
          {/* TOP SECTION: IMAGE & DETAILS */}
          <View
            className={`flex-row flex-wrap ${isDesktop ? "justify-between" : "justify-center"}`}
          >
            {/* LEFT: IMAGE */}
            <View
              className={`${isDesktop ? "w-[45%]" : "w-full"} mb-10 items-center justify-center relative`}
            >
              <View className="w-full aspect-square bg-[#1A1A1A] rounded-md justify-center items-center shadow-lg border border-white/5  ">
                <Image
                  source={{ uri: product.imageUrl }}
                  className="w-[90%] h-[90%]"
                  resizeMode="contain"
                />
              </View>
              {product.discount > 0 && (
                <View className="absolute top-4 left-4 bg-red-600 px-3 py-1">
                  <Text className="text-white font-bold tracking-widest text-xs">
                    SALE
                  </Text>
                </View>
              )}
            </View>

            {/* RIGHT: DETAILS */}
            <View
              className={`${isDesktop ? "w-[50%]" : "w-full"} pl-0 md:pl-10 text-left`}
            >
              {/* Title */}
              <Text className="text-white text-3xl font-bold mb-2 tracking-wide font-sans">
                {product.name}
              </Text>

              {/* Rating */}
              <View className="flex-row items-center mb-6">
                {renderStars(averageRating)}
                <Text className="text-gray-400 text-sm ml-2">
                  ({totalRatings} Ratings)
                </Text>
              </View>

              {/* Price */}
              <View className="flex-row items-end gap-3 mb-6">
                <Text className="text-[#FF9500] text-4xl font-extrabold tracking-tight">
                  ₱{product.displayPrice}
                </Text>
                {product.discount > 0 && (
                  <Text className="text-gray-500 text-lg line-through mb-1">
                    ₱{product.originalPrice.toLocaleString()}
                  </Text>
                )}
              </View>

              {/* Description */}
              <View className="border-t border-b border-white/10 py-6 mb-8">
                <Text className="text-gray-300 text-sm leading-6">
                  {product.description}
                </Text>
              </View>

              {/* Actions Area */}
              <View className="flex-row items-center flex-wrap gap-4 mb-8">
                {/* Quantity Selector */}
                <View className="flex-row items-center border border-white/20 h-12 bg-white/5 rounded-lg">
                  <Text className="text-gray-400 text-xs uppercase px-3">
                    Quantity:
                  </Text>
                  <TouchableOpacity
                    onPress={() => handleQuantityChange(-1)}
                    className="w-8 h-full items-center justify-center border-l border-white/10 hover:bg-white/10"
                  >
                    <Text className="text-white text-lg">-</Text>
                  </TouchableOpacity>
                  <View className="w-10 h-full items-center justify-center border-l border-r border-white/10 bg-white">
                    <Text className="text-black font-bold">
                      {selectedQuantity}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => handleQuantityChange(1)}
                    className="w-8 h-full items-center justify-center border-r border-white/10 hover:bg-white/10"
                  >
                    <Text className="text-white text-lg">+</Text>
                  </TouchableOpacity>
                </View>

                {/* Stock Status */}
                <Text
                  className={`text-sm font-bold uppercase tracking-wider ${currentStock > 0 ? "text-green-500" : "text-red-500"}`}
                >
                  {currentStock > 0 ? `In Stock (${currentStock})` : "Sold Out"}
                </Text>
              </View>

              {/* Buttons */}
              <View className="flex-row gap-4 w-full max-w-lg ">
                <TouchableOpacity
                  onPress={handleAddToCart}
                  disabled={currentStock <= 0 || addingToCart}
                  className={`flex-1 h-12 items-center justify-center flex-row gap-2 transition-colors rounded-lg ${
                    currentStock > 0
                      ? "bg-[#333] hover:bg-[#444]"
                      : "bg-gray-800 opacity-50"
                  }`}
                >
                  {addingToCart ? (
                    <ActivityIndicator color="white" size="small" />
                  ) : (
                    <>
                      <Ionicons name="cart-outline" size={20} color="white" />
                      <Text className="text-white font-bold uppercase text-sm tracking-widest">
                        Add to Cart
                      </Text>
                    </>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={handleBuyNow}
                  disabled={currentStock <= 0}
                  className={`flex-1 h-12 items-center justify-center transition-colors rounded-lg ${
                    currentStock > 0
                      ? "bg-[#FF9500] hover:bg-[#FF8500]"
                      : "bg-gray-700 opacity-50"
                  }`}
                >
                  <Text className="text-black font-bold uppercase text-sm tracking-widest">
                    Buy Now
                  </Text>
                </TouchableOpacity>

                <Pressable
                  onPress={handleWishlistToggle}
                  disabled={wishlistLoading}
                  onHoverIn={() => setHeartHovered(true)}
                  onHoverOut={() => setHeartHovered(false)}
                  style={{
                    transform: [{ scale: heartHovered ? 1.08 : 1 }],
                    boxShadow: heartHovered
                      ? "0px 0px 18px rgba(255,149,0,0.35)"
                      : "0px 4px 12px rgba(0,0,0,0.4)",
                  }}
                  className="w-14 h-14 rounded-full items-center justify-center bg-[#1A1A1A] border border-white/10 transition-all duration-300"
                >
                  {wishlistLoading ? (
                    <ActivityIndicator color="white" size="small" />
                  ) : (
                    <Ionicons
                      name={isInWishlist ? "heart" : "heart-outline"}
                      size={28}
                      color={
                        isInWishlist
                          ? "#FF9500"
                          : heartHovered
                            ? "#FF9500"
                            : "white"
                      }
                    />
                  )}
                </Pressable>
              </View>
            </View>
          </View>

          {/* DIVIDER */}
          <View className="w-full h-[1px] bg-white/10 my-16" />

          {/* REVIEWS SECTION */}
          <View className="mb-20">
            <Text className="text-white text-lg font-bold uppercase tracking-widest mb-8">
              Rating and Review
            </Text>

            {loadingReviews ? (
              <ActivityIndicator color="#FF9500" size="large" />
            ) : ratings.length === 0 ? (
              <Text className="text-gray-500 italic">No reviews yet.</Text>
            ) : (
              ratings.map((review) => (
                <View
                  key={review.id}
                  className="bg-[#1A1A1A] p-6 mb-4 border border-white/5 flex-row gap-4 rounded-md"
                >
                  {/* Avatar */}
                  <View className="w-12 h-12 rounded-full bg-gray-700 overflow-hidden items-center justify-center">
                    {review.customers?.avatar_url ? (
                      <Image
                        source={{ uri: review.customers.avatar_url }}
                        className="w-full h-full"
                      />
                    ) : (
                      <Text className="text-white font-bold text-lg">
                        {review.customers?.first_name?.[0] || "U"}
                      </Text>
                    )}
                  </View>

                  {/* Content */}
                  <View className="flex-1">
                    <View className="flex-row justify-between items-start mb-1">
                      <Text className="text-white font-bold text-base">
                        {review.customers?.first_name}{" "}
                        {review.customers?.last_name}
                      </Text>
                      <Text className="text-gray-500 text-xs">
                        {new Date(review.created_at).toLocaleDateString()}
                      </Text>
                    </View>
                    <View className="mb-2">
                      {renderStars(review.rating, 14)}
                    </View>
                    <Text className="text-gray-300 text-sm leading-relaxed uppercase">
                      {review.review}
                    </Text>
                  </View>
                </View>
              ))
            )}
          </View>

          {/* RELATED PRODUCTS SECTION */}
          {relatedProducts.length > 0 && (
            <View className="mb-20">
              <Text className="text-white text-lg font-bold uppercase tracking-widest mb-8">
                You Might Also Like
              </Text>

              <View className="flex-row flex-wrap gap-6 justify-center md:justify-start">
                {relatedProducts.map((item) => {
                  const stock = item.inventory?.[0]?.stock_quantity || 0;
                  const isOutOfStock = stock <= 0;
                  const discountPercent = item.discount_percent || 0;
                  const hasDiscount = discountPercent > 0;

                  return (
                    <TouchableOpacity
                      key={item.product_id}
                      activeOpacity={0.9}
                      //  disabled={isOutOfStock}
                      onPress={() =>
                        router.push({
                          pathname: "/Client_side/products_detail",
                          params: {
                            id: item.product_id,
                            name: item.product_name,
                            price: item.price,
                            imageUrl: item.image_url,
                            description: item.description,
                            discount: item.discount_percent,
                          },
                        })
                      }
                      className={`bg-[#1A1A1A] w-[260px] rounded-lg overflow-hidden border border-white/5 hover:border-[#FF9500]/50 transition-colors shadow-lg relative group`}
                    >
                      {/* Image Container */}
                      <View className="h-[260px] w-full bg-[#111] justify-center items-center relative">
                        <Image
                          source={{
                            uri:
                              item.image_url ||
                              "https://via.placeholder.com/150",
                          }}
                          className={`w-full h-full transition-transform duration-500 ${isOutOfStock ? "opacity-50" : "group-hover:scale-105"}`}
                          resizeMode="contain"
                        />

                        {/* Out of Stock Overlay */}
                        {isOutOfStock && (
                          <View className="absolute inset-0 z-20 justify-center items-center bg-black/70">
                            <View className="border border-white/40 px-5 py-3 backdrop-blur-md">
                              <Text className="text-white font-light text-xs tracking-[0.3em] uppercase">
                                Out of Stock
                              </Text>
                            </View>
                          </View>
                        )}

                        {/* Sale Badge */}
                        {!isOutOfStock && hasDiscount && (
                          <View className="absolute top-0 right-0 z-10">
                            <View className="bg-[#FF9500] px-3 py-1.5 rounded-bl-lg shadow-md">
                              <Text className="text-[#121212] font-extrabold text-[10px] tracking-wider uppercase">
                                Save {discountPercent}%
                              </Text>
                            </View>
                          </View>
                        )}
                      </View>

                      {/* Info Container */}
                      <View className="p-5">
                        <Text
                          className="text-white text-sm font-bold leading-5 mb-2 h-10"
                          numberOfLines={2}
                        >
                          {item.product_name}
                        </Text>

                        {/* Price */}
                        <View className="flex-row items-baseline gap-2">
                          {hasDiscount ? (
                            <>
                              <Text className="text-[#FF9500] text-lg font-extrabold">
                                ₱
                                {(
                                  item.price *
                                  (1 - discountPercent / 100)
                                ).toLocaleString(undefined, {
                                  maximumFractionDigits: 0,
                                })}
                              </Text>
                              <Text className="text-gray-600 text-xs line-through font-medium">
                                ₱{item.price.toLocaleString()}
                              </Text>
                            </>
                          ) : (
                            <Text className="text-[#FF9500] text-lg font-bold">
                              ₱{item.price.toLocaleString()}
                            </Text>
                          )}
                        </View>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}
        </View>

        <WebFooter />
      </ScrollView>
    </View>
  );
}
