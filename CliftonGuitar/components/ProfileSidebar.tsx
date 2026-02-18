import { Feather, Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { usePathname, useRouter } from "expo-router"; // 1. Import usePathname
import { Image, Text, TouchableOpacity, View } from "react-native";

// --- CONFIGURATION ---
// IMPORTANT: Change this to match the filename of your main profile/order page!
// If your file is app/Client_side/ProfileWebScreen.tsx, use "/Client_side/ProfileWebScreen"
const MAIN_PROFILE_ROUTE = "/Client_side/ProfileWebScreen";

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
  onLogout: () => void;
};

// --- CONSTANTS ---
export const SIDEBAR_MENU: MenuItem[] = [
  {
    label: "My Order",
    icon: "clipboard-list",
    type: "MaterialCommunityIcons",
    route: "/profile", // 2. Add route here so it knows where to go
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
  onLogout,
}: SidebarProps) {
  const router = useRouter();
  const pathname = usePathname(); // 3. Get current path

  const handleItemPress = (item: MenuItem) => {
    // Always notify parent to update UI highlighting
    onMenuPress(item);

    // 4. Navigation Logic
    if (item.route) {
      // If we are NOT on the target page, navigate to it
      // (e.g., if on 'EditProfile' and clicking 'My Order', this pushes us back)
      if (pathname !== item.route) {
        // Optional: specific handling if clicking "To Review" from another page
        // You could pass params here if you wanted to auto-switch tabs
        router.push(item.route as any);
      }
      // If we ARE already on the page (pathname === item.route),
      // we do nothing here and let 'onMenuPress' handle the tab switching locally.
    }
  };

  const getIcon = (item: any, color: string) => {
    if (item.type === "Ionicons")
      return <Ionicons name={item.icon} size={20} color={color} />;
    return <MaterialCommunityIcons name={item.icon} size={20} color={color} />;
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

        <TouchableOpacity
          onPress={onLogout}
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
    </View>
  );
}
