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
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { decode } from 'base64-arraybuffer';
import { supabase } from '../lib/supabase';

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
  // New State to track if this is their first time
  const [isFirstTime, setIsFirstTime] = useState(true); 
  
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

  // Animation values
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.8)).current;
  const slideAnim = useRef(new Animated.Value(50)).current;

  useEffect(() => {
    if (showSplash) {
      Animated.parallel([
        Animated.timing(fadeAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
        Animated.timing(scaleAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
        Animated.timing(slideAnim, { toValue: 0, duration: 800, useNativeDriver: true })
      ]).start();
    }
  }, [showSplash]);

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        const { data } = await supabase
          .from('customers')
          .select('*')
          .eq('user_id', user.id)
          .single();

        if (data) {
          // SMART CHECK: If they already have a name, it's NOT their first time.
          if (data.first_name) {
             setIsFirstTime(false);
             setShowSplash(false); // Skip splash for editing
          } 
          else {
             // If no name, it IS first time. Show splash for 3s.
             setIsFirstTime(true);
             setTimeout(() => setShowSplash(false), 3000);
          }

          let addrParts = data.address ? data.address.split(', ') : ['', '', ''];
          if (addrParts.length < 3) addrParts = [data.address || '', '', ''];

          setFormData({
            firstName: data.first_name || '',
            lastName: data.last_name || '',
            phoneNumber: data.contact_num || '',
            address: addrParts[0] || '',
            city: addrParts[1] || '',
            zipCode: addrParts[2] || ''
          });

          if (data.avatar_url) {
            setProfilePicture(data.avatar_url);
          }
        } else {
            // No data row found? Definitely first time.
            setIsFirstTime(true);
            setTimeout(() => setShowSplash(false), 3000);
        }
      } catch (err) {
        console.log("Error fetching profile", err);
        setIsFirstTime(true);
        setTimeout(() => setShowSplash(false), 1000);
      } 
    };

    fetchProfile();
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
    if (!formData.phoneNumber.trim()) newErrors.phoneNumber = 'Phone number is required';
    if (!formData.address.trim()) newErrors.address = 'Address is required';
    if (!formData.city.trim()) newErrors.city = 'City is required';
    if (!formData.zipCode.trim()) newErrors.zipCode = 'ZIP code is required';
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const pickImage = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission required', 'We need permission to access your photos.');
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
      Alert.alert('Error', 'Failed to pick image.');
    }
  };

  const uploadImage = async (userId: string) => {
    if (!base64Image) return profilePicture; 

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

  const handleSubmit = async () => {
    Keyboard.dismiss();
    
    if (!validateForm()) {
      Alert.alert('Missing Information', 'Please fill in all required fields.');
      return;
    }

    setSaving(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('No user found');

      let avatarUrl = profilePicture; 

      if (base64Image) {
        setUploading(true);
        avatarUrl = await uploadImage(user.id);
        setUploading(false);
      }

      const { error } = await supabase
        .from('customers')
        .update({
          first_name: formData.firstName,
          last_name: formData.lastName,
          contact_num: formData.phoneNumber,
          address: `${formData.address}, ${formData.city}, ${formData.zipCode}`, 
          avatar_url: avatarUrl 
        })
        .eq('user_id', user.id);

      if (error) throw error;
      
      // ROUTING LOGIC
      const targetRoute = isFirstTime ? '/(tabs)/home' : '/(tabs)/profile';
      const successMessage = isFirstTime ? 'Profile Created, Welcome to Cliftunes' : 'Profile Updated Successfully';

      if (Platform.OS === 'web') {
        window.alert(successMessage);
        router.replace(targetRoute); 
      } else {
        Alert.alert(
          'Success!',
          isFirstTime ? 'Your account is ready.' : 'Your changes have been saved.',
          [{ text: "OK", onPress: () => router.replace(targetRoute) }]
        );
      }

    } catch (error: any) {
      console.error(error);
      Alert.alert('Error', error.message || 'Failed to update profile.');
    } finally {
      setSaving(false);
      setUploading(false);
    }
  };

  const getInputStyle = (field: keyof ProfileFormData, hasValue: boolean) => {
    if (errors[field]) return 'border-red-500 bg-red-50';
    return hasValue ? 'border-gray-300 bg-gray-50' : 'border-gray-300 bg-white';
  };

  const isFormValid = 
    formData.firstName.trim() && 
    formData.lastName.trim() && 
    formData.phoneNumber.trim() &&
    formData.address.trim() &&
    formData.city.trim() &&
    formData.zipCode.trim();

  if (showSplash) {
    return (
      <SafeAreaView className="flex-1 bg-blue-600">
        <View className="flex-1 items-center justify-center px-8">
          <Animated.View 
            style={{ opacity: fadeAnim, transform: [{ scale: scaleAnim }, { translateY: slideAnim }] }}
            className="items-center w-full"
          >
            <View className="w-40 h-40 bg-white/10 rounded-full items-center justify-center mb-8 border-4 border-white/20">
              <View className="w-32 h-32 bg-white rounded-full items-center justify-center">
                <Feather name="user-check" size={80} color="#2563EB" />
              </View>
            </View>
            <Text className="text-5xl font-bold text-white text-center mb-4">Welcome to</Text>
            <Text className="text-6xl font-extrabold text-white text-center mb-6">Cliftunes</Text>
            
            <View className="flex-row items-center space-x-4 bg-white/10 px-6 py-4 rounded-2xl mt-8">
              <ActivityIndicator size="large" color="#FFFFFF" />
              <View>
                <Text className="text-white font-semibold text-lg">Loading Profile...</Text>
              </View>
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
          {/* Dynamic Header */}
          <Text className="text-3xl font-bold text-gray-900 text-center mb-3">
             {isFirstTime ? 'Complete Your Profile' : 'Edit Profile'}
          </Text>
          <Text className="text-gray-600 text-center text-base">
             {isFirstTime ? 'All fields are required (except photo)' : 'Update your personal details'}
          </Text>
        </View>

        <View className="p-6 space-y-10">
          <View className="items-center">
            <View className="relative">
              {profilePicture ? (
                <Image 
                  source={{ uri: profilePicture }} 
                  className="w-32 h-32 rounded-full border-4 border-blue-500"
                />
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
            </View>

            <TouchableOpacity 
              onPress={pickImage}
              className={`flex-row items-center px-6 py-3 rounded-xl mt-6 bg-blue-600`}
            >
              <Feather name="camera" size={20} color="#FFFFFF" />
              <Text className="text-white font-medium ml-2">
                {profilePicture ? 'Change Photo' : 'Upload Photo'}
              </Text>
            </TouchableOpacity>
          </View>

          <View>
            <Text className="text-xl font-semibold text-gray-900 mb-6">Personal Information</Text>
            <View className="space-y-8">
              <View className="flex-row space-x-5">
                <View className="flex-1">
                  <Text className="text-gray-700 font-medium mb-4">First Name *</Text>
                  <TextInput
                    value={formData.firstName}
                    onChangeText={(text) => handleInputChange('firstName', text)}
                    placeholder="Mang"
                    className={`border-2 rounded-xl px-5 py-5 text-gray-900 text-base ${getInputStyle('firstName', !!formData.firstName)}`}
                  />
                </View>
                <View className="flex-1">
                  <Text className="text-gray-700 font-medium mb-4">Last Name *</Text>
                  <TextInput
                    value={formData.lastName}
                    onChangeText={(text) => handleInputChange('lastName', text)}
                    placeholder="Juan"
                    className={`border-2 rounded-xl px-5 py-5 text-gray-900 text-base ${getInputStyle('lastName', !!formData.lastName)}`}
                  />
                </View>
              </View>

              <View>
                <Text className="text-gray-700 font-medium mb-4">Phone Number *</Text>
                <TextInput
                  value={formData.phoneNumber}
                  onChangeText={(text) => handleInputChange('phoneNumber', text)}
                  placeholder="0917 123 4567"
                  keyboardType="phone-pad"
                  className={`border-2 rounded-xl px-5 py-5 text-gray-900 text-base ${getInputStyle('phoneNumber', !!formData.phoneNumber)}`}
                />
              </View>
            </View>
          </View>

          <View>
            <Text className="text-xl font-semibold text-gray-900 mb-6">Address Information</Text>
            <View className="space-y-8">
              <View>
                <Text className="text-gray-700 font-medium mb-4">Street Address *</Text>
                <TextInput
                  value={formData.address}
                  onChangeText={(text) => handleInputChange('address', text)}
                  placeholder="House No., Street Name"
                  className={`border-2 rounded-xl px-5 py-5 text-gray-900 text-base ${getInputStyle('address', !!formData.address)}`}
                />
              </View>

              <View className="flex-row space-x-5">
                <View className="flex-1">
                  <Text className="text-gray-700 font-medium mb-4">City *</Text>
                  <TextInput
                    value={formData.city}
                    onChangeText={(text) => handleInputChange('city', text)}
                    placeholder="Manila"
                    className={`border-2 rounded-xl px-5 py-5 text-gray-900 text-base ${getInputStyle('city', !!formData.city)}`}
                  />
                </View>
                <View className="flex-1">
                  <Text className="text-gray-700 font-medium mb-4">ZIP Code *</Text>
                  <TextInput
                    value={formData.zipCode}
                    onChangeText={(text) => handleInputChange('zipCode', text)}
                    placeholder="1000"
                    keyboardType="numeric"
                    className={`border-2 rounded-xl px-5 py-5 text-gray-900 text-base ${getInputStyle('zipCode', !!formData.zipCode)}`}
                  />
                </View>
              </View>
            </View>
          </View>

          <View className="pt-6 pb-10">
            <TouchableOpacity
              onPress={handleSubmit}
              disabled={!isFormValid || saving}
              className={`rounded-xl py-5 items-center ${
                isFormValid && !saving ? 'bg-blue-600' : 'bg-gray-400'
              }`}
            >
              {saving ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text className="text-white text-lg font-bold">
                    {isFirstTime ? 'Complete Setup & Get Started' : 'Save Changes'}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

export default User_Setup;