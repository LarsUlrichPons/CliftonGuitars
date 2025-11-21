import { Ionicons, MaterialCommunityIcons, Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StatusBar,
  TextInput,
  ScrollView,
  Platform,
  Image,
  Alert, 
  Animated,
  KeyboardAvoidingView,
  Keyboard,
  TouchableWithoutFeedback,
  ActivityIndicator
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker'; 
import { supabase } from '../lib/supabase';
import { decode } from 'base64-arraybuffer';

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
  
  const [showSuccess, setShowSuccess] = useState(false); 
  
  // Keep track of original data to detect changes
  const [originalData, setOriginalData] = useState<any>({});

  const HEADER_TOP_PADDING = Platform.OS === 'android' ? (StatusBar.currentHeight || 50) + 10 : 60;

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
          setPhone(data.contact_num || "");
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

  // 2. Detect Changes
  const isDataChanged = 
    username !== (originalData.username || "") || 
    firstname !== (originalData.first_name || "") ||
    lastname !== (originalData.last_name || "") ||
    phone !== (originalData.contact_num || "") ||
    base64Image !== null;

  // 3. Pick Image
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

  // 4. Upload Logic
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

  // 5. Save Changes
  const handleSave = async () => {
    if (Platform.OS !== 'web') Keyboard.dismiss();
    setSaving(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("No user found");

      // Upload image if changed
      let avatarUrl = profileImage;
      if (base64Image) {
        avatarUrl = await uploadImage(user.id);
      }

      // Update Database
      const { error } = await supabase
        .from('customers')
        .update({
          username,
          first_name: firstname,
          last_name: lastname,
          contact_num: phone,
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
  
  const handleBack = () => router.back();
  const handlePasswordChange = () => router.push('/ChangePassword');
  
  const dismissKeyboard = () => {
    if (Platform.OS !== 'web') Keyboard.dismiss();
  };

  // FIX: Web Compatibility Wrapper
  const Container = (Platform.OS === 'web' ? View : TouchableWithoutFeedback) as any;
  const containerProps = Platform.OS === 'web' ? { style: { flex: 1 } } : { onPress: dismissKeyboard };
  const webInputStyle = Platform.OS === 'web' ? { outlineStyle: 'none' } as any : {};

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
              disabled={!isDataChanged || saving}
              className={`p-2 ${isDataChanged ? 'opacity-100' : 'opacity-50'}`}
            >
              {saving ? (
                 <ActivityIndicator size="small" color="#2563EB" />
              ) : (
                 <Text className={`text-base font-semibold ${isDataChanged ? 'text-blue-600' : 'text-gray-400'}`}>Save</Text>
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
                <View className="mb-4 border-b border-gray-300">
                  <Text className="text-sm text-gray-500">Username:</Text>
                  <TextInput
                    className="text-base text-black pb-1 font-semibold h-10"
                    value={username}
                    onChangeText={setUsername}
                    returnKeyType="next"
                    style={webInputStyle}
                  />
                </View>

                {/* First Name */}
                <View className="mb-4 border-b border-gray-300">
                  <Text className="text-sm text-gray-500">First Name:</Text>
                  <TextInput
                    className="text-base text-black pb-1 font-semibold h-10"
                    value={firstname}
                    onChangeText={setFirstname}
                    returnKeyType="next"
                    style={webInputStyle}
                  />
                </View>

                {/* Last Name */}
                <View className="mb-4 border-b border-gray-300">
                  <Text className="text-sm text-gray-500">Last Name:</Text>
                  <TextInput
                    className="text-base text-black pb-1 font-semibold h-10"
                    value={lastname}
                    onChangeText={setLastname}
                    returnKeyType="next"
                    style={webInputStyle}
                  />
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
                <View className="mb-4 border-b border-gray-300">
                  <Text className="text-sm text-gray-500">Phone#:</Text>
                  <TextInput
                    className="text-base text-black pb-1 font-semibold h-10"
                    keyboardType="phone-pad"
                    value={phone}
                    onChangeText={setPhone}
                    returnKeyType="done"
                    style={webInputStyle}
                  />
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
        
        <ProfileSuccessToast visible={showSuccess} />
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