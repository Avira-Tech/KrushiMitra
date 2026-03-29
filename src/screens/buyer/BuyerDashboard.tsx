import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Text,
  Dimensions,
  RefreshControl,
  Animated,
  Easing,
  Platform,
  Image,
} from 'react-native';
import { DynamicText } from '../../components/shared/DynamicText';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Colors, FontSize, Spacing, BorderRadius, Shadows } from '../../constants/theme';
import Skeleton from '../../components/shared/Skeleton';
import { useApp } from '../../store/AppContext';
import CropCard from '../../components/CropCard';
import FeatureTour from '../../components/shared/FeatureTour';
import { ScreenWrapper } from '../../components/shared/ScreenWrapper';
import { rf, rp, rs, gridColumnWidth, isTablet, isSmallPhone } from '../../utils/responsive';

const { width } = Dimensions.get('window');

export default function BuyerDashboard({ navigation }: any) {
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
    const code = (name || 'B').charCodeAt(0) % avatarBgColors.length;
    return avatarBgColors[code];
  };
  const [selectedFilter, setSelectedFilter] = useState('All');
  const [sortBy, setSortBy] = useState('distance');
  const [refreshing, setRefreshing] = useState(false);
  const [isAmountVisible, setIsAmountVisible] = useState(false);

  const scrollX = useRef(new Animated.Value(0)).current;
  const scrollViewRef = useRef<ScrollView>(null);

  useEffect(() => {
    const totalItems = state.mandiPrices.length;
    if (totalItems > 0) {
      const scrollLoop = Animated.loop(
        Animated.timing(scrollX, {
          toValue: 1,
          duration: totalItems * 3500,
          easing: Easing.linear,
          useNativeDriver: false,
        }),
      );
      scrollLoop.start();

      scrollX.addListener(({ value }) => {
        const maxScroll = totalItems * 140;
        scrollViewRef.current?.scrollTo({ x: value * maxScroll, animated: false });
      });

      return () => scrollX.removeAllListeners();
    }
  }, [state.mandiPrices]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await fetchData();
    } finally {
      setRefreshing(false);
    }
  }, [fetchData]);

  const filters = ['All', 'Wheat', 'Rice', 'Cotton', 'Vegetables', 'Spices'];

  const filteredCrops = (state.crops || [])
    .filter((c) => {
      const matchFilter =
        selectedFilter === 'All' ||
        (c.name && c.name.toLowerCase().includes(selectedFilter.toLowerCase()));
      return matchFilter && c.isAvailable;
    })
    .sort((a, b) => {
      if (sortBy === 'price') return (a.pricePerKg || 0) - (b.pricePerKg || 0);
      if (sortBy === 'distance') return (a.distance || 0) - (b.distance || 0);
      return 0;
    });

  const totalPurchased = (state.contracts || []).reduce((sum, c) => sum + (c.totalAmount || 0), 0);
  const activeContracts = (state.contracts || []).filter((c) => c.status === 'active').length;

  const tourSteps = [
    {
      title: 'Procurement Portal',
      description: 'Welcome to your central hub for sourcing fresh produce directly from farmers.',
      icon: '🏢',
    },
    {
      title: 'Find on Map',
      description:
        'Use the Market Map to find nearby farmers and crops within your preferred radius.',
      icon: '🗺️',
    },
    {
      title: 'Strategic Buying',
      description:
        'Monitor the Live Market strip for real-time price trends to buy at the right time.',
      icon: '📊',
    },
  ];

  if (state.isLoading && !refreshing && !state.user) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <LinearGradient
          colors={[colors.primaryDark, colors.primary]}
          style={[styles.header, { paddingTop: insets.top + 10, paddingBottom: 40 }]}
        >
          <View
            style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}
          >
            <View>
              <Skeleton
                width={120}
                height={18}
                variant="text"
                style={{ backgroundColor: 'rgba(255,255,255,0.2)', marginBottom: 8 }}
              />
              <Skeleton
                width={180}
                height={28}
                variant="text"
                style={{ backgroundColor: 'rgba(255,255,255,0.3)' }}
              />
            </View>
            <Skeleton
              width={44}
              height={44}
              variant="circle"
              style={{ backgroundColor: 'rgba(255,255,255,0.2)' }}
            />
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-around', marginTop: 30 }}>
            <Skeleton
              width={90}
              height={50}
              style={{ backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 12 }}
            />
            <Skeleton
              width={90}
              height={50}
              style={{ backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 12 }}
            />
          </View>
        </LinearGradient>

        <ScrollView style={{ marginTop: -20, paddingHorizontal: 20 }}>
          <Skeleton height={35} width="100%" style={{ marginBottom: 20, borderRadius: 12 }} />

          <Skeleton width={150} height={24} variant="text" style={{ marginBottom: 15 }} />
          <View style={{ flexDirection: 'row', gap: 10, marginBottom: 25 }}>
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} width={80} height={35} style={{ borderRadius: 10 }} />
            ))}
          </View>

          <Skeleton width={180} height={24} variant="text" style={{ marginBottom: 15 }} />
          <View style={{ flexDirection: 'row', gap: 15 }}>
            <Skeleton width={260} height={320} style={{ borderRadius: 24 }} />
            <Skeleton width={100} height={320} style={{ borderRadius: 24 }} />
          </View>

          <Skeleton
            width={150}
            height={24}
            variant="text"
            style={{ marginTop: 25, marginBottom: 15 }}
          />
          <Skeleton height={180} style={{ borderRadius: 20, marginBottom: 15 }} />
          <Skeleton height={180} style={{ borderRadius: 20 }} />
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
      <FeatureTour steps={tourSteps} tourKey="buyer_dashboard_tour" />
      {/* --- PREMIUM HEADER --- */}
      <LinearGradient
        colors={[colors.primaryDark, colors.primary, colors.primary + 'EE']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.header, { paddingTop: insets.top + 10 }]}
      >
        <View style={styles.headerTop}>
          <View>
            <DynamicText style={[styles.greeting, { color: 'rgba(255,255,255,0.7)' }]}>
              Good Morning,
            </DynamicText>
            <DynamicText style={[styles.userName, { color: Colors.white }]}>
              {state.user?.name || 'Partner'}
            </DynamicText>
            <View style={styles.headerBadgeRow}>
              <View style={styles.gstBadge}>
                <DynamicText style={styles.gstText}>GST: Verified</DynamicText>
              </View>
              <View style={styles.ratingPill}>
                <View style={styles.starContainer}>
                  <Ionicons name="star" size={12} color="#FFD700" />
                  <DynamicText style={styles.ratingScore}>4.9</DynamicText>
                </View>
                <View style={styles.ratingDivider} />
                <DynamicText style={styles.ratingCount}>24 Deals</DynamicText>
              </View>
            </View>
          </View>
          <View style={styles.headerRight}>
            <TouchableOpacity
              style={styles.notifBtn}
              onPress={() => navigation.navigate('Notifications')}
            >
              <Ionicons name="notifications-outline" size={24} color={Colors.white} />
              {state.unreadCount > 0 && (
                <View style={styles.notifBadge}>
                  <DynamicText style={styles.notifBadgeText}>{state.unreadCount}</DynamicText>
                </View>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.avatarBtn}
              onPress={() => navigation.navigate('Profile')}
            >
              {state.user?.avatar ? (
                <Image source={{ uri: state.user.avatar }} style={styles.avatarImage} />
              ) : (
                <LinearGradient
                  colors={['#BBDEFB', getAvatarBg(state.user?.name || 'B')]}
                  style={styles.avatarGradient}
                >
                  <DynamicText style={styles.avatarText}>
                    {(state.user?.name || 'B').charAt(0).toUpperCase()}
                  </DynamicText>
                </LinearGradient>
              )}
            </TouchableOpacity>
          </View>
        </View>

        <View
          style={[
            styles.statsRow,
            { backgroundColor: 'rgba(255,255,255,0.1)', borderColor: 'rgba(255,255,255,0.1)' },
          ]}
        >
          <View style={styles.statItem}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <DynamicText style={[styles.statValue, { color: Colors.white }]}>
                {isAmountVisible
                  ? `₹${
                      totalPurchased >= 100000
                        ? `${(totalPurchased / 100000).toFixed(1)}L`
                        : totalPurchased >= 1000
                          ? `${(totalPurchased / 1000).toFixed(0)}K`
                          : totalPurchased
                    }`
                  : '₹ ••••••'}
              </DynamicText>
              <TouchableOpacity
                onPress={() => setIsAmountVisible(!isAmountVisible)}
                style={styles.eyeBtnMini}
              >
                <Ionicons
                  name={isAmountVisible ? 'eye-outline' : 'eye-off-outline'}
                  size={14}
                  color="rgba(255,255,255,0.6)"
                />
              </TouchableOpacity>
            </View>
            <DynamicText style={[styles.statLabel, { color: 'rgba(255,255,255,0.6)' }]}>
              Purchased
            </DynamicText>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <DynamicText style={[styles.statValue, { color: Colors.white }]}>
              {activeContracts}
            </DynamicText>
            <DynamicText style={[styles.statLabel, { color: 'rgba(255,255,255,0.6)' }]}>
              Active Orders
            </DynamicText>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <DynamicText style={[styles.statValue, { color: Colors.white }]}>
              {(state.crops || []).filter((c) => (c.distance || 0) <= 50).length}
            </DynamicText>
            <DynamicText style={[styles.statLabel, { color: 'rgba(255,255,255,0.6)' }]}>
              Nearby
            </DynamicText>
          </View>
        </View>

        <TouchableOpacity
          style={[styles.searchBar, { backgroundColor: colors.surface }]}
          onPress={() => navigation.navigate('Search')}
          activeOpacity={0.95}
        >
          <Ionicons name="search" size={18} color={colors.primary} />
          <DynamicText style={[styles.searchText, { color: colors.textLight }]}>
            Search farmers, crops or locations...
          </DynamicText>
        </TouchableOpacity>
      </LinearGradient>

      <View style={{ paddingHorizontal: 20, marginTop: 20 }}>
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
                    marginBottom: 10,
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
                    {isExpired ? 'Security PIN Expired' : 'Security PIN Update'}
                  </DynamicText>
                  <DynamicText
                    style={[styles.securityDesc, { color: isExpired ? '#E53E3E' : '#4299E1' }]}
                  >
                    {isExpired
                      ? 'Your security PIN has expired. Update it now.'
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
      </View>

      <View style={[styles.quickActions, { backgroundColor: colors.surface }]}>
        {[
          { icon: 'add-circle', label: 'Buy Request', screen: 'Search', color: '#1565C0' },
          { icon: 'map', label: 'Market Map', screen: 'MarketMap', color: '#00897B' },
          { icon: 'trending-up', label: 'Price Index', screen: 'MandiPrices', color: '#E65100' },
          { icon: 'chatbubbles', label: 'Messages', screen: 'Chat', color: '#6A1B9A' },
        ].map((action, idx) => (
          <TouchableOpacity
            key={idx}
            style={styles.actionItem}
            onPress={() => {
              if (action.screen === 'Search') navigation.navigate('Search');
              else if (action.screen === 'MarketMap') navigation.navigate('MarketMap');
              else if (action.screen === 'MandiPrices') navigation.navigate('MandiPrices');
              else if (action.screen === 'Chat') navigation.navigate('Home', { screen: 'Chat' });
            }}
          >
            <View style={[styles.actionIcon, { backgroundColor: action.color + '12' }]}>
              <Ionicons name={action.icon as any} size={22} color={action.color} />
            </View>
            <DynamicText style={[styles.actionLabel, { color: colors.textSecondary }]}>
              {action.label}
            </DynamicText>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.mandiStripContainer}>
        <View style={styles.mandiBadge}>
          <View style={styles.livePulse} />
          <DynamicText style={styles.mandiBadgeText}>LIVE MANDI</DynamicText>
        </View>
        <ScrollView
          horizontal
          ref={scrollViewRef}
          showsHorizontalScrollIndicator={false}
          scrollEnabled={false}
        >
          {(state.mandiPrices || []).map((p, i) => (
            <View key={i} style={styles.mandiItem}>
              <DynamicText style={styles.mandiName}>{p.commodity}</DynamicText>
              <DynamicText style={styles.mandiVal}>₹{p.modalPrice}</DynamicText>
              <DynamicText style={styles.mandiPipe}>•</DynamicText>
            </View>
          ))}
        </ScrollView>
      </View>

      <View style={styles.chatSection}>
        <View style={styles.sectionHeader}>
          <DynamicText style={[styles.sectionTitle, { color: colors.text }]}>
            Market Feed
          </DynamicText>
          <TouchableOpacity onPress={() => navigation.navigate('MarketMap')}>
            <DynamicText style={[styles.seeAll, { color: colors.primary }]}>
              Find on Map
            </DynamicText>
          </TouchableOpacity>
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingLeft: 20 }}
        >
          {state.chats.slice(0, 6).map((conv: any) => {
            const partner = conv.participants?.find((p: any) => p._id !== state.user?._id);
            return (
              <TouchableOpacity
                key={conv._id}
                style={styles.recentChat}
                onPress={() =>
                  navigation.navigate('Home', {
                    screen: 'Chat',
                    params: { conversationId: conv._id },
                  })
                }
              >
                <View
                  style={[
                    styles.recentAvatar,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <DynamicText style={[styles.recentAvatarText, { color: colors.primary }]}>
                    {partner?.name?.charAt(0) || '?'}
                  </DynamicText>
                  {partner?.role === 'admin' && <View style={styles.adminDot} />}
                </View>
                <DynamicText style={[styles.recentName, { color: colors.text }]} numberOfLines={1}>
                  {partner?.name?.split(' ')[0]}
                </DynamicText>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <View style={{ marginTop: 10 }}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.filtersContainer}
          contentContainerStyle={{ paddingHorizontal: 20 }}
        >
          {filters.map((f) => (
            <TouchableOpacity
              key={f}
              style={[styles.filterChip, selectedFilter === f && styles.filterChipActive]}
              onPress={() => setSelectedFilter(f)}
            >
              <DynamicText
                style={[styles.filterChipText, selectedFilter === f && styles.filterChipTextActive]}
              >
                {f}
              </DynamicText>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <View style={styles.sortBar}>
          <DynamicText style={styles.resultsCount}>
            {filteredCrops.length} verified listings
          </DynamicText>
          <View style={styles.sortGroup}>
            {[
              { key: 'distance', label: 'Nearby' },
              { key: 'price', label: 'Cheapest' },
            ].map((s) => (
              <TouchableOpacity
                key={s.key}
                style={[styles.sortBtn, sortBy === s.key && styles.sortBtnActive]}
                onPress={() => setSortBy(s.key)}
              >
                <DynamicText
                  style={[styles.sortBtnText, sortBy === s.key && styles.sortBtnTextActive]}
                >
                  {s.label}
                </DynamicText>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.cropGrid}>
          {filteredCrops.map((crop) => (
            <View key={crop.id} style={styles.cardWrapper}>
              <CropCard
                crop={crop}
                onPress={() => navigation.navigate('CropDetail', { crop })}
                onOffer={() => navigation.navigate('MakeOffer', { crop })}
              />
            </View>
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <DynamicText style={[styles.sectionTitle, { color: colors.text }]}>
          Procurement Insight
        </DynamicText>
        <View
          style={[
            styles.analyticsCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.anaHeader}>
            <View>
              <DynamicText style={[styles.anaLabel, { color: colors.textLight }]}>
                Projected Spending
              </DynamicText>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <DynamicText style={[styles.anaValue, { color: colors.text }]}>
                  {isAmountVisible ? '₹48,250' : '₹ ••••••'}
                </DynamicText>
                <TouchableOpacity onPress={() => setIsAmountVisible(!isAmountVisible)}>
                  <Ionicons
                    name={isAmountVisible ? 'eye-outline' : 'eye-off-outline'}
                    size={18}
                    color={colors.textLight}
                  />
                </TouchableOpacity>
              </View>
            </View>
            <View style={[styles.anaBadge, { backgroundColor: colors.success + '20' }]}>
              <Ionicons name="trending-down" size={12} color={colors.success} />
              <DynamicText style={[styles.anaBadgeText, { color: colors.success }]}>
                -12% vs last month
              </DynamicText>
            </View>
          </View>
          <View style={styles.gaugeContainer}>
            <View style={[styles.gaugeTrack, { backgroundColor: colors.border }]}>
              <View style={[styles.gaugeFill, { width: '65%', backgroundColor: colors.primary }]} />
            </View>
            <View style={styles.gaugeLabels}>
              <DynamicText style={[styles.gaugeLabelText, { color: colors.textLight }]}>
                Monthly Budget: ₹75,000
              </DynamicText>
              <DynamicText style={[styles.gaugeLabelText, { color: colors.textLight }]}>
                65% Used
              </DynamicText>
            </View>
          </View>
          <View style={[styles.anaFooter, { borderTopColor: colors.border }]}>
            <View style={styles.anaStat}>
              <DynamicText style={[styles.anaStatVal, { color: colors.text }]}>18</DynamicText>
              <DynamicText style={[styles.anaStatLab, { color: colors.textLight }]}>
                Sellers Near You
              </DynamicText>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.anaStat}>
              <DynamicText style={[styles.anaStatVal, { color: colors.text }]}>4.8/5</DynamicText>
              <DynamicText style={[styles.anaStatLab, { color: colors.textLight }]}>
                Purchase Score
              </DynamicText>
            </View>
          </View>
        </View>
      </View>

      <View style={styles.section}>
        <DynamicText style={[styles.sectionTitle, { color: colors.text }]}>
          Market Insights
        </DynamicText>
        <View style={styles.trendsContainer}>
          <LinearGradient
            colors={isDark ? [colors.surface, colors.surface] : ['#F0F9FF', '#E0F2FE']}
            style={styles.trendCard}
          >
            <Ionicons name="leaf" size={20} color={isDark ? colors.primary : '#0369A1'} />
            <DynamicText style={[styles.trendTitle, { color: colors.text }]}>
              New Harvest
            </DynamicText>
            <DynamicText style={[styles.trendDesc, { color: colors.textSecondary }]}>
              Fresh wheat arriving from Junagadh belt.
            </DynamicText>
          </LinearGradient>
          <LinearGradient
            colors={isDark ? [colors.surface, colors.surface] : ['#FDF2F8', '#FCE7F3']}
            style={styles.trendCard}
          >
            <Ionicons name="flash" size={20} color={isDark ? colors.secondary : '#BE185D'} />
            <DynamicText style={[styles.trendTitle, { color: colors.text }]}>Bulk Deal</DynamicText>
            <DynamicText style={[styles.trendDesc, { color: colors.textSecondary }]}>
              Flat 5% off on orders above 10 Tons.
            </DynamicText>
          </LinearGradient>
        </View>
      </View>

      {state.contracts && state.contracts.length > 0 && (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <DynamicText style={[styles.sectionTitle, { color: colors.text }]}>
              Recent Orders
            </DynamicText>
            <TouchableOpacity onPress={() => navigation.navigate('Home', { screen: 'Orders' })}>
              <DynamicText style={[styles.seeAll, { color: colors.primary }]}>History</DynamicText>
            </TouchableOpacity>
          </View>
          {(state.contracts || []).slice(0, 2).map((contract) => (
            <TouchableOpacity
              key={contract.id}
              style={[
                styles.contractCard,
                { backgroundColor: colors.surface, borderLeftColor: colors.primary },
              ]}
              onPress={() => navigation.navigate('Payment', { contract })}
            >
              <View style={styles.contractHeader}>
                <DynamicText style={[styles.contractName, { color: colors.text }]}>
                  {contract.cropName || contract.terms?.cropName || 'Unknown Crop'}
                </DynamicText>
                <View
                  style={[
                    styles.contractStatus,
                    {
                      backgroundColor:
                        contract.deliveryStatus === 'delivered'
                          ? '#E8F5E9'
                          : contract.deliveryStatus === 'in_transit'
                            ? '#E3F2FD'
                            : '#FFF3E0',
                    },
                  ]}
                >
                  <DynamicText
                    style={[
                      styles.contractStatusText,
                      {
                        color:
                          contract.deliveryStatus === 'delivered'
                            ? '#2E7D32'
                            : contract.deliveryStatus === 'in_transit'
                              ? '#1565C0'
                              : '#E65100',
                      },
                    ]}
                  >
                    {contract.deliveryStatus === 'delivered'
                      ? '✅ Delivered'
                      : contract.deliveryStatus === 'in_transit'
                        ? '🚚 In Transit'
                        : '⏳ Pending'}
                  </DynamicText>
                </View>
              </View>
              <DynamicText style={[styles.contractDetail, { color: colors.textSecondary }]}>
                {contract.farmerName || contract.terms?.farmerName || 'Farmer'} • {contract.quantity || contract.terms?.quantity || 0} kg
              </DynamicText>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* ─── New Buyer Feature Tiles ─── */}
      <View style={[styles.section, { marginBottom: 20 }]}>
        <Text style={[styles.sectionTitle, { color: Colors.text, marginBottom: 14 }]}>🆕 New Features</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: rp(10) }}>
          {[
            { icon: '⭐', label: 'Favourite\nFarmers', screen: 'FavouriteFarmers', color: '#FFB300' },
            { icon: '📈', label: 'Price\nTrends', screen: 'PriceTrends', color: '#1565C0' },
            { icon: '🌐', label: 'Community\nForum', screen: 'CommunityForum', color: '#6A1B9A' },
            { icon: '🔔', label: 'Price\nAlerts', screen: 'PriceAlerts', color: '#E65100' },
            { icon: '🤖', label: 'Dispute\nBot', screen: 'DisputeChatbot', color: '#37474F' },
            { icon: '🪪', label: 'KYC\nVerify', screen: 'KYCVerification', color: '#00838F' },
          ].map((item) => (
            <TouchableOpacity
              key={item.screen}
              style={{
                width: isTablet
                  ? gridColumnWidth(4, rp(10), rp(40))
                  : gridColumnWidth(3, rp(10), rp(40)),
                backgroundColor: '#FFF',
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
      </View>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 20,
    paddingBottom: 40,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    ...Shadows.md,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  greeting: { fontSize: 13, color: 'rgba(255,255,255,0.75)', fontWeight: '600', letterSpacing: 0.5 },
  userName: { fontSize: 24, fontWeight: '800', color: Colors.white, marginTop: 2, letterSpacing: -0.4 },
  headerBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
    gap: 8,
  },
  gstBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  gstText: {
    fontSize: 10,
    color: Colors.white,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  ratingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
  },
  starContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  ratingScore: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  ratingDivider: {
    width: 1,
    height: 10,
    backgroundColor: 'rgba(255,255,255,0.3)',
    marginHorizontal: 6,
  },
  ratingCount: {
    fontSize: 10,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.85)',
  },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  notifBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.18)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
  },
  notifBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    backgroundColor: '#FF5252',
    borderRadius: 10,
    minWidth: 16,
    height: 16,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#1565C0',
  },
  notifBadgeText: { fontSize: 8, color: Colors.white, fontWeight: '900' },
  avatarBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  avatarImage: { width: '100%', height: '100%' },
  avatarGradient: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  avatarText: { fontSize: 18, fontWeight: '800', color: '#0D47A1' },
  eyeBtnMini: { marginLeft: 2 },
  statsRow: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 20,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  statItem: { flex: 1, alignItems: 'center' },
  statValue: { fontSize: 17, fontWeight: '800', color: Colors.white },
  statLabel: {
    fontSize: 10,
    color: 'rgba(255,255,255,0.7)',
    fontWeight: '700',
    marginTop: 4,
    textTransform: 'uppercase',
  },
  statDivider: {
    width: 1,
    height: '60%',
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignSelf: 'center',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.white,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadows.md,
  },
  searchText: { flex: 1, fontSize: 14, color: '#90A4AE', marginLeft: 12, fontWeight: '600' },
  quickActions: {
    flexDirection: 'row',
    backgroundColor: Colors.white,
    marginHorizontal: rp(20),
    marginTop: -25,
    borderRadius: rs(20),
    padding: rp(15),
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadows.md,
    justifyContent: 'space-between',
    zIndex: 10,
  },
  actionItem: { alignItems: 'center', flex: 1 },
  actionIcon: {
    width: rs(46),
    height: rs(46),
    borderRadius: rs(16),
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: rp(7),
  },
  actionLabel: { fontSize: rf(10), fontWeight: '800', color: Colors.textSecondary },
  mandiStripContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0F172A',
    paddingVertical: 14,
    marginTop: 15,
  },
  mandiBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FACC15',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    marginLeft: 15,
    marginRight: 10,
  },
  livePulse: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#EF4444', marginRight: 6 },
  mandiBadgeText: { fontSize: 10, color: '#000', fontWeight: '900' },
  mandiItem: { flexDirection: 'row', alignItems: 'center' },
  mandiName: { fontSize: 12, color: '#94A3B8', fontWeight: '600' },
  mandiVal: { fontSize: 12, color: '#4ADE80', fontWeight: '800', marginLeft: 6 },
  mandiPipe: { color: 'rgba(255,255,255,0.1)', marginHorizontal: 15 },
  chatSection: { marginTop: 25 },
  section: { paddingHorizontal: 20, marginTop: 25 },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 15,
  },
  sectionTitle: { fontSize: 18, fontWeight: '800', color: Colors.text },
  seeAll: { fontSize: 13, color: '#1565C0', fontWeight: '800' },
  recentChat: { alignItems: 'center', marginRight: 18, width: 64 },
  recentAvatar: {
    width: 56,
    height: 56,
    borderRadius: 20,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  recentAvatarText: { fontSize: 18, fontWeight: '800', color: '#1E40AF' },
  recentName: { fontSize: 11, fontWeight: '600', color: Colors.text, marginTop: 8 },
  adminDot: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#7C3AED',
    borderWidth: 2,
    borderColor: Colors.white,
  },
  filtersContainer: { paddingVertical: 15 },
  filterChip: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: '#F8FAFC',
    marginRight: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  filterChipActive: { backgroundColor: '#1E40AF', borderColor: '#1E40AF' },
  filterChipText: { fontSize: 13, color: '#64748B', fontWeight: '700' },
  filterChipTextActive: { color: Colors.white },
  sortBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginVertical: 10,
  },
  resultsCount: { fontSize: 12, color: '#94A3B8', fontWeight: '700' },
  sortGroup: { flexDirection: 'row', gap: 6 },
  sortBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
  },
  sortBtnActive: { backgroundColor: '#DBEAFE' },
  sortBtnText: { fontSize: 11, color: '#64748B', fontWeight: '700' },
  sortBtnTextActive: { color: '#1E40AF' },
  cropGrid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 12 },
  cardWrapper: { width: '50%', padding: 6 },
  analyticsCard: {
    backgroundColor: Colors.white,
    borderRadius: 20,
    padding: 20,
    ...Shadows.md,
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  anaHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  anaLabel: { fontSize: 11, color: '#94A3B8', fontWeight: '700', textTransform: 'uppercase' },
  anaValue: { fontSize: 24, fontWeight: '900', color: '#0F172A', marginTop: 4 },
  anaBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    gap: 4,
  },
  anaBadgeText: { fontSize: 10, color: '#166534', fontWeight: '800' },
  gaugeContainer: { marginVertical: 16 },
  gaugeTrack: { height: 8, backgroundColor: '#F1F5F9', borderRadius: 4, overflow: 'hidden' },
  gaugeFill: { height: '100%', backgroundColor: '#1E40AF', borderRadius: 4 },
  gaugeLabels: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  gaugeLabelText: { fontSize: 10, color: '#94A3B8', fontWeight: '600' },
  anaFooter: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: '#F1F5F9', paddingTop: 16 },
  anaStat: { flex: 1, alignItems: 'center' },
  anaStatVal: { fontSize: 14, fontWeight: '800', color: '#0F172A' },
  anaStatLab: { fontSize: 10, color: '#94A3B8', marginTop: 2, fontWeight: '600' },
  trendsContainer: { flexDirection: 'row', gap: 12, marginTop: 10 },
  trendCard: { flex: 1, borderRadius: 20, padding: 16, ...Shadows.sm },
  trendTitle: { fontSize: 14, fontWeight: '800', color: '#0F172A', marginTop: 8 },
  trendDesc: { fontSize: 11, color: '#475569', marginTop: 4, lineHeight: 16 },
  contractCard: {
    backgroundColor: Colors.white,
    borderRadius: 18,
    padding: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadows.sm,
    borderLeftWidth: 4,
  },
  contractHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  contractName: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  contractStatus: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  contractStatusText: { fontSize: 10, fontWeight: '800' },
  contractDetail: { fontSize: 12, color: '#64748B', fontWeight: '500' },
  securityBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: rp(16),
    borderRadius: rs(20),
    borderWidth: 1,
    gap: rp(14),
  },
  securityIcon: {
    width: rs(44),
    height: rs(44),
    borderRadius: rs(14),
    justifyContent: 'center',
    alignItems: 'center',
  },
  securityTitle: {
    fontSize: rf(15),
    fontWeight: '800',
  },
  securityDesc: {
    fontSize: rf(12),
    marginTop: rp(2),
    fontWeight: '600',
  },
});

