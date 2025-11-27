import { MaterialCommunityIcons, Feather } from "@expo/vector-icons";
import { useRouter, useLocalSearchParams } from "expo-router";
import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StatusBar,
  ScrollView,
  Platform,
  Image,
  Modal,
  Animated,
  Alert,
  ActivityIndicator,
  TextInput,
  KeyboardAvoidingView
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { supabase } from "../lib/supabase";

const CancelOrder = () => {
  const router = useRouter();
  const params = useLocalSearchParams();
  
  // Get ID from navigation params safely
  const orderId = params.orderId 
    ? parseInt(Array.isArray(params.orderId) ? params.orderId[0] : params.orderId) 
    : 0;

  const [loading, setLoading] = useState(true);
  const [orderDetails, setOrderDetails] = useState<any>(null);
  
  const [selectedReason, setSelectedReason] = useState<string>("");
  const [additionalComments, setAdditionalComments] = useState(""); 
  const [isConfirmed, setIsConfirmed] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [showSuccessPopup, setShowSuccessPopup] = useState(false);
  const [fadeAnim] = useState(new Animated.Value(0));
  const [submitting, setSubmitting] = useState(false);

  const HEADER_TOP_PADDING =
    Platform.OS === "android" ? (StatusBar.currentHeight || 50) + 10 : 60;

  const cancellationReasons = [
    "Ordered by mistake",
    "Changed my mind",
    "Found a Better Price",
    "Item too expensive",
    "Delivery takes too long",
    "Duplicate order",
    "Other reason"
  ];

  // --- FETCH ORDER DETAILS FROM SUPABASE ---
  useEffect(() => {
    const fetchOrderData = async () => {
      if (!orderId) {
        setLoading(false);
        return;
      }

      try {
        const { data, error } = await supabase
          .from('orders')
          .select(`
            *,
            order_items (
              quantity,
              price_at_purchase,
              products (
                product_name,
                image_url
              )
            )
          `)
          .eq('id', orderId)
          .single();

        if (error) throw error;
        setOrderDetails(data);
      } catch (err: any) {
        console.error("Error fetching order:", err);
        Alert.alert("Error", "Could not fetch order details.");
        router.back();
      } finally {
        setLoading(false);
      }
    };

    fetchOrderData();
  }, [orderId]);

  const showSuccessPopupHandler = () => {
    setShowSuccessPopup(true);
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 300,
      useNativeDriver: true,
    }).start();
  };

  const hideSuccessPopup = () => {
    Animated.timing(fadeAnim, {
      toValue: 0,
      duration: 200,
      useNativeDriver: true,
    }).start(() => {
      setShowSuccessPopup(false);
      // Navigate back to Profile/Orders
      router.replace({
         pathname: "/(tabs)/profile",
      });
    });
  };

  // --- SUBMIT CANCELLATION REQUEST ---
  const handleSubmitCancellation = async () => {
    if (!selectedReason || !isConfirmed) return;

    setSubmitting(true);

    try {
        // Combine reason with comments
        const fullReason = additionalComments 
            ? `${selectedReason}\n\nUser Notes: ${additionalComments}`
            : selectedReason;

        // Update the 'orders' table - Requesting Cancellation
        // NOTE: We do NOT set status to 'Cancelled' immediately. 
        // We set cancellation_status to 'Pending' for admin approval.
        const { error } = await supabase
            .from('orders')
            .update({
                // status: 'Cancelled', // REMOVED: Do not cancel immediately
                cancellation_status: 'Pending', // Set to Pending for Admin Approval
                cancellation_reason: fullReason, 
                updated_at: new Date().toISOString()
            })
            .eq('id', orderId);

        if (error) throw error;

        showSuccessPopupHandler();

    } catch (error: any) {
        console.error("Cancellation error:", error);
        Alert.alert("Error", error.message || "Failed to submit cancellation request");
    } finally {
        setSubmitting(false);
    }
  };

  const SuccessPopup = () => (
    <Modal
      visible={showSuccessPopup}
      transparent
      animationType="none"
      onRequestClose={hideSuccessPopup}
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
          {/* Header */}
          <View className="items-center mb-4">
            <View className="w-12 h-12 bg-green-100 rounded-full items-center justify-center mb-3">
              <Feather name="check-circle" size={24} color="#10B981" />
            </View>
            <Text className="text-xl font-bold text-gray-800 text-center">
              Request Submitted
            </Text>
          </View>

          {/* Message */}
          <View className="items-center mb-6">
            <Text className="text-base text-gray-600 text-center leading-6">
              Your cancellation request has been submitted successfully.
            </Text>
            <Text className="text-base text-gray-500 text-center leading-6 mt-2">
              Please wait for admin approval.
            </Text>
          </View>

          {/* OK Button */}
          <TouchableOpacity
            onPress={hideSuccessPopup}
            className="bg-green-500 py-3 rounded-xl mt-2 w-full"
          >
            <Text className="text-white text-center font-bold text-base">
              OK
            </Text>
          </TouchableOpacity>
        </Animated.View>
      </View>
    </Modal>
  );

  // Extract display data safely
  const firstItem = orderDetails?.order_items?.[0];
  const productName = firstItem?.products?.product_name || "Product Name";
  const imageUrl = firstItem?.products?.image_url;
  // Use order total_amount for the price display as we cancel the whole order
  const displayPrice = orderDetails?.total_amount || 0; 
  const itemCount = orderDetails?.order_items?.length || 0;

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
      
      {/* HEADER */}
      <View
        style={{ paddingTop: HEADER_TOP_PADDING }}
        className="flex-row items-center justify-start bg-white px-4 py-4 border-b border-gray-200"
      >
        <TouchableOpacity onPress={() => router.back()} className="p-2 mr-3">
          <MaterialCommunityIcons
            name="chevron-left"
            size={28}
            color="#1a1a1a"
          />
        </TouchableOpacity>
        <Text className="text-xl font-bold text-black">Request Cancellation</Text>
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
        <ScrollView className="flex-1 bg-gray-50" contentContainerStyle={{ paddingBottom: 50 }}>
            
            {/* Product Card */}
            <View className="bg-white mx-4 mt-4 rounded-xl shadow-sm border border-gray-100 p-4">
            <View className="flex-row items-center">
                <Image
                source={{ uri: imageUrl || 'https://via.placeholder.com/100' }}
                className="w-16 h-16 rounded mr-4 bg-gray-100"
                resizeMode="cover"
                />
                <View className="flex-1">
                <Text className="text-base font-semibold text-black mb-1" numberOfLines={2}>
                    {productName}
                    {itemCount > 1 && <Text className="text-gray-500 font-normal"> (+{itemCount - 1} more items)</Text>}
                </Text>
                <Text className="text-xl font-bold text-red-600">
                    ₱{displayPrice.toLocaleString("en-PH")}
                </Text>
                </View>
            </View>
            </View>

            {/* Cancellation Form */}
            <View className="bg-white mx-4 mt-4 rounded-xl shadow-sm border border-gray-100 p-4">
            <Text className="text-lg font-bold text-black mb-4">
                Reason for Cancellation
            </Text>

            {/* Dropdown */}
            <View className="mb-6">
                <TouchableOpacity
                onPress={() => setShowDropdown(!showDropdown)}
                className="border border-gray-300 rounded-lg p-4 flex-row justify-between items-center"
                >
                <Text className={`text-base ${selectedReason ? 'text-black' : 'text-gray-500'}`}>
                    {selectedReason || "Select a reason"}
                </Text>
                <Feather 
                    name={showDropdown ? "chevron-up" : "chevron-down"} 
                    size={20} 
                    color="#6b7280" 
                />
                </TouchableOpacity>

                {/* Dropdown Options */}
                {showDropdown && (
                <View className="border border-gray-300 border-t-0 rounded-b-lg bg-white mt-[-1] max-h-60">
                    <ScrollView nestedScrollEnabled>
                    {cancellationReasons.map((reason, index) => (
                        <TouchableOpacity
                        key={reason}
                        onPress={() => {
                            setSelectedReason(reason);
                            setShowDropdown(false);
                        }}
                        className={`p-4 border-b border-gray-100 ${
                            index === cancellationReasons.length - 1 ? 'border-b-0' : ''
                        }`}
                        >
                        <Text className="text-base text-black">{reason}</Text>
                        </TouchableOpacity>
                    ))}
                    </ScrollView>
                </View>
                )}
            </View>

            {/* Additional Comments */}
            <Text className="text-base font-bold text-black mb-2">Additional Comments (Optional)</Text>
            <TextInput
                multiline
                numberOfLines={4}
                placeholder="Details about why you want to cancel..."
                value={additionalComments}
                onChangeText={setAdditionalComments}
                className="border border-gray-300 rounded-lg p-3 bg-gray-50 text-base mb-6 text-top h-32"
                style={{ textAlignVertical: 'top' }}
            />

            {/* Confirmation Checkbox */}
            <TouchableOpacity
                onPress={() => setIsConfirmed(!isConfirmed)}
                className="flex-row items-center mb-6"
            >
                <View className={`w-6 h-6 rounded-md border-2 mr-3 items-center justify-center ${
                isConfirmed ? 'bg-[#FF9500] border-[#FF9500]' : 'bg-white border-gray-400'
                }`}>
                {isConfirmed && (
                    <Feather name="check" size={16} color="white" />
                )}
                </View>
                <Text className="text-base text-black font-medium">
                I confirm this cancellation request
                </Text>
            </TouchableOpacity>

            {/* Submit Button */}
            <TouchableOpacity
                onPress={handleSubmitCancellation}
                disabled={!selectedReason || !isConfirmed || submitting}
                className={`py-4 rounded-xl ${
                selectedReason && isConfirmed && !submitting ? 'bg-red-500' : 'bg-gray-400'
                }`}
            >
                {submitting ? (
                    <ActivityIndicator color="#fff" />
                ) : (
                    <Text className="text-white text-center font-bold text-base">
                    Submit Cancellation Request
                    </Text>
                )}
            </TouchableOpacity>
            </View>

            <View className="h-20" />
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Success Popup */}
      <SuccessPopup />
    </SafeAreaView>
  );
};

export default CancelOrder;