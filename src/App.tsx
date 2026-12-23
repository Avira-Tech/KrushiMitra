import React, { useEffect, useRef, useState } from 'react';
import { StatusBar as ExpoStatusBar } from 'expo-status-bar';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useFonts } from 'expo-font';
import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  Animated,
  Dimensions,
  Platform,
  StatusBar,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { StripeProvider } from '@stripe/stripe-react-native';

import { AppProvider, useApp } from './store/AppContext';
import AppNavigator from './navigation/AppNavigator';
import { SecuritySetupModal } from './components/shared/SecuritySetupModal';
import { ErrorBoundary } from './components/shared/ErrorBoundary';
import { ensureCleanInstallState } from './services/reinstallHygiene';
import { Colors, FontSize, Spacing, Shadows } from '../src/constants/theme';
import * as Linking from 'expo-linking';
import {
  registerForPushNotificationsAsync,
  saveTokenToBackend,
  handleNotificationClick,
} from './utils/notificationHelper';
import { navigationRef, navigate } from './navigation/navigationRef';
import './services/LocationService';

import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from './services/queryClient';
import { AuthProvider } from './store/AuthContext'; // Define background tasks
import { rf, rp, rs, sw, isTablet, isSmallPhone } from './utils/responsive';

if (!__DEV__) {
  console.log = () => {};
  console.info = () => {};
  console.warn = () => {};
  console.debug = () => {};
}

const { width } = Dimensions.get('window');
const linking = {
  prefixes: ['krushimitra://'],
  config: {
    screens: {
      PaymentSuccess: 'payment-success',
    },
  },
};
// ─── Splash Screen ──────────────────────────────────────────────────────────
function SplashScreen({ onFinish }: { onFinish: () => void }) {
  const logoScale = useRef(new Animated.Value(0.6)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const contentOpacity = useRef(new Animated.Value(0)).current;
  const progressAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.parallel([
        Animated.spring(logoScale, {
          toValue: 1,
          useNativeDriver: true,
          tension: 30,
          friction: 8,
        }),
        Animated.timing(logoOpacity, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true,
        }),
      ]),
      Animated.parallel([
        Animated.timing(contentOpacity, {
          toValue: 1,
          duration: 600,
          useNativeDriver: true,
        }),
        Animated.timing(progressAnim, {
          toValue: 1,
          duration: 1800,
          useNativeDriver: false,
        }),
      ]),
    ]).start(() => {
      setTimeout(onFinish, 500);
    });
  }, []);

  const progressBarWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, sw(0.5)],
  });

  return (
    <LinearGradient colors={[Colors.primaryDark, Colors.primary, '#2E7D32']} style={styles.splash}>
      {/* Decorative Persona Layers */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <View
          style={[
            styles.circle,
            {
              width: 350,
              height: 350,
              top: -120,
              right: -100,
              opacity: 0.1,
              backgroundColor: '#FFF',
            },
          ]}
        />
        <View
          style={[
            styles.circle,
            {
              width: 200,
              height: 200,
              bottom: -50,
              left: -60,
              opacity: 0.05,
              backgroundColor: '#FFF',
            },
          ]}
        />
      </View>

      <Animated.View
        style={{
          transform: [{ scale: logoScale }],
          opacity: logoOpacity,
          alignItems: 'center',
        }}
      >
        <View style={styles.splashLogoCircle}>
          <Text style={styles.splashLogoEmoji}>🌾</Text>
        </View>
      </Animated.View>

      <Animated.View style={{ opacity: contentOpacity, alignItems: 'center', width: '100%' }}>
        <Text style={styles.splashAppName}>KrushiMitra</Text>
        <View style={styles.taglineDivider} />
        <Text style={styles.splashTagline}>
          Empowering Farmers{'\n'}Through Direct Digital Trade
        </Text>

        <View style={styles.splashProgressWrapper}>
          <View style={styles.splashProgressTrack}>
            <Animated.View style={[styles.splashProgressBar, { width: progressBarWidth }]} />
          </View>
          <Text style={styles.loadingText}>Syncing Network...</Text>
        </View>
      </Animated.View>

      <Text style={styles.splashVersion}>SECURE BUILD v1.0.26 · 2026</Text>
    </LinearGradient>
  );
}

