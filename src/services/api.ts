/**
 * services/api.ts
 *
 * Single unified API client for KrushiMitra.
 * - One base URL from EXPO_PUBLIC_API_URL
 * - Token stored/read from SecureStore under key 'authToken'
 * - All method signatures consistent: sendOtp({ phone }), verifyOtp({ phone, otp })
 * - All AppContext data-fetching methods present (getCrops, getOffers, etc.)
 */

import axios, { AxiosInstance, AxiosError, AxiosRequestConfig } from 'axios';
import axiosRetry from 'axios-retry';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { cachedFetch } from './apiCache';
import { executeWithOfflineQueue } from './OfflineQueue';

// ─── Config ───────────────────────────────────────────────────────────────────
// Set EXPO_PUBLIC_API_URL in your .env file, e.g.:
const BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? 'https://krushimitra-5ohn.onrender.com/api/v1';

/** Single canonical key for auth token storage. */
export const TOKEN_KEY = 'authToken';
/** Refresh token storage key. */
export const REFRESH_TOKEN_KEY = 'refreshToken';
/** CSRF token storage key. */
export const CSRF_TOKEN_KEY = 'csrfToken';
let csrfToken: string | null = null;

export const setCsrfToken = (token: string | null) => {
  csrfToken = token;
};

// ─── Token helpers ────────────────────────────────────────────────────────────
/** Store token — SecureStore on device, AsyncStorage on web. */

export const storeToken = async (key: string, value: any): Promise<void> => {
  // If value is missing, don't attempt to store it
  if (value === undefined || value === null) {
    console.warn(`[API] Attempted to store null/undefined for key: ${key}`);
    return;
  }

  let stringValue = typeof value === 'string' ? value : JSON.stringify(value);

  if (Platform.OS === 'web') {
    await AsyncStorage.setItem(key, stringValue);
  } else {
    await SecureStore.setItemAsync(key, stringValue);
  }
};
/** Retrieve token — SecureStore on device, AsyncStorage on web. */
export const getToken = async (key: string): Promise<string | null> => {
  try {
    if (Platform.OS === 'web') {
      return AsyncStorage.getItem(key);
    }
    return SecureStore.getItemAsync(key);
  } catch {
    return null;
  }
};

/** Delete token. */
export const deleteToken = async (key: string): Promise<void> => {
  if (Platform.OS === 'web') {
    await AsyncStorage.removeItem(key);
  } else {
    await SecureStore.deleteItemAsync(key);
  }
};

// ─── Axios instance ────────────────────────────────────────────────────────────
const client: AxiosInstance = axios.create({
  baseURL: BASE_URL,
  timeout: 30_000,
  headers: { 'Content-Type': 'application/json' },
});

// Configure exponential backoff retry — only 2 retries (was 5, which flooded the server)
axiosRetry(client, {
  retries: 2,
  retryDelay: axiosRetry.exponentialDelay,
  retryCondition: (error) => {
    // Only retry on genuine network errors or server-side 5xx — NOT on 4xx client errors
    if (error.response?.status && error.response.status < 500) return false;
    return (
      axiosRetry.isNetworkOrIdempotentRequestError(error) ||
      (error.response?.status ? error.response.status >= 500 : false)
    );
  },
});

// ─── In-flight deduplication ──────────────────────────────────────────────────
// Prevents duplicate parallel GET requests for the same URL (e.g., fetchData calling
// getWeather, getCrops etc. while a previous call is already in-flight)
const inFlightRequests = new Map<string, Promise<any>>();

// Request interceptor — attach token automatically
client.interceptors.request.use(
  async (config) => {
    const token = await getToken(TOKEN_KEY);
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    if (csrfToken && config.headers) {
      config.headers['X-CSRF-Token'] = csrfToken;
    }
    if (__DEV__) {
      console.log(`[API] ${config.method?.toUpperCase()} ${config.url}`);
    }
    return config;
  },
  (error) => Promise.reject(error),
);

