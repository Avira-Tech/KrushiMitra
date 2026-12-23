import AsyncStorage from '@react-native-async-storage/async-storage';
import CryptoJS from 'crypto-js';
import {
  deleteToken,
  TOKEN_KEY,
  REFRESH_TOKEN_KEY,
  CSRF_TOKEN_KEY,
  setCsrfToken,
} from './api';
import { clearAllCache } from './apiCache';
import { queryClient } from './queryClient';

const INSTALL_MARKER_KEY = 'km_install_marker_v1';
const OFFLINE_QUEUE_KEY = 'offline_sync_queue';
const ENCRYPTED_DRAFTS_KEY = 'km_encrypted_offline_drafts';

/**
 * On iOS Keychain / Android Backup, SecureStore items can survive app uninstall/reinstall.
 * If AsyncStorage lacks our install marker, wipe any orphaned SecureStore tokens.
 */
export async function ensureCleanInstallState(): Promise<void> {
  try {
    const marker = await AsyncStorage.getItem(INSTALL_MARKER_KEY);
    if (!marker) {
      await Promise.all([
        deleteToken(TOKEN_KEY),
        deleteToken(REFRESH_TOKEN_KEY),
        deleteToken(CSRF_TOKEN_KEY),
      ]);
      setCsrfToken(null);
      await AsyncStorage.setItem(INSTALL_MARKER_KEY, String(Date.now()));
    }
  } catch (err) {
    if (__DEV__) {
      console.warn('[ReinstallHygiene] Failed to verify install marker', err);
    }
  }
}

/**
 * Explicit full client wipe on logout or role switch:
 * - Clears SecureStore tokens
 * - Clears AsyncStorage caches, offline queue, and encrypted drafts
 * - Clears React Query cache
 */
export async function performSecureLogoutWipe(): Promise<void> {
  setCsrfToken(null);
  await Promise.allSettled([
    deleteToken(TOKEN_KEY),
    deleteToken(REFRESH_TOKEN_KEY),
    deleteToken(CSRF_TOKEN_KEY),
    AsyncStorage.removeItem(OFFLINE_QUEUE_KEY),
    AsyncStorage.removeItem(ENCRYPTED_DRAFTS_KEY),
    clearAllCache(),
  ]);
  queryClient.clear();
}

/**
 * Encrypt sensitive offline drafts (e.g., pending crop/offer/KYC drafts) with AES.
 */
export function encryptOfflineDraft<T>(payload: T, deviceKey: string): string {
  const serialized = JSON.stringify(payload);
  return CryptoJS.AES.encrypt(serialized, deviceKey).toString();
}

/**
 * Decrypt a previously encrypted offline draft. Returns null if tampered or wrong key.
 */
export function decryptOfflineDraft<T>(cipherText: string, deviceKey: string): T | null {
  try {
    const bytes = CryptoJS.AES.decrypt(cipherText, deviceKey);
    const plain = bytes.toString(CryptoJS.enc.Utf8);
    if (!plain) return null;
    return JSON.parse(plain) as T;
  } catch {
    return null;
  }
}
