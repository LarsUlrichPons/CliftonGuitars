import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  ImageBackground,
  Platform,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { supabase } from "../../lib/supabase";

const LoginWeb = () => {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleLogin = async () => {
    setError(null);
    if (!username || !password) {
      setError("Please enter both credentials.");
      return;
    }

    setSubmitting(true);
    try {
      const isEmail = /\S+@\S+\.\S+/.test(username);
      let loginEmail = username;

      if (!isEmail) {
        const { data, error: lookupError } = await supabase
          .from("customers")
          .select("email")
          .eq("username", username)
          .maybeSingle();

        if (lookupError || !data?.email)
          throw new Error("Invalid username or password.");
        loginEmail = data.email;
      }

      const { data: authData, error: authError } =
        await supabase.auth.signInWithPassword({
          email: loginEmail,
          password: password,
        });

      if (authError) throw authError;
      router.replace("/(tabs)/home");
    } catch (err: any) {
      setError("Invalid username or password.");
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
            WELCOME BACK TO{"\n"}CLIFTUNES!
          </Text>
          <Text className="text-white/70 text-lg max-w-sm leading-6">
            Login to access your orders, wishlist, and exclusive guitar
            tutorials.
          </Text>
        </View>

        {/* --- RIGHT SIDE: GLASS CARD --- */}
        <View className="flex-1 justify-center items-center px-6">
          <View
            style={{
              backgroundColor: "rgba(30, 30, 30, 0.75)",
              // Web-specific blur effect
              ...Platform.select({
                web: {
                  backdropFilter: "blur(12px)",
                  WebkitBackdropFilter: "blur(12px)",
                },
              }),
            }}
            className="w-full max-w-[440px] p-10 rounded-2xl border border-white/10 shadow-2xl"
          >
            {/* Input Groups */}
            <View className="mb-6">
              <Text className="text-white text-xs font-bold mb-2 ml-1">
                Username
              </Text>
              <TextInput
                value={username}
                onChangeText={setUsername}
                placeholder="Enter your email or username"
                placeholderTextColor="#666"
                className="w-full bg-[#2a2a2a]/80 text-white p-3 rounded-md border border-white/5"
              />
            </View>

            <View className="mb-2">
              <Text className="text-white text-xs font-bold mb-2 ml-1">
                Password
              </Text>
              <View className="flex-row items-center bg-[#2a2a2a]/80 rounded-md border border-white/5 pr-3">
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                  placeholder="Enter your password"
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

            {/* Forgot Password Link */}
            <View className="w-full items-end mb-4">
              <TouchableOpacity
                onPress={() => router.push("/Client_side/ForgotPassword")}
              >
                <Text
                  className="text-white/60 text-[11px] font-bold"
                  style={{
                    textShadowColor: "rgba(0, 0, 0, 0.7)",
                    textShadowOffset: { width: 1, height: 1 },
                    textShadowRadius: 3,
                  }}
                >
                  Forgot Password?
                </Text>
              </TouchableOpacity>
            </View>

            {error && (
              <Text className="text-red-400 text-xs mb-4 text-center">
                {error}
              </Text>
            )}

            {/* Login Button */}
            <TouchableOpacity
              onPress={handleLogin}
              disabled={submitting}
              activeOpacity={0.8}
              className="w-full bg-[#ff9500] py-3.5 rounded-md shadow-lg"
            >
              {submitting ? (
                <ActivityIndicator color="white" />
              ) : (
                <Text className="text-white text-center font-black text-base uppercase tracking-widest">
                  Login
                </Text>
              )}
            </TouchableOpacity>

            {/* Sign Up Footer */}
            <View className="flex-row justify-center mt-8">
              <Text className="text-white/60 text-xs">
                {" Don't Have an Account? "}
              </Text>
              <TouchableOpacity
                onPress={() => router.replace("/Client_side/signup")}
              >
                <Text className="text-[#ff9500] font-bold text-xs">
                  Sign Up
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </ImageBackground>
    </View>
  );
};

export default LoginWeb;
