import { Feather } from "@expo/vector-icons";
import { decode } from "base64-arraybuffer";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    BackHandler,
    Image,
    ImageBackground,
    Keyboard,
    ScrollView,
    Text,
    TextInput,
    TouchableOpacity,
    View
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { supabase } from "../../lib/supabase";

const User_Setup = () => {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [saving, setSaving] = useState(false);

  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    phoneNumber: "",
    address: "",
    city: "",
    zipCode: "",
  });

  const [errors, setErrors] = useState<Record<string, boolean>>({});
  const [profilePicture, setProfilePicture] = useState<string | null>(null);
  const [base64Image, setBase64Image] = useState<string | null>(null);

  // --- NAVIGATION LOGIC ---
  useEffect(() => {
    const onBackPress = () => {
      if (step === 2) {
        setStep(1);
        return true;
      }
      return false;
    };

    const backHandler = BackHandler.addEventListener(
      "hardwareBackPress",
      onBackPress,
    );
    return () => backHandler.remove();
  }, [step]);

  const handleNext = () => {
    const newErrors: Record<string, boolean> = {};
    if (!formData.firstName.trim()) newErrors.firstName = true;
    if (!formData.lastName.trim()) newErrors.lastName = true;
    if (!/^\d{11}$/.test(formData.phoneNumber)) newErrors.phoneNumber = true;

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }
    setErrors({});
    setStep(2);
  };

  // --- IMAGE LOGIC ---
  const pickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Permission Denied", "We need access to your gallery.");
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.5,
      base64: true,
    });

    if (!result.canceled && result.assets[0]) {
      setProfilePicture(result.assets[0].uri);
      setBase64Image(result.assets[0].base64 || null);
    }
  };

  const uploadImage = async (userId: string) => {
    if (!base64Image) return null;
    try {
      const fileName = `${userId}/${Date.now()}.jpg`;
      const { error } = await supabase.storage
        .from("profile_avatars")
        .upload(fileName, decode(base64Image), { contentType: "image/jpeg" });

      if (error) throw error;
      const { data } = supabase.storage
        .from("profile_avatars")
        .getPublicUrl(fileName);
      return data.publicUrl;
    } catch (error) {
      console.error("Upload Error:", error);
      return null;
    }
  };

  // --- SUBMIT ---
  const handleSubmit = async () => {
    Keyboard.dismiss();

    if (
      !formData.address.trim() ||
      !formData.city.trim() ||
      !formData.zipCode.trim()
    ) {
      Alert.alert("Missing Info", "Please provide your full address.");
      return;
    }

    setSaving(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Session expired. Please log in again.");

      const avatarUrl = await uploadImage(user.id);

      const { error } = await supabase
        .from("customers")
        .update({
          first_name: formData.firstName.trim(),
          last_name: formData.lastName.trim(),
          contact_num: formData.phoneNumber,
          address: `${formData.address}, ${formData.city}, ${formData.zipCode}`,
          avatar_url: avatarUrl,
        })
        .eq("user_id", user.id);

      if (error) throw error;

      Alert.alert("Welcome!", "Your profile is ready.", [
        { text: "Let's Go", onPress: () => router.replace("/(tabs)/home") },
      ]);
    } catch (error: any) {
      Alert.alert("Setup Failed", error.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={{ flex: 1 }}>
      {/* Absolute background image covers the whole viewport regardless of scroll */}
      <ImageBackground
        source={require("../../assets/images/bg_web/492005432_978091354501799_8489771417277305906_n.jpg")}
        style={{
          width: "100%",
          height: "100%",
          position: "absolute",
          top: 0,
          left: 0,
        }}
        resizeMode="cover"
      />

      {/* Dark overlay and content container */}
      <SafeAreaView style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)" }}>
        <ScrollView
          contentContainerStyle={{
            flexGrow: 1,
            justifyContent: "center",
            padding: 20,
          }}
          showsVerticalScrollIndicator={false}
        >
          <View
            style={{ maxWidth: 600, width: "100%", alignSelf: "center" }}
            className="bg-white/10 border border-white/20 rounded-3xl p-8 backdrop-blur-xl"
          >
            {/* Step Dots */}
            <View className="flex-row justify-center space-x-3 mb-8">
              <View
                className={`w-2.5 h-2.5 rounded-full ${step === 1 ? "bg-white" : "bg-white/20"}`}
              />
              <View
                className={`w-2.5 h-2.5 rounded-full ${step === 2 ? "bg-white" : "bg-white/20"}`}
              />
            </View>

            {step === 1 ? (
              <View>
                <View className="items-center mb-8">
                  <Text className="text-white text-3xl font-bold mb-2">
                    Personal Information
                  </Text>
                  <Text className="text-white/50 text-sm">
                    Provide accurate info for a better experience
                  </Text>
                </View>

                <TouchableOpacity
                  onPress={pickImage}
                  className="items-center mb-8"
                >
                  <View className="w-24 h-24 rounded-full border-2 border-white/30 border-dashed items-center justify-center bg-black/20 overflow-hidden">
                    {profilePicture ? (
                      <Image
                        source={{ uri: profilePicture }}
                        className="w-full h-full"
                      />
                    ) : (
                      <Feather name="camera" size={32} color="white" />
                    )}
                  </View>
                  <Text className="text-white/40 text-xs mt-3">
                    Upload Photo
                  </Text>
                </TouchableOpacity>

                <CustomInput
                  placeholder="First Name"
                  value={formData.firstName}
                  onChangeText={(t: string) =>
                    setFormData((p) => ({ ...p, firstName: t }))
                  }
                  error={errors.firstName}
                />
                <CustomInput
                  placeholder="Last Name"
                  value={formData.lastName}
                  onChangeText={(t: string) =>
                    setFormData((p) => ({ ...p, lastName: t }))
                  }
                  error={errors.lastName}
                />
                <CustomInput
                  placeholder="Phone Number (11 digits)"
                  value={formData.phoneNumber}
                  keyboardType="numeric"
                  maxLength={11}
                  onChangeText={(t: string) =>
                    setFormData((p) => ({
                      ...p,
                      phoneNumber: t.replace(/\D/g, ""),
                    }))
                  }
                  error={errors.phoneNumber}
                />

                <TouchableOpacity
                  onPress={handleNext}
                  className="bg-[#FF9500] py-4 rounded-xl mt-6 active:opacity-80"
                >
                  <Text className="text-white text-center font-extrabold text-lg">
                    NEXT
                  </Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View>
                <View className="items-center mb-8">
                  <Text className="text-white text-3xl font-bold mb-2">
                    Address Information
                  </Text>
                  <Text className="text-white/50 text-sm">
                    Required for delivery and billing
                  </Text>
                </View>

                <CustomInput
                  placeholder="Street Address / House No."
                  value={formData.address}
                  onChangeText={(t: string) =>
                    setFormData((p) => ({ ...p, address: t }))
                  }
                />
                <CustomInput
                  placeholder="City"
                  value={formData.city}
                  onChangeText={(t: string) =>
                    setFormData((p) => ({ ...p, city: t }))
                  }
                />
                <CustomInput
                  placeholder="ZIP Code"
                  value={formData.zipCode}
                  keyboardType="numeric"
                  maxLength={4}
                  onChangeText={(t: string) =>
                    setFormData((p) => ({
                      ...p,
                      zipCode: t.replace(/\D/g, ""),
                    }))
                  }
                />

                <View className="flex-row space-x-4 mt-6">
                  <TouchableOpacity
                    onPress={() => setStep(1)}
                    className="flex-1 border border-white/30 py-4 rounded-xl active:bg-white/10"
                  >
                    <Text className="text-white text-center font-bold">
                      BACK
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={handleSubmit}
                    disabled={saving}
                    className="flex-1 bg-[#FF9500] py-4 rounded-xl active:opacity-80"
                  >
                    {saving ? (
                      <ActivityIndicator color="white" />
                    ) : (
                      <Text className="text-white text-center font-extrabold">
                        FINISH
                      </Text>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
};

const CustomInput = ({ error, ...props }: any) => (
  <TextInput
    placeholderTextColor="rgba(255,255,255,0.3)"
    className={`w-full bg-white/5 border ${error ? "border-red-500" : "border-white/10"} rounded-xl px-5 py-4 text-white text-base mb-4`}
    {...props}
  />
);

export default User_Setup;
