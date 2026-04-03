import { CustomersProvider } from '@/context/CustomersContext';
import { OrdersProvider } from '@/context/OrdersContext';
import { ProductsProvider } from '@/context/ProductsContext';
import { ProfileProvider } from '@/context/ProfileContext';
import { useColorScheme } from '@/hooks/useColorScheme';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { TenantProvider } from '@/context/TenantContext';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import { Stack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import 'react-native-reanimated';

// Prevent the splash screen from auto-hiding before asset loading is complete.
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const router = useRouter();
  const [fontsLoaded] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
  });
  const [appIsReady, setAppIsReady] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState<boolean | null>(null);

  useEffect(() => {
    async function prepare() {
      try {
        const token = await AsyncStorage.getItem('token');
        setIsLoggedIn(!!token);
        // Add a small artificial delay only if you find it necessary for stability
        // await new Promise(resolve => setTimeout(resolve, 500));
      } catch (e) {
        console.warn(e);
        setIsLoggedIn(false);
      } finally {
        if (fontsLoaded) {
          setAppIsReady(true);
        }
      }
    }
    prepare();
  }, [fontsLoaded]);

  useEffect(() => {
    // Only hide splash screen once everything is ready
    if (appIsReady && isLoggedIn !== null) {
      SplashScreen.hideAsync();
    }
  }, [appIsReady, isLoggedIn]);

  if (!appIsReady || isLoggedIn === null) {
    return null; // Keep splash screen visible
  }

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <TenantProvider>
        <CustomersProvider>
          <ProductsProvider>
            <OrdersProvider>
              <ProfileProvider>
                <StatusBar style="auto" />
              <Stack screenOptions={{
                // @ts-ignore
                headerBackTitleVisible: false,
                headerBackTitle: ''
              }}>
                <Stack.Screen name="index" options={{ headerShown: false }} />
                <Stack.Screen name="auth" options={{ headerShown: false }} />
                <Stack.Screen name="(tabs)" options={{ headerShown: false, title: '', headerBackTitle: '' }} />
                <Stack.Screen name="others" options={{ headerShown: false }} />
                <Stack.Screen name="partners" options={{ headerShown: true }} />
                <Stack.Screen name="AddCustomerFormScreen" options={{ headerShown: true, title: 'Add Customer' }} />
                <Stack.Screen name="AddProductFormScreen" options={{ headerShown: true, title: 'Add Product' }} />
                <Stack.Screen name="CreateOrderFormScreen" options={{ headerShown: true, title: 'Create Order' }} />
                <Stack.Screen name="NewPurchageOrderFormScreen" options={{ headerShown: true, title: 'New Purchase Order' }} />
                <Stack.Screen name="EditProfileScreen" options={{ headerShown: true, title: 'Edit Profile' }} />
                <Stack.Screen name="CustomerDetails" options={{ headerShown: true, title: 'Customer Details' }} />
                <Stack.Screen name="+not-found" />
              </Stack>
            </ProfileProvider>
          </OrdersProvider>
        </ProductsProvider>
      </CustomersProvider>
    </TenantProvider>
  </ThemeProvider>
);


}
