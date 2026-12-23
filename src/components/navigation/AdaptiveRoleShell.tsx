import React, { useState } from 'react';
import {
  View,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import { useApp, Offer } from '../../store/AppContext';
import { useResponsive } from '../../hooks/useResponsive';
import { BorderRadius, FontSize, Shadows, Spacing, TouchTarget } from '../../constants/theme';
import { DynamicText } from '../shared/DynamicText';
import { StatusBadge } from '../ui/StatusBadge';

export interface RailNavItem {
  route: string;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  badge?: number;
}

const ROLE_NAV_ITEMS: Record<string, RailNavItem[]> = {
  farmer: [
    { route: 'Dashboard', label: 'Home', icon: 'home' },
    { route: 'MyListings', label: 'Listings', icon: 'list' },
    { route: 'AddCropTab', label: 'Add Crop', icon: 'add-circle' },
    { route: 'Offers', label: 'Offers', icon: 'pricetag' },
    { route: 'Chat', label: 'Chat', icon: 'chatbubbles' },
    { route: 'MandiPrices', label: 'Mandi Bhav', icon: 'trending-up' },
    { route: 'ExpenseTracker', label: 'Expenses', icon: 'wallet' },
    { route: 'FarmerAnalytics', label: 'Analytics', icon: 'bar-chart' },
  ],
  buyer: [
    { route: 'Dashboard', label: 'Home', icon: 'home' },
    { route: 'Marketplace', label: 'Market', icon: 'storefront' },
    { route: 'MarketMap', label: 'Farm Map', icon: 'map' },
    { route: 'Offers', label: 'Offers', icon: 'pricetag' },
    { route: 'Orders', label: 'Orders', icon: 'document-text' },
    { route: 'TrackDelivery', label: 'Track', icon: 'navigate' },
    { route: 'Chat', label: 'Chat', icon: 'chatbubbles' },
  ],
  logistics: [
    { route: 'Dashboard', label: 'Home', icon: 'home' },
    { route: 'LogisticsJobs', label: 'Job Board', icon: 'search' },
    { route: 'Contracts', label: 'My Jobs', icon: 'document-text' },
    { route: 'MyTrucks', label: 'My Fleet', icon: 'bus' },
    { route: 'LogisticsEarnings', label: 'Earnings', icon: 'cash' },
    { route: 'Chat', label: 'Chat', icon: 'chatbubbles' },
  ],
  admin: [
    { route: 'AdminDashboard', label: 'Dashboard', icon: 'grid' },
    { route: 'AdminUsers', label: 'Users & KYC', icon: 'people' },
    { route: 'AdminTruckApproval', label: 'Trucks', icon: 'bus' },
    { route: 'AdminPayouts', label: 'Payouts', icon: 'wallet' },
    { route: 'AdminRevenue', label: 'Revenue', icon: 'pie-chart' },
    { route: 'AdminTransport', label: 'Transport', icon: 'navigate' },
    { route: 'AdminCMS', label: 'CMS', icon: 'newspaper' },
    { route: 'AdminAuditLogs', label: 'Audit Logs', icon: 'shield-checkmark' },
  ],
};

interface AdaptiveRoleShellProps {
  children: React.ReactNode;
  activeRoute?: string;
}

/**
 * Wraps the role Tab.Navigator:
 * - On Mobile (< 600px): renders children directly (bottom tabs handle nav).
 * - On Tablet Portrait (600-899px): collapsible left navigation rail.
 * - On Tablet Landscape (>= 900px): persistent expanded left navigation sidebar.
 */
export const AdaptiveRoleShell: React.FC<AdaptiveRoleShellProps> = ({
  children,
  activeRoute,
}) => {
  const navigation = useNavigation<any>();
  const { state, dispatch, getColors } = useApp();
  const colors = getColors();
  const { isMobile, isTabletPortrait, insets } = useResponsive();
  const [collapsed, setCollapsed] = useState(false);

  if (isMobile) {
    return <View style={styles.flex}>{children}</View>;
  }

  const rawRole = state.user?.role || 'farmer';
  const role = rawRole === 'driver' ? 'logistics' : rawRole;
  const items: RailNavItem[] = ROLE_NAV_ITEMS[role] || ROLE_NAV_ITEMS.farmer;
  const isCompact = isTabletPortrait && collapsed;
  const railWidth = isCompact ? 76 : 232;

  const toggleTheme = () => {
    dispatch({
      type: 'SET_THEME',
      payload: colors.isDark ? 'light' : 'dark',
    });
  };

  return (
    <View style={[styles.shell, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.rail,
          {
            width: railWidth,
            backgroundColor: colors.surface,
            borderRightColor: colors.border,
            paddingTop: Math.max(insets.top, 16),
            paddingBottom: Math.max(insets.bottom, 16),
          },
          Shadows.sm,
        ]}
      >
        {/* Brand Header */}
        <View style={styles.brandRow}>
          <View style={[styles.logoBox, { backgroundColor: colors.primary }]}>
            <Ionicons name="leaf" size={20} color="#FFFFFF" />
          </View>
          {!isCompact && (
            <View style={styles.brandTextWrap}>
              <DynamicText style={[styles.brandTitle, { color: colors.text }]} numberOfLines={1}>
                KrushiMitra
              </DynamicText>
              <DynamicText style={[styles.roleSubtitle, { color: colors.primary }]}>
                {role.toUpperCase()}
              </DynamicText>
            </View>
          )}
          {isTabletPortrait && (
            <TouchableOpacity
              onPress={() => setCollapsed((prev) => !prev)}
              style={styles.collapseBtn}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons
                name={isCompact ? 'chevron-forward' : 'chevron-back'}
                size={18}
                color={colors.textSecondary}
              />
            </TouchableOpacity>
          )}
        </View>

        {/* KYC Status Pill */}
        {!isCompact && state.user?.verificationStatus && (
          <View style={styles.kycRow}>
            <StatusBadge status={state.user.verificationStatus} compact />
          </View>
        )}

        {/* Navigation Items */}
        <ScrollView style={styles.navScroll} showsVerticalScrollIndicator={false}>
          {items.map((item: RailNavItem) => {
            const isActive = activeRoute === item.route;
            const badgeCount =
              item.route === 'Chat'
                ? state.unreadChatCount
                : item.route === 'Offers'
                  ? (state.offers || []).filter((o: Offer) => o.status === 'pending').length
                  : 0;

            return (
              <TouchableOpacity
                key={item.route}
                onPress={() => navigation.navigate(item.route)}
                activeOpacity={0.8}
                style={[
                  styles.navItem,
                  isCompact && styles.navItemCompact,
                  isActive && { backgroundColor: colors.surfaceVariant },
                ]}
              >
                <Ionicons
                  name={item.icon}
                  size={20}
                  color={isActive ? colors.primary : colors.textSecondary}
                />
                {!isCompact && (
                  <DynamicText
                    style={[
                      styles.navLabel,
                      { color: isActive ? colors.primary : colors.text },
                      isActive && styles.navLabelActive,
                    ]}
                    numberOfLines={1}
                  >
                    {item.label}
                  </DynamicText>
                )}
                {!isCompact && badgeCount > 0 && (
                  <View style={[styles.badge, { backgroundColor: colors.secondary }]}>
                    <DynamicText style={styles.badgeText}>
                      {badgeCount > 9 ? '9+' : badgeCount}
                    </DynamicText>
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Footer Controls */}
        <View style={[styles.railFooter, { borderTopColor: colors.border }]}>
          <TouchableOpacity
            onPress={toggleTheme}
            style={[styles.footerBtn, isCompact && styles.navItemCompact]}
          >
            <Ionicons
              name={colors.isDark ? 'sunny' : 'moon'}
              size={19}
              color={colors.textSecondary}
            />
            {!isCompact && (
              <DynamicText style={[styles.navLabel, { color: colors.textSecondary }]}>
                {colors.isDark ? 'Light Mode' : 'Dark Mode'}
              </DynamicText>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => navigation.navigate('Profile')}
            style={[styles.footerBtn, isCompact && styles.navItemCompact]}
          >
            <Ionicons name="person-circle" size={20} color={colors.primary} />
            {!isCompact && (
              <DynamicText style={[styles.navLabel, { color: colors.text }]} numberOfLines={1}>
                {state.user?.name || 'Profile'}
              </DynamicText>
            )}
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.flex}>{children}</View>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  shell: {
    flex: 1,
    flexDirection: 'row',
  },
  rail: {
    borderRightWidth: 1,
    paddingHorizontal: Spacing.sm,
    justifyContent: 'space-between',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    marginBottom: Spacing.sm,
    gap: 10,
  },
  logoBox: {
    width: 38,
    height: 38,
    borderRadius: BorderRadius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTextWrap: {
    flex: 1,
  },
  brandTitle: {
    fontSize: FontSize.md,
    fontWeight: '800',
  },
  roleSubtitle: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  collapseBtn: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kycRow: {
    paddingHorizontal: 6,
    marginBottom: Spacing.sm,
  },
  navScroll: {
    flex: 1,
    marginVertical: Spacing.xs,
  },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: TouchTarget.minSize,
    paddingHorizontal: 12,
    borderRadius: BorderRadius.md,
    marginBottom: 4,
    gap: 12,
  },
  navItemCompact: {
    justifyContent: 'center',
    paddingHorizontal: 0,
  },
  navLabel: {
    fontSize: FontSize.sm,
    fontWeight: '600',
    flex: 1,
  },
  navLabelActive: {
    fontWeight: '800',
  },
  badge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  railFooter: {
    borderTopWidth: 1,
    paddingTop: Spacing.sm,
    gap: 4,
  },
  footerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: TouchTarget.minSize,
    paddingHorizontal: 12,
    borderRadius: BorderRadius.md,
    gap: 12,
  },
});

export default AdaptiveRoleShell;
