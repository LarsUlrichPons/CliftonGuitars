import { ChatBubble } from "@/components/chatbubble";
import WebHeader from "@/components/header";
import ProfileSidebar from "@/components/ProfileSidebar"; // Ensure path is correct
import { supabase } from "@/lib/supabase";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";

// --- COMPONENT: CUSTOM MODAL ---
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

  let iconName: any = "checkmark-circle";
  let iconColor = "#4ADE80"; // Green for success
  if (type === "error") {
    iconName = "alert-circle";
    iconColor = "#EF4444"; // Red for error
  }

  return (
    <Modal animationType="fade" transparent={true} visible={visible}>
      <View className="flex-1 items-center justify-center bg-black/80 p-6 z-50">
        <View className="bg-[#1A1A1A] rounded-xl w-full max-w-sm p-8 border border-white/10 shadow-2xl items-center">
          <Ionicons
            name={iconName}
            size={56}
            color={iconColor}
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
            className="w-full py-3 rounded-lg bg-[#FF9500] hover:bg-[#E68A00] items-center transition-colors"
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

// --- MOVED OUTSIDE: INPUT FIELD COMPONENT ---
const PasswordInput = ({
  label,
  value,
  setValue,
  isVisible,
  toggleVisible,
  placeholder,
}: any) => (
  <View className="mb-6">
    <Text className="text-gray-500 mb-2 text-sm">{label}</Text>
    <View className="flex-row items-center bg-[#252525] border border-white/10 rounded px-4 h-12 focus-within:border-[#FF9500] transition-colors">
      <TextInput
        value={value}
        onChangeText={setValue}
        secureTextEntry={!isVisible}
        placeholder={placeholder}
        placeholderTextColor="#555"
        className="flex-1 text-white h-full outline-none"
        style={Platform.select({
          web: { outlineStyle: "none" } as any,
        })}
      />
      <TouchableOpacity onPress={toggleVisible}>
        <MaterialCommunityIcons
          name={isVisible ? "eye-off-outline" : "eye-outline"}
          size={20}
          color="#888"
        />
      </TouchableOpacity>
    </View>
  </View>
);

export default function ChangePasswordWeb() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isMobile = width < 768;

  // --- STATE ---
  const [loading, setLoading] = useState(false);
  const [profileData, setProfileData] = useState<any>(null);

  // Form State
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // Visibility Toggles
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  // Modal State
  const [modalVisible, setModalVisible] = useState(false);
  const [modalConfig, setModalConfig] = useState({
    title: "",
    message: "",
    type: "success" as "success" | "error",
    onConfirm: () => {},
  });

  // Regex
  const passwordRegex =
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#^])[A-Za-z\d@$!%*?&#^]{8,}$/;

  // --- LOGIC ---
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

  useEffect(() => {
    const fetchUserData = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        router.replace("/Client_side/login");
        return;
      }
      const { data } = await supabase
        .from("customers")
        .select("*")
        .eq("user_id", user.id)
        .single();
      if (data) setProfileData(data);
    };
    fetchUserData();
  }, []);

  const isFormValid =
    currentPassword.trim() !== "" &&
    newPassword.trim() !== "" &&
    confirmPassword.trim() !== "" &&
    passwordRegex.test(newPassword) &&
    newPassword === confirmPassword;

  const handleSave = async () => {
    if (!isFormValid) {
      if (!passwordRegex.test(newPassword)) {
        showModal(
          "Invalid Password",
          "Password must meet all requirements (8+ chars, Uppercase, Lowercase, Number, Symbol)",
          "error",
        );
        return;
      }
      if (newPassword !== confirmPassword) {
        showModal("Password Mismatch", "New passwords do not match.", "error");
        return;
      }
      return;
    }

    setLoading(true);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user || !user.email) throw new Error("Session expired.");

      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: user.email,
        password: currentPassword,
      });

      if (signInError) throw new Error("Incorrect current password.");

      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (updateError) throw updateError;

      showModal("Success!", "Password changed successfully!", "success", () => {
        setModalVisible(false);
        router.back();
      });
    } catch (error: any) {
      showModal("Error", error.message, "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <View className="flex-1 bg-[#121212]">
      <ChatBubble />
      <WebHeader />

      <CustomModal
        visible={modalVisible}
        title={modalConfig.title}
        message={modalConfig.message}
        type={modalConfig.type}
        onConfirm={modalConfig.onConfirm}
      />

      <ScrollView
        className="flex-1 pt-24"
        contentContainerStyle={{ flexGrow: 1, alignItems: "center" }}
        showsVerticalScrollIndicator={false}
      >
        <View className="w-full max-w-[1200px] px-6 pb-4">
          <Text className="text-gray-400 text-lg font-medium">
            Profile <Text className="text-gray-600">change password</Text>
          </Text>
        </View>

        <View
          className={`w-full max-w-[1200px] pb-10 px-6 mx-auto gap-6 ${
            isMobile ? "flex-col" : "flex-row items-start"
          }`}
        >
          {/* ================= SIDEBAR ================= */}
          <ProfileSidebar
            profile={profileData}
            activeMenu="Edit Profile"
            isMobile={isMobile}
            onMenuPress={(item) => {
              if (item.route) router.push(item.route as any);
            }}
          />

          {/* ================= MAIN CONTENT ================= */}
          <View className="flex-1 bg-[#1A1A1A] rounded-xl border border-white/5 p-8 shadow-sm min-h-[600px]">
            <View className="border-b border-white/10 pb-6 mb-8">
              <Text className="text-white text-2xl font-bold mb-1">
                Change Password
              </Text>
              <Text className="text-gray-400 text-sm">
                Ensure your account is using a long, random password to stay
                secure.
              </Text>
            </View>

            <View className="max-w-2xl">
              <PasswordInput
                label="Current Password"
                value={currentPassword}
                setValue={setCurrentPassword}
                isVisible={showCurrent}
                toggleVisible={() => setShowCurrent(!showCurrent)}
                placeholder="Enter current password"
              />

              <PasswordInput
                label="New Password"
                value={newPassword}
                setValue={setNewPassword}
                isVisible={showNew}
                toggleVisible={() => setShowNew(!showNew)}
                placeholder="Enter new password"
              />

              <PasswordInput
                label="Confirm Password"
                value={confirmPassword}
                setValue={setConfirmPassword}
                isVisible={showConfirm}
                toggleVisible={() => setShowConfirm(!showConfirm)}
                placeholder="Confirm new password"
              />

              <View className="bg-[#252525] p-4 rounded border border-white/5 mb-8">
                <Text className="text-[#FF9500] font-semibold text-sm mb-2">
                  Password Requirements:
                </Text>
                <Text className="text-gray-400 text-xs leading-5">
                  • At least 8 characters{"\n"}• One uppercase letter{"\n"}• One
                  lowercase letter{"\n"}• One number{"\n"}• One symbol (@ $ ! %
                  * ? & # ^)
                </Text>
              </View>

              <View className="flex-row items-center justify-end gap-4">
                <TouchableOpacity onPress={() => router.back()}>
                  <Text className="text-gray-400 hover:text-white transition-colors">
                    Cancel
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={handleSave}
                  disabled={!isFormValid || loading}
                  className={`px-8 py-3 rounded shadow-md transition-all ${
                    !isFormValid || loading
                      ? "bg-gray-700 opacity-50 cursor-not-allowed"
                      : "bg-[#FF9500] hover:bg-[#E68600]"
                  }`}
                >
                  {loading ? (
                    <ActivityIndicator color="white" size="small" />
                  ) : (
                    <Text className="text-black font-bold text-sm uppercase tracking-wide">
                      Save Changes
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
