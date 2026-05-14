import { Stack } from 'expo-router';
import { AlertProvider } from '../lib/AlertContext';

export default function RootLayout() {
  return (
    <AlertProvider>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="Client_side" />
        <Stack.Screen name="Admin_side" />
      </Stack>
    </AlertProvider>
  );
}
