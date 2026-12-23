import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../../store/AppContext';
import { getQueue } from '../../services/OfflineQueue';

export const OfflineStatusBanner: React.FC = () => {
  const insets = useSafeAreaInsets();
  const { state } = useApp();
  const isOffline = state.isOffline;
  const [queuedCount, setQueuedCount] = useState<number>(0);
  const [showSyncedMsg, setShowSyncedMsg] = useState<boolean>(false);
  const [prevOffline, setPrevOffline] = useState<boolean>(false);
  const fadeAnim = useState(new Animated.Value(0))[0];

  useEffect(() => {
    let isMounted = true;
    const checkQueue = async () => {
      const queue = await getQueue();
      if (isMounted) setQueuedCount(queue.length);
    };

    checkQueue();
    const interval = setInterval(checkQueue, 3000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [isOffline]);

  useEffect(() => {
    if (isOffline) {
      setShowSyncedMsg(false);
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }).start();
    } else if (prevOffline && !isOffline) {
      setShowSyncedMsg(true);
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }).start();

      const timer = setTimeout(() => {
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 400,
          useNativeDriver: true,
        }).start(() => setShowSyncedMsg(false));
      }, 3500);

      return () => clearTimeout(timer);
    } else if (!isOffline && !showSyncedMsg) {
      fadeAnim.setValue(0);
    }
    setPrevOffline(isOffline);
  }, [isOffline]);

  if (!isOffline && !showSyncedMsg) return null;

  return (
    <Animated.View
      style={[
        styles.banner,
        { paddingTop: Math.max(insets.top, 6) },
        isOffline ? styles.bannerOffline : styles.bannerSynced,
        { opacity: fadeAnim },
      ]}
    >
      <MaterialCommunityIcons
        name={isOffline ? 'wifi-off' : 'check-circle-outline'}
        size={18}
        color="#FFFFFF"
        style={styles.icon}
      />
      <Text style={styles.text}>
        {isOffline
          ? `Working Offline — ${queuedCount} action${queuedCount === 1 ? '' : 's'} queued for auto-sync`
          : '✅ Connection restored — All data synced!'}
      </Text>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    paddingHorizontal: 16,
    width: '100%',
    zIndex: 9999,
  },
  bannerOffline: {
    backgroundColor: '#D97706', // Amber 600
  },
  bannerSynced: {
    backgroundColor: '#059669', // Emerald 600
  },
  icon: {
    marginRight: 8,
  },
  text: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
});
