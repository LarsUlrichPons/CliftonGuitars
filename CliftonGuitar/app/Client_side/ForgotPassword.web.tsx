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

// --- COMPONENT: CUSTOM MODAL (Consistent with Profile/Address) ---
const CustomModal = ({
  visible,
  title,
  message,
  type,
  onConfirm,
}: {
  visible: boolean;
  title: string;
  message: string;
  type: "success" | "error";
  onConfirm: () => void;
}) => {
  if (!visible) return null;

  return (
    <Modal animationType="fade" transparent={true} visible={visible}>
      <View className="flex-1 items-center justify-center bg-black/80 p-6 z-50">
        <View className="bg-[#1A1A1A] rounded-xl w-full max-w-sm p-8 border border-white/10 shadow-2xl items-center">
          <Ionicons
            name={type === "success" ? "checkmark-circle" : "alert-circle"}
            size={56}
            color={type === "success" ? "#4ADE80" : "#EF4444"}
            className="mb-4"
          />
          <Text className="text-xl font-bold text-white text-center mb-2">
            {title}
          </Text>
          <Text className="text-gray-400 text-center mb-8 leading-5">
            {message}
          </Text>

          <TouchableOpacity
            onPress={onConfirm}
            className="w-full py-3 rounded-lg bg-[#E68A00] items-center transition-colors"
          >
            <Text className="text-black font-bold uppercase tracking-widest text-sm">
              OK
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

// --- MOVED OUTSIDE: INPUT COMPONENT (Prevents Focus Bug) ---
const IdentityInput = ({ step, value, onChangeText }: any) => (
  <View className="mb-5">
    <Text className="text-gray-500 text-[10px] font-bold mb-2 ml-1 uppercase tracking-widest">
      {step === 1 ? "Identity" : "8-Digit Code"}
    </Text>
    <TextInput
      value={value}
      onChangeText={onChangeText}
      placeholder={step === 1 ? "Username or Email" : "00000000"}
      placeholderTextColor="#444"
      className="w-full bg-[#050505] text-white p-4 rounded-xl border border-white/5"
      style={Platform.select({ web: { outlineStyle: "none" } as any })}
    />
  </View>
);

const PasswordInput = ({
  value,
  onChangeText,
  visible,
  toggleVisible,
}: any) => (
  <View className="mb-2">
    <Text className="text-gray-500 text-[10px] font-bold mb-2 ml-1 uppercase tracking-widest">
      New Password
    </Text>
    <View className="flex-row items-center bg-[#050505] rounded-xl border border-white/5 pr-4">
      <TextInput
        value={value}
        onChangeText={onChangeText}
        secureTextEntry={!visible}
        placeholder="Min. 8 characters"
        placeholderTextColor="#444"
        className="flex-1 text-white p-4"
        style={Platform.select({ web: { outlineStyle: "none" } as any })}
      />
      <TouchableOpacity onPress={toggleVisible}>
        <MaterialCommunityIcons
          name={visible ? "eye-off" : "eye"}
          size={20}
          color="#444"
        />
      </TouchableOpacity>
    </View>
  </View>
);

const ForgotPassword = () => {
  const [step, setStep] = useState<1 | 2>(1);
  const [input, setInput] = useState("");
  const [resolvedEmail, setResolvedEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  // Modal State
  const [modalVisible, setModalVisible] = useState(false);
  const [modalConfig, setModalConfig] = useState({
    title: "",
    message: "",
    type: "success" as "success" | "error",
    onConfirm: () => {},
  });

  const showModal = (
    title: string,
    message: string,
    type: "success" | "error",
    onConfirm?: () => void,
  ) => {
    setModalConfig({
      title,
      message,
      type,
      onConfirm: onConfirm || (() => setModalVisible(false)),
    });
    setModalVisible(true);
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
      showModal(
        "Check Email",
        "We sent an 8-digit code to your inbox.",
        "success",
        () => {
          setModalVisible(false);
          setStep(2);
        },
      );
    } catch (err: any) {
      showModal("Error", err.message, "error");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyAndReset = async () => {
    if (otp.length !== 8) {
      showModal(
        "Invalid Code",
        "Please enter the 8-digit OTP sent to your email.",
        "error",
      );
      return;
    }
    if (newPassword.length < 8) {
      showModal(
        "Password Weak",
        "New password must be at least 8 characters.",
        "error",
      );
      return;
    }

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

      showModal(
        "Success!",
        "Your password has been updated.",
        "success",
        () => {
          setModalVisible(false);
          router.replace("/Client_side/login");
        },
      );
    } catch (err: any) {
      showModal("Reset Failed", err.message, "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: "#000" }}>
      <CustomModal
        visible={modalVisible}
        title={modalConfig.title}
        message={modalConfig.message}
        type={modalConfig.type}
        onConfirm={modalConfig.onConfirm}
      />

      <ImageBackground
        source={require("@/assets/images/catalogs/LoadingPage.jpg")}
        style={{ flex: 1, flexDirection: "row" }}
        resizeMode="cover"
      >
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

            <IdentityInput
              step={step}
              value={step === 1 ? input : otp}
              onChangeText={step === 1 ? setInput : setOtp}
            />

            {step === 2 && (
              <PasswordInput
                value={newPassword}
                onChangeText={setNewPassword}
                visible={showPassword}
                toggleVisible={() => setShowPassword(!showPassword)}
              />
            )}

            <TouchableOpacity
              onPress={step === 1 ? handleSendCode : handleVerifyAndReset}
              disabled={loading}
              className="w-full bg-[#E68A00] py-4 rounded-xl shadow-2xl mt-8"
            >
              {loading ? (
                <ActivityIndicator color="white" />
              ) : (
                <Text className="text-black text-center font-black uppercase tracking-[2px]">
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
