import { View, Text, ScrollView, TouchableOpacity, StatusBar, useWindowDimensions, Platform, Image } from 'react-native';
import React, { useState } from 'react';
import { MaterialCommunityIcons, Feather } from '@expo/vector-icons';
import { useRouter, Stack } from 'expo-router';
import { supabase } from '../lib/supabase';

const Admin_DashBoard = () => {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const router = useRouter();
  
  // Responsive Logic
  const { width } = useWindowDimensions();
  const isDesktop = width >= 1024; 
  
  const showSidebar = isDesktop || isSidebarOpen;

  // UPDATED: Added 'route' to Products
  const menuItems = [
    { id: 'dashboard', name: 'Dashboard', icon: 'grid' },
    { id: 'messages', name: 'Messages', icon: 'message-square' },
    { id: 'products', name: 'Products', icon: 'package', route: '/Admin_Products' },
    { id: 'orders', name: 'Orders', icon: 'shopping-cart', route: '/Admin_Orders' },
    { id: 'customers', name: 'Customers', icon: 'users' },
    { id: 'finance', name: 'Finance', icon: 'dollar-sign' },
  ];

  const businessStats = [
    { label: 'Total Revenue', value: '$128,430', change: '+12.5%', icon: 'trending-up', color: '#10B981', bg: 'bg-emerald-50' },
    { label: 'Total Orders', value: '1,243', change: '+8.3%', icon: 'shopping-cart', color: '#3B82F6', bg: 'bg-blue-50' },
    { label: 'Active Users', value: '12.5K', change: '+5.2%', icon: 'users', color: '#F59E0B', bg: 'bg-amber-50' },
    { label: 'Pending Shipments', value: '45', change: '-2.1%', icon: 'package', color: '#EF4444', bg: 'bg-red-50' },
  ];

  const recentOrders = [
    { id: '#ORD-001', customer: 'Sarah Connor', product: 'Fender Stratocaster', price: '$1,200', status: 'Completed' },
    { id: '#ORD-002', customer: 'John Wick', product: 'Gibson Les Paul', price: '$2,400', status: 'Pending' },
    { id: '#ORD-003', customer: 'Marty McFly', product: 'Ibanez Electric', price: '$450', status: 'Shipped' },
  ];

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.replace('/login');
  };

  // ⭐️ NEW: Navigation Handler
  const handleMenuPress = (item: any) => {
    if (item.route) {
        router.push(item.route as any); // Navigate if route exists
    } else {
        setActiveTab(item.id); // Otherwise just switch tab
    }
    if (!isDesktop) setIsSidebarOpen(false);
  };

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

          <View className="p-6 pb-2">
             <Text className="text-xs font-bold text-gray-400 uppercase mb-4">Admin Menu</Text>
          </View>

          <ScrollView className="flex-1 px-3">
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
        
        <View className="bg-white h-16 border-b border-gray-200 flex-row items-center justify-between px-6 shadow-sm">
           <View className="flex-row items-center">
              {!isDesktop && (
                  <TouchableOpacity onPress={() => setIsSidebarOpen(true)} className="mr-4">
                      <Feather name="menu" size={24} color="#374151" />
                  </TouchableOpacity>
              )}
              <Text className="text-xl font-bold text-gray-800 capitalize">{activeTab}</Text>
           </View>

           <View className="flex-row items-center gap-4">
              <View className="hidden md:flex bg-gray-100 rounded-full px-4 py-2 flex-row items-center w-64">
                 <Feather name="search" size={18} color="#9CA3AF" />
                 <Text className="text-gray-400 ml-2 text-sm">Search anything...</Text>
              </View>
              <View className="w-8 h-8 bg-indigo-600 rounded-full items-center justify-center">
                  <Text className="text-white font-bold">A</Text>
              </View>
           </View>
        </View>

        <ScrollView className="flex-1 p-6" showsVerticalScrollIndicator={false}>
           
           {/* Stats Grid */}
           <View className={`flex-row flex-wrap gap-6 mb-8 ${isDesktop ? 'justify-between' : 'justify-center'}`}>
              {businessStats.map((stat, index) => (
                <View key={index} className={`bg-white p-6 rounded-xl border border-gray-100 shadow-sm flex-1 min-w-[240px]`}>
                   <View className="flex-row justify-between items-start mb-4">
                      <View className={`p-3 rounded-lg ${stat.bg}`}>
                         <Feather name={stat.icon as any} size={22} color={stat.color} />
                      </View>
                      <View className={`px-2 py-1 rounded-full ${stat.change.startsWith('+') ? 'bg-green-100' : 'bg-red-100'}`}>
                         <Text className={`text-xs font-bold ${stat.change.startsWith('+') ? 'text-green-700' : 'text-red-700'}`}>
                            {stat.change}
                         </Text>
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
                    // UPDATED: Added route to 'Add Product'
                    { icon: 'plus', color: '#3B82F6', label: 'Add Product', route: '/Admin_Products' },
                    { icon: 'bar-chart', color: '#10B981', label: 'Reports' },
                    { icon: 'shopping-cart', color: '#8B5CF6', label: 'Orders' },
                    { icon: 'users', color: '#F59E0B', label: 'Customers' },
                 ].map((action, index) => (
                    <TouchableOpacity 
                        key={index} 
                        onPress={() => { if(action.route) router.push(action.route as any) }} // Check for route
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
                 <TouchableOpacity>
                    <Text className="text-blue-600 font-medium">View All</Text>
                 </TouchableOpacity>
              </View>
              
              <View className="flex-row bg-gray-50 px-6 py-3 border-b border-gray-100">
                 <Text className="flex-1 font-semibold text-gray-500 text-xs uppercase">Order ID</Text>
                 <Text className="flex-2 font-semibold text-gray-500 text-xs uppercase">Customer</Text>
                 <Text className="flex-2 font-semibold text-gray-500 text-xs uppercase hidden md:flex">Product</Text>
                 <Text className="flex-1 font-semibold text-gray-500 text-xs uppercase text-right">Amount</Text>
                 <Text className="flex-1 font-semibold text-gray-500 text-xs uppercase text-right">Status</Text>
              </View>

              {recentOrders.map((order, i) => (
                 <View key={i} className="flex-row px-6 py-4 border-b border-gray-50 hover:bg-gray-50 items-center">
                    <Text className="flex-1 font-medium text-gray-900">{order.id}</Text>
                    <View className="flex-2 flex-row items-center">
                        <View className="w-6 h-6 bg-gray-200 rounded-full mr-2" />
                        <Text className="text-gray-600">{order.customer}</Text>
                    </View>
                    <Text className="flex-2 text-gray-500 hidden md:flex">{order.product}</Text>
                    <Text className="flex-1 font-bold text-gray-900 text-right">{order.price}</Text>
                    <View className="flex-1 items-end">
                        <View className={`px-3 py-1 rounded-full ${
                            order.status === 'Completed' ? 'bg-green-100' : 
                            order.status === 'Pending' ? 'bg-yellow-100' : 'bg-blue-100'
                        }`}>
                            <Text className={`text-xs font-bold ${
                                order.status === 'Completed' ? 'text-green-700' : 
                                order.status === 'Pending' ? 'text-yellow-700' : 'text-blue-700'
                            }`}>
                                {order.status}
                            </Text>
                        </View>
                    </View>
                 </View>
              ))}
           </View>

        </ScrollView>
      </View>
    </View>
  );
};

export default Admin_DashBoard;