import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { TOKEN_KEY } from './api';

const API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://10.140.239.234:8081/api/v1';

const apiClient = axios.create({
  baseURL: API_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add token to requests
apiClient.interceptors.request.use(async (config) => {
  try {
    const token =
      Platform.OS === 'web'
        ? await AsyncStorage.getItem(TOKEN_KEY)
        : await SecureStore.getItemAsync(TOKEN_KEY);
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  } catch (error) {
    console.error('Token retrieval error:', error);
  }
  return config;
});

// Handle errors
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Handle unauthorized
      console.error('Unauthorized - clearing tokens');
    }
    return Promise.reject(error);
  },
);

// ─── Send OTP ───────────────────────────────────────────────────────────
export const sendOtp = async (data: { phone: string }) => {
  try {
    const response = await apiClient.post('/auth/send-otp', data);
    return response.data;
  } catch (error: any) {
    const message = error.response?.data?.message || error.message || 'Failed to send OTP';
    console.error('Send OTP Error:', message);
    throw new Error(message);
  }
};

// ─── Verify OTP ──────────────────────────────────────────────────────────
export const verifyOtp = async (data: { phone: string; otp: string }) => {
  try {
    const response = await apiClient.post('/auth/verify-otp', data);
    return response.data;
  } catch (error: any) {
    const message = error.response?.data?.message || error.message || 'Failed to verify OTP';
    console.error('Verify OTP Error:', message);
    throw new Error(message);
  }
};

// ─── Register ────────────────────────────────────────────────────────────
export const register = async (data: any) => {
  try {
    const response = await apiClient.post('/auth/register', data);
    return response.data;
  } catch (error: any) {
    const message = error.response?.data?.message || error.message || 'Registration failed';
    console.error('Register Error:', message);
    throw new Error(message);
  }
};

// ─── Login ───────────────────────────────────────────────────────────────
export const login = async (data: { phone: string; otp: string }) => {
  try {
    const response = await apiClient.post('/auth/verify-otp', data);
    return response.data;
  } catch (error: any) {
    const message = error.response?.data?.message || error.message || 'Login failed';
    console.error('Login Error:', message);
    throw new Error(message);
  }
};

// ─── Logout ──────────────────────────────────────────────────────────────
export const logout = async () => {
  try {
    if (Platform.OS === 'web') {
      await AsyncStorage.removeItem('token');
    } else {
      await SecureStore.deleteItemAsync('accessToken');
    }
    return { success: true };
  } catch (error) {
    console.error('Logout Error:', error);
    throw error;
  }
};

// ─── Get Profile ─────────────────────────────────────────────────────────
export const getProfile = async () => {
  try {
    const response = await apiClient.get('/auth/profile');
    return response.data;
  } catch (error: any) {
    const message = error.response?.data?.message || error.message || 'Failed to get profile';
    console.error('Get Profile Error:', message);
    throw new Error(message);
  }
};

// ─── Update Profile ──────────────────────────────────────────────────────
export const updateProfile = async (data: any) => {
  try {
    const response = await apiClient.put('/auth/profile', data);
    return response.data;
  } catch (error: any) {
    const message = error.response?.data?.message || error.message || 'Failed to update profile';
    console.error('Update Profile Error:', message);
    throw new Error(message);
  }
};

export default apiClient;
