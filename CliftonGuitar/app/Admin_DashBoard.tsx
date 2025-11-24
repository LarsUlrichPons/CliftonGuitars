import { View, Text, ScrollView, TouchableOpacity, StatusBar, useWindowDimensions, Platform, ActivityIndicator } from 'react-native';
import React, { useState, useCallback } from 'react';
import { Feather } from '@expo/vector-icons';
import { useRouter, Stack, useFocusEffect } from 'expo-router';
import { supabase } from '../lib/supabase';

export default function Admin_DashBoard() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const router = useRouter();
  
  // Stats State
  const [stats, setStats] = useState({
      revenue: 0,
      orders: 0,
      users: 0,
      pendingShipments: 0
  });
  const [recentOrders, setRecentOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const { width } = useWindowDimensions();
  const isDesktop = width >= 1024; 
  const showSidebar = isDesktop || isSidebarOpen;

  const menuItems = [
    { id: 'dashboard', name: 'Dashboard', icon: 'grid' },
    { id: 'messages', name: 'Messages', icon: 'message-square', route: '/Admin_Messages' },
    { id: 'products', name: 'Products', icon: 'package', route: '/Admin_Products' },
    { id: 'orders', name: 'Orders', icon: 'shopping-cart', route: '/Admin_Orders' },
    { id: 'customers', name: 'Customers', icon: 'users', route: '/Admin_Customers' },
    { id: 'reports', name: 'Reports', icon: 'bar-chart-2', route: '/Admin_Reports' },
  ];

  // 1. Fetch & Subscribe using useFocusEffect
  // This ensures data is fresh every time you navigate to this screen
  useFocusEffect(
    useCallback(() => {
      let subscription: any;

      const fetchStats = async () => {
          // Show loading only if we don't have data yet (optional preference)
          // setLoading(true); 
          try {
              // A. Revenue (Sum of Completed orders)
              const { data: revenueData } = await supabase
                .from('orders')
                .select('total_amount')
                .eq('status', 'Completed');
              
              const totalRevenue = revenueData?.reduce((sum, order) => sum + order.total_amount, 0) || 0;

              // B. Total Orders Count
              const { count: ordersCount } = await supabase
                .from('orders')
                .select('*', { count: 'exact', head: true });

              // C. Active Users Count
              const { count: usersCount } = await supabase
                .from('customers')
                .select('*', { count: 'exact', head: true });

              // D. Pending Shipments (Status 'To Ship')
              const { count: pendingCount } = await supabase
                .from('orders')
                .select('*', { count: 'exact', head: true })
                .eq('status', 'To Ship');

              setStats({
                  revenue: totalRevenue,
                  orders: ordersCount || 0,
                  users: usersCount || 0,
                  pendingShipments: pendingCount || 0
              });

              // E. Recent Orders List
              const { data: recentData } = await supabase
                .from('orders')
                .select(`
                    id, 
                    total_amount, 
                    status, 
                    customers ( first_name, last_name )
                `)
                .order('created_at', { ascending: false })
                .limit(5);
              
              setRecentOrders(recentData || []);

          } catch (error) {
              console.error("Dashboard Error:", error);
          } finally {
              setLoading(false);
          }
      };

      // Initial Fetch on Focus
      fetchStats();

      // Realtime Subscription
      subscription = supabase
        .channel('admin_dashboard_realtime')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, fetchStats)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'customers' }, fetchStats)
        .subscribe();

      // Cleanup: Unsubscribe when screen loses focus
      return () => {
          if (subscription) supabase.removeChannel(subscription);
      };
    }, [])
  );

  const businessStats = [
    { label: 'Total Revenue', value: `₱${stats.revenue.toLocaleString()}`, icon: 'trending-up', color: '#10B981', bg: 'bg-emerald-50' },
    { label: 'Total Orders', value: stats.orders.toString(), icon: 'shopping-cart', color: '#3B82F6', bg: 'bg-blue-50' },
    { label: 'Active Users', value: stats.users.toString(), icon: 'users', color: '#F59E0B', bg: 'bg-amber-50' },
    { label: 'Pending Shipments', value: stats.pendingShipments.toString(), icon: 'package', color: '#EF4444', bg: 'bg-red-50' },
  ];

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.replace('/login');
  };

  const handleMenuPress = (item: any) => {
    if (item.route) {
        router.push(item.route as any); 
    } else {
        setActiveTab(item.id); 
    }
    if (!isDesktop) setIsSidebarOpen(false);
  };

  return (
    <View className="flex-1 bg-gray-50 flex-row">
      <Stack.Screen options={{ headerShown: false }} />
      <StatusBar barStyle="dark-content" />
      
      {/* SIDEBAR */}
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

      {/* MAIN CONTENT */}
      <View className="flex-1 h-full">
        
        {/* Top Bar */}
        <View className="bg-white h-16 border-b border-gray-200 flex-row items-center justify-between px-6 shadow-sm">
           <View className="flex-row items-center">
              {!isDesktop && (
                  <TouchableOpacity onPress={() => setIsSidebarOpen(true)} className="mr-4">
                      <Feather name="menu" size={24} color="#374151" />
                  </TouchableOpacity>
              )}
              <Text className="text-xl font-bold text-gray-800 capitalize">{activeTab}</Text>
           </View>

           <View className="w-8 h-8 bg-indigo-600 rounded-full items-center justify-center">
               <Text className="text-white font-bold">A</Text>
           </View>
        </View>

        <ScrollView className="flex-1 p-6" showsVerticalScrollIndicator={false}>
           {loading ? (
               <ActivityIndicator size="large" color="#F59E0B" className="mt-20" />
           ) : (
               <>
                   {/* Stats Grid */}
                   <View className={`flex-row flex-wrap gap-6 mb-8 ${isDesktop ? 'justify-between' : 'justify-center'}`}>
                      {businessStats.map((stat, index) => (
                        <View key={index} className={`bg-white p-6 rounded-xl border border-gray-100 shadow-sm flex-1 min-w-[240px]`}>
                           <View className="flex-row justify-between items-start mb-4">
                              <View className={`p-3 rounded-lg ${stat.bg}`}>
                                 <Feather name={stat.icon as any} size={22} color={stat.color} />
                              </View>
                           </View>
                           <Text className="text-3xl font-bold text-gray-900 mb-1">{stat.value}</Text>
                           <Text className="text-gray-500 font-medium">{stat.label}</Text>
                        </View>
                      ))}
                   </View>

                   {/* Quick Actions */}
                   <View className="mb-8">
                      <Text className="text-lg font-bold text-gray-900 mb-4">Quick Actions</Text>
                      <View className="flex-row flex-wrap gap-4">
                         {[
                            { icon: 'plus', color: '#3B82F6', label: 'Add Product', route: '/Admin_Products' },
                            { icon: 'message-square', color: '#10B981', label: 'Messages', route: '/Admin_Messages' },
                            { icon: 'shopping-cart', color: '#8B5CF6', label: 'View Orders', route: '/Admin_Orders' },
                            { icon: 'users', color: '#F59E0B', label: 'Customers', route: '/Admin_Customers' },
                         ].map((action, index) => (
                            <TouchableOpacity 
                                key={index} 
                                onPress={() => { if(action.route) router.push(action.route as any) }} 
                                className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm flex-1 min-w-[150px] items-center hover:bg-gray-50"
                            >
                                <View className="w-10 h-10 rounded-full bg-gray-100 items-center justify-center mb-2">
                                    <Feather name={action.icon as any} size={20} color={action.color} />
                                </View>
                                <Text className="font-medium text-gray-700">{action.label}</Text>
                            </TouchableOpacity>
                         ))}
                      </View>
                   </View>

                   {/* Recent Orders Table */}
                   <View className="bg-white rounded-xl border border-gray-200 shadow-sm mb-10 overflow-hidden">
                      <View className="p-6 border-b border-gray-100 flex-row justify-between items-center">
                         <Text className="text-lg font-bold text-gray-900">Recent Orders</Text>
                         <TouchableOpacity onPress={() => router.push('/Admin_Orders')}>
                            <Text className="text-blue-600 font-medium">View All</Text>
                         </TouchableOpacity>
                      </View>
                      
                      {/* Table Headers */}
                      <View className="flex-row bg-gray-50 px-6 py-3 border-b border-gray-100">
                         <Text className="flex-1 font-semibold text-gray-500 text-xs uppercase">Order ID</Text>
                         <Text className="flex-2 font-semibold text-gray-500 text-xs uppercase">Customer</Text>
                         <Text className="flex-1 font-semibold text-gray-500 text-xs uppercase text-right">Amount</Text>
                         <Text className="flex-1 font-semibold text-gray-500 text-xs uppercase text-right">Status</Text>
                      </View>

                      {/* Table Rows */}
                      {recentOrders.map((order) => (
                         <View key={order.id} className="flex-row px-6 py-4 border-b border-gray-50 hover:bg-gray-50 items-center">
                            <Text className="flex-1 font-medium text-gray-900">#{order.id}</Text>
                            <View className="flex-2 flex-row items-center">
                                <View className="w-6 h-6 bg-gray-200 rounded-full mr-2 items-center justify-center">
                                    <Text className="text-[10px] font-bold text-gray-500">{order.customers?.first_name?.[0] || "?"}</Text>
                                </View>
                                <Text className="text-gray-600">{order.customers?.first_name || "Guest"} {order.customers?.last_name || ""}</Text>
                            </View>
                            <Text className="flex-1 font-bold text-gray-900 text-right">₱{order.total_amount.toLocaleString()}</Text>
                            <View className="flex-1 items-end">
                                <View className={`px-3 py-1 rounded-full ${
                                    order.status === 'Completed' ? 'bg-green-100' : 
                                    order.status === 'To Pay' ? 'bg-gray-100' : 
                                    order.status === 'To Ship' ? 'bg-blue-100' : 'bg-orange-100'
                                }`}>
                                    <Text className={`text-xs font-bold ${
                                        order.status === 'Completed' ? 'text-green-700' : 
                                        order.status === 'To Pay' ? 'text-gray-700' : 
                                        order.status === 'To Ship' ? 'text-blue-700' : 'text-orange-700'
                                    }`}>
                                        {order.status}
                                    </Text>
                                </View>
                            </View>
                         </View>
                      ))}
                      {recentOrders.length === 0 && (
                          <View className="p-6 items-center"><Text className="text-gray-400">No recent orders</Text></View>
                      )}
                   </View>
               </>
           )}
        </ScrollView>
      </View>
    </View>
  );
}