import { ChatBubble } from "@/components/chatbubble";
import WebFooter from "@/components/footer";
import WebHeader from "@/components/header";
import { supabase } from "@/lib/supabase";
import { Feather, Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Image,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";

// --- TYPES ---
interface Product {
  product_id: number;
  product_name: string;
  price: number;
  image_url: string;
  discount_percent: number;
  is_active: boolean;
  inventory: {
    stock_quantity: number;
  }[];
}

interface CartItem {
  id: number;
  quantity: number;
  product_id: number;
  products: Product;
}

interface ProductRecommendation {
  product_id: number;
  product_name: string;
  price: number;
  image_url: string;
  discount_percent: number;
}

interface StoreSettings {
  id: number;
  is_free_shipping: boolean;
  announcement_title: string;
  announcement_message: string;
  free_shipping_threshold: number; // --- NEW: Added Threshold ---
}

// --- HELPERS ---
const getPriceDetails = (price: number, discount: number = 0) => {
  const finalPrice = discount > 0 ? price * (1 - discount / 100) : price;
  return { original: price, final: finalPrice, hasDiscount: discount > 0 };
};

const calculateShippingFee = (address: string, rates: any[]): number => {
  const lowerAddress = address?.toLowerCase() || "";
  const matchedRate = rates.find((rate) => {
    if (rate.is_default) return false;
    return rate.keywords.some((keyword: string) =>
      lowerAddress.includes(keyword),
    );
  });
  if (matchedRate) return Number(matchedRate.fee);
  const defaultRate = rates.find((rate) => rate.is_default);
  return defaultRate ? Number(defaultRate.fee) : 300;
};

// --- CUSTOM TOAST ---
const Toast = ({ visible, message, type, opacity, translateY }: any) => {
  if (!visible) return null;
  let iconName: any = "checkmark-circle";
  let iconColor = "#10B981";
  if (type === "error") {
    iconName = "alert-circle";
    iconColor = "#EF4444";
  } else if (type === "info") {
    iconName = "information-circle";
    iconColor = "#3B82F6";
  }

  return (
    <Animated.View
      style={{
        opacity,
        transform: [{ translateY }],
        position: "absolute",
        top: 100,
        alignSelf: "center",
        zIndex: 9999,
      }}
      className="flex-row items-center gap-3 px-6 py-4 rounded-xl shadow-2xl border border-white/10 bg-[#1A1A1A]"
    >
      <Ionicons name={iconName} size={24} color={iconColor} />
      <Text className="text-white font-bold tracking-wide text-sm">
        {message}
      </Text>
    </Animated.View>
  );
};

export default function CartScreenWeb() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isDesktop = width > 768;

  // --- STATE ---
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [selectedItems, setSelectedItems] = useState<Set<number>>(new Set());
  const [recommendations, setRecommendations] = useState<
    ProductRecommendation[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<number | null>(null);
  const [userAddress, setUserAddress] = useState("");
  const [shippingRates, setShippingRates] = useState<any[]>([]);

  // --- PROMO & THRESHOLD STATES ---
  const [isFreeShippingGlobal, setIsFreeShippingGlobal] = useState(false);
  const [promoMessage, setPromoMessage] = useState("");
  const [shippingThreshold, setShippingThreshold] = useState(0);

  // --- TOAST STATE ---
  const [toastVisible, setToastVisible] = useState(false);
  const [toastMessage, setToastMessage] = useState("");
  const [toastType, setToastType] = useState<"success" | "error" | "info">(
    "success",
  );
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(-20)).current;

  const showToast = (
    msg: string,
    type: "success" | "error" | "info" = "success",
  ) => {
    setToastMessage(msg);
    setToastType(type);
    setToastVisible(true);
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }),
      Animated.spring(slideAnim, {
        toValue: 0,
        friction: 5,
        useNativeDriver: true,
      }),
    ]).start();
    setTimeout(() => {
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.timing(slideAnim, {
          toValue: -20,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start(() => setToastVisible(false));
    }, 2500);
  };

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        setLoading(false);
        return;
      }

      const [cartRes, recRes, customerRes, ratesRes, settingsRes] =
        await Promise.all([
          supabase
            .from("cart_items")
            .select(
              `id, quantity, product_id, products ( product_id, product_name, price, image_url, discount_percent, is_active, inventory ( stock_quantity ) )`,
            )
            .eq("user_id", user.id)
            .order("created_at", { ascending: false }),
          supabase
            .from("products")
            .select(
              "product_id, product_name, price, image_url, discount_percent",
            )
            .eq("is_active", true)
            .limit(4),
          supabase
            .from("customers")
            .select("address")
            .eq("user_id", user.id)
            .single(),
          supabase.from("shipping_rates" as any).select("*"),
          supabase
            .from("store_settings" as any)
            .select("*")
            .eq("id", 1)
            .single(),
        ]);

      if (cartRes.error) throw cartRes.error;

      const formattedData: CartItem[] = (cartRes.data || []).reduce(
        (acc: CartItem[], item: any) => {
          const productInfo = Array.isArray(item.products)
            ? item.products[0]
            : item.products;
          if (productInfo)
            acc.push({
              id: item.id,
              quantity: item.quantity,
              product_id: item.product_id,
              products: productInfo,
            });
          return acc;
        },
        [],
      );

      setCartItems(formattedData);
      if (recRes.data) setRecommendations(recRes.data as any);
      if (customerRes.data) setUserAddress(customerRes.data.address || "");
      if (ratesRes.data) setShippingRates(ratesRes.data);

      const settingsData = settingsRes.data as StoreSettings | null;
      setIsFreeShippingGlobal(settingsData?.is_free_shipping || false);
      setPromoMessage(settingsData?.announcement_message || "");
      setShippingThreshold(settingsData?.free_shipping_threshold || 5000); // Set the threshold
    } catch (error: any) {
      showToast(error.message, "error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // --- HANDLERS ---
  const toggleSelection = (id: number) => {
    const newSelection = new Set(selectedItems);
    newSelection.has(id) ? newSelection.delete(id) : newSelection.add(id);
    setSelectedItems(newSelection);
  };

  const toggleSelectAll = () => {
    const availableItems = cartItems.filter(
      (item) =>
        (item.products.inventory?.[0]?.stock_quantity || 0) > 0 &&
        (item.products.is_active ?? true),
    );
    const allSelected =
      availableItems.length > 0 &&
      availableItems.every((item) => selectedItems.has(item.id));
    setSelectedItems(
      allSelected ? new Set() : new Set(availableItems.map((item) => item.id)),
    );
  };

  const updateQuantity = async (
    itemId: number,
    newQuantity: number,
    maxStock: number,
  ) => {
    if (newQuantity < 1) return;
    if (newQuantity > maxStock) {
      showToast(`Only ${maxStock} items available`, "error");
      return;
    }
    setProcessingId(itemId);
    try {
      const { error } = await supabase
        .from("cart_items")
        .update({ quantity: newQuantity })
        .eq("id", itemId);
      if (error) throw error;
      setCartItems((prev) =>
        prev.map((item) =>
          item.id === itemId ? { ...item, quantity: newQuantity } : item,
        ),
      );
    } catch (error: any) {
      showToast("Failed to update quantity", "error");
    } finally {
      setProcessingId(null);
    }
  };

  const deleteItem = async (itemId: number) => {
    if (confirm("Remove this item from cart?")) {
      setProcessingId(itemId);
      try {
        const { error } = await supabase
          .from("cart_items")
          .delete()
          .eq("id", itemId);
        if (error) throw error;
        setCartItems((prev) => prev.filter((item) => item.id !== itemId));
        const newSelection = new Set(selectedItems);
        newSelection.delete(itemId);
        setSelectedItems(newSelection);
        showToast("Item removed", "info");
      } catch (error: any) {
        showToast("Failed to remove item", "error");
      } finally {
        setProcessingId(null);
      }
    }
  };

  const handleCheckout = () => {
    const itemsToCheckout = cartItems
      .filter((item) => selectedItems.has(item.id))
      .map((item) => {
        const { final } = getPriceDetails(
          item.products.price,
          item.products.discount_percent,
        );
        return {
          id: item.products.product_id,
          name: item.products.product_name,
          price: final,
          quantity: item.quantity,
          image: item.products.image_url,
          cart_item_id: item.id,
        };
      });
    if (itemsToCheckout.length === 0) {
      showToast("Please select items to checkout", "error");
      return;
    }
    router.push({
      pathname: "/Client_side/Checkout",
      params: {
        selectedItems: JSON.stringify(itemsToCheckout),
        subtotal: subtotal.toString(),
      },
    });
  };

  // --- CALCULATIONS ---
  const subtotal = cartItems
    .filter((item) => selectedItems.has(item.id))
    .reduce(
      (sum, item) =>
        sum +
        getPriceDetails(item.products.price, item.products.discount_percent)
          .final *
          item.quantity,
      0,
    );

  // --- NEW: Threshold Logic ---
  const thresholdReached = subtotal >= shippingThreshold;
  const isShippingActuallyFree =
    isFreeShippingGlobal || (thresholdReached && shippingThreshold > 0);

  // Calculate Progress Bar
  const amountNeeded = Math.max(0, shippingThreshold - subtotal);
  const progressPercent =
    shippingThreshold > 0
      ? Math.min(100, (subtotal / shippingThreshold) * 100)
      : 0;

  const rawShippingFee =
    selectedItems.size > 0 && userAddress
      ? calculateShippingFee(userAddress, shippingRates)
      : selectedItems.size > 0
        ? 300
        : 0;
  const originalShippingFee = rawShippingFee;
  const shippingFee =
    isShippingActuallyFree && selectedItems.size > 0 ? 0 : rawShippingFee;
  const total = subtotal + shippingFee;

  const availableItemsCount = cartItems.filter(
    (item) =>
      (item.products.inventory?.[0]?.stock_quantity || 0) > 0 &&
      (item.products.is_active ?? true),
  ).length;
  const isAllSelected =
    availableItemsCount > 0 && selectedItems.size === availableItemsCount;

  return (
    <View className="flex-1 bg-[#121212] relative">
      <ChatBubble />
      <WebHeader />
      <Toast
        visible={toastVisible}
        message={toastMessage}
        type={toastType}
        opacity={fadeAnim}
        translateY={slideAnim}
      />

      <ScrollView
        className="flex-1"
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 0 }}
      >
        {/* Global Flash Sale Banner */}
        {isFreeShippingGlobal && promoMessage && (
          <View className="w-full bg-blue-600 py-3 mt-[85px] z-50 flex-row justify-center items-center shadow-lg">
            <Feather name="zap" size={16} color="white" />
            <Text className="text-white font-bold text-sm ml-2 tracking-widest uppercase text-center">
              {promoMessage}
            </Text>
          </View>
        )}

        <View
          className={`max-w-7xl mx-auto w-full px-6 ${isFreeShippingGlobal ? "pt-8" : "pt-40"}`}
        >
          <Text className="text-white text-3xl font-bold mb-10 tracking-widest uppercase">
            Your Cart
          </Text>

          {loading ? (
            <View className="h-60 justify-center items-center">
              <ActivityIndicator size="large" color="#FF9500" />
            </View>
          ) : cartItems.length === 0 ? (
            <View className="h-80 justify-center items-center border border-white/5 rounded-lg bg-[#1A1A1A]">
              <Ionicons name="cart-outline" size={64} color="#333" />
              <Text className="text-gray-500 mt-4 text-lg font-light tracking-wide">
                Your cart is empty
              </Text>
              <TouchableOpacity
                onPress={() => router.push("/Client_side/products")}
                className="mt-8 bg-[#FF9500] px-8 py-3 rounded-lg hover:bg-[#E68A00] transition-colors"
              >
                <Text className="text-black font-bold uppercase text-xs tracking-widest">
                  Continue Shopping
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View
              className={`flex-1 ${isDesktop ? "flex-row gap-10" : "flex-col gap-8"}`}
            >
              {/* --- LEFT COLUMN: ITEMS --- */}
              <View className="flex-1">
                <View className="bg-[#1A1A1A] px-5 py-4 rounded-lg mb-6 flex-row items-center justify-between border border-white/5">
                  <TouchableOpacity
                    onPress={toggleSelectAll}
                    className="flex-row items-center gap-3"
                  >
                    <View
                      className={`w-5 h-5 rounded-sm border ${isAllSelected ? "bg-[#FF9500] border-[#FF9500]" : "border-gray-500 bg-transparent"} items-center justify-center`}
                    >
                      {isAllSelected && (
                        <Ionicons name="checkmark" size={14} color="black" />
                      )}
                    </View>
                    <Text className="text-gray-300 text-sm font-medium tracking-wide">
                      SELECT ALL ({availableItemsCount} ITEMS)
                    </Text>
                  </TouchableOpacity>
                </View>

                <View className="gap-4">
                  {cartItems.map((item) => {
                    const stock =
                      item.products.inventory?.[0]?.stock_quantity || 0;
                    const isActive = item.products.is_active ?? true;
                    const isBuyable = stock > 0 && isActive;
                    const isSelected = selectedItems.has(item.id);
                    const isProcessing = processingId === item.id;
                    const priceDetails = getPriceDetails(
                      item.products.price,
                      item.products.discount_percent,
                    );

                    return (
                      <View
                        key={item.id}
                        className="bg-[#1A1A1A] p-5 rounded-lg flex-row items-start justify-between border border-white/5 hover:border-white/10 transition-all"
                      >
                        <View className="flex-row items-start gap-5 flex-1">
                          <TouchableOpacity
                            onPress={() =>
                              isBuyable && toggleSelection(item.id)
                            }
                            disabled={!isBuyable}
                            className="mt-8"
                          >
                            <View
                              className={`w-5 h-5 rounded-sm border ${isSelected ? "bg-[#FF9500] border-[#FF9500]" : "border-gray-500 bg-transparent"} items-center justify-center`}
                            >
                              {isSelected && (
                                <Ionicons
                                  name="checkmark"
                                  size={14}
                                  color="black"
                                />
                              )}
                            </View>
                          </TouchableOpacity>
                          <TouchableOpacity
                            activeOpacity={0.7}
                            className="flex-row items-start gap-5 flex-1"
                            onPress={() =>
                              router.push({
                                pathname: "/Client_side/products_detail",
                                params: {
                                  id: item.products.product_id,
                                  name: item.products.product_name,
                                  price: item.products.price,
                                  imageUrl: item.products.image_url,
                                  discount: item.products.discount_percent,
                                },
                              })
                            }
                          >
                            <View className="w-24 h-24 bg-[#111] rounded-md items-center justify-center border border-white/5">
                              <Image
                                source={{ uri: item.products.image_url }}
                                className={`w-[85%] h-[85%] ${!isBuyable ? "opacity-30" : ""}`}
                                resizeMode="contain"
                              />
                            </View>
                            <View className="flex-1 pr-4 pt-1">
                              <Text
                                className="text-white text-base font-bold tracking-wide mb-1 hover:text-[#FF9500] transition-colors"
                                numberOfLines={2}
                              >
                                {item.products.product_name}
                              </Text>
                              {!isBuyable ? (
                                <Text className="text-red-500 text-[10px] font-bold tracking-widest uppercase mt-1">
                                  Out of Stock
                                </Text>
                              ) : (
                                <Text className="text-green-500 text-[10px] font-bold tracking-widest uppercase mt-1">
                                  In Stock
                                </Text>
                              )}
                              {!isDesktop && (
                                <View className="mt-2">
                                  <Text className="text-[#FF9500] font-bold text-lg">
                                    ₱
                                    {priceDetails.final.toLocaleString(
                                      undefined,
                                      { maximumFractionDigits: 0 },
                                    )}
                                  </Text>
                                </View>
                              )}
                            </View>
                          </TouchableOpacity>
                        </View>

                        <View className="flex-col items-end gap-4 h-full justify-between pt-1">
                          {isDesktop && (
                            <View className="items-end">
                              <Text className="text-[#FF9500] font-bold text-lg">
                                ₱
                                {priceDetails.final.toLocaleString(undefined, {
                                  maximumFractionDigits: 0,
                                })}
                              </Text>
                              {priceDetails.hasDiscount && (
                                <Text className="text-gray-600 text-xs line-through">
                                  ₱
                                  {priceDetails.original.toLocaleString(
                                    undefined,
                                    { maximumFractionDigits: 0 },
                                  )}
                                </Text>
                              )}
                            </View>
                          )}
                          <View className="flex-row items-center border border-white/10 rounded-lg overflow-hidden h-9 bg-white/5">
                            <TouchableOpacity
                              onPress={() =>
                                updateQuantity(
                                  item.id,
                                  item.quantity - 1,
                                  stock,
                                )
                              }
                              disabled={isProcessing}
                              className="w-9 h-full items-center justify-center border-r border-white/10 hover:bg-white/10"
                            >
                              <Text className="text-gray-300">-</Text>
                            </TouchableOpacity>
                            <View className="w-10 h-full items-center justify-center bg-white">
                              <Text className="text-black text-xs font-bold">
                                {isProcessing ? "..." : item.quantity}
                              </Text>
                            </View>
                            <TouchableOpacity
                              onPress={() =>
                                updateQuantity(
                                  item.id,
                                  item.quantity + 1,
                                  stock,
                                )
                              }
                              disabled={isProcessing}
                              className="w-9 h-full items-center justify-center border-l border-white/10 hover:bg-white/10"
                            >
                              <Text className="text-gray-300">+</Text>
                            </TouchableOpacity>
                          </View>
                          <TouchableOpacity
                            onPress={() => deleteItem(item.id)}
                            disabled={isProcessing}
                            className="flex-row items-center gap-1 opacity-60 hover:opacity-100"
                          >
                            <Ionicons
                              name="trash-outline"
                              size={16}
                              color="#EF4444"
                            />
                            <Text className="text-[#EF4444] text-xs uppercase tracking-wide">
                              Remove
                            </Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    );
                  })}
                </View>
              </View>

              {/* --- RIGHT COLUMN: ORDER SUMMARY --- */}
              <View className={`${isDesktop ? "w-[380px]" : "w-full"}`}>
                <View className="bg-[#1A1A1A] p-6 rounded-lg border border-white/5 sticky top-28 shadow-xl">
                  <Text className="text-white text-lg font-bold mb-6 uppercase tracking-widest border-b border-white/10 pb-4">
                    Order Summary
                  </Text>

                  {/* --- NEW: THRESHOLD PROGRESS BAR --- */}
                  {!isFreeShippingGlobal &&
                    shippingThreshold > 0 &&
                    selectedItems.size > 0 && (
                      <View className="mb-6 bg-[#252525] p-4 rounded-lg border border-white/5">
                        <View className="flex-row justify-between mb-2">
                          <Text className="text-xs font-bold text-gray-300 uppercase">
                            Free Shipping
                          </Text>
                          {thresholdReached ? (
                            <Text className="text-xs font-bold text-green-400 uppercase">
                              Unlocked!
                            </Text>
                          ) : (
                            <Text className="text-xs font-bold text-[#FF9500]">
                              ₱{amountNeeded.toLocaleString()} away
                            </Text>
                          )}
                        </View>
                        <View className="h-2 w-full bg-gray-800 rounded-full overflow-hidden">
                          <View
                            className={`h-full rounded-full transition-all duration-500 ${thresholdReached ? "bg-green-500" : "bg-[#FF9500]"}`}
                            style={{ width: `${progressPercent}%` }}
                          />
                        </View>
                      </View>
                    )}

                  <View className="flex-row justify-between mb-4">
                    <Text className="text-gray-400 text-sm">Subtotal</Text>
                    <Text className="text-white text-sm font-medium">
                      ₱{subtotal.toLocaleString()}
                    </Text>
                  </View>

                  <View className="flex-row justify-between mb-8 items-center">
                    <Text className="text-gray-400 text-sm">Shipping Fee</Text>
                    {isShippingActuallyFree && selectedItems.size > 0 ? (
                      <View className="flex-row items-center gap-2">
                        <Text className="text-gray-500 line-through text-xs">
                          ₱{originalShippingFee.toLocaleString()}
                        </Text>
                        <Text className="text-green-500 font-bold uppercase tracking-widest">
                          Free
                        </Text>
                      </View>
                    ) : (
                      <Text className="text-white text-sm font-medium">
                        ₱{shippingFee.toLocaleString()}
                      </Text>
                    )}
                  </View>

                  <View className="flex-row justify-between mb-8 pt-6 border-t border-dashed border-white/10 items-center">
                    <Text className="text-white text-base font-bold uppercase tracking-wider">
                      Total
                    </Text>
                    <Text className="text-[#FF9500] font-extrabold text-2xl">
                      ₱{total.toLocaleString()}
                    </Text>
                  </View>

                  <TouchableOpacity
                    onPress={handleCheckout}
                    disabled={selectedItems.size === 0}
                    className={`h-12 items-center justify-center rounded-lg shadow-lg transition-all ${selectedItems.size > 0 ? "bg-[#FF9500] hover:bg-[#E68A00]" : "bg-gray-800 opacity-50"}`}
                  >
                    <Text className="text-black font-bold uppercase tracking-widest text-sm">
                      Checkout ({selectedItems.size})
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          )}

          {/* --- YOU MAY ALSO LIKE --- */}
          <View className="mt-24 mb-20">
            <Text className="text-white text-lg font-bold uppercase tracking-widest mb-8">
              You Might Also Like
            </Text>
            <View className="flex-row flex-wrap gap-6 justify-center md:justify-between">
              {recommendations.map((item) => {
                const discountPercent = item.discount_percent || 0;
                const hasDiscount = discountPercent > 0;
                return (
                  <TouchableOpacity
                    key={item.product_id}
                    activeOpacity={0.9}
                    onPress={() =>
                      router.push({
                        pathname: "/Client_side/products_detail",
                        params: {
                          id: item.product_id,
                          name: item.product_name,
                          price: item.price,
                          imageUrl: item.image_url,
                          discount: item.discount_percent,
                        },
                      })
                    }
                    className={`bg-[#1A1A1A] w-[260px] rounded-lg overflow-hidden border border-white/5 hover:border-[#FF9500]/50 transition-colors shadow-lg relative group`}
                  >
                    <View className="h-[260px] w-full bg-[#111] justify-center items-center relative">
                      <Image
                        source={{
                          uri:
                            item.image_url || "https://via.placeholder.com/150",
                        }}
                        className={`w-full h-full transition-transform duration-500 group-hover:scale-105`}
                        resizeMode="contain"
                      />
                      {hasDiscount && (
                        <View className="absolute top-0 right-0 z-10">
                          <View className="bg-[#FF9500] px-3 py-1.5 rounded-bl-lg shadow-md">
                            <Text className="text-[#121212] font-extrabold text-[10px] tracking-wider uppercase">
                              Save {discountPercent}%
                            </Text>
                          </View>
                        </View>
                      )}
                    </View>
                    <View className="p-5">
                      <Text
                        className="text-white text-sm font-bold leading-5 mb-2 h-10"
                        numberOfLines={2}
                      >
                        {item.product_name}
                      </Text>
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
        </View>
        <WebFooter />
      </ScrollView>
    </View>
  );
}
