import { ChatBubble } from "@/components/chatbubble";
import WebHeader from "@/components/header";
import ProfileSidebar from "@/components/ProfileSidebar";
import { supabase } from "@/lib/supabase";
import { Feather, Ionicons } from "@expo/vector-icons";
import { decode } from "base64-arraybuffer";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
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
// This fixed the focus jumping bug!
const InputGroup = ({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType = "default",
}: {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
  keyboardType?: any;
}) => (
  <View className="flex-1 min-w-[300px]">
    <Text className="text-gray-500 mb-2 text-sm">{label}</Text>
    <TextInput
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor="#555"
      keyboardType={keyboardType}
      className="bg-[#252525] border border-white/10 text-white rounded px-4 h-12 focus:border-[#FF9500] outline-none transition-colors"
      style={Platform.select({
        web: { outlineStyle: "none" } as any,
      })}
    />
  </View>
);

export default function EditProfileWeb() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isMobile = width < 768;

  // --- STATE ---
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [profileData, setProfileData] = useState<any>(null);
  const [profileImage, setProfileImage] = useState<string | null>(null);
  const [base64Image, setBase64Image] = useState<string | null>(null);

  const [username, setUsername] = useState("");
  const [firstname, setFirstname] = useState("");
  const [lastname, setLastname] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [originalData, setOriginalData] = useState<any>({});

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

  // 1. Fetch Data
  useEffect(() => {
    const fetchUserData = async () => {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) {
          router.replace("/Client_side/login");
          return;
        }

        const { data, error } = await supabase
          .from("customers")
          .select("*")
          .eq("user_id", user.id)
          .single();

        if (error) throw error;

        if (data) {
          setProfileData(data);
          setOriginalData(data);
          setUsername(data.username || "");
          setFirstname(data.first_name || "");
          setLastname(data.last_name || "");
          setEmail(data.email || "");
          setPhone(data.contact_num || "");
          setProfileImage(data.avatar_url);
        }
      } catch (error) {
        console.error("Error fetching profile:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchUserData();
  }, []);

  // 2. Image Picker
  const handleImagePick = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.5,
        base64: true,
      });

      if (!result.canceled && result.assets[0]) {
        setProfileImage(result.assets[0].uri);
        setBase64Image(result.assets[0].base64 || null);
      }
    } catch (e) {
      console.log(e);
    }
  };

  // 3. Upload Logic
  const uploadImage = async (userId: string) => {
    if (!base64Image) return profileImage;
    try {
      const fileName = `${userId}/${Date.now()}.jpg`;
      const { error } = await supabase.storage
        .from("profile_avatars")
        .upload(fileName, decode(base64Image), { contentType: "image/jpeg" });

      if (error) throw error;

      const { data } = supabase.storage
        .from("profile_avatars")
        .getPublicUrl(fileName);
      return `${data.publicUrl}?t=${new Date().getTime()}`;
    } catch (error) {
      console.log("Upload error", error);
      return null;
    }
  };

  // 4. Save Logic
  const handleSave = async () => {
    if (!username || !firstname || !lastname) {
      showModal(
        "Required Fields",
        "Please fill in all required fields.",
        "error",
      );
      return;
    }

    if (phone.length !== 11) {
      showModal("Invalid Phone", "Phone number must be 11 digits.", "error");
      return;
    }

    setSaving(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("No user found");

      let avatarUrl = profileImage;
      if (base64Image) {
        avatarUrl = await uploadImage(user.id);
      }

      const formatName = (name: string) =>
        name.charAt(0).toUpperCase() + name.slice(1).toLowerCase();

      const { error } = await supabase
        .from("customers")
        .update({
          username,
          first_name: formatName(firstname),
          last_name: formatName(lastname),
          contact_num: phone,
          avatar_url: avatarUrl,
        })
        .eq("user_id", user.id);

      if (error) throw error;

      showModal("Success!", "Profile updated successfully!", "success", () => {
        setModalVisible(false);
        // Refresh local original data
        setOriginalData({
          ...originalData,
          username,
          first_name: formatName(firstname),
          last_name: formatName(lastname),
          contact_num: phone,
        });
        setBase64Image(null);
      });
    } catch (error: any) {
      showModal("Error", error.message, "error");
    } finally {
      setSaving(false);
    }
  };

  const isDataChanged =
    username !== (originalData.username || "") ||
    firstname !== (originalData.first_name || "") ||
    lastname !== (originalData.last_name || "") ||
    phone !== (originalData.contact_num || "") ||
    base64Image !== null;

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
        <View
          className={`w-full max-w-[1200px]  pt-[40px] pb-10 px-6 mx-auto gap-6 ${isMobile ? "flex-col" : "flex-row items-start"}`}
        >
          <ProfileSidebar
            profile={profileData}
            activeMenu="Edit Profile"
            isMobile={isMobile}
            onMenuPress={(item) => {
              if (item.route) router.push(item.route as any);
            }}
          />

          <View className="flex-1 bg-[#1A1A1A] rounded-xl border border-white/5 p-8 shadow-sm min-h-[600px]">
            {loading ? (
              <View className="flex-1 items-center justify-center">
                <ActivityIndicator size="large" color="#FF9500" />
              </View>
            ) : (
              <View className="flex-1">
                <View className="border-b border-white/10 pb-6 mb-8">
                  <Text className="text-white text-2xl font-bold mb-1">
                    My Profile
                  </Text>
                  <Text className="text-gray-400 text-sm">
                    Manage and protect your account
                  </Text>
                </View>

                {/* --- AVATAR SECTION --- */}
                <View className="items-center mb-10">
                  <View className="relative group cursor-pointer">
                    <TouchableOpacity onPress={handleImagePick}>
                      <Image
                        source={{
                          uri:
                            profileImage || "https://via.placeholder.com/150",
                        }}
                        className="w-28 h-28 rounded-full border-4 border-[#2A2A2A]"
                      />
                      <View className="absolute inset-0 rounded-full bg-black/40 items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                        <Ionicons name="camera" size={24} color="white" />
                      </View>
                    </TouchableOpacity>
                  </View>
                  <TouchableOpacity
                    onPress={handleImagePick}
                    className="mt-3 flex-row items-center gap-2"
                  >
                    <Feather name="upload" size={14} color="#9CA3AF" />
                    <Text className="text-gray-400 text-sm hover:text-white transition-colors">
                      Upload Photo
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* --- FORM SECTION --- */}
                <View className="flex-1 max-w-4xl mx-auto w-full gap-y-6">
                  <View className="flex-row flex-wrap gap-6">
                    <InputGroup
                      label="Username"
                      value={username}
                      onChangeText={setUsername}
                      placeholder="Enter username"
                    />
                    <View className="flex-1 min-w-[300px]">
                      <Text className="text-gray-500 mb-2 text-sm">
                        Password
                      </Text>
                      <View className="flex-row items-center bg-[#252525] border border-white/10 rounded px-4 h-12">
                        <Text className="text-white flex-1">**********</Text>
                        <TouchableOpacity
                          onPress={() =>
                            router.push("/Client_side/ChangePassword")
                          }
                        >
                          <Text className="text-[#FF9500] font-bold text-sm">
                            Change
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>

                  <View className="flex-row flex-wrap gap-6">
                    <InputGroup
                      label="First Name"
                      value={firstname}
                      onChangeText={setFirstname}
                      placeholder="Enter first name"
                    />
                    <InputGroup
                      label="Last Name"
                      value={lastname}
                      onChangeText={setLastname}
                      placeholder="Enter last name"
                    />
                  </View>

                  <View className="flex-row flex-wrap gap-6">
                    <InputGroup
                      label="Phone Number"
                      value={phone}
                      onChangeText={(text) =>
                        setPhone(text.replace(/[^0-9]/g, "").slice(0, 11))
                      }
                      placeholder="09123456789"
                      keyboardType="numeric"
                    />
                    <View className="flex-1 min-w-[300px]">
                      <Text className="text-gray-500 mb-2 text-sm">Email</Text>
                      <TextInput
                        value={email}
                        editable={false}
                        className="bg-[#252525] border border-white/10 text-gray-500 rounded px-4 h-12"
                      />
                    </View>
                  </View>

                  <View className="mt-8 items-end">
                    <TouchableOpacity
                      onPress={handleSave}
                      disabled={!isDataChanged || saving}
                      className={`px-12 py-3 rounded shadow-md ${!isDataChanged || saving ? "bg-gray-600 opacity-50" : "bg-[#FF9500]"}`}
                    >
                      {saving ? (
                        <ActivityIndicator color="white" />
                      ) : (
                        <Text className="text-black font-bold text-base uppercase tracking-wide">
                          Save
                        </Text>
                      )}
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            )}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
