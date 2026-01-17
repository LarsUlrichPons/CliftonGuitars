import { Ionicons, MaterialCommunityIcons, Feather } from '@expo/vector-icons';
import { useRouter, useFocusEffect } from 'expo-router';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StatusBar,
  ScrollView,
  Image,
  Alert,
  Animated,
  PanResponder,
  LayoutChangeEvent,
  Modal,
  ActivityIndicator,
  Dimensions,
  RefreshControl // 1. Import RefreshControl
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../../lib/supabase';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// Define Types based on Database Joins
type WishlistItem = {
    id: number; // Wishlist ID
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

const Wishlist = () => {
  const router = useRouter();
  const [wishlist, setWishlist] = useState<WishlistItem[]>([]);
  const [loading, setLoading] = useState(true);
  
  // 2. Add Refreshing State
  const [refreshing, setRefreshing] = useState(false);
  
  // Modal States
  const [showSuccessPopup, setShowSuccessPopup] = useState(false);
  const [successProductName, setSuccessProductName] = useState("");
  const [fadeAnim] = useState(new Animated.Value(0));

  // 3. Modify fetchWishlist to handle refresh state
  const fetchWishlist = async (isRefreshing = false) => {
      // Only show full loading spinner if NOT refreshing
      if (!isRefreshing) setLoading(true);
      
      try {
          const { data: { user } } = await supabase.auth.getUser();
          if (!user) return;

          const { data, error } = await supabase
              .from('wishlist')
              .select(`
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
              `)
              .eq('user_id', user.id)
              .order('date_added', { ascending: false });

          if (error) throw error;
          
          // Filter out any items where the product might have been deleted
          const validItems = (data || []).filter((item: any) => item.product);
          setWishlist(validItems);

      } catch (error) {
          console.error("Error fetching wishlist:", error);
      } finally {
          setLoading(false);
      }
  };

  // 4. Create onRefresh Handler
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchWishlist(true);
    setRefreshing(false);
  }, []);

  useFocusEffect(
      useCallback(() => {
          fetchWishlist();
      }, [])
  );

  // 2. Add to Cart (Real Database Insert)
  const handleAddToCart = async (item: WishlistItem) => {
      const product = item.product;
      const stock = product.inventory?.[0]?.stock_quantity || 0;

      if (stock <= 0 || !product.is_active) {
        Alert.alert("Out of Stock", "This product is currently unavailable.");
        return;
      }

      try {
          const { data: { user } } = await supabase.auth.getUser();
          if (!user) throw new Error("Not logged in");

          // Check if already in cart
          const { data: existingItem } = await supabase
              .from('cart_items')
              .select('id, quantity')
              .eq('user_id', user.id)
              .eq('product_id', item.product_id)
              .maybeSingle();

          if (existingItem) {
              await supabase
                  .from('cart_items')
                  .update({ quantity: (existingItem.quantity || 0) + 1 })
                  .eq('id', existingItem.id);
          } else {
              await supabase
                  .from('cart_items')
                  .insert({
                      user_id: user.id,
                      product_id: item.product_id,
                      quantity: 1
                  });
          }

          // Show Success Modal
          setSuccessProductName(product.product_name);
          setShowSuccessPopup(true);
          Animated.timing(fadeAnim, { toValue: 1, duration: 300, useNativeDriver: true }).start();

      } catch (error: any) {
          Alert.alert("Error", "Failed to add to cart.");
      }
  };

  const hideSuccessPopup = () => {
    Animated.timing(fadeAnim, { toValue: 0, duration: 200, useNativeDriver: true }).start(() => {
      setShowSuccessPopup(false);
    });
  };

  // 3. Remove from Wishlist
  const handleRemoveFromWishlist = async (wishlistId: number) => {
    // Optimistic Update
    const previousList = [...wishlist];
    setWishlist(prev => prev.filter(item => item.id !== wishlistId));

    try {
        const { error } = await supabase.from('wishlist').delete().eq('id', wishlistId);
        if (error) throw error;
    } catch (error) {
        Alert.alert("Error", "Failed to remove item.");
        setWishlist(previousList); // Revert on error
    }
  };

  const handleProductPress = (item: WishlistItem) => {
    // Use dynamic product ID from database
    // Note: Assuming products_detail page accepts 'id' not 'productId' based on previous file context
    // If your detail page expects 'productId', change key below.
    router.push({
      pathname: "/Client_side/products_detail",
      params: {
        id: item.product.product_id.toString(), // Adjusted to match typical DB id param
        name: item.product.product_name,
        price: item.product.price.toString(),
        imageUrl: item.product.image_url || "",
      }
    });
  };

  // Success Popup Component
  const SuccessPopup = () => (
    <Modal visible={showSuccessPopup} transparent animationType="none" onRequestClose={hideSuccessPopup}>
      <View className="flex-1 justify-center items-center bg-black/50">
        <Animated.View 
          style={{ opacity: fadeAnim, transform: [{ scale: fadeAnim.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) }] }}
          className="bg-white rounded-2xl p-6 mx-4 w-80 shadow-lg"
        >
          <View className="items-center mb-4">
            <View className="w-16 h-16 bg-green-100 rounded-full items-center justify-center mb-3">
              <Feather name="check-circle" size={32} color="#10B981" />
            </View>
            <Text className="text-xl font-bold text-gray-800 mb-2">Added to Cart</Text>
          </View>

          <View className="items-center mb-6">
            <Text className="text-base text-gray-600 text-center leading-6" numberOfLines={2}>
              {successProductName}
            </Text>
            <Text className="text-base text-gray-600 text-center leading-6 mt-2">
              has been successfully added to your cart.
            </Text>
          </View>

          <View className="flex-row space-x-3">
            <TouchableOpacity
              onPress={() => {
                hideSuccessPopup();
                router.push('/(tabs)/cart');
              }}
              className="flex-1 bg-[#FF9500] py-3 rounded-xl"
            >
              <Text className="text-white text-center font-medium text-base">View Cart</Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );

  // Swipeable Wishlist Item Component
  const SwipeableWishlistItem = ({ item, onDelete, onAddToCart, onPress }: { item: WishlistItem, onDelete: (id: number) => void, onAddToCart: (item: WishlistItem) => void, onPress: () => void }) => {
    const translateX = useRef(new Animated.Value(0)).current;
    const [layoutWidth, setLayoutWidth] = useState(0);
    
    // Product Data Helpers
    const product = item.product;
    const stock = product.inventory?.[0]?.stock_quantity || 0;
    const inStock = stock > 0 && product.is_active;

    const panResponder = useRef(
        PanResponder.create({
          onStartShouldSetPanResponder: () => true,
          onMoveShouldSetPanResponder: (_, gestureState) => Math.abs(gestureState.dx) > 10,
          onPanResponderMove: (_, gestureState) => {
            if (gestureState.dx < 0) translateX.setValue(gestureState.dx);
          },
          onPanResponderRelease: (_, gestureState) => {
            if (gestureState.dx < -SCREEN_WIDTH * 0.3) {
              Animated.timing(translateX, { toValue: -SCREEN_WIDTH, duration: 200, useNativeDriver: true }).start(() => onDelete(item.id));
            } else {
              Animated.spring(translateX, { toValue: 0, useNativeDriver: true }).start();
            }
          },
        })
      ).current;

    return (
      <View onLayout={(e) => setLayoutWidth(e.nativeEvent.layout.width)} className="bg-white border-b border-gray-100 overflow-hidden relative">
        {/* Delete Background */}
        <View className="absolute right-0 top-0 bottom-0 w-full bg-red-500 flex-row justify-end items-center pr-8">
          <Text className="text-white font-bold text-xs mr-2">REMOVE</Text>
          <MaterialCommunityIcons name="trash-can-outline" size={24} color="white" />
        </View>

        {/* Main Content */}
        <Animated.View
          style={{ transform: [{ translateX }], backgroundColor: 'white' }}
          {...panResponder.panHandlers}
          className="flex-row items-center p-4"
        >
            {/* Clickable Product Area */}
            <TouchableOpacity onPress={onPress} className="flex-row flex-1 items-center pr-2">
              <View className="w-20 h-20 rounded-lg bg-gray-100 mr-4 overflow-hidden border border-gray-200">
                <Image
                  source={{ uri: product.image_url || 'https://via.placeholder.com/150' }}
                  className={`w-full h-full ${!inStock ? 'opacity-50' : ''}`}
                  resizeMode="cover"
                />
                {!inStock && (
                    <View className="absolute inset-0 bg-black/40 justify-center items-center">
                        <Text className="text-white text-[8px] font-bold">SOLD OUT</Text>
                    </View>
                )}
              </View>

              <View className="flex-1 justify-center">
                <Text className="text-base font-medium text-[#1a1a1a] mb-1" numberOfLines={2}>
                  {product.product_name}
                </Text>
                <Text className="text-lg font-bold text-red-600 mb-1">
                  ₱{product.price.toLocaleString("en-PH")}
                </Text>
                
                {!inStock ? (
                  <Text className="text-sm text-gray-400 font-medium">Out of Stock</Text>
                ) : (
                    <Text className="text-xs text-green-600">In Stock</Text>
                )}
              </View>
            </TouchableOpacity>

            {/* Add to Cart Button */}
            <View className="items-end pl-2">
              <TouchableOpacity
                onPress={() => onAddToCart(item)}
                disabled={!inStock}
                className={`px-4 py-2 rounded-lg ${inStock ? 'bg-[#FF9500]' : 'bg-gray-200'}`}
              >
                {inStock ? (
                    <MaterialCommunityIcons name="cart-plus" size={20} color="white" />
                ) : (
                    <MaterialCommunityIcons name="cart-off" size={20} color="#999" />
                )}
              </TouchableOpacity>
            </View>
        </Animated.View>
      </View>
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-white">
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
      
      {/* Header */}
      <View className="bg-white border-b border-gray-200 z-10">
        <View className="flex-row items-center justify-center py-5 px-4">
          <TouchableOpacity onPress={() => router.back()} className="absolute left-4 p-2" hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <MaterialCommunityIcons name="chevron-left" size={30} color="#1a1a1a" />
          </TouchableOpacity>
          <Text className="text-xl font-semibold text-[#1a1a1a]">My Wish List</Text>
        </View>
      </View>

      {/* Content */}
      <View className="flex-1 bg-gray-100">
        {loading ? (
            <View className="flex-1 justify-center items-center">
                <ActivityIndicator size="large" color="#FF9500" />
            </View>
        ) : wishlist.length > 0 ? (
          <ScrollView
            className="flex-1"
            contentContainerStyle={{ paddingBottom: 20 }}
            showsVerticalScrollIndicator={true}
            // 5. Attach RefreshControl
            refreshControl={
                <RefreshControl 
                  refreshing={refreshing} 
                  onRefresh={onRefresh}
                  colors={['#FF9500']} 
                  tintColor="#FF9500"
                />
            }
          >
            {wishlist.map((item) => (
              <SwipeableWishlistItem
                key={item.id}
                item={item}
                onDelete={handleRemoveFromWishlist}
                onAddToCart={handleAddToCart}
                onPress={() => handleProductPress(item)}
              />
            ))}
          </ScrollView>
        ) : (
          // Empty State ScrollView with RefreshControl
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
            <View className="flex-1 items-center justify-center p-8 bg-white m-4 rounded-xl">
                <MaterialCommunityIcons name="heart-broken" size={64} color="#E5E7EB" />
                <Text className="text-lg font-medium text-gray-500 mb-2 mt-4">Your wishlist is empty</Text>
                <Text className="text-sm text-gray-400 text-center mb-6">Start adding items you love to your wishlist</Text>
                <TouchableOpacity onPress={() => router.push('/(tabs)/home')} className="bg-[#FF9500] px-6 py-3 rounded-lg">
                <Text className="text-white font-medium text-base">Start Shopping</Text>
                </TouchableOpacity>
            </View>
          </ScrollView>
        )}
      </View>

      <SuccessPopup />
    </SafeAreaView>
  );
};

export default Wishlist;