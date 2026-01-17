import { Feather, MaterialCommunityIcons, Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useState, useRef, useCallback } from 'react';
import {
  ActivityIndicator,
  Animated,
  BackHandler,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StatusBar,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../../lib/supabase';

interface ToastProps {
  visible: boolean;
}

interface AddressData {
  fullName: string;
  phoneNumber: string;
  addressLine: string;
  city: string;
  zipCode: string;
}

const Address = () => {
  const router = useRouter();
  
  // State for input fields
  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [addressLine, setAddressLine] = useState('');
  const [city, setCity] = useState('');
  const [zipCode, setZipCode] = useState('');
  
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Success Toast State
  const [showSuccess, setShowSuccess] = useState(false);

  // Keep track of original data to detect changes
  const [originalData, setOriginalData] = useState<AddressData>({
    fullName: '',
    phoneNumber: '',
    addressLine: '',
    city: '',
    zipCode: ''
  });

  // Modal States
  const [showBackModal, setShowBackModal] = useState(false);
  const [backFadeAnim] = useState(new Animated.Value(0));

  const HEADER_TOP_PADDING = Platform.OS === 'android' ? (StatusBar.currentHeight || 50) + 10 : 60;
  
  // Phone number formatting - REMOVED DASHES
  const formatPhoneNumber = (value: string) => {
    // remove any non-numeric characters
    const cleaned = value.replace(/\D/g, '');
    // limit to max 11 digits
    return cleaned.slice(0, 11);
  };

  const handlePhoneChange = (text: string) => {
    const formatted = formatPhoneNumber(text);
    setPhoneNumber(formatted);
  };

  const getCleanedPhoneNumber = () => {
    return phoneNumber.replace(/\D/g, '').slice(0, 11);
  };

  // Format city name to capitalize each word
  const formatCity = (value: string) => {
    return value.trim().split(' ').map(word => 
      word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
    ).join(' ');
  };

  const handleCityChange = (text: string) => {
    const formatted = formatCity(text);
    setCity(formatted);
  };

  // Format zip code to numbers only
  const formatZipCode = (value: string) => {
    return value.replace(/\D/g, '').slice(0, 4);
  };

  const handleZipCodeChange = (text: string) => {
    const formatted = formatZipCode(text);
    setZipCode(formatted);
  };

  const isFormValid = 
    fullName.trim() !== '' && 
    getCleanedPhoneNumber().length === 11 && 
    addressLine.trim() !== '' &&
    city.trim() !== '' &&
    zipCode.length === 4;

  const isDataChanged = 
    fullName !== originalData.fullName || 
    getCleanedPhoneNumber() !== originalData.phoneNumber ||
    addressLine !== originalData.addressLine ||
    city !== originalData.city ||
    zipCode !== originalData.zipCode;

  const formatName = (name: string) => {
    return name.trim().split(' ').map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()).join(' ');
  };

  // 1. Fetch Data on Load
  useEffect(() => {
    const fetchAddress = async () => {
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
          const combinedName = `${data.first_name || ''} ${data.last_name || ''}`.trim();
          setFullName(combinedName);
          
          if (data.contact_num) {
            const formattedPhone = formatPhoneNumber(data.contact_num);
            setPhoneNumber(formattedPhone);
          } else {
            setPhoneNumber('');
          }
          
          // Parse the address into separate components
          const addressString = data.address || '';
          
          // Try to parse city and zip code from address
          // Assuming format: "street, city, zipCode" or just "street"
          let parsedAddress = addressString;
          let parsedCity = '';
          let parsedZipCode = '';
          
          if (addressString.includes(',')) {
            const parts = addressString.split(',').map(part => part.trim());
            
            // Last part could be zip code or city
            const lastPart = parts[parts.length - 1];
            
            // Check if last part is a 4-digit zip code
            if (/^\d{4}$/.test(lastPart)) {
              parsedZipCode = lastPart;
              parts.pop(); // Remove zip code from parts
              
              // Next to last part is likely the city
              if (parts.length > 0) {
                parsedCity = parts[parts.length - 1];
                parts.pop(); // Remove city from parts
              }
            } else {
              // If no zip code, last part is city
              parsedCity = lastPart;
              parts.pop();
            }
            
            // What remains is the street address
            parsedAddress = parts.join(', ');
          }
          
          setAddressLine(parsedAddress);
          setCity(parsedCity);
          setZipCode(parsedZipCode);
          
          setOriginalData({
            fullName: combinedName,
            phoneNumber: data.contact_num || '',
            addressLine: parsedAddress,
            city: parsedCity,
            zipCode: parsedZipCode
          });
        }
      } catch (error) {
        console.log('Error fetching address:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchAddress();
  }, []);

  // 2. Back Handler
  useEffect(() => {
    const onBackPress = () => {
      if (isDataChanged) {
        showBackConfirmation();
        return true;
      }
      return false;
    };
    const backHandler = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => backHandler.remove();
  }, [isDataChanged]);

  // Modal Functions
  const showBackConfirmation = () => {
    setShowBackModal(true);
    Animated.timing(backFadeAnim, { toValue: 1, duration: 300, useNativeDriver: true }).start();
  };

  const hideBackModal = () => {
    Animated.timing(backFadeAnim, { toValue: 0, duration: 200, useNativeDriver: true }).start(() => {
      setShowBackModal(false);
    });
  };

  const confirmBack = () => {
    hideBackModal();
    router.back();
  };

  const handleBack = () => {
    if (isDataChanged) showBackConfirmation();
    else router.back();
  };

  // Save Data
  const handleSave = async () => {
    if (Platform.OS !== 'web') Keyboard.dismiss();
    setSaving(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("No user logged in");

      const formattedName = formatName(fullName);
      const cleanedPhone = getCleanedPhoneNumber();
      const nameParts = formattedName.trim().split(' ');
      const firstName = nameParts[0];
      const lastName = nameParts.slice(1).join(' ') || '';
      
      // Combine address components
      const fullAddress = `${addressLine.trim()}, ${city.trim()}, ${zipCode}`.trim();

      const { error } = await supabase
        .from('customers')
        .update({
          first_name: firstName,
          last_name: lastName,
          contact_num: cleanedPhone,
          address: fullAddress
        })
        .eq('user_id', user.id);

      if (error) throw error;

      // Update original data immediately so back handler doesn't trigger
      setOriginalData({
        fullName: formattedName,
        phoneNumber: cleanedPhone,
        addressLine: addressLine.trim(),
        city: city.trim(),
        zipCode: zipCode
      });

      // Show success toast
      setShowSuccess(true);
      
      // Navigate back after delay
      setTimeout(() => {
        setShowSuccess(false);
        router.back();
      }, 1500);

    } catch (error: any) {
      // Web fallback for errors
      if (Platform.OS === 'web') {
        window.alert(error.message || "Failed to update address.");
      } else {
        console.log('Error updating address:', error);
      }
    } finally {
      setSaving(false);
    }
  };

  const dismissKeyboard = () => {
    if (Platform.OS !== 'web') Keyboard.dismiss();
  };

  // Web Helper
  const Container = (Platform.OS === 'web' ? View : TouchableWithoutFeedback) as any;
  const containerProps = Platform.OS === 'web' ? { style: { flex: 1 } } : { onPress: dismissKeyboard };
  const webInputStyle = Platform.OS === 'web' ? { outlineStyle: 'none' } as any : {};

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
              Unsaved Changes
            </Text>
          </View>

          <View className="items-center mb-6">
            <Text className="text-base text-gray-600 text-center leading-6">
              You have unsaved changes. Are you sure you want to leave?{'\n\n'}
              Your changes will be lost if you continue.
            </Text>
          </View>

          <View className="flex-row space-x-3 gap-3">
            <TouchableOpacity
              onPress={hideBackModal}
              className="flex-1 bg-gray-300 py-3 rounded-xl"
            >
              <Text className="text-gray-800 text-center font-bold text-base">
                Keep Editing
              </Text>
            </TouchableOpacity>
            
            <TouchableOpacity
              onPress={confirmBack}
              className="flex-1 bg-red-500 py-3 rounded-xl"
            >
              <Text className="text-white text-center font-bold text-base">
                Discard Changes
              </Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );

  if (loading) {
    return (
      <View className="flex-1 justify-center items-center bg-white">
        <ActivityIndicator size="large" color="#000" />
      </View>
    );
  }

  return (
    <Container {...containerProps}>
      <SafeAreaView className="flex-1 bg-white">
        <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
        <View className="flex-1 bg-gray-200">
          
          {/* === HEADER === */}
          <View 
            style={{ paddingTop: HEADER_TOP_PADDING }} 
            className="flex-row items-center justify-between bg-white px-4 py-4 border-b border-gray-200 shadow-md"
          >
            <TouchableOpacity onPress={handleBack} className="p-2">
              <MaterialCommunityIcons name="chevron-left" size={24} color="#1a1a1a" />
            </TouchableOpacity>
            
            <Text className="text-xl font-bold text-black">Edit Address</Text>
            
            <TouchableOpacity
              onPress={handleSave}
              disabled={!isDataChanged || saving || !isFormValid}
              className={`p-2 ${isDataChanged && isFormValid ? 'opacity-100' : 'opacity-50'}`}
            >
              {saving ? (
                <ActivityIndicator size="small" color="#2563EB" />
              ) : (
                <Text className={`text-base font-semibold ${isDataChanged && isFormValid ? 'text-blue-600' : 'text-gray-400'}`}>
                  Save
                </Text>
              )}
            </TouchableOpacity>
          </View>

          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : "height"}
            style={{ flex: 1 }}
            keyboardVerticalOffset={Platform.OS === "ios" ? 60 : 80}
          >
            <ScrollView 
              className="flex-1 pt-4" 
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              
              {/* === ADDRESS FORM === */}
              <View className="bg-white mx-4 p-4 rounded-xl shadow-md border border-gray-100">
                <Text className="text-xl font-bold text-gray-800 mb-4">Address Details</Text>
                
                {/* Full Name Input */}
                <View className="mb-4 border-b border-gray-300 pb-2">
                  <Text className="text-xs text-gray-500 mb-1">Full Name</Text>
                  <TextInput
                    className="text-base text-black h-10 p-0 m-0"
                    placeholder="e.g. John Doe"
                    placeholderTextColor="#A0A0A0"
                    value={fullName}
                    onChangeText={setFullName}
                    style={webInputStyle}
                    autoCapitalize="words"
                  />
                </View>

                {/* Phone Number Input */}
                <View className="mb-4 border-b border-gray-300 pb-2">
                  <Text className="text-xs text-gray-500 mb-1">Phone Number</Text>
                  <TextInput
                    className="text-base text-black h-10 p-0 m-0"
                    placeholder="e.g. 09123456789"
                    placeholderTextColor="#A0A0A0"
                    keyboardType="phone-pad"
                    value={phoneNumber}
                    onChangeText={handlePhoneChange}
                    maxLength={11}
                    style={webInputStyle}
                  />
                </View>

                {/* Address Line Input */}
                <View className="mb-4 border-b border-gray-300 pb-2">
                  <Text className="text-xs text-gray-500 mb-1">Street Address</Text>
                  <TextInput
                    className="text-base text-black min-h-20 p-0 m-0"
                    placeholder="House No., Street Name, Barangay"
                    placeholderTextColor="#A0A0A0"
                    multiline={true}
                    textAlignVertical="top"
                    value={addressLine}
                    onChangeText={setAddressLine}
                    style={webInputStyle}
                    autoCapitalize="words"
                  />
                </View>

                {/* City and Zip Code Row */}
                <View className="flex-row mb-4 gap-4">
                  {/* City Input */}
                  <View className="flex-1 border-b border-gray-300 pb-2">
                    <Text className="text-xs text-gray-500 mb-1">City</Text>
                    <TextInput
                      className="text-base text-black h-10 p-0 m-0"
                      placeholder="e.g. Manila"
                      placeholderTextColor="#A0A0A0"
                      value={city}
                      onChangeText={handleCityChange}
                      style={webInputStyle}
                      autoCapitalize="words"
                    />
                  </View>

                  {/* Zip Code Input */}
                  <View className="flex-1 border-b border-gray-300 pb-2">
                    <Text className="text-xs text-gray-500 mb-1">ZIP Code</Text>
                    <TextInput
                      className="text-base text-black h-10 p-0 m-0"
                      placeholder="e.g. 1000"
                      placeholderTextColor="#A0A0A0"
                      keyboardType="numeric"
                      value={zipCode}
                      onChangeText={handleZipCodeChange}
                      maxLength={4}
                      style={webInputStyle}
                    />
                  </View>
                </View>
              </View>

              {/* Form Validation Summary */}
              {!isFormValid && isDataChanged && (
                <View className="mx-4 mt-4 p-3 bg-amber-50 border border-amber-200 rounded-lg">
                  <View className="flex-row items-start">
                    <Feather name="info" size={16} color="#F59E0B" className="mt-0.5" />
                    <Text className="text-amber-800 text-sm ml-2 flex-1">
                      Please complete all required fields:
                      {!fullName.trim() && ' Full Name,'}
                      {getCleanedPhoneNumber().length !== 11 && ' Phone Number (11 digits),'}
                      {!addressLine.trim() && ' Street Address,'}
                      {!city.trim() && ' City,'}
                      {zipCode.length !== 4 && ' ZIP Code (4 digits)'}
                    </Text>
                  </View>
                </View>
              )}

              <View className="h-20" />
            </ScrollView>
          </KeyboardAvoidingView>

          {/* === MODALS === */}
          <AddressSuccessToast visible={showSuccess} />
          <BackConfirmationModal />
        </View>
      </SafeAreaView>
    </Container>
  );
};

// --- Address Success Toast Component ---
const AddressSuccessToast: React.FC<ToastProps> = ({ visible }) => {
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(opacity, {
      toValue: visible ? 1 : 0,
      duration: 200,
      useNativeDriver: true,
    }).start();
  }, [visible, opacity]);

  if (!visible) return null;

  return (
    <Animated.View
      style={[{ opacity }]}
      className="absolute inset-0 items-center justify-center px-6 z-50 bg-black/30" 
      pointerEvents="none" 
    >
      <View className="items-center justify-center bg-white rounded-xl p-8 shadow-2xl elevation-5 w-full max-w-xs">
        <View className="mb-3">
          <Ionicons name="checkmark-circle" size={48} color="#10B981" />
        </View>
        <Text className="text-2xl font-bold text-black text-center mb-2">
          Address Updated
        </Text>
        <Text className="text-sm text-gray-600 text-center">
          Your address has been saved successfully.
        </Text>
      </View>
    </Animated.View>
  );
};

export default Address;