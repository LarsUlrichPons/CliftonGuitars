import { Feather, Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { decode } from 'base64-arraybuffer';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  BackHandler,
  Image,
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
  View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../lib/supabase';

interface ToastProps {
    visible: boolean;
}

const EditProfile = () => {
  const router = useRouter();
  
  // Loading States
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  
  // Form Data
  const [profileImage, setProfileImage] = useState<string | null>(null); 
  const [base64Image, setBase64Image] = useState<string | null>(null);
  
  const [username, setUsername] = useState("");
  const [firstname, setFirstname] = useState("");
  const [lastname, setLastname] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState('**********'); // Just visual
  
  // Validation States
  const [errors, setErrors] = useState({
    username: '',
    firstname: '',
    lastname: '',
    phone: ''
  });
  
  const [showSuccess, setShowSuccess] = useState(false); 
  
  // Keep track of original data to detect changes
  const [originalData, setOriginalData] = useState<any>({});

  // Modal States
  const [showBackModal, setShowBackModal] = useState(false);
  const [backFadeAnim] = useState(new Animated.Value(0));

  const HEADER_TOP_PADDING = Platform.OS === 'android' ? (StatusBar.currentHeight || 50) + 10 : 60;

  // Validation function
  const validateForm = () => {
    const newErrors = {
      username: '',
      firstname: '',
      lastname: '',
      phone: ''
    };

    let isValid = true;

    // Username validation
    if (!username.trim()) {
      newErrors.username = 'Username is required';
      isValid = false;
    }

    // First name validation
    if (!firstname.trim()) {
      newErrors.firstname = 'First name is required';
      isValid = false;
    }

    // Last name validation
    if (!lastname.trim()) {
      newErrors.lastname = 'Last name is required';
      isValid = false;
    }

    // Phone validation (optional but if provided, must be valid)
    const cleanedPhone = getCleanedPhoneNumber();
    if (cleanedPhone && cleanedPhone.length !== 11) {
      newErrors.phone = 'Phone number must be 11 digits';
      isValid = false;
    }

    setErrors(newErrors);
    return isValid;
  };

  // Clear error when user starts typing
  const clearError = (field: keyof typeof errors) => {
    setErrors(prev => ({ ...prev, [field]: '' }));
  };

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
    setPhone(formatted);
    clearError('phone');
  };

  // Get cleaned phone number (without dashes) for validation and storage
  const getCleanedPhoneNumber = () => {
    return phone.replace(/\D/g, '').slice(0, 11);
  };

  // Capitalize first letter of each word
  const formatName = (name: string) => {
    return name
      .trim()
      .split(' ')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join(' ');
  };

  // 1. Fetch User Data on Load
  useEffect(() => {
    const fetchUserData = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        const { data, error } = await supabase
          .from('customers')
          .select('*')
          .eq('user_id', user.id)
          .single();

        if (error) throw error;

        if (data) {
          // Store original for comparison
          setOriginalData(data);

          setUsername(data.username || "");
          setFirstname(data.first_name || "");
          setLastname(data.last_name || "");
          setEmail(data.email || "");
          
          // Format the phone number for display
          if (data.contact_num) {
            const formattedPhone = formatPhoneNumber(data.contact_num);
            setPhone(formattedPhone);
          } else {
            setPhone('');
          }
          
          setProfileImage(data.avatar_url);
        }
      } catch (error) {
        console.error('Error fetching profile:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchUserData();
  }, []);

  // Check if form is valid (all required fields filled)
  const isFormValid = 
    username.trim() !== '' && 
    firstname.trim() !== '' && 
    lastname.trim() !== '';

  // Detect changes - compare with cleaned phone number
  const isDataChanged = 
    username !== (originalData.username || "") || 
    firstname !== (originalData.first_name || "") ||
    lastname !== (originalData.last_name || "") ||
    getCleanedPhoneNumber() !== (originalData.contact_num || "") ||
    base64Image !== null;

  // Save button should be enabled only when there are changes AND form is valid
  const canSave = isDataChanged && isFormValid && !saving;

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

  // 5. Pick Image
  const handleCameraPress = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    
    if (status !== 'granted') {
      Alert.alert('Permission required', 'We need camera roll permissions to select a photo.');
      return;
    }
    
    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.5,
      base64: true,
    });

    if (!result.canceled && result.assets[0]) {
      setProfileImage(result.assets[0].uri); 
      setBase64Image(result.assets[0].base64 || null);
    }
  };

  // 6. Upload Logic
  const uploadImage = async (userId: string) => {
    if (!base64Image) return profileImage;

    try {
      const fileName = `${userId}/${Date.now()}.jpg`;
      const { error } = await supabase.storage
        .from('profile_avatars')
        .upload(fileName, decode(base64Image), { contentType: 'image/jpeg' });

      if (error) throw error;

      const { data } = supabase.storage.from('profile_avatars').getPublicUrl(fileName);
      return `${data.publicUrl}?t=${new Date().getTime()}`; // Cache bust
    } catch (error) {
      console.log("Upload error", error);
      return null;
    }
  };

  // 7. Save Changes
  const handleSave = async () => {
    if (Platform.OS !== 'web') Keyboard.dismiss();
    
    // No need to validate empty fields here since save button is already disabled
    setSaving(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("No user found");

      // Upload image if changed
      let avatarUrl = profileImage;
      if (base64Image) {
        avatarUrl = await uploadImage(user.id);
      }

      // Format data
      const formattedData = {
        firstName: formatName(firstname),
        lastName: formatName(lastname),
        phoneNumber: getCleanedPhoneNumber(), // Use cleaned phone number without dashes
      };

      // Update Database
      const { error } = await supabase
        .from('customers')
        .update({
          username,
          first_name: formattedData.firstName,
          last_name: formattedData.lastName,
          contact_num: formattedData.phoneNumber,
          avatar_url: avatarUrl
        })
        .eq('user_id', user.id);

      if (error) throw error;

      // Show Success Toast
      setShowSuccess(true);
      setTimeout(() => {
        setShowSuccess(false);
        router.back(); 
      }, 1500);

    } catch (error: any) {
      if (Platform.OS === 'web') window.alert(error.message);
      else Alert.alert("Error", error.message);
    } finally {
      setSaving(false);
    }
  };
  
  const handlePasswordChange = () => router.push('/ChangePassword');
  
  const dismissKeyboard = () => {
    if (Platform.OS !== 'web') Keyboard.dismiss();
  };

  // FIX: Web Compatibility Wrapper
  const Container = (Platform.OS === 'web' ? View : TouchableWithoutFeedback) as any;
  const containerProps = Platform.OS === 'web' ? { style: { flex: 1 } } : { onPress: dismissKeyboard };
  const webInputStyle = Platform.OS === 'web' ? { outlineStyle: 'none' } as any : {};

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
              <Text className="text-white text-center font-bold text-base ">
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
        <ActivityIndicator size="large" color="#2563EB" />
      </View>
    );
  }

  return (
    <Container {...containerProps}>
      <SafeAreaView className="flex-1 bg-white">
        <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
        <View className="flex-1 bg-gray-50">
          
          {/* === HEADER === */}
          <View 
            style={{ paddingTop: HEADER_TOP_PADDING }} 
            className="flex-row items-center justify-between bg-white px-4 py-4 border-b border-gray-200 shadow-md" 
          >
            <TouchableOpacity onPress={handleBack} className="p-2">
              <MaterialCommunityIcons name="chevron-left" size={24} color="#1a1a1a" />
            </TouchableOpacity>
            <Text className="text-xl font-bold text-black">My Profile</Text>
            <TouchableOpacity
              onPress={handleSave}
              disabled={!canSave} // CHANGED: Use canSave instead of isDataChanged
              className={`p-2 ${canSave ? 'opacity-100' : 'opacity-50'}`} // CHANGED: Use canSave for opacity
            >
              {saving ? (
                 <ActivityIndicator size="small" color="#2563EB" />
              ) : (
                 <Text className={`text-base font-semibold ${canSave ? 'text-blue-600' : 'text-gray-400'}`}>Save</Text> // CHANGED: Use canSave for text color
              )}
            </TouchableOpacity>
          </View>
          
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : "height"}
            style={{ flex: 1 }}
            keyboardVerticalOffset={Platform.OS === "ios" ? 60 : 0}
          >
            <ScrollView 
              className="flex-1"
              contentContainerStyle={{ flexGrow: 1, paddingBottom: 20 }}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              
              {/* === Profile Photo Section === */}
              <View className="items-center py-6 bg-white border-b border-gray-100 mb-4">
                <View className="relative">
                  {profileImage ? (
                      <Image
                        source={{ uri: profileImage }}
                        className="w-28 h-28 rounded-full border-2 border-gray-200"
                      />
                  ) : (
                      <View className="w-28 h-28 rounded-full border-2 border-gray-200 bg-gray-100 items-center justify-center">
                          <Feather name="user" size={40} color="#9CA3AF" />
                      </View>
                  )}
                  <TouchableOpacity 
                    onPress={handleCameraPress} 
                    className="absolute right-0 bottom-0 p-2 rounded-full bg-white border border-gray-300"
                  >
                    <Ionicons name="camera" size={16} color="#4A4A4A" />
                  </TouchableOpacity>
                </View>
              </View>
              
              {/* === Editable Form Fields === */}
              <View className="bg-white p-6 mx-4 rounded-xl shadow-sm border border-gray-100">
                
                {/* Username */}
                <View className={`mb-4 border-b ${errors.username ? 'border-red-500' : 'border-gray-300'}`}>
                  <Text className="text-sm text-gray-500">Username:</Text>
                  <TextInput
                    className="text-base text-black pb-1 font-semibold h-10"
                    value={username}
                    onChangeText={(text) => {
                      setUsername(text);
                      clearError('username');
                    }}
                    returnKeyType="next"
                    style={webInputStyle}
                    placeholder="Enter username"
                    placeholderTextColor="#A0A0A0"
                  />
                  {errors.username ? (
                    <Text className="text-red-500 text-xs mt-1">{errors.username}</Text>
                  ) : null}
                </View>

                {/* First Name */}
                <View className={`mb-4 border-b ${errors.firstname ? 'border-red-500' : 'border-gray-300'}`}>
                  <Text className="text-sm text-gray-500">First Name:</Text>
                  <TextInput
                    className="capitalize text-base text-black pb-1 font-semibold h-10"
                    value={firstname}
                    onChangeText={(text) => {
                      setFirstname(text);
                      clearError('firstname');
                    }}
                    returnKeyType="next"
                    style={webInputStyle}
                    placeholder="Enter first name"
                    placeholderTextColor="#A0A0A0"
                  />
                  {errors.firstname ? (
                    <Text className="text-red-500 text-xs mt-1">{errors.firstname}</Text>
                  ) : null}
                </View>

                {/* Last Name */}
                <View className={`mb-4 border-b ${errors.lastname ? 'border-red-500' : 'border-gray-300'}`}>
                  <Text className="text-sm text-gray-500">Last Name:</Text>
                  <TextInput
                    className="capitalize text-base text-black pb-1 font-semibold h-10"
                    value={lastname}
                    onChangeText={(text) => {
                      setLastname(text);
                      clearError('lastname');
                    }}
                    returnKeyType="next"
                    style={webInputStyle}
                    placeholder="Enter last name"
                    placeholderTextColor="#A0A0A0"
                  />
                  {errors.lastname ? (
                    <Text className="text-red-500 text-xs mt-1">{errors.lastname}</Text>
                  ) : null}
                </View>
                
                {/* Email (Read Only) */}
                <View className="mb-4 border-b border-gray-300 opacity-50">
                  <Text className="text-sm text-gray-500">Email (Cannot change):</Text>
                  <TextInput
                    className="text-base text-black pb-1 font-semibold h-10"
                    value={email}
                    editable={false} 
                    style={webInputStyle}
                  />
                </View>
                
                {/* Phone Number */}
                <View className={`mb-4 border-b ${errors.phone ? 'border-red-500' : 'border-gray-300'}`}>
                  <Text className="text-sm text-gray-500">Phone#:</Text>
                  <TextInput
                    className="text-base text-black pb-1 font-semibold h-10"
                    keyboardType="phone-pad"
                    value={phone}
                    onChangeText={handlePhoneChange}
                    returnKeyType="done"
                    style={webInputStyle}
                    maxLength={13}
                    placeholder="0917-123-4567"
                    placeholderTextColor="#A0A0A0"
                  />
                  {errors.phone ? (
                    <Text className="text-red-500 text-xs mt-1">{errors.phone}</Text>
                  ) : null}
                </View>
                
                {/* Password (Link) */}
                <View className="mb-2 flex-row justify-between items-center border-b border-gray-300">
                  <View className="flex-1">
                    <Text className="text-sm text-gray-500">Password:</Text>
                    <TextInput
                      className="text-base text-black pb-1 font-semibold h-10"
                      secureTextEntry={true}
                      value={password}
                      editable={false}
                      style={webInputStyle}
                    />
                  </View>
                  <TouchableOpacity onPress={handlePasswordChange}>
                    <Text className="text-blue-500 font-semibold text-base">Change</Text>
                  </TouchableOpacity>
                </View>

              </View>
              <View className="h-20" /> 
            </ScrollView>
          </KeyboardAvoidingView>
        </View>
        
        {/* Modals */}
        <ProfileSuccessToast visible={showSuccess} />
        <BackConfirmationModal />
      </SafeAreaView>
    </Container>
  );
};

// --- Profile Success Toast Component ---
const ProfileSuccessToast: React.FC<ToastProps> = ({ visible }) => {
    const opacity = useRef(new Animated.Value(0)).current;

    React.useEffect(() => {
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
                <View className="absolute top-3 right-3">
                    <Ionicons name="close-circle" size={24} color="#dc2626" />
                </View>
                <Text className="text-2xl font-bold text-black text-center mt-4 mb-2">
                    Profile Saved
                </Text>
                <Text className="text-sm text-gray-600 text-center">
                    Your changes have been successfully saved.
                </Text>
            </View>
        </Animated.View>
    );
};

export default EditProfile;