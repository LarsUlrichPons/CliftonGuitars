import { Feather } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

interface ProfileFormData {
  firstName: string;
  lastName: string;
  phoneNumber: string;
  address: string;
  city: string;
  zipCode: string;
}

interface FormErrors {
  firstName?: string;
  lastName?: string;
  phoneNumber?: string;
  address?: string;
  city?: string;
  zipCode?: string;
  profilePicture?: string;
}

const User_Setup = () => {
  const router = useRouter();
  
  const [showSplash, setShowSplash] = useState(true);
  const [formData, setFormData] = useState<ProfileFormData>({
    firstName: '',
    lastName: '',
    phoneNumber: '',
    address: '',
    city: '',
    zipCode: ''
  });
  
  const [errors, setErrors] = useState<FormErrors>({});
  const [profilePicture, setProfilePicture] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(false);

  // Refs for input focus management
  const lastNameRef = useRef<TextInput>(null);
  const phoneNumberRef = useRef<TextInput>(null);
  const addressRef = useRef<TextInput>(null);
  const cityRef = useRef<TextInput>(null);
  const zipCodeRef = useRef<TextInput>(null);

  // Animation values
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.8)).current;
  const slideAnim = useRef(new Animated.Value(50)).current;

  useEffect(() => {
    if (showSplash) {
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(scaleAnim, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: 800,
          useNativeDriver: true,
        })
      ]).start();

      const timer = setTimeout(() => {
        setShowSplash(false);
      }, 2500);

      return () => clearTimeout(timer);
    }
  }, [showSplash]);

  const handleInputChange = (field: keyof ProfileFormData, value: string) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
    
    // Clear error when user starts typing
    if (errors[field]) {
      setErrors(prev => ({
        ...prev,
        [field]: undefined
      }));
    }
  };

  // Helper function to handle next field focus
  const focusNextField = (nextField: React.RefObject<TextInput | null>) => {
    nextField.current?.focus();
  };

  const validateForm = (): boolean => {
    const newErrors: FormErrors = {};

    if (!formData.firstName.trim()) {
      newErrors.firstName = 'First name is required';
    }

    if (!formData.lastName.trim()) {
      newErrors.lastName = 'Last name is required';
    }

    if (!formData.phoneNumber.trim()) {
      newErrors.phoneNumber = 'Phone number is required';
    } else if (formData.phoneNumber.trim().length < 10) {
      newErrors.phoneNumber = 'Please enter a valid phone number';
    }

    if (!formData.address.trim()) {
      newErrors.address = 'Address is required';
    }

    if (!formData.city.trim()) {
      newErrors.city = 'City is required';
    }

    if (!formData.zipCode.trim()) {
      newErrors.zipCode = 'ZIP code is required';
    } else if (formData.zipCode.trim().length < 5) {
      newErrors.zipCode = 'Please enter a valid ZIP code';
    }

    if (!profilePicture) {
      newErrors.profilePicture = 'Profile picture is required';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const pickImage = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      
      if (status !== 'granted') {
        Alert.alert('Permission required', 'Sorry, we need camera roll permissions to upload profile pictures.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        setProfilePicture(result.assets[0].uri);
        // Clear profile picture error
        setErrors(prev => ({ ...prev, profilePicture: undefined }));
      }
    } catch (error) {
      console.error('Error picking image:', error);
      Alert.alert('Error', 'Failed to pick image. Please try again.');
    }
  };

  const handleSubmit = async () => {
    // Dismiss keyboard when submitting
    Keyboard.dismiss();
    
    if (!validateForm()) {
      Alert.alert('Missing Information', 'Please fill in all required fields correctly.');
      return;
    }

    setLoading(true);

    try {
      // Simulate API call delay
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      // Success - just navigate to the next screen
      Alert.alert(
        'Profile Setup Complete!',
        'Your account has been set up successfully. Welcome to Cliftunes!',
        [{ text: 'Get Started', onPress: () => router.replace('./(tabs)') }]
      );

    } catch (error: any) {
      console.error('Error setting up profile:', error);
      Alert.alert('Setup Failed', 'Failed to set up your profile. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Helper function to get input border style
  const getInputStyle = (field: keyof ProfileFormData, hasValue: boolean) => {
    if (errors[field]) {
      return 'border-red-500 bg-red-50';
    }
    return hasValue ? 'border-gray-300 bg-gray-50' : 'border-gray-300 bg-white';
  };

  // Check if form is valid for button state
  const isFormValid = 
    formData.firstName.trim() && 
    formData.lastName.trim() && 
    formData.phoneNumber.trim() &&
    formData.address.trim() &&
    formData.city.trim() &&
    formData.zipCode.trim() &&
    profilePicture &&
    !errors.phoneNumber &&
    !errors.zipCode;

  // Splash Screen Component
  if (showSplash) {
    return (
      <SafeAreaView className="flex-1 bg-blue-600">
        <View className="flex-1 items-center justify-center px-8">
          <Animated.View 
            style={{
              opacity: fadeAnim,
              transform: [
                { scale: scaleAnim },
                { translateY: slideAnim }
              ]
            }}
            className="items-center w-full"
          >
            {/* Simplified Logo/Icon for mobile */}
            <View className="w-24 h-24 bg-white rounded-full items-center justify-center mb-8">
              <Feather name="user-check" size={48} color="#2563EB" />
            </View>
            
            {/* Simplified Welcome Text for mobile */}
            <View className="items-center mb-10">
              <Text className="text-3xl font-bold text-white text-center mb-3">
                Welcome to
              </Text>
              <Text className="text-4xl font-extrabold text-white text-center mb-4">
                Cliftunes
              </Text>
              <View className="h-1 w-20 bg-white/60 rounded-full mb-5" />
              <Text className="text-lg text-white/90 text-center font-medium">
                Let s set up your profile
              </Text>
            </View>
            
            {/* Simplified Loading Indicator */}
            <View className="flex-row items-center space-x-3 bg-white/10 px-4 py-3 rounded-xl">
              <ActivityIndicator size="small" color="#FFFFFF" />
              <Text className="text-white font-medium text-base">Getting ready...</Text>
            </View>
          </Animated.View>
          
          {/* Skip Button */}
          <TouchableOpacity 
            onPress={() => setShowSplash(false)}
            className="absolute bottom-10 bg-white/20 px-6 py-2 rounded-full"
          >
            <Text className="text-white font-medium text-base">
              Skip
            </Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  // Main Setup Form with Keyboard Avoidance
  return (
    <SafeAreaView className="flex-1 bg-white">
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        className="flex-1"
      >
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
          <ScrollView 
            className="flex-1"
            contentContainerStyle={{ flexGrow: 1 }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* Header */}
            <View className="bg-white px-6 py-8 border-b border-gray-200">
              <Text className="text-2xl font-bold text-gray-900 text-center mb-3">
                Complete Your Profile
              </Text>
              <Text className="text-gray-600 text-center text-sm">
                All fields are required to complete your account setup
              </Text>
            </View>

            <View className="p-6 space-y-12">
              {/* Profile Picture Section */}
              <View className="items-center">
                <Text className="text-lg font-semibold text-gray-900 mb-6">Profile Picture *</Text>
                
                <View className="relative mb-4">
                  {profilePicture ? (
                    <Image 
                      source={{ uri: profilePicture }} 
                      className="w-28 h-28 rounded-full border-4 border-blue-500"
                    />
                  ) : (
                    <View className={`w-28 h-28 rounded-full border-4 items-center justify-center ${
                      errors.profilePicture ? 'border-red-500 bg-red-50' : 'border-gray-300 bg-gray-100'
                    }`}>
                      <Feather name="user" size={40} color={errors.profilePicture ? '#EF4444' : '#9CA3AF'} />
                    </View>
                  )}
                  
                  {uploading && (
                    <View className="absolute inset-0 bg-black/50 rounded-full items-center justify-center">
                      <ActivityIndicator size="large" color="#FFFFFF" />
                    </View>
                  )}
                </View>

                <TouchableOpacity 
                  onPress={pickImage}
                  disabled={uploading}
                  className={`flex-row items-center px-6 py-3 rounded-xl mt-2 ${
                    uploading ? 'bg-gray-400' : 'bg-blue-600'
                  }`}
                >
                  <Feather name="image" size={18} color="#FFFFFF" />
                  <Text className="text-white font-medium ml-2 text-base">
                    {uploading ? 'Uploading...' : 'Choose Profile Picture'}
                  </Text>
                </TouchableOpacity>
                
                {errors.profilePicture && (
                  <Text className="text-red-500 text-center mt-3 text-sm">
                    {errors.profilePicture}
                  </Text>
                )}
              </View>

              {/* Personal Information */}
              <View>
                <Text className="text-lg font-semibold text-gray-900 mb-6">Personal Information</Text>
                
                <View className="space-y-6">
                  {/* First Name & Last Name Row - Fixed gap */}
                  <View className="flex-row" style={{ gap: 16 }}>
                    <View className="flex-1">
                      <Text className="text-gray-700 font-medium mb-3">First Name *</Text>
                      <TextInput
                        value={formData.firstName}
                        onChangeText={(text) => handleInputChange('firstName', text)}
                        placeholder="Enter your first name"
                        className={`border-2 rounded-xl px-4 py-4 text-gray-900 text-base ${getInputStyle('firstName', !!formData.firstName)}`}
                        autoCapitalize="words"
                        returnKeyType="next"
                        onSubmitEditing={() => focusNextField(lastNameRef)}
                        blurOnSubmit={false}
                      />
                      <View className="h-4 mt-1">
                        {errors.firstName && (
                          <Text className="text-red-500 text-xs ml-1">{errors.firstName}</Text>
                        )}
                      </View>
                    </View>
                    
                    <View className="flex-1">
                      <Text className="text-gray-700 font-medium mb-3">Last Name *</Text>
                      <TextInput
                        ref={lastNameRef}
                        value={formData.lastName}
                        onChangeText={(text) => handleInputChange('lastName', text)}
                        placeholder="Enter your last name"
                        className={`border-2 rounded-xl px-4 py-4 text-gray-900 text-base ${getInputStyle('lastName', !!formData.lastName)}`}
                        autoCapitalize="words"
                        returnKeyType="next"
                        onSubmitEditing={() => focusNextField(phoneNumberRef)}
                        blurOnSubmit={false}
                      />
                      <View className="h-4 mt-1">
                        {errors.lastName && (
                          <Text className="text-red-500 text-xs ml-1">{errors.lastName}</Text>
                        )}
                      </View>
                    </View>
                  </View>

                  {/* Phone Number */}
                  <View className="mt-2">
                    <Text className="text-gray-700 font-medium mb-3">Phone Number *</Text>
                    <TextInput
                      ref={phoneNumberRef}
                      value={formData.phoneNumber}
                      onChangeText={(text) => handleInputChange('phoneNumber', text)}
                      placeholder="Enter your phone number"
                      keyboardType="phone-pad"
                      className={`border-2 rounded-xl px-4 py-4 text-gray-900 text-base ${getInputStyle('phoneNumber', !!formData.phoneNumber)}`}
                      returnKeyType="next"
                      onSubmitEditing={() => focusNextField(addressRef)}
                      blurOnSubmit={false}
                    />
                    <View className="h-4 mt-1">
                      {errors.phoneNumber && (
                        <Text className="text-red-500 text-xs ml-1">{errors.phoneNumber}</Text>
                      )}
                    </View>
                  </View>
                </View>
              </View>

              {/* Address Information */}
              <View>
                <Text className="text-lg font-semibold text-gray-900 mb-6">Address Information</Text>
                
                <View className="space-y-6">
                  {/* Address */}
                  <View>
                    <Text className="text-gray-700 font-medium mb-3">Street Address *</Text>
                    <TextInput
                      ref={addressRef}
                      value={formData.address}
                      onChangeText={(text) => handleInputChange('address', text)}
                      placeholder="Enter your street address"
                      className={`border-2 rounded-xl px-4 py-4 text-gray-900 text-base ${getInputStyle('address', !!formData.address)}`}
                      autoCapitalize="words"
                      returnKeyType="next"
                      onSubmitEditing={() => focusNextField(cityRef)}
                      blurOnSubmit={false}
                    />
                    <View className="h-4 mt-1">
                      {errors.address && (
                        <Text className="text-red-500 text-xs ml-1">{errors.address}</Text>
                      )}
                    </View>
                  </View>

                  {/* City & Zip Code Row - Fixed gap */}
                  <View className="flex-row" style={{ gap: 16 }}>
                    <View className="flex-1">
                      <Text className="text-gray-700 font-medium mb-3">City *</Text>
                      <TextInput
                        ref={cityRef}
                        value={formData.city}
                        onChangeText={(text) => handleInputChange('city', text)}
                        placeholder="City"
                        className={`border-2 rounded-xl px-4 py-4 text-gray-900 text-base ${getInputStyle('city', !!formData.city)}`}
                        autoCapitalize="words"
                        returnKeyType="next"
                        onSubmitEditing={() => focusNextField(zipCodeRef)}
                        blurOnSubmit={false}
                      />
                      <View className="h-4 mt-1">
                        {errors.city && (
                          <Text className="text-red-500 text-xs ml-1">{errors.city}</Text>
                        )}
                      </View>
                    </View>
                    
                    <View className="flex-1">
                      <Text className="text-gray-700 font-medium mb-3">ZIP Code *</Text>
                      <TextInput
                        ref={zipCodeRef}
                        value={formData.zipCode}
                        onChangeText={(text) => handleInputChange('zipCode', text)}
                        placeholder="ZIP Code"
                        keyboardType="numeric"
                        className={`border-2 rounded-xl px-4 py-4 text-gray-900 text-base ${getInputStyle('zipCode', !!formData.zipCode)}`}
                        returnKeyType="done"
                        onSubmitEditing={handleSubmit}
                      />
                      <View className="h-4 mt-1">
                        {errors.zipCode && (
                          <Text className="text-red-500 text-xs ml-1">{errors.zipCode}</Text>
                        )}
                      </View>
                    </View>
                  </View>
                </View>
              </View>

              {/* Submit Button */}
              <View className="pt-8 pb-10">
                <TouchableOpacity
                  onPress={handleSubmit}
                  disabled={!isFormValid || loading || uploading}
                  className={`rounded-xl py-4 items-center ${
                    isFormValid && !loading && !uploading 
                      ? 'bg-blue-600' 
                      : 'bg-gray-400'
                  }`}
                >
                  {loading ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text className="text-white text-base font-bold">
                      Complete Setup & Get Started
                    </Text>
                  )}
                </TouchableOpacity>

                <Text className="text-red-500 text-center mt-4 text-xs">
                  * All fields are required to continue
                </Text>
              </View>
            </View>
          </ScrollView>
        </TouchableWithoutFeedback>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

export default User_Setup;