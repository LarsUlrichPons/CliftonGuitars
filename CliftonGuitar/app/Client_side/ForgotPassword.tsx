import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useRef, useState } from "react";
import {
  Animated,
  ImageBackground,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { supabase } from "../../lib/supabase";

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

// --- Success Modal Component ---
interface ModalProps {
  visible: boolean;
  title: string;
  message: string;
}

const SuccessModal: React.FC<ModalProps> = ({ visible, title, message }) => {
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
      className="absolute inset-0 items-center justify-center z-50 bg-black/30"
      pointerEvents="box-none"
    >
      <View className="mx-6 max-w-sm w-full">
        <View className="items-center justify-center bg-white rounded-xl p-8 shadow-2xl elevation-5">
          {/* Success Icon */}
          <View className="mb-4">
            <Ionicons name="checkmark-circle" size={52} color="#10B981" />
          </View>

          {/* Title */}
          <Text className="text-2xl font-bold text-black text-center mb-3">
            {title}
          </Text>

          {/* Message */}
          <Text className="text-base text-gray-600 text-center leading-6">
            {message}
          </Text>
        </View>
      </View>
    </Animated.View>
  );
};

const ForgotPassword = () => {
  // --- State ---
  const [step, setStep] = useState<1 | 2>(1); // Step 1 = Email, Step 2 = OTP/Pass

  const [input, setInput] = useState<string>("");
  const [resolvedEmail, setResolvedEmail] = useState<string>("");

  const [otp, setOtp] = useState<string>("");
  const [newPassword, setNewPassword] = useState<string>("");

  // UI State
  const [showPassword, setShowPassword] = useState<boolean>(false);

  // Modal State (Controls visibility and text)
  const [modalConfig, setModalConfig] = useState<ModalProps>({
    visible: false,
    title: "",
    message: "",
  });

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(false);

  // --- Layout ---
  const { width, height } = useWindowDimensions();
  const isWeb = Platform.OS === "web";
  const isLargeScreen = width >= 768;
  const isExtraLargeScreen = width >= 1024;

  // --- Logic: Step 1 (Send Code) ---
  const handleSendCode = async () => {
    setError(null);
    if (!input.trim()) {
      setError("Please enter your username or email.");
      startShake();
      return;
    }

    setLoading(true);

    try {
      const trimmedInput = input.trim();
      const isEmail = /\S+@\S+\.\S+/.test(trimmedInput);

      // Determine which column to search against in the 'customers' table
      const searchColumn = isEmail ? "email" : "username";

      // 1. Check if the account exists in your DB (works for BOTH email and username now)
      const { data, error: lookupError } = await supabase
        .from("customers")
        .select("email")
        .eq(searchColumn, trimmedInput)
        .maybeSingle();

      // If database error or no user found
      if (lookupError || !data || !data.email) {
        throw new Error(
          isEmail
            ? "This email is not registered in our system."
            : "No account found with that username.",
        );
      }

      const emailToSend = data.email;
      setResolvedEmail(emailToSend);

      // 2. Send Supabase Reset
      const { error: resetError } =
        await supabase.auth.resetPasswordForEmail(emailToSend);
      if (resetError) throw resetError;

      // 3. SHOW MODAL (Code Sent)
      setModalConfig({
        visible: true,
        title: "Code Sent!",
        message: `We sent an 8-digit code to your email. Please check your inbox.`,
      });

      // 4. Wait 2 seconds, then Switch to Step 2
      setTimeout(() => {
        setModalConfig((prev) => ({ ...prev, visible: false }));
        setStep(2);
      }, 2000);
    } catch (err: any) {
      setError(err.message || "Failed to send code.");
      startShake();
    } finally {
      setLoading(false);
    }
  };

  // --- Logic: Step 2 (Verify & Reset) ---
  const handleVerifyAndReset = async () => {
    setError(null);

    // 1. Check if OTP is entered and Valid (8 digits)
    if (!otp.trim()) {
      setError("Please enter the verification code.");
      startShake();
      return;
    }

    if (otp.trim().length !== 8) {
      setError("Please enter a valid 8-digit code.");
      startShake();
      return;
    }

    // 2. Validate Password Strength
    if (
      newPassword.length < 8 ||
      !/[0-9]/.test(newPassword) ||
      !/[A-Z]/.test(newPassword) ||
      !/[^a-zA-Z0-9]/.test(newPassword)
    ) {
      setError(
        "Password must be at least 8 chars, with a number, capital letter, and symbol.",
      );
      startShake();
      return;
    }

    setLoading(true);

    try {
      // 3. Verify OTP
      const { error: verifyError } = await supabase.auth.verifyOtp({
        email: resolvedEmail,
        token: otp,
        type: "recovery",
      });

      if (verifyError) throw verifyError;

      // 4. Update Password
      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (updateError) throw updateError;

      // 5. SHOW MODAL (Success) then Redirect
      setModalConfig({
        visible: true,
        title: "Password Changed!",
        message:
          "Your password has been updated successfully. Redirecting to login...",
      });

      setTimeout(() => {
        setModalConfig((prev) => ({ ...prev, visible: false }));
        router.replace("/Client_side/login");
      }, 2000);
    } catch (err: any) {
      setError(err.message || "Invalid code or failed to reset.");
      startShake();
    } finally {
      setLoading(false);
    }
  };

  // --- Background Image ---
  const backgroundSource = isWeb
    ?  
      require("@/assets/images/catalogs/LoadingPage.jpg")
    : require("@/assets/images/catalogs/Login_SignUp_bg.png");

  return (
    <ImageBackground
      source={backgroundSource}
      resizeMode="cover"
      className="flex-1"
      blurRadius={5}
    >
      {/* Dynamic Success Modal */}
      <SuccessModal
        visible={modalConfig.visible}
        title={modalConfig.title}
        message={modalConfig.message}
      />

      {isWeb && <View className="absolute inset-0 bg-black/30" />}

      <KeyboardAvoidingView
        behavior={isWeb ? "height" : "padding"}
        className="flex-1"
        keyboardVerticalOffset={Platform.OS === "ios" ? 60 : 0}
      >
        <ScrollView
          contentContainerStyle={{
            flexGrow: 1,
            justifyContent: "flex-start",
            paddingTop: height * 0.15,
          }}
          className={`flex-1 ${isWeb ? "py-2" : "py-4"} ${isLargeScreen ? "py-12" : ""}`}
          keyboardShouldPersistTaps="handled"
        >
          {/* Main Container */}
          <View
            className={`
            w-full items-center
            ${isWeb ? "max-w-[420px] self-center mt-20" : ""} 
            ${isLargeScreen ? "max-w-[480px]" : ""}
            ${isExtraLargeScreen ? "max-w-[520px]" : ""}
          `}
          >
            {/* Header Section */}
            <View
              className={`
              justify-center items-center px-8
              ${isWeb ? "pt-4 pb-6" : "pt-40 pb-10"}
              ${isLargeScreen ? "pb-10" : ""}
            `}
            >
              <Text
                className={`
                font-extrabold text-white text-center tracking-wider
                ${isWeb ? "text-5xl" : "text-4xl"}
                ${isLargeScreen ? "text-6xl" : ""}
              `}
                style={{
                  textShadowColor: "rgba(0, 0, 0, 0.9)",
                  textShadowOffset: { width: 2, height: 2 },
                  textShadowRadius: 8,
                }}
              >
                Cliftunes
              </Text>
              <Text
                className="text-white/80 text-lg font-semibold mt-2"
                style={{
                  textShadowColor: "rgba(0, 0, 0, 0.7)",
                  textShadowOffset: { width: 1, height: 1 },
                  textShadowRadius: 3,
                }}
              >
                {step === 1 ? "Reset Password" : "Set New Password"}
              </Text>
            </View>

            {/* Form Section */}
            <View
              className={`
              w-full
              ${isWeb ? "px-10 pb-8" : "px-8 pb-8"} 
              ${isLargeScreen ? "px-12" : ""}
            `}
            >
              {/* Instructions Text */}
              <Text
                className="text-white/90 text-sm mb-4 pl-1"
                style={{
                  textShadowColor: "rgba(0, 0, 0, 0.5)",
                  textShadowOffset: { width: 1, height: 1 },
                  textShadowRadius: 2,
                }}
              >
                {step === 1
                  ? "Enter your username or email address to receive a verification code."
                  : `Enter the 8-digit code sent to your email and choose a new password.`}
              </Text>

              {/* --- STEP 1: INPUTS --- */}
              {step === 1 && (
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
                    ${isWeb ? "p-4 text-lg bg-white/95" : "p-4 text-base"}
                    ${isLargeScreen ? "p-5 text-xl rounded-2xl" : ""}
                  `}
                />
              )}

              {/* --- STEP 2: INPUTS --- */}
              {step === 2 && (
                <>
                  {/* OTP Input */}
                  <TextInput
                    placeholder="8-Digit Code"
                    placeholderTextColor="#888"
                    value={otp}
                    onChangeText={(t) => {
                      setOtp(t);
                      if (error) setError(null);
                    }}
                    keyboardType="number-pad"
                    maxLength={8}
                    className={`
                      w-full bg-white rounded-xl text-gray-800 mb-4 shadow-md
                      ${isWeb ? "p-4 text-lg bg-white/95" : "p-4 text-base"}
                    `}
                  />

                  {/* Password Input with Toggle */}
                  <View
                    className={`
                    w-full bg-white rounded-xl flex-row items-center mb-4 shadow-md
                    ${isWeb ? "bg-white/95" : ""}
                    ${isLargeScreen ? "rounded-2xl" : ""}
                  `}
                  >
                    <TextInput
                      placeholder="New Password"
                      placeholderTextColor="#888"
                      value={newPassword}
                      onChangeText={(t) => {
                        setNewPassword(t);
                        if (error) setError(null);
                      }}
                      secureTextEntry={!showPassword}
                      className={`
                        flex-1 text-gray-800
                        ${isWeb ? "p-4 text-lg" : "p-4 text-base"}
                        ${isLargeScreen ? "p-5 text-xl" : ""}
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
                </>
              )}

              {/* Error Message */}
              {error ? (
                <Text className="text-red-400 text-sm font-medium mb-3 px-1">
                  {error}
                </Text>
              ) : (
                <View className="h-3" />
              )}

              {/* Main Button */}
              <Animated.View style={shake}>
                <TouchableOpacity
                  onPress={step === 1 ? handleSendCode : handleVerifyAndReset}
                  className={`
                    w-full rounded-full items-center shadow-lg bg-yellow-400
                    ${loading ? "opacity-70" : ""}
                    ${isWeb ? "p-4" : "p-4"}
                    ${isLargeScreen ? "p-5" : ""}
                  `}
                  disabled={loading}
                >
                  <Text
                    className={`
                    font-bold text-gray-900
                    ${isWeb ? "text-lg" : "text-lg"}
                    ${isLargeScreen ? "text-xl" : ""}
                  `}
                  >
                    {loading
                      ? "Processing..."
                      : step === 1
                        ? "Send Code"
                        : "Reset Password"}
                  </Text>
                </TouchableOpacity>
              </Animated.View>

              {/* Bottom Link (Back / Retry) */}
              <View className="flex-row justify-center pt-8">
                <TouchableOpacity
                  onPress={() => {
                    if (step === 2) {
                      setStep(1); // Go back to step 1 to fix email
                      setError(null);
                    } else {
                      router.replace("/Client_side/login");
                    }
                  }}
                >
                  <Text
                    className="text-yellow-300 font-semibold text-base underline"
                    style={{
                      textShadowColor: "rgba(0, 0, 0, 0.7)",
                      textShadowOffset: { width: 1, height: 1 },
                      textShadowRadius: 3,
                    }}
                  >
                    {step === 2 ? "Back to Email Entry" : "Back to Log in"}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </ImageBackground>
  );
};

export default ForgotPassword;
