import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import {
    ActivityIndicator,
    ImageBackground,
    Platform,
    ScrollView,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { supabase } from "../../lib/supabase";

const SignupWeb = () => {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSignup = async () => {
    setError(null);

    // Basic Validation
    if (!username || !email || !password || !confirmPassword) {
      setError("Please fill in all fields.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      // Step 1: Check if username is already taken in your 'customers' table
      const { data: existingUser, error: userCheckError } = await supabase
        .from("customers")
        .select("username")
        .eq("username", username)
        .maybeSingle();

      if (existingUser) {
        throw new Error("This username is already taken.");
      }

      // Step 2: Supabase Auth Signup
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: email,
        password: password,
        options: {
          data: {
            username: username,
          },
        },
      });

      if (signUpError) throw signUpError;

      // Success: Redirect to login or show verification message
      router.replace("/Client_side/login");
      alert(
        "Registration successful! Please check your email for verification.",
      );
    } catch (err: any) {
      setError(err.message || "An error occurred during sign up.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: "#000" }}>
      <ImageBackground
        source={require("@/assets/images/catalogs/LoadingPage.jpg")}
        style={{ flex: 1, flexDirection: "row" }}
        resizeMode="cover"
      >
        {/* Dark Overlay over background */}
        <View className="absolute inset-0 bg-black/50" />

        {/* --- LEFT SIDE: BRANDING --- */}
        <View className="flex-1 justify-center px-20 hidden lg:flex">
          <Text className="text-white text-sm font-bold tracking-widest mb-2 opacity-80">
            No Frills Just Tone
          </Text>
          <Text className="text-white text-6xl font-black mb-4 uppercase leading-none">
            READY TO{"\n"}JAM?
          </Text>
          <Text className="text-white/70 text-lg max-w-sm leading-6">
            Join the Cliftunes community to access exclusive tutorials, track
            your orders, and manage your wishlist.
          </Text>
        </View>

        {/* --- RIGHT SIDE: GLASS CARD --- */}
        <View className="flex-1 justify-center items-center px-6">
          <View
            style={{
              backgroundColor: "rgba(30, 30, 30, 0.75)",
              ...Platform.select({
                web: {
                  backdropFilter: "blur(16px)",
                  WebkitBackdropFilter: "blur(16px)",
                },
              }),
            }}
            className="w-full max-w-[460px] p-10 rounded-2xl border border-white/10 shadow-2xl"
          >
            <Text className="text-white text-2xl font-bold mb-6 text-center lg:text-left">
              Create Account
            </Text>

            <ScrollView showsVerticalScrollIndicator={false}>
              {/* Username Input */}
              <View className="mb-4">
                <Text className="text-white text-xs font-bold mb-2 ml-1">
                  Username
                </Text>
                <TextInput
                  value={username}
                  onChangeText={setUsername}
                  placeholder="Choose a unique username"
                  placeholderTextColor="#666"
                  className="w-full bg-[#2a2a2a]/80 text-white p-3 rounded-md border border-white/5"
                />
              </View>

              {/* Email Input */}
              <View className="mb-4">
                <Text className="text-white text-xs font-bold mb-2 ml-1">
                  Email
                </Text>
                <TextInput
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  placeholder="Enter your email"
                  placeholderTextColor="#666"
                  className="w-full bg-[#2a2a2a]/80 text-white p-3 rounded-md border border-white/5"
                />
              </View>

              {/* Password Input */}
              <View className="mb-4">
                <Text className="text-white text-xs font-bold mb-2 ml-1">
                  Password
                </Text>
                <View className="flex-row items-center bg-[#2a2a2a]/80 rounded-md border border-white/5 pr-3">
                  <TextInput
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry={!showPassword}
                    placeholder="Create a password"
                    placeholderTextColor="#666"
                    className="flex-1 text-white p-3"
                  />
                  <TouchableOpacity
                    onPress={() => setShowPassword(!showPassword)}
                  >
                    <MaterialCommunityIcons
                      name={showPassword ? "eye-off-outline" : "eye-outline"}
                      size={20}
                      color="#888"
                    />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Confirm Password Input */}
              <View className="mb-6">
                <Text className="text-white text-xs font-bold mb-2 ml-1">
                  Confirm Password
                </Text>
                <TextInput
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  secureTextEntry={!showPassword}
                  placeholder="Confirm your password"
                  placeholderTextColor="#666"
                  className="w-full bg-[#2a2a2a]/80 text-white p-3 rounded-md border border-white/5"
                />
              </View>

              {error && (
                <Text className="text-red-400 text-xs mb-4 text-center">
                  {error}
                </Text>
              )}

              {/* Sign Up Button */}
              <TouchableOpacity
                onPress={handleSignup}
                disabled={submitting}
                activeOpacity={0.8}
                className="w-full bg-[#ff9500] py-3.5 rounded-md shadow-lg"
              >
                {submitting ? (
                  <ActivityIndicator color="white" />
                ) : (
                  <Text className="text-white text-center font-black text-base uppercase tracking-widest">
                    Sign Up
                  </Text>
                )}
              </TouchableOpacity>

              {/* Login Footer */}
              <View className="flex-row justify-center mt-8">
                <Text className="text-white/60 text-xs">
                  {" Already Have an Account? "}
                </Text>
                <TouchableOpacity
                  onPress={() => router.replace("/Client_side/login")}
                >
                  <Text className="text-[#ff9500] font-bold text-xs">
                    Login
                  </Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </ImageBackground>
    </View>
  );
};

export default SignupWeb;
