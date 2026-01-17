import { Ionicons, MaterialCommunityIcons, FontAwesome, Feather } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';
import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StatusBar,
  TextInput,
  ScrollView,
  Platform,
  Image,
  Modal,
  KeyboardAvoidingView,
  Keyboard,
  ActivityIndicator,
  Alert,
  Animated,
  BackHandler
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { supabase } from '../../lib/supabase';
import { decode } from 'base64-arraybuffer';

interface OrderDetails {
  orderNumber: string;
  totalAmount: string;
  paymentMethod: string;
  estimatedDelivery: string;
}

interface CartItem {
    id: number; 
    name: string;
    price: number;
    quantity: number;
    image: string;
    cart_item_id?: number; 
}

// OrderSuccessModal Component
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
    <Modal animationType="fade" transparent={true} visible={visible}>
      <View className="flex-1 items-center justify-center bg-gray-600/60 p-6">
        <View className="bg-white rounded-xl shadow-2xl w-full max-w-sm p-6">
          <Text className="text-xl font-extrabold text-gray-800 text-center mb-6">Payment Submitted!</Text>
          <Text className="text-sm text-gray-700 mb-2 text-center">Your payment proof has been received.</Text>
          <Text className="text-sm text-gray-700 mb-6 text-center">We will verify your transaction and ship your order shortly.</Text>
          <View className="bg-gray-100 p-4 rounded-lg mb-4">
            <View className="flex-row justify-between py-0.5">
              <Text className="text-sm text-gray-600">Order Number:</Text>
              <Text className="text-sm font-bold text-gray-800">{details.orderNumber}</Text>
            </View>
            <View className="flex-row justify-between py-0.5">
              <Text className="text-sm text-gray-600">Total Amount:</Text>
              <Text className="text-sm font-bold text-gray-800">₱{details.totalAmount}</Text>
            </View>
            <View className="flex-row justify-between py-0.5">
              <Text className="text-sm text-gray-600">Method:</Text>
              <Text className="text-sm font-bold text-blue-600">GCash</Text>
            </View>
          </View>
          <TouchableOpacity onPress={onClose} className="bg-green-500 py-3 rounded-xl mt-2">
             <Text className="text-white font-bold text-center text-base">Done</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

// Back Confirmation Modal Component
const BackConfirmationModal = ({ visible, onCancel, onConfirm }: { 
  visible: boolean; 
  onCancel: () => void; 
  onConfirm: () => void; 
}) => {
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }).start();
    } else {
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }).start();
    }
  }, [visible, fadeAnim]);

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={onCancel}
    >
      <View className="flex-1 justify-center items-center bg-black/50">
        <Animated.View 
          style={{ 
            opacity: fadeAnim,
            transform: [{
              scale: fadeAnim.interpolate({
                inputRange: [0, 1],
                outputRange: [0.8, 1],
              })
            }]
          }}
          className="bg-white rounded-2xl p-6 mx-4 w-80 shadow-lg"
        >
          <View className="items-center mb-4">
            <View className="w-12 h-12 bg-yellow-100 rounded-full items-center justify-center mb-3">
              <Feather name="alert-triangle" size={24} color="#F59E0B" />
            </View>
            <Text className="text-xl font-bold text-gray-800 text-center">
              Cancel Payment?
            </Text>
          </View>

          <View className="items-center mb-6">
            <Text className="text-base text-gray-600 text-center leading-6">
              Are you sure you want to cancel this payment?{'\n\n'}
              You will be returned to the checkout page.
            </Text>
          </View>

          <View className="flex-row space-x-3 gap-3">
            <TouchableOpacity
              onPress={onCancel}
              className="flex-1 bg-gray-300 py-3 rounded-xl"
            >
              <Text className="text-gray-800 text-center font-bold text-base">
                Continue
              </Text>
            </TouchableOpacity>
            
            <TouchableOpacity
              onPress={onConfirm}
              className="flex-1 bg-red-500 py-3 rounded-xl"
            >
              <Text className="text-white text-center font-bold text-base">
                Cancel
              </Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
};

