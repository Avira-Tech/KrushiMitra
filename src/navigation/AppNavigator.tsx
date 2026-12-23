import React, { useEffect } from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { View, Text, StyleSheet, Platform, ActivityIndicator } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import NetInfo from '@react-native-community/netinfo';

import { Colors, Shadows } from '../constants/theme';
import { useApp } from '../store/AppContext';
import { processSyncQueue } from '../services/OfflineQueue';
import { useResponsive } from '../hooks/useResponsive';
import { AdaptiveRoleShell } from '../components/navigation/AdaptiveRoleShell';

// Auth screens
import WelcomeScreen from '../screens/auth/WelcomeScreen';
import LoginScreen from '../screens/auth/LoginScreen';
import RegisterScreen from '../screens/auth/RegisterScreen';

// Farmer screens
import FarmerDashboard from '../screens/farmer/FarmerDashboard';
import AddCropScreen from '../screens/farmer/AddCropScreen';
import MyListingsScreen from '../screens/farmer/MyListingsScreen';
import FarmerAnalyticsScreen from '../screens/farmer/FarmerAnalyticsScreen';
import BankDetailsScreen from '../screens/farmer/BankDetailsScreen';
import WithdrawalScreen from '../screens/farmer/WithdrawalScreen';

// Buyer screens
import BuyerDashboard from '../screens/buyer/BuyerDashboard';

// Admin screens
import AdminDashboard from '../screens/admin/AdminDashboard';
import AdminUsersScreen from '../screens/admin/AdminUsersScreen';
import AdminAnalyticsScreen from '../screens/admin/AdminAnalyticsScreen';
import AdminCMSScreen from '../screens/admin/AdminCMSScreen';
import AdminSettingsScreen from '../screens/admin/AdminSettingsScreen';
import AdminAuditLogsScreen from '../screens/admin/AdminAuditLogsScreen';
import AdminTransportScreen from '../screens/admin/AdminTransportScreen';
import AdminTransportHistoryScreen from '../screens/admin/AdminTransportHistoryScreen';
import AdminRevenueScreen from '../screens/admin/AdminRevenueScreen';
import AdminPayoutsScreen from '../screens/admin/AdminPayoutsScreen';
import AdminTruckApprovalScreen from '../screens/admin/AdminTruckApprovalScreen';

// Shared screens
import MarketplaceScreen from '../screens/shared/MarketplaceScreen';
import MaintenanceScreen from '../screens/shared/MaintenanceScreen';
import ChatScreen from '../screens/shared/ChatScreen';
import WeatherScreen from '../screens/shared/WeatherScreen';
import MandiPricesScreen from '../screens/shared/MandiPricesScreen';
import OffersScreen from '../screens/shared/OffersScreen';
import MakeOfferScreen from '../screens/shared/MakeOfferScreen';
import ContractsScreen from '../screens/shared/ContractsScreen';
import ProfileScreen from '../screens/shared/ProfileScreen';
import GovtSchemesScreen from '../screens/shared/GovtSchemesScreen';
import NotificationsScreen from '../screens/shared/NotificationsScreen';
import CropDetailScreen from '../screens/shared/CropDetailScreen';
import PaymentScreen from '../screens/shared/PaymentScreen';
import OrderHistoryScreen from '../screens/shared/OrderHistoryScreen';
import ReviewScreen from '../screens/shared/ReviewScreen';
import SearchScreen from '../screens/shared/SearchScreen';
import TrackDeliveryScreen from '../screens/shared/TrackDeliveryScreen';
import VoiceVideoCallScreen from '../screens/shared/VoiceVideoCallScreen';
import ContractGeneratorScreen from '../screens/shared/ContractGeneratorScreen';
import CropPredictionScreen from '../screens/shared/CropPredictionScreen';
import HelpCenterScreen from '../screens/shared/HelpCenterScreen';
import PaymentHistoryScreen from '../screens/shared/PaymentHistoryScreen';
import MarketMapScreen from '../screens/shared/MarketMapScreen';
import UserReviewsScreen from '../screens/shared/UserReviewsScreen';
import TransportSelectionScreen from '../screens/buyer/TransportSelectionScreen';

