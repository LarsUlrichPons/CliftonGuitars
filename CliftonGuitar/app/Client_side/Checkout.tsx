import { FontAwesome, FontAwesome5, MaterialCommunityIcons, MaterialIcons } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Image,
    Modal,
    ScrollView,
    StatusBar,
    Text,
    TouchableOpacity,
    View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../../lib/supabase';

// START: Interface Definition
interface CartItem {
    id: number; 
    name: string;
    price: number;
    quantity: number;
    image: string;
    selected: boolean;
    cart_item_id?: number; 
}

interface OrderDetails {
    orderNumber: string;
    totalAmount: string;
    paymentMethod: string;
    estimatedDelivery: string;
}
// END: Interface Definition

// START: OrderSuccessModal Component
const OrderSuccessModal = ({ visible, onClose, details }: { visible: boolean, onClose: () => void, details: OrderDetails }) => {
    useEffect(() => {
        if (visible) {
            const timer = setTimeout(() => {
                onClose(); 
            }, 4000); 
            return () => clearTimeout(timer);
        }
    }, [visible, onClose]);

    if (!visible) return null;
    
    return (
        <Modal
            animationType="fade"
            transparent={true}
            visible={visible}
        >
            <View className="flex-1 items-center justify-center bg-gray-600/60 p-6">
                <View className="bg-white rounded-xl w-full max-w-sm p-6">
                    <Text className="text-xl font-extrabold text-gray-800 text-center mb-6">
                        Order Placed Successfully
                    </Text>

                    <Text className="text-sm text-gray-700 mb-2">
                        Your orders have been placed separately for processing.
                    </Text>

                    <View className="bg-gray-100 p-4 rounded-lg mb-4 mt-4">
                        <View className="flex-row justify-between py-0.5">
                            <Text className="text-sm text-gray-600">Order IDs:</Text>
                            <Text className="text-sm font-bold text-gray-800">{details.orderNumber}</Text>
                        </View>
                        
                        <View className="flex-row justify-between py-0.5">
                            <Text className="text-sm text-gray-600">Total Amount:</Text>
                            <Text className="text-sm font-bold text-gray-800">₱{details.totalAmount}</Text>
                        </View>
                        
                        <View className="flex-row justify-between py-0.5">
                            <Text className="text-sm text-gray-600">Payment:</Text>
                            <Text className={`text-sm font-bold ${details.paymentMethod.includes('Paid') ? 'text-green-600' : 'text-orange-600'}`}>
                                {details.paymentMethod}
                            </Text>
                        </View>

                        <View className="flex-row justify-between py-0.5 mt-1">
                            <Text className="text-sm text-gray-600">Estimated Delivery:</Text>
                            <Text className="text-sm font-bold text-gray-800">{details.estimatedDelivery}</Text>
                        </View>
                    </View>
                    
                    <Text className="text-xs text-center text-gray-500 mt-2">
                        Redirecting to home screen shortly...
                    </Text>
                </View>
            </View>
        </Modal>
    );
};
// END: OrderSuccessModal Component


// --- START: Helper Component (RadioButton) ---
interface RadioButtonProps {
    name: string;
    icon?: React.ReactNode;
    isSelected: boolean;
    onPress: () => void;
}

const RadioButton: React.FC<RadioButtonProps> = ({ name, icon, isSelected, onPress }) => (
    <TouchableOpacity
        onPress={onPress}
        className={`flex-row items-center py-3 px-3 rounded-lg border mb-2 ${isSelected ? 'border-[#FFC700] bg-yellow-50' : 'border-gray-200 bg-white'}`}
    >
        {icon && <View className="mr-3">{icon}</View>}
        <Text className="flex-1 text-base text-black font-medium">{name}</Text>
        <MaterialIcons
            name={isSelected ? 'radio-button-checked' : 'radio-button-unchecked'}
            size={22}
            color={isSelected ? '#FFC700' : '#CCCCCC'}
        />
    </TouchableOpacity>
);
// --- END: Helper Component ---


