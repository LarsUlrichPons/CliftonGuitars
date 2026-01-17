import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useState, useRef, useEffect, useCallback } from "react";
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
    ActivityIndicator,
    RefreshControl
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { supabase } from "../../lib/supabase";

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
    loading?: boolean;
    stock: number; 
}

interface ToastProps {
    visible: boolean;
    message: string;
    productName: string;
}

// Updated Interface for Ratings
interface Rating {
    id: number;
    rating: number;
    review: string;
    created_at: string;
    user_id: string;
    // Join with customers table
    customers: {
        first_name: string | null;
        last_name: string | null;
        avatar_url: string | null;
    } | null;
}

const resolveParamToString = (param: string | string[] | null | undefined, defaultValue: string): string => {
    if (Array.isArray(param)) {
        return param[0] || defaultValue;
    }
    return param?.toString() || defaultValue;
};

const ProductDetailScreen = () => {
    const router = useRouter(); 
    const params = useLocalSearchParams();

    const [showModal, setShowModal] = useState(false);
    const [selectedQuantity, setSelectedQuantity] = useState(1);
    const [showConfirmation, setShowConfirmation] = useState(false);
    const [isInWishlist, setIsInWishlist] = useState(false);
    const [showWishlistToast, setShowWishlistToast] = useState(false);
    const [showWishRemovedToast, setShowRemovedToast] = useState(false);
    const [addingToCart, setAddingToCart] = useState(false); 
    
    // NEW: Stock & Ratings State
    const [currentStock, setCurrentStock] = useState<number>(0);
    const [ratings, setRatings] = useState<Rating[]>([]);
    const [averageRating, setAverageRating] = useState<number>(0);
    const [totalRatings, setTotalRatings] = useState<number>(0);
    const [loadingReviews, setLoadingReviews] = useState(true);

    // NEW: Wishlist loading state to prevent spam
    const [wishlistLoading, setWishlistLoading] = useState(false);

    // 2. Add Refreshing State
    const [refreshing, setRefreshing] = useState(false);

    const rawPrice = Number(resolveParamToString(params.price, "0").replace(/[^0-9.]/g, ''));
    const discount = Number(resolveParamToString(params.discount, "0"));
    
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

    // 3. Create a reusable fetch function
    const fetchProductData = useCallback(async () => {
        const productId = parseInt(product.id);
        if (!productId) return;

        // Fetch Stock from Inventory
        const fetchStock = async () => {
            const { data } = await supabase
                .from('inventory')
                .select('stock_quantity')
                .eq('product_id', productId)
                .single();
            
            if (data) {
                setCurrentStock(data.stock_quantity || 0);
            }
        };

        // Check wishlist
        const checkWishlistStatus = async () => {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) {
                setIsInWishlist(false);
                return;
            }

            const { data } = await supabase
                .from('wishlist')
                .select('id')
                .eq('user_id', user.id)
                .eq('product_id', productId)
                .maybeSingle();

            setIsInWishlist(!!data); 
        };

        // Fetch Ratings from 'product_ratings' and join with 'customers'
        const fetchRatings = async () => {
            // Only show loader if we are NOT refreshing (optional, depends on preference)
            // Here we let it load to show updates
            setLoadingReviews(true);
            
            const { data, error } = await supabase
                .from('product_ratings')
                .select(`
                    id, 
                    rating, 
                    review, 
                    created_at, 
                    user_id,
                    customers ( first_name, last_name, avatar_url )
                `)
                .eq('product_id', productId)
                .order('created_at', { ascending: false });

            if (error) {
                console.error("Error fetching ratings:", error);
            } else if (data) {
                setRatings(data as any);
                
                if (data.length > 0) {
                    const total = data.reduce((sum, item) => sum + item.rating, 0);
                    setAverageRating(total / data.length);
                    setTotalRatings(data.length);
                } else {
                    setAverageRating(0);
                    setTotalRatings(0);
                }
            }
            setLoadingReviews(false);
        };

        // Run all concurrently
        await Promise.all([fetchStock(), checkWishlistStatus(), fetchRatings()]);
    }, [product.id]);

    // 1. Initial Load
    useEffect(() => {
        fetchProductData();
    }, [fetchProductData]);

    // 4. Create onRefresh Handler
    const onRefresh = useCallback(async () => {
        setRefreshing(true);
        await fetchProductData();
        setRefreshing(false);
    }, [fetchProductData]);

    const handleBack = () => router.back();

    const handleAddToCart = () => {
        if (currentStock <= 0) {
            Alert.alert("Out of Stock", "This item is currently unavailable.");
            return;
        }
        setShowModal(true);
    };

    const finalizeAddToCart = async () => {
        if (selectedQuantity > currentStock) {
            Alert.alert("Insufficient Stock", `Only ${currentStock} items available.`);
            return;
        }

        setAddingToCart(true);

        try {
            const { data: { user } } = await supabase.auth.getUser();
            
            if (!user) {
                setAddingToCart(false);
                setShowModal(false);
                Alert.alert("Login Required", "Please log in to add items to your cart.", [
                    { text: "Login", onPress: () => router.push('/Client_side/login') },
                    { text: "Cancel" }
                ]);
                return;
            }

            const productId = parseInt(product.id);

            const { data: existingItem, error: fetchError } = await supabase
                .from('cart_items')
                .select('id, quantity')
                .eq('user_id', user.id)
                .eq('product_id', productId)
                .maybeSingle();

            if (fetchError) throw fetchError;

            if (existingItem) {
                const currentQty = existingItem.quantity || 0;
                const newTotal = currentQty + selectedQuantity;
                
                if (newTotal > currentStock) {
                    throw new Error(`You already have ${currentQty} in cart. Only ${currentStock} available total.`);
                }

                const { error } = await supabase
                    .from('cart_items')
                    .update({ quantity: newTotal })
                    .eq('id', existingItem.id);
                if (error) throw error;
            } else {
                const { error } = await supabase
                    .from('cart_items')
                    .insert({
                        user_id: user.id,
                        product_id: productId,
                        quantity: selectedQuantity
                    });
                if (error) throw error;
            }

            setShowModal(false);
            setShowConfirmation(true);
            setTimeout(() => setShowConfirmation(false), 3000);
            setSelectedQuantity(1);
            

        } catch (error: any) {
            Alert.alert("Error", error.message);
        } finally {
            setAddingToCart(false);
        }
    };

    const handleBuyNow = async () => {
        if (currentStock <= 0) {
            Alert.alert("Out of Stock", "This item is currently unavailable.");
            return;
        }

        const itemForCheckout = [{
            id: parseInt(product.id),
            name: product.name,
            price: product.price,
            quantity: 1, 
            image: product.imageUrl,
            cart_item_id: null 
        }];
        
        const subtotal = itemForCheckout[0].price * itemForCheckout[0].quantity;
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
    
    const handleNavigateToCart = () => {
        router.push('/(tabs)/cart');
    };

   const handleWishlistToggle = async () => {
        // Prevent spam clicking
        if (wishlistLoading) return;
        
        try {
            setWishlistLoading(true);
            const { data: { user } } = await supabase.auth.getUser();
            
            if (!user) {
                setWishlistLoading(false);
                Alert.alert("Login Required", "Please log in to add items to your wishlist.", [
                    { text: "Login", onPress: () => router.push('/Client_side/login') },
                    { text: "Cancel" }
                ]);
                return;
            }

            const productId = parseInt(product.id);

            if (isInWishlist) {
                const { error } = await supabase
                    .from('wishlist')
                    .delete()
                    .eq('user_id', user.id)
                    .eq('product_id', productId);

                if (error) throw error;

                setIsInWishlist(false);
                setShowRemovedToast(true);
                setTimeout(() => setShowRemovedToast(false), 3000);
            } else {
                const { error } = await supabase
                    .from('wishlist')
                    .insert({
                        user_id: user.id,
                        product_id: productId
                    });

                if (error) throw error;

                setIsInWishlist(true);
                setShowWishlistToast(true);
                setTimeout(() => setShowWishlistToast(false), 3000);
            }
        } catch (error: any) {
            Alert.alert("Error", error.message || "Failed to update wishlist");
        } finally {
            setWishlistLoading(false);
        }
    };

    const handleNavigateToWishlist = () => {
        router.push('/Client_side/Wishlist');
    };
    
    const renderStars = (rating: number, size: number = 14) => {
        const stars = [];
        for (let i = 1; i <= 5; i++) {
            stars.push(
                <MaterialCommunityIcons 
                    key={i} 
                    name={i <= rating ? "star" : "star-outline"} 
                    size={size} 
                    color="#FFD700" 
                />
            );
        }
        return stars;
    };
    
    const HEADER_TOP_PADDING = Platform.OS === "android" ? (StatusBar.currentHeight || 40) + 10 : 50;

    return (
        <View className="flex-1 bg-white">
            <StatusBar
                barStyle="dark-content"
                backgroundColor={Platform.OS === "android" ? "#FFFFFF" : "transparent"}
            />

            {/* HEADER */}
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

            {/* CONTENT */}
            <ScrollView 
                contentContainerStyle={{ paddingBottom: 100 }} 
                className="flex-1"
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
                {/* PRODUCT IMAGE */}
                <View className="w-full h-[300px] bg-white justify-center items-center relative">
                    <Image
                        source={{ uri: product.imageUrl }}
                        className="w-[95%] h-[95%]"
                        resizeMode="contain"
                    />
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
                            {/* Price */}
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
                            
                            {/* Stock */}
                            <Text className={`text-xs font-bold mt-1 ${currentStock > 0 ? 'text-green-600' : 'text-red-500'}`}>
                                {currentStock > 0 ? `${currentStock} items left` : 'Out of Stock'}
                            </Text>

                            {/* Rating */}
                            <View className="flex-row items-center mt-2">
                                <View className="flex-row">{renderStars(Math.round(averageRating), 16)}</View>
                                <Text className="text-xs text-gray-500 ml-2">({totalRatings} Ratings)</Text>
                            </View>
                        </View>
                        <TouchableOpacity 
                            className="absolute right-0 top-0 p-1"
                            onPress={handleWishlistToggle}
                            disabled={wishlistLoading}
                        >
                            {wishlistLoading ? (
                                <ActivityIndicator size="small" color="#EF4444" />
                            ) : (
                                <Ionicons 
                                    name={isInWishlist ? "heart" : "heart-outline"} 
                                    size={35} 
                                    color={isInWishlist ? "#EF4444" : "#1a1a1a"} 
                                />
                            )}
                        </TouchableOpacity>
                    </View>
                    
                    <Text className="text-sm leading-5 text-gray-600 mt-2">
                        {product.description}
                    </Text>
                </View>
                
                {/* RATINGS & REVIEWS SECTION */}
                <View className="bg-white p-4 mx-4 mt-4 rounded-lg shadow-md elevation-2">
                    <Text className="text-lg font-bold text-gray-900 mb-4">Ratings & Reviews</Text>
                    
                    {loadingReviews ? (
                         <ActivityIndicator size="small" color="#000" />
                    ) : ratings.length === 0 ? (
                        <Text className="text-gray-500 text-sm italic">No reviews yet.</Text>
                    ) : (
                        ratings.map((review) => (
                            <View key={review.id} className="mb-4 border-b border-gray-100 pb-3 last:border-b-0">
                                <View className="flex-row items-center mb-1">
                                    {/* User Avatar */}
                                    <View className="w-8 h-8 bg-gray-200 rounded-full items-center justify-center mr-2 overflow-hidden">
                                        {review.customers?.avatar_url ? (
                                            <Image source={{ uri: review.customers.avatar_url }} className="w-full h-full" />
                                        ) : (
                                            <Text className="font-bold text-gray-500 text-xs">
                                                {review.customers?.first_name?.[0] || "?"}
                                            </Text>
                                        )}
                                    </View>
                                    
                                    <View>
                                        <Text className="text-sm font-bold text-gray-800">
                                            {review.customers?.first_name || "User"} {review.customers?.last_name ? review.customers.last_name[0] + '.' : ""}
                                        </Text>
                                        <View className="flex-row">
                                            {renderStars(review.rating, 12)}
                                        </View>
                                    </View>
                                    <Text className="text-xs text-gray-400 ml-auto">
                                        {new Date(review.created_at).toLocaleDateString()}
                                    </Text>
                                </View>
                                <Text className="text-sm text-gray-600 mt-1 leading-5">
                                    {review.review}
                                </Text>
                            </View>
                        ))
                    )}
                </View>

            </ScrollView>

            {/* Quantity Modal */}
            <QuantityModal
                visible={showModal}
                product={product}
                selectedQuantity={selectedQuantity}
                setSelectedQuantity={setSelectedQuantity}
                onConfirm={finalizeAddToCart}
                loading={addingToCart}
                stock={currentStock}
                onClose={() => {
                    setShowModal(false);
                    setSelectedQuantity(1); 
                }}
            />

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

            {/* Buttons */}
            <View className="flex-row justify-between absolute bottom-[50px] left-4 right-4">
                <TouchableOpacity
                    className={`flex-1 flex-row items-center justify-center rounded-lg py-3 mr-2 border border-gray-300 ${currentStock > 0 ? 'bg-gray-100' : 'bg-gray-200 opacity-50'}`}
                    onPress={handleAddToCart}
                    disabled={currentStock <= 0}
                >
                    <Ionicons name="add" size={18} color="#000" />
                    <Text className="text-base font-bold text-black ml-1">
                        {currentStock > 0 ? "Add to Cart" : "Sold Out"}
                    </Text>
                </TouchableOpacity>

                <TouchableOpacity 
                    className={`flex-1 flex-row items-center justify-center rounded-lg py-3 ml-2 ${currentStock > 0 ? 'bg-[#FF9500]' : 'bg-gray-400 opacity-50'}`}
                    onPress={handleBuyNow}
                    disabled={currentStock <= 0} 
                >
                    <Ionicons name="bag-handle-outline" size={18} color="#fff" />
                    <Text className="text-base font-bold text-white ml-1">Buy Now</Text>
                </TouchableOpacity>
            </View>
        </View>
    );
};

