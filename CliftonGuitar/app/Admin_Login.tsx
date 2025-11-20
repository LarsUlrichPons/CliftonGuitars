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

const Admin_Login = () => {
  const [username, setUsername] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);
  
  const { width, height } = useWindowDimensions();
  const isWeb = Platform.OS === 'web';
  const isLargeScreen = width >= 768;
  const isExtraLargeScreen = width >= 1024;

  const handleAdminLogin = async () => {
    setError(null);
    if (!username || !password) {
      setError("Please enter credentials.");
      startShake();
      return;
    }

    setSubmitting(true);

    try {
      let loginEmail = username;

      // 1. Resolve Username -> Email (Checking EMPLOYEES table, not customers)
      const isEmail = /\S+@\S+\.\S+/.test(username);

      if (!isEmail) {
        const { data, error: lookupError } = await supabase
          .from('employees') // <--- LOOKING AT EMPLOYEES TABLE
          .select('email')
          .eq('username', username)
          .maybeSingle();

        if (lookupError || !data || !data.email) {
          throw new Error("Admin account not found.");
        }
        loginEmail = data.email;
      }

      // 2. Log in via Supabase Auth
      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email: loginEmail,
        password: password,
      });

      if (authError) throw new Error("Invalid credentials.");

      // 3. 🛡️ SECURITY CHECK: Verify Role 🛡️
      // Just because they logged in doesn't mean they are an Admin.
      // We must check the database role.
      if (authData.user) {
        const { data: employeeData, error: roleError } = await supabase
          .from('employees')
          .select('role, status')
          .eq('employee_id', authData.user.id)
          .single();

        if (roleError || !employeeData) {
            await supabase.auth.signOut(); // Boot them out
            throw new Error("Access Denied: Not an employee.");
        }

        if (employeeData.status !== 'Active') {
            await supabase.auth.signOut();
            throw new Error("Access Denied: Account suspended.");
        }

        // Optional: Check specific role
        if (employeeData.role !== 'Admin' && employeeData.role !== 'SuperAdmin') {
             await supabase.auth.signOut();
             throw new Error("Access Denied: Insufficient permissions.");
        }
      }

      // 4. Success - Route to Admin Dashboard
      // Make sure you create this route!
      router.replace("/Admin_DashBoard"); 

    } catch (err: any) {
      setError(err.message || "Login failed.");
      setPassword("");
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
            paddingTop: height * 0.15 ,
          }}
          className={`flex-1 ${isWeb ? 'py-2' : 'py-4'} ${isLargeScreen ? 'py-12' : ''}`}
          keyboardShouldPersistTaps="handled"
        >
          <View className={`
            w-full items-center
            ${isWeb ? 'max-w-[420px] self-center mt-20' : ''} 
          `}>
            
            {/* Logo Section */}
            <View className={`justify-center items-center px-8 pb-10 pt-20`}>
              <Text className={`font-extrabold text-white text-center tracking-wider text-4xl`} style={{
                textShadowColor: 'rgba(0, 0, 0, 0.9)',
                textShadowOffset: { width: 2, height: 2 },
                textShadowRadius: 8,
              }}>
                Admin Panel
              </Text>
              <MaterialCommunityIcons name="shield-account" size={40} color="#FCD34D" style={{marginTop: 10}}/>
            </View>

            {/* Form Section */}
            <View className={`w-full px-8 pb-8`}>
              <TextInput
                placeholder="Admin Username"
                placeholderTextColor="#888"
                value={username}
                onChangeText={(t) => {
                  setUsername(t);
                  setError(null);
                }}
                autoCapitalize="none"
                className={`w-full bg-white rounded-xl text-gray-800 mb-4 shadow-md p-4 text-base`}
              />

              <View className={`w-full bg-white rounded-xl flex-row items-center mb-3 shadow-md`}>
                <TextInput
                  placeholder="Password"
                  placeholderTextColor="#888"
                  value={password}
                  onChangeText={(t) => {
                    setPassword(t);
                    setError(null);
                  }}
                  secureTextEntry={!showPassword}
                  className={`flex-1 text-gray-800 p-4 text-base`}
                />
                <TouchableOpacity onPress={() => setShowPassword(!showPassword)} className="p-3">
                  <MaterialCommunityIcons
                    name={showPassword ? "eye-off-outline" : "eye-outline"}
                    size={24} color="#888"
                  />
                </TouchableOpacity>
              </View>
              
              {error ? (
                <Text className="text-red-400 text-sm font-medium mb-3 px-1">{error}</Text>
              ) : (<View className="h-3" />)}

              <Animated.View style={shake}>
                <TouchableOpacity
                  onPress={handleAdminLogin}
                  className={`w-full rounded-full items-center shadow-lg bg-yellow-400 p-4 ${submitting ? 'opacity-70' : ''}`}
                  disabled={submitting}
                >
                  <Text className={`font-bold text-gray-900 text-lg`}>
                    {submitting ? "Verifying Access..." : "Access Panel"}
                  </Text>
                </TouchableOpacity>
              </Animated.View>

              {/* Back to Shop */}
              <TouchableOpacity onPress={() => router.replace("/login")} className="mt-8 items-center">
                <Text className="text-white/60 text-sm underline">Back to Customer Login</Text>
              </TouchableOpacity>
              
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </ImageBackground>
  );
};

export default Admin_Login;