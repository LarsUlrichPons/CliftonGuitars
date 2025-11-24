import * as Linking from 'expo-linking';
import { Stack, router } from "expo-router";
import { useEffect, useRef } from 'react';
import { Animated } from 'react-native';
import GlobalBackHandler from '../components/globalBackHandler'; 
import { supabase } from '../lib/supabase';
import './globals.css';

export default function RootLayout() {
  return <AnimatedStack />;
}

function AnimatedStack() {
  const fadeAnim = useRef(new Animated.Value(1)).current;
 
  useEffect(() => {
    // --- A. LISTENER FOR SUPABASE EVENTS ---
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        router.replace("/NewPassword");
      }
    });

    // --- B. MANUAL URL CHECK (The Fix) ---
    const handleDeepLink = async (url: string | null) => {
      if (!url) return;

      if (url.includes('access_token') || url.includes('type=recovery')) {
        console.log("Recovery Link Detected:", url);

        const extractParam = (param: string) => {
          const regex = new RegExp(`[?&#]${param}=([^&]+)`);
          const match = url.match(regex);
          return match ? match[1] : null;
        };

        const accessToken = extractParam('access_token');
        const refreshToken = extractParam('refresh_token');

        if (accessToken && refreshToken) {
          console.log("Tokens found Logging in...");
          
          const { error } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });

          if (!error) {
            console.log("Session set successfully. Navigating...");

            if (url.includes('Admin_Login') || url.includes('Admin_login')) {
                console.log("-> Admin Login");
                router.replace("/Admin_Login");
            } 
            else if (url.includes('type=recovery')) {
                console.log("-> Password Reset");
                router.replace("/NewPassword");
            } 
            else {
                console.log("-> Standard Login/Home");
                router.replace("/login"); 
            }
          } else {
            console.error("Failed to set session:", error.message);
          }
        }
      }
    };

    Linking.getInitialURL().then((url) => {
        handleDeepLink(url);
    });

    const linkingListener = Linking.addEventListener('url', (event) => {
        handleDeepLink(event.url);
    });

    return () => {
      subscription.unsubscribe();
      linkingListener.remove();
    };
  }, []);

  return (
    <Animated.View style={{ flex: 1, opacity: fadeAnim }}>
      <Stack 
        initialRouteName="splashart"
        screenOptions={{
          animation: 'fade',
          animationDuration: 300,
        }}
      >
        {/* ALL YOUR SCREENS - KEEP EXACTLY AS IS */}
        <Stack.Screen name="splashart" options={{ headerShown: false, animation: 'fade', animationDuration: 500 }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false, animation: 'fade', animationDuration:5000 }} />
        <Stack.Screen name="products" options={{ headerShown: false, animation: 'none' }} />
        <Stack.Screen name="login" options={{ headerShown: false, animation: 'fade', animationDuration: 5000 }} />
        <Stack.Screen name="User_Setup" options={{ headerShown: false, animation: 'fade', animationDuration: 5000 }} />
        <Stack.Screen name="signup" options={{ headerShown: false, animation: 'fade', animationDuration: 5000 }} />
        <Stack.Screen name="index" options={{ headerShown: false, animation: 'fade' }} />
        <Stack.Screen name="Admin_DashBoard" options={{ headerShown: false, animation: 'fade', animationDuration: 5000 }} />
        <Stack.Screen name="Admin_Products" options={{ headerShown: false, animation: 'fade', animationDuration: 5000 }} />
        <Stack.Screen name="Admin_Login" options={{ headerShown: false, animation: 'fade', animationDuration: 5000 }} />
        <Stack.Screen name="Admin_Messages" options={{ headerShown: false, animation: 'fade', animationDuration: 5000 }} />
        <Stack.Screen name="Admin_Customers" options={{ headerShown: false, animation: 'fade', animationDuration: 5000 }} />
        <Stack.Screen name="products_detail" options={{ headerShown: false, animation: 'slide_from_bottom', animationDuration: 350 }} />
        <Stack.Screen name="Checkout" options={{ headerShown: false, animation: 'slide_from_bottom' }} />
        <Stack.Screen name="PaymentGcash" options={{ headerShown: false, animation: 'slide_from_bottom' }} />
        <Stack.Screen name="Address" options={{ headerShown: false, animation: 'ios_from_right' }} />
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
        <Stack.Screen name="ForgotPassword" options={{ headerShown: false, animation: 'fade', animationDuration: 5000 }} />
        <Stack.Screen name="NewPassword" options={{ headerShown: false, animation: 'fade', animationDuration: 5000 }} />
        <Stack.Screen name="modal" options={{ presentation: 'modal', animation: 'fade', animationDuration: 400 }} />
      </Stack>

      {/* JUST ADD THIS ONE LINE - Global back handler will work everywhere in your app */}
      <GlobalBackHandler />
    </Animated.View>
  );
}