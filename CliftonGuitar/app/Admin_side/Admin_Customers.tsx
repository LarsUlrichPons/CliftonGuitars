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
import { supabase } from "../../lib/supabase";
// 1. IMPORT SIDEBAR
import AdminSidebar from "../../components/AdminSidebar";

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
  
  const [currentUser, setCurrentUser] = useState<any>(null);

  // Data State
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  // --- Fetch User ---
  useEffect(() => {
    const fetchUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setCurrentUser(user);
      }
    };
    fetchUser();
  }, []);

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

  const filteredCustomers = customers.filter(c => 
      (c.first_name?.toLowerCase() || '').includes(searchQuery.toLowerCase()) ||
      (c.last_name?.toLowerCase() || '').includes(searchQuery.toLowerCase()) ||
      (c.email?.toLowerCase() || '').includes(searchQuery.toLowerCase())
  );

  // Web Style Helper
  const webInputStyle = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : {};

  return (
    <View className="flex-1 bg-gray-50 flex-row">
      <Stack.Screen options={{ headerShown: false }} />
      <StatusBar barStyle="dark-content" />

      {/* 2. INSERT SIDEBAR COMPONENT HERE */}
      <AdminSidebar 
        activeTab="customers" 
        isSidebarOpen={isSidebarOpen} 
        setIsSidebarOpen={setIsSidebarOpen}
        currentUser={currentUser}
      />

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