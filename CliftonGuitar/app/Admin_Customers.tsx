/// <reference types="nativewind/types" />
import { Feather } from "@expo/vector-icons";
import { Stack, useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Platform,
  ScrollView,
  StatusBar,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View
} from "react-native";
import { supabase } from "../lib/supabase";

// --- Types ---
type Customer = {
  user_id: string;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  contact_num: string | null;
  address: string | null;
  avatar_url: string | null;
  created_at: string | null;
};

export default function Admin_Customers() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 1024; 

  // Layout State
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const showSidebar = isDesktop || isSidebarOpen;
  const [activeTab, setActiveTab] = useState('customers');

  const [currentUser, setCurrentUser] = useState<any>(null);

  // Data State
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  // --- Menu Items (Consistent with Dashboard) ---
  const menuItems = [
    { id: 'dashboard', name: 'Dashboard', icon: 'grid', route: '/Admin_DashBoard' },
    { id: 'messages', name: 'Messages', icon: 'message-square', route: '/Admin_Messages' },
    { id: 'products', name: 'Products', icon: 'package', route: '/Admin_Products' },
    { id: 'orders', name: 'Orders', icon: 'shopping-cart', route: '/Admin_Orders' },
    { id: 'customers', name: 'Customers', icon: 'users', route: '/Admin_Customers' },
    { id: 'reports', name: 'Reports', icon: 'bar-chart-2', route: '/Admin_Reports' },
  ];

  // --- Fetch Data ---
  useFocusEffect(
    useCallback(() => {
      let subscription: any;

      const fetchCustomers = async () => {
        // Only show loading spinner on initial mount, not background refreshes
        if (customers.length === 0) setLoading(true);
        try {
          const { data, error } = await supabase
            .from('customers')
            .select('*')
            .order('created_at', { ascending: false });

          if (error) throw error;
          setCustomers(data as Customer[]); 
        } catch (error) {
          console.error("Error fetching customers:", error);
        } finally {
          setLoading(false);
        }
      };

      // Initial Fetch
      fetchCustomers();

      // Realtime Subscription
      subscription = supabase
        .channel('admin_customers_list')
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'customers' },
          (payload) => {
             if (payload.eventType === 'INSERT') {
                 setCustomers(prev => [payload.new as Customer, ...prev]);
             } else if (payload.eventType === 'UPDATE') {
                 setCustomers(prev => prev.map(c => 
                     c.user_id === payload.new.user_id ? (payload.new as Customer) : c
                 ));
             } else if (payload.eventType === 'DELETE') {
                 setCustomers(prev => prev.filter(c => c.user_id !== payload.old.user_id));
             }
          }
        )
        .subscribe();

      // Cleanup on unfocus
      return () => {
        if (subscription) supabase.removeChannel(subscription);
      };
    }, [])
  );

  // --- Handlers ---
  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.replace('/Admin_Login');
  };

  const handleMenuPress = (item: any) => {
    if (item.route) {
        router.push(item.route as any); 
    }
    if (!isDesktop) setIsSidebarOpen(false);
  };

  const filteredCustomers = customers.filter(c => 
      (c.first_name?.toLowerCase() || '').includes(searchQuery.toLowerCase()) ||
      (c.last_name?.toLowerCase() || '').includes(searchQuery.toLowerCase()) ||
      (c.email?.toLowerCase() || '').includes(searchQuery.toLowerCase())
  );


   useEffect(() => {
      const fetchUser = async () => {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          setCurrentUser(user);
        }
      };
      fetchUser();
    }, []);

  // Web Style Helper
  const webInputStyle = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : {};


  return (
    <View className="flex-1 bg-gray-50 flex-row">
      <Stack.Screen options={{ headerShown: false }} />
      <StatusBar barStyle="dark-content" />

      {/* ================= SIDEBAR ================= */}
      {showSidebar && (
        <View className={`h-full bg-white border-r border-gray-200 z-50 ${isDesktop ? 'w-64' : 'absolute w-64 shadow-2xl'}`}>
          <View className="p-6 border-b border-gray-100 flex-row items-center justify-between">
            <View className="flex-row items-center">
                <View className="w-8 h-8 bg-yellow-400 rounded-lg items-center justify-center mr-3">
                    <Text className="font-bold text-lg">C</Text>
                </View>
                <Text className="text-xl font-extrabold text-gray-900">Cliftunes</Text>
            </View>
            {!isDesktop && (
                <TouchableOpacity onPress={() => setIsSidebarOpen(false)}>
                    <Feather name="x" size={24} color="#9CA3AF" />
                </TouchableOpacity>
            )}
          </View>

           {/* User Profile Card */}
          {currentUser && (
            <View className="px-4 py-6 border-b border-gray-50 bg-gray-50/50">
              <View className="flex-row items-center">
                <View className="w-10 h-10 bg-blue-600 rounded-full items-center justify-center shadow-sm">
                  <Text className="text-white font-bold text-lg">
                    {currentUser?.user_metadata?.username?.charAt(0).toUpperCase() || "A"}
                  </Text>
                </View>
                <View className="ml-3">
                  <Text className="text-sm font-bold text-gray-900" numberOfLines={1}>
                     {currentUser.user_metadata?.username || "Admin User"}
                  </Text>
                  <Text className="text-xs text-gray-500" numberOfLines={1}>
                     {currentUser.email}
                  </Text>
                </View>
              </View>
            </View>
          )}

          <ScrollView className="flex-1 px-3 pt-6">
            <Text className="text-xs font-bold text-gray-400 uppercase mb-4 ml-3">Admin Menu</Text>
            {menuItems.map((item) => (
              <TouchableOpacity 
                key={item.id}
                onPress={() => handleMenuPress(item)}
                className={`flex-row items-center px-4 py-3 mb-1 rounded-lg transition-all ${
                  activeTab === item.id ? 'bg-yellow-50' : 'hover:bg-gray-50'
                }`}
              >
                <Feather 
                  name={item.icon as any} 
                  size={20} 
                  color={activeTab === item.id ? '#F59E0B' : '#6B7280'} 
                />
                <Text className={`ml-3 font-medium ${
                  activeTab === item.id ? 'text-yellow-600' : 'text-gray-600'
                }`}>
                    {item.name}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <View className="p-4 border-t border-gray-100">
             <TouchableOpacity onPress={handleLogout} className="flex-row items-center px-4 py-2 text-red-500 hover:bg-red-50 rounded-lg">
                <Feather name="log-out" size={20} color="#EF4444" />
                <Text className="ml-3 font-medium text-red-500">Sign Out</Text>
             </TouchableOpacity>
          </View>
        </View>
      )}

      {/* ================= MAIN CONTENT ================= */}
      <View className="flex-1 h-full">
        
        {/* Top Bar */}
        <View className="bg-white h-16 border-b border-gray-200 flex-row items-center justify-between px-6 shadow-sm">
           <View className="flex-row items-center">
              {!isDesktop && (
                  <TouchableOpacity onPress={() => setIsSidebarOpen(true)} className="mr-4">
                      <Feather name="menu" size={24} color="#374151" />
                  </TouchableOpacity>
              )}
              <Text className="text-xl font-bold text-gray-800">Customers</Text>
           </View>

           {/* Search Bar */}
           <View className="bg-gray-100 px-4 py-2 rounded-full flex-row items-center border border-gray-200 w-64">
             <Feather name="search" size={18} color="#9CA3AF" style={{marginRight: 8}} />
             <TextInput 
                placeholder="Search customers" 
                value={searchQuery}
                onChangeText={setSearchQuery}
                className="flex-1 text-sm text-gray-700"
                style={webInputStyle}
                placeholderTextColor="#9CA3AF"
             />
           </View>
        </View>

        {/* Customer List */}
        <ScrollView className="flex-1 p-6" contentContainerStyle={{ paddingBottom: 50 }}>
            
            {/* Table Header (Desktop Only) */}
            {isDesktop ? (
                <View className="flex-row px-6 py-3 mb-2 bg-gray-200 rounded-t-lg border-b border-gray-300">
                    <Text className="w-16 font-bold text-gray-600 text-xs uppercase"> </Text>
                    <Text className="flex-1 font-bold text-gray-600 text-xs uppercase">Name</Text>
                    <Text className="flex-1 font-bold text-gray-600 text-xs uppercase">Email</Text>
                    <Text className="w-40 font-bold text-gray-600 text-xs uppercase">Phone</Text>
                    <Text className="flex-1 font-bold text-gray-600 text-xs uppercase">Address</Text>
                    <Text className="w-32 font-bold text-gray-600 text-xs uppercase text-right">Joined</Text>
                </View>
            ) : null}

            {loading ? (
                <ActivityIndicator size="large" color="#F59E0B" className="mt-20" />
            ) : filteredCustomers.length === 0 ? (
                <View className="items-center justify-center mt-20 opacity-50">
                    <Feather name="users" size={64} color="#9CA3AF" />
                    <Text className="text-gray-500 mt-4 text-lg">No customers found.</Text>
                </View>
            ) : (
                filteredCustomers.map((customer) => (
                <View 
                    key={customer.user_id}
                    className={`bg-white rounded-lg mb-2 border border-gray-200 transition-all hover:shadow-md 
                        ${isDesktop ? 'flex-row items-center px-6 py-4' : 'p-4 flex-col items-start'}
                    `}
                >
                    {/* Avatar Column */}
                    <View className={`${isDesktop ? 'w-16' : 'w-full mb-3 flex-row items-center'}`}>
                         {customer.avatar_url ? (
                             <Image source={{ uri: customer.avatar_url }} className="w-10 h-10 rounded-full bg-gray-100" />
                         ) : (
                             <View className="w-10 h-10 rounded-full bg-blue-100 items-center justify-center">
                                 <Text className="text-blue-600 font-bold text-lg">{customer.first_name?.[0] || '?'}</Text>
                             </View>
                         )}
                         
                         {/* Mobile Name Display */}
                         {!isDesktop ? (
                             <View className="ml-3">
                                 <Text className="font-bold text-gray-900 text-lg">{customer.first_name || 'Unknown'} {customer.last_name || ''}</Text>
                                 <Text className="text-sm text-gray-500">{customer.email}</Text>
                             </View>
                         ) : null}
                    </View>

                    {/* Desktop Columns */}
                    {isDesktop ? (
                        <>
                            <Text className="flex-1 font-bold text-gray-900">{customer.first_name || '-'} {customer.last_name || ''}</Text>
                            <Text className="flex-1 text-gray-600 text-sm">{customer.email}</Text>
                            <Text className="w-40 text-gray-600 text-sm">{customer.contact_num || '-'}</Text>
                            <Text className="flex-1 text-gray-600 text-sm" numberOfLines={1}>{customer.address || '-'}</Text>
                            <Text className="w-32 text-gray-400 text-xs text-right">
                                {customer.created_at ? new Date(customer.created_at).toLocaleDateString() : 'N/A'}
                            </Text>
                        </>
                    ) : null}

                    {/* Mobile Info Rows */}
                    {!isDesktop ? (
                        <View className="w-full space-y-2 border-t border-gray-100 pt-3">
                            <View className="flex-row justify-between">
                                <Text className="text-xs text-gray-500 font-bold">PHONE</Text>
                                <Text className="text-sm text-gray-800">{customer.contact_num || 'N/A'}</Text>
                            </View>
                            <View className="flex-row justify-between">
                                <Text className="text-xs text-gray-500 font-bold">ADDRESS</Text>
                                <Text className="text-sm text-gray-800 flex-1 text-right ml-4" numberOfLines={2}>{customer.address || 'N/A'}</Text>
                            </View>
                            <View className="flex-row justify-between">
                                <Text className="text-xs text-gray-500 font-bold">JOINED</Text>
                                <Text className="text-sm text-gray-800">
                                    {customer.created_at ? new Date(customer.created_at).toLocaleDateString() : 'N/A'}
                                </Text>
                            </View>
                        </View>
                    ) : null}
                </View>
            )))}
        </ScrollView>
      </View>
    </View>
  );
}