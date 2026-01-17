import { Feather, MaterialIcons } from '@expo/vector-icons';
import { decode } from 'base64-arraybuffer';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  BackHandler,
  Image,
  ImageBackground,
  Keyboard,
  Modal,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../../lib/supabase';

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
  const isFirstTime = true; 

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
  const [base64Image, setBase64Image] = useState<string | null>(null); 
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Custom Modal States
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [modalConfig, setModalConfig] = useState({
    title: '',
    message: '',
    type: 'success' as 'success' | 'error' | 'info'
  });
  const [fadeAnim] = useState(new Animated.Value(0));

  // Cancel Setup Modal State
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelFadeAnim] = useState(new Animated.Value(0));

  // Animation values
  const splashFadeAnim = useRef(new Animated.Value(0)).current;
  const splashScaleAnim = useRef(new Animated.Value(0.8)).current;
  const splashSlideAnim = useRef(new Animated.Value(50)).current;

  // Check if user has entered any data
  const hasDataEntered = 
    formData.firstName.trim().length > 0 ||
    formData.lastName.trim().length > 0 ||
    formData.phoneNumber.length > 0 ||
    formData.address.trim().length > 0 ||
    formData.city.trim().length > 0 ||
    formData.zipCode.length > 0 ||
    profilePicture !== null;

  // 1. SPLASH ANIMATION EFFECT
  useEffect(() => {
    if (showSplash) {
      Animated.parallel([
        Animated.timing(splashFadeAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
        Animated.timing(splashScaleAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
        Animated.timing(splashSlideAnim, { toValue: 0, duration: 800, useNativeDriver: true })
      ]).start();
      
      setTimeout(() => setShowSplash(false), 3000);
    }
  }, [showSplash]);

  // 2. BACK BUTTON HANDLER EFFECT
  useEffect(() => {
    const onBackPress = () => {
      showCancelConfirmation();
      return true; 
    };

    const backHandler = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => backHandler.remove(); 
  }, []);

  const handleInputChange = (field: keyof ProfileFormData, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: undefined }));
    }
  };

  const validateForm = (): boolean => {
    const newErrors: FormErrors = {};
    if (!formData.firstName.trim()) newErrors.firstName = 'First name is required';
    if (!formData.lastName.trim()) newErrors.lastName = 'Last name is required';

    if (!formData.phoneNumber.trim()){
      newErrors.phoneNumber = 'Phone number is required';
    }
    // Strict 11-digit validation (no dashes)
    if (!/^\d{11}$/.test(formData.phoneNumber)) {
      newErrors.phoneNumber = 'Phone number must be 11 digits';
    }

    if (!formData.address.trim()) newErrors.address = 'Address is required';
    if (!formData.city.trim()) newErrors.city = 'City is required';
    
    // ZIP code validation - must be exactly 4 digits
    if (!formData.zipCode.trim()) {
      newErrors.zipCode = 'ZIP code is required';
    } else if (!/^\d{4}$/.test(formData.zipCode)) {
      newErrors.zipCode = 'ZIP code must be 4 digits';
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const formatName = (value: string) => {
    let cleaned = value.replace(/[^A-Za-z\s]/g, '');
    cleaned = cleaned.replace(/\s+/g, ' ').trim();
    return cleaned.replace(/\b\w/g, (char) => char.toUpperCase());
  };

  const handleFirstNameChange = (text: string) => {
    const formatted = formatName(text);
    setFormData({ ...formData, firstName: formatted });
  };

  const handleLastNameChange = (text: string) => {
    const formatted = formatName(text);
    setFormData({ ...formData, lastName: formatted });
  };

  // --- STRICT NUMBER FORMATTING (No Dashes) ---
  const formatPhoneNumber = (value: string) => {
    // 1. Remove all non-digits
    const cleaned = value.replace(/\D/g, '');
    // 2. Limit to 11 digits
    return cleaned.slice(0, 11);
  };

  const handlePhoneChange = (text: string) => {
    const formatted = formatPhoneNumber(text);
    setFormData({ ...formData, phoneNumber: formatted });
  };

  // Format ZIP code to numbers only (max 4 digits)
  const handleZipCodeChange = (text: string) => {
    const formatted = text.replace(/\D/g, '').slice(0, 4);
    setFormData({ ...formData, zipCode: formatted });
  };

  const pickImage = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        showCustomAlert('Permission Required', 'We need permission to access your photos.', 'info');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.5,
        base64: true,
      });

      if (!result.canceled && result.assets[0]) {
        setProfilePicture(result.assets[0].uri);
        setBase64Image(result.assets[0].base64 || null);
      }
    } catch (error) {
      showCustomAlert('Error', 'Failed to pick image.', 'error');
    }
  };

  const uploadImage = async (userId: string) => {
    if (!base64Image) return null; 

    try {
      const fileName = `${userId}/${Date.now()}.jpg`;
      const contentType = 'image/jpeg';

      const { error } = await supabase.storage
        .from('profile_avatars') 
        .upload(fileName, decode(base64Image), { contentType });

      if (error) throw error;

      const { data } = supabase.storage.from('profile_avatars').getPublicUrl(fileName);
      return `${data.publicUrl}?t=${new Date().getTime()}`;
    } catch (error) {
      console.log('Upload Error', error);
      return null;
    }
  };

  // Custom Modal Functions
  const showCustomAlert = (title: string, message: string, type: 'success' | 'error' | 'info' = 'info') => {
    if (Platform.OS === 'web') {
      window.alert(`${title}\n\n${message}`);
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

  const hideCustomAlert = useCallback(() => {
    Animated.timing(fadeAnim, {
      toValue: 0,
      duration: 200,
      useNativeDriver: true,
    }).start(() => {
      setShowSuccessModal(false);
    });
  }, [fadeAnim]);

  const showCancelConfirmation = useCallback(() => {
    setShowCancelModal(true);
    Animated.timing(cancelFadeAnim, {
      toValue: 1,
      duration: 300,
      useNativeDriver: true,
    }).start();
  }, [cancelFadeAnim]);

  const hideCancelConfirmation = useCallback(() => {
    Animated.timing(cancelFadeAnim, {
      toValue: 0,
      duration: 200,
      useNativeDriver: true,
    }).start(() => {
      setShowCancelModal(false);
    });
  }, [cancelFadeAnim]);

  const handleCancelSetup = async () => {
    try {
      await supabase.auth.signOut();
      router.replace('/Client_side/login');
    } catch (error) {
      router.replace('/Client_side/login');
    }
  };

  const handleSubmit = async () => {
    Keyboard.dismiss();
    
    if (!validateForm()) {
      showCustomAlert('Missing Information', 'Please fill in all required fields correctly.', 'error');
      return;
    }

    setSaving(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('No user found');

      let avatarUrl = null; 
      
      if (base64Image) {
        setUploading(true);
        avatarUrl = await uploadImage(user.id);
        setUploading(false);
      }

      const formattedData = {
        firstName: formData.firstName.trim(),
        lastName: formData.lastName.trim(),
        phoneNumber: formData.phoneNumber, // Already stripped of non-digits
        address: formData.address,
        city: formData.city,
        zipCode: formData.zipCode
      };

      const { error } = await supabase
        .from('customers')
        .update({
          first_name: formattedData.firstName,
          last_name: formattedData.lastName,
          contact_num: formattedData.phoneNumber,
          address: `${formattedData.address}, ${formattedData.city}, ${formattedData.zipCode}`,
          avatar_url: avatarUrl
        })
        .eq('user_id', user.id);

      if (error) throw error;
      
      if (Platform.OS === 'web') {
         window.alert("Success! Your profile setup is complete! Welcome to Cliftunes.");
         router.replace('/(tabs)/home');
      } else {
         showCustomAlert(
           'Success!',
           'Your profile setup is complete! Welcome to Cliftunes.',
           'success'
         );
      }

    } catch (error: any) {
      console.error(error);
      showCustomAlert('Error', error.message || 'Failed to save profile.', 'error');
    } finally {
      setSaving(false);
      setUploading(false);
    }
  };

  const CustomModal = () => (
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
              modalConfig.type === 'success' ? 'bg-green-100' :
              modalConfig.type === 'error' ? 'bg-red-100' : 'bg-blue-100'
            }`}>
              <Feather 
                name={
                  modalConfig.type === 'success' ? 'check-circle' :
                  modalConfig.type === 'error' ? 'x-circle' : 'info'
                } 
                size={24} 
                color={
                  modalConfig.type === 'success' ? '#10B981' :
                  modalConfig.type === 'error' ? '#EF4444' : '#3B82F6'
                } 
              />
            </View>
            <Text className="text-xl font-bold text-gray-800 text-center">{modalConfig.title}</Text>
          </View>
          <View className="items-center mb-6">
            <Text className="text-base text-gray-600 text-center leading-6">{modalConfig.message}</Text>
          </View>
          <TouchableOpacity
            onPress={() => {
              if (modalConfig.type === 'success') {
                router.replace('/(tabs)/home');
              }
              hideCustomAlert();
            }}
            className={`py-3 rounded-xl ${
              modalConfig.type === 'success' ? 'bg-green-500' :
              modalConfig.type === 'error' ? 'bg-red-500' : 'bg-blue-500'
            }`}
          >
            <Text className="text-white text-center font-bold text-base">OK</Text>
          </TouchableOpacity>
        </Animated.View>
      </View>
    </Modal>
  );

  const CancelSetupModal = () => (
    <Modal
      visible={showCancelModal}
      transparent
      animationType="none"
      onRequestClose={hideCancelConfirmation}
    >
      <View className="flex-1 justify-center items-center bg-black/50">
        <Animated.View 
          style={{ 
            opacity: cancelFadeAnim,
            transform: [{ scale: cancelFadeAnim.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) }]
          }}
          className="bg-white rounded-2xl p-6 mx-4 w-80 shadow-lg"
        >
          <View className="items-center mb-4">
            <View className="w-12 h-12 bg-yellow-100 rounded-full items-center justify-center mb-3">
              <Feather name="alert-triangle" size={24} color="#F59E0B" />
            </View>
            <Text className="text-xl font-bold text-gray-800 text-center">Cancel Setup?</Text>
          </View>
          <View className="items-center mb-6">
            <Text className="text-base text-gray-600 text-center leading-6">
              Are you sure you want to cancel? You will be logged out.
            </Text>
          </View>
          <View className="flex-row space-x-3 gap-3">
            <TouchableOpacity onPress={hideCancelConfirmation} className="flex-1 bg-gray-300 py-3 rounded-xl">
              <Text className="text-gray-800 text-center font-bold text-base">Continue</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={handleCancelSetup} className="flex-1 bg-red-500 py-3 rounded-xl">
              <Text className="text-white text-center font-bold text-base">Log Out</Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );

  const getInputStyle = (field: keyof ProfileFormData) => 
    errors[field] ? 'border-red-500 bg-red-50' : 'border-gray-300 bg-white';

  if (showSplash) {
    return (
      <SafeAreaView className="flex-1 bg-[#2E2F2A]">
        <View className="flex-1 items-center justify-center px-8">
          <Animated.View style={{ opacity: splashFadeAnim, transform: [{ scale: splashScaleAnim }, { translateY: splashSlideAnim }] }} className="items-center w-full">
            <View className="w-40 h-40 bg-white/10 rounded-full items-center justify-center mb-8 border-4 border-white/20">
              <View className="w-32 h-32 bg-white rounded-full items-center justify-center">
                <MaterialIcons name="verified-user" size={80} color="black" />
              </View>
            </View>
            <Text className="text-5xl font-bold text-white text-center mb-4">Welcome to</Text>
            <Text className="text-6xl font-extrabold text-white text-center mb-6">Cliftunes</Text>
            <View className="flex-row items-center space-x-4 bg-white/10 px-6 py-4 rounded-2xl mt-8">
              <ActivityIndicator size="large" color="#FFFFFF" />
              <View><Text className="text-white font-semibold text-lg">Loading Profile...</Text></View>
            </View>
          </Animated.View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-white">
      <ScrollView className="flex-1" contentContainerStyle={{ flexGrow: 1 }} showsVerticalScrollIndicator={false}>
        <View className="bg-white px-6 py-8 border-b border-gray-200">
          <Text className="text-3xl font-bold text-gray-900 text-center mb-3">Complete Your Profile</Text>
          <Text className="text-gray-600 text-center text-base">All fields are required (except photo)</Text>
        </View>

        <View className="p-6 space-y-10">
          <View className="items-center">
            <TouchableOpacity onPress={pickImage} className="relative">
              {profilePicture ? (
                <Image source={{ uri: profilePicture }} className="w-32 h-32 rounded-full border-4 border-blue-500" />
              ) : (
                <View className={`w-32 h-32 rounded-full border-4 border-dashed items-center justify-center border-gray-300 bg-gray-50`}>
                  <Feather name="user" size={48} color={'#9CA3AF'} />
                </View>
              )}
              {uploading && (
                 <View className="absolute inset-0 bg-black/40 rounded-full items-center justify-center">
                    <ActivityIndicator color="#fff" />
                 </View>
              )}
            </TouchableOpacity>
            <TouchableOpacity onPress={pickImage} className={`flex-row items-center px-6 py-3 rounded-xl mt-6 bg-[#FF9500]`}>
              <Feather name="camera" size={20} color="#FFFFFF" />
              <Text className="text-white font-medium ml-2">{profilePicture ? 'Change Photo' : 'Upload Photo'}</Text>
            </TouchableOpacity>
          </View>

          <View>
            <Text className="text-xl font-semibold text-gray-900 my-6">Personal Information</Text>
            <View className="space-y-8">
              <View className="flex-row space-x-5 gap-5">
                <View className="flex-1">
                  <Text className="text-gray-700 font-medium mb-4">First Name *</Text>
                  <TextInput
                        className="capitalize border border-gray-300 rounded-lg p-3 text-base"
                        value={formData.firstName}
                        onChangeText={handleFirstNameChange}
                        placeholder="Enter first name"
                        autoCapitalize="words"
                      />
                </View>
                <View className="flex-1">
                  <Text className="text-gray-700 font-medium mb-4">Last Name *</Text>
                  <TextInput
                        value={formData.lastName}
                        onChangeText={handleLastNameChange}
                        placeholder="Juan"
                        autoCapitalize="words"
                        className={`capitalize border border-gray-300 rounded-lg p-3 text-base ${getInputStyle('lastName')}`}
                      />
                </View>
              </View>
              <View>
                <Text className="text-gray-700 font-medium my-4">Phone Number *</Text>
                <TextInput
                      placeholder="Enter phone number"
                      keyboardType="numeric"
                      value={formData.phoneNumber}
                      onChangeText={handlePhoneChange}
                      maxLength={11}
                      className={`border border-gray-300 rounded-lg p-3 text-base ${getInputStyle('phoneNumber')}`}
                    />
              </View>
            </View>
          </View>

          <View>
            <Text className="text-xl font-semibold text-gray-900 my-4">Address Information</Text>
            <View className="space-y-8">
              <View>
                <Text className="text-gray-700 font-medium mb-4">Street Address *</Text>
                <TextInput 
                  value={formData.address} 
                  onChangeText={(t) => handleInputChange('address', t)} 
                  placeholder="House No., Street Name" 
                  autoCapitalize="words"
                  className={`border-2 rounded-xl px-5 py-5 text-gray-900 text-base ${getInputStyle('address')}`} 
                />
              </View>
              <View className="flex-row space-x-5 gap-3 my-3">
                <View className="flex-1">
                  <Text className="text-gray-700 font-medium mb-4">City *</Text>
                  <TextInput 
                    value={formData.city} 
                    onChangeText={(t) => handleInputChange('city', t)} 
                    placeholder="Manila" 
                    autoCapitalize="words"
                    className={`capitalize border-2 rounded-xl px-5 py-5 text-gray-900 text-base ${getInputStyle('city')}`} 
                  />
                </View>
                <View className="flex-1">
                  <Text className="text-gray-700 font-medium mb-4">ZIP Code *</Text>
                  <TextInput 
                    value={formData.zipCode} 
                    onChangeText={handleZipCodeChange} 
                    placeholder="1000" 
                    keyboardType="numeric" 
                    maxLength={4}
                    className={`border-2 rounded-xl px-5 py-5 text-gray-900 text-base ${getInputStyle('zipCode')}`} 
                  />
                </View>
              </View>
            </View>
          </View>

          <View className="pt-6 pb-10">
            <TouchableOpacity 
              onPress={handleSubmit} 
              disabled={uploading || saving || !hasDataEntered} 
              className={`rounded-xl py-5 items-center ${(saving || !hasDataEntered) ? 'bg-gray-400' : 'bg-[#eb7100]'}`}
            >
              {saving ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text className="text-white text-lg font-bold">
                  {!hasDataEntered ? 'Fill in Required Fields' : 'Complete Setup'}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
      <CustomModal />
      <CancelSetupModal />
    </SafeAreaView>
  );
};

export default User_Setup;