/**
 * Deduplicated GET wrapper — if an identical GET request is already in-flight,
 * returns the same Promise instead of firing a second network call.
 */
export const deduplicatedGet = <T = any>(
  url: string,
  params?: Record<string, unknown>,
): Promise<T> => {
  const key = `${url}?${JSON.stringify(params ?? {})}`;
  if (inFlightRequests.has(key)) {
    return inFlightRequests.get(key)!;
  }
  const req = client
    .get<T>(url, { params })
    .then((r) => (r as any).data)
    .finally(() => inFlightRequests.delete(key));
  inFlightRequests.set(key, req);
  return req;
};

// Response interceptor — handle 401 with refresh-token rotation
let isRefreshing = false;
let failedQueue: { resolve: (v: string) => void; reject: (e: unknown) => void }[] = [];
let logoutListeners: (() => void)[] = [];

export const addLogoutListener = (listener: () => void) => {
  logoutListeners.push(listener);
};

export const setLogoutListener = (listener: () => void) => {
  // Maintain backward compatibility but add to list
  logoutListeners.push(listener);
};

const triggerLogoutListeners = () => {
  logoutListeners.forEach((l) => l());
};

const processQueue = (error: unknown, token: string | null = null) => {
  failedQueue.forEach((p) => (error ? p.reject(error) : p.resolve(token!)));
  failedQueue = [];
};

