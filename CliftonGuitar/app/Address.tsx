import { Feather, MaterialCommunityIcons, Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useState, useRef, useCallback } from 'react';
import {
  ActivityIndicator,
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
  View,
  TouchableWithoutFeedback
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../lib/supabase';

interface ToastProps {
    visible: boolean;
}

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

  // NEW: Success/Error Modal State
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [modalConfig, setModalConfig] = useState({
    title: '',
    message: '',
    type: 'success' as 'success' | 'error'
  });
  const [fadeAnim] = useState(new Animated.Value(0));

  const HEADER_TOP_PADDING = Platform.OS === 'android' ? (StatusBar.currentHeight || 50) + 10 : 60;
  
  // Phone number formatting
  const formatPhoneNumber = (value: string) => {
    const cleaned = value.replace(/\D/g, '');
    const limited = cleaned.slice(0, 11);
    if (limited.length <= 4) return limited;
    if (limited.length <= 7) return `${limited.slice(0,4)}-${limited.slice(4)}`;
    return `${limited.slice(0,4)}-${limited.slice(4,7)}-${limited.slice(7)}`;
  };

  const handlePhoneChange = (text: string) => {
    const formatted = formatPhoneNumber(text);
    setPhoneNumber(formatted);
  };

  const getCleanedPhoneNumber = () => {
    return phoneNumber.replace(/\D/g, '').slice(0, 11);
  };

  const isFormValid = fullName.trim() !== '' && getCleanedPhoneNumber().length > 9 && addressLine.trim() !== '';

  const isDataChanged = 
    fullName !== (originalData.fullName || "") || 
    getCleanedPhoneNumber() !== (originalData.phoneNumber || "") ||
    addressLine !== (originalData.addressLine || "");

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
          
          setAddressLine(data.address || '');
          
          setOriginalData({
            fullName: combinedName,
            phoneNumber: data.contact_num || '',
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

  // 3. Modal Functions
  const showCustomAlert = (title: string, message: string, type: 'success' | 'error') => {
    // Web fallback to ensure navigation works
    if (Platform.OS === 'web') {
        window.alert(`${title}\n\n${message}`);
        if (type === 'success') {
            router.back();
        }
        return;
    }

    setModalConfig({ title, message, type });
    setShowSuccessModal(true);
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 300,
      useNativeDriver: true,
    }).start();
  };

  const hideCustomAlert = () => {
    Animated.timing(fadeAnim, {
      toValue: 0,
      duration: 200,
      useNativeDriver: true,
    }).start(() => {
      setShowSuccessModal(false);
      // If success, navigate back after closing modal
      if (modalConfig.type === 'success') {
        router.back();
      }
    });
  };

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

  // 4. Save Data
  const handleSave = async () => {
    if (!isFormValid) {
      showCustomAlert('Error', 'Please fill in all required address details.', 'error');
      return;
    }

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

      const { error } = await supabase
        .from('customers')
        .update({
          first_name: firstName,
          last_name: lastName,
          contact_num: cleanedPhone,
          address: addressLine.trim()
        })
        .eq('user_id', user.id);

      if (error) throw error;

      // FIX: Update original data immediately so back handler doesn't trigger
      setOriginalData({
        fullName: formattedName,
        phoneNumber: cleanedPhone,
        addressLine: addressLine.trim()
      });

      showCustomAlert("Success", "Address updated successfully!", "success");

    } catch (error: any) {
      showCustomAlert("Error", error.message || "Failed to update address.", "error");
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
                  onChangeText={setFullName}
                  style={webInputStyle}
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
                  maxLength={13}
                  style={webInputStyle}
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
                  style={webInputStyle}
                />
              </View>
            </View>
            
            <View className="h-20" />
          </ScrollView>

          {/* === MODALS === */}
          
          {/* Success/Error Modal */}
          <Modal
            visible={showSuccessModal}
            transparent
            animationType="none"
            onRequestClose={hideCustomAlert}
          >
            <View className="flex-1 justify-center items-center bg-black/50">
                <Animated.View 
                style={{ 
                    opacity: fadeAnim,
                    transform: [{ scale: fadeAnim.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) }]
                }}
                className="bg-white rounded-2xl p-6 mx-4 w-80 shadow-lg"
                >
                <View className="items-center mb-4">
                    <View className={`w-12 h-12 rounded-full items-center justify-center mb-3 ${
                    modalConfig.type === 'success' ? 'bg-green-100' : 'bg-red-100'
                    }`}>
                    <Feather 
                        name={modalConfig.type === 'success' ? 'check-circle' : 'x-circle'} 
                        size={24} 
                        color={modalConfig.type === 'success' ? '#10B981' : '#EF4444'} 
                    />
                    </View>
                    <Text className="text-xl font-bold text-gray-800 text-center">{modalConfig.title}</Text>
                </View>
                <View className="items-center mb-6">
                    <Text className="text-base text-gray-600 text-center leading-6">{modalConfig.message}</Text>
                </View>
                <TouchableOpacity
                    onPress={hideCustomAlert}
                    className={`py-3 rounded-xl ${
                    modalConfig.type === 'success' ? 'bg-green-500' : 'bg-red-500'
                    }`}
                >
                    <Text className="text-white text-center font-bold text-base px-8">OK</Text>
                </TouchableOpacity>
                </Animated.View>
            </View>
          </Modal>

          {/* Unsaved Changes Modal */}
          <Modal
            visible={showBackModal}
            transparent
            animationType="none"
            onRequestClose={() => setShowBackModal(false)}
          >
            <View className="flex-1 justify-center items-center bg-black/50">
              <Animated.View 
                style={{ opacity: backFadeAnim, transform: [{ scale: backFadeAnim.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) }] }}
                className="bg-white rounded-2xl p-6 mx-4 w-80 shadow-lg"
              >
                <View className="items-center mb-4">
                  <View className="w-12 h-12 bg-yellow-100 rounded-full items-center justify-center mb-3">
                    <Feather name="alert-triangle" size={24} color="#F59E0B" />
                  </View>
                  <Text className="text-xl font-bold text-gray-800 text-center">Unsaved Changes</Text>
                </View>
                <View className="items-center mb-6">
                  <Text className="text-base text-gray-600 text-center leading-6">
                    You have unsaved changes. Are you sure you want to leave?
                  </Text>
                </View>
                <View className="flex-row space-x-3 gap-3">
                  <TouchableOpacity onPress={() => setShowBackModal(false)} className="flex-1 bg-gray-300 py-3 rounded-xl">
                    <Text className="text-gray-800 text-center font-bold text-base">Keep Editing</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={confirmBack} className="flex-1 bg-red-500 py-3 rounded-xl">
                    <Text className="text-white text-center font-bold text-base">Discard</Text>
                  </TouchableOpacity>
                </View>
              </Animated.View>
            </View>
          </Modal>

        </View>
      </SafeAreaView>
    </Container>
  );
};

export default Address;