import { Feather, FontAwesome, FontAwesome5, Ionicons, MaterialIcons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useState } from "react";
import {
    ActivityIndicator,
    Animated,
    Image,
    Modal,
    Platform,
    ScrollView,
    StatusBar,
    Text,
    TouchableOpacity,
    View,
    RefreshControl // 1. IMPORTED HERE
} from "react-native";
import { supabase } from '../../lib/supabase';

// ==============================
// DATA STRUCTURES
// ==============================

const ORDER_STATUS_GRID = [
    { label: "To Pay", icon: "wallet-outline", library: "Ionicons", route: "MyOrders" }, 
    { label: "To Ship", icon: "cube-outline", library: "Ionicons", route: "MyOrders" }, 
    { label: "To Receive", icon: "shipping-fast", library: "FontAwesome5", route: "MyOrders" },
    { label: "Completed", icon: "receipt-outline", library: "Ionicons", route: "MyOrders" },
    { label: "Return/Refunded", icon: "refresh", library: "MaterialCommunityIcons", route: "MyOrders" },
    { label: "Cancelled", icon: "close-circle-outline", library: "Ionicons", route: "MyOrders" },
    { label: "Wishlist", icon: "heart", library: "FontAwesome", route: "Wishlist" },
    { label: "Support", icon: "headset-outline", library: "Ionicons", route: "CustomerSupport" }, 
];

const MENU_LINKS = [
    { label: "Edit Profile", icon: "person-outline", library: "Ionicons", route: "/Client_side/EditProfile" }, 
    { label: "Edit Shipping Address", icon: "location-outline", library: "Ionicons", route: "/Client_side/Address" }, 
    { label: "Contact Us", icon: "mail-outline", library: "Ionicons", route: "/Client_side/contactus" },
];

// ==============================
// REUSABLE COMPONENTS
// ==============================
const getIconComponent = (library: string): React.ComponentType<any> => {
    switch (library) {
        case "FontAwesome5": return FontAwesome5;
        case "Feather": return Feather;
        case "MaterialIcons": return MaterialIcons;
        case "FontAwesome": return FontAwesome;
        default: return Ionicons;
    }
};

const StatusIcon = ({ label, icon, library, route }: any) => {
    const IconComponent = getIconComponent(library);
    const router = useRouter(); 
    
    const handlePress = () => {
        if (route === "MyOrders") {
            router.push({
                pathname: "/Client_side/MyOrders", 
                params: { activeTab: label } 
            });
        } 
        else if (route) {
             router.push(route); 
        } else {
            console.log(`Tapped ${label}`);
        }
    };

    return (
        <TouchableOpacity onPress={handlePress} className="w-1/4 items-center py-4">
            <IconComponent name={icon} size={28} color={label === "Wishlist" ? "#dc2626" : "#1A1A1A"} />
            <Text 
                className={`text-sm text-gray-600 mt-1 text-center ${
                    label === "Return/Refunded" ? "text-xs leading-4" : ""
                }`}
                numberOfLines={2}
                adjustsFontSizeToFit
                minimumFontScale={0.8}
            >
                {label}
            </Text>
        </TouchableOpacity>
    );
};

const MenuLink = ({ label, icon, library, route }: any) => {
    const IconComponent = getIconComponent(library);
    const router = useRouter(); 

    return (
        <TouchableOpacity
            className="flex-row items-center justify-between bg-white py-[18px] px-4 border-b border-gray-100 last:border-b-0"
            onPress={() => router.push(route)} 
        >
            <View className="flex-row items-center">
                <IconComponent name={icon} size={22} color="#1A1A1A" style={{ marginRight: 12 }} />
                <Text className="text-[17px] text-[#1a1a1a] font-medium">{label}</Text>
            </View>
            <Feather name="chevron-right" size={22} color="#9ca3af" />
        </TouchableOpacity>
    );
};

