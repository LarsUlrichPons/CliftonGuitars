import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Animated,
  ImageBackground,
  Modal,
  Platform,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { supabase } from "../../lib/supabase";

// ─── Shake Animation ──────────────────────────────────────────────────────────
const shakeAnimation = new Animated.Value(0);

const startShake = () => {
  shakeAnimation.setValue(0);
  Animated.timing(shakeAnimation, {
    toValue: 1,
    duration: 300,
    useNativeDriver: true,
  }).start(() => shakeAnimation.setValue(0));
};

const shakeStyle = {
  transform: [
    {
      translateX: shakeAnimation.interpolate({
        inputRange: [0, 0.2, 0.4, 0.6, 0.8, 1],
        outputRange: [0, -10, 10, -10, 10, 0],
      }),
    },
  ],
};

// ─── Component ────────────────────────────────────────────────────────────────
const LoginWeb = () => {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Custom Modal state
  const [showCustomModal, setShowCustomModal] = useState(false);
  const [modalConfig, setModalConfig] = useState({
    title: "",
    message: "",
    type: "info" as "info" | "success" | "error",
  });
  const [fadeAnim] = useState(new Animated.Value(0));

  // ── Modal Helpers ────────────────────────────────────────────────────────────
  const showCustomAlert = (
    title: string,
    message: string,
    type: "info" | "success" | "error" = "info",
  ) => {
    if (Platform.OS === "web") {
      window.alert(`${title}\n\n${message}`);
      return;
    }
    setModalConfig({ title, message, type });
    setShowCustomModal(true);
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 300,
      useNativeDriver: true,
    }).start();
  };

  const hideCustomAlert = () => {
    Animated.timing(fadeAnim, {
      toValue: 0,
      duration: 200,
      useNativeDriver: true,
    }).start(() => setShowCustomModal(false));
  };

  // ── Custom Modal Component ───────────────────────────────────────────────────
  const CustomModal = () => (
    <Modal
      visible={showCustomModal}
      transparent
      animationType="none"
      onRequestClose={hideCustomAlert}
    >
      <View className="flex-1 justify-center items-center bg-black/50">
        <Animated.View
          style={{
            opacity: fadeAnim,
            transform: [
              {
                scale: fadeAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.8, 1],
                }),
              },
            ],
          }}
          className="bg-white rounded-2xl p-6 mx-4 w-80 shadow-lg"
        >
          <View className="items-center mb-4">
            <View
              className={`w-12 h-12 rounded-full items-center justify-center mb-3 ${
                modalConfig.type === "success"
                  ? "bg-green-100"
                  : modalConfig.type === "error"
                    ? "bg-red-100"
                    : "bg-blue-100"
              }`}
            >
              <MaterialCommunityIcons
                name={
                  modalConfig.type === "success"
                    ? "check-circle"
                    : modalConfig.type === "error"
                      ? "close-circle"
                      : "information"
                }
                size={24}
                color={
                  modalConfig.type === "success"
                    ? "#10B981"
                    : modalConfig.type === "error"
                      ? "#EF4444"
                      : "#3B82F6"
                }
              />
            </View>
            <Text className="text-xl font-bold text-gray-800 text-center">
              {modalConfig.title}
            </Text>
          </View>

          <View className="items-center mb-6">
            <Text className="text-base text-gray-600 text-center leading-6">
              {modalConfig.message}
            </Text>
          </View>

          <TouchableOpacity
            onPress={hideCustomAlert}
            className={`py-3 rounded-xl ${
              modalConfig.type === "success"
                ? "bg-green-500"
                : modalConfig.type === "error"
                  ? "bg-red-500"
                  : "bg-blue-500"
            }`}
          >
            <Text className="text-white text-center font-bold text-base">
              OK
            </Text>
          </TouchableOpacity>
        </Animated.View>
      </View>
    </Modal>
  );

  // ── Login Handler ────────────────────────────────────────────────────────────
  const handleLogin = async () => {
    setError(null);

    if (!username || !password) {
      setError("Please enter both credentials.");
      startShake();
      return;
    }

    setSubmitting(true);

    try {
      // Step 1: Resolve email from username if needed
      const isEmail = /\S+@\S+\.\S+/.test(username);
      let loginEmail = username;

      if (!isEmail) {
        const { data, error: lookupError } = await supabase
          .from("customers")
          .select("email")
          .eq("username", username)
          .maybeSingle();

        if (lookupError || !data?.email) {
          throw new Error("Invalid username or password.");
        }
        loginEmail = data.email;
      }

      // Step 2: Authenticate
      const { data: authData, error: authError } =
        await supabase.auth.signInWithPassword({
          email: loginEmail,
          password,
        });

      if (authError) {
        // Handle unverified email
        if (authError.message.includes("Email not confirmed")) {
          showCustomAlert(
            "Verification Required",
            "Please check your email to verify your account before logging in.",
            "info",
          );
          return; // Don't show red error text
        }
        throw new Error("Invalid username or password.");
      }

      // Step 3: Check profile completeness
      if (authData.user) {
        const { data: profile } = await supabase
          .from("customers")
          .select("first_name, address")
          .eq("user_id", authData.user.id)
          .single();

        if (!profile || !profile.first_name) {
          console.log("Profile incomplete. Redirecting to Setup");
          router.replace("/Client_side/User_Setup");
        } else {
          console.log("Profile complete. Redirecting to Home");
          router.replace("/(tabs)/home");
        }
      }
    } catch (err: any) {
      setError("Invalid username or password.");
      setPassword("");
      startShake();
    } finally {
      setSubmitting(false);
    }
  };

  // ── Render ───────────────────────────────────────────────────────────────────
  return (
    <View style={{ flex: 1, backgroundColor: "#000" }}>
      <ImageBackground
        source={require("@/assets/images/catalogs/LoadingPage.jpg")}
        style={{ flex: 1, flexDirection: "row" }}
        resizeMode="cover"
      >
        {/* Dark overlay */}
        <View className="absolute inset-0 bg-black/50" />

        {/* LEFT: Branding */}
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

        {/* RIGHT: Glass Card */}
        <View className="flex-1 justify-center items-center px-6">
          <Animated.View style={shakeStyle} className="w-full max-w-[460px]">
            <View
              style={{
                backgroundColor: "rgba(30, 30, 30, 0.75)",
                ...Platform.select({
                  web: {
                    backdropFilter: "blur(12px)",
                    WebkitBackdropFilter: "blur(12px)",
                  },
                }),
              }}
              className="w-full p-10 rounded-2xl border border-white/10 shadow-2xl"
            >
              {/* Username */}
              <View className="mb-6">
                <Text className="text-white text-xs font-bold mb-2 ml-1">
                  Username
                </Text>
                <TextInput
                  value={username}
                  onChangeText={(t) => {
                    setUsername(t);
                    if (error) setError(null);
                  }}
                  placeholder="Enter your email or username"
                  placeholderTextColor="#666"
                  autoCapitalize="none"
                  className="w-full bg-[#2a2a2a]/80 text-white p-3 rounded-md border border-white/5"
                />
              </View>

              {/* Password */}
              <View className="mb-2">
                <Text className="text-white text-xs font-bold mb-2 ml-1">
                  Password
                </Text>
                <View className="flex-row items-center bg-[#2a2a2a]/80 rounded-md border border-white/5 pr-3">
                  <TextInput
                    value={password}
                    onChangeText={(t) => {
                      setPassword(t);
                      if (error) setError(null);
                    }}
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

              {/* Forgot Password */}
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

              {/* Error */}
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
          </Animated.View>
        </View>
      </ImageBackground>

      {/* Custom Modal */}
      <CustomModal />
    </View>
  );
};

export default LoginWeb;
