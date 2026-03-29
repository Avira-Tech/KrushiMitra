import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Dimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Colors, Shadows } from '../../constants/theme';
import api from '../../services/api';
import { useApp } from '../../store/AppContext';
import { DynamicText } from '../../components/shared/DynamicText';
import { PaginationControls } from '../../components/shared/PaginationControls';

const { width } = Dimensions.get('window');

export default function AdminTransportHistoryScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const { state, getColors } = useApp();
  const colors = getColors();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [history, setHistory] = useState<any[]>([]);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [total, setTotal] = useState(0);

  const loadHistory = async (p = page, l = limit) => {
    try {
      setLoading(true);
      const res = await api.getContracts({ hasTransport: true, page: p, limit: l });
      if (res.success) {
        setHistory(res.data.contracts || []);
        setTotal(res.pagination?.total || 0);
        setPage(p);
      }
    } catch (err) {
      console.error('Load transport history error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadHistory(1, limit);
  }, [limit]);

  const onRefresh = () => {
    setRefreshing(true);
    loadHistory();
  };

  const renderItem = ({ item }: { item: any }) => (
    <View style={[styles.historyCard, { backgroundColor: colors.surface }]}>
      <View style={styles.cardHeader}>
        <View style={[styles.providerBadge, { backgroundColor: colors.primary }]}>
          <Ionicons name="bus" size={12} color="#FFF" />
          <DynamicText style={styles.providerText}>
            {item.transport?.provider?.toUpperCase() || 'ULIP'}
          </DynamicText>
        </View>
        <DynamicText style={[styles.dateText, { color: colors.textSecondary }]}>
          {new Date(item.createdAt).toLocaleDateString()}
        </DynamicText>
      </View>

      <View style={[styles.cardMain, { borderBottomColor: colors.border }]}>
        <View style={styles.routeRow}>
          <View style={styles.locationInfo}>
            <DynamicText style={[styles.locLabel, { color: colors.textSecondary }]}>
              FROM
            </DynamicText>
            <DynamicText style={[styles.locName, { color: colors.text }]} numberOfLines={1}>
              {item.farmer?.name || item.farmerName}
            </DynamicText>
          </View>
          <Ionicons
            name="arrow-forward"
            size={16}
            color={colors.textSecondary}
            style={{ marginHorizontal: 10 }}
          />
          <View style={styles.locationInfo}>
            <DynamicText style={[styles.locLabel, { color: colors.textSecondary }]}>TO</DynamicText>
            <DynamicText style={[styles.locName, { color: colors.text }]} numberOfLines={1}>
              {item.buyer?.name || item.buyerName}
            </DynamicText>
          </View>
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <DynamicText style={[styles.statLabel, { color: colors.textSecondary }]}>
              Distance
            </DynamicText>
            <DynamicText style={[styles.statValue, { color: colors.text }]}>
              {(item.distance || item.transport?.distanceKm || 0).toFixed(1)} km
            </DynamicText>
          </View>
          <View style={styles.statItem}>
            <DynamicText style={[styles.statLabel, { color: colors.textSecondary }]}>
              Weight
            </DynamicText>
            <DynamicText style={[styles.statValue, { color: colors.text }]}>
              {item.terms?.quantity || item.quantity} kg
            </DynamicText>
          </View>
          <View style={styles.statItem}>
            <DynamicText style={[styles.statLabel, { color: colors.textSecondary }]}>
              Revenue
            </DynamicText>
            <DynamicText style={[styles.statValue, { color: colors.primary }]}>
              ₹{item.transport?.estimatedCost || 0}
            </DynamicText>
          </View>
        </View>
      </View>

      <TouchableOpacity
        style={styles.trackBtn}
        onPress={() => navigation.navigate('TrackDelivery', { contract: item })}
      >
        <DynamicText style={[styles.trackBtnText, { color: colors.primary }]}>
          View Tracking
        </DynamicText>
        <Ionicons name="chevron-forward" size={16} color={colors.primary} />
      </TouchableOpacity>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <LinearGradient
        colors={[colors.primaryDark, colors.primary, colors.accent]}
        style={[styles.header, { paddingTop: insets.top + 12 }]}
      >
        <View style={styles.headerContent}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={24} color="#FFF" />
          </TouchableOpacity>
          <DynamicText style={styles.headerTitle}>Transport History</DynamicText>
          <View style={{ width: 40 }} />
        </View>
      </LinearGradient>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={history}
          keyExtractor={(item) => item._id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContainer}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.primary}
            />
          }
          ListFooterComponent={
            <View style={{ paddingBottom: 40 }}>
              <PaginationControls
                currentPage={page}
                totalItems={total}
                limit={limit}
                onPageChange={(p) => loadHistory(p)}
                onLimitChange={(l) => setLimit(l)}
              />
            </View>
          }
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Ionicons name="bus-outline" size={60} color={colors.textSecondary + '50'} />
              <DynamicText style={[styles.emptyTitle, { color: colors.text }]}>
                No Transport Records
              </DynamicText>
              <DynamicText style={[styles.emptySub, { color: colors.textSecondary }]}>
                All automated logistics orders will appear here.
              </DynamicText>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 24,
    paddingBottom: 30,
    borderBottomLeftRadius: 40,
    borderBottomRightRadius: 40,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.1,
    shadowRadius: 15,
  },
  headerContent: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  headerTitle: { fontSize: 24, fontWeight: '900', color: '#FFF', letterSpacing: -0.5 },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },

  listContainer: { padding: 24, paddingBottom: 100 },
  historyCard: { borderRadius: 28, padding: 24, marginBottom: 20, ...Shadows.md, borderWidth: 1, borderColor: 'rgba(0,0,0,0.02)' },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  providerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
  },
  providerText: { color: '#FFF', fontSize: 11, fontWeight: '900', marginLeft: 6, letterSpacing: 0.5 },
  dateText: { fontSize: 13, fontWeight: '700' },

  cardMain: { borderBottomWidth: 1.5, paddingBottom: 20, marginBottom: 16 },
  routeRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  locationInfo: { flex: 1 },
  locLabel: { fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  locName: { fontSize: 16, fontWeight: '800', marginTop: 4 },

  statsRow: { flexDirection: 'row', justifyContent: 'space-between' },
  statItem: { alignItems: 'flex-start' },
  statLabel: { fontSize: 12, fontWeight: '700' },
  statValue: { fontSize: 16, fontWeight: '900', marginTop: 4 },

  trackBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.02)',
  },
  trackBtnText: { fontSize: 14, fontWeight: '800', marginRight: 6 },

  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyState: { alignItems: 'center', marginTop: 120 },
  emptyTitle: { fontSize: 20, fontWeight: '900', marginTop: 20 },
  emptySub: { fontSize: 15, textAlign: 'center', marginTop: 10, fontWeight: '600' },
});