// Logistics screens
import LogisticsDashboard from '../screens/logistics/LogisticsDashboard';
import AddTruckScreen from '../screens/logistics/AddTruckScreen';
import LogisticsJobsScreen from '../screens/logistics/LogisticsJobsScreen';
import JobDetailsScreen from '../screens/logistics/JobDetailsScreen';
import LogisticsWithdrawalScreen from '../screens/logistics/LogisticsWithdrawalScreen';
import MyTrucksScreen from '../screens/logistics/MyTrucksScreen';
import LogisticsEarningsScreen from '../screens/logistics/LogisticsEarningsScreen';
import LogisticsBankDetailsScreen from '../screens/logistics/BankDetailsScreen';

// ─── New Feature Screens ────────────────────────────────────────────────────
import ExpenseTrackerScreen from '../screens/farmer/ExpenseTrackerScreen';
import PriceAlertScreen from '../screens/shared/PriceAlertScreen';
import FavouriteFarmersScreen from '../screens/buyer/FavouriteFarmersScreen';
import CommunityForumScreen from '../screens/shared/CommunityForumScreen';
import KYCVerificationScreen from '../screens/shared/KYCVerificationScreen';
import EarningsDashboardScreen from '../screens/shared/EarningsDashboardScreen';
import DisputeChatbotScreen from '../screens/shared/DisputeChatbotScreen';
import PriceTrendsScreen from '../screens/shared/PriceTrendsScreen';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

// Common Tab Screen Options to keep code DRY & mobile-safe across all Android/iOS insets
const getTabOptions = (
  activeColor: string,
  colors: any,
  isTablet: boolean = false,
  bottomInset: number = 0,
  isSmallPhone: boolean = false,
) => ({
  headerShown: false,
  tabBarHideOnKeyboard: true,
  tabBarStyle: isTablet
    ? { display: 'none' }
    : [
        styles.tabBar,
        {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          height: (isSmallPhone ? 58 : 64) + bottomInset,
          paddingBottom: Math.max(bottomInset, 8),
          paddingTop: 6,
        },
        Platform.OS === 'android' ? { elevation: 8 } : null,
      ],
  tabBarActiveTintColor: activeColor,
  tabBarInactiveTintColor: colors.textLight,
  tabBarLabelStyle: {
    fontSize: isSmallPhone ? 10 : 11,
    fontWeight: '600',
    marginBottom: 2,
  },
  tabBarItemStyle: {
    paddingVertical: 2,
  },
});

function LogisticsTabs() {
  const { getColors } = useApp();
  const colors = getColors();
  const { isTablet, insets, width } = useResponsive();
  return (
    <AdaptiveRoleShell activeRoute="Dashboard">
      <Tab.Navigator id="logisticsTabs" screenOptions={getTabOptions(colors.primary, colors, isTablet, insets.bottom, width < 360) as any}>
      <Tab.Screen
        name="Dashboard"
        component={LogisticsDashboard}
        options={{
          tabBarIcon: ({ color, size }) => <Ionicons name="home" size={size} color={color} />,
          tabBarLabel: 'Home',
        }}
      />
      <Tab.Screen
        name="LogisticsJobs"
        component={LogisticsJobsScreen}
        options={{
          tabBarIcon: ({ color, size }) => <Ionicons name="search" size={size} color={color} />,
          tabBarLabel: 'Jobs',
        }}
      />
      <Tab.Screen
        name="Contracts"
        component={ContractsScreen}
        options={{
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="document-text" size={size} color={color} />
          ),
          tabBarLabel: 'My Jobs',
        }}
      />
      <Tab.Screen
        name="Chat"
        component={ChatScreen}
        options={{
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="chatbubbles" size={size} color={color} />
          ),
          tabBarLabel: 'Chat',
        }}
      />
    </Tab.Navigator>
    </AdaptiveRoleShell>
  );
}

