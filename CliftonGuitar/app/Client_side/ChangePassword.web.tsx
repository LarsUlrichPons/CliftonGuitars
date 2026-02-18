import { ChatBubble } from "@/components/chatbubble";
import WebHeader from "@/components/header";
import ProfileSidebar from "@/components/ProfileSidebar"; // Ensure path is correct
import { supabase } from "@/lib/supabase";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
    ActivityIndicator,
    Platform,
    ScrollView,
    Text,
    TextInput,
    TouchableOpacity,
    useWindowDimensions,
    View,
} from "react-native";

export default function ChangePasswordWeb() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isMobile = width < 768;

  // --- STATE ---
  const [loading, setLoading] = useState(false);
  const [profileData, setProfileData] = useState<any>(null); // For sidebar context

  // Form State
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // Visibility Toggles
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  // Regex (Same as mobile)
  const passwordRegex =
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#^])[A-Za-z\d@$!%*?&#^]{8,}$/;

  // --- LOGIC ---

  // 1. Fetch Profile Data (for Sidebar)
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

  // 2. Validation
  const isFormValid =
    currentPassword.trim() !== "" &&
    newPassword.trim() !== "" &&
    confirmPassword.trim() !== "" &&
    passwordRegex.test(newPassword) &&
    newPassword === confirmPassword;

  // 3. Handle Save
  const handleSave = async () => {
    if (!isFormValid) {
      if (!passwordRegex.test(newPassword)) {
        window.alert(
          "Password must meet all requirements (8+ chars, Uppercase, Lowercase, Number, Symbol)",
        );
        return;
      }
      if (newPassword !== confirmPassword) {
        window.alert("New passwords do not match.");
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

      // A. Security Check: Re-authenticate with current password
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: user.email,
        password: currentPassword,
      });

      if (signInError) throw new Error("Incorrect current password.");

      // B. Update Password
      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (updateError) throw updateError;

      window.alert("Password changed successfully!");
      router.back();
    } catch (error: any) {
      window.alert(error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    if (window.confirm("Are you sure you want to logout?")) {
      await supabase.auth.signOut();
      router.replace("/Client_side/login");
    }
  };

  // --- RENDER HELPERS ---
  const renderInput = (
    label: string,
    value: string,
    setValue: (t: string) => void,
    isVisible: boolean,
    toggleVisible: () => void,
    placeholder: string,
  ) => (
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

  return (
    <View className="flex-1 bg-[#121212]">
      <ChatBubble />
      <WebHeader />

      <ScrollView
        className="flex-1 pt-24"
        contentContainerStyle={{ flexGrow: 1, alignItems: "center" }}
        showsVerticalScrollIndicator={false}
      >
        {/* Breadcrumb / Title */}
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
            activeMenu="Edit Profile" // Keep "Edit Profile" active as this is a sub-page
            isMobile={isMobile}
            onMenuPress={(item) => {
              if (item.route) router.push(item.route as any);
            }}
            onLogout={handleLogout}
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
              {/* INPUTS */}
              {renderInput(
                "Current Password",
                currentPassword,
                setCurrentPassword,
                showCurrent,
                () => setShowCurrent(!showCurrent),
                "Enter current password",
              )}

              {renderInput(
                "New Password",
                newPassword,
                setNewPassword,
                showNew,
                () => setShowNew(!showNew),
                "Enter new password",
              )}

              {renderInput(
                "Confirm Password",
                confirmPassword,
                setConfirmPassword,
                showConfirm,
                () => setShowConfirm(!showConfirm),
                "Confirm new password",
              )}

              {/* REQUIREMENTS BOX */}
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

              {/* ACTIONS */}
              <View className="flex-row items-center justify-end gap-4">
                <TouchableOpacity onPress={() => router.back()}>
                  <Text className="text-gray-400 hover:text-white transition-colors">
                    Cancel
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={handleSave}
                  disabled={!isFormValid || loading}
                  className={`px-8 py-3 rounded shadow-md ${
                    !isFormValid || loading
                      ? "bg-gray-700 opacity-50 cursor-not-allowed"
                      : "bg-[#FF9500] hover:bg-[#E68600]"
                  }`}
                >
                  {loading ? (
                    <ActivityIndicator color="white" size="small" />
                  ) : (
                    <Text className="text-white font-bold text-sm uppercase tracking-wide">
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
