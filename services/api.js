// src/services/api.ts
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import { router } from "expo-router";
import { Alert } from 'react-native';
import authService from './authService';
import { clearSelectedTenant } from './TenantService';
const api = axios.create({
  baseURL: 'https://crossbiz-api.apexpath.com/',
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 10000, // Set a timeout for requests
  accept: '*/*',
});

api.interceptors.request.use(async (config) => {
  const token = await AsyncStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});



// Response interceptor
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response && error.response.status === 401) {
      // Clear tokens or session

      try {
        // setLoadingLogout(true);
        await authService.logout().catch(() => { }); // ignore server fail, still clear
        await AsyncStorage.removeItem("token");
        await AsyncStorage.removeItem("refreshToken");
        await clearSelectedTenant();
        router.replace("/auth/loginwithemail");
      } catch (error) {
        Alert.alert("Logout Failed", "Something went wrong.");
      } finally {
        // setLoadingLogout(false);
      }

    }
    return Promise.reject(error);
  }
);

export default api;
