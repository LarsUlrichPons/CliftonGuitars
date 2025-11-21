import { Feather } from '@expo/vector-icons';
import { usePathname, useRouter, useSegments } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, BackHandler, Modal, Platform, Text, ToastAndroid, TouchableOpacity, View } from 'react-native';

const exitModalRef = {
  show: () => {},
  hide: () => {},
};

export const showGlobalExitModal = () => {
  exitModalRef.show();
};

export const hideGlobalExitModal = () => {
  exitModalRef.hide();
};

const GlobalBackHandler = () => {
  const router = useRouter();
  const segments = useSegments();
  const pathname = usePathname();
  const backPressRef = useRef(0);
  const [showExitModal, setShowExitModal] = useState(false);
  const [fadeAnim] = useState(new Animated.Value(0));

  const isInApp = segments[0] === '(tabs)' || segments[0] === 'User_Setup';

  // ✅ Connect the ref to component functions
  useEffect(() => {
    exitModalRef.show = () => {
      setShowExitModal(true);
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }).start();
    };

    exitModalRef.hide = () => {
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }).start(() => {
        setShowExitModal(false);
        backPressRef.current = 0; // Reset counter
      });
    };
  }, [fadeAnim]);

  useEffect(() => {
    if (!isInApp) return;

    const onBackPress = () => {
      // First, try normal back navigation
      if (router.canGoBack()) {
        router.back(); // Allow normal back navigation
        return true;
      }

      // If can't go back (on root screen), then show exit behavior
      const now = Date.now();

      if (backPressRef.current && now - backPressRef.current < 2000) {
        // Second back press - show exit modal
        exitModalRef.show();
        return true;
      } else {
        // First back press - show toast
        backPressRef.current = now;
        if (Platform.OS === 'android') {
          ToastAndroid.show('Press back again to exit app', ToastAndroid.SHORT);
        }
        return true;
      }
    };

    const backHandler = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => backHandler.remove();
  }, [isInApp, router]);

  const handleExitApp = () => {
    // Exit the app
    BackHandler.exitApp();
  };

  const hideExitModal = () => {
    exitModalRef.hide();
  };

  const confirmExit = () => {
    hideExitModal();
    handleExitApp();
  };

  // Don't render anything if not in app
  if (!isInApp) return null;

  return (
    <Modal
      visible={showExitModal}
      transparent
      animationType="none"
      onRequestClose={hideExitModal}
    >
      <View className="flex-1 justify-center items-center bg-black/50">
        <Animated.View 
          style={{ 
            opacity: fadeAnim,
            transform: [{
              scale: fadeAnim.interpolate({
                inputRange: [0, 1],
                outputRange: [0.8, 1],
              })
            }]
          }}
          className="bg-white rounded-2xl p-6 mx-4 w-80 shadow-lg"
        >
          <View className="items-center mb-4">
            <View className="w-12 h-12 bg-yellow-100 rounded-full items-center justify-center mb-3">
              <Feather name="power" size={24} color="#F59E0B" />
            </View>
            <Text className="text-xl font-bold text-gray-800 text-center">
              Exit App?
            </Text>
          </View>

          <View className="items-center mb-6">
            <Text className="text-base text-gray-600 text-center leading-6">
              Are you sure you want to exit the application?
            </Text>
          </View>

          <View className="flex-row space-x-3 gap-4">
            <TouchableOpacity
              onPress={hideExitModal}
              className="flex-1 bg-gray-300 py-3 rounded-xl"
            >
              <Text className="text-gray-800 text-center font-bold text-base">
                Cancel
              </Text>
            </TouchableOpacity>
            
            <TouchableOpacity
              onPress={confirmExit}
              className="flex-1 bg-red-500 py-3 rounded-xl"
            >
              <Text className="text-white text-center font-bold text-base">
                Exit
              </Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
};

export default GlobalBackHandler;