function FarmerTabs() {
  const { state, getColors } = useApp();
  const colors = getColors();
  const { isTablet, insets, width } = useResponsive();
  const pendingOffers = (state.offers || []).filter((o) => o.status === 'pending').length;

  return (
    <AdaptiveRoleShell activeRoute="Dashboard">
      <Tab.Navigator id="farmerTabs" screenOptions={getTabOptions(colors.primary, colors, isTablet, insets.bottom, width < 360) as any}>
      <Tab.Screen
        name="Dashboard"
        component={FarmerDashboard}
        options={{
          tabBarIcon: ({ color, size }) => <Ionicons name="home" size={size} color={color} />,
          tabBarLabel: 'Home',
        }}
      />
      <Tab.Screen
        name="MyListings"
        component={MyListingsScreen}
        options={{
          tabBarIcon: ({ color, size }) => <Ionicons name="list" size={size} color={color} />,
          tabBarLabel: 'Listings',
        }}
      />
      <Tab.Screen
        name="AddCropTab"
        component={AddCropScreen}
        options={{
          tabBarIcon: () => (
            <View style={[styles.addTabBtn, { backgroundColor: colors.primary }]}>
              <Ionicons name="add" size={28} color={Colors.white} />
            </View>
          ),
          tabBarLabel: '',
        }}
      />
      <Tab.Screen
        name="Offers"
        component={OffersScreen}
        options={{
          tabBarIcon: ({ color, size }) => (
            <View style={{ position: 'relative' }}>
              <Ionicons name="pricetag" size={size} color={color} />
              {pendingOffers > 0 && (
                <View style={styles.tabBadge}>
                  <Text style={styles.tabBadgeText}>
                    {pendingOffers > 9 ? '9+' : pendingOffers}
                  </Text>
                </View>
              )}
            </View>
          ),
          tabBarLabel: 'Offers',
        }}
      />
      <Tab.Screen
        name="Chat"
        component={ChatScreen}
        options={{
          tabBarIcon: ({ color, size }) => (
            <View style={{ position: 'relative' }}>
              <Ionicons name="chatbubbles" size={size} color={color} />
              {state.unreadChatCount > 0 && (
                <View style={styles.tabBadge}>
                  <Text style={styles.tabBadgeText}>
                    {state.unreadChatCount > 9 ? '9+' : state.unreadChatCount}
                  </Text>
                </View>
              )}
            </View>
          ),
          tabBarLabel: 'Chat',
        }}
      />
    </Tab.Navigator>
    </AdaptiveRoleShell>
  );
}

function BuyerTabs() {
  const { state, getColors } = useApp();
  const colors = getColors();
  const { isTablet, insets, width } = useResponsive();

  return (
    <AdaptiveRoleShell activeRoute="Dashboard">
      <Tab.Navigator id="buyerTabs" screenOptions={getTabOptions(colors.primary, colors, isTablet, insets.bottom, width < 360) as any}>
      <Tab.Screen
        name="Dashboard"
        component={BuyerDashboard}
        options={{
          tabBarIcon: ({ color, size }) => <Ionicons name="home" size={size} color={color} />,
          tabBarLabel: 'Home',
        }}
      />
      <Tab.Screen
        name="Marketplace"
        component={MarketplaceScreen}
        options={{
          tabBarIcon: ({ color, size }) => <Ionicons name="storefront" size={size} color={color} />,
          tabBarLabel: 'Market',
        }}
      />
      <Tab.Screen
        name="Offers"
        component={OffersScreen}
        options={{
          tabBarIcon: ({ color, size }) => <Ionicons name="pricetag" size={size} color={color} />,
          tabBarLabel: 'Offers',
        }}
      />
      <Tab.Screen
        name="Chat"
        component={ChatScreen}
        options={{
          tabBarIcon: ({ color, size }) => (
            <View style={{ position: 'relative' }}>
              <Ionicons name="chatbubbles" size={size} color={color} />
              {state.unreadChatCount > 0 && (
                <View style={styles.tabBadge}>
                  <Text style={styles.tabBadgeText}>
                    {state.unreadChatCount > 9 ? '9+' : state.unreadChatCount}
                  </Text>
                </View>
              )}
            </View>
          ),
          tabBarLabel: 'Chat',
        }}
      />
      <Tab.Screen
        name="Orders"
        component={OrderHistoryScreen}
        options={{
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="document-text" size={size} color={color} />
          ),
          tabBarLabel: 'Orders',
        }}
      />
    </Tab.Navigator>
    </AdaptiveRoleShell>
  );
}