// ... Toasts and Modals ...
const ConfirmationToast: React.FC<ToastProps> = ({ visible, message }) => {
    const opacity = useRef(new Animated.Value(0)).current;
    useEffect(() => {
        Animated.timing(opacity, { toValue: visible ? 1 : 0, duration: 300, useNativeDriver: true }).start();
    }, [visible]);
    if (!visible) return null;
    return (
        <Animated.View style={[{ opacity }]} className="absolute inset-0 items-center justify-center px-4 z-50" pointerEvents="none">
            <View className="items-center justify-center bg-white rounded-lg p-5 shadow-2xl elevation-5 w-64 h-36">
                <View className="bg-[#12BCB4] rounded-full p-4 mb-2"><Ionicons name="checkmark-sharp" size={30} color="white" /></View>
                <Text className="text-black text-center text-sm font-semibold mt-1">{message}</Text>
            </View>
        </Animated.View>
    );
};

const WishlistToast: React.FC<any> = ({ visible, message, onViewWishlist }) => {
    const opacity = useRef(new Animated.Value(0)).current;
    useEffect(() => {
        Animated.timing(opacity, { toValue: visible ? 1 : 0, duration: 300, useNativeDriver: true }).start();
    }, [visible]);
    if (!visible) return null;
    return (
        <Animated.View style={[{ opacity }]} className="absolute inset-0 items-center justify-center px-4 z-50" pointerEvents="box-none">
            <View className="items-center justify-center bg-white rounded-lg p-5 shadow-2xl elevation-5 w-72">
                <View className="bg-red-500 rounded-full p-4 mb-2"><Ionicons name="heart" size={30} color="white" /></View>
                <Text className="text-black text-center text-sm font-semibold mb-3">{message}</Text>
                <TouchableOpacity onPress={onViewWishlist} className="bg-red-500 px-6 py-2 rounded-full"><Text className="text-white text-sm font-semibold">View Wishlist</Text></TouchableOpacity>
            </View>
        </Animated.View>
    );
};

