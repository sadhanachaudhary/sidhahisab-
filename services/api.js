// src/services/api.ts
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import { router } from "expo-router";
import { Alert } from 'react-native';
import authService from './authService';
import { clearSelectedTenant } from './TenantService';

const api = axios.create({
  baseURL: 'https://crossbiz-api.apexpath.com/',   // <-- keep or swap to service-api.ominibiz.com if needed
  timeout: 10000,
  headers: {
    accept: '*/*',
  },
});

// ---------- Request interceptor: attach token + log ----------
api.interceptors.request.use(async (config) => {
  const token = await AsyncStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  // Redact sensitive headers in logs
  const { Authorization, ...restHeaders } = (config.headers || {});

  // NOTE: FormData can’t be stringified. Try to print a preview when possible.
  let dataPreview = config.data;
  if (typeof FormData !== 'undefined' && config.data instanceof FormData) {
    const fd = {};
    // @ts-ignore iterate formdata
    for (const [k, v] of config.data.entries()) {
      fd[k] = typeof v === 'object' ? '[object]' : v;
    }
    dataPreview = fd;
  }

  console.log(
    '↗️ [API REQUEST]',
    JSON.stringify(
      {
        method: config.method,
        url: `${config.baseURL?.replace(/\/$/, '')}${config.url}`,
        headers: restHeaders,
        data: dataPreview,
      },
      null,
      2
    )
  );
  return config;
});

let isLoggingOut = false;

// ---------- Response interceptor: log + 401 handling ----------
api.interceptors.response.use(
  (response) => {
    console.log(
      '↙️ [API RESPONSE]',
      JSON.stringify(
        {
          url: response.config.url,
          status: response.status,
          data: response.data,
        },
        null,
        2
      )
    );
    return response;
  },
  async (error) => {
    // Log error payloads
    console.log(
      '⛔ [API ERROR]',
      JSON.stringify(
        {
          url: error.config?.url,
          status: error.response?.status,
          data: error.response?.data,
          message: error.message,
        },
        null,
        2
      )
    );

    if (error.response && error.response.status === 401) {
      if (isLoggingOut) return Promise.reject(error);
      isLoggingOut = true;

      const isLogoutRequest = error.config?.url?.includes('/auth-service/api/Auth/logout');

      try {
        if (!isLogoutRequest) {
          // Attempt server-side logout, ignore failure if token is already invalid
          await authService.logout().catch(() => { });
        }
      } catch (logoutErr) {
        console.error("Server logout failed:", logoutErr);
      } finally {
        // Always clean up local state and redirect to login
        await AsyncStorage.removeItem("token");
        await AsyncStorage.removeItem("refreshToken");
        await clearSelectedTenant();
        isLoggingOut = false;
        router.replace("/auth/loginwithemail");
      }
    }
    return Promise.reject(error);
  }
);

export default api;
