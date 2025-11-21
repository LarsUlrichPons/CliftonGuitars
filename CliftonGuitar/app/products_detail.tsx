import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useState, useRef, useEffect } from "react";
import {
    Image,
    Platform,
    ScrollView,
    StatusBar,
    Text,
    TouchableOpacity,
    View,
    Modal,
    Animated,
    Alert,
    ActivityIndicator
} from "react-native";
import { supabase } from "../lib/supabase";

// START: Type Definitions
type SetQuantity = React.Dispatch<React.SetStateAction<number>>;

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

interface QuantityModalProps {
    visible: boolean;
    product: ProductDetail;
    selectedQuantity: number;
    setSelectedQuantity: SetQuantity;
    onConfirm: () => void;
    onClose: () => void;
    loading?: boolean; // Added loading prop
}

interface ToastProps {
    visible: boolean;
    message: string;
    productName: string;
}
// END: Type Definitions


// Utility function to safely extract a single string from router params
const resolveParamToString = (param: string | string[] | null | undefined, defaultValue: string): string => {
    if (Array.isArray(param)) {
        return param[0] || defaultValue;
    }
    return param?.toString() || defaultValue;
};

// Mock wishlist data storage
let WISHLIST_ITEMS: any[] = [];

const ProductDetailScreen = () => {
    const router = useRouter(); 
    const params = useLocalSearchParams();

    const [showModal, setShowModal] = useState(false);
    const [selectedQuantity, setSelectedQuantity] = useState(1);
    const [showConfirmation, setShowConfirmation] = useState(false);
    const [isInWishlist, setIsInWishlist] = useState(false);
    const [showWishlistToast, setShowWishlistToast] = useState(false);
    const [showWishRemovedToast, setShowRemovedToast] = useState(false);
    const [addingToCart, setAddingToCart] = useState(false); // Loader state

    // 1. Parse Data from URL Params
    const rawPrice = Number(resolveParamToString(params.price, "0").replace(/[^0-9.]/g, ''));
    const discount = Number(resolveParamToString(params.discount, "0"));
    
    // Calculate Final Price based on discount
    const finalPrice = discount > 0 ? rawPrice * (1 - discount / 100) : rawPrice;

    const product: ProductDetail = { 
        id: resolveParamToString(params.id, "123"),
        name: resolveParamToString(params.name, "Product Name"),
        price: finalPrice,
        originalPrice: rawPrice,
        discount: discount,
        imageUrl: resolveParamToString(params.imageUrl, "https://via.placeholder.com/300"),
        description: resolveParamToString(params.description, "No description available."),
        displayPrice: finalPrice.toLocaleString("en-US", {minimumFractionDigits: 2, maximumFractionDigits: 2}),
    };

    // Check if product is already in wishlist on component mount
    useEffect(() => {
        const checkWishlistStatus = () => {
            const isWishlisted = WISHLIST_ITEMS.some(item => item.id === product.id);
            setIsInWishlist(isWishlisted);
        };
        
        checkWishlistStatus();
    }, [product.id]);

    const handleBack = () => router.back();

    const handleAddToCart = () => {
        setShowModal(true);
    };

    // ⭐️ UPDATED: Add to Cart Logic with Supabase ⭐️
    const finalizeAddToCart = async () => {
        setAddingToCart(true);

        try {
            // 1. Check Auth
            const { data: { user } } = await supabase.auth.getUser();
            
            if (!user) {
                setAddingToCart(false);
                setShowModal(false);
                Alert.alert("Login Required", "Please log in to add items to your cart.", [
                    { text: "Login", onPress: () => router.push('/login') },
                    { text: "Cancel" }
                ]);
                return;
            }

            const productId = parseInt(product.id);

            // 2. Check if item already exists in cart
            const { data: existingItem, error: fetchError } = await supabase
                .from('cart_items')
                .select('id, quantity')
                .eq('user_id', user.id)
                .eq('product_id', productId)
                .maybeSingle();

            if (fetchError) throw fetchError;

            if (existingItem) {
                // UPDATE quantity
                const { error } = await supabase
                    .from('cart_items')
                    .update({ quantity: (existingItem.quantity || 0) + selectedQuantity })
                    .eq('id', existingItem.id);
                if (error) throw error;
            } else {
                // INSERT new row
                const { error } = await supabase
                    .from('cart_items')
                    .insert({
                        user_id: user.id,
                        product_id: productId,
                        quantity: selectedQuantity
                    });
                if (error) throw error;
            }

            // 3. Success UI Updates
            setShowModal(false);
            setShowConfirmation(true);
            setTimeout(() => setShowConfirmation(false), 3000);
            setSelectedQuantity(1); 

        } catch (error: any) {
            console.error(error);
            Alert.alert("Error", "Failed to add to cart: " + error.message);
        } finally {
            setAddingToCart(false);
        }
    };

    const handleBuyNow = async () => {
        // For Buy Now, we typically add to cart and redirect immediately, 
        // or pass data directly to checkout without saving to cart (temporary session).
        // Here we'll assume passing directly to checkout for speed.
        
        const itemForCheckout = [{
            id: parseInt(product.id),
            name: product.name,
            price: product.price,
            quantity: 1, 
            image: product.imageUrl,
            cart_item_id: null // No cart ID since it's direct buy
        }];
        
        const subtotal = itemForCheckout[0].price * itemForCheckout[0].quantity;
        const shippingFee = 300; 
        const total = subtotal + shippingFee;

        router.push({
            pathname: "/Checkout",
            params: {
                selectedItems: JSON.stringify(itemForCheckout),
                subtotal: subtotal.toString(),
                shippingFee: shippingFee.toString(),
                total: total.toString(),
            },
        });
    };
    
    const handleNavigateToCart = () => {
        router.push('/(tabs)/cart');
    };

    // Wishlist functionality
   const handleWishlistToggle = () => {
    if (isInWishlist) {
        WISHLIST_ITEMS = WISHLIST_ITEMS.filter(item => item.id !== product.id);
        setIsInWishlist(false);
        setShowRemovedToast(true);
        setTimeout(() => setShowRemovedToast(false), 3000);
    } else {
        const wishlistItem = {
            id: product.id,
            productName: product.name,
            price: product.price,
            imageUrl: product.imageUrl,
            inStock: true,
        };

        WISHLIST_ITEMS.push(wishlistItem);
        setIsInWishlist(true);
        setShowWishlistToast(true);
        setTimeout(() => setShowWishlistToast(false), 3000);
    }
};

    const handleNavigateToWishlist = () => {
        router.push('/Wishlist');
    };
    
    const HEADER_TOP_PADDING = Platform.OS === "android" ? (StatusBar.currentHeight || 40) + 10 : 50;

    return (
        <View className="flex-1 bg-white">
            <StatusBar
                barStyle="dark-content"
                backgroundColor={Platform.OS === "android" ? "#FFFFFF" : "transparent"}
            />

            {/* ===================== HEADER ===================== */}
            <View 
                style={{ paddingTop: HEADER_TOP_PADDING }} 
                className="flex-row items-center justify-between bg-white px-3 pb-2 border-b border-gray-200"
            >
                <TouchableOpacity onPress={handleBack} className="p-1">
                    <MaterialCommunityIcons name="chevron-left" size={30} color="#1a1a1a" />
                </TouchableOpacity>
                <Text className="text-lg font-bold text-[#1a1a1a] uppercase">DETAILS</Text>
                
                <TouchableOpacity className="p-1" onPress={handleNavigateToCart}>
                    <Ionicons name="cart-outline" size={24} color="#1a1a1a" />
                </TouchableOpacity>
            </View>

            {/* ===================== CONTENT ===================== */}
            <ScrollView contentContainerStyle={{ paddingBottom: 100 }} className="flex-1">
                {/* PRODUCT IMAGE */}
                <View className="w-full h-[300px] bg-white justify-center items-center relative">
                    <Image
                        source={{ uri: product.imageUrl }}
                        className="w-[95%] h-[95%]"
                        resizeMode="contain"
                    />
                    {/* Discount Badge in Corner */}
                    {product.discount > 0 && (
                        <View className="absolute bottom-4 left-4 bg-red-600 px-3 py-1 rounded-full">
                            <Text className="text-white text-xs font-bold">SALE -{product.discount}%</Text>
                        </View>
                    )}
                </View>

                {/* PRODUCT INFO */}
                <View className="bg-white p-4 mx-4 rounded-lg shadow-md elevation-2">
                    <View className="relative flex-row items-start mb-3">
                        <View className="flex-1 pr-10">
                            {/* Price Display Logic */}
                            <View className="flex-row items-center mb-1">
                                <Text className="text-xl font-extrabold text-red-600 mr-2">
                                    ₱ {product.displayPrice}
                                </Text>
                                {product.discount > 0 && (
                                    <Text className="text-gray-400 text-sm line-through">
                                        ₱ {product.originalPrice.toLocaleString()}
                                    </Text>
                                )}
                            </View>

                            <Text className="text-base font-bold text-[#1a1a1a]">
                                {product.name}
                            </Text>
                        </View>
                        <TouchableOpacity 
                            className="absolute right-0 top-0 p-1"
                            onPress={handleWishlistToggle}
                        >
                            <Ionicons 
                                name={isInWishlist ? "heart" : "heart-outline"} 
                                size={35} 
                                color={isInWishlist ? "#EF4444" : "#1a1a1a"} 
                            />
                        </TouchableOpacity>
                    </View>
                    
                    <Text className="text-sm leading-5 text-gray-600 mt-2">
                        {product.description}
                    </Text>
                </View>
            </ScrollView>

            {/* ===================== MODAL COMPONENT ===================== */}
            <QuantityModal
                visible={showModal}
                product={product}
                selectedQuantity={selectedQuantity}
                setSelectedQuantity={setSelectedQuantity}
                onConfirm={finalizeAddToCart}
                loading={addingToCart} // Pass loading state
                onClose={() => {
                    setShowModal(false);
                    setSelectedQuantity(1); 
                }}
            />

            {/*  TOASTS  */}
            <ConfirmationToast
                visible={showConfirmation}
                message={`Item has been added to your shopping cart`}
                productName={product.name}
            />

            <WishlistToast
                visible={showWishlistToast}
                message={`Item has been added to your wishlist`}
                productName={product.name}
                onViewWishlist={handleNavigateToWishlist}
            />

            <RemovedWishlistToast
                visible={showWishRemovedToast}
                productName={product.name}
            />

            {/* ===================== BUTTONS ===================== */}
            <View className="flex-row justify-between absolute bottom-[50px] left-4 right-4">
                <TouchableOpacity
                    className="flex-1 flex-row items-center justify-center bg-gray-100 rounded-lg py-3 mr-2 border border-gray-300"
                    onPress={handleAddToCart}
                >
                    <Ionicons name="add" size={18} color="#000" />
                    <Text className="text-base font-bold text-black ml-1">Add to Cart</Text>
                </TouchableOpacity>

                <TouchableOpacity 
                    className="flex-1 flex-row items-center justify-center bg-[#FF9500] rounded-lg py-3 ml-2"
                    onPress={handleBuyNow} 
                >
                    <Ionicons name="bag-handle-outline" size={18} color="#fff" />
                    <Text className="text-base font-bold text-white ml-1">Buy Now</Text>
                </TouchableOpacity>
            </View>
        </View>
    );
};

