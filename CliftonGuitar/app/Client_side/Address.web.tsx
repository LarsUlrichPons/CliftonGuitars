import { ChatBubble } from "@/components/chatbubble";
import WebHeader from "@/components/header";
import ProfileSidebar from "@/components/ProfileSidebar"; // Ensure path is correct
import { supabase } from "@/lib/supabase";
import { Ionicons } from "@expo/vector-icons";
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

interface AddressData {
  fullName: string;
  phoneNumber: string;
  addressLine: string;
  city: string;
  zipCode: string;
}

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
const InputField = ({
  label,
  value,
  setValue,
  placeholder,
  multiline = false,
  keyboardType = "default",
  maxLength,
}: any) => (
  <View className="mb-6 flex-1 min-w-[300px]">
    <Text className="text-gray-500 mb-2 text-sm">{label}</Text>
    <TextInput
      value={value}
      onChangeText={setValue}
      placeholder={placeholder}
      placeholderTextColor="#555"
      multiline={multiline}
      numberOfLines={multiline ? 3 : 1}
      keyboardType={keyboardType}
      maxLength={maxLength}
      className={`bg-[#252525] border border-white/10 text-white rounded px-4 ${
        multiline ? "pt-3 h-24" : "h-12"
      } focus:border-[#FF9500] outline-none transition-colors`}
      style={Platform.select({
        web: { outlineStyle: "none" } as any,
      })}
    />
  </View>
);