// ==============================
// MAIN COMPONENT
// ==============================
export default function Profile() {
    const router = useRouter();
    
    // State for User Data
    const [loading, setLoading] = useState(true);
    // 2. ADDED REFRESHING STATE
    const [refreshing, setRefreshing] = useState(false);
    
    const [fullName, setFullName] = useState("Loading...");
    const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

    // Logout Modal State
    const [showLogoutModal, setShowLogoutModal] = useState(false);
    const [fadeAnim] = useState(new Animated.Value(0));

    // FETCH DATA (Runs every time screen is focused)
    useFocusEffect(
        useCallback(() => {
            getProfile();
        }, [])
    );

    const getProfile = async () => {
        try {
            // Only show main loading spinner if NOT refreshing
            if (!refreshing) setLoading(true);

            // 1. Get Current User
            const { data: { user } } = await supabase.auth.getUser();
            
            if (!user) {
                router.replace("/Client_side/login");
                return;
            }

            // 2. Fetch Profile from DB
            const { data, error } = await supabase
                .from('customers')
                .select('first_name, last_name, avatar_url')
                .eq('user_id', user.id)
                .single();

            if (error) throw error;

            if (data) {
                setFullName(`${data.first_name || 'User'} ${data.last_name || ''}`);
                setAvatarUrl(data.avatar_url);
            }
        } catch (error) {
            console.error('Error loading profile:', error);
        } finally {
            setLoading(false);
        }
    };

    // 3. REFRESH HANDLER
    const onRefresh = useCallback(async () => {
        setRefreshing(true);
        await getProfile();
        setRefreshing(false);
    }, []);

    const showLogoutConfirmation = () => {
        setShowLogoutModal(true);
        Animated.timing(fadeAnim, {
            toValue: 1,
            duration: 300,
            useNativeDriver: true,
        }).start();
    };

    const hideLogoutModal = () => {
        Animated.timing(fadeAnim, {
            toValue: 0,
            duration: 200,
            useNativeDriver: true,
        }).start(() => {
            setShowLogoutModal(false);
        });
    };

    const handleLogout = async () => {
        try {
            const { error } = await supabase.auth.signOut();
            
            if (error) throw error;
            router.replace("/Client_side/login"); 
        } 
        catch (error: any) {
           console.error("Logout error",error)
        }
    };

    const confirmLogout = () => {
        hideLogoutModal();
        handleLogout();
    };

    const androidPaddingTop = (StatusBar.currentHeight || 20) + 10;
    const iosPaddingTop = 44 + 10;
    const HEADER_PADDING_TOP = Platform.OS === "android" ? androidPaddingTop : iosPaddingTop;

    // Logout Modal Component
    const LogoutModal = () => (
        <Modal
            visible={showLogoutModal}
            transparent
            animationType="none"
            onRequestClose={hideLogoutModal}
        >
            <View className="flex-1 justify-center items-center bg-black/50">
                <Animated.View 
                    style={{ 
                        opacity: fadeAnim,
                        transform: [{
                            scale: fadeAnim.interpolate({
                                inputRange: [0, 1],
                                outputRange: [0.8, 1],
                            })
                        }]
                    }}
                    className="bg-white rounded-2xl p-6 mx-4 w-80 shadow-lg"
                >
                    <View className="items-center mb-4">
                        <View className="w-12 h-12 bg-red-100 rounded-full items-center justify-center mb-3">
                            <Feather name="log-out" size={24} color="#EF4444" />
                        </View>
                        <Text className="text-xl font-bold text-gray-800 text-center">
                            Logout?
                        </Text>
                    </View>

                    <View className="items-center mb-6">
                        <Text className="text-base text-gray-600 text-center leading-6">
                            Are you sure you want to logout from your account?
                        </Text>
                    </View>

                    <View className="flex-row space-x-3 gap-4">
                        <TouchableOpacity
                            onPress={hideLogoutModal}
                            className="flex-1 bg-gray-300 py-3 rounded-xl"
                        >
                            <Text className="text-gray-800 text-center font-bold text-base">
                                Cancel
                            </Text>
                        </TouchableOpacity>
                        
                        <TouchableOpacity
                            onPress={confirmLogout}
                            className="flex-1 bg-red-600 py-3 rounded-xl"
                        >
                            <Text className="text-white text-center font-bold text-base">
                                Logout
                            </Text>
                        </TouchableOpacity>
                    </View>
                </Animated.View>
            </View>
        </Modal>
    );

    return (
        <View className="flex-1 bg-gray-200">
            <StatusBar barStyle="light-content" backgroundColor="#2E2F2A" />

            {/* 4. ATTACH REFRESH CONTROL HERE */}
            <ScrollView 
                contentContainerStyle={{ paddingBottom: 120 }}
                refreshControl={
                    <RefreshControl 
                        refreshing={refreshing} 
                        onRefresh={onRefresh}
                        colors={['#FF9500']} 
                        tintColor="#FF9500" 
                    />
                }
            >
                {/* ============================== HEADER ============================== */}
                <View>
                    {/* Dark Header Bar */}
                    <View 
                        style={{ paddingTop: HEADER_PADDING_TOP }}
                        className="bg-[#2E2F2A] px-4 pb-[18px]"
                    >
                        <Text className="text-4xl font-extrabold text-white leading-[50px]">Cliftunes</Text>
                    </View>

                    {/* Profile Info Section */}
                    <View className="flex-row items-center bg-white px-4 py-3 border-b border-gray-200">
                        <View className="relative mr-3">
                            {/* DYNAMIC IMAGE LOGIC */}
                            {avatarUrl ? (
                                <Image
                                    source={{ uri: avatarUrl }}
                                    className="w-20 h-20 rounded-full bg-gray-200"
                                />
                            ) : (
                                <View className="w-20 h-20 rounded-full bg-gray-300 items-center justify-center">
                                    <Feather name="user" size={40} color="#666" />
                                </View>
                            )}
                        </View>
                        
                        {/* DYNAMIC NAME */}
                        <View>
                            {loading && !refreshing ? (
                                <ActivityIndicator size="small" color="#000" />
                            ) : (
                                <Text className="text-xl font-bold text-black">{fullName}</Text>
                            )}
                        </View>
                    </View>
                </View>

                {/* ============================== MY ORDERS ============================== */}
                <View className="bg-white mt-3 mx-4 rounded-xl shadow-md">
                    <Text className="text-lg font-bold text-black p-4 border-b border-gray-100">
                        My Orders
                    </Text>
                    <View className="flex-row flex-wrap p-2">
                        {ORDER_STATUS_GRID.map((item, index) => (
                            <StatusIcon
                                key={index}
                                label={item.label}
                                icon={item.icon}
                                library={item.library}
                                route={item.route}
                            />
                        ))}
                    </View>
                </View>

                {/* ============================== MENU LINKS ============================== */}
                <View className="mt-3 mx-4 rounded-xl overflow-hidden border border-gray-200 bg-white shadow-md">
                    {MENU_LINKS.map((link, index) => (
                        <MenuLink
                            key={index}
                            label={link.label}
                            icon={link.icon}
                            library={link.library}
                            route={link.route}
                        />
                    ))}
                </View>
            </ScrollView>

            {/* ============================== LOGOUT ============================== */}
            <View className="absolute bottom-5 left-5 right-5">
                <TouchableOpacity 
                    onPress={showLogoutConfirmation} 
                    className="bg-red-600 p-3 rounded-xl flex-row justify-center items-center shadow-lg"
                >
                    <Feather
                        name="log-out"
                        size={20}
                        color="#fff"
                        style={{ marginRight: 8 }}
                    />
                    <Text className="text-white text-base font-bold">Logout</Text>
                </TouchableOpacity>
            </View>

            {/* Logout Modal */}
            <LogoutModal />
        </View>
    );
}