const RemovedWishlistToast: React.FC<any> = ({ visible, productName }) => {
    const opacity = useRef(new Animated.Value(0)).current;
    useEffect(() => {
        Animated.timing(opacity, { toValue: visible ? 1 : 0, duration: 300, useNativeDriver: true }).start();
    }, [visible]);
    if (!visible) return null;
    return (
        <Animated.View style={[{ opacity }]} className="absolute inset-0 items-center justify-center px-4 z-50" pointerEvents="none">
            <View className="items-center justify-center bg-white rounded-lg p-5 shadow-2xl elevation-5 w-72">
                <View className="bg-gray-400 rounded-full p-4 mb-2"><Ionicons name="heart-dislike" size={30} color="white" /></View>
                <Text className="text-black text-center text-sm font-semibold mb-1">Removed from wishlist</Text>
                <Text className="text-gray-500 text-center text-xs">{productName}</Text>
            </View>
        </Animated.View>
    );
};

const QuantityModal: React.FC<QuantityModalProps> = ({
    visible, product, selectedQuantity, setSelectedQuantity, onConfirm, onClose, loading, stock
}) => {
    const handleQuantityChange = (delta: number) => { 
        setSelectedQuantity(prev => {
            const newVal = prev + delta;
            if (newVal > stock) return prev;
            if (newVal < 1) return 1;
            return newVal;
        });
    };
    const MODAL_BOTTOM_PADDING = Platform.select({ ios: 40, android: 20 });

    return (
        <Modal animationType="slide" transparent={true} visible={visible} onRequestClose={onClose}>
            <TouchableOpacity activeOpacity={1} onPress={onClose} className="flex-1 justify-end bg-black/50">
                <View style={{ paddingBottom: MODAL_BOTTOM_PADDING }} className="w-full bg-white rounded-t-xl shadow-2xl elevation-5">
                    <View className="flex-row p-4 items-start border-b border-gray-200 w-full">
                        <Image source={{ uri: product.imageUrl }} className="w-20 h-20 rounded-lg mr-4" />
                        <View className="flex-1 justify-center">
                            <Text className="text-sm text-gray-600 mb-1" numberOfLines={1}>{product.name}</Text>
                            <View className="flex-row items-center">
                                <Text className="text-xl font-bold text-red-600 mr-2">₱{product.displayPrice}</Text>
                                <Text className="text-xs text-gray-500 ml-auto">Max: {stock}</Text>
                            </View>
                        </View>
                        <TouchableOpacity onPress={onClose} className="p-1 absolute top-3 right-3"><Ionicons name="close" size={24} color="#1a1a1a" /></TouchableOpacity>
                    </View>
                    <View className="w-full px-4 py-4">
                        <View className="flex-row justify-between items-center py-2">
                            <Text className="text-base font-semibold text-[#1a1a1a]">Quantity</Text>
                            <View className="flex-row items-center border border-gray-300 rounded-md">
                                <TouchableOpacity className="px-4 py-2 bg-gray-100 rounded-l-md" onPress={() => handleQuantityChange(-1)} disabled={selectedQuantity <= 1}><Text className={`text-lg font-medium ${selectedQuantity <= 1 ? 'text-gray-300' : 'text-black'}`}>−</Text></TouchableOpacity>
                                <Text className="text-base font-semibold text-black px-4">{selectedQuantity}</Text>
                                <TouchableOpacity className="px-4 py-2 bg-gray-100 rounded-r-md" onPress={() => handleQuantityChange(1)} disabled={selectedQuantity >= stock}><Text className={`text-lg font-medium ${selectedQuantity >= stock ? 'text-gray-300' : 'text-black'}`}>+</Text></TouchableOpacity>
                            </View>
                        </View>
                        {selectedQuantity >= stock && (<Text className="text-red-500 text-xs text-right mt-1">Max quantity reached</Text>)}
                    </View>
                    <TouchableOpacity className={`w-[90%] self-center rounded-lg py-4 mt-4 ${loading ? 'bg-gray-400' : 'bg-[#2E2F2A]'}`} onPress={onConfirm} disabled={loading}>
                        {loading ? (<ActivityIndicator size="small" color="#FFFFFF" />) : (<Text className="text-white text-lg font-bold text-center">Add to cart</Text>)}
                    </TouchableOpacity>
                </View>
            </TouchableOpacity>
        </Modal>
    );
};

export default ProductDetailScreen;