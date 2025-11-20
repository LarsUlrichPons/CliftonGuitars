import { View, Text, ScrollView, TouchableOpacity, StatusBar, Dimensions } from 'react-native';
import React, { useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons, Ionicons, FontAwesome5, Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

const { width } = Dimensions.get('window');

const Admin_DashBoard = () => {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const router = useRouter();

  // Menu items
  const menuItems = [
    { id: 'dashboard', name: 'Dashboard', icon: 'grid' },
    { id: 'messages', name: 'Messages', icon: 'message-square' },
    { id: 'products', name: 'Products', icon: 'package' },
    { id: 'orders', name: 'Orders', icon: 'shopping-cart' },
    { id: 'income', name: 'Income', icon: 'dollar-sign' },
  ];

  // Business metrics data
  const businessStats = [
    { 
      label: 'Revenue', 
      value: '$45,000', 
      change: '+12.5%',
      icon: 'trending-up' as const,
      color: '#10B981',
      period: 'This Month'
    },
    { 
      label: 'Orders', 
      value: '219', 
      change: '+8.3%',
      icon: 'shopping-cart' as const,
      color: '#3B82F6',
      period: 'This Week'
    },
    { 
      label: 'Customers', 
      value: '1.5K', 
      change: '+5.2%',
      icon: 'users' as const,
      color: '#F59E0B',
      period: 'Active'
    },
    { 
      label: 'Inventory', 
      value: '156', 
      change: '-2.1%',
      icon: 'package' as const,
      color: '#EF4444',
      period: 'Low Stock'
    },
  ];

  const topProducts = [
    { 
      id: 1,
      name: 'Custom Electric Guitar', 
      review: 4.7,
      sold: 210,
      profit: '$522.2K'
    },
    { 
      id: 2,
      name: 'Beginner Acoustic Pack', 
      review: 4.5,
      sold: 210,
      profit: '$522.2K'
    },
    { 
      id: 3,
      name: 'Professional Bass Guitar', 
      review: 4.0,
      sold: 210,
      profit: '$522.2K'
    },
  ];

  const handleLogout = () => {
    // Add your logout logic here
    console.log('Logging out...');
    router.replace('/login');
  };

  return (
    <SafeAreaView className="flex-1 bg-gray-50">
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
      
      <View className="flex-1 flex-row">
        {/* Sidebar - YouTube Style */}
        <View className={`bg-white border-r border-gray-200 transition-all duration-300 ${
          isSidebarOpen ? 'w-64' : 'w-20'
        }`}>
          
          {/* Logo and Toggle Section */}
          <View className="p-4 border-b border-gray-200">
            <View className="flex-row items-center justify-between">
              <View className="flex-row items-center">
                <View className="w-8 h-8 bg-blue-600 rounded-lg items-center justify-center">
                  <Feather name="music" size={18} color="#FFFFFF" />
                </View>
                {isSidebarOpen && (
                  <Text className="text-xl font-bold text-gray-900 ml-3">Cliftunes</Text>
                )}
              </View>
            </View>
          </View>

          {/* Profile Section */}
          {isSidebarOpen && (
            <View className="p-4 border-b border-gray-200">
              <View className="flex-row items-center">
                <View className="w-10 h-10 bg-gradient-to-r from-blue-500 to-purple-600 rounded-full items-center justify-center">
                  <Text className="text-white font-bold text-sm">A</Text>
                </View>
                <View className="ml-3 flex-1">
                  <Text className="font-medium text-gray-900 text-sm">Administrator</Text>
                  <Text className="text-gray-500 text-xs">Admin</Text>
                </View>
              </View>
              <Text className="text-gray-900 font-semibold mt-4 text-lg">Good Morning,</Text>
              <Text className="text-gray-900 font-semibold text-lg">Administrator</Text>
            </View>
          )}

          {/* Search Bar */}
          {isSidebarOpen && (
            <View className="p-4 border-b border-gray-200">
              <View className="bg-gray-100 rounded-lg px-3 py-2 flex-row items-center">
                <Feather name="search" size={16} color="#9CA3AF" />
                <Text className="text-gray-500 text-sm ml-2">Search...</Text>
              </View>
            </View>
          )}

          {/* Menu Items */}
          <View className="p-2 flex-1">
            {isSidebarOpen && (
              <Text className="text-gray-500 text-xs font-medium px-3 py-2">MENU</Text>
            )}
            <View className="space-y-1">
              {menuItems.map((item) => (
                <TouchableOpacity
                  key={item.id}
                  onPress={() => setActiveTab(item.id)}
                  className={`flex-row items-center px-3 py-3 rounded-lg mx-2 ${
                    activeTab === item.id 
                      ? 'bg-blue-50 text-blue-600' 
                      : 'text-gray-700 hover:bg-gray-100'
                  }`}
                >
                  <Feather 
                    name={item.icon as any} 
                    size={20} 
                    color={activeTab === item.id ? '#3B82F6' : '#6B7280'} 
                  />
                  {isSidebarOpen && (
                    <Text className={`ml-4 font-medium text-sm ${
                      activeTab === item.id ? 'text-blue-600' : 'text-gray-700'
                    }`}>
                      {item.name}
                    </Text>
                  )}
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Logout Button */}
          <View className="p-4 border-t border-gray-200">
            <TouchableOpacity 
              onPress={handleLogout}
              className={`flex-row items-center px-3 py-3 rounded-lg mx-2 bg-red-50 hover:bg-red-100`}
            >
              <Feather name="log-out" size={20} color="#EF4444" />
              {isSidebarOpen && (
                <Text className="ml-4 font-medium text-sm text-red-600">
                  Logout
                </Text>
              )}
            </TouchableOpacity>
          </View>

          {/* Sidebar Toggle */}
        
        </View>

        {/* Main Content Area */}
        <View className="flex-1 bg-gray-50">
          {/* Top Header Bar */}
          <View className="bg-white px-6 py-4 border-b border-gray-200 shadow-sm">
            <View className="flex-row items-center justify-between">
              <View className="flex-row items-center space-x-4">
                <TouchableOpacity 
                  onPress={() => setIsSidebarOpen(!isSidebarOpen)}
                  className="p-2 rounded-lg hover:bg-gray-100"
                >
                  <Feather name="menu" size={20} color="#4B5563" />
                </TouchableOpacity>
                <View>
                  <Text className="text-xl font-bold text-gray-900">Dashboard</Text>
                  <Text className="text-gray-600 text-sm">Welcome back, Administrator</Text>
                </View>
              </View>
              
              <View className="flex-row items-center space-x-3">
                <TouchableOpacity className="p-2 rounded-lg hover:bg-gray-100">
                  <Feather name="bell" size={20} color="#4B5563" />
                </TouchableOpacity>
                <TouchableOpacity className="p-2 rounded-lg hover:bg-gray-100">
                  <Feather name="settings" size={20} color="#4B5563" />
                </TouchableOpacity>
              </View>
            </View>
          </View>

          {/* Main Content */}
          <ScrollView 
            className="flex-1"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 40 }}
          >
            <View className="p-6">
              {/* Sales Revenue Section */}
              <View className="mb-8">
                <Text className="text-2xl font-bold text-gray-900 mb-6">Sales Revenue</Text>
                <View className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <View className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
                    <Text className="text-3xl font-bold text-gray-900">$45,000</Text>
                    <Text className="text-gray-600 mt-2">Current Month</Text>
                  </View>
                  <View className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
                    <Text className="text-3xl font-bold text-gray-900">$45,000</Text>
                    <Text className="text-gray-600 mt-2">Previous Month</Text>
                  </View>
                </View>
              </View>

              {/* Key Metrics */}
              <View className="mb-8">
                <Text className="text-2xl font-bold text-gray-900 mb-6">Business Overview</Text>
                <View className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  {businessStats.map((stat, index) => (
                    <View key={index} className="bg-white rounded-xl p-4 shadow-sm border border-gray-100">
                      <View className="flex-row justify-between items-start mb-3">
                        <View className={`p-2 rounded-lg bg-${stat.color.replace('#', '')} bg-opacity-10`}>
                          <Feather name={stat.icon} size={18} color={stat.color} />
                        </View>
                        <Text className={`text-xs font-medium ${
                          stat.change.startsWith('+') ? 'text-green-600' : 'text-red-600'
                        }`}>
                          {stat.change}
                        </Text>
                      </View>
                      <Text className="text-xl font-bold text-gray-900 mb-1">{stat.value}</Text>
                      <Text className="text-gray-600 text-sm font-medium">{stat.label}</Text>
                      <Text className="text-gray-400 text-xs mt-1">{stat.period}</Text>
                    </View>
                  ))}
                </View>
              </View>

              {/* Main Content Grid */}
              <View className="grid grid-cols-1 xl:grid-cols-3 gap-6">
                {/* Top Products - Full width since we removed right sidebar */}
                <View className="xl:col-span-3">
                  <View className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
                    <View className="flex-row justify-between items-center mb-6">
                      <Text className="text-xl font-bold text-gray-900">Top Products</Text>
                      <TouchableOpacity className="hover:opacity-70">
                        <Text className="text-blue-600 font-medium text-sm">View All</Text>
                      </TouchableOpacity>
                    </View>
                    
                    {/* Table Header */}
                    <View className="flex-row bg-gray-50 rounded-lg px-4 py-3 mb-4">
                      <Text className="flex-1 text-gray-600 font-medium">Product Name</Text>
                      <Text className="w-20 text-gray-600 font-medium text-center">Review</Text>
                      <Text className="w-20 text-gray-600 font-medium text-center">Sold</Text>
                      <Text className="w-24 text-gray-600 font-medium text-right">Profit</Text>
                    </View>
                    
                    {/* Table Rows */}
                    <View className="space-y-3">
                      {topProducts.map((product) => (
                        <View key={product.id} className="flex-row items-center justify-between py-3 px-4 hover:bg-gray-50 rounded-lg">
                          <Text className="flex-1 text-gray-900 font-medium text-sm">{product.name}</Text>
                          <View className="w-20 flex-row items-center justify-center">
                            <Feather name="star" size={14} color="#F59E0B" />
                            <Text className="text-gray-700 text-sm ml-1">{product.review}</Text>
                          </View>
                          <Text className="w-20 text-gray-700 text-sm text-center">{product.sold}</Text>
                          <Text className="w-24 text-gray-900 font-medium text-sm text-right">{product.profit}</Text>
                        </View>
                      ))}
                    </View>
                  </View>
                </View>

                {/* Quick Actions - Now in a row below products */}
                <View className="xl:col-span-3">
                  <View className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
                    <Text className="text-xl font-bold text-gray-900 mb-6">Quick Actions</Text>
                    <View className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      {[
                        { icon: 'plus', color: '#3B82F6', label: 'Add Product' },
                        { icon: 'bar-chart', color: '#10B981', label: 'View Reports' },
                        { icon: 'shopping-cart', color: '#8B5CF6', label: 'Manage Orders' },
                        { icon: 'package', color: '#F59E0B', label: 'Inventory' },
                        { icon: 'users', color: '#EC4899', label: 'Customers' },
                        { icon: 'dollar-sign', color: '#10B981', label: 'Income Stats' },
                        { icon: 'message-square', color: '#3B82F6', label: 'Messages' },
                        { icon: 'settings', color: '#6B7280', label: 'Settings' },
                      ].map((action, index) => (
                        <TouchableOpacity 
                          key={index}
                          className="bg-gray-50 rounded-lg p-4 items-center hover:bg-gray-100 transition-colors"
                        >
                          <View className="w-12 h-12 rounded-lg bg-white items-center justify-center mb-2 shadow-sm">
                            <Feather name={action.icon as any} size={20} color={action.color} />
                          </View>
                          <Text className="text-gray-700 text-sm font-medium text-center">
                            {action.label}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>
                </View>
              </View>
            </View>
          </ScrollView>
        </View>
      </View>
    </SafeAreaView>
  );
};

export default Admin_DashBoard;