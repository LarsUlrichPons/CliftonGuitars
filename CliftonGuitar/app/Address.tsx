import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  BackHandler,
  Keyboard,
  Modal,
  Platform,
  ScrollView,
  StatusBar,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../lib/supabase';

const Address = () => {
  const router = useRouter();
  
  // State for input fields
  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [addressLine, setAddressLine] = useState('');
  
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Keep track of original data to detect changes
  const [originalData, setOriginalData] = useState<any>({});

  // Back Handler Modal State
  const [showBackModal, setShowBackModal] = useState(false);
  const [backFadeAnim] = useState(new Animated.Value(0));

  // Dynamic top padding for consistent header height
  const HEADER_TOP_PADDING = Platform.OS === 'android' ? (StatusBar.currentHeight || 50) + 10 : 60;
  
  // Phone number formatting function
  const formatPhoneNumber = (value: string) => {
    // remove any non-numeric characters
    const cleaned = value.replace(/\D/g, '');
    // limit to max 11 digits
    const limited = cleaned.slice(0, 11);
    // auto-format: 0912-345-6789
    if (limited.length <= 4) return limited;
    if (limited.length <= 7) return `${limited.slice(0,4)}-${limited.slice(4)}`;
    return `${limited.slice(0,4)}-${limited.slice(4,7)}-${limited.slice(7)}`;
  };

  // Handle phone number change
  const handlePhoneChange = (text: string) => {
    const formatted = formatPhoneNumber(text);
    setPhoneNumber(formatted);
  };

  // Get cleaned phone number (without dashes) for validation and storage
  const getCleanedPhoneNumber = () => {
    return phoneNumber.replace(/\D/g, '').slice(0, 11);
  };

  // Form validation - use cleaned phone number for validation
  const isFormValid = fullName.trim() !== '' && getCleanedPhoneNumber().length > 9 && addressLine.trim() !== '';

  // Detect changes - compare with cleaned phone number
  const isDataChanged = 
    fullName !== (originalData.fullName || "") || 
    getCleanedPhoneNumber() !== (originalData.phoneNumber || "") ||
    addressLine !== (originalData.addressLine || "");

  // Capitalize first letter of each word for names
  const formatName = (name: string) => {
    return name
      .trim()
      .split(' ')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join(' ');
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
          // Combine First & Last name for the single input
          const combinedName = `${data.first_name || ''} ${data.last_name || ''}`.trim();
          setFullName(combinedName);
          
          // Format the phone number for display
          if (data.contact_num) {
            const formattedPhone = formatPhoneNumber(data.contact_num);
            setPhoneNumber(formattedPhone);
          } else {
            setPhoneNumber('');
          }
          
          setAddressLine(data.address || '');
          
          // Store original data for change detection (store cleaned version for phone)
          setOriginalData({
            fullName: combinedName,
            phoneNumber: data.contact_num || '', // Store the raw phone number
            addressLine: data.address || ''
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

  // 2. Back Handler Effect
  useEffect(() => {
    const onBackPress = () => {
      if (isDataChanged) {
        showBackConfirmation();
        return true; // Prevent default back behavior
      }
      return false; // Allow default back behavior
    };

    const backHandler = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => backHandler.remove();
  }, [isDataChanged]);

  // 3. Back Confirmation Modal Functions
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
    // Discard changes and go back
    router.back();
  };

  const cancelBack = () => {
    hideBackModal();
    // Stay on the page, keep changes
  };

  // 4. Handle Back Button (Chevron)
  const handleBack = () => {
    if (isDataChanged) {
      showBackConfirmation();
    } else {
      router.back();
    }
  };

  // 5. Save Data
  const handleSave = async () => {
    if (!isFormValid) {
      Alert.alert('Error', 'Please fill in all required address details.');
      return;
    }

    Keyboard.dismiss();
    setSaving(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("No user logged in");

      // Format data before saving
      const formattedName = formatName(fullName);
      const cleanedPhone = getCleanedPhoneNumber(); // Get cleaned phone number without dashes

      // Split Full Name back into First/Last (Basic logic: First word is first name, rest is last)
      const nameParts = formattedName.trim().split(' ');
      const firstName = nameParts[0];
      const lastName = nameParts.slice(1).join(' ') || ''; 

      const { error } = await supabase
        .from('customers')
        .update({
          first_name: firstName,
          last_name: lastName,
          contact_num: cleanedPhone, // Store cleaned phone number
          address: addressLine.trim()
        })
        .eq('user_id', user.id);

      if (error) throw error;

      Alert.alert("Success", "Address updated successfully!", [
        { text: "OK", onPress: () => router.back() }
      ]);

    } catch (error: any) {
      Alert.alert("Error", error.message || "Failed to update address.");
    } finally {
      setSaving(false);
    }
  };

  // Handle input changes
  const handleFullNameChange = (text: string) => {
    setFullName(text);
  };

  // Back Confirmation Modal Component
  const BackConfirmationModal = () => (
    <Modal
      visible={showBackModal}
      transparent
      animationType="none"
      onRequestClose={cancelBack}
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
              onPress={cancelBack}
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
    <SafeAreaView className="flex-1 bg-white">
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
      <View className="flex-1 bg-gray-200">
        
        {/* === HEADER === */}
        <View 
          style={{ paddingTop: HEADER_TOP_PADDING }} 
          className="flex-row items-center justify-between bg-white px-4 py-4 border-b border-gray-200 shadow-md"
        >
          <TouchableOpacity
            onPress={handleBack}
            className="p-2"
          >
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
        
        <ScrollView className="flex-1 pt-4" keyboardShouldPersistTaps="handled">
          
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
                onChangeText={handleFullNameChange}
                returnKeyType="next"
              />
            </View>

            {/* Phone Number Input */}
            <View className="mb-4 border-b border-gray-300 pb-2">
              <Text className="text-xs text-gray-500 mb-1">Phone Number</Text>
              <TextInput
                className="text-base text-black h-10 p-0 m-0"
                placeholder="e.g. 0917-123-4567"
                placeholderTextColor="#A0A0A0"
                keyboardType="phone-pad"
                value={phoneNumber}
                onChangeText={handlePhoneChange}
                returnKeyType="next"
                maxLength={13}
              />
            </View>

            {/* Address Details Input */}
            <View className="mb-4 border-b border-gray-300 pb-2">
              <Text className="text-xs text-gray-500 mb-1">Delivery Address</Text>
              <TextInput
                className="text-base text-black min-h-20 p-0 m-0"
                placeholder="House No, Street Name, Barangay, City, Zip Code"
                placeholderTextColor="#A0A0A0"
                multiline={true}
                textAlignVertical="top"
                value={addressLine}
                onChangeText={setAddressLine}
                returnKeyType="done"
              />
            </View>
          </View>
          
          <View className="h-20" />
        </ScrollView>

        {/* Back Confirmation Modal */}
        <BackConfirmationModal />
      </View>
    </SafeAreaView>
  );
};

export default Address;