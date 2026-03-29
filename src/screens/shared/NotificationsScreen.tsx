import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Alert,
  Dimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScreenWrapper } from '../../components/shared/ScreenWrapper';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Colors, FontSize, Spacing, BorderRadius, Shadows } from '../../constants/theme';
import Skeleton from '../../components/shared/Skeleton';
import { useApp } from '../../store/AppContext';
import api from '../../services/api';
import { DynamicText } from '../../components/shared/DynamicText';
const { width } = Dimensions.get('window');

const getNotifMeta = (type: string, colors: any) => {
  const icons: Record<string, { icon: string; color: string }> = {
    new_offer: { icon: 'cash-outline', color: colors.primary },
    offer_accepted: { icon: 'checkmark-circle-outline', color: colors.success },
    offer_rejected: { icon: 'close-circle-outline', color: colors.error },
    offer_countered: { icon: 'swap-horizontal-outline', color: colors.info },
    payment_received: { icon: 'wallet-outline', color: colors.success },
    payment_released: { icon: 'arrow-up-circle-outline', color: colors.success },
    payment_failed: { icon: 'warning-outline', color: colors.error },
    refund_processed: { icon: 'refresh-circle-outline', color: colors.info },
    contract_created: { icon: 'document-text-outline', color: colors.primary },
    dispute_raised: { icon: 'alert-circle-outline', color: colors.warning },
    dispute_resolved: { icon: 'shield-checkmark-outline', color: colors.success },
    account_verified: { icon: 'person-circle-outline', color: colors.success },
    system: { icon: 'notifications-outline', color: colors.textSecondary },
  };
  return icons[type] ?? { icon: 'notifications-outline', color: colors.textSecondary };
};

const timeAgo = (dateStr: string) => {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60_000);
  const hours = Math.floor(diff / 3_600_000);
  const days = Math.floor(diff / 86_400_000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days < 7) return `${days}d ago`;
  return new Date(dateStr).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
};

