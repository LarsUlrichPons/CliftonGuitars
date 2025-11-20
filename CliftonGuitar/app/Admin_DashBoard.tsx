import { View, Text, ScrollView, TouchableOpacity, StatusBar, Dimensions } from 'react-native';
import React from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons, Ionicons, FontAwesome5, Feather } from '@expo/vector-icons';

const { width } = Dimensions.get('window');

const Admin_DashBoard = () => {
  // Business metrics data with valid Feather icons
  const businessStats = [
    { 
      label: 'Revenue', 
      value: '$27.6K', 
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

  const salesChannels = [
    { 
      name: 'Online Store', 
      revenue: '$12.4K', 
      growth: '+15%',
      icon: 'shopping-bag' as const,
      color: '#8B5CF6'
    },
    { 
      name: 'Physical Store', 
      revenue: '$8.2K', 
      growth: '+7%',
      icon: 'home' as const,
      color: '#3B82F6'
    },
    { 
      name: 'Wholesale', 
      revenue: '$5.8K', 
      growth: '+22%',
      icon: 'truck' as const,
      color: '#10B981'
    },
    { 
      name: 'Custom Orders', 
      revenue: '$1.2K', 
      growth: '+18%',
      icon: 'settings' as const,
      color: '#F59E0B'
    },
  ];

  const topProducts = [
    { 
      name: 'Custom Electric Guitar', 
      category: 'Premium',
      revenue: '$4.2K',
      growth: '+25%',
      stock: 12
    },
    { 
      name: 'Beginner Acoustic Pack', 
      category: 'Starter',
      revenue: '$3.8K',
      growth: '+18%',
      stock: 8
    },
    { 
      name: 'Professional Bass', 
      category: 'Pro Series',
      revenue: '$2.9K',
      growth: '+32%',
      stock: 5
    },
  ];

  const recentActivity = [
    { action: 'New wholesale order', time: '2 hours ago', type: 'order' },
    { action: 'Inventory restocked', time: '4 hours ago', type: 'inventory' },
    { action: 'Customer support ticket resolved', time: '6 hours ago', type: 'support' },
    { action: 'New custom guitar inquiry', time: '1 day ago', type: 'inquiry' },
  ];

  return (
    <SafeAreaView className="flex-1 bg-gray-50">
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
      
      {/* Header */}
      <View className="bg-white px-6 py-4 border-b border-gray-200 shadow-sm">
        <View className="flex-row justify-between items-center">
          <View>
            <Text className="text-2xl font-bold text-gray-900">Business Dashboard</Text>
            <Text className="text-gray-600 mt-1">Welcome back, Robert</Text>
          </View>
          <View className="flex-row items-center space-x-4">
            <TouchableOpacity className="bg-gray-100 p-2 rounded-lg">
              <Feather name="bell" size={24} color="#4B5563" />
            </TouchableOpacity>
            <View className="w-8 h-8 bg-yellow-500 rounded-full items-center justify-center">
              <Text className="text-white font-bold text-sm">RG</Text>
            </View>
          </View>
        </View>
      </View>

      <ScrollView 
        className="flex-1"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 20 }}
      >
        {/* Key Metrics */}
        <View className="px-6 mt-6">
          <Text className="text-xl font-bold text-gray-900 mb-4">Business Overview</Text>
          <View className="flex-row flex-wrap justify-between">
            {businessStats.map((stat, index) => (
              <View key={index} className="w-[48%] bg-white rounded-xl p-4 mb-4 shadow-sm border border-gray-100">
                <View className="flex-row justify-between items-start mb-2">
                  <View className="bg-gray-50 p-2 rounded-lg">
                    <Feather name={stat.icon} size={20} color={stat.color} />
                  </View>
                  <Text className={`text-sm font-medium ${
                    stat.change.startsWith('+') ? 'text-green-600' : 'text-red-600'
                  }`}>
                    {stat.change}
                  </Text>
                </View>
                <Text className="text-2xl font-bold text-gray-900">{stat.value}</Text>
                <Text className="text-gray-600 text-sm mt-1">{stat.label}</Text>
                <Text className="text-gray-400 text-xs mt-1">{stat.period}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Sales Channels */}
        <View className="px-6 mt-6">
          <View className="flex-row justify-between items-center mb-4">
            <Text className="text-xl font-bold text-gray-900">Sales Channels</Text>
            <TouchableOpacity>
              <Text className="text-blue-600 font-medium">View All</Text>
            </TouchableOpacity>
          </View>
          <View className="bg-white rounded-xl p-4 shadow-sm border border-gray-100">
            {salesChannels.map((channel, index) => (
              <View key={index} className={`flex-row justify-between items-center py-3 ${
                index < salesChannels.length - 1 ? 'border-b border-gray-100' : ''
              }`}>
                <View className="flex-row items-center">
                  <View className="w-10 h-10 rounded-lg bg-gray-50 items-center justify-center mr-3">
                    <Feather name={channel.icon} size={18} color={channel.color} />
                  </View>
                  <View>
                    <Text className="font-medium text-gray-900">{channel.name}</Text>
                    <Text className="text-gray-600 text-sm">{channel.revenue}</Text>
                  </View>
                </View>
                <Text className={`font-medium ${
                  channel.growth.startsWith('+') ? 'text-green-600' : 'text-red-600'
                }`}>
                  {channel.growth}
                </Text>
              </View>
            ))}
          </View>
        </View>

        {/* Top Products */}
        <View className="px-6 mt-6">
          <View className="flex-row justify-between items-center mb-4">
            <Text className="text-xl font-bold text-gray-900">Top Products</Text>
            <TouchableOpacity>
              <Text className="text-blue-600 font-medium">See All</Text>
            </TouchableOpacity>
          </View>
          <View className="bg-white rounded-xl p-4 shadow-sm border border-gray-100">
            {topProducts.map((product, index) => (
              <View key={index} className={`flex-row justify-between items-center py-3 ${
                index < topProducts.length - 1 ? 'border-b border-gray-100' : ''
              }`}>
                <View className="flex-1">
                  <Text className="font-medium text-gray-900">{product.name}</Text>
                  <Text className="text-gray-600 text-sm">{product.category}</Text>
                </View>
                <View className="items-end">
                  <Text className="font-medium text-gray-900">{product.revenue}</Text>
                  <Text className="text-green-600 text-sm">{product.growth}</Text>
                  <Text className="text-gray-400 text-xs">Stock: {product.stock}</Text>
                </View>
              </View>
            ))}
          </View>
        </View>

        {/* Recent Activity */}
        <View className="px-6 mt-6">
          <View className="flex-row justify-between items-center mb-4">
            <Text className="text-xl font-bold text-gray-900">Recent Activity</Text>
            <TouchableOpacity>
              <Text className="text-blue-600 font-medium">View All</Text>
            </TouchableOpacity>
          </View>
          <View className="bg-white rounded-xl p-4 shadow-sm border border-gray-100">
            {recentActivity.map((activity, index) => (
              <View key={index} className={`flex-row items-start py-3 ${
                index < recentActivity.length - 1 ? 'border-b border-gray-100' : ''
              }`}>
                <View className={`w-2 h-2 rounded-full mt-2 mr-3 ${
                  activity.type === 'order' ? 'bg-green-500' :
                  activity.type === 'inventory' ? 'bg-blue-500' :
                  activity.type === 'support' ? 'bg-purple-500' : 'bg-yellow-500'
                }`} />
                <View className="flex-1">
                  <Text className="text-gray-900">{activity.action}</Text>
                  <Text className="text-gray-400 text-sm mt-1">{activity.time}</Text>
                </View>
              </View>
            ))}
          </View>
        </View>

        {/* Quick Actions */}
        <View className="px-6 mt-6">
          <Text className="text-xl font-bold text-gray-900 mb-4">Quick Actions</Text>
          <View className="flex-row flex-wrap justify-between">
            <TouchableOpacity className="w-[48%] bg-white rounded-xl p-4 mb-4 shadow-sm border border-gray-100 items-center">
              <View className="w-12 h-12 bg-blue-100 rounded-lg items-center justify-center mb-2">
                <Feather name="plus" size={24} color="#3B82F6" />
              </View>
              <Text className="font-medium text-gray-900 text-center">Add Product</Text>
            </TouchableOpacity>
            
            <TouchableOpacity className="w-[48%] bg-white rounded-xl p-4 mb-4 shadow-sm border border-gray-100 items-center">
              <View className="w-12 h-12 bg-green-100 rounded-lg items-center justify-center mb-2">
                <Feather name="bar-chart" size={24} color="#10B981" />
              </View>
              <Text className="font-medium text-gray-900 text-center">View Reports</Text>
            </TouchableOpacity>
            
            <TouchableOpacity className="w-[48%] bg-white rounded-xl p-4 shadow-sm border border-gray-100 items-center">
              <View className="w-12 h-12 bg-purple-100 rounded-lg items-center justify-center mb-2">
                <Feather name="users" size={24} color="#8B5CF6" />
              </View>
              <Text className="font-medium text-gray-900 text-center">Manage Customers</Text>
            </TouchableOpacity>
            
            <TouchableOpacity className="w-[48%] bg-white rounded-xl p-4 shadow-sm border border-gray-100 items-center">
              <View className="w-12 h-12 bg-yellow-100 rounded-lg items-center justify-center mb-2">
                <Feather name="package" size={24} color="#F59E0B" />
              </View>
              <Text className="font-medium text-gray-900 text-center">Inventory</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

export default Admin_DashBoard;