// ─── Offline Shield Banner ───────────────────────────────────────────────────
function OfflineBanner() {
  const { state } = useApp();
  const insets = useSafeAreaInsets();
  const slideAnim = useRef(new Animated.Value(-120)).current;

  const show = state.isOffline || state.isLowNetwork;

  useEffect(() => {
    Animated.spring(slideAnim, {
      toValue: show ? 0 : -120,
      useNativeDriver: true,
      tension: 50,
      friction: 9,
    }).start();
  }, [show]);

  return (
    <Animated.View
      style={[
        styles.offlineShield,
        {
          transform: [{ translateY: slideAnim }],
          paddingTop: Math.max(insets.top, 15),
          backgroundColor: state.isOffline ? '#D32F2F' : '#FF9800', // Red for offline, Orange for poor connection
        },
      ]}
    >
      <View style={styles.shieldContent}>
        <Ionicons name={state.isOffline ? 'warning' : 'cellular-outline'} size={18} color="#FFF" />
        <Text style={styles.offlineText}>
          {state.isOffline ? 'No Internet Connection' : 'Weak Network Signal'}
        </Text>
      </View>
    </Animated.View>
  );
}

function GlobalError() {
  const { state, dispatch, fetchData } = useApp();
  if (!state.error) return null;

  return (
    <View style={styles.errorOverlay}>
      <View style={styles.errorBox}>
        <View style={styles.errorIconWrap}>
          <Ionicons name="alert-circle" size={32} color="#D32F2F" />
        </View>
        <Text style={styles.errorTitle}>Sync Interrupted</Text>
        <Text style={styles.errorMsg}>{state.error}</Text>
        <TouchableOpacity
          style={styles.retryBtn}
          activeOpacity={0.8}
          onPress={() => {
            dispatch({ type: 'SET_ERROR', payload: null });
            fetchData();
          }}
        >
          <Text style={styles.retryBtnText}>Retry Connection</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ─── App Container ────────────────────────────────────────────────────────────
function MainContent() {
  const { state } = useApp();
  const notificationListener = useRef<any>(null);
  const responseListener = useRef<any>(null);
  const [showAcceptanceModal, setShowAcceptanceModal] = useState(false);
  const [activeContract, setActiveContract] = useState<any>(null);

  useEffect(() => {
    if (__DEV__ && !process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY) {
      console.warn('[Stripe] Missing EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY in .env file.');
    }
  }, []);

  useEffect(() => {
    const ConstantsModule = require('expo-constants');
    const Constants = ConstantsModule.default || ConstantsModule;

    if (Constants?.executionEnvironment === 'storeClient') {
      return;
    }

    if (state.isAuthenticated && state.user) {
      registerForPushNotificationsAsync()
        .then((token) => {
          if (token) saveTokenToBackend(token);
        })
        .catch((err) => console.log('[App] Notification registration failed:', err));
    }

    let Notifications;
    try {
      Notifications = require('expo-notifications');
      notificationListener.current = Notifications.addNotificationReceivedListener(
        (notification: any) => {
          const { title, body } = notification.request.content;
          Alert.alert(title || 'Notification', body || '');
        },
      );
      responseListener.current = Notifications.addNotificationResponseReceivedListener(
        (response: any) => {
          handleNotificationClick(response, { navigate });
        },
      );
    } catch (expoErr) {
      console.log('Expo Notifications error:', expoErr);
    }

    return () => {
      if (notificationListener.current) notificationListener.current.remove();
      if (responseListener.current) responseListener.current.remove();
    };
  }, [state.isAuthenticated, state.user?._id]);

  useEffect(() => {
    if (state.isAuthenticated && state.user?.role === 'buyer') {
      const newAccepted = state.contracts.find(
        (c: any) => c.payment?.status === 'awaiting_buyer' && c.transport?.status === 'none',
      );
      if (newAccepted && !activeContract) {
        setActiveContract(newAccepted);
        setShowAcceptanceModal(true);
      }
    }
  }, [state.contracts, state.isAuthenticated, state.user?.role]);

  return (
    <View style={{ flex: 1 }}>
      <StripeProvider
        publishableKey={process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY || ''}
        merchantIdentifier="merchant.com.krushimitra"
      >
        <NavigationContainer linking={linking} ref={navigationRef}>
          <AppNavigator />
          <ExpoStatusBar style="light" />

          {showAcceptanceModal && activeContract && (
            <View style={styles.modalOverlay}>
              <View style={styles.acceptanceCard}>
                <LinearGradient
                  colors={[Colors.primary, '#2E7D32']}
                  style={styles.acceptanceHeader}
                >
                  <Text style={styles.acceptanceEmoji}>🎉</Text>
                  <Text style={styles.acceptanceTitle}>Offer Accepted!</Text>
                </LinearGradient>
                <View style={styles.acceptanceBody}>
                  <Text style={styles.acceptanceText}>
                    Great news! The farmer has accepted your offer for{' '}
                    <Text style={{ fontWeight: '800' }}>{activeContract.cropName}</Text>.
                  </Text>
                  <Text style={styles.acceptanceSubtext}>
                    Please select a transport partner and complete the payment to secure the deal in
                    escrow.
                  </Text>

                  <TouchableOpacity
                    style={styles.acceptanceBtn}
                    onPress={() => {
                      setShowAcceptanceModal(false);
                      navigate('Payment', { contractId: activeContract._id || activeContract.id });
                    }}
                  >
                    <Text style={styles.acceptanceBtnText}>Go to Payment & Transport</Text>
                    <Ionicons name="arrow-forward" size={18} color={Colors.white} />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.acceptanceClose}
                    onPress={() => setShowAcceptanceModal(false)}
                  >
                    <Text style={styles.acceptanceCloseText}>Maybe Later</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          )}
        </NavigationContainer>
      </StripeProvider>
      <OfflineBanner />
      <GlobalError />
      <SecuritySetupModal />
    </View>
  );
}

export default function App() {
  const [fontsLoaded] = useFonts({
    ...Ionicons.font,
    ...MaterialIcons.font,
    ...FontAwesome.font,
  });
  const [splashDone, setSplashDone] = useState(false);

  useEffect(() => {
    ensureCleanInstallState();
  }, []);

  if (!fontsLoaded) {
    return (
      <View style={[styles.splash, { backgroundColor: Colors.primaryDark }]}>
        <ActivityIndicator color="#FFF" size="large" />
      </View>
    );
  }

  if (!splashDone) {
    return <SplashScreen onFinish={() => setSplashDone(true)} />;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <AppProvider>
              <ErrorBoundary>
                <MainContent />
              </ErrorBoundary>
            </AppProvider>
          </AuthProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  circle: {
    position: 'absolute',
    borderRadius: 999,
  },
  splashLogoCircle: {
    width: isSmallPhone ? rs(100) : isTablet ? rs(160) : rs(130),
    height: isSmallPhone ? rs(100) : isTablet ? rs(160) : rs(130),
    borderRadius: isSmallPhone ? rs(50) : isTablet ? rs(80) : rs(65),
    backgroundColor: 'rgba(255,255,255,0.18)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.3)',
    marginBottom: Spacing.xl,
    ...Shadows.md,
  },
  splashLogoEmoji: {
    fontSize: isSmallPhone ? rf(48) : isTablet ? rf(80) : rf(65),
  },
  splashAppName: {
    fontSize: isSmallPhone ? rf(36) : isTablet ? rf(64) : rf(52),
    fontWeight: '900',
    color: Colors.white,
    letterSpacing: -1.5,
  },
  taglineDivider: {
    width: rs(40),
    height: 4,
    backgroundColor: '#FFD54F',
    borderRadius: 2,
    marginVertical: rp(15),
  },
  splashTagline: {
    fontSize: isTablet ? rf(20) : rf(16),
    color: 'rgba(255,255,255,0.9)',
    textAlign: 'center',
    lineHeight: isTablet ? rf(28) : rf(24),
    fontWeight: '600',
    marginBottom: rp(40),
    paddingHorizontal: rp(20),
  },
  splashProgressWrapper: {
    alignItems: 'center',
  },
  splashProgressTrack: {
    width: sw(0.5),
    height: 6,
    backgroundColor: 'rgba(0,0,0,0.2)',
    borderRadius: 10,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  splashProgressBar: {
    height: '100%',
    backgroundColor: '#FFF',
    borderRadius: 10,
  },
  loadingText: {
    marginTop: rp(12),
    fontSize: rf(11),
    color: 'rgba(255,255,255,0.6)',
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  splashVersion: {
    position: 'absolute',
    bottom: rp(40),
    fontSize: rf(10),
    fontWeight: '800',
    color: 'rgba(255,255,255,0.3)',
    letterSpacing: 2,
  },
  offlineShield: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    backgroundColor: '#D32F2F',
    paddingBottom: rp(12),
    paddingHorizontal: rp(20),
    zIndex: 9999,
    borderBottomLeftRadius: rs(20),
    borderBottomRightRadius: rs(20),
    ...Shadows.md,
  },
  shieldContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: rp(10),
  },
  offlineText: {
    fontSize: rf(13),
    color: '#FFF',
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  errorOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: rp(30),
    zIndex: 10000,
  },
  errorBox: {
    width: '100%',
    backgroundColor: '#FFF',
    borderRadius: rs(24),
    padding: rp(24),
    alignItems: 'center',
    ...Shadows.lg,
  },
  errorIconWrap: {
    width: rs(64),
    height: rs(64),
    borderRadius: rs(32),
    backgroundColor: '#FFEBEE',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: rp(16),
  },
  errorTitle: {
    fontSize: rf(20),
    fontWeight: '900',
    color: Colors.text,
    marginBottom: rp(8),
  },
  errorMsg: {
    fontSize: rf(14),
    color: Colors.textSecondary,
    textAlign: 'center',
    marginBottom: rp(24),
    lineHeight: rf(20),
  },
  retryBtn: {
    width: '100%',
    height: rs(52),
    backgroundColor: Colors.primary,
    borderRadius: rs(16),
    justifyContent: 'center',
    alignItems: 'center',
    ...Shadows.md,
  },
  retryBtnText: {
    fontSize: rf(16),
    fontWeight: '800',
    color: '#FFF',
  },

  modalOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: rp(24),
    zIndex: 20000,
  },
  acceptanceCard: {
    width: '100%',
    maxWidth: isTablet ? 520 : '100%',
    backgroundColor: Colors.white,
    borderRadius: rs(28),
    overflow: 'hidden',
    ...Shadows.lg,
  },
  acceptanceHeader: {
    paddingVertical: rp(30),
    alignItems: 'center',
  },
  acceptanceEmoji: {
    fontSize: rf(48),
    marginBottom: rp(10),
  },
  acceptanceTitle: {
    fontSize: rf(22),
    fontWeight: '900',
    color: Colors.white,
  },
  acceptanceBody: {
    padding: rp(24),
    alignItems: 'center',
  },
  acceptanceText: {
    fontSize: rf(17),
    color: Colors.text,
    textAlign: 'center',
    marginBottom: rp(12),
    lineHeight: rf(26),
  },
  acceptanceSubtext: {
    fontSize: rf(13),
    color: Colors.textSecondary,
    textAlign: 'center',
    marginBottom: rp(24),
    lineHeight: rf(20),
  },
  acceptanceBtn: {
    width: '100%',
    backgroundColor: Colors.primary,
    height: rs(54),
    borderRadius: rs(16),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: rp(10),
    ...Shadows.md,
  },
  acceptanceBtnText: {
    fontSize: rf(15),
    fontWeight: '800',
    color: Colors.white,
  },
  acceptanceClose: {
    marginTop: rp(16),
    paddingVertical: rp(10),
  },
  acceptanceCloseText: {
    fontSize: rf(14),
    color: Colors.textLight,
    fontWeight: '700',
  },
});