function AdminTabs() {
  const { state, getColors } = useApp();
  const colors = getColors();
  const { isTablet, insets, width } = useResponsive();
  return (
    <AdaptiveRoleShell activeRoute="AdminDashboard">
      <Tab.Navigator id="adminTabs" screenOptions={getTabOptions(Colors.adminPurple, colors, isTablet, insets.bottom, width < 360) as any}>
      <Tab.Screen
        name="AdminDashboard"
        component={AdminDashboard}
        options={{
          tabBarIcon: ({ color, size }) => <Ionicons name="grid" size={size} color={color} />,
          tabBarLabel: 'Dashboard',
        }}
      />
      <Tab.Screen
        name="AdminUsers"
        component={AdminUsersScreen}
        options={{
          tabBarIcon: ({ color, size }) => <Ionicons name="people" size={size} color={color} />,
          tabBarLabel: 'Users',
        }}
      />
      <Tab.Screen
        name="Marketplace"
        component={MarketplaceScreen}
        options={{
          tabBarIcon: ({ color, size }) => <Ionicons name="storefront" size={size} color={color} />,
          tabBarLabel: 'Market',
        }}
      />
      <Tab.Screen
        name="Chat"
        component={ChatScreen}
        options={{
          tabBarIcon: ({ color, size }) => (
            <View style={{ position: 'relative' }}>
              <Ionicons name="chatbubbles" size={size} color={color} />
              {state.unreadChatCount > 0 && (
                <View style={styles.tabBadge}>
                  <Text style={styles.tabBadgeText}>
                    {state.unreadChatCount > 9 ? '9+' : state.unreadChatCount}
                  </Text>
                </View>
              )}
            </View>
          ),
          tabBarLabel: 'Chat',
        }}
      />
      <Tab.Screen
        name="Notifications"
        component={NotificationsScreen}
        options={{
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="notifications" size={size} color={color} />
          ),
          tabBarLabel: 'Alerts',
        }}
      />
    </Tab.Navigator>
    </AdaptiveRoleShell>
  );
}

function MainStack() {
  const { state } = useApp();
  const role = state.user?.role || 'farmer';
  const HomeComponent =
    role === 'farmer'
      ? FarmerTabs
      : role === 'buyer'
        ? BuyerTabs
        : role === 'logistics'
          ? LogisticsTabs
          : AdminTabs;

  return (
    <Stack.Navigator id="mainStack" screenOptions={{ headerShown: false, animation: 'slide_from_right' } as any}>
      <Stack.Screen name="Home" component={HomeComponent} />
      <Stack.Screen name="Chat" component={ChatScreen} />
      <Stack.Screen name="Notifications" component={NotificationsScreen} />
      <Stack.Screen name="MyListings" component={MyListingsScreen} />
      <Stack.Screen name="AddCrop" component={AddCropScreen} />
      <Stack.Screen name="FarmerAnalytics" component={FarmerAnalyticsScreen} />
      <Stack.Screen name="BankDetails" component={BankDetailsScreen} />
      <Stack.Screen name="Withdrawal" component={WithdrawalScreen} />
      <Stack.Screen name="AddTruck" component={AddTruckScreen} />
      <Stack.Screen name="LogisticsJobs" component={LogisticsJobsScreen} />
      <Stack.Screen name="JobDetails" component={JobDetailsScreen} />
      <Stack.Screen name="LogisticsWithdrawal" component={LogisticsWithdrawalScreen} />
      <Stack.Screen name="MyTrucks" component={MyTrucksScreen} />
      <Stack.Screen name="LogisticsEarnings" component={LogisticsEarningsScreen} />
      <Stack.Screen name="LogisticsBankDetails" component={LogisticsBankDetailsScreen} />
      <Stack.Screen name="Search" component={SearchScreen} options={{ animation: 'fade' }} />
      <Stack.Screen name="CropDetail" component={CropDetailScreen} />
      <Stack.Screen name="MakeOffer" component={MakeOfferScreen} />
      <Stack.Screen name="Offers" component={OffersScreen} />
      <Stack.Screen name="Contracts" component={ContractsScreen} />
      <Stack.Screen name="Payment" component={PaymentScreen} />
      <Stack.Screen name="PaymentHistory" component={PaymentHistoryScreen} />
      <Stack.Screen name="OrderHistory" component={OrderHistoryScreen} />
      <Stack.Screen name="Review" component={ReviewScreen} />
      <Stack.Screen name="Weather" component={WeatherScreen} />
      <Stack.Screen name="MandiPrices" component={MandiPricesScreen} />
      <Stack.Screen name="Profile" component={ProfileScreen} />
      <Stack.Screen name="GovtSchemes" component={GovtSchemesScreen} />
      <Stack.Screen name="AdminAnalytics" component={AdminAnalyticsScreen} />
      <Stack.Screen name="AdminUsers" component={AdminUsersScreen} />
      <Stack.Screen name="AdminRevenue" component={AdminRevenueScreen} />
      <Stack.Screen name="AdminCMS" component={AdminCMSScreen} />
      <Stack.Screen name="AdminSettings" component={AdminSettingsScreen} />
      <Stack.Screen name="AdminAuditLogs" component={AdminAuditLogsScreen} />
      <Stack.Screen name="AdminTransport" component={AdminTransportScreen} />
      <Stack.Screen name="AdminTransportHistory" component={AdminTransportHistoryScreen} />
      <Stack.Screen name="AdminPayouts" component={AdminPayoutsScreen} />
      <Stack.Screen name="AdminTruckApproval" component={AdminTruckApprovalScreen} />
      <Stack.Screen name="HelpCenter" component={HelpCenterScreen} />
      <Stack.Screen name="CropPrediction" component={CropPredictionScreen} />
      <Stack.Screen name="TrackDelivery" component={TrackDeliveryScreen} />
      <Stack.Screen
        name="VoiceVideoCall"
        component={VoiceVideoCallScreen}
        options={{ animation: 'fade' }}
      />
      <Stack.Screen name="ContractGenerator" component={ContractGeneratorScreen} />
      <Stack.Screen name="MarketMap" component={MarketMapScreen} />
      <Stack.Screen name="UserReviews" component={UserReviewsScreen} />
      <Stack.Screen name="TransportSelection" component={TransportSelectionScreen} />
      {/* ─── New Feature Screens ─── */}
      <Stack.Screen name="ExpenseTracker" component={ExpenseTrackerScreen} />
      <Stack.Screen name="PriceAlerts" component={PriceAlertScreen} />
      <Stack.Screen name="FavouriteFarmers" component={FavouriteFarmersScreen} />
      <Stack.Screen name="CommunityForum" component={CommunityForumScreen} />
      <Stack.Screen name="KYCVerification" component={KYCVerificationScreen} />
      <Stack.Screen name="EarningsDashboard" component={EarningsDashboardScreen} />
      <Stack.Screen name="DisputeChatbot" component={DisputeChatbotScreen} />
      <Stack.Screen name="PriceTrends" component={PriceTrendsScreen} />
    </Stack.Navigator>
  );
}

