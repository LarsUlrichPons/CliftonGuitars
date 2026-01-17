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
import * as ImagePicker from "expo-image-picker";
import { supabase } from "../../lib/supabase";
import { decode } from 'base64-arraybuffer';

const Return_Refunded = () => {
  const router = useRouter();
  const params = useLocalSearchParams();
  
  // State
  const [selectedReason, setSelectedReason] = useState<string>("");
  const [additionalComments, setAdditionalComments] = useState("");
  const [proofImage, setProofImage] = useState<string | null>(null);
  const [base64Proof, setBase64Proof] = useState<string | null>(null);
  
  const [isConfirmed, setIsConfirmed] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [showSuccessPopup, setShowSuccessPopup] = useState(false);
  const [fadeAnim] = useState(new Animated.Value(0));
  const [submitting, setSubmitting] = useState(false);
  const [loadingData, setLoadingData] = useState(true);

  // Order Details State
  const [orderDetails, setOrderDetails] = useState({
     id: params.orderId ? parseInt(params.orderId as string) : 0,
     name: "Loading Product...",
     price: 0,
     imageUrl: "",
     status: ""
  });

  const HEADER_TOP_PADDING =
    Platform.OS === "android" ? (StatusBar.currentHeight || 50) + 10 : 60;

  const returnReasons = [
    "Product damaged or defective",
    "Wrong item received",
    "Item not as described",
    "Changed my mind",
    "Size doesn't fit",
    "Quality not as expected",
    "Received incomplete order",
    "Other reason"
  ];

  // 1. Fetch Order Data
  useEffect(() => {
      const fetchDetails = async () => {
          if (!orderDetails.id) return;

          try {
              const { data, error } = await supabase
                  .from('orders')
                  .select(`
                      total_amount,
                      status,
                      order_items (
                          quantity,
                          products (
                              product_name,
                              image_url
                          )
                      )
                  `)
                  .eq('id', orderDetails.id)
                  .single();

              if (error) throw error;

              if (data) {
                  const firstItem = data.order_items[0];
                  const productInfo = firstItem?.products;
                  
                  setOrderDetails({
                      id: orderDetails.id,
                      name: productInfo?.product_name || "Unknown Item",
                      price: data.total_amount,
                      imageUrl: productInfo?.image_url || "https://via.placeholder.com/100",
                      status: data.status || ""
                  });
              }
          } catch (err) {
              console.error("Error fetching details:", err);
          } finally {
              setLoadingData(false);
          }
      };

      fetchDetails();
  }, [orderDetails.id]);

  // 2. Image Picker Logic
  const pickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission Required', 'We need access to your photos to upload proof.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: false,
      quality: 0.5,
      base64: true,
    });

    if (!result.canceled && result.assets[0]) {
      setProofImage(result.assets[0].uri);
      setBase64Proof(result.assets[0].base64 || null);
    }
  };

  // 3. Upload Logic (Updated Bucket)
  const uploadProofImage = async (userId: string) => {
      if (!base64Proof) return null;
      try {
          const fileName = `${userId}/${Date.now()}_return.jpg`;
          
          // UPDATED: Using 'return_refunds' bucket
          const { error } = await supabase.storage
            .from('return_refunds') 
            .upload(fileName, decode(base64Proof), { contentType: 'image/jpeg' });
          
          if (error) throw error;
          const { data } = supabase.storage.from('return_refunds').getPublicUrl(fileName);
          return data.publicUrl;
      } catch (error) {
          console.error("Upload failed:", error);
          return null;
      }
  };

  const showSuccessPopupHandler = () => {
    setShowSuccessPopup(true);
    Animated.timing(fadeAnim, { toValue: 1, duration: 300, useNativeDriver: true }).start();
  };

  const hideSuccessPopup = () => {
    Animated.timing(fadeAnim, { toValue: 0, duration: 200, useNativeDriver: true }).start(() => {
      setShowSuccessPopup(false);
      router.replace({ pathname: '/(tabs)/profile' });
    });
  };

  // MAIN SUBMIT LOGIC 
  const handleSubmitReturn = async () => {
    if (!selectedReason || !isConfirmed) return;
    setSubmitting(true);

    try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) throw new Error("Not logged in");

        // 1. Upload Image if exists
        let proofUrl = null;
        if (base64Proof) {
            proofUrl = await uploadProofImage(user.id);
        }

        // 2. Combine reason with comments
        const fullReason = additionalComments 
            ? `${selectedReason}\n\nUser Notes: ${additionalComments}`
            : selectedReason;

        // 3. Update Database
        const { error } = await supabase
            .from('orders')
            .update({
                status: 'Return/Refunded',
                cancellation_status: 'Processing', 
                cancellation_reason: fullReason,
                cancellation_proof_url: proofUrl 
            })
            .eq('id', orderDetails.id);

        if (error) throw error;

        showSuccessPopupHandler();

    } catch (error: any) {
        Alert.alert("Error", error.message || "Failed to submit request");
    } finally {
        setSubmitting(false);
    }
  };

  const SuccessPopup = () => (
    <Modal visible={showSuccessPopup} transparent animationType="none" onRequestClose={hideSuccessPopup}>
      <View className="flex-1 justify-center items-center bg-black/50">
        <Animated.View 
          style={{ opacity: fadeAnim, transform: [{ scale: fadeAnim.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) }] }}
          className="bg-white rounded-2xl p-6 mx-4 w-80 shadow-lg"
        >
          <View className="items-center mb-4">
            <View className="w-12 h-12 bg-green-100 rounded-full items-center justify-center mb-3">
              <Feather name="check-circle" size={24} color="#10B981" />
            </View>
            <Text className="text-xl font-bold text-gray-800 text-center">Request Submitted</Text>
          </View>
          <View className="items-center mb-6">
            <Text className="text-base text-gray-600 text-center leading-6">Your return request has been submitted successfully.</Text>
            <Text className="text-base text-gray-600 text-center leading-6 mt-2">Please wait for confirmation.</Text>
          </View>
          <TouchableOpacity onPress={hideSuccessPopup} className="bg-green-500 py-3 rounded-xl mt-2 w-full">
            <Text className="text-white text-center font-bold text-base">OK</Text>
          </TouchableOpacity>
        </Animated.View>
      </View>
    </Modal>
  );

  return (
    <SafeAreaView className="flex-1 bg-white">
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
      
      <View style={{ paddingTop: HEADER_TOP_PADDING }} className="flex-row items-center justify-start bg-white px-4 py-4 border-b border-gray-200">
        <TouchableOpacity onPress={() => router.back()} className="p-2 mr-3">
          <MaterialCommunityIcons name="chevron-left" size={28} color="#1a1a1a" />
        </TouchableOpacity>
        <Text className="text-xl font-bold text-black">Request Return/Refund</Text>
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
        <ScrollView className="flex-1 bg-gray-50" contentContainerStyle={{ paddingBottom: 50 }}>
            
            {loadingData ? (
               <View className="p-10"><ActivityIndicator size="large" color="#000" /></View>
            ) : (
               <>
                {/* Product Card */}
                <View className="bg-white mx-4 mt-4 rounded-xl shadow-sm border border-gray-100 p-4">
                    <View className="flex-row items-center">
                        <Image source={{ uri: orderDetails.imageUrl }} className="w-16 h-16 rounded mr-4 bg-gray-100" resizeMode="cover" />
                        <View className="flex-1">
                            <Text className="text-base font-semibold text-black mb-1" numberOfLines={2}>{orderDetails.name}</Text>
                            <Text className="text-xl font-bold text-red-600">₱{orderDetails.price.toLocaleString("en-PH")}</Text>
                        </View>
                    </View>
                </View>

                {/* Form */}
                <View className="bg-white mx-4 mt-4 rounded-xl shadow-sm border border-gray-100 p-4">
                    
                    {/* 1. Reason Dropdown */}
                    <Text className="text-base font-bold text-black mb-2">Reason for Return</Text>
                    <View className="mb-6">
                        <TouchableOpacity onPress={() => setShowDropdown(!showDropdown)} className="border border-gray-300 rounded-lg p-4 flex-row justify-between items-center bg-gray-50">
                            <Text className={`text-base ${selectedReason ? 'text-black' : 'text-gray-500'}`}>{selectedReason || "Select a reason"}</Text>
                            <Feather name={showDropdown ? "chevron-up" : "chevron-down"} size={20} color="#6b7280" />
                        </TouchableOpacity>
                        {showDropdown && (
                            <View className="border border-gray-300 border-t-0 rounded-b-lg bg-white mt-[-1] max-h-60">
                                <ScrollView nestedScrollEnabled>
                                    {returnReasons.map((reason, index) => (
                                        <TouchableOpacity key={reason} onPress={() => { setSelectedReason(reason); setShowDropdown(false); }} className={`p-4 border-b border-gray-100 ${index === returnReasons.length - 1 ? 'border-b-0' : ''}`}>
                                            <Text className="text-base text-black">{reason}</Text>
                                        </TouchableOpacity>
                                    ))}
                                </ScrollView>
                            </View>
                        )}
                    </View>

                    {/* 2. Additional Comments (Text Input) */}
                    <Text className="text-base font-bold text-black mb-2">Additional Comments</Text>
                    <TextInput
                        multiline
                        numberOfLines={4}
                        placeholder="Describe the issue in detail"
                        value={additionalComments}
                        onChangeText={setAdditionalComments}
                        className="border border-gray-300 rounded-lg p-3 bg-gray-50 text-base mb-6 text-top h-32"
                        style={{ textAlignVertical: 'top' }}
                    />

                    {/* 3. Image Upload */}
                    <Text className="text-base font-bold text-black mb-2">Attach Proof (Optional)</Text>
                    <TouchableOpacity onPress={pickImage} className="border-2 border-dashed border-gray-300 rounded-lg p-6 items-center justify-center bg-gray-50 mb-6">
                        {proofImage ? (
                            <Image source={{ uri: proofImage }} className="w-full h-48 rounded-lg" resizeMode="contain" />
                        ) : (
                            <View className="items-center">
                                <Feather name="camera" size={32} color="#9CA3AF" />
                                <Text className="text-gray-500 text-sm mt-2">Tap to upload photo</Text>
                            </View>
                        )}
                    </TouchableOpacity>

                    {/* 4. Confirmation */}
                    <TouchableOpacity onPress={() => setIsConfirmed(!isConfirmed)} className="flex-row items-center mb-6">
                        <View className={`w-6 h-6 rounded-md border-2 mr-3 items-center justify-center ${isConfirmed ? 'bg-[#FF9500] border-[#FF9500]' : 'bg-white border-gray-400'}`}>
                            {isConfirmed && <Feather name="check" size={16} color="white" />}
                        </View>
                        <Text className="text-base text-black font-medium">I confirm this request is accurate</Text>
                    </TouchableOpacity>

                    {/* Submit Button */}
                    <TouchableOpacity
                        onPress={handleSubmitReturn}
                        disabled={!selectedReason || !isConfirmed || submitting}
                        className={`py-4 rounded-xl ${selectedReason && isConfirmed && !submitting ? 'bg-red-500' : 'bg-gray-400'}`}
                    >
                        {submitting ? (
                            <ActivityIndicator color="#fff" />
                        ) : (
                            <Text className="text-white text-center font-bold text-base">Submit Request</Text>
                        )}
                    </TouchableOpacity>
                </View>
               </>
            )}
        </ScrollView>
      </KeyboardAvoidingView>
      <SuccessPopup />
    </SafeAreaView>
  );
};

export default Return_Refunded;