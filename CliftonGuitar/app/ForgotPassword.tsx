import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useState } from "react";
import { supabase } from '../lib/supabase';
import * as Linking from 'expo-linking';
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

// --- 1. Animation Logic (Same as Login) ---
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

const ForgotPassword = () => {
  const [input, setInput] = useState<string>(""); // Can be Username OR Email
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);

  // Layout Logic
  const { width, height } = useWindowDimensions();
  const isWeb = Platform.OS === 'web';
  const isLargeScreen = width >= 768;
  const isExtraLargeScreen = width >= 1024;

  // --- 2. Handle Logic ---
  const handleSendResetLink = async () => {
    setError(null);
    
    if (!input.trim()) {
      setError("Please enter your username or email.");
      startShake();
      return;
    }

    setSubmitting(true);

    try {
      let emailToReset = input.trim();
      const isEmail = /\S+@\S+\.\S+/.test(input);

      // Step A: If input is a Username, find the Email
      if (!isEmail) {
        const { data, error: lookupError } = await supabase
          .from('customers')
          .select('email')
          .eq('username', input)
          .maybeSingle();

        if (lookupError || !data || !data.email) {
          throw new Error("No account found with that username.");
        }
        emailToReset = data.email;
      }

      // Step B: Send Supabase Reset Link
      // Note: This sends an email containing a link.
      // By default, the link redirects to a generic page or your site.
      // To open the app directly (Deep Linking), you need extra config later.
      const redirectUrl = Linking.createURL('/NewPassword'); 
      console.log("Redirecting to:", redirectUrl); // Debugging help

      const { error: resetError } = await supabase.auth.resetPasswordForEmail(emailToReset, {
          redirectTo: redirectUrl,
      });

      if (resetError) throw resetError;

      // Step C: Success Alert
      const title = "Check your Email";
      const message = `We have sent a password reset link to ${emailToReset}. \n\nPlease check your inbox (and spam folder).`;

      if (Platform.OS === 'web') {
        // WEB: Show browser alert, then navigate immediately after they click OK
        window.alert(`${title}\n\n${message}`);
        router.replace("/login");
      } else {
        // MOBILE: Show native alert with button callback
        Alert.alert(
          title,
          message,
          [
            { 
              text: "Back to Login", 
              onPress: () => router.replace("/login") 
            }
          ]
        );
      }

    } catch (err: any) {
      setError(err.message || "Failed to send reset link.");
      startShake();
    } finally {
      setSubmitting(false);
    }
  };

  // Background Logic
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
            paddingTop: height * 0.15 ,
          }}
          className={`flex-1 ${isWeb ? 'py-2' : 'py-4'} ${isLargeScreen ? 'py-12' : ''}`}
          keyboardShouldPersistTaps="handled"
        >
          {/* Main Container */}
          <View className={`
            w-full items-center
            ${isWeb ? 'max-w-[420px] self-center mt-20' : ''} 
            ${isLargeScreen ? 'max-w-[480px]' : ''}
            ${isExtraLargeScreen ? 'max-w-[520px]' : ''}
          `}>
            
            {/* Logo Section */}
            <View className={`
              justify-center items-center px-8
              ${isWeb ? 'pt-4 pb-6' : 'pt-40 pb-10'}
              ${isLargeScreen ? 'pb-10' : ''}
            `}>
              <Text className={`
                font-extrabold text-white text-center tracking-wider
                ${isWeb ? 'text-5xl' : 'text-4xl'}
                ${isLargeScreen ? 'text-6xl' : ''}
              `} style={{
                textShadowColor: 'rgba(0, 0, 0, 0.9)',
                textShadowOffset: { width: 2, height: 2 },
                textShadowRadius: 8,
              }}>
                Cliftunes
              </Text>
              <Text className="text-white/80 text-lg font-semibold mt-2" style={{
                 textShadowColor: 'rgba(0, 0, 0, 0.7)',
                 textShadowOffset: { width: 1, height: 1 },
                 textShadowRadius: 3,
              }}>
                Reset Password
              </Text>
            </View>

            {/* Form Section */}
            <View className={`
              w-full
              ${isWeb ? 'px-10 pb-8' : 'px-8 pb-8'} 
              ${isLargeScreen ? 'px-12' : ''}
            `}>
              
              <Text className="text-white/90 text-sm mb-4 pl-1" style={{
                 textShadowColor: 'rgba(0, 0, 0, 0.5)',
                 textShadowOffset: { width: 1, height: 1 },
                 textShadowRadius: 2,
              }}>
                Enter your username or email address and we will send you a link to reset your password.
              </Text>

              {/* Input */}
              <TextInput
                placeholder="Username or Email"
                placeholderTextColor="#888"
                value={input}
                onChangeText={(t) => {
                  setInput(t);
                  if (error) setError(null);
                }}
                autoCapitalize="none"
                className={`
                  w-full bg-white rounded-xl text-gray-800 mb-4 shadow-md
                  ${isWeb ? 'p-4 text-lg bg-white/95' : 'p-4 text-base'}
                  ${isLargeScreen ? 'p-5 text-xl rounded-2xl' : ''}
                `}
              />

              {/* Error Message */}
              {error ? (
                <Text className="text-red-400 text-sm font-medium mb-3 px-1">
                  {error}
                </Text>
              ) : (
                <View className="h-3" />
              )}

              {/* Send Button */}
              <Animated.View style={shake}>
                <TouchableOpacity
                  onPress={handleSendResetLink}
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
                    {submitting ? "Sending..." : "Send Reset Link"}
                  </Text>
                </TouchableOpacity>
              </Animated.View>

              {/* Back to Login Link */}
              <View className="flex-row justify-center pt-8">
                <TouchableOpacity onPress={() => router.replace("/login")}>
                  <Text className="text-yellow-300 font-semibold text-base underline" style={{
                    textShadowColor: 'rgba(0, 0, 0, 0.7)',
                    textShadowOffset: { width: 1, height: 1 },
                    textShadowRadius: 3,
                  }}>
                    Back to Log in
                  </Text>
                </TouchableOpacity>
              </View>
              
              {/* Footer (Terms/Privacy) - Consistent with Login */}
              <View className={`
                items-center mt-10 
                ${isWeb ? 'mt-8' : ''} 
              `}>
                 {/* You can keep or remove this footer, 
                     but keeping it maintains visual consistency */}
                <View className="flex-row items-center">
                  <TouchableOpacity>
                    <Text className="text-white/60 text-xs mx-1">Terms of Use</Text>
                  </TouchableOpacity>
                  <Text className="text-white/60 text-xs">|</Text>
                  <TouchableOpacity>
                    <Text className="text-white/60 text-xs mx-1">Privacy Policy</Text>
                  </TouchableOpacity>
                </View>
              </View>

            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </ImageBackground>
  );
};

export default ForgotPassword;