// --- START: Confirmation Toast Component ---
const ConfirmationToast: React.FC<ToastProps> = ({ visible, message }) => {
    const opacity = useRef(new Animated.Value(0)).current;

    React.useEffect(() => {
        Animated.timing(opacity, {
            toValue: visible ? 1 : 0,
            duration: 300,
            useNativeDriver: true,
        }).start();
    }, [visible, opacity]);

    if (!visible) return null;

    return (
        <Animated.View
            style={[{ opacity }]}
            className="absolute inset-0 items-center justify-center px-4 z-50" 
            pointerEvents="none" 
        >
            <View className="items-center justify-center bg-white rounded-lg p-5 shadow-2xl elevation-5 w-64 h-36">
                <View className="bg-[#12BCB4] rounded-full p-4 mb-2">
                    <Ionicons name="checkmark-sharp" size={30} color="white" />
                </View>
                <Text className="text-black text-center text-sm font-semibold mt-1">
                    {message}
                </Text>
            </View>
        </Animated.View>
    );
};
// --- END: Confirmation Toast Component ---

// Wishlist Toast Component 
const WishlistToast: React.FC<any> = ({ visible, message, productName, onViewWishlist }) => {
    const opacity = useRef(new Animated.Value(0)).current;

    React.useEffect(() => {
        Animated.timing(opacity, {
            toValue: visible ? 1 : 0,
            duration: 300,
            useNativeDriver: true,
        }).start();
    }, [visible, opacity]);

    if (!visible) return null;

    return (
        <Animated.View
            style={[{ opacity }]}
            className="absolute inset-0 items-center justify-center px-4 z-50" 
            pointerEvents="box-none"
        >
            <View className="items-center justify-center bg-white rounded-lg p-5 shadow-2xl elevation-5 w-72">
                <View className="bg-red-500 rounded-full p-4 mb-2">
                    <Ionicons name="heart" size={30} color="white" />
                </View>
                
                <Text className="text-black text-center text-sm font-semibold mb-3">
                    {message}
                </Text>
                
                <TouchableOpacity 
                    onPress={onViewWishlist}
                    className="bg-red-500 px-6 py-2 rounded-full"
                >
                    <Text className="text-white text-sm font-semibold">View Wishlist</Text>
                </TouchableOpacity>
            </View>
        </Animated.View>
    );
};


