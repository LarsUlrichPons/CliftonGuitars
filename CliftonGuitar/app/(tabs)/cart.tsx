import { ChatBubble } from "@/components/chatbubble";
import WebFooter from "@/components/footer";
import WebHeader from "@/components/header";
import { supabase } from "@/lib/supabase";
import { Ionicons } from "@expo/vector-icons";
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
  discount: number; // Ensure this exists in your DB or query
  is_active: boolean;
  inventory: {
    stock_quantity: number;
  }[];
}

interface CartItem {
  id: number; // cart_item id
  quantity: number;
  product_id: number;
  products: Product;
}

interface ProductRecommendation {
  product_id: number;
  product_name: string;
  price: number;
  image_url: string;
  discount: number;
}

// --- HELPER: CALCULATE PRICE ---
const getPriceDetails = (price: number, discount: number = 0) => {
  const finalPrice = discount > 0 ? price * (1 - discount / 100) : price;
  return {
    original: price,
    final: finalPrice,
    hasDiscount: discount > 0,
  };
};

// --- CUSTOM TOAST COMPONENT ---
const Toast = ({
  visible,
  message,
  type,
  opacity,
  translateY,
}: {
  visible: boolean;
  message: string;
  type: string;
  opacity: any;
  translateY: any;
}) => {
  if (!visible) return null;

  let iconName: any = "checkmark-circle";
  let iconColor = "#10B981";
  let bgColor = "bg-[#1A1A1A]";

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
        opacity: opacity,
        transform: [{ translateY: translateY }],
        position: "absolute",
        top: 100,
        alignSelf: "center",
        zIndex: 9999,
      }}
      className={`flex-row items-center gap-3 px-6 py-4 rounded-xl shadow-2xl border border-white/10 ${bgColor}`}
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

  // --- TOAST STATE ---
  const [toastVisible, setToastVisible] = useState(false);
  const [toastMessage, setToastMessage] = useState("");
  const [toastType, setToastType] = useState<"success" | "error" | "info">(
    "success",
  );
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(-20)).current;

  // --- TOAST FUNCTION ---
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

  // --- FETCH DATA ---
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

      // 1. Fetch Cart Items
      const { data: cartData, error: cartError } = await supabase
        .from("cart_items")
        .select(
          `
          id, quantity, product_id,
          products (
            product_id, product_name, price, image_url, discount, is_active,
            inventory ( stock_quantity )
          )
        `,
        )
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (cartError) throw cartError;

      // Logic to handle array vs object from Supabase (Matched Mobile Logic)
      const formattedData: CartItem[] = (cartData || []).reduce(
        (acc: CartItem[], item: any) => {
          const productInfo = Array.isArray(item.products)
            ? item.products[0]
            : item.products;

          if (productInfo) {
            acc.push({
              id: item.id,
              quantity: item.quantity,
              product_id: item.product_id,
              products: productInfo,
            });
          }
          return acc;
        },
        [],
      );

      setCartItems(formattedData);

      // 2. Fetch Recommendations
      const { data: recData } = await supabase
        .from("products")
        .select("product_id, product_name, price, image_url, discount")
        .eq("is_active", true)
        .limit(3);

      if (recData) setRecommendations(recData as any);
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
    if (newSelection.has(id)) {
      newSelection.delete(id);
    } else {
      newSelection.add(id);
    }
    setSelectedItems(newSelection);
  };

  const toggleSelectAll = () => {
    // Check if everything available is selected
    const availableItems = cartItems.filter((item) => {
      const stock = item.products.inventory?.[0]?.stock_quantity || 0;
      const isActive = item.products.is_active ?? true;
      return stock > 0 && isActive;
    });

    // If all available items are already selected, deselect all. Otherwise, select all available.
    const allSelected =
      availableItems.length > 0 &&
      availableItems.every((item) => selectedItems.has(item.id));

    if (allSelected) {
      setSelectedItems(new Set());
    } else {
      const allIds = new Set(availableItems.map((item) => item.id));
      setSelectedItems(allIds);
    }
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
          item.products.discount,
        );
        return {
          id: item.products.product_id,
          name: item.products.product_name,
          price: final, // Passing the discounted price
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
        shippingFee: shippingFee.toString(),
        total: total.toString(),
      },
    });
  };

  // --- CALCULATIONS ---
  const calculateSubtotal = () => {
    return cartItems
      .filter((item) => selectedItems.has(item.id))
      .reduce((sum, item) => {
        const { final } = getPriceDetails(
          item.products.price,
          item.products.discount,
        );
        return sum + final * item.quantity;
      }, 0);
  };

  const subtotal = calculateSubtotal();
  const shippingFee = selectedItems.size > 0 ? 300 : 0; // Updated to 300 to match Mobile
  const total = subtotal + shippingFee;

  // Helper for checkbox UI state
  const availableItemsCount = cartItems.filter((item) => {
    const stock = item.products.inventory?.[0]?.stock_quantity || 0;
    const isActive = item.products.is_active ?? true;
    return stock > 0 && isActive;
  }).length;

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
        contentContainerStyle={{ paddingBottom: 50 }}
      >
        <View className="max-w-7xl mx-auto w-full px-6 pt-32">
          <Text className="text-white text-3xl font-bold mb-8 font-sans tracking-wide">
            My Cart
          </Text>

          {loading ? (
            <View className="h-60 justify-center items-center">
              <ActivityIndicator size="large" color="#FF9500" />
            </View>
          ) : cartItems.length === 0 ? (
            <View className="h-60 justify-center items-center border border-white/10 rounded-xl bg-[#1A1A1A]">
              <Ionicons name="cart-outline" size={64} color="#333" />
              <Text className="text-gray-500 mt-4 text-lg">
                Your cart is empty
              </Text>
              <TouchableOpacity
                onPress={() => router.push("/Client_side/products")}
                className="mt-6 bg-[#FF9500] px-6 py-2 rounded-full"
              >
                <Text className="text-black font-bold uppercase text-xs tracking-widest">
                  Start Shopping
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View
              className={`flex-1 ${isDesktop ? "flex-row gap-8" : "flex-col gap-6"}`}
            >
              {/* --- LEFT COLUMN: ITEMS --- */}
              <View className="flex-1">
                {/* Select All */}
                <View className="bg-[#1A1A1A] p-4 rounded-lg mb-4 flex-row items-center border border-white/5">
                  <TouchableOpacity
                    onPress={toggleSelectAll}
                    className="flex-row items-center gap-3"
                  >
                    <Ionicons
                      name={isAllSelected ? "checkbox" : "square-outline"}
                      size={24}
                      color={isAllSelected ? "#FF9500" : "#666"}
                    />
                    <Text className="text-white font-medium">
                      Select All ({availableItemsCount})
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* List */}
                <View className="gap-4">
                  {cartItems.map((item) => {
                    // Logic from Mobile: Check Stock and Active status
                    const stock =
                      item.products.inventory?.[0]?.stock_quantity || 0;
                    const isActive = item.products.is_active ?? true;
                    const isBuyable = stock > 0 && isActive;

                    const isSelected = selectedItems.has(item.id);
                    const isProcessing = processingId === item.id;
                    const priceDetails = getPriceDetails(
                      item.products.price,
                      item.products.discount,
                    );

                    return (
                      <View
                        key={item.id}
                        className={`p-4 rounded-lg border flex-row items-center gap-4 ${isBuyable ? "bg-[#1A1A1A] border-white/5" : "bg-[#111] border-red-900/30"}`}
                      >
                        <TouchableOpacity
                          onPress={() => isBuyable && toggleSelection(item.id)}
                          disabled={!isBuyable}
                        >
                          <Ionicons
                            name={isSelected ? "checkbox" : "square-outline"}
                            size={24}
                            color={
                              !isBuyable
                                ? "#333"
                                : isSelected
                                  ? "#FF9500"
                                  : "#666"
                            }
                          />
                        </TouchableOpacity>

                        <View className="w-20 h-20 bg-[#111] rounded-md justify-center items-center border border-white/5 p-1 relative">
                          <Image
                            source={{ uri: item.products.image_url }}
                            className={`w-full h-full ${!isBuyable ? "opacity-30" : ""}`}
                            resizeMode="contain"
                          />
                          {priceDetails.hasDiscount && isBuyable && (
                            <View className="absolute top-0 right-0 bg-red-600 px-1">
                              <Text className="text-[8px] text-white font-bold">
                                SALE
                              </Text>
                            </View>
                          )}
                          {!isBuyable && (
                            <View className="absolute inset-0 justify-center items-center">
                              <Text className="text-white text-[10px] font-bold bg-black/80 px-1">
                                UNAVAILABLE
                              </Text>
                            </View>
                          )}
                        </View>

                        <View className="flex-1">
                          <Text
                            numberOfLines={1}
                            className={`font-bold text-base mb-1 ${isBuyable ? "text-white" : "text-gray-500"}`}
                          >
                            {item.products.product_name}
                          </Text>

                          {/* PRICE DISPLAY */}
                          <View className="flex-row items-baseline gap-2 mb-2">
                            <Text
                              className={`font-bold text-lg ${isBuyable ? "text-[#FF9500]" : "text-gray-600"}`}
                            >
                              ₱
                              {priceDetails.final.toLocaleString(undefined, {
                                maximumFractionDigits: 0,
                              })}
                            </Text>
                            {priceDetails.hasDiscount && isBuyable && (
                              <Text className="text-gray-500 text-xs line-through">
                                ₱{priceDetails.original.toLocaleString()}
                              </Text>
                            )}
                          </View>

                          <View className="flex-row items-center justify-between">
                            {isBuyable ? (
                              <View className="flex-row items-center border border-white/20 h-8 bg-white/5 rounded w-[100px]">
                                <TouchableOpacity
                                  onPress={() =>
                                    updateQuantity(
                                      item.id,
                                      item.quantity - 1,
                                      stock,
                                    )
                                  }
                                  disabled={isProcessing}
                                  className="w-8 h-full items-center justify-center border-r border-white/10 hover:bg-white/10"
                                >
                                  <Text className="text-white">-</Text>
                                </TouchableOpacity>
                                <View className="flex-1 h-full items-center justify-center bg-white">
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
                                  className="w-8 h-full items-center justify-center border-l border-white/10 hover:bg-white/10"
                                >
                                  <Text className="text-white">+</Text>
                                </TouchableOpacity>
                              </View>
                            ) : (
                              <View className="h-8 justify-center">
                                <Text className="text-red-500 text-xs italic">
                                  Out of stock / Inactive
                                </Text>
                              </View>
                            )}

                            <TouchableOpacity
                              onPress={() => deleteItem(item.id)}
                              disabled={isProcessing}
                              className="p-2 hover:bg-white/5 rounded-full"
                            >
                              <Ionicons
                                name="trash-outline"
                                size={20}
                                color="#666"
                              />
                            </TouchableOpacity>
                          </View>
                        </View>
                      </View>
                    );
                  })}
                </View>
              </View>

              {/* --- RIGHT COLUMN: SUMMARY --- */}
              <View className={`${isDesktop ? "w-[350px]" : "w-full"}`}>
                <View className="bg-[#1A1A1A] p-6 rounded-lg border border-white/10 sticky top-24">
                  <Text className="text-white text-lg font-bold uppercase tracking-widest mb-6 text-center border-b border-white/10 pb-4">
                    Order Summary
                  </Text>

                  <View className="flex-row justify-between mb-3">
                    <Text className="text-gray-400">Subtotal</Text>
                    <Text className="text-white font-bold">
                      ₱{subtotal.toLocaleString()}
                    </Text>
                  </View>

                  <View className="flex-row justify-between mb-6">
                    <Text className="text-gray-400">Shipping fee</Text>
                    <Text className="text-white font-bold">
                      ₱{shippingFee.toLocaleString()}
                    </Text>
                  </View>

                  <View className="flex-row justify-between mb-8 pt-4 border-t border-dashed border-white/20">
                    <Text className="text-white font-bold text-lg">Total</Text>
                    <Text className="text-[#FF9500] font-extrabold text-2xl">
                      ₱{total.toLocaleString()}
                    </Text>
                  </View>

                  <TouchableOpacity
                    onPress={handleCheckout}
                    disabled={selectedItems.size === 0}
                    className={`h-12 items-center justify-center rounded-lg shadow-lg ${
                      selectedItems.size > 0
                        ? "bg-[#2E2F2A] hover:bg-[#3E3F3A]" // Matched Mobile Dark Button Color
                        : "bg-gray-700 opacity-50"
                    }`}
                  >
                    <Text className="text-white font-extrabold uppercase tracking-widest text-sm">
                      Checkout ({selectedItems.size})
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          )}

          {/* --- RECOMMENDATIONS --- */}
          <View className="mt-24 mb-10">
            <Text className="text-white text-lg font-bold uppercase tracking-widest mb-6">
              You May Also Like
            </Text>

            <View className="flex-row flex-wrap gap-6 justify-center md:justify-start">
              {recommendations.map((item) => {
                const recPrice = getPriceDetails(item.price, item.discount);
                return (
                  <TouchableOpacity
                    key={item.product_id}
                    onPress={() =>
                      router.push({
                        pathname: "/Client_side/products_detail",
                        params: {
                          id: item.product_id,
                          name: item.product_name,
                          price: item.price,
                          imageUrl: item.image_url,
                          discount: item.discount,
                        },
                      })
                    }
                    className="bg-[#1A1A1A] w-[250px] rounded-lg overflow-hidden border border-white/5 hover:border-[#FF9500]/30 transition-all group"
                  >
                    <View className="h-[250px] w-full bg-[#111] p-4 items-center justify-center relative">
                      <Image
                        source={{ uri: item.image_url }}
                        className="w-full h-full group-hover:scale-105 transition-transform duration-300"
                        resizeMode="contain"
                      />
                      {recPrice.hasDiscount && (
                        <View className="absolute top-0 right-0 bg-[#FF9500] px-2 py-1 rounded-bl-lg">
                          <Text className="text-black text-[10px] font-bold">
                            -{item.discount}%
                          </Text>
                        </View>
                      )}
                    </View>
                    <View className="p-4 bg-[#1A1A1A]">
                      <Text
                        numberOfLines={1}
                        className="text-white font-bold text-sm mb-1"
                      >
                        {item.product_name}
                      </Text>
                      <View className="flex-row items-baseline gap-2">
                        <Text className="text-[#FF9500] font-bold">
                          ₱
                          {recPrice.final.toLocaleString(undefined, {
                            maximumFractionDigits: 0,
                          })}
                        </Text>
                        {recPrice.hasDiscount && (
                          <Text className="text-gray-600 text-xs line-through">
                            ₱{recPrice.original.toLocaleString()}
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
