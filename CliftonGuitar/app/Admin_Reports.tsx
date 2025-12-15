/// <reference types="nativewind/types" />
import { Feather } from "@expo/vector-icons";
import { Stack, useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Platform,
    ScrollView,
    StatusBar,
    Text,
    TouchableOpacity,
    useWindowDimensions,
    View
} from "react-native";
import { supabase } from "../lib/supabase";

// --- Types ---
type ReportStats = {
    totalRevenue: number;
    totalOrders: number;
    totalCustomers: number;
    totalProducts: number;
    totalStock: number;
    pendingOrders: number;
    completedOrders: number;
    totalReviews: number;
    avgRating: number;
    // New detailed stats
    topReviewedProduct: string;
    highestRatedProduct: string;
    lowestStockProduct: string;
    highestStockProduct: string;
    lowestStockCount: number;
    highestStockCount: number;
};

export default function Admin_Reports() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 1024; 

  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const showSidebar = isDesktop || isSidebarOpen;
  const [activeTab, setActiveTab] = useState('reports');
  const [currentUser, setCurrentUser] = useState<any>(null);

  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<ReportStats>({
      totalRevenue: 0,
      totalOrders: 0,
      totalCustomers: 0,
      totalProducts: 0,
      totalStock: 0,
      pendingOrders: 0,
      completedOrders: 0,
      totalReviews: 0,
      avgRating: 0,
      topReviewedProduct: "N/A",
      highestRatedProduct: "N/A",
      lowestStockProduct: "N/A",
      highestStockProduct: "N/A",
      lowestStockCount: 0,
      highestStockCount: 0,
  });
  const [isPdfReady, setIsPdfReady] = useState(false);

  const menuItems = [
    { id: 'dashboard', name: 'Dashboard', icon: 'grid', route: '/Admin_DashBoard' },
    { id: 'messages', name: 'Messages', icon: 'message-square', route: '/Admin_Messages' },
    { id: 'products', name: 'Products', icon: 'package', route: '/Admin_Products' },
    { id: 'orders', name: 'Orders', icon: 'shopping-cart', route: '/Admin_Orders' },
    { id: 'customers', name: 'Customers', icon: 'users', route: '/Admin_Customers' },
    { id: 'reports', name: 'Reports', icon: 'bar-chart-2', route: '/Admin_Reports' },
  ];

  useEffect(() => {
    if (Platform.OS === 'web') {
      const script = document.createElement('script');
      script.src = "https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js";
      script.async = true;
      script.onload = () => setIsPdfReady(true);
      document.body.appendChild(script);
    }
  }, []);


  useEffect(() => {
      const fetchUser = async () => {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          setCurrentUser(user);
        }
      };
      fetchUser();
    }, []);

  const fetchStatistics = async () => {
    setLoading(true);
    try {
        // 1. Orders & Revenue
        const { data: orders } = await supabase.from('orders').select('total_amount, status');
        const totalOrders = orders?.length || 0;
        const totalRevenue = orders?.reduce((sum, o) => o.status === 'Completed' ? sum + o.total_amount : sum, 0) || 0;
        const pendingOrders = orders?.filter(o => o.status !== 'Completed' && o.status !== 'Cancelled').length || 0;
        const completedOrders = orders?.filter(o => o.status === 'Completed').length || 0;

        // 2. Customers
        const { count: totalCustomers } = await supabase.from('customers').select('*', { count: 'exact', head: true });

        // 3. Products & Inventory Analysis
        const { data: products, count: totalProducts } = await supabase
            .from('products')
            .select('product_name, average_rating, total_ratings, inventory(stock_quantity)', { count: 'exact' });
        
        let totalStock = 0;
        let highestStockCount = -1;
        let lowestStockCount = 999999;
        let highestStockProduct = "N/A";
        let lowestStockProduct = "N/A";
        
        // Calculate Ratings Analysis
        let topReviewedProduct = "N/A";
        let highestRatedProduct = "N/A";
        let maxReviews = -1;
        let maxRating = -1;

        if (products) {
            products.forEach(p => {
                // Inventory Logic
                const stock = p.inventory?.[0]?.stock_quantity || 0;
                totalStock += stock;

                if (stock > highestStockCount) {
                    highestStockCount = stock;
                    highestStockProduct = p.product_name;
                }
                if (stock < lowestStockCount) {
                    lowestStockCount = stock;
                    lowestStockProduct = p.product_name;
                }

                // Ratings Logic
                const reviewCount = p.total_ratings || 0;
                const avgRate = p.average_rating || 0;

                if (reviewCount > maxReviews) {
                    maxReviews = reviewCount;
                    topReviewedProduct = p.product_name;
                }
                if (avgRate > maxRating) {
                    maxRating = avgRate;
                    highestRatedProduct = p.product_name;
                }
            });
        }
        
        // If no products, reset placeholders
        if (totalProducts === 0) {
            lowestStockCount = 0;
            highestStockCount = 0;
        }

        // 4. Ratings Summary
        const { data: ratings } = await supabase.from('product_ratings').select('rating');
        const totalReviews = ratings?.length || 0;
        const avgRating = totalReviews > 0 
            ? (ratings?.reduce((sum, r) => sum + r.rating, 0) || 0) / totalReviews 
            : 0;

        setStats({
            totalRevenue,
            totalOrders,
            totalCustomers: totalCustomers || 0,
            totalProducts: totalProducts || 0,
            totalStock,
            pendingOrders,
            completedOrders,
            totalReviews,
            avgRating,
            // Detailed Stats
            topReviewedProduct,
            highestRatedProduct,
            lowestStockProduct,
            highestStockProduct,
            lowestStockCount,
            highestStockCount
        });

    } catch (error) {
      console.error("Error fetching stats:", error);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchStatistics();
    }, [])
  );

  const handleGenerateReport = () => {
      if (Platform.OS === 'web' && isPdfReady) {
          const { jsPDF } = (window as any).jspdf;
          const doc = new jsPDF();
          const date = new Date().toLocaleDateString();
          const time = new Date().toLocaleTimeString();

          doc.setFontSize(22);
          doc.setTextColor(245, 158, 11); 
          doc.text("Cliftunes Analysis Report", 20, 20);
          
          doc.setFontSize(10);
          doc.setTextColor(100);
          doc.text(`Generated on: ${date} at ${time}`, 20, 30);

          doc.setLineWidth(0.5);
          doc.line(20, 35, 190, 35);

          let y = 50;
          doc.setFontSize(16);
          doc.setTextColor(0);
          doc.text("Financial Overview", 20, y);
          
          y += 10;
          doc.setFontSize(12);
          doc.text(`Total Revenue: PHP ${stats.totalRevenue.toLocaleString()}`, 20, y);
          y += 8;
          doc.text(`Completed Orders: ${stats.completedOrders}`, 20, y);
          y += 8;
          doc.text(`Total Orders: ${stats.totalOrders}`, 20, y);

          y += 20;
          doc.setFontSize(16);
          doc.text("Operations & Inventory", 20, y);
          
          y += 10;
          doc.setFontSize(12);
          doc.text(`Total Products: ${stats.totalProducts}`, 20, y);
          y += 8;
          doc.text(`Total Stock: ${stats.totalStock} units`, 20, y);
          y += 8;
          doc.setTextColor(220, 38, 38); // Red for low stock alert
          doc.text(`Lowest Stock: "${stats.lowestStockProduct}" (${stats.lowestStockCount})`, 20, y);
          doc.setTextColor(0); // Reset color
          y += 8;
          doc.text(`Highest Stock: "${stats.highestStockProduct}" (${stats.highestStockCount})`, 20, y);
          y += 8;
          doc.text(`Pending Shipments: ${stats.pendingOrders}`, 20, y);

          y += 20;
          doc.setFontSize(16);
          doc.text("Customer Insights", 20, y);
          
          y += 10;
          doc.setFontSize(12);
          doc.text(`Total Customers: ${stats.totalCustomers}`, 20, y);
          y += 8;
          doc.text(`Total Reviews: ${stats.totalReviews}`, 20, y);
          y += 8;
          doc.text(`Avg Rating: ${stats.avgRating.toFixed(1)} / 5.0`, 20, y);
          y += 8;
          doc.text(`Most Reviewed: "${stats.topReviewedProduct}"`, 20, y);
          y += 8;
          doc.text(`Highest Rated: "${stats.highestRatedProduct}"`, 20, y);

          doc.setFontSize(10);
          doc.setTextColor(150);
          doc.text("Confidential - Internal Use Only", 105, 280, { align: 'center' });

          doc.save(`Cliftunes_Report_${date.replace(/\//g, '-')}.pdf`);
      } else {
          Alert.alert("Not Ready", "PDF Generator is initializing or not supported on this platform.");
      }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.replace('/login');
  };

  const handleMenuPress = (item: any) => {
    if (item.route) {
        router.push(item.route as any); 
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

      {/* MAIN CONTENT */}
      <View className="flex-1 h-full">
        
        <View className="bg-white h-16 border-b border-gray-200 flex-row items-center justify-between px-6 shadow-sm">
           <View className="flex-row items-center">
              {!isDesktop && (
                  <TouchableOpacity onPress={() => setIsSidebarOpen(true)} className="mr-4">
                      <Feather name="menu" size={24} color="#374151" />
                  </TouchableOpacity>
              )}
              <Text className="text-xl font-bold text-gray-800">Reports & Analytics</Text>
           </View>
           
           <TouchableOpacity 
               onPress={handleGenerateReport}
               disabled={!isPdfReady}
               className={`${isPdfReady ? 'bg-indigo-600 hover:bg-indigo-700' : 'bg-gray-400'} px-4 py-2 rounded-lg flex-row items-center shadow-md transition-colors`}
           >
               {isPdfReady ? (
                   <Feather name="download" size={18} color="white" style={{marginRight: 8}} />
               ) : (
                   <ActivityIndicator size="small" color="white" style={{marginRight: 8}} />
               )}
               <Text className="text-white font-bold">
                   {isPdfReady ? "Download PDF" : "Loading PDF..."}
               </Text>
           </TouchableOpacity>
        </View>

        <ScrollView className="flex-1 p-6" contentContainerStyle={{ paddingBottom: 50 }}>
            {loading ? (
                <ActivityIndicator size="large" color="#F59E0B" className="mt-20" />
            ) : (
                <View>
                    {/* FINANCIALS */}
                    <Text className="text-lg font-bold text-gray-800 mb-4">Financial Overview</Text>
                    <View className="flex-row flex-wrap gap-6 mb-8">
                        <View className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm flex-1 min-w-[300px]">
                            <View className="flex-row items-center mb-2">
                                <View className="p-2 bg-green-100 rounded-lg mr-3"><Feather name="dollar-sign" size={20} color="#059669" /></View>
                                <Text className="text-gray-500 font-medium uppercase text-xs tracking-wider">Total Revenue</Text>
                            </View>
                            <Text className="text-4xl font-extrabold text-gray-900">₱{stats.totalRevenue.toLocaleString()}</Text>
                        </View>
                        
                        <View className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm flex-1 min-w-[300px]">
                            <View className="flex-row items-center mb-2">
                                <View className="p-2 bg-blue-100 rounded-lg mr-3"><Feather name="shopping-cart" size={20} color="#2563EB" /></View>
                                <Text className="text-gray-500 font-medium uppercase text-xs tracking-wider">Total Orders</Text>
                            </View>
                            <Text className="text-4xl font-extrabold text-gray-900">{stats.totalOrders}</Text>
                            <Text className="text-xs text-gray-400 mt-1">{stats.completedOrders} Completed • {stats.pendingOrders} Pending</Text>
                        </View>
                    </View>

                    {/* OPERATIONS & INVENTORY */}
                    <Text className="text-lg font-bold text-gray-800 mb-4">Operations & Inventory</Text>
                    <View className="flex-row flex-wrap gap-6 mb-8">
                        <View className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm flex-1 min-w-[300px]">
                            <View className="flex-row items-center mb-4">
                                <View className="p-2 bg-purple-100 rounded-lg mr-3"><Feather name="package" size={20} color="#7C3AED" /></View>
                                <Text className="text-gray-500 font-medium uppercase text-xs tracking-wider">Inventory Health</Text>
                            </View>
                            
                            <View className="space-y-3">
                                <View className="flex-row justify-between border-b border-gray-50 pb-2">
                                    <Text className="text-gray-600 text-sm">Total Stock</Text>
                                    <Text className="font-bold text-gray-900">{stats.totalStock.toLocaleString()}</Text>
                                </View>
                                <View className="flex-row justify-between border-b border-gray-50 pb-2">
                                    <Text className="text-gray-600 text-sm">Lowest Stock Item</Text>
                                    <Text className="font-bold text-red-600 text-right max-w-[150px]" numberOfLines={1}>{stats.lowestStockProduct} ({stats.lowestStockCount})</Text>
                                </View>
                                <View className="flex-row justify-between">
                                    <Text className="text-gray-600 text-sm">Highest Stock Item</Text>
                                    <Text className="font-bold text-green-600 text-right max-w-[150px]" numberOfLines={1}>{stats.highestStockProduct} ({stats.highestStockCount})</Text>
                                </View>
                            </View>
                        </View>

                        <View className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm flex-1 min-w-[200px] justify-center">
                             <Text className="text-gray-500 text-xs font-bold uppercase mb-2">Pending Shipments</Text>
                             <Text className="text-4xl font-bold text-orange-600">{stats.pendingOrders}</Text>
                             <Text className="text-xs text-gray-400 mt-1">Requires Action</Text>
                        </View>
                    </View>

                    {/* CUSTOMER INSIGHTS */}
                    <Text className="text-lg font-bold text-gray-800 mb-4">Customer Insights</Text>
                    <View className="flex-row flex-wrap gap-6 mb-8">
                         <View className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm flex-1 min-w-[300px]">
                             <View className="flex-row items-center mb-4">
                                <View className="p-2 bg-yellow-100 rounded-lg mr-3"><Feather name="star" size={20} color="#F59E0B" /></View>
                                <Text className="text-gray-500 font-medium uppercase text-xs tracking-wider">Product Performance</Text>
                            </View>
                            
                            <View className="space-y-3">
                                <View className="flex-row justify-between border-b border-gray-50 pb-2">
                                    <Text className="text-gray-600 text-sm">Avg. Rating</Text>
                                    <Text className="font-bold text-gray-900">{stats.avgRating.toFixed(1)} / 5.0</Text>
                                </View>
                                <View className="flex-row justify-between border-b border-gray-50 pb-2">
                                    <Text className="text-gray-600 text-sm">Most Reviewed</Text>
                                    <Text className="font-bold text-blue-600 text-right max-w-[150px]" numberOfLines={1}>{stats.topReviewedProduct}</Text>
                                </View>
                                <View className="flex-row justify-between">
                                    <Text className="text-gray-600 text-sm">Highest Rated</Text>
                                    <Text className="font-bold text-green-600 text-right max-w-[150px]" numberOfLines={1}>{stats.highestRatedProduct}</Text>
                                </View>
                            </View>
                        </View>
                        
                        <View className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm flex-1 min-w-[200px] justify-center">
                             <Text className="text-gray-500 text-xs font-bold uppercase mb-2">Total Customers</Text>
                             <Text className="text-4xl font-bold text-gray-900">{stats.totalCustomers}</Text>
                        </View>
                    </View>
                </View>
            )}
        </ScrollView>
      </View>
    </View>
  );
}