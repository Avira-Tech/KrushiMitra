import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import api from '../services/api';

/**
 * Registers device for FCM/Push notifications.
 * Uses a multi-layered try-catch to prevent production crashes.
 */
export async function registerForPushNotificationsAsync() {
  try {
    // 1. Skip if Expo Go to avoid SDK 53+ crashes
    if (Constants?.executionEnvironment === 'storeClient') {
      return null;
    }

    // 2. Defensive require
    let Notifications;
    try {
      Notifications = require('expo-notifications');
    } catch (e) {
      console.error('[Notifications] Failed to load module:', e);
      return null;
    }

    if (!Notifications) {
      console.error('[Notifications] Module loaded but is undefined');
      return null;
    }

    // 3. Configure foreground handler
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
      }),
    });

    // 4. Android Channel Setup
    if (Platform.OS === 'android') {
      try {
        await Notifications.setNotificationChannelAsync('krushimitra', {
          name: 'KrushiMitra Notifications',
          importance: Notifications.AndroidImportance.MAX,
          vibrationPattern: [0, 250, 250, 250],
          lightColor: '#2E7D32',
        });
      } catch (channelError) {
        console.error('[Notifications] Channel setup error:', channelError);
      }
    }

    // 5. Device & Permission Check
    if (!Device.isDevice) {
      console.log('[Notifications] Must use physical device');
      return null;
    }

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }
    if (finalStatus !== 'granted') {
      console.log('[Notifications] Permission not granted');
      return null;
    }

    let token = null;

    // 6. Attempt to get Native FCM Token (Recommended for Production)
    try {
      const tokenData = await Notifications.getDevicePushTokenAsync();
      token = tokenData.data;
      console.log('[Notifications] FCM Token:', token);
    } catch (fcmError) {
      console.log('[Notifications] Native FCM token failed, trying Expo fallback:', fcmError);

      // 7. Fallback to Expo Push Token
      try {
        const projectId =
          Constants.expoConfig?.extra?.eas?.projectId || '39b6013b-6a5e-4302-9d46-4c0846dce0e6';
        const expoTokenData = await Notifications.getExpoPushTokenAsync({ projectId });
        token = expoTokenData.data;
        console.log('[Notifications] Expo Token:', token);
      } catch (expoError) {
        console.error('[Notifications] All token retrieval methods failed:', expoError);
      }
    }

    return token;
  } catch (globalError) {
    console.error('[Notifications] Fatal error in registration:', globalError);
    return null;
  }
}

/**
 * Saves the push token to the backend.
 */
export async function saveTokenToBackend(token: string) {
  if (!token) return false;
  try {
    const res = await api.updateProfile({ fcmToken: token });
    return res.success;
  } catch (error) {
    console.error('[Notifications] Error saving token to backend:', error);
    return false;
  }
}

/**
 * Handles navigation when a user clicks a notification.
 */
export function handleNotificationClick(response: any, navigation: any) {
  try {
    const data = response?.notification?.request?.content?.data;
    if (!data) return;

    const { type, refId, contractId, offerId, cropId } = data;

    const routes: Record<string, string> = {
      new_offer: 'Offers',
      offer_countered: 'Offers',
      contract_created: 'Contracts',
      payment_received: 'Contracts',
      payment_released: 'Contracts',
      delivery_update: 'Contracts',
      crop_listed: 'CropDetail',
    };

    const target = routes[type] || 'Notifications';
    const params: any = {};

    // Add relevant IDs to params
    if (contractId || refId) params.contractId = contractId || refId;
    if (offerId) params.offerId = offerId;
    if (cropId) params.cropId = cropId;

    navigation.navigate(target, params);
  } catch (err) {
    console.error('[Notifications] Click handling error:', err);
  }
}
