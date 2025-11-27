import { Stack } from "expo-router";
import { useEffect, useRef } from 'react';
import { Animated } from 'react-native';
import GlobalBackHandler from '../components/globalBackHandler'; 
import './globals.css';

export default function RootLayout() {
  return <AnimatedStack />;
}

function AnimatedStack() {
  const fadeAnim = useRef(new Animated.Value(1)).current;

  // We don't need complex Deep Link listeners anymore because
  // the OTP flow happens entirely inside the app without leaving.

  return (
    <Animated.View style={{ flex: 1, opacity: fadeAnim }}>
      <Stack 
        initialRouteName="splashart"
        screenOptions={{
          animation: 'fade',
          animationDuration: 300,
        }}
      >
        {/* --- MAIN SCREENS --- */}
        <Stack.Screen name="splashart" options={{ headerShown: false, animation: 'fade', animationDuration: 500 }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false, animation: 'fade', animationDuration:5000 }} />
        <Stack.Screen name="products" options={{ headerShown: false, animation: 'none' }} />
        <Stack.Screen name="login" options={{ headerShown: false, animation: 'fade', animationDuration: 5000 }} />
        <Stack.Screen name="User_Setup" options={{ headerShown: false, animation: 'fade', animationDuration: 5000 }} />
        <Stack.Screen name="signup" options={{ headerShown: false, animation: 'fade', animationDuration: 5000 }} />
        <Stack.Screen name="index" options={{ headerShown: false, animation: 'fade' }} />
        
        {/* --- ADMIN SCREENS --- */}
        <Stack.Screen name="Admin_DashBoard" options={{ headerShown: false, animation: 'fade', animationDuration: 5000 }} />
        <Stack.Screen name="Admin_Products" options={{ headerShown: false, animation: 'fade', animationDuration: 5000 }} />
        <Stack.Screen name="Admin_Login" options={{ headerShown: false, animation: 'fade', animationDuration: 5000 }} />
        <Stack.Screen name="Admin_Messages" options={{ headerShown: false, animation: 'fade', animationDuration: 5000 }} />
        <Stack.Screen name="Admin_Customers" options={{ headerShown: false, animation: 'fade', animationDuration: 5000 }} />
        
        {/* --- CHECKOUT & DETAILS --- */}
        <Stack.Screen name="products_detail" options={{ headerShown: false, animation: 'slide_from_bottom', animationDuration: 350 }} />
        <Stack.Screen name="Checkout" options={{ headerShown: false, animation: 'slide_from_bottom' }} />
        <Stack.Screen name="PaymentGcash" options={{ headerShown: false, animation: 'slide_from_bottom' }} />
        <Stack.Screen name="Address" options={{ headerShown: false, animation: 'ios_from_right' }} />
        
        {/* --- USER ACCOUNT SCREENS --- */}
        <Stack.Screen name="contactus" options={{ headerShown: false, animation: 'ios_from_right' }} />
        <Stack.Screen name="EditProfile" options={{ headerShown: false, animation: 'ios_from_right' }} />
        <Stack.Screen name="ChangePassword" options={{ headerShown: false, animation: 'none' }} />
        <Stack.Screen name="MyOrders" options={{ headerShown: false, animation: 'slide_from_bottom', animationDuration: 300 }} />
        <Stack.Screen name="OrderDetails" options={{ headerShown: false, animation: 'none' }} />
        <Stack.Screen name="CancelOrder" options={{ headerShown: false, animation: 'none' }} />
        <Stack.Screen name="Return_Refunded" options={{ headerShown: false, animation: 'none' }} />
        <Stack.Screen name="RateProduct" options={{ headerShown: false, animation: 'none' }} />
        <Stack.Screen name="Wishlist" options={{ headerShown: false, animation: 'none' }} />
        <Stack.Screen name="DeliveryInformation" options={{ headerShown: false, animation: 'none' }} />
        <Stack.Screen name="CustomerSupport" options={{ headerShown: false, animation: 'none' }} />
        
        {/* --- AUTH SCREENS --- */}
        {/* ForgotPassword now handles both the email entry AND the code/reset */}
        <Stack.Screen name="ForgotPassword" options={{ headerShown: false, animation: 'fade', animationDuration: 5000 }} />
        
        {/* REMOVED: Stack.Screen name="NewPassword" - This file is deleted/unused now */}

        <Stack.Screen name="modal" options={{ presentation: 'modal', animation: 'fade', animationDuration: 400 }} />
      </Stack>

      <GlobalBackHandler />
    </Animated.View>
  );
}