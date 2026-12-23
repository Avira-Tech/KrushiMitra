import AsyncStorage from '@react-native-async-storage/async-storage';
import { client } from './api';
import NetInfo from '@react-native-community/netinfo';
import { Alert } from 'react-native';

const QUEUE_KEY = 'offline_sync_queue';
const MAX_QUEUE_AGE_MS = 24 * 60 * 60 * 1000; // 24 hours

export interface SyncRequest {
  id: string;
  idempotencyKey: string;
  url: string;
  method: string;
  data?: any;
  params?: any;
  headers?: any;
  createdAt: number;
}

export const getQueue = async (): Promise<SyncRequest[]> => {
  try {
    const queue = await AsyncStorage.getItem(QUEUE_KEY);
    return queue ? JSON.parse(queue) : [];
  } catch (error) {
    console.error('Failed to get offline queue', error);
    return [];
  }
};

let isQueueLocked = false;
const wait = (ms: number) => new Promise((res) => setTimeout(res, ms));

export const addToSyncQueue = async (
  request: Omit<SyncRequest, 'id' | 'idempotencyKey' | 'createdAt'> & { idempotencyKey?: string },
) => {
  // Simple Async Mutex to prevent race conditions in AsyncStorage
  while (isQueueLocked) await wait(50);
  isQueueLocked = true;

  try {
    const queue = await getQueue();
    const idempotencyKey =
      request.idempotencyKey || `km-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    const newRequest: SyncRequest = {
      ...request,
      id: Date.now().toString() + Math.random().toString(36).substring(7),
      idempotencyKey,
      headers: {
        ...request.headers,
        'X-Idempotency-Key': idempotencyKey,
      },
      createdAt: Date.now(),
    };
    await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify([...queue, newRequest]));
    console.log(`[OfflineQueue] Added ${request.method} ${request.url} to queue.`);
  } catch (error) {
    console.error('Failed to add to offline queue', error);
  } finally {
    isQueueLocked = false;
  }
};

export const removeFromQueue = async (id: string) => {
  try {
    const queue = await getQueue();
    const filtered = queue.filter((r) => r.id !== id);
    await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(filtered));
  } catch (error) {
    console.error('Failed to remove from offline queue', error);
  }
};

export const processSyncQueue = async () => {
  const state = await NetInfo.fetch();
  if (!state.isConnected) {
    console.log('[OfflineQueue] System is still offline. Skipping sync.');
    return;
  }

  const queue = await getQueue();
  if (queue.length === 0) {
    return;
  }

  console.log(`[OfflineQueue] Connection restored. Processing ${queue.length} pending requests.`);

  let successCount = 0;
  const now = Date.now();
  for (const request of queue) {
    // Expire stale drafts older than 24h to prevent conflicting late mutations
    if (now - request.createdAt > MAX_QUEUE_AGE_MS) {
      await removeFromQueue(request.id);
      continue;
    }
    try {
      await client.request({
        url: request.url,
        method: request.method,
        data: request.data,
        params: request.params,
        headers: request.headers,
      });
      console.log(`[OfflineQueue] Successfully synced ${request.method} ${request.url}`);
      await removeFromQueue(request.id);
      successCount++;
    } catch (error: any) {
      // If unauthorized or bad request (400, 401, 403, etc), we might want to drop it to avoid infinite loops
      if (error.response && error.response.status >= 400 && error.response.status < 500) {
        console.warn(
          `[OfflineQueue] Sync failed persistently for ${request.url}. Dropping from queue.`,
        );
        await removeFromQueue(request.id);
      } else {
        console.warn(
          `[OfflineQueue] Sync failed for ${request.url}. Will retry later.`,
          error.message,
        );
      }
    }
  }

  if (successCount > 0) {
    if (__DEV__) console.log(`[OfflineQueue] Successfully synced ${successCount} offline items.`);
  }
};

/**
 * Executes a network mutation. If offline or network fails, automatically
 * saves the payload to the offline sync queue and returns an offline success status.
 */
export async function executeWithOfflineQueue<T = any>(
  url: string,
  method: 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  data?: any,
  onlineExecutor?: () => Promise<T>,
): Promise<T | { success: true; offline: true; message: string }> {
  try {
    const netState = await NetInfo.fetch();
    if (!netState.isConnected) {
      throw new Error('Network Error');
    }

    if (onlineExecutor) {
      return await onlineExecutor();
    }
    const res = await client.request<T>({ url, method, data });
    return res.data;
  } catch (error: any) {
    const isNetErr =
      !error.response ||
      error.message === 'Network Error' ||
      String(error).includes('Network error') ||
      String(error).includes('net::ERR');

    if (isNetErr) {
      await addToSyncQueue({ url, method, data });
      return {
        success: true,
        offline: true,
        message: 'Saved offline. Will automatically sync when network connects.',
      };
    }
    throw error;
  }
}
