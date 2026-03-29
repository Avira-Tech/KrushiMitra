import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  Animated,
  Platform,
  StatusBar,
  FlatList,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors, FontSize, Spacing, BorderRadius, Shadows } from '../../constants/theme';
import Ionicons from '@expo/vector-icons/Ionicons';
import { ScreenWrapper } from '../../components/shared/ScreenWrapper';
import { rf, rp, rs, sw, sh, isTablet, isSmallPhone } from '../../utils/responsive';

const SLIDES = [
  {
    id: '1',
    title: 'Welcome to KrushiMitra',
    description: 'The direct bridge between Indian farmers and verified buyers.',
    icon: '🌾',
    color: ['#1B5E20', '#2E7D32'],
  },
  {
    id: '2',
    title: 'List Your Crops',
    description: 'Add your crops with photos and details to reach thousands of buyers instantly.',
    icon: '📦',
    color: ['#2E7D32', '#2E7D32'],
  },
  {
    id: '3',
    title: 'Real-time Mandi Prices',
    description: 'Stay updated with the latest APMC prices to sell at the best rates.',
    icon: '📈',
    color: ['#2E7D32', '#2E7D32'],
  },
  {
    id: '4',
    title: 'Secure Trading',
    description: 'Integrated payments and digital contracts for 100% safe transactions.',
    icon: '🔒',
    color: ['#1B5E20', '#388E3C'],
  },
];

export default function WelcomeScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const [currentIndex, setCurrentIndex] = useState(0);
  const flatListRef = useRef<FlatList>(null);

  // Animation refs
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 1000,
      useNativeDriver: true,
    }).start();
  }, []);

  const handleNext = () => {
    if (currentIndex < SLIDES.length - 1) {
      flatListRef.current?.scrollToIndex({
        index: currentIndex + 1,
        animated: true,
      });
    } else {
      // Last slide - go to login
      navigation.navigate('Login');
    }
  };

  const handleSkip = () => {
    navigation.navigate('Login');
  };

  const renderSlide = ({ item }: { item: (typeof SLIDES)[0] }) => (
    <View style={styles.slide}>
      <View style={styles.logoCircle}>
        <Text style={styles.logoEmoji}>{item.icon}</Text>
      </View>
      <Text style={styles.appName}>{item.title}</Text>
      <View style={styles.taglineDivider} />
      <Text style={styles.tagline}>{item.description}</Text>
    </View>
  );

  return (
    <ScreenWrapper backgroundColor={Colors.primaryDark} scrollable={false} headerTransparent>
      <StatusBar barStyle="light-content" />
      <LinearGradient colors={SLIDES[currentIndex].color as any} style={styles.container}>
        <View
          style={[
            styles.content,
            { paddingTop: insets.top + 60, paddingBottom: insets.bottom + 20 },
          ]}
        >
          <TouchableOpacity style={styles.skipBtn} onPress={handleSkip}>
            <Text style={styles.skipBtnText}>Skip</Text>
          </TouchableOpacity>

          <FlatList
            ref={flatListRef}
            data={SLIDES}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={(e) => {
              const index = Math.round(e.nativeEvent.contentOffset.x / Dimensions.get('window').width);
              setCurrentIndex(index);
            }}
            renderItem={renderSlide}
            keyExtractor={(item) => item.id}
          />

          <View style={styles.footer}>
            <View style={styles.pagination}>
              {SLIDES.map((_, i) => (
                <View
                  key={i}
                  style={[styles.paginationDot, i === currentIndex && styles.activeDot]}
                />
              ))}
            </View>

            <TouchableOpacity style={styles.mainBtn} onPress={handleNext} activeOpacity={0.8}>
              <Text style={styles.mainBtnText}>
                {currentIndex === SLIDES.length - 1 ? 'Get Started' : 'Next'}
              </Text>
              <Ionicons
                name="arrow-forward"
                size={20}
                color={Colors.primaryDark}
                style={{ marginLeft: 8 }}
              />
            </TouchableOpacity>

            <TouchableOpacity style={styles.loginLink} onPress={() => navigation.navigate('Login')}>
              <Text style={styles.loginLinkText}>
                Already have an account?{' '}
                <Text style={{ fontWeight: 'bold', textDecorationLine: 'underline' }}>Login</Text>
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </LinearGradient>
    </ScreenWrapper>
  );
}

const LOGO_SIZE = isSmallPhone ? rs(100) : isTablet ? rs(180) : rs(140);
const EMOJI_SIZE = isSmallPhone ? rf(50) : isTablet ? rf(90) : rf(70);

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { flex: 1, zIndex: 10 },
  skipBtn: {
    position: 'absolute',
    top: rp(60),
    right: rp(20),
    zIndex: 20,
    paddingHorizontal: rp(14),
    paddingVertical: rp(8),
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: rs(12),
  },
  skipBtnText: { color: Colors.white, fontWeight: '700', fontSize: rf(14) },
  slide: {
    width: sw(1), // always full screen width
    alignItems: 'center',
    paddingHorizontal: isTablet ? sw(0.15) : rp(36),
    justifyContent: 'center',
  },
  logoCircle: {
    width: LOGO_SIZE,
    height: LOGO_SIZE,
    borderRadius: LOGO_SIZE / 2,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.3)',
    marginBottom: rp(32),
    ...Shadows.md,
  },
  logoEmoji: { fontSize: EMOJI_SIZE },
  appName: {
    fontSize: isSmallPhone ? rf(24) : isTablet ? rf(38) : rf(30),
    fontWeight: '900',
    color: Colors.white,
    textAlign: 'center',
  },
  taglineDivider: {
    width: rp(40),
    height: 4,
    backgroundColor: '#FFD54F',
    borderRadius: 2,
    marginVertical: rp(16),
  },
  tagline: {
    fontSize: isTablet ? rf(20) : rf(16),
    color: 'rgba(255,255,255,0.9)',
    textAlign: 'center',
    fontWeight: '600',
    lineHeight: isTablet ? rf(28) : rf(24),
  },

  footer: { paddingHorizontal: rp(24), paddingBottom: rp(32) },
  pagination: { flexDirection: 'row', justifyContent: 'center', marginBottom: rp(24), gap: rp(8) },
  paginationDot: { width: rs(8), height: rs(8), borderRadius: rs(4), backgroundColor: 'rgba(255,255,255,0.3)' },
  activeDot: { width: rs(24), backgroundColor: Colors.white },

  mainBtn: {
    backgroundColor: Colors.white,
    borderRadius: rs(18),
    paddingVertical: rp(16),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.md,
  },
  mainBtnText: { fontSize: rf(17), fontWeight: '900', color: Colors.primaryDark },

  loginLink: { marginTop: rp(16), alignItems: 'center' },
  loginLinkText: { color: 'rgba(255,255,255,0.8)', fontSize: rf(13) },
});