export default function AddressWeb() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isMobile = width < 768;

  // --- STATE ---
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [profileData, setProfileData] = useState<any>(null); // For sidebar context

  // Form State
  const [fullName, setFullName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [addressLine, setAddressLine] = useState("");
  const [city, setCity] = useState("");
  const [zipCode, setZipCode] = useState("");

  const [originalData, setOriginalData] = useState<AddressData>({
    fullName: "",
    phoneNumber: "",
    addressLine: "",
    city: "",
    zipCode: "",
  });

  // Modal State
  const [modalVisible, setModalVisible] = useState(false);
  const [modalConfig, setModalConfig] = useState({
    title: "",
    message: "",
    type: "success" as "success" | "error",
    onConfirm: () => {},
  });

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

  // 1. Fetch Data
  useEffect(() => {
    const fetchData = async () => {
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
          .select("first_name, last_name, contact_num, address, avatar_url")
          .eq("user_id", user.id)
          .single();

        if (error) throw error;

        if (data) {
          setProfileData(data); // For sidebar

          // Parse Address Logic
          const combinedName = `${data.first_name || ""} ${
            data.last_name || ""
          }`.trim();
          const addressString = data.address || "";
          let parsedAddress = addressString;
          let parsedCity = "";
          let parsedZipCode = "";

          if (addressString.includes(",")) {
            const parts = addressString.split(",").map((part) => part.trim());
            const lastPart = parts[parts.length - 1];

            if (/^\d{4}$/.test(lastPart)) {
              parsedZipCode = lastPart;
              parts.pop();
              if (parts.length > 0) {
                parsedCity = parts[parts.length - 1];
                parts.pop();
              }
            } else {
              parsedCity = lastPart;
              parts.pop();
            }
            parsedAddress = parts.join(", ");
          }

          const loadedData = {
            fullName: combinedName,
            phoneNumber: data.contact_num || "",
            addressLine: parsedAddress,
            city: parsedCity,
            zipCode: parsedZipCode,
          };

          setFullName(loadedData.fullName);
          setPhoneNumber(loadedData.phoneNumber);
          setAddressLine(loadedData.addressLine);
          setCity(loadedData.city);
          setZipCode(loadedData.zipCode);
          setOriginalData(loadedData);
        }
      } catch (error) {
        console.error("Error fetching address:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  // 2. Validation
  const isFormValid =
    fullName.trim() !== "" &&
    phoneNumber.replace(/\D/g, "").length === 11 &&
    addressLine.trim() !== "" &&
    city.trim() !== "" &&
    zipCode.length === 4;

  const isDataChanged =
    fullName !== originalData.fullName ||
    phoneNumber !== originalData.phoneNumber ||
    addressLine !== originalData.addressLine ||
    city !== originalData.city ||
    zipCode !== originalData.zipCode;

  // 3. Save Logic
  const handleSave = async () => {
    if (!isFormValid) {
      showModal(
        "Missing Fields",
        "Please fill in all fields correctly before saving.",
        "error",
      );
      return;
    }

    setSaving(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("No user logged in");

      // Format Name
      const formatName = (name: string) =>
        name
          .trim()
          .split(" ")
          .map(
            (word) =>
              word.charAt(0).toUpperCase() + word.slice(1).toLowerCase(),
          )
          .join(" ");

      const formattedName = formatName(fullName);
      const nameParts = formattedName.split(" ");
      const firstName = nameParts[0];
      const lastName = nameParts.slice(1).join(" ") || "";

      // Format Address
      const fullAddress =
        `${addressLine.trim()}, ${city.trim()}, ${zipCode}`.trim();

      const { error } = await supabase
        .from("customers")
        .update({
          first_name: firstName,
          last_name: lastName,
          contact_num: phoneNumber,
          address: fullAddress,
        })
        .eq("user_id", user.id);

      if (error) throw error;

      // Update local state to reflect "saved" status
      setOriginalData({
        fullName: formattedName,
        phoneNumber,
        addressLine: addressLine.trim(),
        city: city.trim(),
        zipCode,
      });

      showModal(
        "Success!",
        "Your delivery address has been updated successfully.",
        "success",
      );
    } catch (error: any) {
      showModal("Error", error.message, "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <View className="flex-1 bg-[#121212]">
      <ChatBubble />
      <WebHeader />

      {/* RENDER THE MODAL */}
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
          className={`w-full max-w-[1200px] pb-10 px-6 mx-auto gap-6 ${
            isMobile ? "flex-col" : "flex-row items-start"
          }`}
        >
          {/* ================= SIDEBAR ================= */}
          <ProfileSidebar
            profile={profileData}
            activeMenu="Edit Address"
            isMobile={isMobile}
            onMenuPress={(item) => {
              if (item.route) router.push(item.route as any);
            }}
            // NO MORE ONLOGOUT PROP HERE! The sidebar handles it natively now.
          />

          {/* ================= MAIN CONTENT ================= */}
          <View className="flex-1 bg-[#1A1A1A] rounded-xl border border-white/5 p-8 shadow-sm min-h-[600px]">
            {loading ? (
              <View className="flex-1 items-center justify-center">
                <ActivityIndicator size="large" color="#FF9500" />
              </View>
            ) : (
              <View className="flex-1">
                <View className="border-b border-white/10 pb-6 mb-8">
                  <Text className="text-white text-2xl font-bold mb-1">
                    My Address
                  </Text>
                  <Text className="text-gray-400 text-sm">
                    Manage your shipping address for delivery.
                  </Text>
                </View>

                <View className="max-w-4xl">
                  {/* Row 1: Name & Phone */}
                  <View className="flex-row flex-wrap gap-6">
                    <InputField
                      label="Full Name"
                      value={fullName}
                      setValue={setFullName}
                      placeholder="e.g. John Doe"
                    />
                    <InputField
                      label="Phone Number"
                      value={phoneNumber}
                      setValue={(text: string) =>
                        setPhoneNumber(text.replace(/\D/g, "").slice(0, 11))
                      }
                      placeholder="09123456789"
                      keyboardType="numeric"
                      maxLength={11}
                    />
                  </View>

                  {/* Row 2: Street Address */}
                  <View className="flex-row flex-wrap gap-6">
                    <InputField
                      label="Street Address"
                      value={addressLine}
                      setValue={setAddressLine}
                      placeholder="House No., Street Name, Barangay"
                      multiline={true}
                    />
                  </View>

                  {/* Row 3: City & Zip */}
                  <View className="flex-row flex-wrap gap-6">
                    <InputField
                      label="City"
                      value={city}
                      setValue={setCity}
                      placeholder="e.g. Manila"
                    />
                    <InputField
                      label="ZIP Code"
                      value={zipCode}
                      setValue={(text: string) =>
                        setZipCode(text.replace(/\D/g, "").slice(0, 4))
                      }
                      placeholder="e.g. 1000"
                      keyboardType="numeric"
                      maxLength={4}
                    />
                  </View>

                  {/* ACTIONS */}
                  <View className="mt-8 flex-row justify-end items-center gap-4">
                    <TouchableOpacity
                      onPress={handleSave}
                      disabled={!isDataChanged || saving}
                      className={`px-10 py-3 rounded shadow-md transition-all ${
                        !isDataChanged || saving
                          ? "bg-gray-700 opacity-50 cursor-not-allowed"
                          : "bg-[#FF9500] hover:bg-[#E68600]"
                      }`}
                    >
                      {saving ? (
                        <ActivityIndicator color="white" size="small" />
                      ) : (
                        <Text className="text-black font-bold text-sm uppercase tracking-wide">
                          Save Address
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
