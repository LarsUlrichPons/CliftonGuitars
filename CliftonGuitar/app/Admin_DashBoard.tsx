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
      
      {/* Header - Web Optimized */}
      <View className="bg-white px-8 py-6 border-b border-gray-200 shadow-sm">
        <View className="flex-row justify-between items-center max-w-7xl mx-auto w-full">
          <View>
            <Text className="text-3xl font-bold text-gray-900">Business Dashboard</Text>
            <Text className="text-gray-600 mt-2 text-lg">Welcome back, Robert Grant - Marketing Director</Text>
          </View>
          <View className="flex-row items-center space-x-6">
            <TouchableOpacity className="bg-gray-100 p-3 rounded-lg hover:bg-gray-200 transition-colors">
              <Feather name="bell" size={24} color="#4B5563" />
            </TouchableOpacity>
            <View className="flex-row items-center space-x-3 bg-gray-50 rounded-lg px-4 py-2">
              <View className="w-10 h-10 bg-yellow-500 rounded-full items-center justify-center">
                <Text className="text-white font-bold text-sm">RG</Text>
              </View>
              <View>
                <Text className="font-medium text-gray-900">Robert Grant</Text>
                <Text className="text-gray-600 text-sm">Marketing Director</Text>
              </View>
            </View>
          </View>
        </View>
      </View>

      <ScrollView 
        className="flex-1"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 40 }}
      >
        <View className="max-w-7xl mx-auto w-full px-8">
          {/* Key Metrics - Web Layout */}
          <View className="mt-8">
            <Text className="text-2xl font-bold text-gray-900 mb-6">Business Overview</Text>
            <View className="grid grid-cols-4 gap-6">
              {businessStats.map((stat, index) => (
                <View key={index} className="bg-white rounded-xl p-6 shadow-sm border border-gray-100 hover:shadow-md transition-shadow">
                  <View className="flex-row justify-between items-start mb-4">
                    <View className="bg-gray-50 p-3 rounded-lg">
                      <Feather name={stat.icon} size={24} color={stat.color} />
                    </View>
                    <Text className={`text-lg font-medium ${
                      stat.change.startsWith('+') ? 'text-green-600' : 'text-red-600'
                    }`}>
                      {stat.change}
                    </Text>
                  </View>
                  <Text className="text-3xl font-bold text-gray-900 mb-2">{stat.value}</Text>
                  <Text className="text-gray-700 text-lg font-medium">{stat.label}</Text>
                  <Text className="text-gray-500 text-sm mt-2">{stat.period}</Text>
                </View>
              ))}
            </View>
          </View>

          {/* Main Content Grid */}
          <View className="grid grid-cols-3 gap-8 mt-8">
            {/* Left Column - Sales Channels */}
            <View className="col-span-2">
              <View className="flex-row justify-between items-center mb-6">
                <Text className="text-2xl font-bold text-gray-900">Sales Channels</Text>
                <TouchableOpacity className="bg-blue-600 hover:bg-blue-700 px-4 py-2 rounded-lg transition-colors">
                  <Text className="text-white font-medium">View Full Report</Text>
                </TouchableOpacity>
              </View>
              <View className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
                <View className="grid grid-cols-2 gap-6">
                  {salesChannels.map((channel, index) => (
                    <View key={index} className="bg-gray-50 rounded-lg p-4 hover:bg-gray-100 transition-colors">
                      <View className="flex-row items-center justify-between mb-3">
                        <View className="flex-row items-center">
                          <View className="w-12 h-12 rounded-lg bg-white items-center justify-center mr-3 shadow-sm">
                            <Feather name={channel.icon} size={20} color={channel.color} />
                          </View>
                          <Text className="font-semibold text-gray-900 text-lg">{channel.name}</Text>
                        </View>
                        <Text className={`text-lg font-bold ${
                          channel.growth.startsWith('+') ? 'text-green-600' : 'text-red-600'
                        }`}>
                          {channel.growth}
                        </Text>
                      </View>
                      <Text className="text-2xl font-bold text-gray-900 mb-1">{channel.revenue}</Text>
                      <Text className="text-gray-600">Revenue</Text>
                    </View>
                  ))}
                </View>
              </View>

              {/* Top Products */}
              <View className="mt-8">
                <View className="flex-row justify-between items-center mb-6">
                  <Text className="text-2xl font-bold text-gray-900">Top Performing Products</Text>
                  <TouchableOpacity>
                    <Text className="text-blue-600 font-medium text-lg hover:text-blue-700">See All Products</Text>
                  </TouchableOpacity>
                </View>
                <View className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
                  <View className="space-y-4">
                    {topProducts.map((product, index) => (
                      <View key={index} className="flex-row justify-between items-center py-4 px-4 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors">
                        <View className="flex-1">
                          <Text className="font-semibold text-gray-900 text-lg">{product.name}</Text>
                          <Text className="text-gray-600 text-sm">{product.category}</Text>
                        </View>
                        <View className="flex-row items-center space-x-8">
                          <View className="text-right">
                            <Text className="font-bold text-gray-900 text-lg">{product.revenue}</Text>
                            <Text className="text-green-600 text-sm font-medium">{product.growth}</Text>
                          </View>
                          <View className="text-right">
                            <Text className="text-gray-900 font-medium">Stock: {product.stock}</Text>
                            <Text className="text-gray-500 text-sm">units</Text>
                          </View>
                        </View>
                      </View>
                    ))}
                  </View>
                </View>
              </View>
            </View>

            {/* Right Column - Activity & Quick Actions */}
            <View className="space-y-8">
              {/* Recent Activity */}
              <View>
                <View className="flex-row justify-between items-center mb-6">
                  <Text className="text-2xl font-bold text-gray-900">Recent Activity</Text>
                  <TouchableOpacity>
                    <Text className="text-blue-600 font-medium text-lg hover:text-blue-700">View All</Text>
                  </TouchableOpacity>
                </View>
                <View className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
                  <View className="space-y-4">
                    {recentActivity.map((activity, index) => (
                      <View key={index} className="flex-row items-start py-3">
                        <View className={`w-3 h-3 rounded-full mt-2 mr-4 ${
                          activity.type === 'order' ? 'bg-green-500' :
                          activity.type === 'inventory' ? 'bg-blue-500' :
                          activity.type === 'support' ? 'bg-purple-500' : 'bg-yellow-500'
                        }`} />
                        <View className="flex-1">
                          <Text className="text-gray-900 font-medium">{activity.action}</Text>
                          <Text className="text-gray-500 text-sm mt-1">{activity.time}</Text>
                        </View>
                      </View>
                    ))}
                  </View>
                </View>
              </View>

              {/* Quick Actions */}
              <View>
                <Text className="text-2xl font-bold text-gray-900 mb-6">Quick Actions</Text>
                <View className="grid grid-cols-2 gap-4">
                  <TouchableOpacity className="bg-white rounded-xl p-6 shadow-sm border border-gray-100 hover:shadow-md transition-all hover:scale-105">
                    <View className="w-16 h-16 bg-blue-100 rounded-lg items-center justify-center mb-4 mx-auto">
                      <Feather name="plus" size={28} color="#3B82F6" />
                    </View>
                    <Text className="font-semibold text-gray-900 text-center text-lg">Add Product</Text>
                  </TouchableOpacity>
                  
                  <TouchableOpacity className="bg-white rounded-xl p-6 shadow-sm border border-gray-100 hover:shadow-md transition-all hover:scale-105">
                    <View className="w-16 h-16 bg-green-100 rounded-lg items-center justify-center mb-4 mx-auto">
                      <Feather name="bar-chart" size={28} color="#10B981" />
                    </View>
                    <Text className="font-semibold text-gray-900 text-center text-lg">View Reports</Text>
                  </TouchableOpacity>
                  
                  <TouchableOpacity className="bg-white rounded-xl p-6 shadow-sm border border-gray-100 hover:shadow-md transition-all hover:scale-105">
                    <View className="w-16 h-16 bg-purple-100 rounded-lg items-center justify-center mb-4 mx-auto">
                      <Feather name="users" size={28} color="#8B5CF6" />
                    </View>
                    <Text className="font-semibold text-gray-900 text-center text-lg">Customers</Text>
                  </TouchableOpacity>
                  
                  <TouchableOpacity className="bg-white rounded-xl p-6 shadow-sm border border-gray-100 hover:shadow-md transition-all hover:scale-105">
                    <View className="w-16 h-16 bg-yellow-100 rounded-lg items-center justify-center mb-4 mx-auto">
                      <Feather name="package" size={28} color="#F59E0B" />
                    </View>
                    <Text className="font-semibold text-gray-900 text-center text-lg">Inventory</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

export default Admin_DashBoard;