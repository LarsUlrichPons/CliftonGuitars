import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StatusBar,
  TextInput,
  ScrollView,
  Platform,
  ActivityIndicator,
  Alert,
  Keyboard
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../lib/supabase';

const Address = () => {
  const router = useRouter();
  
  // State for input fields
  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [addressLine, setAddressLine] = useState('');
  
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Dynamic top padding for consistent header height
  const HEADER_TOP_PADDING = Platform.OS === 'android' ? (StatusBar.currentHeight || 50) + 10 : 60;
  
  // Form validation
  const isFormValid = fullName.trim() !== '' && phoneNumber.length > 9 && addressLine.trim() !== '';

  // 1. Fetch Data on Load
  useEffect(() => {
    const fetchAddress = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        const { data, error } = await supabase
          .from('customers')
          .select('first_name, last_name, contact_num, address')
          .eq('user_id', user.id)
          .single();

        if (error) throw error;

        if (data) {
          // Combine First & Last name for the single input
          const combinedName = `${data.first_name || ''} ${data.last_name || ''}`.trim();
          setFullName(combinedName);
          setPhoneNumber(data.contact_num || '');
          setAddressLine(data.address || '');
        }
      } catch (error) {
        console.log('Error fetching address:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchAddress();
  }, []);

  // 2. Save Data
  const handleConfirmAddress = async () => {
    if (!isFormValid) {
      Alert.alert('Error', 'Please fill in all required address details.');
      return;
    }

    Keyboard.dismiss();
    setSaving(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("No user logged in");

      // Split Full Name back into First/Last (Basic logic: First word is first name, rest is last)
      const nameParts = fullName.trim().split(' ');
      const firstName = nameParts[0];
      const lastName = nameParts.slice(1).join(' ') || ''; 

      const { error } = await supabase
        .from('customers')
        .update({
          first_name: firstName,
          last_name: lastName,
          contact_num: phoneNumber,
          address: addressLine
        })
        .eq('user_id', user.id);

      if (error) throw error;

      Alert.alert("Success", "Address updated successfully!", [
        { text: "OK", onPress: () => router.back() }
      ]);

    } catch (error: any) {
      Alert.alert("Error", error.message || "Failed to update address.");
    } finally {
      setSaving(false);
    }
  };
  
  if (loading) {
    return (
      <View className="flex-1 justify-center items-center bg-white">
        <ActivityIndicator size="large" color="#000" />
      </View>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-white">
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
      <View className="flex-1 bg-gray-200">
        
        {/* === HEADER === */}
        <View 
          style={{ paddingTop: HEADER_TOP_PADDING }} 
          className="flex-row items-center justify-start bg-white px-4 py-4 border-b border-gray-200 shadow-md"
        >
          <TouchableOpacity
            onPress={() => router.back()}
            className="p-2 mr-3"
          >
            <MaterialCommunityIcons name="chevron-left" size={30} color="#1a1a1a" />
          </TouchableOpacity>
          <Text className="text-xl font-bold text-black">Edit Address</Text>
        </View>
        
        <ScrollView className="flex-1 pt-4" keyboardShouldPersistTaps="handled">
          
          {/* === ADDRESS FORM === */}
          <View className="bg-white mx-4 p-4 rounded-xl shadow-md border border-gray-100">
            <Text className="text-xl font-bold text-gray-800 mb-4">Address Details</Text>
            
            {/* Full Name Input */}
            <View className="mb-4 border-b border-gray-300 pb-2">
              <Text className="text-xs text-gray-500 mb-1">Full Name</Text>
              <TextInput
                className="text-base text-black h-10"
                placeholder="e.g. John Doe"
                placeholderTextColor="#A0A0A0"
                value={fullName}
                onChangeText={setFullName}
              />
            </View>

            {/* Phone Number Input */}
            <View className="mb-4 border-b border-gray-300 pb-2">
              <Text className="text-xs text-gray-500 mb-1">Phone Number</Text>
              <TextInput
                className="text-base text-black h-10"
                placeholder="e.g. 09171234567"
                placeholderTextColor="#A0A0A0"
                keyboardType="phone-pad"
                value={phoneNumber}
                onChangeText={setPhoneNumber}
              />
            </View>

            {/* Address Details Input */}
            <View className="mb-4 border-b border-gray-300 pb-2">
              <Text className="text-xs text-gray-500 mb-1">Delivery Address</Text>
              <TextInput
                className="text-base text-black h-20"
                placeholder="House No, Street Name, Barangay, City, Zip Code"
                placeholderTextColor="#A0A0A0"
                multiline={true}
                textAlignVertical="top"
                value={addressLine}
                onChangeText={setAddressLine}
              />
            </View>
          </View>
          
          <View className="h-20" />
        </ScrollView>
        
        {/* === CONFIRM BUTTON === */}
        <View className="absolute inset-x-0 bottom-0 bg-white p-4 border-t border-gray-200">
          <TouchableOpacity
            onPress={handleConfirmAddress}
            disabled={!isFormValid || saving}
            className={`p-4 rounded-xl items-center ${isFormValid ? 'bg-black' : 'bg-gray-400'}`}
          >
            {saving ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
                <Text className="text-white text-lg font-bold">Confirm Address</Text>
            )}
          </TouchableOpacity>
        </View>

      </View>
    </SafeAreaView>
  );
};

export default Address;