import { Feather, Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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
import { supabase } from '../lib/supabase';

interface ToastProps {
  visible: boolean;
}

const ChangePassword = () => {
  const router = useRouter();
  
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  
  const [showSuccess, setShowSuccess] = useState(false); 
  const [loading, setLoading] = useState(false); 

  // Back Handler Modal State
  const [showBackModal, setShowBackModal] = useState(false);
  const [backFadeAnim] = useState(new Animated.Value(0));

  const HEADER_TOP_PADDING = Platform.OS === 'android' ? (StatusBar.currentHeight || 50) + 10 : 60;

  const passwordRegex =
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#^])[A-Za-z\d@$!%*?&#^]{8,}$/;

  // Detect changes
  const isDataChanged = 
    currentPassword.length > 0 ||
    newPassword.length > 0 ||
    confirmPassword.length > 0;

  // 1. Back Handler Effect
  React.useEffect(() => {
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

  // 2. Back Confirmation Modal Functions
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

  // 3. Handle Back Button (Chevron)
  const handleBack = () => {
    if (isDataChanged) {
      showBackConfirmation();
    } else {
      router.back();
    }
  };

  const handleSave = async () => {
    if (Platform.OS !== 'web') Keyboard.dismiss(); 
    
    if (!currentPassword) {
      if (Platform.OS === 'web') window.alert('Error: Please enter your current password.');
      else Alert.alert('Error', 'Please enter your current password.');
      return;
    }

    if (!passwordRegex.test(newPassword)) {
      const msg = 'Your new password must have:\n• At least 8 characters\n• One uppercase letter\n• One lowercase letter\n• One number\n• One symbol (e.g. @, #, !, $)';
      if (Platform.OS === 'web') window.alert(`Weak Password\n${msg}`);
      else Alert.alert('Weak Password', msg);
      return;
    }

    if (newPassword !== confirmPassword) {
      if (Platform.OS === 'web') window.alert('Error: New password and confirmation do not match.');
      else Alert.alert('Error', 'New password and confirmation do not match.');
      return;
    }

    setLoading(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user || !user.email) throw new Error('User session not found. Please log in again.');

      // Security Check
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: user.email,
        password: currentPassword
      });

      if (signInError) {
        throw new Error("Incorrect current password.");
      }

      // Update Password
      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword
      });

      if (updateError) throw updateError;

      // Success
      setShowSuccess(true);
      
      setTimeout(() => {
        setShowSuccess(false);
        router.back(); 
      }, 1500);

    } catch (error: any) {
      if (Platform.OS === 'web') window.alert(`Failed: ${error.message}`);
      else Alert.alert("Failed", error.message);
    } finally {
      setLoading(false);
    }
  };

  const dismissKeyboard = () => {
    if (Platform.OS !== 'web') {
      Keyboard.dismiss();
    }
  };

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
              <Text className="text-white text-center font-bold text-base">
                Discard Changes
              </Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );

  return (
    <Container {...containerProps}>
      <SafeAreaView className="flex-1 bg-white">
        <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
        <View className="flex-1 bg-gray-50">
          {/* === UPDATED HEADER === */}
          <View
            style={{ paddingTop: HEADER_TOP_PADDING }}
            className="flex-row items-center justify-between bg-white px-4 py-4 border-b border-gray-200 shadow-md"
          >
            <TouchableOpacity onPress={handleBack} className="p-2">
              <MaterialCommunityIcons name="chevron-left" size={24} color="#1a1a1a" />
            </TouchableOpacity>
            <Text className="text-xl font-bold text-black">Change Password</Text>
            <TouchableOpacity
              onPress={handleSave}
              disabled={loading}
              className={`p-2 ${isDataChanged ? 'opacity-100' : 'opacity-50'}`}
            >
              {loading ? (
                 <ActivityIndicator size="small" color="#2563EB" />
              ) : (
                 <Text className={`text-base font-semibold ${isDataChanged ? 'text-blue-600' : 'text-gray-400'}`}>Save</Text>
              )}
            </TouchableOpacity>
          </View>

          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : "height"}
            style={{ flex: 1 }}
            keyboardVerticalOffset={Platform.OS === "ios" ? 60 : 80}
          >
            <ScrollView 
              className="flex-1"
              contentContainerStyle={{ 
                flexGrow: 1,
                paddingBottom: 20 
              }}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {/* === Password Form === */}
              <View className="bg-white p-6 mx-4 rounded-xl shadow-sm border border-gray-100 mt-4">
                <Text className="text-xl font-bold text-gray-800 mb-6">Password</Text>

                {/* Current Password */}
                <View className="mb-6">
                  <Text className="text-base text-gray-700 mb-2">Current Password:</Text>
                  <View className="flex-row items-center border-b border-gray-300">
                    <TextInput
                      className="flex-1 text-lg text-black h-12"
                      secureTextEntry={!showCurrentPassword}
                      value={currentPassword}
                      onChangeText={setCurrentPassword}
                      returnKeyType={Platform.OS === 'web' ? undefined : "next"}
                      placeholder="Enter current password"
                      placeholderTextColor="#9CA3AF"
                      style={webInputStyle}
                    />
                    <TouchableOpacity
                      onPress={() => setShowCurrentPassword(!showCurrentPassword)}
                      className="p-3"
                    >
                      <MaterialCommunityIcons
                        name={showCurrentPassword ? "eye-off-outline" : "eye-outline"}
                        size={24}
                        color="#888"
                      />
                    </TouchableOpacity>
                  </View>
                </View>

                {/* New Password */}
                <View className="mb-6">
                  <Text className="text-base text-gray-700 mb-2">New Password:</Text>
                  <View className="flex-row items-center border-b border-gray-300">
                    <TextInput
                      className="flex-1 text-lg text-black h-12"
                      secureTextEntry={!showNewPassword}
                      value={newPassword}
                      onChangeText={setNewPassword}
                      returnKeyType={Platform.OS === 'web' ? undefined : "next"}
                      placeholder="Enter new password"
                      placeholderTextColor="#9CA3AF"
                      style={webInputStyle}
                    />
                    <TouchableOpacity
                      onPress={() => setShowNewPassword(!showNewPassword)}
                      className="p-3"
                    >
                      <MaterialCommunityIcons
                        name={showNewPassword ? "eye-off-outline" : "eye-outline"}
                        size={24}
                        color="#888"
                      />
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Confirm Password */}
                <View className="mb-6">
                  <Text className="text-base text-gray-700 mb-2">Confirm Password:</Text>
                  <View className="flex-row items-center border-b border-gray-300">
                    <TextInput
                      className="flex-1 text-lg text-black h-12"
                      secureTextEntry={!showConfirmPassword}
                      value={confirmPassword}
                      onChangeText={setConfirmPassword}
                      returnKeyType={Platform.OS === 'web' ? undefined : "done"}
                      placeholder="Confirm new password"
                      placeholderTextColor="#9CA3AF"
                      style={webInputStyle}
                    />
                    <TouchableOpacity
                      onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="p-3"
                    >
                      <MaterialCommunityIcons
                        name={showConfirmPassword ? "eye-off-outline" : "eye-outline"}
                        size={24}
                        color="#888"
                      />
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Hints */}
                <View className="bg-yellow-50 p-3 rounded-lg border border-yellow-200">
                  <Text className="text-sm text-yellow-800 font-semibold mb-1">
                    Password Requirements:
                  </Text>
                  <Text className="text-xs text-yellow-700">
                    • At least 8 characters{"\n"}
                    • One uppercase letter{"\n"}
                    • One lowercase letter{"\n"}
                    • One number{"\n"}
                    • One symbol (@ $ ! % * ? & # ^)
                  </Text>
                </View>
              </View>

              <View className="h-8" />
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
                <View className="mb-3">
                  <Ionicons name="checkmark-circle" size={48} color="#10B981" />
                </View>
                <Text className="text-2xl font-bold text-black text-center mb-2">
                    Password Changed
                </Text>
                <Text className="text-sm text-gray-600 text-center">
                    You have successfully changed your password
                </Text>
            </View>
        </Animated.View>
    );
};

export default ChangePassword;