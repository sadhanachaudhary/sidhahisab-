// src/services/logoutHelper.ts
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from "expo-router";
import { Alert } from 'react-native';
import authService from './authService';
import { clearSelectedTenant } from './TenantService';

export async function forceLogout() {
  try {
    // Try server logout, ignore failures
    await authService.logout().catch(() => {});
    // Clear tokens & tenant
    await AsyncStorage.removeItem("token");
    await AsyncStorage.removeItem("refreshToken");
    await clearSelectedTenant();

    // Navigate to login
    router.replace("/auth/loginwithemail");
  } catch (err) {
    Alert.alert("Logout Failed", "Something went wrong.");
  }
}