const PaymentGcash = () => {
  const router = useRouter();
  const params = useLocalSearchParams();
  
  const [referenceNumber, setReferenceNumber] = useState('');
  const [gcashNumber, setGcashNumber] = useState('');
  const [paymentScreenshot, setPaymentScreenshot] = useState<string | null>(null);
  const [base64Image, setBase64Image] = useState<string | null>(null);
  const [showOrderSuccess, setShowOrderSuccess] = useState(false);
  const [showBackModal, setShowBackModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  
  const totalAmount = Number(params.total || 0);
  const amountDueDisplay = totalAmount.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  
  // PARSE ITEMS Passed from Checkout
  const checkoutItems: CartItem[] = params.selectedItems ? JSON.parse(params.selectedItems as string) : [];

  const merchantGcashNumber = '0917 123 4567';
  const merchantGcashName = 'Charlie Kirk';
  const HEADER_TOP_PADDING = Platform.OS === 'android' ? (StatusBar.currentHeight || 50) + 10 : 60;
  
  const isRefExact = referenceNumber.length === 12; 
  const isGcashValid = gcashNumber.length === 11 && gcashNumber.startsWith('09');
  const hasScreenshot = paymentScreenshot !== null;

  const isFormValid = isRefExact && isGcashValid && hasScreenshot && totalAmount > 0;

  const [finalOrderDetails, setFinalOrderDetails] = useState<OrderDetails>({
    orderNumber: '...', 
    totalAmount: amountDueDisplay, 
    paymentMethod: 'GCash',
    estimatedDelivery: '3-5 Days', 
  });

  // Back Handler Effect - ALWAYS show confirmation
  useEffect(() => {
    const onBackPress = () => {
      showBackConfirmation();
      return true; // Always prevent default back behavior
    };

    const backHandler = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => backHandler.remove();
  }, []);

  // Back Confirmation Functions
  const showBackConfirmation = () => {
    setShowBackModal(true);
  };

  const hideBackModal = () => {
    setShowBackModal(false);
  };

  const confirmBack = () => {
    hideBackModal();
    router.back();
  };

  const handleBack = () => {
    showBackConfirmation();
  };

  const handleUploadScreenshot = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission', 'Camera roll permission is required.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images, 
        allowsEditing: false,
        quality: 0.5, 
        base64: true, 
      });
      if (!result.canceled && result.assets[0]) {
        setPaymentScreenshot(result.assets[0].uri);
        setBase64Image(result.assets[0].base64 || null);
      }
    } catch (error) {
      console.error('Error picking image:', error);
    }
  };

  const handleRemoveScreenshot = () => {
    setPaymentScreenshot(null);
    setBase64Image(null);
  };

  const uploadProof = async (userId: string) => {
      if (!base64Image) return null;
      try {
          const fileName = `${userId}/${Date.now()}_receipt.jpg`;
          const cleanBase64 = base64Image.includes('base64,') ? base64Image.split('base64,')[1] : base64Image;
          const { error } = await supabase.storage.from('receipts').upload(fileName, decode(cleanBase64), { contentType: 'image/jpeg' });
          if (error) throw error;
          const { data } = supabase.storage.from('receipts').getPublicUrl(fileName);
          return data.publicUrl;
      } catch (err: any) {
          console.error("Upload Process Failed:", err.message);
          return null;
      }
  };
  
  const handleSubmitPayment = async () => {
    Keyboard.dismiss();

    if (!isFormValid) {
      if (!isRefExact) alert("Reference number must be exactly 12 digits.");
      else if (!isGcashValid) alert("GCash number must be 11 digits and start with 09.");
      else if (!hasScreenshot) alert("Please upload a payment screenshot.");
      return;
    }
    
    // Safety check
    if (checkoutItems.length === 0) {
        alert("No items to process. Please try checking out again.");
        return;
    }

    setSubmitting(true);
    try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) throw new Error("User not logged in");

        const { data: userData } = await supabase
            .from('customers')
            .select('address')
            .eq('user_id', user.id)
            .single();
        
        const userAddress = userData?.address || "Address not found";
        const proofUrl = await uploadProof(user.id);
        
        if (!proofUrl) throw new Error("Failed to upload payment screenshot. Please try again.");

        // 1. Create Order
        const { data: orderData, error: orderError } = await supabase
            .from('orders')
            .insert({
                user_id: user.id,
                total_amount: totalAmount,
                payment_method: 'Gcash', 
                shipping_address: userAddress,
                status: 'To Pay', 
                payment_proof_url: proofUrl, 
                payment_ref_no: referenceNumber, 
                payment_phone_no: gcashNumber,  
            })
            .select()
            .single();

        if (orderError) throw orderError;

        // 2. Create Order Items (Using Passed Items)
        const orderItemsData = checkoutItems.map((item: any) => ({
            order_id: orderData.id,
            product_id: item.id,
            quantity: item.quantity,
            price_at_purchase: item.price 
        }));

        const { error: itemsError } = await supabase.from('order_items').insert(orderItemsData);
        if (itemsError) throw itemsError;

        // 3. Deduct Stock
        for (const item of orderItemsData) {
            await supabase.rpc('decrease_stock', {
                product_id_input: item.product_id,
                quantity_input: item.quantity
            });
        }

        // 4. Clear Cart (Only the ones we bought)
        const cartIds = checkoutItems
            .map(c => c.cart_item_id)
            .filter(id => id !== undefined && id !== null);
            
        if (cartIds.length > 0) {
            await supabase.from('cart_items').delete().in('id', cartIds);
        }

        setFinalOrderDetails({
            orderNumber: `#${orderData.id}`,
            totalAmount: totalAmount.toLocaleString('en-PH'),
            paymentMethod: 'GCash',
            estimatedDelivery: '3-5 Days'
        });
        setShowOrderSuccess(true);

    } catch (error: any) {
        console.error("Payment Error:", error);
        Alert.alert("Payment Failed", error.message || "An unknown error occurred.");
    } finally {
        setSubmitting(false);
    }
  };
  
  const handleModalCloseAndNavigate = () => {
      setShowOrderSuccess(false);
      router.replace('/(tabs)/home');
  };

  return (
    <SafeAreaView className="flex-1 bg-white">
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
      <View className="flex-1 bg-gray-100">
        
        {/* HEADER */}
        <View style={{ paddingTop: HEADER_TOP_PADDING }} className="flex-row items-center justify-center bg-white px-4 py-4 border-b border-gray-200 shadow-md">
          <TouchableOpacity onPress={handleBack} className="absolute left-4 p-2 pt-8">
            <MaterialCommunityIcons name="chevron-left" size={30} color="#1a1a1a" />
          </TouchableOpacity>
          <Text className="text-xl font-bold text-black">Gcash Payment</Text>
        </View>
        
        <KeyboardAvoidingView 
          behavior={Platform.OS === "ios" ? "padding" : undefined} 
          style={{ flex: 1 }} 
          keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 0}
        >
          <ScrollView 
            className="flex-1" 
            contentContainerStyle={{ 
              flexGrow: 1, 
              paddingBottom: 120 
            }} 
            keyboardShouldPersistTaps="handled" 
            showsVerticalScrollIndicator={false}
          >
            <View className="bg-white p-4 my-3 mx-4 rounded-lg shadow-sm border border-gray-100">
              <Text className="text-sm font-semibold text-gray-600 mb-1">Total Amount Due</Text>
              <Text className="text-3xl font-extrabold text-red-600">₱ {amountDueDisplay}</Text>
            </View>

            <View className="bg-white p-4 mx-4 rounded-lg shadow-sm mb-4">
              <Text className="text-base font-bold text-black mb-3">1. Scan to Pay</Text>
              <View className="w-full items-center mb-4">
                  <View className="w-48 h-48 bg-blue-100 items-center justify-center border-2 border-green-500 rounded-md">
                      <Image source={require('@/assets/images/qrcode.jpg')} className='size-full'/>
                  </View>
              </View>
              <Text className="text-sm text-center text-gray-700 mb-4">Send exactly <Text className="font-bold">₱{amountDueDisplay}</Text> to the Gcash number below:</Text>
              <View className="flex-col justify-center items-center p-3 bg-green-50 rounded-lg mb-4">
                <Text className="text-lg font-bold text-green-700">{merchantGcashName}</Text>
                <Text className="text-lg font-bold text-green-700">{merchantGcashNumber}</Text>
              </View>

              <Text className="text-base font-bold text-black mb-3">2. Submit Proof</Text>
              
              <View className="mb-4">
                <Text className="text-sm font-medium text-gray-700 mb-2">Gcash Reference No. <Text className="text-red-500">*</Text></Text>
                <TextInput className={`border p-4 rounded-lg text-base h-14 ${referenceNumber.length > 0 && !isRefExact ? 'border-red-300 bg-red-50' : 'border-gray-300 bg-gray-50'}`} placeholder="Enter 12-digit reference number" keyboardType="numeric" maxLength={12} value={referenceNumber} onChangeText={setReferenceNumber} />
                {referenceNumber.length > 0 && !isRefExact && (<Text className="text-xs text-red-500 mt-1">Must be exactly 12 digits</Text>)}
              </View>

              <View className="mb-4">
                <Text className="text-sm font-medium text-gray-700 mb-2">Your Gcash Number <Text className="text-red-500">*</Text></Text>
                <TextInput className={`border p-4 rounded-lg text-base h-14 ${gcashNumber.length > 0 && !isGcashValid ? 'border-red-300 bg-red-50' : 'border-gray-300 bg-gray-50'}`} placeholder="09xx xxxx xxx" keyboardType="numeric" maxLength={11} value={gcashNumber} onChangeText={setGcashNumber} />
                 {gcashNumber.length > 0 && !isGcashValid && (<Text className="text-xs text-red-500 mt-1">Must be 11 digits and start with 09</Text>)}
              </View>

              <View className="mb-4">
                <Text className="text-sm font-medium text-gray-700 mb-2">Payment Screenshot <Text className="text-red-500">*</Text></Text>
                {paymentScreenshot ? (
                  <View className="relative">
                    <Image source={{ uri: paymentScreenshot }} className="w-full rounded-lg border-2 border-green-500 h-[300px]" resizeMode="contain" />
                    <TouchableOpacity onPress={handleRemoveScreenshot} className="absolute top-2 right-2 bg-red-500 rounded-full p-2"><MaterialCommunityIcons name="close" size={20} color="white" /></TouchableOpacity>
                    <Text className="text-xs text-gray-500 mt-2 text-center">Full screenshot uploaded successfully</Text>
                  </View>
                ) : (
                  <TouchableOpacity onPress={handleUploadScreenshot} className="border-2 border-dashed border-gray-300 rounded-lg p-6 items-center justify-center h-32 bg-gray-50">
                    <MaterialCommunityIcons name="camera-plus" size={32} color="#9CA3AF" />
                    <Text className="text-gray-500 text-sm mt-2 text-center">Tap to upload screenshot</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
            <View className="h-8" /> 
          </ScrollView>
        </KeyboardAvoidingView>
        
        <View className="absolute inset-x-0 bottom-0 bg-white border-t border-gray-200 p-4">
          <TouchableOpacity onPress={handleSubmitPayment} disabled={!isFormValid || submitting} className={`p-4 rounded-lg items-center ${isFormValid && !submitting ? 'bg-green-500' : 'bg-gray-400'}`}>
             {submitting ? (<ActivityIndicator color="#FFF" />) : (<Text className="text-white text-lg font-bold">{isFormValid ? 'Submit Payment' : 'Complete All Fields'}</Text>)}
          </TouchableOpacity>
        </View>
      </View>

      {/* Modals */}
      <OrderSuccessModal visible={showOrderSuccess} onClose={handleModalCloseAndNavigate} details={finalOrderDetails} />
      <BackConfirmationModal 
        visible={showBackModal} 
        onCancel={hideBackModal} 
        onConfirm={confirmBack} 
      />
    </SafeAreaView>
  );
};

export default PaymentGcash;