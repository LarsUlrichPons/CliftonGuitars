import { Ionicons, MaterialCommunityIcons, Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StatusBar,
  ScrollView,
  Platform,
  Linking,
  Animated,
  Modal, // ⭐️ Added Modal for custom dialog
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

// ⭐️ Import Clipboard for copying
import * as Clipboard from 'expo-clipboard';

const CONTACT_INFO = [
  { 
    label: "Call us", 
    value: "+639455279009",
    icon: "call-outline", 
    library: Ionicons 
  },
  { 
    label: "Email us", 
    value: "cliftonguitars123@gmail.com", 
    icon: "mail-outline", 
    library: Ionicons 
  },
  { 
    label: "Facebook", 
    value: "CliftonGuitars", 
    icon: "logo-facebook", 
    library: Ionicons 
  },
];

const ContactUs = () => {
  const router = useRouter();
  const [showCopyModal, setShowCopyModal] = useState(false);
  const [copiedNumber, setCopiedNumber] = useState('');
  const [modalFadeAnim] = useState(new Animated.Value(0));
  
  const HEADER_TOP_PADDING = Platform.OS === 'android' ? (StatusBar.currentHeight || 50) + 10 : 60;
  
  // ⭐️ Show custom modal for copy confirmation
  const showCopyConfirmation = (number: string) => {
    setCopiedNumber(number);
    setShowCopyModal(true);
    Animated.timing(modalFadeAnim, {
      toValue: 1,
      duration: 300,
      useNativeDriver: true,
    }).start();
  };

  // ⭐️ Hide custom modal
  const hideCopyModal = () => {
    Animated.timing(modalFadeAnim, {
      toValue: 0,
      duration: 200,
      useNativeDriver: true,
    }).start(() => {
      setShowCopyModal(false);
    });
  };

  // ⭐️ UPDATED: Function to handle actions - Call us now copies to clipboard with custom modal
  const handleAction = async (label: string, value: string) => {
    let url = '';

    switch (label) {
      case "Call us":
        //  COPY TO CLIPBOARD with custom modal
        await Clipboard.setStringAsync(value);
        showCopyConfirmation(value);
        return; // Return early since we don't need to open any URL
        
      case "Email us":
        url = `mailto:cliftonguitars123@gmail.com`;
        break;
      case "Facebook":
        url = `https://web.facebook.com/CliftonGuitars`;
        break;
      default:
        return;
    }

    try {
        const supported = await Linking.canOpenURL(url);

        if (supported) {
            await Linking.openURL(url);
        } else if (label === "Facebook") {
            await Linking.openURL(`https://www.facebook.com/${value}`);
        } else {
            alert(`Cannot open link for ${label}.`);
        }
    } catch (error) {
        console.error("Failed to open URL:", error);
        alert(`An error occurred while trying to open ${label}.`);
    }
  };

  // ⭐️ Custom Copy Confirmation Modal Component
  const CopyConfirmationModal = () => (
    <Modal
      visible={showCopyModal}
      transparent
      animationType="none"
      onRequestClose={hideCopyModal}
    >
      <View className="flex-1 justify-center items-center bg-black/50">
        <Animated.View 
          style={{ 
            opacity: modalFadeAnim,
            transform: [{
              scale: modalFadeAnim.interpolate({
                inputRange: [0, 1],
                outputRange: [0.8, 1],
              })
            }]
          }}
          className="bg-white rounded-2xl p-6 mx-4 w-80 shadow-lg"
        >
          <View className="items-center mb-4">
            <View className="w-12 h-12 bg-green-100 rounded-full items-center justify-center mb-3">
              <Feather name="phone-call" size={24} color="#10B981" />
            </View>
            <Text className="text-xl font-bold text-gray-800 text-center">
              Phone Number Copied!
            </Text>
          </View>

          <View className="items-center mb-6">
            <Text className="text-base text-gray-600 text-center leading-6">
              Phone number has been copied to your clipboard.{'\n\n'}
              <Text className="font-semibold text-green-600">{copiedNumber}</Text>
            </Text>
          </View>

          <TouchableOpacity
            onPress={hideCopyModal}
            className="bg-green-500 py-3 rounded-xl"
          >
            <Text className="text-white text-center font-bold text-base">
              OK
            </Text>
          </TouchableOpacity>
        </Animated.View>
      </View>
    </Modal>
  );

  const ContactLink = ({ label, value, icon, library: IconComponent }: any) => (
    <TouchableOpacity
      className="flex-row items-center justify-between bg-white px-4 py-4 border-b border-gray-100 last:border-b-0"
      onPress={() => handleAction(label, value)}
    >
      <View className="flex-row items-center">
        <View className="p-2 mr-4 rounded-full bg-gray-100">
            <IconComponent name={icon} size={24} color="#1A1A1A" />
        </View>
        <View>
            <Text className="text-base font-semibold text-black">{label}</Text>
            <Text className="text-sm text-gray-600">{value}</Text>
        </View>
      </View>
      <Feather name="chevron-right" size={20} color="#9ca3af" />
    </TouchableOpacity>
  );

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
            <MaterialCommunityIcons name="chevron-left" size={24} color="#1a1a1a" />
          </TouchableOpacity>
          <Text className="text-xl font-bold text-black">Contact Us</Text>
        </View>
        
        <ScrollView className="flex-1 pt-4">
          
          {/* === Main Contact Card === */}
          <View className="bg-white mx-4 p-4 rounded-xl shadow-md border border-gray-100 overflow-hidden">
            <Text className="text-2xl font-bold text-gray-800 mb-2">Get in Touch</Text>
            <Text className="text-xs text-gray-600 mb-6">
              Dont hesitate to contact us whether you have a suggestion for improvement, a complaint to discuss, or an issue to solve.
            </Text>

            {/* Contact Links */}
            {CONTACT_INFO.map((item, index) => (
                <ContactLink
                    key={index}
                    label={item.label}
                    value={item.value}
                    icon={item.icon}
                    library={item.library}
                />
            ))}
            
            {/* Customer Support Hours */}
            <View className="mt-6">
                <Text className="text-sm font-semibold text-black mb-1">Customer Support Hours</Text>
                <Text className="text-sm text-red-600 font-bold">
                    Mon-Sat: 8AM-6PM | Sun: Closed
                </Text>
            </View>

            {/* ⭐️ REMOVED: The tip box has been removed */}

          </View>
          
          <View className="h-20" /> 
        </ScrollView>
        
      </View>

      {/* ⭐️ Custom Copy Confirmation Modal */}
      <CopyConfirmationModal />
    </SafeAreaView>
  );
};

export default ContactUs;