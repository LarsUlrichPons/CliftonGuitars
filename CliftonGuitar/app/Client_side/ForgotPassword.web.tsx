import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import {
    ActivityIndicator,
    ImageBackground,
    Modal,
    Platform,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { supabase } from "../../lib/supabase";

// --- Custom Alert Component ---
const CustomAlert = ({
  visible,
  title,
  message,
  type = "success",
  onClose,
}: {
  visible: boolean;
  title: string;
  message: string;
  type?: "success" | "error";
  onClose: () => void;
}) => {
  return (
    <Modal transparent visible={visible} animationType="fade">
      <View className="flex-1 bg-black/90 items-center justify-center p-6">
        <View className="w-full max-w-[320px] bg-[#0a0a0a] border border-white/5 rounded-3xl p-8 items-center shadow-2xl">
          <Ionicons
            name={type === "success" ? "checkmark-circle" : "alert-circle"}
            size={50}
            color={type === "success" ? "#4ADE80" : "#F87171"}
          />
          <Text className="text-white text-xl font-bold mt-4 text-center">
            {title}
          </Text>
          <Text className="text-gray-500 text-sm mt-2 text-center leading-5">
            {message}
          </Text>
          <TouchableOpacity
            onPress={onClose}
            className="mt-8 bg-white/5 w-full py-3 rounded-xl border border-white/10"
          >
            <Text className="text-white text-center font-bold">Dismiss</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const ForgotPassword = () => {
  const [step, setStep] = useState<1 | 2>(1);
  const [input, setInput] = useState("");
  const [resolvedEmail, setResolvedEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  // Alert State
  const [alertConfig, setAlertConfig] = useState({
    visible: false,
    title: "",
    message: "",
    type: "success" as "success" | "error",
  });

  const showAlert = (
    title: string,
    message: string,
    type: "success" | "error",
  ) => {
    setAlertConfig({ visible: true, title, message, type });
  };

  const handleSendCode = async () => {
    if (!input.trim()) return;
    setLoading(true);
    try {
      const isEmail = /\S+@\S+\.\S+/.test(input.trim());
      const { data, error: lookupError } = await supabase
        .from("customers")
        .select("email")
        .eq(isEmail ? "email" : "username", input.trim())
        .maybeSingle();

      if (lookupError || !data?.email) throw new Error("Account not found.");

      const { error: resetError } = await supabase.auth.resetPasswordForEmail(
        data.email,
      );
      if (resetError) throw resetError;

      setResolvedEmail(data.email);
      showAlert(
        "Check Email",
        "We sent an 8-digit code to your inbox.",
        "success",
      );
      setStep(2);
    } catch (err: any) {
      showAlert("Error", err.message, "error");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyAndReset = async () => {
    if (otp.length !== 8) return;
    setLoading(true);
    try {
      const { error: vError } = await supabase.auth.verifyOtp({
        email: resolvedEmail,
        token: otp,
        type: "recovery",
      });
      if (vError) throw vError;
      const { error: uError } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (uError) throw uError;

      showAlert("Success!", "Your password has been updated.", "success");
      setTimeout(() => router.replace("/Client_side/login"), 2000);
    } catch (err: any) {
      showAlert("Reset Failed", err.message, "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: "#000" }}>
      <ImageBackground
        source={require("@/assets/images/catalogs/LoadingPage.jpg")}
        style={{ flex: 1, flexDirection: "row" }}
        resizeMode="cover"
      >
        <CustomAlert
          visible={alertConfig.visible}
          title={alertConfig.title}
          message={alertConfig.message}
          type={alertConfig.type}
          onClose={() => setAlertConfig({ ...alertConfig, visible: false })}
        />

        <View className="absolute inset-0 bg-black/80" />

        {/* --- LEFT SIDE: BRANDING --- */}
        <View className="flex-1 justify-center px-20 hidden lg:flex">
          <Text className="text-white/40 text-sm font-bold tracking-[4px] mb-2 uppercase">
            No Frills Just Tone
          </Text>
          <Text className="text-white text-7xl font-black mb-4 uppercase leading-[0.9]">
            {step === 1 ? "TROUBLE\nSIGNING IN?" : "SECURE YOUR\nACCOUNT"}
          </Text>
          <View className="w-20 h-1 bg-[#E68A00] mb-6" />
          <Text className="text-gray-500 text-lg max-w-sm leading-6">
            {" Don't worry, we'll get you back to your gear in no time."}
          </Text>
        </View>

        {/* --- RIGHT SIDE: GLASS CARD --- */}
        <View className="flex-1 justify-center items-center px-6">
          <View
            style={{
              backgroundColor: "rgba(0, 0, 0, 0.4)",
              ...Platform.select({
                web: {
                  backdropFilter: "blur(20px)",
                  WebkitBackdropFilter: "blur(20px)",
                },
              }),
            }}
            className="w-full max-w-[440px] p-12 rounded-[32px] border border-white/5 shadow-2xl"
          >
            <Text className="text-white text-3xl font-bold mb-8">
              {step === 1 ? "Reset" : "Set New"}
            </Text>

            <View className="mb-5">
              <Text className="text-gray-500 text-[10px] font-bold mb-2 ml-1 uppercase tracking-widest">
                {step === 1 ? "Identity" : "8-Digit Code"}
              </Text>
              <TextInput
                value={step === 1 ? input : otp}
                onChangeText={step === 1 ? setInput : setOtp}
                placeholder={step === 1 ? "Username or Email" : "00000000"}
                placeholderTextColor="#444"
                className="w-full bg-[#050505] text-white p-4 rounded-xl border border-white/5"
              />
            </View>

            {step === 2 && (
              <View className="mb-2">
                <Text className="text-gray-500 text-[10px] font-bold mb-2 ml-1 uppercase tracking-widest">
                  New Password
                </Text>
                <View className="flex-row items-center bg-[#050505] rounded-xl border border-white/5 pr-4">
                  <TextInput
                    value={newPassword}
                    onChangeText={setNewPassword}
                    secureTextEntry={!showPassword}
                    placeholder="Min. 8 characters"
                    placeholderTextColor="#444"
                    className="flex-1 text-white p-4"
                  />
                  <TouchableOpacity
                    onPress={() => setShowPassword(!showPassword)}
                  >
                    <MaterialCommunityIcons
                      name={showPassword ? "eye-off" : "eye"}
                      size={20}
                      color="#444"
                    />
                  </TouchableOpacity>
                </View>
              </View>
            )}

            <TouchableOpacity
              onPress={step === 1 ? handleSendCode : handleVerifyAndReset}
              disabled={loading}
              className="w-full bg-[#E68A00] py-4 rounded-xl shadow-2xl mt-8"
            >
              {loading ? (
                <ActivityIndicator color="white" />
              ) : (
                <Text className="text-white text-center font-black uppercase tracking-[2px]">
                  Next
                </Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              className="mt-10 items-center"
              onPress={() => (step === 2 ? setStep(1) : router.back())}
            >
              <Text className="text-white font-bold text-xs underline">
                {step === 2 ? "Back to Email" : "Cancel"}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </ImageBackground>
    </View>
  );
};

export default ForgotPassword;
