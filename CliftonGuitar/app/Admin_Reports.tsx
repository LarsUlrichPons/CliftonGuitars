/// <reference types="nativewind/types" />
import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  useWindowDimensions,
  TextInput,
  Platform,
  StatusBar,
  Alert
} from "react-native";
import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter, Stack } from "expo-router";
import * as Linking from 'expo-linking';
import { supabase } from "../lib/supabase";

// --- Type Definitions ---
type Report = {
  id: number;
  report_type: string;
  file_path: string;
  generated_date: string;
  employees: {
    first_name: string | null;
    last_name: string | null;
  } | null;
};

export default function Admin_Reports() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 1024; 

  // Layout State
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const showSidebar = isDesktop || isSidebarOpen;
  const [activeTab, setActiveTab] = useState('reports');

  // Data State
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  // --- Menu Items (Updated: Finance -> Reports) ---
  const menuItems = [
    { id: 'dashboard', name: 'Dashboard', icon: 'grid', route: '/Admin_DashBoard' },
    { id: 'messages', name: 'Messages', icon: 'message-square', route: '/Admin_Messages' },
    { id: 'products', name: 'Products', icon: 'package', route: '/Admin_Products' },
    { id: 'orders', name: 'Orders', icon: 'shopping-cart', route: '/Admin_Orders' },
    { id: 'customers', name: 'Customers', icon: 'users', route: '/Admin_Customers' },
    { id: 'reports', name: 'Reports', icon: 'file-text', route: '/Admin_Reports' },
  ];

  // --- Fetch Reports ---
  const fetchReports = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('reports')
        .select(`
            *,
            employees ( first_name, last_name )
        `)
        .order('generated_date', { ascending: false });

      if (error) throw error;
      setReports(data as any); 
    } catch (error) {
      console.error("Error fetching reports:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, []);

  // --- Handle Download ---
  const handleDownload = async (filePath: string) => {
      try {
          // 1. Get Public URL from Supabase Storage
          const { data } = supabase.storage.from('reports').getPublicUrl(filePath);
          
          if (data?.publicUrl) {
              // 2. Open URL in Browser (Triggers download on web)
              const canOpen = await Linking.canOpenURL(data.publicUrl);
              if (canOpen) {
                  await Linking.openURL(data.publicUrl);
              } else {
                  Alert.alert("Error", "Cannot open this file link.");
              }
          } else {
              Alert.alert("Error", "File not found.");
          }
      } catch (error: any) {
          Alert.alert("Download Error", error.message);
      }
  };

  // --- Handlers ---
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

  const filteredReports = reports.filter(r => 
      r.report_type.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (r.employees?.first_name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (r.employees?.last_name || '').toLowerCase().includes(searchQuery.toLowerCase())
  );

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
              <Text className="text-xl font-bold text-gray-800">Reports</Text>
           </View>

           {/* Search Bar */}
           <View className="bg-gray-100 px-4 py-2 rounded-full flex-row items-center border border-gray-200 w-64">
             <Feather name="search" size={18} color="#9CA3AF" style={{marginRight: 8}} />
             <TextInput 
                placeholder="Search reports" 
                value={searchQuery}
                onChangeText={setSearchQuery}
                className="flex-1 text-sm text-gray-700"
                style={webInputStyle}
                placeholderTextColor="#9CA3AF"
             />
           </View>
        </View>

        {/* Reports List */}
        <ScrollView className="flex-1 p-6" contentContainerStyle={{ paddingBottom: 50 }}>
            
            {/* Table Header (Desktop Only) */}
            {isDesktop ? (
                <View className="flex-row px-6 py-3 mb-2 bg-gray-200 rounded-t-lg border-b border-gray-300">
                    <Text className="w-16 font-bold text-gray-600 text-xs uppercase">ID</Text>
                    <Text className="flex-2 font-bold text-gray-600 text-xs uppercase">Report Type</Text>
                    <Text className="flex-1 font-bold text-gray-600 text-xs uppercase">Generated By</Text>
                    <Text className="flex-1 font-bold text-gray-600 text-xs uppercase">Date</Text>
                    <Text className="w-32 font-bold text-gray-600 text-xs uppercase text-center">Action</Text>
                </View>
            ) : null}

            {loading ? (
                <ActivityIndicator size="large" color="#F59E0B" className="mt-20" />
            ) : filteredReports.length === 0 ? (
                <View className="items-center justify-center mt-20 opacity-50">
                    <Feather name="file-text" size={64} color="#9CA3AF" />
                    <Text className="text-gray-500 mt-4 text-lg">No reports found.</Text>
                </View>
            ) : (
                filteredReports.map((report) => (
                <View 
                    key={report.id}
                    className={`bg-white rounded-lg mb-2 border border-gray-200 transition-all hover:shadow-md 
                        ${isDesktop ? 'flex-row items-center px-6 py-4' : 'p-4 flex-col items-start'}
                    `}
                >
                    {/* ID */}
                    <View className={`${isDesktop ? 'w-16' : 'w-full mb-1 flex-row justify-between'}`}>
                         <Text className="text-gray-500 font-bold text-xs">#{report.id}</Text>
                    </View>

                    {/* Report Type */}
                    <View className={`${isDesktop ? 'flex-2' : 'w-full mb-1'}`}>
                        <View className="flex-row items-center">
                            <View className="w-8 h-8 bg-indigo-50 rounded-lg items-center justify-center mr-3">
                                <Feather name="file-text" size={16} color="#4F46E5" />
                            </View>
                            <Text className="font-bold text-gray-900 text-sm">{report.report_type}</Text>
                        </View>
                    </View>

                    {/* Generated By */}
                    <View className={`${isDesktop ? 'flex-1' : 'w-full mb-1 pl-11'}`}>
                        <Text className="text-gray-600 text-sm">
                            {report.employees?.first_name} {report.employees?.last_name}
                        </Text>
                    </View>

                    {/* Date */}
                    <View className={`${isDesktop ? 'flex-1' : 'w-full mb-3 pl-11'}`}>
                        <Text className="text-gray-500 text-xs">
                            {new Date(report.generated_date).toLocaleDateString()} {new Date(report.generated_date).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                        </Text>
                    </View>

                    {/* Action Button */}
                    <View className={`${isDesktop ? 'w-32 items-center' : 'w-full flex-row justify-end border-t border-gray-100 pt-3'}`}>
                        <TouchableOpacity 
                            onPress={() => handleDownload(report.file_path)}
                            className="bg-indigo-600 hover:bg-indigo-700 px-4 py-2 rounded-lg flex-row items-center shadow-sm"
                        >
                            <Feather name="download" size={14} color="white" style={{marginRight: 6}} />
                            <Text className="text-white font-bold text-xs">Download</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            )))}
        </ScrollView>
      </View>
    </View>
  );
}