import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter, useFocusEffect } from "expo-router";
import React, { useMemo, useRef, useState, useCallback } from "react";
import {
  Animated,
  Image,
  PanResponder,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
  StatusBar,
  ActivityIndicator,
  Alert,
  RefreshControl,
  Dimensions
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { supabase } from "../../lib/supabase";

const { width: SCREEN_WIDTH } = Dimensions.get('window');

type CartItemData = {
  id: number;
  quantity: number;
  products: {
    product_id: number;
    product_name: string;
    price: number;
    image_url: string | null;
    is_active: boolean | null;
    inventory: { stock_quantity: number | null }[]; 
  };
  selected?: boolean;
};

const Cart = () => {
  const router = useRouter();
  const [cartItems, setCartItems] = useState<CartItemData[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchCart = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setLoading(false);
        return;
      }

      const { data, error } = await supabase
        .from('cart_items')
        .select(`
          id,
          quantity,
          products (
            product_id,
            product_name,
            price,
            image_url,
            is_active,
            inventory ( stock_quantity )
          )
        `)
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (error) throw error;

      const formattedData: CartItemData[] = (data || []).reduce((acc: CartItemData[], item: any) => {
         const productInfo = Array.isArray(item.products) ? item.products[0] : item.products;

         if (productInfo) {
             const stock = productInfo.inventory?.[0]?.stock_quantity || 0;
             const isActive = productInfo.is_active ?? true;
             const isBuyable = stock > 0 && isActive;

             acc.push({
                 id: item.id,
                 quantity: item.quantity,
                 products: productInfo,
                 selected: isBuyable 
             });
         }
         return acc;
      }, []);

      setCartItems(formattedData);
    } catch (error) {
      console.error('Error fetching cart:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchCart();
    }, [])
  );

  const onRefresh = () => {
    setRefreshing(true);
    fetchCart();
  };

  const handleQuantityChange = async (cartId: number, newQuantity: number) => {
    setCartItems(prev => prev.map(item => 
        item.id === cartId ? { ...item, quantity: newQuantity } : item
    ));

    const { error } = await supabase
        .from('cart_items')
        .update({ quantity: newQuantity })
        .eq('id', cartId);
    
    if (error) console.error("Failed to update qty", error);
  };

  const handleDeleteItem = async (cartId: number) => {
    const previousItems = [...cartItems];
    setCartItems(prev => prev.filter(item => item.id !== cartId));

    const { error } = await supabase.from('cart_items').delete().eq('id', cartId);

    if (error) {
        Alert.alert("Error", "Failed to delete item");
        setCartItems(previousItems);
    }
  };

  const handleItemSelect = (id: number) => {
    setCartItems(prev => prev.map(item => 
      item.id === id ? { ...item, selected: !item.selected } : item
    ));
  };

  const handleSelectAll = () => {
    const allBuyable = cartItems.filter(i => {
        const stock = i.products.inventory?.[0]?.stock_quantity || 0;
        return stock > 0 && i.products.is_active;
    });
    
    const allSelected = allBuyable.every(item => item.selected);
    
    setCartItems(prev => prev.map(item => {
        const stock = item.products.inventory?.[0]?.stock_quantity || 0;
        const isBuyable = stock > 0 && item.products.is_active;
        return isBuyable ? { ...item, selected: !allSelected } : item;
    }));
  };

  const selectedItems = useMemo(() => cartItems.filter(item => item.selected), [cartItems]);
  const totalItems = useMemo(() => selectedItems.reduce((sum, item) => sum + item.quantity, 0), [selectedItems]);
  const subtotal = useMemo(() => selectedItems.reduce((sum, item) => sum + (item.products.price * item.quantity), 0), [selectedItems]);
  const shippingFee = selectedItems.length > 0 ? 300 : 0;
  const total = subtotal + shippingFee;

  const handleCheckout = () => {
    if (selectedItems.length > 0) {
        const checkoutData = selectedItems.map(item => ({
            id: item.products.product_id,
            name: item.products.product_name,
            price: item.products.price,
            quantity: item.quantity,
            image: item.products.image_url,
            cart_item_id: item.id
        }));

        router.push({
            pathname: "/Checkout",
            params: {
                selectedItems: JSON.stringify(checkoutData),
                subtotal: subtotal.toString(),
                shippingFee: shippingFee.toString(),
                total: total.toString(),
            },
        });
    }
  };

  if (loading) {
      return (
          <View className="flex-1 justify-center items-center bg-white">
              <ActivityIndicator size="large" color="#2E2F2A" />
          </View>
      );
  }

  return (
    <SafeAreaView className="flex-1 bg-white">
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
      
      <View className="flex-1 bg-gray-100">
        <View className="bg-white border-b border-gray-200 z-10">
          <View className="flex-row items-center justify-center py-5 px-4">
            <TouchableOpacity onPress={() => router.back()} className="absolute left-4 p-2">
              <MaterialCommunityIcons name="chevron-left" size={30} color="#1a1a1a" />
            </TouchableOpacity>
            <Text className="text-xl font-semibold text-[#1a1a1a]">My Shopping Cart</Text>
          </View>
        </View>

        <View className="flex-1">
          {cartItems.length > 0 ? (
            <ScrollView
              className="flex-1 mt-3"
              contentContainerStyle={{ paddingBottom: 20 }}
              refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
            >
              {cartItems.map((item) => {
                 const stock = item.products.inventory?.[0]?.stock_quantity || 0;
                 const isActive = item.products.is_active ?? true;
                 const isBuyable = stock > 0 && isActive;

                 return (
                    <SwipeableCartItem
                      key={item.id}
                      item={item}
                      isBuyable={isBuyable}
                      stock={stock}
                      onDelete={() => handleDeleteItem(item.id)}
                      onQuantityChange={(delta: number) => {
                          const newQty = item.quantity + delta;
                          if (newQty > stock) {
                              Alert.alert("Limit Reached", `Only ${stock} items available.`);
                              return;
                          }
                          if (newQty < 1) return;
                          handleQuantityChange(item.id, newQty);
                      }}
                      onSelect={() => {
                          if (!isBuyable) {
                             Alert.alert("Unavailable", "This item is out of stock or unavailable.");
                             return;
                          }
                          handleItemSelect(item.id);
                      }}
                    />
                 );
              })}
            </ScrollView>
          ) : (
            <View className="p-8 items-center justify-center bg-white m-4 rounded-xl shadow-sm">
              <MaterialCommunityIcons name="cart-off" size={64} color="#ccc" />
              <Text className="text-lg font-medium text-gray-500 mt-4">Your cart is empty.</Text>
              <TouchableOpacity onPress={() => router.push('/products')} className="mt-6 bg-[#2E2F2A] px-6 py-3 rounded-full">
                 <Text className="text-white font-bold">Go Shopping</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {cartItems.length > 0 && (
          <SafeAreaView edges={["bottom"]} className="bg-white border-t border-gray-200 p-4 shadow-2xl">
            <View className="flex-row justify-between items-center mb-4">
              <TouchableOpacity className="flex-row items-center" onPress={handleSelectAll}>
                <View className={`w-5 h-5 rounded-full mr-2 border border-gray-300 ${
                    selectedItems.length > 0 && cartItems.filter(i => i.products.inventory?.[0]?.stock_quantity ?? 0 > 0).every(i => i.selected) 
                    ? "bg-orange-500 border-orange-500" : "bg-white"
                }`} />
                <Text className="text-sm font-semibold text-[#1a1a1a]">Select All</Text>
              </TouchableOpacity>
              <Text className="text-sm text-gray-600">Total Items: {totalItems}</Text>
            </View>

            {/* ⭐️ ADDED: Padding Bottom (pb-6) to prevent text sticking to button */}
            <View className="space-y-1 mb-6">
              <View className="flex-row justify-between">
                <Text className="text-base text-gray-600">Subtotal:</Text>
                <Text className="text-base text-[#1a1a1a]">₱{subtotal.toLocaleString("en-PH")}</Text>
              </View>
              <View className="flex-row justify-between">
                <Text className="text-base text-gray-600">Shipping Fee:</Text>
                <Text className="text-base text-[#1a1a1a]">₱{shippingFee.toLocaleString("en-PH")}</Text>
              </View>
              <View className="flex-row justify-between pt-2 border-t border-gray-100 mt-2">
                <Text className="text-xl font-bold text-[#1a1a1a]">Total:</Text>
                <Text className="text-xl font-bold text-red-600">₱{total.toLocaleString("en-PH")}</Text>
              </View>
            </View>

            <TouchableOpacity
              onPress={handleCheckout}
              className={`p-4 rounded-xl items-center shadow-lg ${selectedItems.length > 0 ? "bg-[#2E2F2A]" : "bg-gray-400"}`}
              disabled={selectedItems.length === 0}
            >
              <Text className="text-lg font-bold text-white">
                {selectedItems.length > 0 ? "Check Out" : "No Items Selected"}
              </Text>
            </TouchableOpacity>
          </SafeAreaView>
        )}
      </View>
    </SafeAreaView>
  );
};

const SwipeableCartItem = ({ item, onDelete, onQuantityChange, onSelect, isBuyable }: any) => {
  const translateX = useRef(new Animated.Value(0)).current;
  
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true, 
      onMoveShouldSetPanResponder: (_, gestureState) => {
        // Ensure user is intentionally swiping horizontally
        return Math.abs(gestureState.dx) > Math.abs(gestureState.dy) * 2 && Math.abs(gestureState.dx) > 10;
      },
      onPanResponderMove: (_, gestureState) => {
        // Only allow left swipes (negative values)
        if (gestureState.dx < 0) {
          translateX.setValue(gestureState.dx);
        }
      },
      onPanResponderRelease: (_, gestureState) => {
        if (gestureState.dx < -SCREEN_WIDTH * 0.4) {
          Animated.timing(translateX, {
            toValue: -SCREEN_WIDTH,
            duration: 200,
            useNativeDriver: true,
          }).start(() => onDelete());
        } else {
          Animated.spring(translateX, {
            toValue: 0,
            useNativeDriver: true,
          }).start();
        }
      },
    })
  ).current;

  return (
    <View className="relative mx-4 mb-3">
      {/* 🛑 RED DELETE BACKGROUND (Positioned Absolutely Behind) */}
      <View className="absolute inset-0 bg-red-500 rounded-xl flex-row justify-end items-center pr-6">
         <MaterialCommunityIcons name="trash-can-outline" size={28} color="white" />
      </View>

      {/* FOREGROUND CARD (Swipes on top) */}
      <Animated.View
        style={{ transform: [{ translateX }] }}
        {...panResponder.panHandlers}
        className={`flex-row items-center p-4 rounded-xl ${isBuyable ? 'bg-white' : 'bg-gray-50 opacity-80'}`}
      >
        <TouchableOpacity onPress={onSelect} className="mr-3 p-2">
          <View className={`w-5 h-5 rounded-full border ${isBuyable ? 'border-gray-300' : 'border-gray-200 bg-gray-100'} ${item.selected ? "bg-orange-500 border-orange-500" : ""}`}>
             {!isBuyable && <MaterialCommunityIcons name="cancel" size={18} color="#999" style={{marginLeft: -1, marginTop: -1}} />}
          </View>
        </TouchableOpacity>

        <View className="relative">
            <Image
            source={{ uri: item.products?.image_url || 'https://via.placeholder.com/150' }}
            className="w-20 h-20 rounded-lg bg-gray-100 border border-gray-200"
            resizeMode="cover"
            />
            {!isBuyable && (
                <View className="absolute inset-0 bg-black/40 rounded-lg justify-center items-center">
                    <Text className="text-white text-[9px] font-bold text-center px-1">UNAVAILABLE</Text>
                </View>
            )}
        </View>

        <View className="flex-1 px-3">
          <Text className={`text-sm font-medium mb-1 ${isBuyable ? 'text-[#1a1a1a]' : 'text-gray-400'}`} numberOfLines={2}>
            {item.products?.product_name}
          </Text>
          
          <Text className={`text-base font-bold ${isBuyable ? 'text-red-600' : 'text-gray-400'}`}>
            ₱{(item.products?.price * item.quantity).toLocaleString("en-PH")}
          </Text>
          
          <Text className="text-xs text-gray-400 mt-1">
             Unit: ₱{item.products?.price.toLocaleString()}
          </Text>
        </View>

        {isBuyable ? (
            <View className="flex-row items-center border border-gray-200 rounded-lg bg-gray-50">
              <TouchableOpacity onPress={() => onQuantityChange(-1)} className="py-2 px-3 border-r border-gray-200">
                  <Text className="text-lg font-bold text-gray-600">-</Text>
              </TouchableOpacity>
              <Text className="px-3 text-base font-semibold text-[#1a1a1a] min-w-[24px] text-center">{item.quantity}</Text>
              <TouchableOpacity onPress={() => onQuantityChange(1)} className="py-2 px-3 border-l border-gray-200">
                  <Text className="text-lg font-bold text-gray-600">+</Text>
              </TouchableOpacity>
            </View>
        ) : (
            <View className="px-2">
                <Text className="text-xs text-red-500 font-bold">Out of Stock</Text>
            </View>
        )}

      </Animated.View>
    </View>
  );
};

export default Cart;