const RemovedWishlistToast: React.FC<any> = ({ visible, productName }) => {
    const opacity = useRef(new Animated.Value(0)).current;

    React.useEffect(() => {
        Animated.timing(opacity, {
            toValue: visible ? 1 : 0,
            duration: 300,
            useNativeDriver: true,
        }).start();
    }, [visible, opacity]);

    if (!visible) return null;

    return (
        <Animated.View
            style={[{ opacity }]}
            className="absolute inset-0 items-center justify-center px-4 z-50"
            pointerEvents="none"
        >
            <View className="items-center justify-center bg-white rounded-lg p-5 shadow-2xl elevation-5 w-72">
                <View className="bg-gray-400 rounded-full p-4 mb-2">
                    <Ionicons name="heart-dislike" size={30} color="white" />
                </View>

                <Text className="text-black text-center text-sm font-semibold mb-1">
                    Removed from wishlist
                </Text>
                <Text className="text-gray-500 text-center text-xs">
                    {productName}
                </Text>
            </View>
        </Animated.View>
    );
};


// --- START: QuantityModal Component ---
const QuantityModal: React.FC<QuantityModalProps> = ({
    visible,
    product,
    selectedQuantity,
    setSelectedQuantity,
    onConfirm,
    onClose,
    loading
}) => {
    const handleQuantityChange = (delta: number) => { 
        setSelectedQuantity(prev => Math.max(1, prev + delta));
    };
    
    const MODAL_BOTTOM_PADDING = Platform.select({ ios: 40, android: 20 });

    return (
        <Modal
            animationType="slide"
            transparent={true}
            visible={visible}
            onRequestClose={onClose}
        >
            <TouchableOpacity 
                activeOpacity={1} 
                onPress={onClose}
                className="flex-1 justify-end bg-black/50"
            >
                <View 
                    style={{ paddingBottom: MODAL_BOTTOM_PADDING }} 
                    className="w-full bg-white rounded-t-xl shadow-2xl elevation-5"
                >
                    <View className="flex-row p-4 items-start border-b border-gray-200 w-full">
                        <Image 
                            source={{ uri: product.imageUrl }} 
                            className="w-20 h-20 rounded-lg mr-4" 
                        />
                        <View className="flex-1 justify-center">
                            <Text className="text-sm text-gray-600 mb-1" numberOfLines={1}>
                                {product.name}
                            </Text>
                            <View className="flex-row items-center">
                                <Text className="text-xl font-bold text-red-600 mr-2">
                                    ₱{product.displayPrice}
                                </Text>
                                {product.discount > 0 && (
                                    <Text className="text-xs text-gray-400 line-through">
                                         ₱{product.originalPrice.toLocaleString()}
                                    </Text>
                                )}
                            </View>
                        </View>
                        <TouchableOpacity onPress={onClose} className="p-1 absolute top-3 right-3">
                            <Ionicons name="close" size={24} color="#1a1a1a" />
                        </TouchableOpacity>
                    </View>

                    <View className="w-full px-4 py-4">
                        <View className="flex-row justify-between items-center py-2">
                            <Text className="text-base font-semibold text-[#1a1a1a]">Quantity</Text>
                            <View className="flex-row items-center border border-gray-300 rounded-md">
                                <TouchableOpacity 
                                    className="px-4 py-2 bg-gray-100 rounded-l-md"
                                    onPress={() => handleQuantityChange(-1)}
                                    disabled={selectedQuantity <= 1}
                                >
                                    <Text className="text-lg font-medium text-black">−</Text> 
                                </TouchableOpacity>
                                
                                <Text className="text-base font-semibold text-black px-4">
                                    {selectedQuantity}
                                </Text>
                                
                                <TouchableOpacity 
                                    className="px-4 py-2 bg-gray-100 rounded-r-md"
                                    onPress={() => handleQuantityChange(1)}
                                >
                                    <Text className="text-lg font-medium text-black">+</Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    </View>
                    
                    <TouchableOpacity
                        className={`w-[90%] self-center rounded-lg py-4 mt-4 ${loading ? 'bg-gray-400' : 'bg-[#2E2F2A]'}`} 
                        onPress={onConfirm}
                        disabled={loading}
                    >
                        {loading ? (
                            <ActivityIndicator size="small" color="#FFFFFF" />
                        ) : (
                            <Text className="text-white text-lg font-bold text-center">Add to cart</Text>
                        )}
                    </TouchableOpacity>

                </View>
            </TouchableOpacity>
        </Modal>
    );
};
// --- END: QuantityModal Component ---


export default ProductDetailScreen;