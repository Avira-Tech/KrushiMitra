import React, { createContext, useContext, useReducer, useEffect, useCallback, useRef } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import NetInfo from '@react-native-community/netinfo';
import {
  login,
  register,
  getProfile,
  getCrops,
  getMyCrops,
  getOffers,
  getContracts,
  getNotifications,
  getMandiPrices,
  getWeather,
  getChats,
  logout as apiLogout,
  storeToken,
  getToken,
  deleteToken,
  TOKEN_KEY,
  REFRESH_TOKEN_KEY,
  CSRF_TOKEN_KEY,
  setCsrfToken,
  updateProfile,
} from '../services/api';
import { cachedFetch, clearAllCache } from '../services/apiCache';
import { processSyncQueue } from '../services/OfflineQueue';
import { registerForPushNotificationsAsync } from '../utils/notificationHelper';
import {
  normalizeCrop,
  normalizeOffer,
  normalizeContract,
  normalizeUser,
} from '../utils/normalizers';
import { User, Crop, Offer, Contract, Notification, AppState, UserRole, AppTheme } from './types';
export type { User, Crop, Offer, Contract, Notification, AppState, UserRole, AppTheme };

import { Language, Strings } from '../constants/strings';
import { Colors, DarkColors, ThemeColors } from '../constants/theme';
import { useColorScheme } from 'react-native';

type Action =
  | { type: 'SET_USER'; payload: User | null }
  | { type: 'SET_TOKEN'; payload: string | null }
  | { type: 'SET_AUTH'; payload: boolean }
  | { type: 'SET_LANGUAGE'; payload: Language }
  | { type: 'SET_CROPS'; payload: Crop[] }
  | { type: 'SET_MY_CROPS'; payload: Crop[] }
  | { type: 'SET_CHATS'; payload: { chats: any[]; unreadCount: number } }
  | { type: 'ADD_CROP'; payload: Crop }
  | { type: 'UPDATE_CROP'; payload: any }
  | { type: 'DELETE_CROP'; payload: string }
  | { type: 'SET_OFFERS'; payload: Offer[] }
  | { type: 'ADD_OFFER'; payload: Offer }
  | { type: 'UPDATE_OFFER'; payload: Offer }
  | { type: 'SET_CONTRACTS'; payload: Contract[] }
  | { type: 'ADD_CONTRACT'; payload: Contract }
  | { type: 'UPDATE_CONTRACT'; payload: Contract }
  | { type: 'SET_NOTIFICATIONS'; payload: Notification[] }
  | { type: 'ADD_NOTIFICATION'; payload: Notification }
  | { type: 'UPDATE_NOTIFICATION'; payload: Notification }
  | { type: 'MARK_READ'; payload: string }
  | { type: 'SET_OFFLINE'; payload: boolean }
  | { type: 'SET_LOW_NETWORK'; payload: boolean }
  | { type: 'SET_ERROR'; payload: string | null }
  | { type: 'ADD_PENDING_SYNC'; payload: any }
  | { type: 'SET_MANDI_PRICES'; payload: any[] }
  | { type: 'SET_WEATHER'; payload: any }
  | { type: 'SET_FARMER_ANALYTICS'; payload: any }
  | { type: 'SET_ACTIVE_TAB'; payload: string }
  | { type: 'SET_UNREAD_CHAT_COUNT'; payload: number }
  | { type: 'SET_LOADING'; payload: boolean }
  | { type: 'SET_CSRF_TOKEN'; payload: string | null }
  | { type: 'SET_FETCHING_MORE'; payload: boolean }
  | { type: 'SET_PAGINATION'; payload: { key: string; data: any } }
  | { type: 'SET_THEME'; payload: AppTheme }
  | { type: 'SET_PIN_VERIFIED'; payload: boolean }
  | { type: 'LOGOUT' };

