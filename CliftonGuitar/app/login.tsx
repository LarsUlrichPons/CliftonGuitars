import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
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
  Linking,
  Alert,
  Animated,
  useWindowDimensions,
} from "react-native";

const MOCK_ACCOUNT = {
  username: "kimchaewon",
  password: "@Chaechae123",
};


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
// ⭐️ END: Animation Logic

const Login = () => {
  const [username, setUsername] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);

  
  const { width, height } = useWindowDimensions();
  const isWeb = Platform.OS === 'web';
  const isLargeScreen = width >= 768;
  const isExtraLargeScreen = width >= 1024;

  const handleLogin = async () => {
    setError(null);
    if (!username || !password) {
      setError("Please enter both username and password.");
      startShake();
      return;
    }

    setSubmitting(true);

    try {
      let loginEmail = username;

      // --- Step 1: Determine if input is Email or Username ---
      // If it does NOT look like an email (no '@'), treat it as a username
      const isEmail = /\S+@\S+\.\S+/.test(username);

      if (!isEmail) {
        // It is a username. Look up the associated email in the 'customers' table.
        const { data, error: lookupError } = await supabase
          .from('customers')
          .select('email')
          .eq('username', username)
          .maybeSingle(); // returns null if not found, instead of crashing

        // If username doesn't exist, or has no email attached
        if (lookupError || !data || !data.email) {
          throw new Error("Invalid username or password.");
        }

        loginEmail = data.email;
      }

      // --- Step 2: Perform the actual Login ---
      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email: loginEmail,
        password: password,
      });

      if (authError) {
        // CHECK FOR UNVERIFIED EMAIL HERE 
        if (authError.message.includes("Email not confirmed")) {
          const title = "Verification Required";
          const message = "Please check your email to verify your account before logging in.";

          if (Platform.OS === 'web') {
            // WEB: Use browser alert
            window.alert(`${title}\n\n${message}`);
          } else {
            // MOBILE: Use Native Alert
            Alert.alert(title, message, [{ text: "OK" }]);
          }
          return; // Stop here so we don't show the red error text
        }

        throw new Error("Invalid username or password.");
      }

      // ============================================================
      // Step 3
      // Check if they have finished setting up their profile
      // ============================================================
      if (authData.user) {
        const { data: profile } = await supabase
            .from('customers')
            .select('first_name, address') // Check key fields
            .eq('user_id', authData.user.id)
            .single();

        // Rule: If "First Name" is missing, they haven't finished setup.
        if (!profile || !profile.first_name) {
            console.log("Profile incomplete. Redirecting to Setup");
            router.replace("/User_Setup");
        } 
        else {
            console.log("Profile complete. Redirecting to Home");
            router.replace("/(tabs)/home");
        }
      }
      

    } catch (err: any) {
      // We use a generic message so hackers can't guess which usernames exist
      setError("Invalid username or password."); 
      setPassword("");
      startShake();
    } finally {
      setSubmitting(false);
    }
  };

  const navigateToSignUp = () => router.replace("/signup");

 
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
        <View className="absolute inset-0 bg-black/30" 
       
      
        />

        
      )}
      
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
          {/* Main Container - Removed negative margin */}
          <View className={`
            w-full items-center
            
            ${isWeb ? 'max-w-[420px] self-center mt-20' : ''} 
            ${isLargeScreen ? 'max-w-[480px]' : ''}
            ${isExtraLargeScreen ? 'max-w-[520px]' : ''}
          `}>
            
            {/* Logo Section - Adjusted padding */}
            <View className={`
              justify-center items-center px-8
              ${isWeb ? 'pt-4 pb-8' : 'pt-40 pb-14'} {/* ✅ Increased top padding */}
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

            {/* Form Section - Adjusted padding */}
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
              />

              {/* Password Input */}
              <View className={`
                w-full bg-white rounded-xl flex-row items-center mb-3 shadow-md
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
              
              {/* Forgot Password Link */}
              <View className="w-full items-end mb-4">
                <TouchableOpacity onPress={() => router.push("/ForgotPassword")}>
                  <Text className="text-yellow-300 text-sm font-semibold underline" style={{
                    textShadowColor: 'rgba(0, 0, 0, 0.7)',
                    textShadowOffset: { width: 1, height: 1 },
                    textShadowRadius: 3,
                  }}>
                    Forgot Password?
                  </Text>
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

              {/* Login Button */}
              <Animated.View style={shake}>
                <TouchableOpacity
                  onPress={handleLogin}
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
                    {submitting ? "Signing in..." : "Log in"}
                  </Text>
                </TouchableOpacity>
              </Animated.View>

              {/* Sign Up Link */}
              <View className="flex-row justify-center pt-6">
                <Text className="text-white/70 text-sm" style={{
                  textShadowColor: 'rgba(0, 0, 0, 0.7)',
                  textShadowOffset: { width: 1, height: 1 },
                  textShadowRadius: 3,
                }}>
                  Do not have an account?{" "}
                </Text>
                <TouchableOpacity onPress={navigateToSignUp}>
                  <Text className="text-yellow-300 font-semibold text-sm" style={{
                    textShadowColor: 'rgba(0, 0, 0, 0.7)',
                    textShadowOffset: { width: 1, height: 1 },
                    textShadowRadius: 3,
                  }}>
                    Sign up
                  </Text>
                </TouchableOpacity>
              </View>
              
              {/* Policy Links - Moved closer */}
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

export default Login;