export default function AppNavigator() {
  if (__DEV__) console.log('[AppNavigator] useApp is:', typeof useApp);
  const { state, getColors } = useApp();

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((networkState) => {
      if (networkState.isConnected && networkState.isInternetReachable !== false) {
        processSyncQueue();
      }
    });
    return () => unsubscribe();
  }, []);

  if (state.isLoading && state.isAuthenticated && !state.user) {
    const colors = useApp().getColors();
    return (
      <View style={[styles.loadingContainer, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={[styles.loadingText, { color: colors.textSecondary }]}>
          Synchronizing Data...
        </Text>
      </View>
    );
  }

  return (
    <Stack.Navigator id="rootStack" screenOptions={{ headerShown: false } as any}>
      {!state.isAuthenticated ? (
        <>
          <Stack.Screen name="Welcome" component={WelcomeScreen} />
          <Stack.Screen name="Login" component={LoginScreen} />
          <Stack.Screen name="Register" component={RegisterScreen} />
        </>
      ) : (
        <Stack.Screen name="Main" component={MainStack} />
      )}
      <Stack.Screen name="Maintenance" component={MaintenanceScreen} options={{ animation: 'fade' }} />
    </Stack.Navigator>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: Colors.white,
    borderTopWidth: 0,
    height: Platform.OS === 'ios' ? 88 : 65,
    paddingBottom: Platform.OS === 'ios' ? 28 : 8,
    paddingTop: 6,
    ...Shadows.md,
  },
  addTabBtn: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Platform.OS === 'ios' ? 20 : 30,
    ...Shadows.md,
  },
  tabBadge: {
    position: 'absolute',
    top: -4,
    right: -8,
    backgroundColor: Colors.secondary,
    borderRadius: 8,
    minWidth: 16,
    height: 16,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 2,
  },
  tabBadgeText: { fontSize: 9, color: Colors.white, fontWeight: '700' },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
});
