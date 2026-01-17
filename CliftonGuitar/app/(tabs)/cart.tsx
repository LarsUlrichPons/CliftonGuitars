import { MaterialCommunityIcons, Ionicons } from "@expo/vector-icons";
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
  Dimensions,
  Platform
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { supabase } from "../../lib/supabase";

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const IS_WEB = Platform.OS === 'web';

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

  // Updated onRefresh to use useCallback
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchCart();
  }, []);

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
    if (IS_WEB) {
        if (!window.confirm("Remove this item from cart?")) return;
    }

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
            pathname: "/Client_side/Checkout",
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
              <ActivityIndicator size="large" color="#FF9500" />
          </View>
      );
  }

  return (
    <SafeAreaView className="flex-1 bg-white">
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
      
      <View className="flex-1 bg-gray-100">
        <View className="bg-white border-b border-gray-200 z-10 shadow-sm">
          <View className="flex-row items-center justify-center py-4 px-4">
            <TouchableOpacity onPress={() => router.back()} className="absolute left-4 p-2 rounded-full hover:bg-gray-100">
              <MaterialCommunityIcons name="chevron-left" size={30} color="#1a1a1a" />
            </TouchableOpacity>
            <Text className="text-xl font-bold text-[#1a1a1a]">My Cart</Text>
          </View>
        </View>

        <View className="flex-1">
          {cartItems.length > 0 ? (
            <ScrollView
              className="flex-1 pt-4"
              contentContainerStyle={{ paddingBottom: 120 }}
              refreshControl={
                <RefreshControl 
                  refreshing={refreshing} 
                  onRefresh={onRefresh}
                  colors={['#FF9500']} 
                  tintColor="#FF9500"
                />
              }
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
                          if (!isBuyable) return;
                          handleItemSelect(item.id);
                      }}
                    />
                 );
              })}
            </ScrollView>
          ) : (
            <ScrollView 
                contentContainerStyle={{ flexGrow: 1 }}
                refreshControl={
                    <RefreshControl 
                        refreshing={refreshing} 
                        onRefresh={onRefresh}
                        colors={['#FF9500']} 
                        tintColor="#FF9500"
                    />
                }
            >
                <View className="flex-1 items-center justify-center p-8">
                    <MaterialCommunityIcons name="cart-outline" size={80} color="#E5E7EB" />
                    <Text className="text-lg font-medium text-gray-500 mt-4">Your cart is empty</Text>
                    <TouchableOpacity onPress={() => router.push('/Client_side/products')} className="mt-6 bg-[#2E2F2A] px-8 py-3 rounded-full shadow-lg">
                        <Text className="text-white font-bold text-base">Start Shopping</Text>
                    </TouchableOpacity>
                </View>
            </ScrollView>
          )}
        </View>

        {cartItems.length > 0 && (
          <SafeAreaView edges={["bottom"]} className="bg-white border-t border-gray-200 p-5 shadow-2xl">
            {/* SELECT ALL - CHANGED TO ORANGE STYLE */}
            <View className="flex-row justify-between items-center mb-4">
              <TouchableOpacity className="flex-row items-center" onPress={handleSelectAll}>
                <View className={`w-5 h-5 rounded-full mr-2 ${
                  cartItems.every(item => {
                    const stock = item.products.inventory?.[0]?.stock_quantity || 0;
                    const isActive = item.products.is_active ?? true;
                    const isBuyable = stock > 0 && isActive;
                    return !isBuyable || item.selected;
                  })
                    ? "bg-orange-500"
                    : "bg-gray-300"
                }`} />
                <Text className="text-sm font-semibold text-[#1a1a1a]">Select All ({totalItems})</Text>
              </TouchableOpacity>
            </View>

            <View className="space-y-3 mb-6">
              <View className="flex-row justify-between">
                <Text className="text-gray-500">Subtotal</Text>
                <Text className="font-medium text-gray-900">₱{subtotal.toLocaleString("en-PH")}</Text>
              </View>
              <View className="flex-row justify-between">
                <Text className="text-gray-500">Shipping</Text>
                <Text className="font-medium text-gray-900">₱{shippingFee.toLocaleString("en-PH")}</Text>
              </View>
              <View className="flex-row justify-between pt-3 mt-2 border-t border-dashed border-gray-300">
                <Text className="text-lg font-bold text-gray-900">Total</Text>
                <Text className="text-2xl font-extrabold text-[#2E2F2A]">₱{total.toLocaleString("en-PH")}</Text>
              </View>
            </View>

            <TouchableOpacity
              onPress={handleCheckout}
              className={`py-4 rounded-xl items-center shadow-lg ${selectedItems.length > 0 ? "bg-[#2E2F2A]" : "bg-gray-300"}`}
              disabled={selectedItems.length === 0}
            >
              <Text className="text-lg font-bold text-white tracking-wide">
                CHECKOUT ({selectedItems.length})
              </Text>
            </TouchableOpacity>
          </SafeAreaView>
        )}
      </View>
    </SafeAreaView>
  );
};

