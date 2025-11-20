import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router, Stack } from "expo-router";
import React, { useState } from "react";
import { supabase } from '../lib/supabase';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ImageBackground,
  Alert,
  Animated,
  useWindowDimensions,
} from "react-native";

// --- Animation Logic ---
const shakeAnimation = new Animated.Value(0);

const startShake = () => {
  shakeAnimation.setValue(0);
  Animated.timing(shakeAnimation, {
    toValue: 1,
    duration: 300,
    useNativeDriver: true,
  }).start(() => shakeAnimation.setValue(0));
};

const shake = {
  transform: [
    {
      translateX: shakeAnimation.interpolate({
        inputRange: [0, 0.2, 0.4, 0.6, 0.8, 1],
        outputRange: [0, -10, 10, -10, 10, 0],
      }),
    },
  ],
};

const NewPassword = () => {
  const [password, setPassword] = useState<string>("");
  const [confirmPassword, setConfirmPassword] = useState<string>("");
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);

  const { width, height } = useWindowDimensions();
  const isWeb = Platform.OS === 'web';
  const isLargeScreen = width >= 768;
  const isExtraLargeScreen = width >= 1024;

  // --- Handle Password Update ---
  const handleUpdatePassword = async () => {
    setError(null);

    // 1. Validation
    if (!password || !confirmPassword) {
      setError("Please fill in all fields.");
      startShake();
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      startShake();
      return;
    }

    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      startShake();
      return;
    }

    setSubmitting(true);

    try {
      // 2. Update User in Supabase
      // Since the user clicked the email link, they are currently authenticated
      // with a "Recovery" token. We can just update the user directly.
      const { error: updateError } = await supabase.auth.updateUser({
        password: password
      });

      if (updateError) throw updateError;

      // 3. Success Handling
      const title = "Success";
      const message = "Your password has been updated. You will now be redirected to the home screen.";

      if (Platform.OS === 'web') {
        window.alert(`${title}\n\n${message}`);
        router.replace("/login");
      } else {
        Alert.alert(
          title, 
          message,
          [{ text: "OK", onPress: () => router.replace("/login") }]
        );
      }

    } catch (err: any) {
      setError(err.message || "Failed to update password.");
      startShake();
    } finally {
      setSubmitting(false);
    }
  };

  const backgroundSource = isWeb 
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    ? require('@/assets/images/catalogs/LoadingPage.jpg')
    : require('@/assets/images/catalogs/Login_SignUp_bg.png');

  return (
    <ImageBackground
      source={backgroundSource}
      resizeMode="cover"
      className="flex-1"
      blurRadius={5}
    >
      <Stack.Screen options={{ headerShown: false }} />

      {isWeb && <View className="absolute inset-0 bg-black/30" />}

      <KeyboardAvoidingView
        behavior={isWeb ? "height" : "padding"}
        className="flex-1"
        keyboardVerticalOffset={Platform.OS === "ios" ? 60 : 0}
      >
        <ScrollView
          contentContainerStyle={{ 
            flexGrow: 1, 
            justifyContent: 'flex-start',
            paddingTop: height * 0.1, 
          }}
          className={`flex-1 ${isWeb ? 'py-2' : 'py-4'} ${isLargeScreen ? 'py-12' : ''}`}
          keyboardShouldPersistTaps="handled"
        >
          <View className={`
            w-full items-center
            ${isWeb ? 'max-w-[420px] self-center mt-20' : ''} 
            ${isLargeScreen ? 'max-w-[480px]' : ''}
            ${isExtraLargeScreen ? 'max-w-[520px]' : ''}
          `}>
            
            {/* Logo Section */}
            <View className={`
              justify-center items-center px-8
              ${isWeb ? 'pt-4 pb-6' : 'pt-20 pb-8'} 
              ${isLargeScreen ? 'pb-10' : ''}
            `}>
              <Text className={`
                font-extrabold text-white text-center tracking-wider
                ${isWeb ? 'text-4xl' : 'text-3xl'}
                ${isLargeScreen ? 'text-5xl' : ''}
              `} style={{
                textShadowColor: 'rgba(0, 0, 0, 0.9)',
                textShadowOffset: { width: 2, height: 2 },
                textShadowRadius: 8,
              }}>
                Cliftunes
              </Text>
              <Text className="text-white/80 text-lg font-semibold mt-1" style={{
                 textShadowColor: 'rgba(0, 0, 0, 0.7)',
                 textShadowOffset: { width: 1, height: 1 },
                 textShadowRadius: 3,
              }}>
                Set New Password
              </Text>
            </View>

            {/* Form Section */}
            <View className={`
              w-full
              ${isWeb ? 'px-10 pb-8' : 'px-8 pb-8'} 
              ${isLargeScreen ? 'px-12' : ''}
            `}>
              
              <Text className="text-white/90 text-sm mb-4 pl-1">
                Please enter your new password below.
              </Text>

              {/* New Password Input */}
              <View className={`
                w-full bg-white rounded-xl flex-row items-center mb-3 shadow-md
                ${isWeb ? 'bg-white/95' : ''}
                ${isLargeScreen ? 'rounded-2xl' : ''}
              `}>
                <TextInput
                  placeholder="New Password"
                  placeholderTextColor="#888"
                  value={password}
                  onChangeText={(t) => {
                    setPassword(t);
                    if (error) setError(null);
                  }}
                  secureTextEntry={!showPassword}
                  className={`
                    flex-1 text-gray-800
                    ${isWeb ? 'p-4 text-lg' : 'p-4 text-base'}
                    ${isLargeScreen ? 'p-5 text-xl' : ''}
                  `}
                />
                <TouchableOpacity
                  onPress={() => setShowPassword(!showPassword)}
                  className="p-3"
                >
                  <MaterialCommunityIcons
                    name={showPassword ? "eye-off-outline" : "eye-outline"}
                    size={24}
                    color="#888"
                  />
                </TouchableOpacity>
              </View>

              {/* Confirm Password Input */}
              <View className={`
                w-full bg-white rounded-xl flex-row items-center mb-4 shadow-md
                ${isWeb ? 'bg-white/95' : ''}
                ${isLargeScreen ? 'rounded-2xl' : ''}
              `}>
                <TextInput
                  placeholder="Confirm New Password"
                  placeholderTextColor="#888"
                  value={confirmPassword}
                  onChangeText={(t) => {
                    setConfirmPassword(t);
                    if (error) setError(null);
                  }}
                  secureTextEntry={!showConfirmPassword}
                  className={`
                    flex-1 text-gray-800
                    ${isWeb ? 'p-4 text-lg' : 'p-4 text-base'}
                    ${isLargeScreen ? 'p-5 text-xl' : ''}
                  `}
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

              {/* Error Message */}
              {error ? (
                <Text className="text-red-400 text-sm font-medium mb-3 px-1">
                  {error}
                </Text>
              ) : (
                <View className="h-3" />
              )}

              {/* Update Button */}
              <Animated.View style={shake}>
                <TouchableOpacity
                  onPress={handleUpdatePassword}
                  className={`
                    w-full rounded-full items-center shadow-lg bg-yellow-400
                    ${submitting ? 'opacity-70' : ''}
                    ${isWeb ? 'p-4' : 'p-4'}
                    ${isLargeScreen ? 'p-5' : ''}
                  `}
                  disabled={submitting}
                >
                  <Text className={`
                    font-bold text-gray-900
                    ${isWeb ? 'text-lg' : 'text-lg'}
                    ${isLargeScreen ? 'text-xl' : ''}
                  `}>
                    {submitting ? "Updating..." : "Update Password"}
                  </Text>
                </TouchableOpacity>
              </Animated.View>

            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </ImageBackground>
  );
};

export default NewPassword;