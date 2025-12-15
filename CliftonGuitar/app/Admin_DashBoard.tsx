import { Feather } from '@expo/vector-icons';
import { Stack, useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StatusBar, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { LineChart } from "react-native-chart-kit";
import { supabase } from '../lib/supabase';

// Helper to get month names for the chart
const getMonthName = (monthIndex: number) => ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][monthIndex];

export default function Admin_DashBoard() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const router = useRouter();
  
  // 1. TIME RANGE STATE
  const [selectedRange, setSelectedRange] = useState<'week' | 'month' | 'year'>('week');

  const [stats, setStats] = useState({
      revenue: 0,
      orders: 0,
      users: 0,
      pendingShipments: 0
  });

  // Chart Data
  const [revenueChartData, setRevenueChartData] = useState<{ labels: string[], datasets: { data: number[] }[] }>({
    labels: [],
    datasets: [{ data: [0] }]
  });

  const [recentOrders, setRecentOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState<any>(null);

  const { width } = useWindowDimensions();
  const isDesktop = width >= 1024; 
  const showSidebar = isDesktop || isSidebarOpen;
  
  // Chart width calculation
  const chartWidth = isDesktop ? (width - 350) : (width - 48);

  const menuItems = [
    { id: 'dashboard', name: 'Dashboard', icon: 'grid' },
    { id: 'messages', name: 'Messages', icon: 'message-square', route: '/Admin_Messages' },
    { id: 'products', name: 'Products', icon: 'package', route: '/Admin_Products' },
    { id: 'orders', name: 'Orders', icon: 'shopping-cart', route: '/Admin_Orders' },
    { id: 'customers', name: 'Customers', icon: 'users', route: '/Admin_Customers' },
    { id: 'reports', name: 'Reports', icon: 'bar-chart-2', route: '/Admin_Reports' },
  ];

  // Fetch current user on mount
  useEffect(() => {
    const fetchUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) setCurrentUser(user);
    };
    fetchUser();
  }, []);

  // Main Data Fetching Loop
  useFocusEffect(
    useCallback(() => {
      let subscription: any;

      const fetchStats = async () => {
          try {
              // --- A. CALCULATE DATE RANGE FOR STATS ---
              const now = new Date();
              let startDate = new Date();

              if (selectedRange === 'week') {
                  startDate.setDate(now.getDate() - 6); 
              } else if (selectedRange === 'month') {
                  startDate = new Date(now.getFullYear(), now.getMonth(), 1); 
              } else if (selectedRange === 'year') {
                  startDate = new Date(now.getFullYear(), 0, 1); 
              }
              
              const startDateStr = startDate.toISOString();

              // --- B. FETCH REVENUE & ORDERS (Filtered by Date) ---
              const { data: revenueData } = await supabase
                .from('orders')
                .select('total_amount, created_at')
                .eq('status', 'Completed')
                .gte('created_at', startDateStr);

              const { count: ordersCount } = await supabase
                .from('orders')
                .select('*', { count: 'exact', head: true })
                .gte('created_at', startDateStr);

              // Live Counts (Snapshots)
              const { count: usersCount } = await supabase.from('customers').select('*', { count: 'exact', head: true });
              const { count: pendingCount } = await supabase.from('orders').select('*', { count: 'exact', head: true }).eq('status', 'To Ship');

              const totalRevenue = revenueData?.reduce((sum, order) => sum + order.total_amount, 0) || 0;

              setStats({
                  revenue: totalRevenue,
                  orders: ordersCount || 0,
                  users: usersCount || 0,
                  pendingShipments: pendingCount || 0
              });

              // --- C. PROCESS CHART DATA ---
              if (revenueData) {
                  let labels: string[] = [];
                  let dataPoints: number[] = [];

                  if (selectedRange === 'year') {
                      labels = Array.from({ length: 12 }, (_, i) => getMonthName(i));
                      dataPoints = new Array(12).fill(0);
                      revenueData.forEach(order => {
                          const monthIndex = order.created_at ? new Date(order.created_at).getMonth() : 0;
                          dataPoints[monthIndex] += order.total_amount;
                      });
                  } else {
                      const daysMap = new Map<string, number>();
                      const d = new Date(startDate);
                      while (d <= now) {
                          const key = d.toISOString().split('T')[0];
                          daysMap.set(key, 0);
                          d.setDate(d.getDate() + 1);
                      }
                      revenueData.forEach(order => {
                          const key = order.created_at ? new Date(order.created_at).toISOString().split('T')[0] : '';
                          if (daysMap.has(key)) {
                              daysMap.set(key, (daysMap.get(key) || 0) + order.total_amount);
                          }
                      });
                      const sortedDates = Array.from(daysMap.keys()).sort();
                      dataPoints = sortedDates.map(date => daysMap.get(date) || 0);
                      labels = sortedDates.map(date => {
                          const dateObj = new Date(date);
                          if (selectedRange === 'week') return dateObj.toLocaleDateString('en-US', { weekday: 'short' });
                          return dateObj.getDate().toString(); 
                      });
                  }

                  if (selectedRange === 'month') {
                      labels = labels.map((l, i) => (i % 5 === 0 || i === labels.length - 1) ? l : "");
                  }

                  setRevenueChartData({
                      labels: labels,
                      datasets: [{ data: dataPoints }]
                  });
              }

              // --- D. FETCH RECENT ORDERS (UPDATED QUERY) ---
              // Now joining order_items -> products to get product_name
              const { data: recentData } = await supabase
                .from('orders')
                .select(`
                    id, 
                    total_amount, 
                    status, 
                    customers ( first_name, last_name ),
                    order_items (
                        products ( product_name )
                    )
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

      fetchStats();

      // Realtime subscription to refresh dashboard on new orders
      subscription = supabase
        .channel('admin_dashboard_realtime')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, fetchStats)
        .subscribe();

      return () => { if (subscription) supabase.removeChannel(subscription); };
    }, [selectedRange]) 
  );

  const businessStats = [
    { label: `${selectedRange === 'year' ? 'Yearly' : selectedRange === 'month' ? 'Monthly' : 'Weekly'} Revenue`, value: `₱${stats.revenue.toLocaleString()}`, icon: 'trending-up', color: '#10B981', bg: 'bg-emerald-50' },
    { label: 'Orders (Period)', value: stats.orders.toString(), icon: 'shopping-cart', color: '#3B82F6', bg: 'bg-blue-50' },
    { label: 'Total Active Users', value: stats.users.toString(), icon: 'users', color: '#F59E0B', bg: 'bg-amber-50' },
    { label: 'Pending Shipments', value: stats.pendingShipments.toString(), icon: 'package', color: '#EF4444', bg: 'bg-red-50' },
  ];

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.replace('/Admin_Login');
  };

  const handleMenuPress = (item: any) => {
    if (item.route) router.push(item.route as any); 
    else setActiveTab(item.id); 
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

          {/* User Profile */}
          {currentUser && (
            <View className="px-4 py-6 border-b border-gray-50 bg-gray-50/50">
              <View className="flex-row items-center">
                <View className="w-10 h-10 bg-blue-600 rounded-full items-center justify-center shadow-sm">
                  <Text className="text-white font-bold text-lg">
                    {(currentUser?.user_metadata?.username || currentUser?.email)?.charAt(0).toUpperCase() || "A"}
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
                <Feather name={item.icon as any} size={20} color={activeTab === item.id ? '#F59E0B' : '#6B7280'} />
                <Text className={`ml-3 font-medium ${activeTab === item.id ? 'text-yellow-600' : 'text-gray-600'}`}>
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
        <View className="bg-white h-16 border-b border-gray-200 flex-row items-center justify-between px-6 shadow-sm">
           <View className="flex-row items-center">
              {!isDesktop && (
                  <TouchableOpacity onPress={() => setIsSidebarOpen(true)} className="mr-4">
                      <Feather name="menu" size={24} color="#374151" />
                  </TouchableOpacity>
              )}
              <Text className="text-xl font-bold text-gray-800 capitalize">{activeTab}</Text>
           </View>
        </View>

        <ScrollView className="flex-1 p-6" showsVerticalScrollIndicator={false}>
           {loading ? (
               <ActivityIndicator size="large" color="#F59E0B" className="mt-20" />
           ) : (
               <>
                   {/* STATS GRID */}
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

                   {/* CHART SECTION */}
                   <View className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm mb-8">
                       <View className="flex-row justify-between items-center mb-6 flex-wrap gap-4">
                           <View>
                               <Text className="text-lg font-bold text-gray-900">Revenue Overview</Text>
                               <Text className="text-sm text-gray-500 capitalize">Performance for this {selectedRange}</Text>
                           </View>
                           
                           {/* Range Selector */}
                           <View className="flex-row bg-gray-100 p-1 rounded-lg">
                               {['week', 'month', 'year'].map((range) => (
                                   <TouchableOpacity 
                                       key={range} 
                                       onPress={() => setSelectedRange(range as any)}
                                       className={`px-4 py-1.5 rounded-md ${selectedRange === range ? 'bg-white shadow-sm' : ''}`}
                                   >
                                       <Text className={`text-xs font-bold capitalize ${selectedRange === range ? 'text-gray-900' : 'text-gray-500'}`}>
                                           {range}
                                       </Text>
                                   </TouchableOpacity>
                               ))}
                           </View>
                       </View>
                       
                       <ScrollView horizontal={!isDesktop} showsHorizontalScrollIndicator={false}>
                           <LineChart
                               data={revenueChartData}
                               width={chartWidth}
                               height={250}
                               yAxisLabel="₱"
                               yAxisSuffix=""
                               yAxisInterval={1}
                               chartConfig={{
                                   backgroundColor: "#ffffff",
                                   backgroundGradientFrom: "#ffffff",
                                   backgroundGradientTo: "#ffffff",
                                   decimalPlaces: 0,
                                   color: (opacity = 1) => `rgba(16, 185, 129, ${opacity})`,
                                   labelColor: (opacity = 1) => `rgba(107, 114, 128, ${opacity})`,
                                   style: { borderRadius: 16 },
                                   propsForDots: { r: "5", strokeWidth: "2", stroke: "#10B981" }
                               }}
                               bezier
                               style={{ marginVertical: 8, borderRadius: 16 }}
                           />
                       </ScrollView>
                   </View>

                   {/* RECENT ORDERS TABLE */}
                   <View className="bg-white rounded-xl border border-gray-200 shadow-sm mb-10 overflow-hidden">
                      <View className="p-6 border-b border-gray-100 flex-row justify-between items-center">
                         <Text className="text-lg font-bold text-gray-900">Recent Orders</Text>
                         <TouchableOpacity onPress={() => router.push('/Admin_Orders')}>
                            <Text className="text-blue-600 font-medium">View All</Text>
                         </TouchableOpacity>
                      </View>
                      
                      {/* Table Header */}
                      <View className="flex-row bg-gray-50 px-6 py-3 border-b border-gray-100">
                         <Text className="flex-1 font-semibold text-gray-500 text-xs uppercase">Order ID</Text>
                         <Text className="flex-1 font-semibold text-gray-500 text-xs uppercase">Customer</Text>
                         {/* Added Product Column */}
                         <Text className="flex-1 font-semibold text-gray-500 text-xs uppercase">Product</Text>
                         <Text className="flex-1 font-semibold text-gray-500 text-xs uppercase text-right">Amount</Text>
                         <Text className="flex-1 font-semibold text-gray-500 text-xs uppercase text-right">Status</Text>
                      </View>

                      {/* Table Rows */}
                      {recentOrders.map((order) => {
                         // Extract product name logic
                         const firstItem = order.order_items?.[0];
                         const productName = firstItem?.products?.product_name || "Unknown Product";
                         const moreCount = (order.order_items?.length || 0) - 1;
                         const displayProduct = moreCount > 0 ? `${productName} +${moreCount} more` : productName;

                         return (
                             <View key={order.id} className="flex-row px-6 py-4 border-b border-gray-50 hover:bg-gray-50 items-center">
                                <Text className="flex-1 font-medium text-gray-900">#{order.id}</Text>
                                <View className="flex-1 flex-row items-center">
                                    <View className="w-6 h-6 bg-gray-200 rounded-full mr-2 items-center justify-center">
                                        <Text className="text-[10px] font-bold text-gray-500">{order.customers?.first_name?.[0] || "?"}</Text>
                                    </View>
                                    <Text className="text-gray-600">{order.customers?.first_name || "Guest"} {order.customers?.last_name || ""}</Text>
                                </View>
                                
                                {/* Product Name Display */}
                                <Text className="flex-1 text-gray-800 text-sm font-medium" numberOfLines={1}>
                                    {displayProduct}
                                </Text>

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
                         );
                      })}
                      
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