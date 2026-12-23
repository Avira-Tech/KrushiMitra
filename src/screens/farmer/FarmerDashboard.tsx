import React, { useRef, useEffect, useState, useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Animated,
  Dimensions,
  RefreshControl,
  Platform,
  Image,
} from 'react-native';
import { DynamicText } from '../../components/shared/DynamicText';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import Skeleton from '../../components/shared/Skeleton';
import { Colors, FontSize, Spacing, BorderRadius, Shadows, Typography } from '../../constants/theme';
import { MandiTicker, StatusBadge } from '../../components/ui';
import { useApp } from '../../store/AppContext';
import api from '../../services/api';
import FeatureTour from '../../components/shared/FeatureTour';
import { ScreenWrapper } from '../../components/shared/ScreenWrapper';
import { rf, rp, rs, gridColumnWidth, isTablet, screenWidth } from '../../utils/responsive';

const { width } = Dimensions.get('window');

export default function FarmerDashboard({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const { state, fetchData, getColors } = useApp();
  const colors = getColors();
  const isDark = colors.isDark;

  const avatarBgColors = [
    '#F44336',
    '#E91E63',
    '#9C27B0',
    '#673AB7',
    '#3F51B5',
    '#2196F3',
    '#009688',
    '#4CAF50',
    '#8BC34A',
    '#FF9800',
    '#795548',
  ];
  const getAvatarBg = (name: string) => {
    const code = (name || 'F').charCodeAt(0) % avatarBgColors.length;
    return avatarBgColors[code];
  };

  const [refreshing, setRefreshing] = useState(false);
  const [payoutSummary, setPayoutSummary] = useState<any>(null);
  const [isAmountVisible, setIsAmountVisible] = useState(false);
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(20)).current;

  const fetchPayoutData = async () => {
    if (!state.isAuthenticated || !state.token) return;
    try {
      const res = await api.getPayoutSummary();
      if (res.success) setPayoutSummary(res.data);
    } catch (e) {
      console.log('Failed to fetch payout summary');
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchPayoutData();
    }, []),
  );

  const runEntryAnimation = useCallback(() => {
    fadeAnim.setValue(0);
    slideAnim.setValue(20);
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 600,
        useNativeDriver: true,
      }),
      Animated.spring(slideAnim, {
        toValue: 0,
        tension: 50,
        friction: 7,
        useNativeDriver: true,
      }),
    ]).start();
  }, [fadeAnim, slideAnim]);

  useEffect(() => {
    runEntryAnimation();
  }, [runEntryAnimation]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await fetchData();
      await fetchPayoutData();
      await new Promise((resolve) => setTimeout(resolve, 500));
      runEntryAnimation();
    } catch (error) {
      console.error('Refresh failed:', error);
    } finally {
      setRefreshing(false);
    }
  }, [fetchData, runEntryAnimation]);

  const formatCurrency = (amount: number) => {
    const value = Number(amount) || 0;
    if (value >= 100000) {
      return `₹${(value / 100000).toFixed(2)}L`;
    }
    return `₹${value.toLocaleString('en-IN', {
      maximumFractionDigits: 2,
      minimumFractionDigits: 2,
    })}`;
  };

  const myCrops = (state.crops || []).filter(
    (c) => c.farmerId === state.user?.id || c.farmerId === 'f_demo',
  );
  const myOffers = (state.offers || []).filter(
    (o) => o.farmerId === state.user?.id || o.farmerId === 'f1',
  );
  const pendingOffersCount =
    state.farmerAnalytics?.offers?.pending ||
    (myOffers || []).filter((o) => o.status === 'pending').length;
  const totalRevenue =
    state.farmerAnalytics?.summary?.totalRevenue || payoutSummary?.totalRevenue || 0;
  const totalOrders = state.farmerAnalytics?.contracts?.completed || (state.contracts || []).length;

  const pendingBalance = Math.max(
    0,
    totalRevenue - ((payoutSummary?.availableBalance || 0) + (payoutSummary?.withdrawnAmount || 0)),
  );

  // Updated Quick Actions with Gov Scheme and Payment
  const quickActions = [
    {
      icon: '🗺️',
      label: 'Market Map',
      color: '#00897B',
      onPress: () => navigation.navigate('MarketMap'),
    },
    {
      icon: '➕',
      label: 'Add Crop',
      color: colors.primary,
      onPress: () => navigation.navigate('AddCrop'),
    },
    {
      icon: '📊',
      label: 'Mandi Price',
      color: colors.secondary,
      onPress: () => navigation.navigate('MandiPrices'),
    },
    {
      icon: '⛅',
      label: 'Weather',
      color: colors.accent,
      onPress: () => navigation.navigate('Weather'),
    },
    {
      icon: '📄',
      label: 'Contracts',
      color: Colors.adminPurple,
      onPress: () => navigation.navigate('Contracts'),
    },
    {
      icon: '🏛️',
      label: 'Gov. Schemes',
      color: '#F9A825',
      onPress: () => navigation.navigate('GovtSchemes'),
    },
    {
      icon: '🏦',
      label: 'Bank Detail',
      color: '#2E7D32',
      onPress: () => navigation.navigate('BankDetails'),
    },
    {
      icon: '💰',
      label: 'Withdrawal',
      color: colors.primary,
      onPress: () => navigation.navigate('Withdrawal'),
    },
  ];

  const tourSteps = [
    {
      title: 'Welcome to your Farm Hub',
      description: 'This is your central control center for selling crops and tracking earnings.',
      icon: '🌾',
    },
    {
      title: 'Track Market Prices',
      description:
        'Stay updated with real-time Mandi prices to ensure you always sell at the best rates.',
      icon: '📈',
    },
    {
      title: 'Manage Everything',
      description:
        'Easily add new crops, view your listings, and check weather updates from Quick Actions.',
      icon: '⚡',
    },
  ];

  if (state.isLoading && !refreshing && !state.user) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <View
          style={[
            styles.header,
            { paddingTop: insets.top + 12, height: 180, backgroundColor: colors.primary },
          ]}
        >
          <Skeleton
            width={150}
            height={30}
            variant="text"
            style={{ marginBottom: 10, backgroundColor: 'rgba(255,255,255,0.2)' }}
          />
          <Skeleton
            width={100}
            height={20}
            variant="text"
            style={{ backgroundColor: 'rgba(255,255,255,0.1)' }}
          />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 30 }}>
            <Skeleton width={80} height={40} style={{ backgroundColor: 'rgba(255,255,255,0.1)' }} />
            <Skeleton width={80} height={40} style={{ backgroundColor: 'rgba(255,255,255,0.1)' }} />
            <Skeleton width={80} height={40} style={{ backgroundColor: 'rgba(255,255,255,0.1)' }} />
          </View>
        </View>
        <ScrollView style={{ padding: Spacing.md }}>
          <Skeleton height={100} style={{ marginBottom: 20 }} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            <Skeleton width={(width - 50) / 3} height={80} />
            <Skeleton width={(width - 50) / 3} height={80} />
            <Skeleton width={(width - 50) / 3} height={80} />
          </View>
          <Skeleton height={150} style={{ marginTop: 20 }} />
          <Skeleton height={200} style={{ marginTop: 20 }} />
        </ScrollView>
      </View>
    );
  }

  if (!state.user) return null;

  return (
    <ScreenWrapper
      backgroundColor={colors.background}
      scrollable={true}
      contentContainerStyle={{ paddingBottom: 100 }}
      headerTransparent
    >
      <FeatureTour steps={tourSteps} tourKey="farmer_dashboard_tour" />
      <LinearGradient
        colors={[colors.primaryDark, colors.primary]}
        style={[styles.header, { paddingTop: insets.top + 12 }]}
      >
        <View style={styles.headerContent}>
          <View>
            <DynamicText style={styles.greeting}>Jai Kisan! 🌾</DynamicText>
            <DynamicText style={styles.userName}>{state.user?.name || 'Farmer'}</DynamicText>
            <View style={styles.headerBadgeRow}>
              <StatusBadge
                status={state.user?.isVerified ? 'approved' : state.user?.verificationStatus || 'pending'}
                label={state.user?.isVerified ? 'Verified Farmer' : 'Pending KYC'}
                compact
              />
              {state.user?.rating?.count > 0 && (
                <View style={styles.ratingBadge}>
                  <Ionicons name="star" size={12} color="#FFD700" />
                  <DynamicText style={styles.ratingBadgeText}>
                    {state.user.rating.average} ({state.user.rating.count})
                  </DynamicText>
                </View>
              )}
            </View>
          </View>
          <View style={styles.headerRight}>
            <TouchableOpacity
              style={styles.notifBtn}
              onPress={() => navigation.navigate('Notifications')}
            >
              <Ionicons name="notifications-outline" size={26} color={Colors.white} />
              {state.unreadCount > 0 && (
                <View style={styles.notifBadge}>
                  <DynamicText style={styles.notifBadgeText}>{state.unreadCount}</DynamicText>
                </View>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.avatarBtn,
                !state.user?.avatar && { backgroundColor: getAvatarBg(state.user?.name || 'F') },
              ]}
              onPress={() => navigation.navigate('Profile')}
            >
              {state.user?.avatar ? (
                <Image source={{ uri: state.user.avatar }} style={styles.avatarImage} />
              ) : (
                <DynamicText style={styles.avatarText}>
                  {state.user?.name?.charAt(0) || 'F'}
                </DynamicText>
              )}
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <DynamicText style={[styles.statValue, Typography.tabular]}>
                {isAmountVisible ? formatCurrency(totalRevenue) : '₹ ••••••'}
              </DynamicText>
              <TouchableOpacity
                onPress={() => setIsAmountVisible(!isAmountVisible)}
                style={{ marginLeft: 6 }}
              >
                <Ionicons
                  name={isAmountVisible ? 'eye-off' : 'eye'}
                  size={16}
                  color="rgba(255,255,255,0.7)"
                />
              </TouchableOpacity>
            </View>
            <DynamicText style={styles.statLabel}>Revenue</DynamicText>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <DynamicText
              style={[
                styles.statValue,
                Typography.tabular,
                pendingOffersCount > 0 && { color: '#FFD54F' },
              ]}
            >
              {pendingOffersCount}
            </DynamicText>
            <DynamicText style={styles.statLabel}>New Offers</DynamicText>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <DynamicText style={[styles.statValue, Typography.tabular]}>{totalOrders}</DynamicText>
            <DynamicText style={styles.statLabel}>Orders</DynamicText>
          </View>
        </View>
      </LinearGradient>

      <Animated.View style={{ opacity: fadeAnim, transform: [{ translateY: slideAnim }] }}>
        {/* Security PIN Notification */}
        {(() => {
          if (!state.user?.pinUpdatedAt) return null;
          const lastUpdated = new Date(state.user.pinUpdatedAt);
          const now = new Date();
          const diffDays = Math.floor(
            Math.abs(now.getTime() - lastUpdated.getTime()) / (1000 * 60 * 60 * 24),
          );
          const remaining = 60 - diffDays;

          if (remaining <= 30) {
            const isExpired = remaining <= 0;
            return (
              <TouchableOpacity
                style={[
                  styles.securityBanner,
                  {
                    backgroundColor: isExpired ? '#FFF5F5' : '#EBF8FF',
                    borderColor: isExpired ? '#FED7D7' : '#BEE3F8',
                    margin: 16,
                    marginBottom: 0,
                  },
                ]}
                onPress={() => navigation.navigate('BankDetails')}
              >
                <View
                  style={[
                    styles.securityIcon,
                    { backgroundColor: isExpired ? '#E53E3E' : colors.primary },
                  ]}
                >
                  <Ionicons
                    name={isExpired ? 'alert-circle' : 'shield-checkmark'}
                    size={20}
                    color="#FFF"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <DynamicText
                    style={[styles.securityTitle, { color: isExpired ? '#C53030' : '#2C5282' }]}
                  >
                    {isExpired ? 'Security PIN Expired' : 'Update Security PIN'}
                  </DynamicText>
                  <DynamicText
                    style={[styles.securityDesc, { color: isExpired ? '#E53E3E' : '#4299E1' }]}
                  >
                    {isExpired
                      ? 'Your bank security PIN has expired. Update it now.'
                      : `Your security PIN will expire in ${remaining} days.`}
                  </DynamicText>
                </View>
                <Ionicons
                  name="chevron-forward"
                  size={18}
                  color={isExpired ? '#C53030' : '#4299E1'}
                />
              </TouchableOpacity>
            );
          }
          return null;
        })()}

        {/* Weather & Market Pulse Strip */}
        <View style={styles.section}>
          <TouchableOpacity
            style={styles.weatherCard}
            onPress={() => navigation.navigate('Weather')}
            activeOpacity={0.9}
          >
            <LinearGradient
              colors={[colors.primaryDark, colors.primary]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.weatherGradient}
            >
              <View style={styles.weatherInfo}>
                <View style={styles.weatherMain}>
                  <DynamicText style={[styles.weatherTemp, { color: Colors.white }]}>
                    {state.weatherData?.temperature || '--'}°
                  </DynamicText>
                  <View style={{ marginLeft: 10 }}>
                    <DynamicText style={[styles.weatherCity, { color: Colors.white }]}>
                      {state.weatherData?.city || 'Local'}
                    </DynamicText>
                    <DynamicText style={[styles.weatherDesc, { color: 'rgba(255,255,255,0.8)' }]}>
                      {state.weatherData?.description || 'Fetching weather...'}
                    </DynamicText>
                  </View>
                </View>
                <View style={styles.weatherStats}>
                  <View style={styles.weatherStatItem}>
                    <Ionicons name="water" size={14} color="#FFF" />
                    <DynamicText style={[styles.weatherStatText, { color: Colors.white }]}>
                      {state.weatherData?.humidity || 0}%
                    </DynamicText>
                  </View>
                  <View style={styles.weatherStatDivider} />
                  <View style={styles.weatherStatItem}>
                    <Ionicons name="umbrella" size={14} color="#FFF" />
                    <DynamicText style={[styles.weatherStatText, { color: Colors.white }]}>
                      {state.weatherData?.rainChance || 0}%
                    </DynamicText>
                  </View>
                </View>
              </View>
              <Ionicons name="chevron-forward" size={20} color="rgba(255,255,255,0.7)" />
            </LinearGradient>
          </TouchableOpacity>
        </View>

        <MandiTicker
          items={state.mandiPrices || []}
          onItemPress={() => navigation.navigate('MandiPrices')}
          onViewAll={() => navigation.navigate('MandiPrices')}
        />

        {pendingOffersCount > 0 && (
          <TouchableOpacity
            style={[
              styles.alertBanner,
              {
                backgroundColor: isDark ? colors.surface : '#FFF9C4',
                borderColor: isDark ? colors.border : '#FFF176',
              },
            ]}
            onPress={() => navigation.navigate('Offers')}
            activeOpacity={0.8}
          >
            <View style={styles.alertIcon}>
              <Text style={{ fontSize: 20 }}>💰</Text>
            </View>
            <View style={{ flex: 1 }}>
              <DynamicText style={[styles.alertTitle, { color: isDark ? colors.text : '#856404' }]}>
                Incoming Offers
              </DynamicText>
              <DynamicText
                style={[styles.alertSubtitle, { color: isDark ? colors.textSecondary : '#856404' }]}
              >
                You have {pendingOffersCount} buyers waiting for response
              </DynamicText>
            </View>
            <Ionicons name="arrow-forward-circle" size={24} color={colors.secondary} />
          </TouchableOpacity>
        )}

        {/* Finance Overview Card */}
        <View style={styles.section}>
          <TouchableOpacity
            style={styles.financeCard}
            onPress={() => navigation.navigate('Withdrawal')}
            activeOpacity={0.9}
          >
            <LinearGradient
              colors={isDark ? [colors.surface, colors.surface] : ['#FFFFFF', '#F1F8E9']}
              style={styles.financeGradient}
            >
              <TouchableOpacity
                style={[
                  styles.financeHeader,
                  pendingBalance > 0
                    ? {
                        borderBottomWidth: 1,
                        borderBottomColor: colors.border,
                        paddingBottom: 16,
                        marginBottom: 12,
                      }
                    : {},
                ]}
                onPress={() => navigation.navigate('Withdrawal')}
              >
                <View style={[styles.financeIconBg, { backgroundColor: colors.primary + '20' }]}>
                  <Ionicons name="wallet" size={24} color={colors.primary} />
                </View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <DynamicText style={[styles.financeLabel, { color: colors.textLight }]}>
                    Available for Withdrawal
                  </DynamicText>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <DynamicText style={[styles.financeAmount, { color: colors.text }]}>
                      {isAmountVisible
                        ? `₹${payoutSummary?.availableBalance?.toLocaleString('en-IN') || '0'}`
                        : '₹ ••••••'}
                    </DynamicText>
                    <TouchableOpacity
                      onPress={() => setIsAmountVisible(!isAmountVisible)}
                      style={{ marginLeft: 8 }}
                    >
                      <Ionicons
                        name={isAmountVisible ? 'eye-off' : 'eye'}
                        size={18}
                        color={colors.textLight}
                      />
                    </TouchableOpacity>
                  </View>
                </View>
                <Ionicons name="chevron-forward" size={20} color={colors.textLight} />
              </TouchableOpacity>

              {pendingBalance > 0 && (
                <View
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: 4,
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Ionicons
                      name="lock-closed"
                      size={14}
                      color={colors.textSecondary}
                      style={{ marginRight: 6 }}
                    />
                    <DynamicText
                      style={{ fontSize: 13, color: colors.textSecondary, fontWeight: '600' }}
                    >
                      In Escrow / Pending:
                    </DynamicText>
                  </View>
                  <Text style={{ fontSize: 15, color: colors.text, fontWeight: '800' }}>
                    {isAmountVisible ? `₹${pendingBalance.toLocaleString('en-IN')}` : '₹ •••'}
                  </Text>
                </View>
              )}

              {!payoutSummary?.hasBankDetails && state.user?.verificationStatus === 'approved' && (
                <View
                  style={[
                    styles.bankAlert,
                    { backgroundColor: isDark ? colors.border : '#FFF3E0' },
                  ]}
                >
                  <Ionicons name="alert-circle" size={16} color="#E65100" />
                  <DynamicText style={[styles.bankAlertText, { color: '#E65100' }]}>
                    Add bank details to withdraw
                  </DynamicText>
                  <TouchableOpacity onPress={() => navigation.navigate('BankDetails')}>
                    <DynamicText style={[styles.addBankBtn, { color: colors.primary }]}>
                      ADD NOW
                    </DynamicText>
                  </TouchableOpacity>
                </View>
              )}
            </LinearGradient>
          </TouchableOpacity>
        </View>

        <View style={styles.section}>
          <DynamicText style={[styles.sectionTitle, { color: colors.text }]}>
            Quick Actions
          </DynamicText>
          <View style={styles.quickActionsGrid}>
            {quickActions.map((action, i) => (
              <TouchableOpacity
                key={i}
                style={[
                  styles.quickAction,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
                onPress={action.onPress}
                activeOpacity={0.6}
              >
                <View
                  style={[
                    styles.quickActionIcon,
                    {
                      backgroundColor:
                        action.color === Colors.primary
                          ? colors.primary + '15'
                          : action.color + '12',
                    },
                  ]}
                >
                  <Text style={{ fontSize: 24 }}>{action.icon}</Text>
                </View>
                <DynamicText style={[styles.quickActionLabel, { color: colors.textSecondary }]}>
                  {action.label}
                </DynamicText>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <DynamicText style={[styles.sectionTitle, { color: colors.text }]}>
              Market Prices
            </DynamicText>
            <TouchableOpacity onPress={() => navigation.navigate('MandiPrices')}>
              <DynamicText style={[styles.seeAll, { color: colors.primary }]}>View All</DynamicText>
            </TouchableOpacity>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{
              paddingLeft: 2,
              paddingRight: Spacing.md,
            }}
          >
            {state.mandiPrices &&
              (state.mandiPrices || []).slice(0, 5).map((item, i) => (
                <View
                  key={i}
                  style={[
                    styles.mandiCard,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <DynamicText
                    style={[styles.mandiCommodity, { color: colors.text }]}
                    numberOfLines={1}
                  >
                    {item.commodity}
                  </DynamicText>
                  <DynamicText
                    style={[styles.mandiMarket, { color: colors.textSecondary }]}
                    numberOfLines={1}
                  >
                    {item.market}
                  </DynamicText>
                  <View style={styles.priceRow}>
                    <Text style={[styles.mandiPrice, { color: colors.primary }]}>
                      ₹{item.modalPrice}
                    </Text>
                    <DynamicText style={[styles.mandiUnit, { color: colors.textLight }]}>
                      /qt
                    </DynamicText>
                  </View>
                </View>
              ))}
          </ScrollView>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <DynamicText style={[styles.sectionTitle, { color: colors.text }]}>
              Your Active Crops
            </DynamicText>
            <TouchableOpacity onPress={() => navigation.navigate('MyListings')}>
              <DynamicText style={[styles.seeAll, { color: colors.primary }]}>Manage</DynamicText>
            </TouchableOpacity>
          </View>
          {myCrops.length > 0 ? (
            myCrops.slice(0, 3).map((crop) => (
              <TouchableOpacity
                key={crop.id}
                style={[
                  styles.cropRow,
                  { backgroundColor: colors.surface, borderBottomColor: colors.border },
                ]}
                onPress={() => navigation.navigate('CropDetail', { crop })}
                activeOpacity={0.7}
              >
                <View
                  style={[
                    styles.cropQualityDot,
                    {
                      backgroundColor: crop.quality === 'A' ? '#4CAF50' : '#FFA000',
                    },
                  ]}
                />
                <View style={{ flex: 1 }}>
                  <DynamicText style={[styles.cropRowName, { color: colors.text }]}>
                    {crop.name}
                  </DynamicText>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Text style={[styles.cropRowDetail, { color: colors.textSecondary }]}>
                      {crop.quantity} kg ·{' '}
                    </Text>
                    <DynamicText style={[styles.cropRowDetail, { color: colors.textSecondary }]}>
                      Grade{' '}
                    </DynamicText>
                    <Text style={[styles.cropRowDetail, { color: colors.textSecondary }]}>
                      {crop.quality}
                    </Text>
                  </View>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={[styles.cropRowPrice, { color: colors.primary }]}>
                    ₹{crop.pricePerKg}
                  </Text>
                  <DynamicText style={{ fontSize: 9, color: colors.textLight }}>per kg</DynamicText>
                </View>
              </TouchableOpacity>
            ))
          ) : (
            <TouchableOpacity
              style={[
                styles.addCropBtn,
                { borderColor: colors.primary, backgroundColor: colors.primary + '08' },
              ]}
              onPress={() => navigation.navigate('AddCrop')}
            >
              <Ionicons name="add-circle-outline" size={24} color={colors.primary} />
              <DynamicText style={[styles.addCropBtnText, { color: colors.primary }]}>
                List your first crop
              </DynamicText>
            </TouchableOpacity>
          )}
        </View>

        {/* Active Shipments Tracking Section */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <DynamicText style={[styles.sectionTitle, { color: colors.text }]}>
              Active Shipments
            </DynamicText>
            <TouchableOpacity onPress={() => navigation.navigate('Contracts')}>
              <DynamicText style={[styles.seeAll, { color: colors.primary }]}>
                Track All
              </DynamicText>
            </TouchableOpacity>
          </View>
          {(state.contracts || []).filter(
            (c) =>
              c.farmerId === state.user?.id &&
              c.status === 'active' &&
              c.deliveryStatus !== 'delivered',
          ).length > 0 ? (
            (state.contracts || [])
              .filter(
                (c) =>
                  c.farmerId === state.user?.id &&
                  c.status === 'active' &&
                  c.deliveryStatus !== 'delivered',
              )
              .slice(0, 2)
              .map((item, idx) => (
                <TouchableOpacity
                  key={idx}
                  style={[
                    styles.trackingCard,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                  onPress={() => navigation.navigate('TrackDelivery', { contract: item })}
                >
                  <View style={styles.trackingHeader}>
                    <View style={[styles.trackingIcon, { backgroundColor: colors.primary + '15' }]}>
                      <Ionicons name="bus" size={20} color={colors.primary} />
                    </View>
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <DynamicText style={[styles.trackingCrop, { color: colors.text }]}>
                        {item.cropName}
                      </DynamicText>
                      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        <DynamicText
                          style={[styles.trackingBuyer, { color: colors.textSecondary }]}
                        >
                          To:{' '}
                        </DynamicText>
                        <Text style={[styles.trackingBuyer, { color: colors.textSecondary }]}>
                          {item.buyerName}
                        </Text>
                      </View>
                    </View>
                    <View style={[styles.statusBadge, { backgroundColor: colors.primary + '15' }]}>
                      <Text style={[styles.statusBadgeText, { color: colors.primary }]}>
                        {item.deliveryStatus?.toUpperCase() || 'IN TRANSIT'}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.trackingFooter}>
                    <View style={[styles.progressBarBg, { backgroundColor: colors.border }]}>
                      <View
                        style={[
                          styles.progressBarFill,
                          {
                            width: item.deliveryStatus === 'in_transit' ? '60%' : '30%',
                            backgroundColor: colors.primary,
                          },
                        ]}
                      />
                    </View>
                    <DynamicText style={[styles.trackingEta, { color: colors.textLight }]}>
                      Estimated Arrival: Today
                    </DynamicText>
                  </View>
                </TouchableOpacity>
              ))
          ) : (
            <View style={[styles.emptyTracking, { borderColor: colors.border }]}>
              <Ionicons name="cube-outline" size={32} color={colors.textLight + '40'} />
              <DynamicText style={[styles.emptyTrackingText, { color: colors.textLight }]}>
                No ongoing shipments
              </DynamicText>
            </View>
          )}
        </View>

        <View style={styles.section}>
          <LinearGradient
            colors={['#283593', '#1A237E']}
            style={styles.aiCard}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            <View style={styles.aiHeader}>
              <View style={styles.aiIconContainer}>
                <Text style={styles.aiIcon}>🤖</Text>
              </View>
              <DynamicText style={styles.aiTitle}>Smart Selling Tip</DynamicText>
            </View>
            <DynamicText style={styles.aiText}>
              {state.farmerAnalytics?.tips?.[0]?.tip ||
                'Wheat demand is increasing in local mandis. Consider waiting 2 days for a potentially higher price.'}
            </DynamicText>
            <TouchableOpacity
              style={styles.aiBtn}
              onPress={() => navigation.navigate('FarmerAnalytics')}
            >
              <DynamicText style={styles.aiBtnText}>View Detailed Insights</DynamicText>
              <Ionicons name="chevron-forward" size={16} color="#FFD54F" />
            </TouchableOpacity>
          </LinearGradient>
        </View>
      </Animated.View>

      {/* ─── New Feature Quick Access ─── */}
      <Animated.View style={[styles.sectionContainer, { opacity: fadeAnim }]}>
        <DynamicText style={[styles.sectionTitle, { color: colors.text }]}>🆕 New Features</DynamicText>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          {[
            { icon: '💸', label: 'Expense\nTracker', screen: 'ExpenseTracker', color: '#2E7D32' },
            { icon: '🔔', label: 'Price\nAlerts', screen: 'PriceAlerts', color: '#FF8F00' },
            { icon: '💰', label: 'Earnings', screen: 'EarningsDashboard', color: '#1565C0' },
            { icon: '📈', label: 'Price\nTrends', screen: 'PriceTrends', color: '#00838F' },
            { icon: '🌐', label: 'Community\nForum', screen: 'CommunityForum', color: '#6A1B9A' },
            { icon: '🪪', label: 'KYC\nVerify', screen: 'KYCVerification', color: '#37474F' },
          ].map((item) => (
            <TouchableOpacity
              key={item.screen}
              style={{
                width: isTablet
                  ? gridColumnWidth(4, rp(12), Spacing.md * 2)
                  : gridColumnWidth(3, rp(12), Spacing.md * 2),
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderWidth: 1,
                borderRadius: rs(16),
                padding: rp(13),
                alignItems: 'center',
                gap: rp(6),
                elevation: 2,
              }}
              onPress={() => navigation.navigate(item.screen)}
              activeOpacity={0.8}
            >
              <Text style={{ fontSize: rf(26) }}>{item.icon}</Text>
              <Text style={{ fontSize: rf(10), fontWeight: '700', color: item.color, textAlign: 'center', lineHeight: rf(14) }}>{item.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </Animated.View>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.xl,
    borderBottomLeftRadius: rs(28),
    borderBottomRightRadius: rs(28),
    ...Shadows.md,
  },
  // Container used for the New Features animated section
  sectionContainer: {
    paddingHorizontal: Spacing.md,
    marginBottom: Spacing.lg,
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  greeting: {
    fontSize: FontSize.sm,
    color: 'rgba(255,255,255,0.75)',
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  userName: {
    fontSize: 26,
    fontWeight: '800',
    color: Colors.white,
    marginTop: -2,
    letterSpacing: -0.4,
  },
  verifiedRow: { flexDirection: 'row', alignItems: 'center', marginTop: 2 },
  verifiedText: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.95)',
    marginLeft: 5,
    fontWeight: '600',
  },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  notifBtn: {
    position: 'relative',
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.18)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
  },
  notifBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    backgroundColor: '#FF5252',
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: Colors.primaryDark,
  },
  notifBadgeText: { fontSize: 9, color: Colors.white, fontWeight: '900' },
  avatarBtn: {
    width: 44,
    height: 44,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
    overflow: 'hidden',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  avatarText: { fontSize: 18, fontWeight: '800', color: Colors.white },
  statsRow: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderRadius: rs(20),
    paddingVertical: Spacing.md,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  statItem: { flex: 1, alignItems: 'center' },
  statValue: { fontSize: 20, fontWeight: '800', color: Colors.white, letterSpacing: -0.3 },
  statLabel: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.75)',
    marginTop: 2,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  statDivider: {
    width: 1,
    height: '60%',
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignSelf: 'center',
  },
  financeCard: {
    borderRadius: rs(20),
    overflow: 'hidden',
    borderWidth: 1,
    ...Shadows.sm,
  },
  financeGradient: {
    padding: 20,
  },
  financeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  financeIconBg: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: Colors.primary + '15',
    justifyContent: 'center',
    alignItems: 'center',
  },
  financeLabel: {
    fontSize: 12,
    color: Colors.textSecondary,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  financeAmount: {
    fontSize: 24,
    fontWeight: '900',
    color: Colors.text,
    marginTop: 2,
  },
  bankAlert: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF3E0',
    padding: 12,
    borderRadius: 12,
    marginTop: 15,
    gap: 8,
  },
  bankAlertText: {
    fontSize: 11,
    color: '#E65100',
    fontWeight: '700',
    flex: 1,
  },
  addBankBtn: {
    fontSize: 11,
    color: Colors.primary,
    fontWeight: '800',
  },
  alertBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF8E1',
    margin: Spacing.md,
    borderRadius: rs(18),
    padding: Spacing.md,
    borderLeftWidth: 6,
    borderLeftColor: Colors.secondary,
    gap: Spacing.sm,
    ...Shadows.sm,
  },
  alertIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: Colors.secondary + '18',
    justifyContent: 'center',
    alignItems: 'center',
  },
  weatherCard: {
    borderRadius: rs(20),
    overflow: 'hidden',
    ...Shadows.sm,
  },
  weatherGradient: {
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  weatherInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingRight: 10,
  },
  weatherMain: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  weatherTemp: {
    fontSize: 32,
    fontWeight: '300',
    color: Colors.white,
  },
  weatherCity: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.white,
  },
  weatherDesc: {
    fontSize: 10,
    color: 'rgba(255,255,255,0.85)',
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  weatherStats: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.22)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    gap: 8,
  },
  weatherStatItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  weatherStatText: {
    fontSize: 12,
    color: Colors.white,
    fontWeight: '700',
  },
  weatherStatDivider: {
    width: 1,
    height: 10,
    backgroundColor: 'rgba(255,255,255,0.3)',
  },
  alertTitle: { fontSize: FontSize.md, fontWeight: '800', color: '#795548' },
  alertSubtitle: {
    fontSize: 12,
    color: '#8D6E63',
    fontWeight: '500',
    marginTop: 1,
  },
  section: { paddingHorizontal: Spacing.md, marginBottom: Spacing.lg },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.text,
    letterSpacing: -0.3,
  },
  seeAll: { fontSize: 14, color: Colors.primary, fontWeight: '800' },
  quickActionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-start',
    gap: Spacing.sm,
  },
  quickAction: {
    width: isTablet
      ? gridColumnWidth(4, Spacing.sm, Spacing.md * 2)
      : gridColumnWidth(3, Spacing.sm, Spacing.md * 2),
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: rs(18),
    paddingVertical: rp(14),
    marginBottom: Spacing.xs,
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadows.sm,
  },
  quickActionIcon: {
    width: rs(48),
    height: rs(48),
    borderRadius: rs(16),
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: rp(7),
  },
  quickActionLabel: {
    fontSize: rf(11),
    color: Colors.text,
    fontWeight: '700',
    textAlign: 'center',
  },
  mandiCard: {
    backgroundColor: Colors.surface,
    borderRadius: 18,
    padding: Spacing.md,
    marginRight: Spacing.sm,
    width: 155,
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadows.sm,
    borderTopWidth: 4,
    borderTopColor: Colors.primary,
  },
  mandiCommodity: { fontSize: 16, fontWeight: '800', color: Colors.text },
  mandiMarket: {
    fontSize: 11,
    color: Colors.textLight,
    marginBottom: 10,
    fontWeight: '600',
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    backgroundColor: Colors.primary + '10',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  mandiPrice: { fontSize: 18, fontWeight: '800', color: Colors.primary },
  mandiUnit: {
    fontSize: 11,
    color: Colors.primary,
    marginLeft: 2,
    fontWeight: '700',
  },
  cropRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: 18,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadows.sm,
    gap: Spacing.md,
  },
  cropQualityDot: { width: 10, height: 10, borderRadius: 5 },
  cropRowName: { fontSize: 16, fontWeight: '800', color: Colors.text },
  cropRowDetail: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  cropRowPrice: { fontSize: 18, fontWeight: '800', color: Colors.primary },
  addCropBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F1F8E9',
    borderRadius: 18,
    padding: Spacing.lg,
    borderWidth: 1.5,
    borderColor: Colors.primary,
    borderStyle: 'dashed',
    gap: Spacing.sm,
  },
  addCropBtnText: { fontSize: 16, color: Colors.primary, fontWeight: '800' },
  aiCard: { borderRadius: 24, padding: Spacing.lg, ...Shadows.md },
  aiHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  aiIconContainer: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    padding: 8,
    borderRadius: 14,
  },
  aiIcon: { fontSize: 22 },
  aiTitle: { fontSize: 18, fontWeight: '800', color: Colors.white },
  aiText: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.88)',
    lineHeight: 22,
    marginBottom: Spacing.lg,
    fontWeight: '500',
  },
  aiBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.15)',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 14,
    alignSelf: 'flex-start',
  },
  aiBtnText: { fontSize: 14, color: '#FFD54F', fontWeight: '800' },

  headerBadgeRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 4 },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    gap: 4,
  },
  ratingBadgeText: { fontSize: 11, color: Colors.white, fontWeight: '800' },

  trackingCard: {
    backgroundColor: Colors.white,
    borderRadius: 20,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadows.sm,
    borderLeftWidth: 4,
    borderLeftColor: Colors.primary,
  },
  trackingHeader: { flexDirection: 'row', alignItems: 'center' },
  trackingIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: Colors.primary + '12',
    justifyContent: 'center',
    alignItems: 'center',
  },
  trackingCrop: { fontSize: 15, fontWeight: '800', color: Colors.text },
  trackingBuyer: { fontSize: 12, color: Colors.textSecondary, marginTop: 1 },
  statusBadge: {
    backgroundColor: '#E8F5E9',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  statusBadgeText: { fontSize: 9, fontWeight: '800', color: '#2E7D32' },
  trackingFooter: { marginTop: 15 },
  progressBarBg: { height: 6, backgroundColor: '#F1F3F5', borderRadius: 3, overflow: 'hidden' },
  progressBarFill: { height: '100%', backgroundColor: Colors.primary },
  trackingEta: { fontSize: 11, color: Colors.textLight, marginTop: 8, fontWeight: '700' },
  emptyTracking: {
    alignItems: 'center',
    padding: 24,
    backgroundColor: Colors.surface,
    borderRadius: 20,
    borderStyle: 'dashed',
    borderWidth: 1.5,
    borderColor: Colors.border,
  },
  emptyTrackingText: { fontSize: 13, color: Colors.textLight, marginTop: 8, fontWeight: '600' },
  securityBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    gap: 14,
  },
  securityIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  securityTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  securityDesc: {
    fontSize: 12,
    marginTop: 2,
    fontWeight: '600',
  },
});