// SwipeableCartItem Component with Orange Selection Style
const SwipeableCartItem = ({ item, onDelete, onQuantityChange, onSelect, isBuyable }: any) => {
  const translateX = useRef(new Animated.Value(0)).current;
  
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => !IS_WEB, 
      onMoveShouldSetPanResponder: (_, gestureState) => !IS_WEB && Math.abs(gestureState.dx) > 10,
      onPanResponderMove: (_, gestureState) => {
        if (!IS_WEB && gestureState.dx < 0) translateX.setValue(gestureState.dx);
      },
      onPanResponderRelease: (_, gestureState) => {
        if (!IS_WEB && gestureState.dx < -SCREEN_WIDTH * 0.3) {
          Animated.timing(translateX, { toValue: -SCREEN_WIDTH, duration: 200, useNativeDriver: false }).start(() => onDelete());
        } else {
          Animated.spring(translateX, { toValue: 0, useNativeDriver: false }).start();
        }
      },
    })
  ).current;

  return (
    <View className="mx-4 mb-3 relative">
      
      {/* RED BACKGROUND (Only render on Mobile for swipe) */}
      {!IS_WEB && (
        <View className="absolute inset-0 bg-red-500 rounded-xl flex-row justify-end items-center pr-6 z-0">
           <MaterialCommunityIcons name="trash-can-outline" size={28} color="white" />
           <Text className="text-white font-bold text-xs ml-1">Remove</Text>
        </View>
      )}

      {/* FOREGROUND CARD */}
      <Animated.View
        style={{ transform: [{ translateX }] }}
        {...(IS_WEB ? {} : panResponder.panHandlers)}
        className={`flex-row p-4 rounded-xl z-10 shadow-sm border border-gray-100 ${isBuyable ? 'bg-white' : 'bg-gray-50'}`}
      >
        {/* Checkbox - CHANGED TO ORANGE STYLE */}
        <TouchableOpacity onPress={onSelect} className="mr-3 justify-center p-2">
          <View className={`w-5 h-5 rounded-full ${
            item.selected ? "bg-orange-500" : "bg-gray-300"
          }`} />
        </TouchableOpacity>

        {/* Image */}
        <View className="relative">
            <Image
                source={{ uri: item.products?.image_url || 'https://via.placeholder.com/150' }}
                className={`w-20 h-20 rounded-lg border border-gray-200 bg-gray-100 ${!isBuyable ? 'opacity-50' : ''}`}
                resizeMode="cover"
            />
            {!isBuyable && (
                <View className="absolute inset-0 bg-black/50 rounded-lg justify-center items-center">
                    <Text className="text-white text-[8px] font-bold text-center">SOLD OUT</Text>
                </View>
            )}
        </View>

        {/* Details */}
        <View className="flex-1 px-3 justify-between py-1">
          <View>
              <Text className={`text-sm font-medium mb-1 ${isBuyable ? 'text-gray-900' : 'text-gray-400'}`} numberOfLines={2}>
                {item.products?.product_name}
              </Text>
              <Text className="text-xs text-gray-500">
                  Unit: ₱{item.products?.price.toLocaleString()}
              </Text>
          </View>
          
          <Text className={`text-base font-bold ${isBuyable ? 'text-[#2E2F2A]' : 'text-gray-400'}`}>
            ₱{(item.products?.price * item.quantity).toLocaleString("en-PH")}
          </Text>
        </View>

        {/* Right Side: Quantity OR Trash (Web) */}
        <View className="flex-col justify-between items-end h-full">
            {/* WEB: Show Trash Icon explicitly */}
            {IS_WEB && (
                <TouchableOpacity onPress={onDelete} className="p-1 mb-2">
                    <MaterialCommunityIcons name="trash-can-outline" size={20} color="#EF4444" />
                </TouchableOpacity>
            )}

            {isBuyable ? (
                <View className="flex-row items-center bg-gray-50 rounded-lg border border-gray-200">
                    <TouchableOpacity onPress={() => onQuantityChange(-1)} className="w-8 h-8 items-center justify-center border-r border-gray-200 hover:bg-gray-200">
                        <Text className="text-lg font-bold text-gray-600 pb-1">-</Text>
                    </TouchableOpacity>
                    
                    <View className="w-8 h-8 items-center justify-center bg-white">
                        <Text className="text-sm font-bold text-gray-900">{item.quantity}</Text>
                    </View>
                    
                    <TouchableOpacity onPress={() => onQuantityChange(1)} className="w-8 h-8 items-center justify-center border-l border-gray-200 hover:bg-gray-200">
                        <Text className="text-lg font-bold text-gray-600 pb-1">+</Text>
                    </TouchableOpacity>
                </View>
            ) : (
                <Text className="text-[10px] text-red-500 font-bold uppercase tracking-wide mt-auto">Unavailable</Text>
            )}
        </View>

      </Animated.View>
    </View>
  );
};

export default Cart;