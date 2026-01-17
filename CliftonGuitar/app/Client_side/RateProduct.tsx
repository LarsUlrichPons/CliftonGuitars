import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StatusBar,
  ScrollView,
  Image,
  TextInput,
  Modal,
  Animated,
  KeyboardAvoidingView,
  Platform,
  TouchableWithoutFeedback,
  Keyboard,
  ActivityIndicator,
  BackHandler
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { MaterialCommunityIcons, Feather } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';

const RateProduct = () => {
  const router = useRouter();
  const params = useLocalSearchParams();
  
  const productId = params.productId ? parseInt(params.productId as string) : 0;
  const orderId = params.orderId ? parseInt(params.orderId as string) : 0;

  // State to hold product details fetched from DB
  const [productData, setProductData] = useState({
    name: "Loading Product",
    price: 0,
    imageUrl: '',
  });

  const [rating, setRating] = useState(0);
  const [review, setReview] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showSuccessPopup, setShowSuccessPopup] = useState(false);
  const [showErrorPopup, setShowErrorPopup] = useState(false);
  const [showBackModal, setShowBackModal] = useState(false);
  const [errorTitle, setErrorTitle] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  
  const [fadeAnim] = useState(new Animated.Value(0));
  const [errorFadeAnim] = useState(new Animated.Value(0));
  const [backFadeAnim] = useState(new Animated.Value(0));

  // Check if user has entered any data
  const hasDataEntered = rating > 0 || review.trim().length > 0;

  // Fetch Product Details from DB
  useEffect(() => {
    const fetchProductDetails = async () => {
      if (!productId) return;

      try {
        const { data, error } = await supabase
          .from('products')
          .select('product_name, price, image_url')
          .eq('product_id', productId)
          .single();

        if (error) throw error;

        if (data) {
          setProductData({
            name: data.product_name,
            price: data.price,
            imageUrl: data.image_url || 'https://via.placeholder.com/150',
          });
        }
      } catch (error) {
        console.error("Error fetching product for rating:", error);
      }
    };

    fetchProductDetails();
  }, [productId]);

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
    Animated.timing(backFadeAnim, {
      toValue: 1,
      duration: 300,
      useNativeDriver: true,
    }).start();
  };

  const hideBackModal = () => {
    Animated.timing(backFadeAnim, {
      toValue: 0,
      duration: 200,
      useNativeDriver: true,
    }).start(() => {
      setShowBackModal(false);
    });
  };

  const confirmBack = () => {
    hideBackModal();
    router.back();
  };

  const handleBack = () => {
    showBackConfirmation();
  };

  const handleSubmitReview = async () => {
    // 1. Validation
    if (rating === 0) {
      showCustomAlert('Rating Required', 'Please select a star rating before submitting.');
      return;
    }

    if (review.trim().length < 5) {
      showCustomAlert('Review Too Short', 'Please write a review with at least 5 characters.');
      return;
    }

    if (!productId || !orderId) {
        showCustomAlert('Error', 'Missing product or order information.');
        return;
    }

    setIsSubmitting(true);
    
    try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) throw new Error("You must be logged in.");

        // 2. Insert Rating into Database (product_ratings)
        const { error: ratingError } = await supabase
            .from('product_ratings')
            .insert({
                user_id: user.id,
                product_id: productId,
                order_id: orderId,
                rating: rating,
                review: review
            });

        if (ratingError) {
            // Handle unique constraint violation (already rated)
            if (ratingError.code === '23505') { 
                throw new Error("You have already rated this product for this order.");
            }
            throw ratingError;
        }

        // 3. Mark Order Item as Rated (order_items)
        const { error: updateError } = await supabase
            .from('order_items')
            .update({ is_rated: true })
            .eq('order_id', orderId)
            .eq('product_id', productId);

        if (updateError) {
            console.error("Could not update order item status:", updateError);
            // We don't throw here because the rating itself was successful
        }

        // 4. Show Success
        showSuccessPopupAnimation();

    } catch (error: any) {
        showCustomAlert('Submission Failed', error.message || "Could not save review.");
    } finally {
        setIsSubmitting(false);
    }
  };

  const showSuccessPopupAnimation = () => {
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
      // Navigate back to MyOrders, refreshing the 'Completed' tab
      router.replace({
        pathname: '/Client_side/MyOrders',
        params: { activeTab: 'Completed' }
      });
    });
  };

  const showCustomAlert = (title: string, message: string) => {
    setErrorTitle(title);
    setErrorMessage(message);
    setShowErrorPopup(true);
    Animated.timing(errorFadeAnim, {
      toValue: 1,
      duration: 300,
      useNativeDriver: true,
    }).start();
  };

  const hideErrorPopup = () => {
    Animated.timing(errorFadeAnim, {
      toValue: 0,
      duration: 200,
      useNativeDriver: true,
    }).start(() => {
      setShowErrorPopup(false);
    });
  };

  const RatingStar = ({ filled, onPress, size = 32 }: { filled: boolean; onPress?: () => void; size?: number }) => (
    <TouchableOpacity onPress={onPress} disabled={!onPress}>
      <MaterialCommunityIcons
        name={filled ? 'star' : 'star-outline'}
        size={size}
        color={filled ? '#FFD700' : '#CCCCCC'}
      />
    </TouchableOpacity>
  );

  const dismissKeyboard = () => {
    if(Platform.OS !== 'web') Keyboard.dismiss();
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
            <Text className="text-xl font-bold text-gray-800 mb-2">Review Submitted</Text>
          </View>
          <View className="items-center mb-6">
            <Text className="text-base text-gray-600 text-center leading-6">Your review has been submitted successfully.</Text>
          </View>
          <TouchableOpacity onPress={hideSuccessPopup} className="bg-green-500 py-4 rounded-xl mt-2">
            <Text className="text-white text-center font-bold text-base">OK</Text>
          </TouchableOpacity>
        </Animated.View>
      </View>
    </Modal>
  );

  // Error Popup Component
  const ErrorPopup = () => (
    <Modal visible={showErrorPopup} transparent animationType="none" onRequestClose={hideErrorPopup}>
      <View className="flex-1 justify-center items-center bg-black/50">
        <Animated.View 
          style={{ opacity: errorFadeAnim, transform: [{ scale: errorFadeAnim.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) }] }}
          className="bg-white rounded-2xl p-6 mx-4 w-80 shadow-lg"
        >
          <View className="items-center mb-4">
            <View className="w-16 h-16 bg-red-100 rounded-full items-center justify-center mb-3">
              <Feather name="alert-circle" size={32} color="#EF4444" />
            </View>
            <Text className="text-xl font-bold text-gray-800 mb-2">{errorTitle}</Text>
          </View>
          <View className="items-center mb-6">
            <Text className="text-base text-gray-600 text-center leading-6">{errorMessage}</Text>
          </View>
          <TouchableOpacity onPress={hideErrorPopup} className="bg-red-500 py-4 rounded-xl mt-2">
            <Text className="text-white text-center font-bold text-base">OK</Text>
          </TouchableOpacity>
        </Animated.View>
      </View>
    </Modal>
  );

  // Back Confirmation Modal Component
  const BackConfirmationModal = () => (
    <Modal
      visible={showBackModal}
      transparent
      animationType="none"
      onRequestClose={hideBackModal}
    >
      <View className="flex-1 justify-center items-center bg-black/50">
        <Animated.View 
          style={{ 
            opacity: backFadeAnim,
            transform: [{
              scale: backFadeAnim.interpolate({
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
              Cancel Review?
            </Text>
          </View>

          <View className="items-center mb-6">
            <Text className="text-base text-gray-600 text-center leading-6">
              Are you sure you want to cancel this review?{'\n\n'}
              Your rating and review will be lost if you continue.
            </Text>
          </View>

          <View className="flex-row space-x-3 gap-3">
            <TouchableOpacity
              onPress={hideBackModal}
              className="flex-1 bg-gray-300 py-3 rounded-xl"
            >
              <Text className="text-gray-800 text-center font-bold text-base">
                Continue 
              </Text>
            </TouchableOpacity>
            
            <TouchableOpacity
              onPress={confirmBack}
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

  return (
    <SafeAreaView className="flex-1 bg-white">
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
      
      {/* Header */}
      <View className="flex-row items-center justify-between px-4 py-4 border-b border-gray-200">
        <TouchableOpacity onPress={handleBack} className="p-2">
          <MaterialCommunityIcons name="chevron-left" size={28} color="#1a1a1a" />
        </TouchableOpacity>
        <Text className="text-xl font-bold text-black">Rate Product</Text>
        <View style={{ width: 40 }} />
      </View>

      {/* Main Content */}
      <View className="flex-1">
        <KeyboardAvoidingView 
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={{ flex: 1 }}
          keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 0}
        >
          <TouchableWithoutFeedback onPress={dismissKeyboard}>
            <View className="flex-1">
              <ScrollView 
                contentContainerStyle={{ flexGrow: 1, paddingBottom: 100 }} 
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={true}
                bounces={true}
              >
                {/* Product Card */}
                <View className="bg-white mx-4 mt-4 p-4 rounded-xl border border-gray-100">
                  <View className="flex-row items-center">
                    <Image
                      source={{ uri: productData.imageUrl }}
                      className="w-16 h-16 rounded-lg mr-4 bg-gray-100"
                      resizeMode="cover"
                    />
                    <View className="flex-1">
                      <Text className="text-lg font-semibold text-black" numberOfLines={2}>{productData.name}</Text>
                      <Text className="text-xl font-bold text-red-600 mt-1">₱{productData.price.toLocaleString('en-PH')}</Text>
                    </View>
                  </View>
                </View>

                {/* Rating Section */}
                <View className="bg-white mx-4 mt-4 p-6 rounded-xl border border-gray-100">
                  <Text className="text-2xl font-bold text-center text-black">How would you rate this product?</Text>
                  
                  {/* Star Rating */}
                  <View className="items-center my-6">
                    <View className="flex-row justify-center mb-2">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <RatingStar
                          key={star}
                          filled={star <= rating}
                          onPress={() => setRating(star)}
                          size={42}
                        />
                      ))}
                    </View>
                    <Text className="text-lg font-semibold text-gray-700">
                      {rating === 0 ? 'Tap to rate' : rating === 1 ? 'Poor' : rating === 2 ? 'Fair' : rating === 3 ? 'Good' : rating === 4 ? 'Very Good' : 'Excellent'}
                    </Text>
                  </View>

                  {/* Review Input */}
                  <View className="mt-4">
                    <Text className="text-lg font-semibold text-black mb-3">Write your review</Text>
                    <TextInput
                      value={review}
                      onChangeText={setReview}
                      placeholder="Share your experience with this product..."
                      placeholderTextColor="#9CA3AF"
                      multiline
                      numberOfLines={6}
                      textAlignVertical="top"
                      className="border border-gray-300 rounded-xl p-4 text-base text-black bg-white "
                      maxLength={500}
                      style={Platform.OS === 'web' ? { outlineStyle: 'none' } as any : {}}
                    />
                    <Text className="text-right text-sm text-gray-500 mt-2">{review.length}/500 characters</Text>
                  </View>

                  {/* Review Tips */}
                  <View className="mt-6 bg-blue-50 p-4 rounded-lg">
                    <Text className="text-sm font-semibold text-blue-800 mb-3">Writing a good review:</Text>
                    <View className="space-y-2">
                      {['Be specific about what you liked or did not like', 'Mention product quality, features, and value', 'Help other buyers make informed decisions', 'Keep it honest and respectful'].map((tip, i) => (
                          <View key={i} className="flex-row items-start">
                            <Text className="text-blue-700 mr-2">•</Text>
                            <Text className="text-sm text-blue-700 flex-1">{tip}</Text>
                          </View>
                      ))}
                    </View>
                  </View>
                </View>

                {/* Extra space at bottom for scrolling */}
                <View className="h-32" />
              </ScrollView>
            </View>
          </TouchableWithoutFeedback>
        </KeyboardAvoidingView>

        {/* Submit Button - Fixed at bottom */}
        <View className="absolute bottom-0 left-0 right-0 bg-white border-t border-gray-200 p-4">
          <TouchableOpacity
            onPress={handleSubmitReview}
            disabled={isSubmitting || !hasDataEntered}
            className={`py-4 rounded-xl ${(isSubmitting || !hasDataEntered) ? 'bg-gray-400' : 'bg-[#FF9500]'} shadow-lg`}
          >
              {isSubmitting ? (
                  <ActivityIndicator color="#fff" />
              ) : (
                  <Text className="text-white text-center font-bold text-lg">
                    {!hasDataEntered ? 'Add Rating or Review' : 'Submit Review'}
                  </Text>
              )}
          </TouchableOpacity>
        </View>
      </View>

      {/* Modals */}
      <SuccessPopup />
      <ErrorPopup />
      <BackConfirmationModal />
    </SafeAreaView>
  );
};

export default RateProduct;