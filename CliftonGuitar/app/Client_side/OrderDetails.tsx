import { MaterialCommunityIcons, Feather, Ionicons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StatusBar,
  ScrollView,
  Platform,
  Image,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../../lib/supabase';

// --- STATUS CONFIGURATION ---
const STATUS_CONFIG: { [key: string]: { bannerColor: string; bannerText: string } } = {
  'To Pay': { bannerColor: 'bg-gray-500', bannerText: 'Order Placed' },
  'To Ship': { bannerColor: 'bg-blue-600', bannerText: 'Preparing to Ship' },
  'To Receive': { bannerColor: 'bg-orange-500', bannerText: 'Parcel is out for delivery' },
  'Completed': { bannerColor: 'bg-green-600', bannerText: 'Delivered Successfully' },
  'Cancelled': { bannerColor: 'bg-red-500', bannerText: 'Order Cancelled' },
  'Return/Refunded': { bannerColor: 'bg-red-800', bannerText: 'Return/Refund Processed' },
};

export default function OrderDetails() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const orderId = params.id as string; 
  
  const [order, setOrder] = useState<any>(null);
  const [customer, setCustomer] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const HEADER_TOP_PADDING = Platform.OS === 'android' ? (StatusBar.currentHeight || 50) + 10 : 60;

  // 1. Fetch Order Data
  useEffect(() => {
    const fetchOrderData = async () => {
      if (!orderId) return;
      
      try {
        // A. Fetch Order + Items + Shipments Info (Corrected Column Name)
        const { data: orderData, error: orderError } = await supabase
          .from('orders')
          .select(`
            *,
            shipments (
              tracking_number,  
              courier       
            ),
            order_items (
              quantity,
              price_at_purchase,
              products (
                product_name,
                image_url
              )
            )
          `)
          .eq('id', parseInt(orderId))
          .single();

        if (orderError) throw orderError;
        setOrder(orderData);

        // B. Fetch Customer Contact Info
        const { data: userData, error: userError } = await supabase
          .from('customers')
          .select('first_name, last_name, contact_num')
          .eq('user_id', orderData.user_id)
          .single();
          
        if (!userError) setCustomer(userData);

      } catch (err: any) {
        console.error("Error fetching details:", err);
        Alert.alert("Error", "Could not load order details.");
      } finally {
        setLoading(false);
      }
    };

    fetchOrderData();
  }, [orderId]);

  const handleBack = () => router.back();

  if (loading) {
    return (
      <View className="flex-1 justify-center items-center bg-white">
        <ActivityIndicator size="large" color="#2E2F2A" />
      </View>
    );
  }

  if (!order) return null;

  // Data Prep
  const status = order.status || 'To Pay';
  const config = STATUS_CONFIG[status] || STATUS_CONFIG['To Pay'];
  
  // Extract Shipment Info safely (Supabase might return array or object based on relationship)
  const shipmentInfo = Array.isArray(order.shipments) ? order.shipments[0] : order.shipments;
  
  // Math
  const subtotal = order.order_items.reduce((sum: number, item: any) => sum + (item.price_at_purchase * item.quantity), 0);
  const shippingFee = Math.max(0, order.total_amount - subtotal);
  
  // Dates
  const orderDate = new Date(order.created_at).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  
  // Received Date (Using updated_at if status is completed)
  const receivedDate = order.updated_at 
    ? new Date(order.updated_at).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) 
    : orderDate; // Fallback if updated_at is missing

  // Estimated delivery
  const etaDate = new Date(order.created_at);
  etaDate.setDate(etaDate.getDate() + 3);
  const etaString = etaDate.toLocaleDateString('en-US', { month: 'long', day: 'numeric' });

  return (
    <SafeAreaView className="flex-1 bg-white">
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
      <View className="flex-1 bg-[#D9D9D9]">
        
        {/* === HEADER === */}
        <View 
          style={{ paddingTop: HEADER_TOP_PADDING }} 
          className="flex-row items-center justify-start bg-white px-4 py-4 border-b border-gray-200" 
        >
          <TouchableOpacity onPress={handleBack} className="p-2 mr-3">
            <MaterialCommunityIcons name="chevron-left" size={30} color="#1a1a1a" /> 
          </TouchableOpacity>
          <Text className="text-xl font-bold text-black">Order Details</Text>
        </View>
        
        <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
          
          {/* === STATUS BANNER === */}
          <View className="mx-5 mt-4">
            <View className={`w-full ${config.bannerColor} py-5 rounded-t-xl`}>
              <Text className="text-lg font-bold text-white text-center">{config.bannerText}</Text>
            </View>
          </View>
          
          {/* === Delivery Information === */}
          <View className="mx-5">
            <View className="bg-white p-5">
              <View className="flex-1 pr-4">
                <Text className="text-lg font-bold text-gray-900 mb-4">Delivery Information</Text>
                
                <View className="space-y-2">
                  <Text className="text-base text-gray-700">
                    <Text className="font-semibold">Order ID:</Text> #{order.id}
                  </Text>
                  
                  <View className="mt-1">
                    <Text className="font-semibold text-base text-gray-800">Address:</Text>
                    {customer && (
                      <Text className="text-sm text-gray-600 font-bold mb-1">
                        {customer.first_name} {customer.last_name} | {customer.contact_num}
                      </Text>
                    )}
                    <Text className="text-sm text-gray-600 leading-5">
                      {order.shipping_address}
                    </Text>
                  </View>

                  {/* Date Logic */}
                  <Text className="text-base text-gray-700 mt-2">
                    <Text className="font-semibold">
                      {status === 'Completed' ? 'Date Received:' : 'Estimated Arrival:'}
                    </Text> {status === 'Completed' ? receivedDate : `${etaString} - (Approx)`}
                  </Text>
                </View>

                {/* --- NEW: Shipment Details Section (Tracking & Courier) --- */}
                {shipmentInfo && (shipmentInfo.tracking_number || shipmentInfo.courier) && (
                  <View className="mt-4 pt-4 border-t border-gray-100 border-dashed">
                    <Text className="font-semibold text-base text-gray-900 mb-3">Shipping Details</Text>
                    
                    {shipmentInfo.courier && (
                      <View className="flex-row items-center mb-2">
                        
                        <Text className="text-gray-600 ml-2 text-sm">
                          <Text className="font-medium text-gray-800">Courier: </Text>
                          {shipmentInfo.courier}
                        </Text>
                      </View>
                    )}

                    {shipmentInfo.tracking_number && (
                      <View className="flex-row items-center">
                      
                        <Text className="text-gray-600 ml-2 text-sm">
                          <Text className="font-medium text-gray-800">Tracking #: </Text>
                          {shipmentInfo.tracking_number}
                        </Text>
                      </View>
                    )}
                  </View>
                )}

              </View>
            </View>
          </View>

          {/* === Payment Info === */}
          <View className="mx-5">
            <View className="bg-white p-5 border-t border-gray-200">
              <Text className="text-lg font-bold text-gray-900 mb-4">Payment Info</Text>
              <View className="space-y-2">
                <Text className="text-base text-gray-700">
                  <Text className="font-semibold">Method:</Text> {order.payment_method}
                </Text>
                <Text className="text-base text-gray-700">
                  <Text className="font-semibold">Date Placed:</Text> {orderDate}
                </Text>
              </View>
            </View>
          </View>

          {/* === Product Items List === */}
          <View className="mx-5">
            <View className="bg-white p-5 border-t border-gray-200">
              <Text className="text-lg font-bold text-gray-900 mb-4">Items</Text>
              
              {order.order_items.map((item: any, index: number) => (
                <View key={index} className="flex-row items-center justify-between mb-4 last:mb-0">
                    <View className="flex-row items-center flex-1">
                        <Image
                            source={{ uri: item.products?.image_url || 'https://via.placeholder.com/100' }}
                            className="w-16 h-16 rounded mr-4 bg-gray-100"
                            resizeMode="cover"
                        />
                        <View className="flex-1 mr-2">
                            <Text className="text-base font-semibold text-black mb-1" numberOfLines={2}>
                                {item.products?.product_name}
                            </Text>
                            <Text className="text-sm text-gray-500">x{item.quantity}</Text>
                        </View>
                    </View>
                    <View className="items-end">
                        <Text className="text-base font-bold text-red-600">
                            ₱{(item.price_at_purchase * item.quantity).toLocaleString('en-PH')}
                        </Text>
                    </View>
                </View>
              ))}
            </View>
          </View>

          {/* === Order Totals === */}
          <View className="mx-5">
            <View className="bg-white p-5 border-t border-gray-200 rounded-b-xl">
              <View className="space-y-3">
                <View className="flex-row justify-between">
                  <Text className="text-base text-gray-600">Product Subtotal:</Text>
                  <Text className="text-base text-gray-800">₱{subtotal.toLocaleString('en-PH')}</Text>
                </View>
                <View className="flex-row justify-between">
                  <Text className="text-base text-gray-600">Shipping Subtotal:</Text>
                  <Text className="text-base text-gray-800">₱{shippingFee.toLocaleString('en-PH')}</Text>
                </View>
                <View className="flex-row justify-between pt-3 mt-2 border-t border-gray-300">
                  <Text className="text-lg font-bold text-black">Order Total:</Text>
                  <Text className="text-lg font-bold text-red-600">₱{order.total_amount.toLocaleString('en-PH')}</Text>
                </View>
              </View>
            </View>
          </View>

          <View className="h-8" /> 
        </ScrollView>
        
      </View>
    </SafeAreaView>
  );
}