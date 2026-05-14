import { supabase } from "@/lib/supabase";
import { Feather, Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { usePathname, useRouter } from "expo-router";
import { useState } from "react";
import { Image, Modal, Text, TouchableOpacity, View } from "react-native";

// --- TYPES ---
type Profile = {
  first_name: string | null;
  last_name: string | null;
  avatar_url: string | null;
};

type MenuItem = {
  label: string;
  icon: any;
  type: string;
  route?: string | null;
  action?: string;
};

type SidebarProps = {
  profile: Profile | null;
  activeMenu: string;
  isMobile: boolean;
  onMenuPress: (item: MenuItem) => void;
};

// --- CONSTANTS ---
export const SIDEBAR_MENU: MenuItem[] = [
  {
    label: "My Order",
    icon: "clipboard-list",
    type: "MaterialCommunityIcons",
    route: "/profile",
  },
  {
    label: "Edit Profile",
    icon: "person-outline",
    type: "Ionicons",
    route: "/Client_side/EditProfile",
  },
  {
    label: "Edit Address",
    icon: "location-outline",
    type: "Ionicons",
    route: "/Client_side/Address",
  },
  {
    label: "Wish List",
    icon: "heart-outline",
    type: "Ionicons",
    route: "/Client_side/Wishlist",
  },
];

export default function ProfileSidebar({
  profile,
  activeMenu,
  isMobile,
  onMenuPress,
}: SidebarProps) {
  const router = useRouter();
  const pathname = usePathname();

  // --- LOGOUT STATE ---
  const [showLogoutModal, setShowLogoutModal] = useState(false);

  const handleItemPress = (item: MenuItem) => {
    onMenuPress(item);
    if (item.route) {
      if (pathname !== item.route) {
        router.push(item.route as any);
      }
    }
  };

  const getIcon = (item: any, color: string) => {
    if (item.type === "Ionicons")
      return <Ionicons name={item.icon} size={20} color={color} />;
    return <MaterialCommunityIcons name={item.icon} size={20} color={color} />;
  };

  // --- LOGOUT LOGIC ---
  const performLogout = async () => {
    setShowLogoutModal(false);
    await supabase.auth.signOut();
    router.replace("/Client_side/login");
  };

  return (
    <View className={`${isMobile ? "w-full" : "w-[280px]"} flex-col gap-4`}>
      {/* CARD 1: PROFILE INFO */}
      <View className="bg-[#1A1A1A] rounded-xl p-6 border border-white/5 items-center shadow-sm">
        <View className="relative mb-3">
          <Image
            source={{
              uri: profile?.avatar_url || "https://via.placeholder.com/150",
            }}
            className="w-24 h-24 rounded-full bg-gray-800 border-2 border-[#FF9500]"
          />
          <TouchableOpacity
            onPress={() => router.push("/Client_side/EditProfile")}
            className="absolute bottom-0 right-0 bg-[#FF9500] p-1.5 rounded-full border border-[#1A1A1A]"
          >
            <Ionicons name="pencil" size={12} color="white" />
          </TouchableOpacity>
        </View>

        <Text className="text-white text-lg font-bold text-center mb-1">
          {profile
            ? `${profile.first_name} ${profile.last_name}`
            : "Loading..."}
        </Text>

        <TouchableOpacity
          onPress={() => router.push("/Client_side/EditProfile")}
          className="flex-row items-center justify-center opacity-70 hover:opacity-100"
        >
          <Feather name="edit-2" size={12} color="#9CA3AF" />
          <Text className="text-gray-400 text-xs ml-1">Edit Profile</Text>
        </TouchableOpacity>
      </View>

      {/* CARD 2: MENU & LOGOUT */}
      <View className="bg-[#1A1A1A] rounded-xl border border-white/5 overflow-hidden py-2">
        <View>
          {SIDEBAR_MENU.map((item) => {
            const isActive = activeMenu === item.label;
            return (
              <TouchableOpacity
                key={item.label}
                onPress={() => handleItemPress(item)}
                className={`flex-row items-center px-5 py-3.5 transition-all border-l-4 ${
                  isActive
                    ? "bg-[#252525] border-[#FF9500]"
                    : "border-transparent hover:bg-[#1f1f1f]"
                }`}
              >
                <View className="w-8">
                  {getIcon(item, isActive ? "#FF9500" : "#9CA3AF")}
                </View>
                <Text
                  className={`text-sm font-medium ${
                    isActive ? "text-white" : "text-gray-400"
                  }`}
                >
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View className="h-[1px] bg-white/5 my-2 mx-4" />

        {/* LOGOUT BUTTON */}
        <TouchableOpacity
          onPress={() => setShowLogoutModal(true)}
          className="flex-row items-center px-5 py-3.5 hover:bg-red-500/10 group border-l-4 border-transparent"
        >
          <View className="w-8">
            <Feather
              name="log-out"
              size={20}
              color="#EF4444"
              className="group-hover:text-red-400"
            />
          </View>
          <Text className="text-red-500 font-bold text-sm group-hover:text-red-400">
            Logout
          </Text>
        </TouchableOpacity>
      </View>

      {/* --- LOGOUT CONFIRMATION MODAL --- */}
      <Modal animationType="fade" transparent={true} visible={showLogoutModal}>
        <View className="flex-1 items-center justify-center bg-black/80 p-6 z-50">
          <View className="bg-[#1A1A1A] rounded-xl w-full max-w-sm p-8 border border-white/10 shadow-2xl items-center">
            <Ionicons
              name="log-out-outline"
              size={56}
              color="#FF9500"
              className="mb-4"
            />
            <Text className="text-xl font-bold text-white text-center mb-2">
              Log Out
            </Text>
            <Text className="text-gray-400 text-center mb-8 leading-5">
              Are you sure you want to log out of your account?
            </Text>

            <View className="flex-row gap-4 w-full">
              <TouchableOpacity
                onPress={() => setShowLogoutModal(false)}
                className="flex-1 py-3 rounded-lg border border-white/10 items-center hover:bg-white/5 transition-colors"
              >
                <Text className="text-white font-bold">Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={performLogout}
                className="flex-1 py-3 rounded-lg bg-[#FF9500] hover:bg-[#E68A00] items-center transition-colors"
              >
                <Text className="text-black font-bold">Confirm</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}
