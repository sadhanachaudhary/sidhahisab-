import { CustomersProvider } from '@/context/CustomersContext';
import { OrdersProvider } from '@/context/OrdersContext';
import { ProductsProvider } from '@/context/ProductsContext';
import { ProfileProvider } from '@/context/ProfileContext';
import { useColorScheme } from '@/hooks/useColorScheme';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { useFonts } from 'expo-font';
import { Redirect, Stack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import 'react-native-reanimated';

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const router = useRouter();
  const [fontsLoaded] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
  });
  const [checkingLogin, setCheckingLogin] = useState(true);
  useEffect(() => {
    const checkLoginStatus = async () => {
      try {
        const token = await AsyncStorage.getItem('token');
        if (token) {
          return <Redirect href="/(tabs)/home" />;
        } else {
          return <Redirect href="/auth/loginwithemail" />;
        }
      } catch (e) {
        console.error("Failed to check login status", e);
      } finally {
        setCheckingLogin(false);
      }
    };
    checkLoginStatus();
  }, []);
  // While checking or fonts are loading, show spinner
  if (!fontsLoaded || checkingLogin) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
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

    </ThemeProvider>
  );


}
