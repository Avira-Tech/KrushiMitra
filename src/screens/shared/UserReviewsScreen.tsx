import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';

import { Colors, Shadows, Spacing, FontSize, BorderRadius } from '../../constants/theme';
import api from '../../services/api';
import { useApp } from '../../store/AppContext';
import { DynamicText } from '../../components/shared/DynamicText';

export default function UserReviewsScreen({ route, navigation }: any) {
  const insets = useSafeAreaInsets();
  const { state, getColors } = useApp();
  const colors = getColors();
  const isDark = colors.isDark;
  const { userId, userName } = route.params || {};

  const [reviews, setReviews] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [summary, setSummary] = useState<any>(null);

  const loadReviews = useCallback(async () => {
    if (!userId) return;
    try {
      const res = await api.getUserReviews(userId);
      if (res.success) {
        setReviews(res.data.reviews || []);
        if (res.data.stats) {
          setSummary({
            average: (res.data.stats.avgRating || 0).toFixed(1),
            count: res.data.stats.count || 0,
          });
        }
      }
    } catch (err) {
      console.error('Load reviews error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [userId]);

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

  const onRefresh = () => {
    setRefreshing(true);
    loadReviews();
  };

  const renderReview = ({ item }: { item: any }) => (
    <View
      style={[styles.reviewCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
    >
      <View style={styles.reviewHeader}>
        <View style={styles.reviewerInfo}>
          <View style={[styles.avatarPlaceholder, { backgroundColor: colors.primary + '15' }]}>
            <DynamicText style={[styles.avatarText, { color: colors.primary }]}>
              {(item.reviewer?.name || 'U').charAt(0)}
            </DynamicText>
          </View>
          <View>
            <DynamicText style={[styles.reviewerName, { color: colors.text }]}>
              {item.reviewer?.name || 'Anonymous'}
            </DynamicText>
            <DynamicText style={[styles.reviewDate, { color: colors.textLight }]}>
              {new Date(item.createdAt).toLocaleDateString('en-IN')}
            </DynamicText>
          </View>
        </View>
        <View style={[styles.ratingBadge, { backgroundColor: colors.warning + '15' }]}>
          <Ionicons name="star" size={12} color={colors.warning} />
          <DynamicText style={[styles.ratingText, { color: colors.warning }]}>
            {item.rating.toFixed(1)}
          </DynamicText>
        </View>
      </View>
      <DynamicText style={[styles.comment, { color: colors.textSecondary }]}>
        {item.comment}
      </DynamicText>
      {item.contract && (
        <View style={[styles.contractRef, { borderTopColor: colors.border }]}>
          <Ionicons name="document-text-outline" size={12} color={colors.textLight} />
          <DynamicText style={[styles.contractText, { color: colors.textLight }]}>
            Verified Transaction
          </DynamicText>
        </View>
      )}
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <LinearGradient
        colors={[colors.primaryDark, colors.primary]}
        style={[styles.header, { paddingTop: (insets?.top || 0) + 12 }]}
      >
        <View style={styles.headerTop}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={[styles.headerBtn, { backgroundColor: 'rgba(255,255,255,0.15)' }]}
          >
            <Ionicons name="arrow-back" size={24} color={Colors.white} />
          </TouchableOpacity>
          <DynamicText style={[styles.headerTitle, { color: Colors.white }]}>
            User Reviews
          </DynamicText>
          <View style={{ width: 44 }} />
        </View>

        {summary && (
          <View style={styles.summaryRow}>
            <View style={styles.summaryItem}>
              <DynamicText style={[styles.summaryValue, { color: Colors.white }]}>
                {summary.average}
              </DynamicText>
              <DynamicText style={[styles.summaryLabel, { color: 'rgba(255,255,255,0.7)' }]}>
                Avg Rating
              </DynamicText>
            </View>
            <View style={[styles.summaryDivider, { backgroundColor: 'rgba(255,255,255,0.3)' }]} />
            <View style={styles.summaryItem}>
              <DynamicText style={[styles.summaryValue, { color: Colors.white }]}>
                {summary.count}
              </DynamicText>
              <DynamicText style={[styles.summaryLabel, { color: 'rgba(255,255,255,0.7)' }]}>
                Total Reviews
              </DynamicText>
            </View>
          </View>
        )}
      </LinearGradient>

      {loading ? (
        <View style={styles.centerRef}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={reviews}
          keyExtractor={(item) => item._id || item.id}
          renderItem={renderReview}
          contentContainerStyle={styles.listContainer}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[colors.primary]}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons name="chatbubbles-outline" size={60} color={colors.textLight} />
              <DynamicText style={[styles.emptyText, { color: colors.textSecondary }]}>
                No reviews yet for {userName || 'this user'}.
              </DynamicText>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 30,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    ...Shadows.md,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  headerBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: { fontSize: 20, fontWeight: '800', color: Colors.white },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 10,
  },
  summaryItem: { alignItems: 'center', paddingHorizontal: 30 },
  summaryValue: { fontSize: 24, fontWeight: '900', color: Colors.white },
  summaryLabel: { fontSize: 12, color: 'rgba(255,255,255,0.7)', fontWeight: '600', marginTop: 2 },
  summaryDivider: { width: 1, height: 30, backgroundColor: 'rgba(255,255,255,0.3)' },

  listContainer: { padding: 20, paddingBottom: 40 },
  centerRef: { flex: 1, justifyContent: 'center', alignItems: 'center' },

  reviewCard: {
    backgroundColor: Colors.white,
    borderRadius: 20,
    padding: 16,
    marginBottom: 16,
    ...Shadows.sm,
    borderWidth: 1,
    borderColor: '#F1F3F5',
  },
  reviewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  reviewerInfo: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatarPlaceholder: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.primary + '15',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: { fontSize: 16, fontWeight: '800', color: Colors.primary },
  reviewerName: { fontSize: 15, fontWeight: '700', color: Colors.text },
  reviewDate: { fontSize: 11, color: Colors.textLight, marginTop: 2 },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.gold + '15',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  ratingText: { fontSize: 12, fontWeight: '800', color: '#B8860B' },
  comment: { fontSize: 14, color: Colors.textSecondary, lineHeight: 20 },
  contractRef: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F3F5',
  },
  contractText: { fontSize: 11, color: Colors.textLight, fontWeight: '600' },

  emptyContainer: { alignItems: 'center', marginTop: 100, paddingHorizontal: 40 },
  emptyText: {
    fontSize: 16,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginTop: 20,
    fontWeight: '500',
  },
});
