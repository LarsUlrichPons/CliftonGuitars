import { Feather } from "@expo/vector-icons";
import { decode } from "base64-arraybuffer";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  BackHandler,
  Image,
  ImageBackground,
  Keyboard,
  Modal,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { supabase } from "../../lib/supabase";

// ─── Types ────────────────────────────────────────────────────────────────────
interface ProfileFormData {
  firstName: string;
  lastName: string;
  phoneNumber: string;
  address: string;
  city: string;
  zipCode: string;
}

interface FormErrors {
  firstName?: string;
  lastName?: string;
  phoneNumber?: string;
  address?: string;
  city?: string;
  zipCode?: string;
}

// ─── Component ────────────────────────────────────────────────────────────────
const User_Setup = () => {
  const router = useRouter();

  // Splash
  const [showSplash, setShowSplash] = useState(true);
  const splashFadeAnim = useRef(new Animated.Value(0)).current;
  const splashScaleAnim = useRef(new Animated.Value(0.8)).current;
  const splashSlideAnim = useRef(new Animated.Value(50)).current;

  // Form
  const [formData, setFormData] = useState<ProfileFormData>({
    firstName: "",
    lastName: "",
    phoneNumber: "",
    address: "",
    city: "",
    zipCode: "",
  });
  const [errors, setErrors] = useState<FormErrors>({});
  const [profilePicture, setProfilePicture] = useState<string | null>(null);
  const [base64Image, setBase64Image] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [currentStep, setCurrentStep] = useState(0); // 0: Personal, 1: Address

  // Custom Alert Modal
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [modalConfig, setModalConfig] = useState({
    title: "",
    message: "",
    type: "success" as "success" | "error" | "info",
  });
  const [fadeAnim] = useState(new Animated.Value(0));

  // Cancel Setup Modal
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelFadeAnim] = useState(new Animated.Value(0));

  // ── Splash animation ──────────────────────────────────────────────────────
  useEffect(() => {
    if (showSplash) {
      Animated.parallel([
        Animated.timing(splashFadeAnim, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(splashScaleAnim, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(splashSlideAnim, {
          toValue: 0,
          duration: 800,
          useNativeDriver: true,
        }),
      ]).start();
      setTimeout(() => setShowSplash(false), 3000);
    }
  }, [showSplash, splashFadeAnim, splashScaleAnim, splashSlideAnim]);

  // ── Back button → cancel confirmation ────────────────────────────────────
  useEffect(() => {
    const onBackPress = () => {
      showCancelConfirmation();
      return true;
    };
    const backHandler = BackHandler.addEventListener(
      "hardwareBackPress",
      onBackPress,
    );
    return () => backHandler.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Input helpers ─────────────────────────────────────────────────────────
  const handleInputChange = (field: keyof ProfileFormData, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const formatName = (value: string) => {
    let cleaned = value.replace(/[^A-Za-z\s]/g, "");
    cleaned = cleaned.replace(/\s+/g, " ").trimStart();
    return cleaned.replace(/\b\w/g, (char) => char.toUpperCase());
  };

  const handleFirstNameChange = (text: string) => {
    const formatted = formatName(text);
    setFormData((prev) => ({ ...prev, firstName: formatted }));
    if (errors.firstName)
      setErrors((prev) => ({ ...prev, firstName: undefined }));
  };

  const handleLastNameChange = (text: string) => {
    const formatted = formatName(text);
    setFormData((prev) => ({ ...prev, lastName: formatted }));
    if (errors.lastName)
      setErrors((prev) => ({ ...prev, lastName: undefined }));
  };

  const formatPhoneNumber = (value: string) =>
    value.replace(/\D/g, "").slice(0, 11);

  const handlePhoneChange = (text: string) => {
    const formatted = formatPhoneNumber(text);
    setFormData((prev) => ({ ...prev, phoneNumber: formatted }));
    if (errors.phoneNumber)
      setErrors((prev) => ({ ...prev, phoneNumber: undefined }));
  };

  const handleZipCodeChange = (text: string) => {
    const formatted = text.replace(/\D/g, "").slice(0, 4);
    setFormData((prev) => ({ ...prev, zipCode: formatted }));
    if (errors.zipCode) setErrors((prev) => ({ ...prev, zipCode: undefined }));
  };

  // ── Validation ────────────────────────────────────────────────────────────
  const validateForm = (): boolean => {
    const newErrors: FormErrors = {};

    if (!formData.firstName.trim())
      newErrors.firstName = "First name is required";
    if (!formData.lastName.trim()) newErrors.lastName = "Last name is required";

    if (!formData.phoneNumber.trim()) {
      newErrors.phoneNumber = "Phone number is required";
    } else if (!/^\d{11}$/.test(formData.phoneNumber)) {
      newErrors.phoneNumber = "Phone number must be 11 digits";
    }

    if (!formData.address.trim()) newErrors.address = "Address is required";
    if (!formData.city.trim()) newErrors.city = "City is required";

    if (!formData.zipCode.trim()) {
      newErrors.zipCode = "ZIP code is required";
    } else if (!/^\d{4}$/.test(formData.zipCode)) {
      newErrors.zipCode = "ZIP code must be 4 digits";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const validateStep = (step: number): boolean => {
    const newErrors: FormErrors = {};

    if (step === 0) {
      // Validate Personal Information
      if (!formData.firstName.trim())
        newErrors.firstName = "First name is required";
      if (!formData.lastName.trim())
        newErrors.lastName = "Last name is required";

      if (!formData.phoneNumber.trim()) {
        newErrors.phoneNumber = "Phone number is required";
      } else if (!/^\d{11}$/.test(formData.phoneNumber)) {
        newErrors.phoneNumber = "Phone number must be 11 digits";
      }
    } else if (step === 1) {
      // Validate Address Information
      if (!formData.address.trim()) newErrors.address = "Address is required";
      if (!formData.city.trim()) newErrors.city = "City is required";

      if (!formData.zipCode.trim()) {
        newErrors.zipCode = "ZIP code is required";
      } else if (!/^\d{4}$/.test(formData.zipCode)) {
        newErrors.zipCode = "ZIP code must be 4 digits";
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // ── Custom Alert Modal helpers ────────────────────────────────────────────
  const showCustomAlert = (
    title: string,
    message: string,
    type: "success" | "error" | "info" = "info",
  ) => {
    if (Platform.OS === "web") {
      window.alert(`${title}\n\n${message}`);
      return;
    }
    setModalConfig({ title, message, type });
    setShowSuccessModal(true);
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 300,
      useNativeDriver: true,
    }).start();
  };

  const hideCustomAlert = useCallback(() => {
    Animated.timing(fadeAnim, {
      toValue: 0,
      duration: 200,
      useNativeDriver: true,
    }).start(() => setShowSuccessModal(false));
  }, [fadeAnim]);

  // ── Cancel Modal helpers ──────────────────────────────────────────────────
  const showCancelConfirmation = useCallback(() => {
    cancelFadeAnim.setValue(0);
    setShowCancelModal(true);
    Animated.timing(cancelFadeAnim, {
      toValue: 1,
      duration: 300,
      useNativeDriver: true,
    }).start();
  }, [cancelFadeAnim]);

  const hideCancelConfirmation = useCallback(() => {
    Animated.timing(cancelFadeAnim, {
      toValue: 0,
      duration: 200,
      useNativeDriver: true,
    }).start(() => setShowCancelModal(false));
  }, [cancelFadeAnim]);

  const handleCancelSetup = async () => {
    try {
      await supabase.auth.signOut();
      router.replace("/Client_side/login");
    } catch {
      router.replace("/Client_side/login");
    }
  };

  // ── Image ─────────────────────────────────────────────────────────────────
  const pickImage = async () => {
    try {
      const { status } =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        showCustomAlert(
          "Permission Required",
          "We need permission to access your photos.",
          "info",
        );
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
    } catch {
      showCustomAlert("Error", "Failed to pick image.", "error");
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
      // Cache-busting timestamp (same as mobile)
      return `${data.publicUrl}?t=${new Date().getTime()}`;
    } catch (error) {
      console.error("Upload Error:", error);
      return null;
    }
  };

  // ── Submit ────────────────────────────────────────────────────────────────
  const handleSubmit = async () => {
    Keyboard.dismiss();

    if (!validateForm()) {
      showCustomAlert(
        "Missing Information",
        "Please fill in all required fields correctly.",
        "error",
      );
      return;
    }

    setSaving(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("No user found");

      let avatarUrl = null;
      if (base64Image) {
        setUploading(true);
        avatarUrl = await uploadImage(user.id);
        setUploading(false);
      }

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

      if (Platform.OS === "web") {
        window.alert(
          "Success!\n\nYour profile setup is complete! Welcome to Cliftunes.",
        );
        router.replace("/(tabs)/home");
      } else {
        showCustomAlert(
          "Success!",
          "Your profile setup is complete! Welcome to Cliftunes.",
          "success",
        );
      }
    } catch (error: any) {
      console.error(error);
      showCustomAlert(
        "Error",
        error.message || "Failed to save profile.",
        "error",
      );
    } finally {
      setSaving(false);
      setUploading(false);
    }
  };

  const handleNextStep = () => {
    if (validateStep(currentStep)) {
      setCurrentStep(1);
    }
  };

  const handlePreviousStep = () => {
    setCurrentStep(0);
  };

  // ── Modals ────────────────────────────────────────────────────────────────
  const CustomModal = () => (
    <Modal
      visible={showSuccessModal}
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
              <Feather
                name={
                  modalConfig.type === "success"
                    ? "check-circle"
                    : modalConfig.type === "error"
                      ? "x-circle"
                      : "info"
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
            onPress={() => {
              if (modalConfig.type === "success") {
                router.replace("/(tabs)/home");
              }
              hideCustomAlert();
            }}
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

  const CancelSetupModal = () => (
    <Modal
      visible={showCancelModal}
      transparent
      animationType="none"
      onRequestClose={hideCancelConfirmation}
    >
      <View className="flex-1 justify-center items-center bg-black/50">
        <Animated.View
          style={{
            opacity: cancelFadeAnim,
            transform: [
              {
                scale: cancelFadeAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.8, 1],
                }),
              },
            ],
            backgroundColor: "white",
            padding: 24, // Fixes text touching the edges (replaces p-6)
            borderRadius: 16, // Fixes the sharp corners (replaces rounded-2xl)
            width: 320, // Fixes the layout width (replaces w-80)
            marginHorizontal: 16, // Replaces mx-4
            shadowColor: "#000",
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.1,
            shadowRadius: 10,
            elevation: 5,
          }}
          className="bg-white rounded-2xl p-6 mx-4 w-80 shadow-lg"
        >
          <View className="items-center mb-4">
            <View className="w-12 h-12 bg-yellow-100 rounded-full items-center justify-center mb-3">
              <Feather name="alert-triangle" size={24} color="#F59E0B" />
            </View>
            <Text className="text-xl font-bold text-gray-800 text-center">
              Cancel Setup?
            </Text>
          </View>
          <View className="items-center mb-6">
            <Text className="text-base text-gray-600 text-center leading-6">
              Are you sure you want to cancel? You will be logged out.
            </Text>
          </View>
          <View className="flex-row gap-3">
            <TouchableOpacity
              onPress={hideCancelConfirmation}
              className="flex-1 bg-gray-300 py-3 rounded-xl"
            >
              <Text className="text-gray-800 text-center font-bold text-base">
                Continue
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handleCancelSetup}
              className="flex-1 bg-red-500 py-3 rounded-xl"
            >
              <Text className="text-white text-center font-bold text-base">
                Log Out
              </Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );

  // ── Splash Screen ─────────────────────────────────────────────────────────
  if (showSplash) {
    return (
      <View style={{ flex: 1 }}>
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
        <SafeAreaView
          style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)" }}
          className="items-center justify-center px-8"
        >
          <Animated.View
            style={{
              opacity: splashFadeAnim,
              transform: [
                { scale: splashScaleAnim },
                { translateY: splashSlideAnim },
              ],
            }}
            className="items-center w-full"
          >
            <Text className="text-5xl font-bold text-white text-center mb-4">
              Welcome to
            </Text>
            <Text className="text-6xl font-extrabold text-white text-center mb-6">
              Cliftunes
            </Text>
            <View className="flex-row items-center space-x-4 bg-white/10 px-6 py-4 rounded-2xl mt-8">
              <ActivityIndicator size="large" color="#FFFFFF" />
              <View>
                <Text className="text-white font-semibold text-lg ml-3">
                  Loading Profile...
                </Text>
              </View>
            </View>
          </Animated.View>
        </SafeAreaView>
      </View>
    );
  }

  // ── Main Form ─────────────────────────────────────────────────────────────
  return (
    <View style={{ flex: 1 }}>
      {/* Absolute background */}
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
                className={`w-2.5 h-2.5 rounded-full ${
                  currentStep === 0 ? "bg-white" : "bg-white/30"
                }`}
              />
              <View
                className={`w-2.5 h-2.5 rounded-full ${
                  currentStep === 1 ? "bg-white" : "bg-white/30"
                }`}
              />
            </View>

            <View className="items-center mb-8">
              <Text className="text-white text-3xl font-bold mb-2">
                {currentStep === 0
                  ? "Personal Information"
                  : "Address Information"}
              </Text>
              <Text className="text-white/50 text-sm">
                {currentStep === 0
                  ? "Step 1 of 2 - Tell us about yourself"
                  : "Step 2 of 2 - Where should we ship to?"}
              </Text>
            </View>

            {/* STEP 0: Personal Information */}
            {currentStep === 0 && (
              <>
                {/* Photo Upload */}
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
                    {uploading && (
                      <View className="absolute inset-0 bg-black/40 rounded-full items-center justify-center">
                        <ActivityIndicator color="#fff" />
                      </View>
                    )}
                  </View>
                  <Text className="text-white/40 text-xs mt-3">
                    {profilePicture ? "Change Photo" : "Upload Photo"}
                  </Text>
                </TouchableOpacity>

                <Text className="text-white/70 text-sm font-semibold mb-4 uppercase tracking-widest">
                  Personal Information
                </Text>

                <CustomInput
                  placeholder="First Name"
                  value={formData.firstName}
                  onChangeText={handleFirstNameChange}
                  error={!!errors.firstName}
                  errorMessage={errors.firstName}
                  autoCapitalize="words"
                />
                <CustomInput
                  placeholder="Last Name"
                  value={formData.lastName}
                  onChangeText={handleLastNameChange}
                  error={!!errors.lastName}
                  errorMessage={errors.lastName}
                  autoCapitalize="words"
                />
                <CustomInput
                  placeholder="Phone Number (11 digits)"
                  value={formData.phoneNumber}
                  keyboardType="numeric"
                  maxLength={11}
                  onChangeText={handlePhoneChange}
                  error={!!errors.phoneNumber}
                  errorMessage={errors.phoneNumber}
                />

                {/* Next Button */}
                <TouchableOpacity
                  onPress={handleNextStep}
                  className="rounded-xl py-5 items-center mt-6 bg-[#FF9500]"
                >
                  <Text className="text-white text-lg font-extrabold uppercase tracking-widest">
                    Next
                  </Text>
                </TouchableOpacity>
              </>
            )}

            {/* STEP 1: Address Information */}
            {currentStep === 1 && (
              <>
                <Text className="text-white/70 text-sm font-semibold mb-4 uppercase tracking-widest">
                  Address Information
                </Text>

                <CustomInput
                  placeholder="Street Address / House No."
                  value={formData.address}
                  onChangeText={(t: string) => handleInputChange("address", t)}
                  error={!!errors.address}
                  errorMessage={errors.address}
                  autoCapitalize="words"
                />
                <CustomInput
                  placeholder="City"
                  value={formData.city}
                  onChangeText={(t: string) => handleInputChange("city", t)}
                  error={!!errors.city}
                  errorMessage={errors.city}
                  autoCapitalize="words"
                />
                <CustomInput
                  placeholder="ZIP Code"
                  value={formData.zipCode}
                  keyboardType="numeric"
                  maxLength={4}
                  onChangeText={handleZipCodeChange}
                  error={!!errors.zipCode}
                  errorMessage={errors.zipCode}
                />

                {/* Button Row: Back and Finish */}
                <View className="flex-row gap-4 mt-6">
                  <TouchableOpacity
                    onPress={handlePreviousStep}
                    className="flex-1 rounded-xl py-5 items-center border border-white/30"
                  >
                    <Text className="text-white text-lg font-extrabold uppercase tracking-widest">
                      Back
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={handleSubmit}
                    disabled={saving}
                    className={`flex-1 rounded-xl py-5 items-center ${
                      saving ? "bg-gray-400/60" : "bg-[#FF9500]"
                    }`}
                  >
                    {saving ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Text className="text-white text-lg font-extrabold uppercase tracking-widest">
                        Finish
                      </Text>
                    )}
                  </TouchableOpacity>
                </View>
              </>
            )}

            {/* Cancel link */}
            <TouchableOpacity
              onPress={showCancelConfirmation}
              className="items-center mt-6"
            >
              <Text className="text-white/40 text-xs underline">
                Cancel and Log Out
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </SafeAreaView>

      <CustomModal />
      <CancelSetupModal />
    </View>
  );
};

// ─── Shared Input ─────────────────────────────────────────────────────────────
const CustomInput = ({ error, errorMessage, ...props }: any) => (
  <View className="mb-4">
    <TextInput
      placeholderTextColor="rgba(255,255,255,0.3)"
      className={`w-full bg-white/5 border ${
        error ? "border-red-500" : "border-white/10"
      } rounded-xl px-5 py-4 text-white text-base`}
      {...props}
    />
    {error && errorMessage ? (
      <Text className="text-red-400 text-xs mt-1 ml-1">{errorMessage}</Text>
    ) : null}
  </View>
);

export default User_Setup;
