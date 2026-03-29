import React, { createContext, useContext, useReducer, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import {
  login,
  register,
  logout as apiLogout,
  getProfile,
  TOKEN_KEY,
  REFRESH_TOKEN_KEY,
  CSRF_TOKEN_KEY,
  setCsrfToken,
} from '../services/api';
import { normalizeUser } from '../utils/normalizers';
import { User } from './types';

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  csrfToken: string | null;
  error: string | null;
}

type AuthAction =
  | { type: 'SET_USER'; payload: User | null }
  | { type: 'SET_TOKEN'; payload: string | null }
  | { type: 'SET_AUTH'; payload: boolean }
  | { type: 'SET_LOADING'; payload: boolean }
  | { type: 'SET_CSRF_TOKEN'; payload: string | null }
  | { type: 'SET_ERROR'; payload: string | null }
  | { type: 'LOGOUT' };

const initialState: AuthState = {
  user: null,
  token: null,
  isAuthenticated: false,
  isLoading: false,
  csrfToken: null,
  error: null,
};

const AuthContext = createContext<any>(null);

function authReducer(state: AuthState, action: AuthAction): AuthState {
  switch (action.type) {
    case 'SET_USER':
      return { ...state, user: action.payload ? normalizeUser(action.payload) : null };
    case 'SET_TOKEN':
      return { ...state, token: action.payload };
    case 'SET_AUTH':
      return { ...state, isAuthenticated: action.payload };
    case 'SET_LOADING':
      return { ...state, isLoading: action.payload };
    case 'SET_CSRF_TOKEN':
      return { ...state, csrfToken: action.payload };
    case 'SET_ERROR':
      return { ...state, error: action.payload };
    case 'LOGOUT':
      return initialState;
    default:
      return state;
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, dispatch] = useReducer(authReducer, initialState);

  const storeSecure = async (key: string, value: string) => {
    try {
      await SecureStore.setItemAsync(key, value);
    } catch (e) {
      await AsyncStorage.setItem(key, value);
    }
  };

  const getSecure = async (key: string) => {
    try {
      return await SecureStore.getItemAsync(key);
    } catch (e) {
      return await AsyncStorage.getItem(key);
    }
  };

  const deleteSecure = async (key: string) => {
    try {
      await SecureStore.deleteItemAsync(key);
    } catch (e) {
      await AsyncStorage.removeItem(key);
    }
  };

  const loadSession = useCallback(async () => {
    dispatch({ type: 'SET_LOADING', payload: true });
    try {
      const token = await getSecure(TOKEN_KEY);
      const csrf = await getSecure(CSRF_TOKEN_KEY);
      const userStr = await AsyncStorage.getItem('user');

      if (token) {
        dispatch({ type: 'SET_TOKEN', payload: token });
        dispatch({ type: 'SET_AUTH', payload: true });
      }
      if (csrf) {
        dispatch({ type: 'SET_CSRF_TOKEN', payload: csrf });
        setCsrfToken(csrf);
      }
      if (userStr) {
        dispatch({ type: 'SET_USER', payload: JSON.parse(userStr) });
      }
    } catch (e) {
      console.error('Session load error:', e);
    } finally {
      dispatch({ type: 'SET_LOADING', payload: false });
    }
  }, []);

  useEffect(() => {
    loadSession();

    // Register global logout listener for API 401s
    const { addLogoutListener } = require('../services/api');
    addLogoutListener(() => {
      handleLogout();
    });
  }, [loadSession]);

  const loginUser = async (credentials: any) => {
    dispatch({ type: 'SET_LOADING', payload: true });
    const res = await login(credentials);
    if (res.success) {
      const { accessToken, refreshToken, csrfToken, user } = res.data;
      if (accessToken) await storeSecure(TOKEN_KEY, accessToken);
      if (refreshToken) await storeSecure(REFRESH_TOKEN_KEY, refreshToken);
      if (csrfToken) {
        await storeSecure(CSRF_TOKEN_KEY, csrfToken);
        setCsrfToken(csrfToken);
        dispatch({ type: 'SET_CSRF_TOKEN', payload: csrfToken });
      }
      dispatch({ type: 'SET_TOKEN', payload: accessToken });
      dispatch({ type: 'SET_USER', payload: user });
      dispatch({ type: 'SET_AUTH', payload: true });
      await AsyncStorage.setItem('user', JSON.stringify(user));
    }
    dispatch({ type: 'SET_LOADING', payload: false });
    return res;
  };

  const handleLogout = async () => {
    try {
      await apiLogout();
    } catch (e) {}
    await deleteSecure(TOKEN_KEY);
    await deleteSecure(REFRESH_TOKEN_KEY);
    await deleteSecure(CSRF_TOKEN_KEY);
    await AsyncStorage.removeItem('user');
    dispatch({ type: 'LOGOUT' });
  };

  const value = {
    ...state,
    loginUser,
    handleLogout,
    dispatch,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