client.interceptors.response.use(
  (res) => res,
  async (error: AxiosError) => {
    const originalRequest = error.config as AxiosRequestConfig & { _retry?: boolean };

    if (error.response?.status === 401 && !originalRequest._retry) {
      // Don't intercept auth endpoints or logout/refresh calls to avoid infinite loops
      if (
        originalRequest.url?.includes('/auth/logout') ||
        originalRequest.url?.includes('/auth/refresh-token') ||
        originalRequest.url?.includes('/auth/login-password') ||
        originalRequest.url?.includes('/auth/verify-otp') ||
        originalRequest.url?.includes('/auth/register') ||
        originalRequest.url?.includes('/auth/send-otp')
      ) {
        return Promise.reject(error);
      }

      const refreshToken = await getToken(REFRESH_TOKEN_KEY);

      // If no refresh token, don't attempt rotation, just reject original error
      if (!refreshToken) {
        triggerLogoutListeners();
        return Promise.reject(error);
      }

      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then((token) => {
          if (originalRequest.headers) originalRequest.headers.Authorization = `Bearer ${token}`;
          return client(originalRequest);
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const { data } = await axios.post(`${BASE_URL}/auth/refresh-token`, { refreshToken });
        const { accessToken: newToken, refreshToken: newRefresh } = data.data;

        if (typeof newToken === 'string') {
          await storeToken(TOKEN_KEY, newToken);
        }

        if (typeof newRefresh === 'string') {
          await storeToken(REFRESH_TOKEN_KEY, newRefresh);
        }

        processQueue(null, newToken);
        if (originalRequest.headers) originalRequest.headers.Authorization = `Bearer ${newToken}`;
        return client(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        // Clear tokens — user must log in again
        await deleteToken(TOKEN_KEY);
        await deleteToken(REFRESH_TOKEN_KEY);
        triggerLogoutListeners();
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    if (error.response?.status === 503 && (error.response?.data as any)?.isMaintenance) {
      // Platform is in maintenance mode
      const maintenanceData = {
        message: (error.response.data as any).maintenanceMessage || (error.response.data as any).error,
        until: (error.response.data as any).maintenanceUntil,
      };
      
      const { navigate } = require('../navigation/navigationRef');
      navigate('Maintenance', maintenanceData);
      
      return Promise.reject({
        ...error,
        isMaintenance: true,
        maintenanceData,
      });
    }
    return Promise.reject(error);
  },
);

// ─── Error normaliser ─────────────────────────────────────────────────────────
export interface ApiError {
  message: string;
  statusCode: number;
  success: false;
}

export const handleError = (error: unknown): ApiError => {
  if (axios.isAxiosError(error)) {
    // Check for validation errors array from backend
    const errors = error.response?.data?.errors;
    const firstErrorMessage = Array.isArray(errors) && errors.length > 0 ? errors[0].message : null;

    return {
      success: false,
      message:
        firstErrorMessage ||
        error.response?.data?.message ||
        error.response?.data?.error ||
        error.message ||
        'Network error. Please check your connection.',
      statusCode: error.response?.status ?? 0,
    };
  }
  return { success: false, message: String(error), statusCode: 0 };
};

// ─── Auth ─────────────────────────────────────────────────────────────────────
// Accepts { phone } object — matches both LoginScreen and RegisterScreen usage
export const checkUser = (data: { phone: string }) =>
  client.post('/auth/check-user', data).then((r) => r.data);

export const checkAvailability = (data: { phone?: string; email?: string }) =>
  client.post('/auth/check-availability', data).then((r) => r.data);

export const sendOtp = (data: { phone: string }) =>
  client.post('/auth/send-otp', data).then((r) => r.data);

export const verifyOtp = (data: { phone: string; otp: string; fcmToken?: string }) =>
  client.post('/auth/verify-otp', data).then((r) => r.data);

export const verifyPin = (data: string | { pin: string; type?: string }) => {
  const body = typeof data === 'string' ? { pin: data } : data;
  return client.post('/auth/verify-pin', body).then((r) => r.data);
};

export const sendEmailOtp = (data: { email: string }) =>
  client.post('/auth/send-email-otp', data).then((r) => r.data);

export const verifyEmailOtp = (data: { email: string; otp: string }) =>
  client.post('/auth/verify-email-otp', data).then((r) => r.data);

export const login = verifyOtp;

export const register = (data: Record<string, unknown>) =>
  client.post('/auth/register', data).then((r) => r.data);

export const loginWithPassword = (data: {
  identifier: string;
  password: string;
  fcmToken?: string;
}) => client.post('/auth/login-password', data).then((r) => r.data);

export const updateLoginPreference = (data: {
  preferredLoginMethod: 'otp' | 'password';
  password?: string;
}) => client.patch('/auth/login-preference', data).then((r) => r.data);

export const googleAuth = (data: { idToken: string }) =>
  client.post('/auth/google', data).then((r) => r.data);

export const initiateAadhaarVerification = (aadhaarNumber: string, phoneNumber?: string) =>
  client.post('/auth/verify-aadhaar/initiate', { aadhaarNumber, phoneNumber }).then((r) => r.data);

export const completeAadhaarVerification = (data: { referenceId: string; otp: string }) =>
  client.post('/auth/verify-aadhaar/complete', data).then((r) => r.data);

export const verifyGST = (gstNumber: string) =>
  client.post('/auth/verify-gst', { gstNumber }).then((r) => r.data);

export const verifyBankDetails = (data: {
  accountNumber: string;
  ifscCode: string;
  accountHolderName?: string;
}) => client.post('/auth/verify-bank', data).then((r) => r.data);

export const refreshTokenApi = (data: { refreshToken: string }) =>
  client.post('/auth/refresh-token', data).then((r) => r.data);

export const logout = async () => {
  try {
    const token = await getToken(TOKEN_KEY);
    if (token) {
      await client.post('/auth/logout');
    }
  } finally {
    // Always clear local storage on logout regardless of server response
    await deleteToken(TOKEN_KEY);
    await deleteToken(REFRESH_TOKEN_KEY);
    await deleteToken(CSRF_TOKEN_KEY);
    csrfToken = null;
  }
};

export const getProfile = () => deduplicatedGet('/auth/profile');

export const updateProfile = (data: FormData | Record<string, unknown>) =>
  client
    .put('/auth/profile', data, {
      headers: data instanceof FormData ? { 'Content-Type': 'multipart/form-data' } : {},
    })
    .then((r) => r.data);

// ─── Crops ────────────────────────────────────────────────────────────────────
export const getCrops = (params?: Record<string, unknown>) =>
  deduplicatedGet('/crops', params);

export const getMyCrops = (params?: Record<string, unknown>) =>
  deduplicatedGet('/crops/farmer/my-listings', params);

export const getFarmerAnalytics = () => deduplicatedGet('/crops/farmer/analytics');

export const getCropDetail = (id: string) => deduplicatedGet(`/crops/${id}`);

export const predictCropPrice = (data: {
  cropName: string;
  quality?: string;
  currentMandiPrice?: number;
  description?: string;
}) => client.post('/crops/predict-price', data).then((r) => r.data);

export const addCrop = (data: FormData | Record<string, unknown>) =>
  client
    .post('/crops', data, {
      headers: data instanceof FormData ? { 'Content-Type': 'multipart/form-data' } : {},
    })
    .then((r) => r.data);

export const updateCrop = (id: string, data: FormData | Record<string, unknown>) =>
  client
    .put(`/crops/${id}`, data, {
      headers: data instanceof FormData ? { 'Content-Type': 'multipart/form-data' } : {},
    })
    .then((r) => r.data);

export const deleteCrop = (id: string) => client.delete(`/crops/${id}`).then((r) => r.data);

// ─── Offers ───────────────────────────────────────────────────────────────────
export const getOffers = (params?: Record<string, unknown>) =>
  deduplicatedGet('/offers', params);

// import { addToSyncQueue } from './OfflineQueue'; // Moved to dynamic require in createOffer to fix require cycle

export const createOffer = async (data: {
  cropId: string;
  quantity: number;
  pricePerKg: number;
  deliveryLocation?: string;
  deliveryServiceType?: 'local' | 'village_to_city' | 'intercity_porter';
  deliveryDate?: string;
  paymentTerms?: string;
  message?: string;
}) => {
  try {
    const res = await client.post('/offers', data);
    return res.data;
  } catch (error: any) {
    if (error.message === 'Network Error' || String(error).includes('Network error')) {
      const { addToSyncQueue } = require('./OfflineQueue');
      await addToSyncQueue({
        url: '/offers',
        method: 'POST',
        data,
      });
      return { success: true, message: 'Saved offline. Will sync when online.', offline: true };
    }
    throw error;
  }
};

export const acceptOffer = (id: string) => client.post(`/offers/${id}/accept`).then((r) => r.data);

export const finalizeOffer = (id: string, paymentMethod: 'advance') =>
  client.post(`/offers/${id}/finalize`, { paymentMethod }).then((r) => r.data);

export const rejectOffer = (id: string) => client.post(`/offers/${id}/reject`).then((r) => r.data);

export const counterOffer = (id: string, data: { pricePerKg: number; message?: string }) =>
  client.post(`/offers/${id}/counter`, data).then((r) => r.data);

export const cancelOffer = (id: string) => client.post(`/offers/${id}/cancel`).then((r) => r.data);

// ─── Contracts ────────────────────────────────────────────────────────────────
export const getContracts = (params?: Record<string, unknown>) =>
  deduplicatedGet('/contracts', params);

export const getContractById = (id: string) => deduplicatedGet(`/contracts/${id}`);

export const initiatePayment = (contractId: string) =>
  client.post('/payments/create-intent', { contractId }).then((r) => r.data);

export const getPaymentHistory = (params?: { page?: number; limit?: number; status?: string }) =>
  deduplicatedGet('/payments/history', params);

/** Verifies a Stripe Payment Intent after frontend confirmation */
export const confirmPayment = (data: { paymentIntentId: string; contractId: string }) =>
  client.post('/payments/verify', data).then((r) => r.data);
export const releasePayment = (id: string) =>
  client.post(`/payments/${id}/release`).then((r) => r.data);

export const raiseDispute = (id: string, reason: string) =>
  client.post(`/contracts/${id}/dispute`, { reason }).then((r) => r.data);

export const trackDelivery = (id: string) =>
  deduplicatedGet(`/contracts/${id}/delivery/track`);

export const updateContractLocation = (
  id: string,
  data: { lat: number; lng: number; address?: string },
) => client.patch(`/contracts/${id}/delivery/location`, data).then((r) => r.data);

export const updateDriverLocation = (data: {
  latitude: number;
  longitude: number;
  heading?: number;
  speed?: number;
}) => client.patch('/logistics/location', data).then((r) => r.data);

export const toggleLikeContract = (id: string) =>
  client.post(`/contracts/${id}/like`).then((r) => r.data);


export const sendContractEmail = (id: string, data?: any) =>
  client.post(`/contracts/${id}/email`, data).then((r) => r.data);

export const getTransportQuote = (id: string) =>
  client.post(`/contracts/${id}/transport/quote`).then((r) => r.data);

// ─── Chats ────────────────────────────────────────────────────────────────────
export const getChats = () => deduplicatedGet('/chats');

export const getConversations = (params?: Record<string, unknown>) =>
  deduplicatedGet('/chats/conversations', params);

export const getMessages = (conversationId: string, params?: Record<string, unknown>) =>
  deduplicatedGet(`/chats/conversations/${conversationId}/messages`, params);

export const deleteMessage = (messageId: string, mode: 'everyone' | 'me' = 'everyone') =>
  client.delete(`/chats/messages/${messageId}?mode=${mode}`).then((r) => r.data);

export const editMessage = (messageId: string, data: { content: string }) =>
  client.put(`/chats/messages/${messageId}`, data).then((r) => r.data);

export const getPresence = (userIds: string) =>
  deduplicatedGet(`/chats/presence?userIds=${userIds}`);

export const generateAgoraToken = (data: { channelName: string; uid?: number; role?: string }) =>
  client.post('/chats/call/token', data).then((r) => r.data);

export const startChat = (otherUserId: string) =>
  client.post('/chats/start', { otherUserId }).then((r) => r.data);

export const getChatContext = (conversationId: string) =>
  deduplicatedGet(`/chats/${conversationId}/context`);

// ─── Notifications ────────────────────────────────────────────────────────────
export const getNotifications = (params?: Record<string, unknown>) =>
  deduplicatedGet('/notifications', params);

export const markNotificationRead = (id: string) =>
  client.patch(`/notifications/${id}/read`).then((r) => r.data);

export const markAllNotificationsRead = () =>
  client.patch('/notifications/read-all').then((r) => r.data);

export const deleteNotification = (id: string) =>
  client.delete(`/notifications/${id}`).then((r) => r.data);

// ─── Mandi Prices ─────────────────────────────────────────────────────────────
export const getMandiPrices = (params?: Record<string, unknown>) =>
  deduplicatedGet('/mandi/prices', params);

export const getMandiTrends = (params: { crop: string; state?: string; days?: number }) =>
  deduplicatedGet('/mandi/trends', params);

export const getAIPrediction = (data: {
  cropName: string;
  qualityGrade?: string;
  location?: string;
}) => client.post('/mandi/recommendation', data).then((r) => r.data);

// ─── Weather ──────────────────────────────────────────────────────────────────
export const getWeather = (lat: number, lng: number) =>
  deduplicatedGet('/weather', { lat, lng });

export const getWeatherByCity = (city: string) =>
  deduplicatedGet(`/weather/city/${encodeURIComponent(city)}`);

// ─── Reviews ──────────────────────────────────────────────────────────────────
export const createReview = (data: Record<string, unknown>) =>
  executeWithOfflineQueue('/reviews', 'POST', data);

export const getUserReviews = (userId: string, params?: Record<string, unknown>) =>
  client.get(`/reviews/user/${userId}`, { params }).then((r) => r.data);

// ─── Admin ────────────────────────────────────────────────────────────────────
export const getAdminDashboard = () => client.get('/admin/dashboard').then((r) => r.data);

export const getAdminPayouts = (params?: Record<string, unknown>) =>
  client.get('/admin/payouts', { params }).then((r) => r.data);

export const updateAdminPayout = (
  payoutId: string,
  data: { status: string; referenceNumber?: string; notes?: string },
) => client.patch(`/admin/payouts/${payoutId}`, data).then((r) => r.data);

export const getAdminUsers = (params?: Record<string, string>) =>
  client.get('/admin/users', { params }).then((r) => r.data);

export const verifyUser = (userId: string, data: { action: 'approve' | 'reject'; note?: string }) =>
  client.patch(`/admin/users/${userId}/verify`, data).then((r) => r.data);

export const sendAdminBroadcast = (data: { title: string; body: string; role?: string }) =>
  client.post('/admin/broadcast', data).then((r) => r.data);

export const getAdminActivity = (params?: Record<string, unknown>) =>
  client.get('/admin/activity', { params }).then((r) => r.data);

export const getAdminDisputes = (params?: Record<string, unknown>) =>
  client.get('/admin/disputes', { params }).then((r) => r.data);

export const resolveDispute = (
  contractId: string,
  data: { resolution: string; action: 'release_payment' | 'refund'; refundAmount?: number },
) => client.patch(`/admin/contracts/${contractId}/dispute/resolve`, data).then((r) => r.data);
export const getAdminRevenue = () => client.get('/admin/analytics/revenue').then((r) => r.data);
// ─── Default export ───────────────────────────────────────────────────────────

// Named client for custom calls
export { client };

// ─── Farm Expenses ────────────────────────────────────────────────────────────
export const getExpenses = (params?: Record<string, unknown>) =>
  cachedFetch(`expenses:${JSON.stringify(params ?? {})}`, () => deduplicatedGet('/expenses', params), { ttl: 5 * 60 * 1000 });
export const createExpense = (data: Record<string, unknown>) =>
  executeWithOfflineQueue('/expenses', 'POST', data);
export const updateExpense = (id: string, data: Record<string, unknown>) =>
  client.put(`/expenses/${id}`, data).then((r) => r.data);
export const deleteExpense = (id: string) =>
  client.delete(`/expenses/${id}`).then((r) => r.data);
export const getExpenseSummary = () =>
  cachedFetch('expenses:summary', () => deduplicatedGet('/expenses/summary'), { ttl: 5 * 60 * 1000 });

// ─── Price Alerts ─────────────────────────────────────────────────────────────
export const getPriceAlerts = () =>
  cachedFetch('priceAlerts', () => deduplicatedGet('/price-alerts'), { ttl: 5 * 60 * 1000 });
export const createPriceAlert = (data: Record<string, unknown>) =>
  executeWithOfflineQueue('/price-alerts', 'POST', data);
export const deletePriceAlert = (id: string) =>
  client.delete(`/price-alerts/${id}`).then((r) => r.data);
export const togglePriceAlert = (id: string) =>
  client.patch(`/price-alerts/${id}/toggle`).then((r) => r.data);

// ─── Favourites ───────────────────────────────────────────────────────────────
export const getFavouriteFarmers = () =>
  cachedFetch('favourites', () => deduplicatedGet('/community/favourites'), { ttl: 10 * 60 * 1000 });
export const toggleFavouriteFarmer = (farmerId: string) =>
  client.post(`/community/favourites/${farmerId}`).then((r) => r.data);
export const checkFavouriteFarmer = (farmerId: string) =>
  deduplicatedGet(`/community/favourites/${farmerId}/check`);

// ─── Forum ────────────────────────────────────────────────────────────────────
export const getForumPosts = (params?: Record<string, unknown>) =>
  cachedFetch(`forum:${JSON.stringify(params ?? {})}`, () => deduplicatedGet('/community/forum', params), { ttl: 3 * 60 * 1000 });
export const getForumPost = (id: string) =>
  deduplicatedGet(`/community/forum/${id}`);
export const createForumPost = (data: Record<string, unknown>) =>
  executeWithOfflineQueue('/community/forum', 'POST', data);
export const addForumComment = (postId: string, data: Record<string, unknown>) =>
  executeWithOfflineQueue(`/community/forum/${postId}/comments`, 'POST', data);
export const voteForumPost = (postId: string, type: 'up' | 'down') =>
  client.post(`/community/forum/${postId}/vote`, { type }).then((r) => r.data);
export const deleteForumPost = (postId: string) =>
  client.delete(`/community/forum/${postId}`).then((r) => r.data);

// ─── KYC ─────────────────────────────────────────────────────────────────────
export const getKycStatus = () =>
  cachedFetch('kycStatus', () => deduplicatedGet('/community/kyc/status'), { ttl: 15 * 60 * 1000 });

// ─── Dispute Chatbot ──────────────────────────────────────────────────────────
export const sendDisputeBotMessage = (data: { message: string; context?: Record<string, unknown> }) =>
  client.post('/community/dispute-bot/message', data).then((r) => r.data);

// ─── Earnings Dashboard ───────────────────────────────────────────────────────
export const getEarningsDashboard = () =>
  cachedFetch('earningsSummary', () => deduplicatedGet('/payouts/summary'), { ttl: 5 * 60 * 1000 });
export const getEarningsHistory = (params?: Record<string, unknown>) =>
  deduplicatedGet('/payments/history', params);
export const requestPayout = (data: { amount: number; paymentId?: string; notes?: string }) =>
  client.post('/payouts/request', data).then((r) => r.data);

// --- Admin - Transport Management ---
export const getTransports = async (params?: Record<string, unknown>) => {
  try {
    const { data } = await client.get('/admin/transports', { params });
    return data;
  } catch (err) {
    throw handleError(err);
  }
};

export const createTransport = async (transportData: any) => {
  try {
    const { data } = await client.post('/admin/transports', transportData);
    return data;
  } catch (err) {
    throw handleError(err);
  }
};

export const updateTransport = async (id: string, transportData: any) => {
  try {
    const { data } = await client.patch(`/admin/transports/${id}`, transportData);
    return data;
  } catch (err) {
    throw handleError(err);
  }
};

export const deleteTransport = async (id: string) => {
  try {
    const { data } = await client.delete(`/admin/transports/${id}`);
    return data;
  } catch (err) {
    throw handleError(err);
  }
};

export const setContractTransport = async (contractId: string, transportId: string) => {
  try {
    const { data } = await client.patch(`/admin/contracts/${contractId}/transport`, {
      transportId,
    });
    return data;
  } catch (err) {
    throw handleError(err);
  }
};

const api = {
  client,
  handleError,
  storeToken,
  getToken,
  deleteToken,
  sendOtp,
  sendEmailOtp,
  verifyOtp,
  verifyPin,
  verifyEmailOtp,
  login,
  register,
  googleAuth,
  refreshTokenApi,
  logout,
  getProfile,
  updateProfile,
  getCrops,
  getMyCrops,
  getFarmerAnalytics,
  getCropDetail,
  predictCropPrice,
  addCrop,
  updateCrop,
  deleteCrop,
  getOffers,
  createOffer,
  acceptOffer,
  finalizeOffer,
  rejectOffer,
  counterOffer,
  cancelOffer,
  getContracts,
  getContractById,
  getPaymentHistory,
  initiatePayment,
  confirmPayment,
  releasePayment,
  raiseDispute,
  trackDelivery,
  updateContractLocation,
  updateDriverLocation,
  toggleLikeContract,
  sendContractEmail,
  getTransportQuote,
  getChats,
  getConversations,
  getMessages,
  deleteMessage,
  editMessage,
  getPresence,
  generateAgoraToken,
  startChat,
  getChatContext,
  checkUser,
  checkAvailability,
  loginWithPassword,
  updateLoginPreference,
  toggleReaction: (id: string, emoji: string) =>
    client.post(`/chats/messages/${id}/reaction`, { emoji }).then((r) => r.data),
  getChatAdmin: () => client.get('/chats/help').then((r) => r.data),
  markConversationAsRead: (conversationId: string) =>
    client.post(`/chats/conversations/${conversationId}/read`).then((r) => r.data),
  getNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  deleteNotification,
  getMandiPrices,
  getMandiTrends,
  getAIPrediction,
  getWeather,
  getWeatherByCity,
  createReview,
  getUserReviews,
  getAdminDashboard,
  getAdminActivity,
  getAdminDisputes,
  sendAdminBroadcast,
  resolveDispute,
  getAdminRevenue,
  setCsrfToken,

  TOKEN_KEY,
  REFRESH_TOKEN_KEY,
  CSRF_TOKEN_KEY,
  getBankDetails: () => cachedFetch('bankDetails', () => deduplicatedGet('/auth/bank-details'), { ttl: 15 * 60 * 1000 }),
  updateBankDetails: (data: any) => client.put('/auth/bank-details', data).then((r) => r.data),
  requestBankDetailsChange: () => client.post('/auth/bank-details/request-change').then((r) => r.data),
  getPayoutSummary: () => cachedFetch('payoutSummary', () => deduplicatedGet('/payouts/summary'), { ttl: 5 * 60 * 1000 }),
  requestPayout: (data: { amount: number; paymentId?: string; notes?: string }) =>
    client.post('/payouts/request', data).then((r) => r.data),
  requestWithdrawal: (data: { paymentId: string; notes?: string }) =>
    client.post('/payouts/request', data).then((r) => r.data),
  getTransports,
  createTransport,
  updateTransport,
  deleteTransport,
  setContractTransport,
  getPendingTrucks: (params?: Record<string, unknown>) =>
    client.get('/admin/trucks/pending', { params }).then((r) => r.data),
  approveTruck: (truckId: string, action: 'approve' | 'reject') =>
    client.patch(`/admin/trucks/${truckId}/verify`, { action }).then((r) => r.data),

  // Logistics Module
  registerTruck: (data: any) => client.post('/logistics/trucks', data).then((r) => r.data),
  updateTruck: (id: string, data: any) => client.put(`/logistics/trucks/${id}`, data).then((r) => r.data),
  getMyTrucks: () => client.get('/logistics/my-trucks').then((r) => r.data),
  deleteTruck: (id: string) => client.delete(`/logistics/trucks/${id}`).then((r) => r.data),
  getSuggestedTrucks: (quantityKg: number) =>
    client.get(`/logistics/suggested?quantityKg=${quantityKg}`).then((r) => r.data),
  getAvailableJobs: () => client.get('/logistics/jobs/available').then((r) => r.data),
  acceptJob: (data: { contractId: string; truckId: string }) =>
    client.post('/logistics/jobs/accept', data).then((r) => r.data),
  requestTransport: (id: string, truckId: string) =>
    client.post(`/contracts/${id}/transport/request`, { truckId }).then((r) => r.data),
  respondTransport: (id: string, action: 'approve' | 'reject') =>
    client.post(`/contracts/${id}/transport/respond`, { action }).then((r) => r.data),
  verifyPickup: (data: { contractId: string; otp: string }) =>
    client.post('/logistics/verify-pickup', data).then((r) => r.data),
  verifyDelivery: (data: { contractId: string; otp: string }) =>
    client.post('/logistics/verify-delivery', data).then((r) => r.data),
  resendOtp: (data: { contractId: string; type: 'pickup' | 'delivery' }) =>
    client.post('/logistics/resend-otp', data).then((r) => r.data),
  rateTransport: (data: {
    contractId: string;
    rating: number;
    comment?: string;
    revieweeId?: string;
  }) =>
    client
      .post('/reviews', {
        contractId: data.contractId,
        rating: data.rating,
        comment: data.comment,
        revieweeId: data.revieweeId,
        categories: { delivery: data.rating },
      })
      .then((r) => r.data),

  initiateAadhaarVerification,
  completeAadhaarVerification,
  verifyGST,
  verifyBankDetails,
  uploadFile: (file: any, folder: string = 'misc') => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('folder', folder);
    return client
      .post('/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((r) => r.data);
  },
};
export default api;
