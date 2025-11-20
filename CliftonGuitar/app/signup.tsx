import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useState } from "react";
import { supabase } from '../lib/supabase'
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ImageBackground,
  Animated,
  Alert,
  useWindowDimensions,
} from "react-native";

// Shake animation for errors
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

const Signup = () => {
  const [username, setUsername] = useState<string>("");
  const [email, setEmail] = useState<string>("");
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

  const emailRegex = /\S+@\S+\.\S+/;

  const handleSignup = async () => {
    setError(null);

    // --- 1. Validation Checks ---
    if (!username || !email || !password || !confirmPassword) {
      setError("Please fill in all fields.");
      startShake();
      return;
    }

    if (!emailRegex.test(email)) {
      setError("Please enter a valid email address.");
      startShake();
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      startShake();
      return;
    }

    if (
      password.length < 8 ||
      !/[0-9]/.test(password) ||
      !/[A-Z]/.test(password) ||
      !/[^a-zA-Z0-9]/.test(password)
    ) {
      setError(
        "Password must be at least 8 characters, with a number, capital letter, and symbol."
      );
      startShake();
      return;
    }

    setSubmitting(true);

    // --- 2. Supabase Integration ---
    try {
      // Step A: Check if username is taken in the 'customers' table
      // We use .maybeSingle() because .single() throws an error if no row is found
      const { data: existingUser, error: checkError } = await supabase
        .from('customers')
        .select('username')
        .eq('username', username)
        .maybeSingle();

      if (checkError) throw checkError;
      if (existingUser) {
        throw new Error("This username is already taken.");
      }

      // Step B: Create Auth User (Email & Password)
      const { error: signUpError } = await supabase.auth.signUp({
        email: email,
        password: password,
        options: {
          data: {
            username: username,
          },
        },
      });

      if (signUpError) throw signUpError;

      if (signUpError) throw signUpError;

      // --- 3. Success ---
      if (Platform.OS === 'web') {
        // WEB: Use standard browser alert which blocks execution until OK is clicked
        window.alert("Sign up Successful! Please check your email to be verified, then log in to your account.");
        router.replace("/login");
      } else {
        // MOBILE: Use Native Alert with callback
        Alert.alert(
          "Sign up Successful", 
          "Please check your email to be verified, then log in to your account.",
          [
            {
              text: "OK",
              onPress: () => {
                router.replace("/login");
              }
            }
          ]
        );
      }

    } catch (err: any) {
      console.error(err); // Helpful for debugging in console
      setError(err.message || "An error occurred during sign up");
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
     
      {isWeb && (
        <View className="absolute inset-0 bg-black/30" />
      )}
      
      <KeyboardAvoidingView
        behavior={isWeb ? "height" : "padding"}
        className="flex-1"
        keyboardVerticalOffset={0}
      >
        <ScrollView
          contentContainerStyle={{ 
            flexGrow: 1, 
            justifyContent: 'center'
          }}
          className={`flex-1 ${isWeb ? 'py-2' : 'py-4'} ${isLargeScreen ? 'py-12' : ''}`}
          keyboardShouldPersistTaps="handled"
        >
          {/* Main Container */}
          <View className={`
            w-full items-center
            ${isWeb ? 'max-w-[420px] self-center mt-8' : ''}
            ${isLargeScreen ? 'max-w-[480px]' : ''}
            ${isExtraLargeScreen ? 'max-w-[520px]' : ''}
          `}>
            
            {/* Logo Section */}
            <View className={`
              justify-center items-center px-8
              ${isWeb ? 'pt-4 pb-8' : 'pt-40 pb-14'}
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
            </View>

            {/* Signup Form */}
            <View className={`
              w-full
              ${isWeb ? 'px-10 pb-8' : 'px-8 pb-8'}
              ${isLargeScreen ? 'px-12' : ''}
            `}>
              {/* Username Input */}
              <TextInput
                placeholder="Username"
                placeholderTextColor="#888"
                value={username}
                onChangeText={(t) => {
                  setUsername(t);
                  if (error) setError(null);
                }}
                autoCapitalize="none"
                className={`
                  w-full bg-white rounded-xl text-gray-800 mb-4 shadow-md
                  ${isWeb ? 'p-4 text-lg bg-white/95' : 'p-4 text-base'}
                  ${isLargeScreen ? 'p-5 text-xl rounded-2xl' : ''}
                `}
                returnKeyType="next"
              />

              {/* Email Input */}
              <TextInput
                placeholder="Email"
                placeholderTextColor="#888"
                value={email}
                onChangeText={(t) => {
                  setEmail(t);
                  if (error) setError(null);
                }}
                autoCapitalize="none"
                keyboardType="email-address"
                className={`
                  w-full bg-white rounded-xl text-gray-800 mb-4 shadow-md
                  ${isWeb ? 'p-4 text-lg bg-white/95' : 'p-4 text-base'}
                  ${isLargeScreen ? 'p-5 text-xl rounded-2xl' : ''}
                `}
                returnKeyType="next"
              />

              {/* Password Input */}
              <View className={`
                w-full bg-white rounded-xl flex-row items-center mb-4 shadow-md
                ${isWeb ? 'bg-white/95' : ''}
                ${isLargeScreen ? 'rounded-2xl' : ''}
              `}>
                <TextInput
                  placeholder="Password"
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
                  returnKeyType="next"
                />
                <TouchableOpacity
                  onPress={() => setShowPassword(!showPassword)}
                  className="p-3"
                >
                  <MaterialCommunityIcons
                    name={showPassword ? "eye-off-outline" : "eye-outline"}
                    size={isLargeScreen ? 28 : 24}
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
                  placeholder="Confirm Password"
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
                  returnKeyType="done"
                  onSubmitEditing={handleSignup}
                />
                <TouchableOpacity
                  onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="p-3"
                >
                  <MaterialCommunityIcons
                    name={showConfirmPassword ? "eye-off-outline" : "eye-outline"}
                    size={isLargeScreen ? 28 : 24}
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

             
              <Animated.View style={shake}>
                <TouchableOpacity
                  onPress={handleSignup}
                  disabled={submitting}
                  className={`
                    w-full rounded-full items-center shadow-lg bg-yellow-400
                    ${submitting ? 'opacity-70' : ''}
                    ${isWeb ? 'p-4' : 'p-4'}
                    ${isLargeScreen ? 'p-5' : ''}
                  `}
                >
                  <Text className={`
                    font-bold text-gray-900
                    ${isWeb ? 'text-lg' : 'text-lg'}
                    ${isLargeScreen ? 'text-xl' : ''}
                  `}>
                    {submitting ? "Registering..." : "Sign Up"}
                  </Text>
                </TouchableOpacity>
              </Animated.View>

              {/* Login Link */}
              <View className="flex-row justify-center pt-6">
                <Text className="text-white/70 text-sm" style={{
                  textShadowColor: 'rgba(0, 0, 0, 0.7)',
                  textShadowOffset: { width: 1, height: 1 },
                  textShadowRadius: 3,
                }}>
                  Already have an account?{" "}
                </Text>
                <TouchableOpacity onPress={() => router.replace("/login")}>
                  <Text className="text-yellow-300 font-semibold text-sm" style={{
                    textShadowColor: 'rgba(0, 0, 0, 0.7)',
                    textShadowOffset: { width: 1, height: 1 },
                    textShadowRadius: 3,
                  }}>
                    Log in
                  </Text>
                </TouchableOpacity>
              </View>
              
              
              <View className={`
                items-center mt-10
                ${isWeb ? 'mt-6' : ''}
              `}>
                <Text className="text-white/70 text-xs text-center mb-1" style={{
                  textShadowColor: 'rgba(0, 0, 0, 0.7)',
                  textShadowOffset: { width: 1, height: 1 },
                  textShadowRadius: 3,
                }}>
                  By continuing, you agree to Clifton Guitars
                </Text>
                <View className="flex-row items-center">
                  <TouchableOpacity>
                    <Text className="text-yellow-300 text-xs font-semibold underline mx-1" style={{
                      textShadowColor: 'rgba(0, 0, 0, 0.7)',
                      textShadowOffset: { width: 1, height: 1 },
                      textShadowRadius: 3,
                    }}>
                      Terms of Use
                    </Text>
                  </TouchableOpacity>
                  <Text className="text-white/70 text-xs" style={{
                    textShadowColor: 'rgba(0, 0, 0, 0.7)',
                    textShadowOffset: { width: 1, height: 1 },
                    textShadowRadius: 3,
                  }}>and</Text>
                  <TouchableOpacity>
                    <Text className="text-yellow-300 text-xs font-semibold underline mx-1" style={{
                      textShadowColor: 'rgba(0, 0, 0, 0.7)',
                      textShadowOffset: { width: 1, height: 1 },
                      textShadowRadius: 3,
                    }}>
                      Privacy Policy
                    </Text>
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

export default Signup;