const initialState: AppState = {
  user: null,
  token: null,
  isAuthenticated: false,
  language: 'en',
  theme: 'system',
  crops: [],
  myCrops: [],
  offers: [],
  contracts: [],
  notifications: [],
  chats: [],
  unreadCount: 0,
  unreadChatCount: 0,
  isOffline: false,
  isLowNetwork: false,
  pendingSync: [],
  mandiPrices: [],
  weatherData: null,
  farmerAnalytics: null,
  isMaintenance: false,
  maintenanceData: null,
  activeTab: 'dashboard',
  isLoading: false,
  csrfToken: null,
  error: null,
  isPinVerified: false,
  pagination: {
    crops: { total: 0, skip: 0, limit: 10, hasMore: true },
    offers: { total: 0, skip: 0, limit: 10, hasMore: true },
  },
};

function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'SET_USER':
      return { ...state, user: normalizeUser(action.payload) };
    case 'SET_TOKEN':
      return { ...state, token: action.payload };
    case 'SET_AUTH':
      return { ...state, isAuthenticated: action.payload };
    case 'SET_LANGUAGE':
      return { ...state, language: action.payload };
    case 'SET_CROPS':
      return {
        ...state,
        crops: Array.isArray(action.payload) ? action.payload.map(normalizeCrop) : [],
      };
    case 'SET_MY_CROPS':
      return {
        ...state,
        myCrops: Array.isArray(action.payload) ? action.payload.map(normalizeCrop) : [],
      };
    case 'SET_CHATS':
      return {
        ...state,
        chats: Array.isArray(action.payload.chats) ? action.payload.chats : [],
        unreadChatCount: action.payload.unreadCount || 0,
      };
    case 'ADD_CROP':
      return { ...state, crops: [normalizeCrop(action.payload), ...(state.crops || [])] };
    case 'UPDATE_CROP':
      const updated = normalizeCrop(action.payload);
      return {
        ...state,
        myCrops: (state.myCrops || []).map((c) =>
          c.id === updated.id || c._id === updated.id ? updated : c,
        ),
      };
    case 'DELETE_CROP':
      return {
        ...state,
        myCrops: (state.myCrops || []).filter(
          (c) => c.id !== action.payload && c._id !== action.payload,
        ),
      };
    case 'SET_UNREAD_CHAT_COUNT':
      return { ...state, unreadChatCount: action.payload };
    case 'SET_OFFERS':
      return {
        ...state,
        offers: Array.isArray(action.payload) ? action.payload.map(normalizeOffer) : [],
      };
    case 'ADD_OFFER':
      return { ...state, offers: [normalizeOffer(action.payload), ...(state.offers || [])] };
    case 'UPDATE_OFFER':
      const normalizedOffer = normalizeOffer(action.payload);
      return {
        ...state,
        offers: (state.offers || []).map((o) =>
          o.id === normalizedOffer.id ? normalizedOffer : o,
        ),
      };
    case 'SET_CONTRACTS':
      const normalizedContracts = (Array.isArray(action.payload) ? action.payload : []).map(
        normalizeContract,
      );
      return { ...state, contracts: normalizedContracts };
    case 'ADD_CONTRACT':
      return {
        ...state,
        contracts: [normalizeContract(action.payload), ...(state.contracts || [])],
      };
    case 'UPDATE_CONTRACT':
      return {
        ...state,
        contracts: (state.contracts || []).map((c) =>
          c.id === action.payload.id || c._id === action.payload._id
            ? normalizeContract(action.payload)
            : c,
        ),
      };
    case 'SET_NOTIFICATIONS':
      const notifs = Array.isArray(action.payload) ? action.payload : [];
      return {
        ...state,
        notifications: notifs,
        unreadCount: notifs.filter((n) => !(n.read || n.isRead)).length,
      };
    case 'ADD_NOTIFICATION':
      return {
        ...state,
        notifications: [action.payload, ...(state.notifications || [])],
        unreadCount: state.unreadCount + 1,
      };
    case 'UPDATE_NOTIFICATION':
      return {
        ...state,
        notifications: (state.notifications || []).map((n) =>
          n._id === action.payload._id || n.id === action.payload.id ? action.payload : n,
        ),
        unreadCount: (state.notifications || []).filter((n) =>
          n._id === action.payload._id || n.id === action.payload.id
            ? !(action.payload.read || action.payload.isRead)
            : !(n.read || n.isRead),
        ).length,
      };
    case 'MARK_READ':
      return {
        ...state,
        notifications: (state.notifications || []).map((n) =>
          n._id === action.payload || n.id === action.payload ? { ...n, read: true, isRead: true } : n,
        ),
        unreadCount: Math.max(0, state.unreadCount - 1),
      };
    case 'SET_OFFLINE':
      return { ...state, isOffline: action.payload };
    case 'SET_LOW_NETWORK':
      return { ...state, isLowNetwork: action.payload };
    case 'SET_ERROR':
      return { ...state, error: action.payload };
    case 'ADD_PENDING_SYNC':
      return { ...state, pendingSync: [...state.pendingSync, action.payload] };
    case 'SET_MANDI_PRICES':
      return { ...state, mandiPrices: Array.isArray(action.payload) ? action.payload : [] };
    case 'SET_WEATHER':
      return { ...state, weatherData: action.payload };
    case 'SET_FARMER_ANALYTICS':
      return { ...state, farmerAnalytics: action.payload };
    case 'SET_ACTIVE_TAB':
      return { ...state, activeTab: action.payload };
    case 'SET_LOADING':
      return { ...state, isLoading: action.payload };
    case 'SET_CSRF_TOKEN':
      return { ...state, csrfToken: action.payload };
    case 'SET_ERROR':
      return { ...state, error: action.payload };
    case 'SET_PAGINATION':
      return {
        ...state,
        pagination: { ...state.pagination, [action.payload.key]: action.payload.data },
      };
    case 'SET_THEME':
      return { ...state, theme: action.payload };
    case 'SET_PIN_VERIFIED':
      return { ...state, isPinVerified: action.payload };
    case 'SET_FETCHING_MORE':
      return { ...state, isFetchingMore: action.payload };
    case 'LOGOUT':
      return initialState;
    default:
      return state;
  }
}

