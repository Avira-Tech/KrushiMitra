import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import api from './api';

const LOCATION_TASK_NAME = 'background-location-task';

export const LocationService = {
  // Request permissions for background tracking
  requestPermissions: async () => {
    const { status: foregroundStatus } = await Location.requestForegroundPermissionsAsync();
    if (foregroundStatus === 'granted') {
      const { status: backgroundStatus } = await Location.requestBackgroundPermissionsAsync();
      return backgroundStatus === 'granted';
    }
    return false;
  },

  // Start background tracking for a specific contract
  startTracking: async (contractId: string) => {
    const isRegistered = await TaskManager.isTaskRegisteredAsync(LOCATION_TASK_NAME);
    if (!isRegistered) {
      console.log('Registering location task for contract:', contractId);
      await Location.startLocationUpdatesAsync(LOCATION_TASK_NAME, {
        accuracy: Location.Accuracy.Balanced,
        timeInterval: 30000, // 30 seconds (was 10s, reducing server request frequency)
        distanceInterval: 50, // 50 meters
        deferredUpdatesInterval: 30000,
        foregroundService: {
          notificationTitle: 'KrushiMitra Driver Tracking',
          notificationBody: 'Your location is being shared with the buyer for this delivery.',
          notificationColor: '#1B5E20',
        },
      });
    }
  },

  // Stop background tracking
  stopTracking: async () => {
    const isRegistered = await TaskManager.isTaskRegisteredAsync(LOCATION_TASK_NAME);
    if (isRegistered) {
      await Location.stopLocationUpdatesAsync(LOCATION_TASK_NAME);
    }
  },
};

// Define the background task
TaskManager.defineTask(LOCATION_TASK_NAME, async ({ data, error }: any) => {
  if (error) {
    console.error('Location Task Error:', error);
    return;
  }
  if (data) {
    const { locations } = data;
    const location = locations[0];
    if (location) {
      try {
        console.log('Updating background location:', location.coords);
        // We need to store the active contract ID somewhere accessible to the task
        // For simplicity, we can have the backend handle "active job" for the logged-in driver
        await api.updateDriverLocation({
          latitude: location.coords.latitude,
          longitude: location.coords.longitude,
          heading: location.coords.heading,
          speed: location.coords.speed,
        });
      } catch (err) {
        console.error('Failed to sync location to server:', err);
      }
    }
  }
});