export default function NotificationsScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const { state, dispatch, getColors } = useApp();
  const colors = getColors();
  const isDark = colors.isDark;

  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);

  // ── Load from API ─────────────────────────────────────────────────────────
  const loadNotifications = useCallback(async () => {
    try {
      const res = await api.getNotifications({ limit: 100 });
      if (res.success) {
        const notifs = res.data?.notifications ?? res.data ?? [];
        dispatch({ type: 'SET_NOTIFICATIONS', payload: Array.isArray(notifs) ? notifs : [] });
      }
    } catch (err) {
      console.error('Load notifications error:', err);
    }
  }, [dispatch]);

  useEffect(() => {
    setLoading(true);
    loadNotifications().finally(() => setLoading(false));
  }, [loadNotifications]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadNotifications();
    setRefreshing(false);
  };

  // ── Mark single as read ───────────────────────────────────────────────────
  const markRead = async (notif: any) => {
    const id = notif._id ?? notif.id;
    if (notif.isRead || notif.read) return;
    try {
      await api.markNotificationRead(id);
      dispatch({
        type: 'UPDATE_NOTIFICATION',
        payload: { ...notif, id, _id: id, isRead: true, read: true },
      });
    } catch {
      /* non-critical */
    }
  };

  // ── Mark all as read ──────────────────────────────────────────────────────
  const markAllRead = async () => {
    setMarkingAll(true);
    try {
      await api.markAllNotificationsRead();
      const updated = (state.notifications ?? []).map((n: any) => ({
        ...n,
        isRead: true,
        read: true,
      }));
      dispatch({ type: 'SET_NOTIFICATIONS', payload: updated });
    } catch {
      Alert.alert('Error', 'Failed to mark all as read');
    } finally {
      setMarkingAll(false);
    }
  };

  // ── Navigate based on notification type ───────────────────────────────────
  const handlePress = async (notif: any) => {
    const id = notif._id ?? notif.id;
    if (!(notif.isRead || notif.read)) {
      dispatch({
        type: 'UPDATE_NOTIFICATION',
        payload: { ...notif, id, _id: id, isRead: true, read: true },
      });
      api.markNotificationRead(id).catch(() => {});
    }

    const type = notif.type ?? '';
    const dataId = notif.data?.id || notif.data?.orderId || notif.data?.contractId;

    if (type.includes('offer')) {
      navigation.navigate('Offers', { offerId: dataId });
    } else if (type.includes('contract') || type.includes('payment') || type.includes('dispute') || type.includes('delivery')) {
      navigation.navigate('Contracts', { contractId: dataId });
    } else if (type.includes('verified')) {
      navigation.navigate('Profile');
    } else if (type === 'system' && notif.data?.screen) {
      navigation.navigate(notif.data.screen, notif.data.params);
    }
  };

  const unreadCount = (state.notifications ?? []).filter((n: any) => !(n.isRead || n.read)).length;

  // ── Render item ───────────────────────────────────────────────────────────
  const renderItem = ({ item }: { item: any }) => {
    const isRead = item.isRead || item.read || false;
    const meta = getNotifMeta(item.type, colors);
    const timeStr = item.createdAt ? timeAgo(item.createdAt) : '';

    return (
      <TouchableOpacity style={[styles.item]} onPress={() => handlePress(item)} activeOpacity={0.7}>
        <View
          style={[
            styles.itemInner,
            { backgroundColor: colors.surface, borderColor: isDark ? colors.border : '#F1F3F5' },
            !isRead && {
              borderColor: colors.primary + '30',
              borderLeftWidth: 4,
              borderLeftColor: colors.primary,
            },
          ]}
        >
          <View
            style={[
              styles.iconCircle,
              {
                backgroundColor: meta.color + '15',
                borderColor: meta.color + '25',
                borderWidth: 1,
              },
            ]}
          >
            <Ionicons name={meta.icon as any} size={20} color={meta.color} />
          </View>

          <View style={styles.itemContent}>
            <View style={styles.itemHeaderRow}>
              <DynamicText
                style={[
                  styles.itemTitle,
                  { color: colors.text },
                  !isRead && { color: colors.primary, fontWeight: '800' },
                ]}
                numberOfLines={1}
              >
                {item.title ?? 'Notification'}
              </DynamicText>
              <DynamicText style={[styles.itemTime, { color: colors.textLight }]}>
                {timeStr}
              </DynamicText>
            </View>
            <DynamicText
              style={[styles.itemBody, { color: colors.textSecondary }]}
              numberOfLines={2}
            >
              {item.body ?? item.message ?? ''}
            </DynamicText>

            {!isRead && (
              <View style={[styles.newBadge, { backgroundColor: colors.primary + '15' }]}>
                <View style={[styles.newBadgeDot, { backgroundColor: colors.primary }]} />
                <DynamicText style={[styles.newBadgeText, { color: colors.primary }]}>
                  NEW
                </DynamicText>
              </View>
            )}
          </View>

          <Ionicons
            name="chevron-forward"
            size={14}
            color={colors.textLight}
            style={{ alignSelf: 'center' }}
          />
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <ScreenWrapper backgroundColor={colors.background} scrollable={false} headerTransparent>
      <LinearGradient
        colors={[colors.primary, colors.primary + 'CC']}
        style={[styles.header, { paddingTop: (insets?.top || 0) + 12 }]}
      >
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={{ paddingRight: 10 }}>
            <Ionicons name="arrow-back" size={24} color={Colors.white} />
          </TouchableOpacity>
          <DynamicText style={[styles.headerTitle, { color: Colors.white }]}>
            Notifications
          </DynamicText>
          {unreadCount > 0 && (
            <View style={styles.unreadBadge}>
              <DynamicText style={[styles.unreadBadgeText, { color: Colors.white }]}>
                {unreadCount}
              </DynamicText>
            </View>
          )}
          {unreadCount > 0 && (
            <TouchableOpacity onPress={markAllRead} disabled={markingAll} style={styles.markAllBtn}>
              {markingAll ? (
                <ActivityIndicator size="small" color={Colors.white} />
              ) : (
                <DynamicText style={[styles.markAllText, { color: Colors.white }]}>
                  Mark all read
                </DynamicText>
              )}
            </TouchableOpacity>
          )}
        </View>
      </LinearGradient>

      {loading && !refreshing && (state.notifications || []).length === 0 ? (
        <View style={{ padding: 20 }}>
          <Skeleton height={80} style={{ marginBottom: 12 }} />
          <Skeleton height={80} style={{ marginBottom: 12 }} />
          <Skeleton height={80} style={{ marginBottom: 12 }} />
          <Skeleton height={80} style={{ marginBottom: 12 }} />
          <Skeleton height={80} style={{ marginBottom: 12 }} />
        </View>
      ) : (
        <FlatList
          data={state.notifications ?? []}
          keyExtractor={(item) => String(item._id ?? item.id ?? Math.random())}
          renderItem={renderItem}
          contentContainerStyle={{ paddingVertical: 12, paddingBottom: 100 }}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[colors.primary]}
              tintColor={colors.primary}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Ionicons name="notifications-off-outline" size={56} color={colors.textLight} />
              <DynamicText style={[styles.emptyTitle, { color: colors.text }]}>
                No notifications yet
              </DynamicText>
              <DynamicText style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
                Activity on your listings and offers will appear here
              </DynamicText>
            </View>
          }
        />
      )}
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: Spacing.md,
    paddingBottom: 20,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    ...Shadows.sm,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headerTitle: { fontSize: 20, fontWeight: '800', color: Colors.white, flex: 1 },
  unreadBadge: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  unreadBadgeText: { fontSize: 12, fontWeight: '800', color: Colors.white },
  markAllBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  markAllText: { fontSize: 12, fontWeight: '700', color: Colors.white },

  item: { paddingHorizontal: Spacing.md, paddingVertical: 6 },
  itemUnread: {},
  itemInner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 16,
    backgroundColor: Colors.white,
    borderRadius: 20,
    gap: 14,
    borderWidth: 1,
    borderColor: '#F1F3F5',
    ...Shadows.sm,
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
  },
  itemContent: { flex: 1 },
  itemHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  itemTitle: { fontSize: 15, fontWeight: '600', color: Colors.text, flex: 1, marginRight: 10 },
  itemTitleUnread: { fontWeight: '800', color: Colors.primary },
  itemBody: { fontSize: 13, color: Colors.textSecondary, lineHeight: 18, marginBottom: 8 },
  itemTime: { fontSize: 11, color: Colors.textLight, fontWeight: '600' },

  newBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primary + '10',
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    gap: 4,
  },
  newBadgeDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: Colors.primary },
  newBadgeText: { fontSize: 9, fontWeight: '900', color: Colors.primary, letterSpacing: 0.5 },

  emptyState: { alignItems: 'center', paddingVertical: 120, paddingHorizontal: 40 },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: Colors.text,
    marginTop: 20,
    marginBottom: 10,
  },
  emptySubtitle: { fontSize: 14, color: Colors.textSecondary, textAlign: 'center', lineHeight: 22 },
});