const Checkout = () => {
    const [selectedPayment, setSelectedPayment] = useState('');
    const router = useRouter();
    const isMounted = useRef(true);
    
    const [showOrderSuccess, setShowOrderSuccess] = useState(false); 
    const [placingOrder, setPlacingOrder] = useState(false);
    
    const [recipientName, setRecipientName] = useState("Loading...");
    const [recipientPhone, setRecipientPhone] = useState("");
    const [recipientAddress, setRecipientAddress] = useState("Fetching address...");
    const [loadingAddress, setLoadingAddress] = useState(true);

    const params = useLocalSearchParams();
    const checkoutItems: CartItem[] = params.selectedItems ? JSON.parse(params.selectedItems as string) : [];
    const subtotal = Number(params.subtotal || 0);
    const shippingFee = Number(params.shippingFee || 0);
    const total = Number(params.total || 0);

    const [finalOrderDetails, setFinalOrderDetails] = useState<OrderDetails>({
        orderNumber: '...',
        totalAmount: total.toLocaleString('en-PH'), 
        paymentMethod: 'Cash on Delivery',
        estimatedDelivery: '3-5 Days', 
    });

    useFocusEffect(
        useCallback(() => {
            const fetchUserAddress = async () => {
                setLoadingAddress(true);
                try {
                    const { data: { user } } = await supabase.auth.getUser();
                    if (!user) return;

                    const { data, error } = await supabase
                        .from('customers')
                        .select('first_name, last_name, contact_num, address')
                        .eq('user_id', user.id)
                        .single();

                    if (error) throw error;

                    if (data) {
                        setRecipientName(`${data.first_name} ${data.last_name}`);
                        setRecipientPhone(data.contact_num || "No phone number");
                        setRecipientAddress(data.address || "No address set");
                    }
                } catch (error) {
                    console.log("Error fetching address:", error);
                    setRecipientAddress("Could not load address. Please click Change.");
                } finally {
                    setLoadingAddress(false);
                }
            };
            fetchUserAddress();
        }, [])
    );

    useEffect(() => {
        isMounted.current = true;
        return () => { isMounted.current = false; };
    }, []);

    const safeSetPayment = (payment: string) => {
        if (isMounted.current) setSelectedPayment(payment);
    };

    const handleModalCloseAndNavigate = () => {
        setShowOrderSuccess(false);
        router.replace('/(tabs)/home'); 
    };

    // --- MAIN ORDER LOGIC (UPDATED) ---
    const placeOrder = async () => {
        setPlacingOrder(true);
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) throw new Error("User not authenticated");

            const status = selectedPayment === 'Cash on Delivery' ? 'To Pay' : 'To Ship';
            
            // To display in success modal
            let lastOrderId = '';

            // === 1. Loop through items and create SEPARATE orders ===
            for (const item of checkoutItems) {
                
                // Distribute shipping fee evenly across items to maintain total
                const distributedShipping = shippingFee / checkoutItems.length;
                const itemTotal = (item.price * item.quantity) + distributedShipping;

                // A. Create Order
                const { data: orderData, error: orderError } = await supabase
                    .from('orders')
                    .insert({
                        user_id: user.id,
                        total_amount: itemTotal, 
                        payment_method: selectedPayment,
                        shipping_address: recipientAddress,
                        status: status
                    })
                    .select()
                    .single();

                if (orderError) throw orderError;
                lastOrderId = orderData.id.toString();

                // B. Create Order Item (1-to-1)
                const { error: itemsError } = await supabase
                    .from('order_items')
                    .insert({
                        order_id: orderData.id,
                        product_id: item.id,
                        quantity: item.quantity,
                        price_at_purchase: item.price
                    });

                if (itemsError) throw itemsError;

                // C. Deduct Stock
                const { error: stockError } = await supabase.rpc('decrease_stock' as any, {
                    product_id_input: item.id,
                    quantity_input: item.quantity
                });
                
                if (stockError) console.error("Stock deduction failed for", item.name, stockError);
            }

            // === 2. Clean up Cart ===
            const cartIdsToDelete = checkoutItems
                .map(item => item.cart_item_id)
                .filter(id => id !== undefined && id !== null);

            if (cartIdsToDelete.length > 0) {
                await supabase
                    .from('cart_items')
                    .delete()
                    .in('id', cartIdsToDelete);
            }

            // === 3. Show Success ===
            let statusText = selectedPayment;
            if (selectedPayment === 'Cash on Delivery') {
                statusText = 'To Pay - Cash on Delivery';
            } else if (selectedPayment === 'Gcash') {
                statusText = 'Paid - GCash';
            }

            setFinalOrderDetails({
                orderNumber: checkoutItems.length > 1 ? `Multiple (Latest: #${lastOrderId})` : `#${lastOrderId}`,
                totalAmount: total.toLocaleString('en-PH'), 
                paymentMethod: statusText,
                estimatedDelivery: '3-5 Days', 
            });
            setShowOrderSuccess(true);

        } catch (error: any) {
            console.error("Order failed:", error);
            Alert.alert("Order Failed", "Something went wrong. Please try again.");
        } finally {
            setPlacingOrder(false);
        }
    };

    const handleFinalCheckout = () => {
        if (total === 0) {
            alert('Cart is empty.');
            return;
        }
        
        if (!recipientAddress || recipientAddress === "No address set") {
             alert('Please add a delivery address first.');
             return;
        }

        if (selectedPayment === 'Gcash') {
            router.replace({
                pathname: "/Client_side/PaymentGcash", 
                params: { total: total.toString(),
                          selectedItems: JSON.stringify(checkoutItems)
                 }  
            });
        } else if (selectedPayment === 'Cash on Delivery') {
            placeOrder(); 
        } else {
            alert('Please select a payment method.');
        }
    };
    
    const handleAddressChange = () => {
        router.replace('/Client_side/Address');
    }

    return (
        <SafeAreaView className="flex-1 bg-white">
            <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
            <View className="flex-1 bg-gray-100">
                {/* Header */}
                <View className="bg-white border-b border-gray-200 pt-6 pb-5 px-4 flex-row items-center">
                    <TouchableOpacity className="pr-3" onPress={() => router.back()}>
                        <MaterialCommunityIcons name="chevron-left" size={30} color="#1a1a1a" />
                    </TouchableOpacity>
                    <Text className="text-xl font-bold text-black">Check Out</Text>
                </View>

                {/* Scrollable Items Section */}
                <ScrollView 
                    contentContainerStyle={{ 
                        paddingBottom: 20,
                        flexGrow: 1 
                    }}
                    showsVerticalScrollIndicator={true}
                    className="flex-1"
                >
                    {/* Delivery Address */}
                    <View className="flex-row p-4 bg-white mb-1 items-start">
                        <View className="p-2 mr-4 bg-[#FFC700] rounded-lg self-stretch justify-center">
                            <MaterialIcons name="location-on" size={30} color="#FFFFFF" />
                        </View>

                        <View className="flex-1 pr-3 justify-center">
                            <Text className="text-xs text-gray-500 mb-1 uppercase font-bold tracking-wider">Delivery Address</Text>
                            {loadingAddress ? (
                                <ActivityIndicator size="small" color="#FFC700" />
                            ) : (
                                <>
                                    <Text className="text-sm font-bold text-black mb-0.5">
                                        {recipientName} 
                                        <Text className="font-normal text-gray-600"> | {recipientPhone}</Text>
                                    </Text>
                                    <Text className="text-sm text-gray-700 leading-5">
                                        {recipientAddress}
                                    </Text>
                                </>
                            )}
                        </View>
                        
                        <TouchableOpacity onPress={handleAddressChange} className="justify-center">
                            <Text className="text-blue-600 font-semibold pt-1">Edit</Text>
                        </TouchableOpacity>
                    </View>

                    {/* Product Items */}
                    <View className="mt-1">
                        {checkoutItems.map(item => (
                            <View key={item.id} className="flex-row items-center p-4 bg-white border-b border-gray-100 last:border-b-0">
                                <Image
                                    source={{ uri: item.image }}
                                    className="w-20 h-20 rounded mr-4 bg-gray-100"
                                    resizeMode="cover"
                                />
                                <View className="flex-1">
                                    <Text className="text-base font-semibold text-black mb-1" numberOfLines={2}>
                                        {item.name}
                                    </Text>
                                    <Text className="text-xs text-gray-500">Qty: {item.quantity}</Text>
                                </View>
                                <View className="items-end ml-4">
                                    <Text className="text-base font-bold text-red-600">
                                        ₱{(item.price * item.quantity).toLocaleString('en-PH')}
                                    </Text>
                                </View>
                            </View>
                        ))}
                        <View className="h-1 bg-gray-100" /> 
                    </View>
                </ScrollView>

                {/* Fixed Bottom Section */}
                <View className="bg-white border-t border-gray-200">
                    {/* Payment Methods */}
                    <View className="p-4 bg-white border-b border-gray-100">
                        <Text className="text-base text-gray-800 mb-3 font-bold">Payment Methods</Text>

                        <RadioButton
                            name="Cash on Delivery"
                            isSelected={selectedPayment === 'Cash on Delivery'}
                            onPress={() => safeSetPayment('Cash on Delivery')}
                            icon={<FontAwesome5 name="money-bill-wave" size={20} color="#4CAF50" />}
                        />

                        <RadioButton
                            name="Gcash"
                            isSelected={selectedPayment === 'Gcash'}
                            onPress={() => safeSetPayment('Gcash')}
                            icon={<FontAwesome name="credit-card" size={20} color="#2196F3" />}
                        />
                    </View>

                    {/* Payment Details */}
                    <View className="bg-white pt-4 pb-6 px-5">
                        <Text className="text-sm text-gray-500 mb-2 font-bold uppercase tracking-wider">Payment Summary</Text>
                        <View className="flex-row justify-between py-1">
                            <Text className="text-sm text-gray-600">Subtotal</Text>
                            <Text className="text-sm text-black font-medium">₱{subtotal.toLocaleString('en-PH')}</Text>
                        </View>
                        <View className="flex-row justify-between py-1">
                            <Text className="text-sm text-gray-600">Shipping Fee</Text>
                            <Text className="text-sm text-black font-medium">₱{shippingFee.toLocaleString('en-PH')}</Text>
                        </View>
                        <View className="flex-row justify-between pt-3 mt-2 border-t border-gray-100">
                            <Text className="text-lg font-bold text-black">Total Payment</Text>
                            <Text className="text-xl font-extrabold text-[#FF9500]">₱{total.toLocaleString('en-PH')}</Text>
                        </View>
                        
                        {/* Check Out Button */}
                        <TouchableOpacity 
                            onPress={handleFinalCheckout} 
                            className={`mt-6 p-4 rounded-xl items-center ${
                                total === 0 || selectedPayment === '' || placingOrder 
                                ? 'bg-gray-300' : 'bg-[#2E2F2A]'
                            }`}
                            disabled={total === 0 || selectedPayment === '' || placingOrder}
                        >
                            {placingOrder ? (
                                <ActivityIndicator color="#FFF" />
                            ) : (
                                <Text className="text-white text-lg font-bold">Place Order</Text>
                            )}
                        </TouchableOpacity>
                    </View>
                </View>

                {/* Render the Order Success Modal */}
                <OrderSuccessModal
                    visible={showOrderSuccess}
                    onClose={handleModalCloseAndNavigate}
                    details={finalOrderDetails}
                />
            </View>
        </SafeAreaView>
    );
};

export default Checkout;