const AppContext = createContext<any>(null);

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};

// --- Provider ---
export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, dispatch] = useReducer(reducer, initialState);

  // ─── Cache TTL constants ────────────────────────────────────────────────
  const WEATHER_TTL  = 30 * 60 * 1000; // 30 min — weather doesn't change every second
  const MANDI_TTL    = 60 * 60 * 1000; // 60 min — mandi prices update once a day
  const CROPS_TTL    = 10 * 60 * 1000; // 10 min — crop listings
  const OFFERS_TTL   =  5 * 60 * 1000; //  5 min — offers are more time-sensitive
  const NOTIFS_TTL   =  5 * 60 * 1000; //  5 min
  const CHATS_TTL    =  2 * 60 * 1000; //  2 min — chat list should be fairly fresh
  const CONTRACT_TTL = 10 * 60 * 1000; // 10 min

  // Ref to track last-synced FCM token (avoid updating profile on every fetchData)
  const lastFcmTokenRef = useRef<string | null>(null);

  const systemColorScheme = useColorScheme();

  const fetchData = useCallback(
    async (forceRefresh = false) => {
      if (!state.isAuthenticated || !state.token) return;

      const isInitialLoad = !state.user;
      if (isInitialLoad) dispatch({ type: 'SET_LOADING', payload: true });
      dispatch({ type: 'SET_ERROR', payload: null });

      try {
        // ─── Resolve location once ───────────────────────────────────────
        let lat = state.user?.location?.lat ?? null;
        let lng = state.user?.location?.lng ?? null;

        try {
          const { status } = await Location.getForegroundPermissionsAsync();
          let finalStatus = status;
          if (finalStatus !== 'granted') {
            const { status: askStatus } = await Location.requestForegroundPermissionsAsync();
            finalStatus = askStatus;
          }
          if (finalStatus === 'granted') {
            // Use last-known first (fast, no GPS spin-up cost)
            const lastKnown = await Location.getLastKnownPositionAsync();
            if (lastKnown) {
              lat = lastKnown.coords.latitude;
              lng = lastKnown.coords.longitude;
            }
            // Then try fresh with a 5-second timeout
            try {
              const freshLoc = (await Promise.race([
                Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
                new Promise((_, reject) =>
                  setTimeout(() => reject(new Error('Location timeout')), 5000),
                ),
              ])) as Location.LocationObject;
              if (freshLoc) {
                lat = freshLoc.coords.latitude;
                lng = freshLoc.coords.longitude;
              }
            } catch {
              // Timeout — use last-known
            }
          }
        } catch {
          // GPS unavailable — fall back to account default or Ahmedabad
        }

        const weatherKey = `weather:${(lat ?? 23.0225).toFixed(2)},${(lng ?? 72.5714).toFixed(2)}`;
        const cropParams = lat !== null && lng !== null ? { lat, lon: lng, radius: 200 } : {};

        // ─── Cached parallel fetch ────────────────────────────────────────
        // cachedFetch() returns stale data instantly; only hits network when expired
        const promises: Promise<any>[] = [
          cachedFetch('crops', () => getCrops(cropParams), { ttl: CROPS_TTL, forceRefresh }),
          cachedFetch('myCrops', () => getMyCrops(), { ttl: CROPS_TTL, forceRefresh }),
          cachedFetch('offers', () => getOffers(), { ttl: OFFERS_TTL, forceRefresh }),
          cachedFetch('contracts', () => getContracts(), { ttl: CONTRACT_TTL, forceRefresh }),
          cachedFetch('chats', () => getChats(), { ttl: CHATS_TTL, forceRefresh }),
          cachedFetch('notifications', () => getNotifications(), { ttl: NOTIFS_TTL, forceRefresh }),
          cachedFetch('mandiPrices', () => getMandiPrices(), { ttl: MANDI_TTL, forceRefresh }),
          cachedFetch(weatherKey, () => getWeather(lat ?? 23.0225, lng ?? 72.5714), { ttl: WEATHER_TTL, forceRefresh }),
        ];

        const hasFarmerAnalytics = state.user?.role === 'farmer';
        const hasProfileRequest = !state.user;

        if (hasFarmerAnalytics) {
          promises.push(
            cachedFetch('farmerAnalytics', () => require('../services/api').getFarmerAnalytics(), {
              ttl: 15 * 60 * 1000,
              forceRefresh,
            }),
          );
        }
        if (hasProfileRequest) {
          promises.push(getProfile());
        } else {
          // Only update FCM token if it has actually changed since last sync
          registerForPushNotificationsAsync()
            .then((token) => {
              if (token && token !== lastFcmTokenRef.current) {
                lastFcmTokenRef.current = token;
                updateProfile({ fcmToken: token }).catch(() => {});
              }
            })
            .catch(() => {});
        }

        const results = await Promise.allSettled(promises);
        const values = results.map((r) => (r.status === 'fulfilled' ? r.value : null));

        let idx = 0;
        const cropsRes      = values[idx++];
        const myCropsRes    = values[idx++];
        const offersRes     = values[idx++];
        const contractsRes  = values[idx++];
        const chatsRes      = values[idx++];
        const notifsRes     = values[idx++];
        const mandiRes      = values[idx++];
        const weatherRes    = values[idx++];

        const farmerAnalyticsRes = hasFarmerAnalytics ? values[idx++] : null;
        const profileRes         = hasProfileRequest   ? values[idx++] : null;

        if (farmerAnalyticsRes?.success)
          dispatch({ type: 'SET_FARMER_ANALYTICS', payload: farmerAnalyticsRes.data });
        if (profileRes?.success) dispatch({ type: 'SET_USER', payload: profileRes.data });

        if (cropsRes?.success) {
          dispatch({ type: 'SET_CROPS', payload: cropsRes.data });
          if (cropsRes.pagination)
            dispatch({
              type: 'SET_PAGINATION',
              payload: {
                key: 'crops',
                data: {
                  ...cropsRes.pagination,
                  hasMore: cropsRes.data.length < cropsRes.pagination.total,
                },
              },
            });
        }
        if (myCropsRes?.success) dispatch({ type: 'SET_MY_CROPS', payload: myCropsRes.data });
        if (offersRes?.success) {
          dispatch({ type: 'SET_OFFERS', payload: offersRes.data });
          if (offersRes.pagination)
            dispatch({
              type: 'SET_PAGINATION',
              payload: {
                key: 'offers',
                data: {
                  ...offersRes.pagination,
                  hasMore: offersRes.data.length < offersRes.pagination.total,
                },
              },
            });
        }
        if (contractsRes?.success) {
          const contractsArray = contractsRes.data?.contracts || contractsRes.data || [];
          dispatch({
            type: 'SET_CONTRACTS',
            payload: Array.isArray(contractsArray) ? contractsArray : [],
          });
        }
        if (chatsRes?.success) {
          dispatch({
            type: 'SET_CHATS',
            payload: {
              chats: chatsRes.data?.chats || chatsRes.data,
              unreadCount: chatsRes.totalUnreadCount || 0,
            },
          });
        }
        if (notifsRes?.success) dispatch({ type: 'SET_NOTIFICATIONS', payload: notifsRes.data });
        if (mandiRes?.success)  dispatch({ type: 'SET_MANDI_PRICES',  payload: mandiRes.data });
        if (weatherRes?.success) dispatch({ type: 'SET_WEATHER', payload: weatherRes.data });

        // If a critical request returned 401, the token is dead — force logout
        [cropsRes, myCropsRes, profileRes].forEach((res) => {
          if (res?.statusCode === 401) {
            throw { statusCode: 401, message: 'Session expired' };
          }
        });

        const allFailed = results.every(
          (r) => r.status === 'rejected' || (r.status === 'fulfilled' && !r.value?.success),
        );
        if (allFailed && !state.isOffline) {
          dispatch({
            type: 'SET_ERROR',
            payload: 'Unable to connect to server. Check your internet connection.',
          });
        }
      } catch (error: any) {
        console.error('AppContext fetchData error:', error);
        if (error?.statusCode === 401) {
          dispatch({ type: 'SET_ERROR', payload: 'Session expired. Please login again.' });
          handleLogout();
        } else {
          dispatch({ type: 'SET_ERROR', payload: 'Failed to sync latest data' });
        }
      } finally {
        dispatch({ type: 'SET_LOADING', payload: false });
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.isAuthenticated, state.token, state.user],
  );

  // Sync CSRF token to API client whenever it changes
  useEffect(() => {
    setCsrfToken(state.csrfToken);
  }, [state.csrfToken]);

  // Load Session from SecureStore/AsyncStorage on Startup
  const loadStoredData = useCallback(async () => {
    try {
      const token = await getToken(TOKEN_KEY);
      const csrf = await getToken(CSRF_TOKEN_KEY);
      const keys = ['user', 'language', 'theme', 'crops', 'offers', 'contracts', 'notifications'];
      const stores = await AsyncStorage.multiGet(keys);
      const data: Record<string, string | null> = {};

      stores.forEach(([key, value]) => {
        data[key] = value;
      });

      if (token) {
        dispatch({ type: 'SET_TOKEN', payload: token });
        dispatch({ type: 'SET_AUTH', payload: true });
      }

      if (csrf) {
        dispatch({ type: 'SET_CSRF_TOKEN', payload: csrf });
      }

      if (data.user) dispatch({ type: 'SET_USER', payload: JSON.parse(data.user) });
      if (data.language) dispatch({ type: 'SET_LANGUAGE', payload: data.language as Language });
      if (data.theme) dispatch({ type: 'SET_THEME', payload: data.theme as AppTheme });
      if (data.crops) dispatch({ type: 'SET_CROPS', payload: JSON.parse(data.crops) });
      if (data.offers) dispatch({ type: 'SET_OFFERS', payload: JSON.parse(data.offers) });
      if (data.contracts) dispatch({ type: 'SET_CONTRACTS', payload: JSON.parse(data.contracts) });
      if (data.notifications)
        dispatch({ type: 'SET_NOTIFICATIONS', payload: JSON.parse(data.notifications) });
    } catch (e) {
      console.error('Storage load error:', e);
    }
  }, []);

  // Run on Mount
  useEffect(() => {
    loadStoredData();
    processSyncQueue();

    // Register global logout listener for API 401s
    const { addLogoutListener } = require('../services/api');
    addLogoutListener(() => {
      dispatch({ type: 'LOGOUT' });
    });
  }, [loadStoredData]);

  // Network Status Monitor
  const prevOffline = React.useRef(false);
  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      const isOffline = !state.isConnected;
      dispatch({ type: 'SET_OFFLINE', payload: isOffline });

      // Trigger sync and refresh on reconnection
      if (prevOffline.current && !isOffline) {
        processSyncQueue();
        fetchData();
      }
      prevOffline.current = isOffline;

      const isWeak =
        state.type === 'cellular' &&
        ((state.details as any)?.cellularGeneration === '2g' ||
          (state.details as any)?.cellularGeneration === '3g');

      dispatch({ type: 'SET_LOW_NETWORK', payload: !!isWeak });
    });
    return () => unsubscribe();
  }, [fetchData]);

  // Sync to Storage whenever specific state changes (Debounced for performance)
  useEffect(() => {
    const timer = setTimeout(async () => {
      try {
        if (state.isAuthenticated && state.token) {
          await storeToken(TOKEN_KEY, state.token);
          if (state.csrfToken) await storeToken(CSRF_TOKEN_KEY, state.csrfToken);
          const pairs: [string, string][] = [
            ['user', JSON.stringify(state.user)],
            ['language', state.language],
            ['theme', state.theme],
            ['crops', JSON.stringify(state.crops)],
            ['offers', JSON.stringify(state.offers)],
            ['contracts', JSON.stringify(state.contracts)],
            ['notifications', JSON.stringify(state.notifications)],
          ];
          await AsyncStorage.multiSet(pairs);
          if (__DEV__) console.log('[AppContext] State synced to storage');
        }
      } catch (e) {
        console.error('Failed to sync to storage:', e);
      }
    }, 2000); // 2 second debounce

    return () => clearTimeout(timer);
  }, [
    state.token,
    state.user,
    state.language,
    state.theme,
    state.crops,
    state.offers,
    state.contracts,
    state.notifications,
    state.isAuthenticated,
  ]);

  const hasFetchedInitialData = React.useRef(false);

  // Trigger fetchData when auth is verified
  // useEffect(() => {
  //   if (state.isAuthenticated && state.token) {
  //     fetchData();
  //   }
  // }, [state.isAuthenticated, state.token, fetchData]);
  useEffect(() => {
    if (state.isAuthenticated && state.token && !hasFetchedInitialData.current) {
      fetchData();
      hasFetchedInitialData.current = true;
    }
    if (!state.isAuthenticated) {
      hasFetchedInitialData.current = false;
    }
  }, [state.isAuthenticated, state.token]); // Remove fetchData from dependencies

  // Inside loginUser AND registerUser in AppContext.tsx
  const loginUser = async (credentials: { phone: string; otp: string }) => {
    dispatch({ type: 'SET_LOADING', payload: true });

    // Fetch push token
    let fcmToken;
    try {
      fcmToken = await registerForPushNotificationsAsync();
    } catch (e) {}

    const res = await login({ ...credentials, fcmToken });

    if (res.success) {
      const accessToken = res.data?.accessToken;
      const refreshToken = res.data?.refreshToken;
      const csrfToken = res.data?.csrfToken;
      const user = res.data?.user;

      if (accessToken) {
        await storeToken(TOKEN_KEY, accessToken);
        dispatch({ type: 'SET_TOKEN', payload: accessToken });
      }

      if (refreshToken) await storeToken(REFRESH_TOKEN_KEY, refreshToken);
      if (csrfToken) {
        await storeToken(CSRF_TOKEN_KEY, csrfToken);
        dispatch({ type: 'SET_CSRF_TOKEN', payload: csrfToken });
      }
      if (user) dispatch({ type: 'SET_USER', payload: user });

      dispatch({ type: 'SET_AUTH', payload: true });
    }
    dispatch({ type: 'SET_LOADING', payload: false });
    return res;
  };

  // Register Action
  const registerUser = async (userData: Record<string, unknown>) => {
    dispatch({ type: 'SET_LOADING', payload: true });

    let fcmToken;
    try {
      fcmToken = await registerForPushNotificationsAsync();
    } catch (e) {}

    const res = await register({ ...userData, fcmToken });
    if (res.success) {
      const payload = (res.data as any).data;

      const accessToken = res.data?.accessToken;
      const refreshToken = res.data?.refreshToken;
      const csrfToken = res.data?.csrfToken;
      const user = res.data?.user;

      if (accessToken) await storeToken(TOKEN_KEY, accessToken);
      if (refreshToken) await storeToken(REFRESH_TOKEN_KEY, refreshToken);
      if (csrfToken) {
        await storeToken(CSRF_TOKEN_KEY, csrfToken);
        dispatch({ type: 'SET_CSRF_TOKEN', payload: csrfToken });
      }

      dispatch({ type: 'SET_TOKEN', payload: accessToken });
      dispatch({ type: 'SET_USER', payload: user });
      dispatch({ type: 'SET_AUTH', payload: true });

      // fetchData() will be called by useEffect
    }
    dispatch({ type: 'SET_LOADING', payload: false });
    return res;
  };

  // Logout Action
  const handleLogout = async () => {
    try {
      await apiLogout();
    } catch (e) {
      console.log('API Logout Error:', e);
    } finally {
      await deleteToken(TOKEN_KEY);
      await deleteToken(REFRESH_TOKEN_KEY);
      await deleteToken(CSRF_TOKEN_KEY);
      // Clear all cached API data
      await clearAllCache();
      await AsyncStorage.multiRemove([
        'token', 'user', 'crops', 'offers', 'contracts', 'notifications',
      ]);
      lastFcmTokenRef.current = null;
      dispatch({ type: 'LOGOUT' });
      hasFetchedInitialData.current = false;
    }
  };

  const loadMoreCrops = async () => {
    if (!state.pagination.crops.hasMore || state.isFetchingMore) return;
    dispatch({ type: 'SET_FETCHING_MORE', payload: true });
    try {
      const skip = state.crops.length;
      const res = await getCrops({ skip, limit: state.pagination.crops.limit });
      if (res.success) {
        dispatch({ type: 'SET_CROPS', payload: [...state.crops, ...res.data] });
        dispatch({
          type: 'SET_PAGINATION',
          payload: {
            key: 'crops',
            data: {
              ...res.pagination,
              hasMore: state.crops.length + res.data.length < res.pagination.total,
            },
          },
        });
      }
    } catch (e) {
      console.error('Load more crops error:', e);
    } finally {
      dispatch({ type: 'SET_FETCHING_MORE', payload: false });
    }
  };

  const getColors = useCallback((): ThemeColors => {
    const isDark =
      state.theme === 'dark' || (state.theme === 'system' && systemColorScheme === 'dark');
    const baseColors = isDark ? DarkColors : Colors;

    const role = state.user?.role;
    if (role) {
      let primary = baseColors.primary;
      let primaryDark = baseColors.primaryDark;
      let primaryLight = baseColors.primaryLight;
      let background = baseColors.background;

      if (role === 'farmer') {
        primary = Colors.farmerGreen;
        primaryDark = Colors.farmerDark;
        primaryLight = Colors.farmerLight;
        if (!isDark && state.theme === 'custom') background = Colors.farmerLight;
      } else if (role === 'buyer') {
        primary = Colors.buyerBlue;
        primaryDark = Colors.buyerDark;
        primaryLight = Colors.buyerLight;
        if (!isDark && state.theme === 'custom') background = Colors.buyerLight;
      } else if (role === 'logistics' || role === 'driver') {
        primary = Colors.logisticsOrange;
        primaryDark = Colors.logisticsDark;
        primaryLight = Colors.logisticsLight;
        if (!isDark && state.theme === 'custom') background = Colors.logisticsLight;
      } else if (role === 'admin') {
        primary = Colors.adminPurple;
        primaryDark = Colors.adminDark;
        primaryLight = Colors.adminLight;
        if (!isDark && state.theme === 'custom') background = Colors.adminLight;
      }

      return {
        ...baseColors,
        primary,
        primaryDark,
        primaryLight,
        background,
        gradientStart: primaryDark,
        gradientEnd: primary,
      };
    }
    return baseColors;
  }, [state.theme, state.user?.role, systemColorScheme]);

  const getString = useCallback(
    (key: string) => {
      return Strings[state.language]?.[key] || Strings.en[key] || key;
    },
    [state.language],
  );

  const value = {
    state,
    dispatch,
    loginUser,
    registerUser,
    handleLogout,
    fetchData,
    loadMoreCrops,
    getString,
    getColors,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

// export const useApp = () => {
//   const ctx = useContext(AppContext);
//   if (!ctx) throw new Error("useApp must be used within AppProvider");
//   return ctx;
// };
