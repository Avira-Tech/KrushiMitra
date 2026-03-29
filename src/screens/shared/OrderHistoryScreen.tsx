import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Dimensions,
  Platform,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Colors, Shadows, Spacing } from '../../constants/theme';
import { useApp } from '../../store/AppContext';
import { DynamicText } from '../../components/shared/DynamicText';
import api, { getContracts } from '../../services/api';
import { PaginationControls } from '../../components/shared/PaginationControls';

const { width } = Dimensions.get('window');

export default function OrderHistoryScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const { state, getColors } = useApp();
  const colors = getColors();
  
  const [activeTab, setActiveTab] = useState<'contracts' | 'payments' | 'deliveries'>('contracts');
  const [contracts, setContracts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [total, setTotal] = useState(0);

  const fetchHistory = useCallback(async (p = page, l = limit) => {
    if (!refreshing) setLoading(true);
    try {
      const res = await getContracts({ page: p, limit: l });
      if (res.success) {
        setContracts(res.data || []);
        setTotal(res.pagination?.total || 0);
        setPage(p);
      }
    } catch (error) {
      console.error('Fetch history error:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [refreshing, limit]);

  useEffect(() => {
    fetchHistory(1, limit);
  }, [fetchHistory, limit]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchHistory(1);
  }, [fetchHistory]);

  const getStatusColor = (status: string = '') => {
    const map: Record<string, string> = {
      active: '#2196F3',
      confirmed: '#2196F3',
      completed: colors.success,
      cancelled: colors.error,
      disputed: colors.warning,
      pending: colors.warning,
      escrow: '#2196F3',
      in_escrow: '#2196F3',
      released: colors.success,
      in_transit: '#2196F3',
      delivered: colors.success,
    };
    return map[status.toLowerCase()] || '#9E9E9E';
  };

  const statOrders = total;
  const statActive = contracts.filter((c) =>
    ['active', 'confirmed'].includes(c.status || ''),
  ).length;
  const statValue = contracts.reduce((acc, curr) => acc + (curr.totalAmount || 0), 0);

  const stats = [
    { label: 'Orders', value: statOrders.toString(), icon: '📦' },
    { label: 'Active', value: statActive.toString(), icon: '⏳' },
    { label: 'Value', value: `₹${(statValue / 1000).toFixed(statValue > 0 ? 1 : 0)}K`, icon: '💰' },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <LinearGradient
        colors={[colors.primaryDark, colors.primary]}
        style={[styles.header, { paddingTop: (insets?.top || 0) + 12 }]}
      >
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerBtn}>
            <Ionicons name="arrow-back" size={24} color={Colors.white} />
          </TouchableOpacity>
          <DynamicText style={[styles.headerTitle, { color: Colors.white }]}>
            Order History
          </DynamicText>
          <TouchableOpacity style={styles.headerBtn}>
            <Ionicons name="cloud-download-outline" size={22} color={Colors.white} />
          </TouchableOpacity>
        </View>

        <View
          style={[
            styles.statsStrip,
            { backgroundColor: 'rgba(255,255,255,0.12)', borderColor: 'rgba(255,255,255,0.1)' },
          ]}
        >
          {stats.map((s, i) => (
            <View key={i} style={styles.statItem}>
              <View style={styles.statIconCircle}>
                <Text style={{ fontSize: 16 }}>{s.icon}</Text>
              </View>
              <View>
                <DynamicText style={[styles.statValue, { color: Colors.white }]}>
                  {s.value}
                </DynamicText>
                <DynamicText style={[styles.statLabel, { color: 'rgba(255,255,255,0.7)' }]}>
                  {s.label}
                </DynamicText>
              </View>
              {i < stats.length - 1 && (
                <View style={[styles.statDivider, { backgroundColor: 'rgba(255,255,255,0.1)' }]} />
              )}
            </View>
          ))}
        </View>
      </LinearGradient>

      <View style={[styles.tabContainer, { backgroundColor: colors.surface }]}>
        {(['contracts', 'payments', 'deliveries'] as const).map((tab) => (
          <TouchableOpacity
            key={tab}
            style={[styles.tab, activeTab === tab && { backgroundColor: colors.primary + '10' }]}
            onPress={() => setActiveTab(tab)}
          >
            <DynamicText
              style={[
                styles.tabText,
                { color: colors.textSecondary },
                activeTab === tab && { color: colors.primary },
              ]}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </DynamicText>
          </TouchableOpacity>
        ))}
      </View>

      {loading && !refreshing ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={contracts}
          keyExtractor={(item) => (item.id || item._id) + activeTab}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[colors.primary]}
            />
          }
          ListFooterComponent={
            <PaginationControls
              currentPage={page}
              totalItems={total}
              limit={limit}
              onPageChange={(p) => fetchHistory(p)}
              onLimitChange={(l) => setLimit(l)}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <View style={[styles.emptyIconCircle, { backgroundColor: colors.primary + '10' }]}>
                <Ionicons name="receipt-outline" size={50} color={colors.primary} />
              </View>
              <DynamicText style={[styles.emptyTitle, { color: colors.text }]}>
                No Records Found
              </DynamicText>
              <DynamicText style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
                History of your {activeTab} will appear here.
              </DynamicText>
            </View>
          }
          renderItem={({ item }) => {
            const cropName = item.cropName || item.terms?.cropName || 'Unknown Crop';
            const totalAmount = item.totalAmount || item.terms?.totalAmount || 0;
            const status = item.status || 'pending';
            const pStatus = item.paymentStatus || 'pending';
            const dStatus = item.deliveryStatus || 'pending';

            if (activeTab === 'contracts')
              return (
                <TouchableOpacity
                  style={[
                    styles.historyCard,
                    { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1 },
                  ]}
                  onPress={() =>
                    navigation.navigate('Contracts', { contractId: item.id || item._id })
                  }
                  activeOpacity={0.9}
                >
                  <View style={styles.cardHeader}>
                    <View style={styles.cropInfo}>
                      <DynamicText style={[styles.cropName, { color: colors.text }]}>
                        {cropName}
                      </DynamicText>
                      <DynamicText style={[styles.partyText, { color: colors.textSecondary }]}>
                        {item.farmerName || item.terms?.farmerName || 'Farmer'} ➔ {item.buyerName || item.terms?.buyerName || 'Buyer'}
                      </DynamicText>
                    </View>
                    <View
                      style={[styles.statusBadge, { backgroundColor: getStatusColor(status) + '15' }]}
                    >
                      <DynamicText style={[styles.statusText, { color: getStatusColor(status) }]}>
                        {status.toUpperCase()}
                      </DynamicText>
                    </View>
                  </View>

                  <View style={[styles.cardMetrics, { backgroundColor: colors.background }]}>
                    <View style={styles.metric}>
                      <DynamicText style={[styles.metricLabel, { color: colors.textLight }]}>
                        Quantity
                      </DynamicText>
                      <DynamicText style={[styles.metricValue, { color: colors.text }]}>
                        {item.quantity || item.terms?.quantity || 0} kg
                      </DynamicText>
                    </View>
                    <View style={styles.metric}>
                      <DynamicText style={[styles.metricLabel, { color: colors.textLight }]}>
                        Net Value
                      </DynamicText>
                      <DynamicText style={[styles.metricValue, { color: colors.primary }]}>
                        ₹{totalAmount.toLocaleString('en-IN')}
                      </DynamicText>
                    </View>
                    <View style={styles.metric}>
                      <DynamicText style={[styles.metricLabel, { color: colors.textLight }]}>
                        Date
                      </DynamicText>
                      <DynamicText style={[styles.metricValue, { color: colors.text }]}>
                        {item.createdAt
                          ? new Date(item.createdAt).toLocaleDateString('en-IN', {
                              month: 'short',
                              day: 'numeric',
                            })
                          : 'N/A'}
                      </DynamicText>
                    </View>
                  </View>
                </TouchableOpacity>
              );

            if (activeTab === 'payments')
              return (
                <TouchableOpacity
                  style={[
                    styles.paymentTile,
                    { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1 },
                  ]}
                  onPress={() =>
                    navigation.navigate('Contracts', { contractId: item.id || item._id })
                  }
                >
                  <View style={[styles.payIcon, { backgroundColor: getStatusColor(pStatus) + '12' }]}>
                    <Ionicons
                      name={pStatus === 'released' ? 'checkmark-circle' : 'shield-checkmark'}
                      size={24}
                      color={getStatusColor(pStatus)}
                    />
                  </View>
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <DynamicText style={[styles.payTitle, { color: colors.text }]}>
                      {cropName}
                    </DynamicText>
                    <DynamicText style={[styles.paySub, { color: colors.textLight }]}>
                      {item.createdAt ? new Date(item.createdAt).toLocaleDateString('en-IN') : 'N/A'}
                    </DynamicText>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <DynamicText style={[styles.payAmount, { color: colors.text }]}>
                      ₹{totalAmount.toLocaleString('en-IN')}
                    </DynamicText>
                    <DynamicText style={[styles.payStatus, { color: getStatusColor(pStatus) }]}>
                      {pStatus.replace('_', ' ')}
                    </DynamicText>
                  </View>
                </TouchableOpacity>
              );

            return (
              <TouchableOpacity
                style={[
                  styles.deliveryCard,
                  { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1 },
                ]}
                onPress={() => navigation.navigate('TrackDelivery', { contract: item })}
              >
                <View style={styles.delHeader}>
                  <DynamicText style={[styles.delTitle, { color: colors.text }]}>
                    {cropName}
                  </DynamicText>
                  <View style={[styles.porterBadge, { backgroundColor: colors.info + '15' }]}>
                    <DynamicText style={[styles.porterText, { color: colors.info }]}>
                      Porter ID: {item.trackingId || 'N/A'}
                    </DynamicText>
                  </View>
                </View>

                <View style={styles.stepContainer}>
                  {['Booked', 'Transit', 'Arrived'].map((stage, i) => {
                    const stages = ['pending', 'in_transit', 'delivered'];
                    const currentIdx = stages.indexOf((dStatus || 'pending').toLowerCase());
                    const isDone = i <= currentIdx;
                    return (
                      <View key={i} style={styles.step}>
                        <View
                          style={[
                            styles.stepDot,
                            { backgroundColor: colors.border },
                            isDone && { backgroundColor: colors.primary },
                          ]}
                        >
                          {isDone && <Ionicons name="checkmark" size={12} color="white" />}
                        </View>
                        <DynamicText
                          style={[
                            styles.stepLabel,
                            { color: colors.textLight },
                            isDone && { color: colors.text },
                          ]}
                        >
                          {stage}
                        </DynamicText>
                        {i < 2 && (
                          <View
                            style={[
                              styles.stepLine,
                              { backgroundColor: colors.border },
                              i < currentIdx && { backgroundColor: colors.primary },
                            ]}
                          />
                        )}
                      </View>
                    );
                  })}
                </View>
              </TouchableOpacity>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: Spacing.md,
    paddingBottom: 25,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    ...Shadows.md,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  headerBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: { fontSize: 20, fontWeight: '800' },

  statsStrip: {
    flexDirection: 'row',
    borderRadius: 20,
    paddingVertical: 14,
    borderWidth: 1,
  },
  statItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    justifyContent: 'center',
  },
  statIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  statValue: { fontSize: 16, fontWeight: '900' },
  statLabel: { fontSize: 10, fontWeight: '700', textTransform: 'uppercase' },
  statDivider: { width: 1, height: '70%', position: 'absolute', right: 0 },

  tabContainer: {
    flexDirection: 'row',
    padding: 6,
    margin: Spacing.md,
    borderRadius: 16,
    ...Shadows.sm,
  },
  tab: { flex: 1, paddingVertical: 12, alignItems: 'center', borderRadius: 12 },
  tabText: { fontSize: 13, fontWeight: '700' },

  listContent: { paddingHorizontal: Spacing.md, paddingBottom: 100 },
  emptyState: { alignItems: 'center', marginTop: 80, paddingHorizontal: 40 },
  emptyIconCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  emptyTitle: { fontSize: 20, fontWeight: '800' },
  emptySubtitle: { fontSize: 14, textAlign: 'center', marginTop: 8 },

  historyCard: { borderRadius: 24, padding: 18, marginBottom: 16, ...Shadows.sm },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  cropInfo: { flex: 1 },
  cropName: { fontSize: 18, fontWeight: '800' },
  partyText: { fontSize: 13, marginTop: 2, fontWeight: '500' },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10 },
  statusText: { fontSize: 10, fontWeight: '800' },

  cardMetrics: { flexDirection: 'row', borderRadius: 16, padding: 14 },
  metric: { flex: 1, alignItems: 'center' },
  metricLabel: { fontSize: 10, fontWeight: '700', textTransform: 'uppercase', marginBottom: 4 },
  metricValue: { fontSize: 13, fontWeight: '800' },

  paymentTile: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 20,
    padding: 16,
    marginBottom: 12,
    ...Shadows.sm,
  },
  payIcon: {
    width: 50,
    height: 50,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  payTitle: { fontSize: 16, fontWeight: '700' },
  paySub: { fontSize: 12, marginTop: 2, fontWeight: '600' },
  payAmount: { fontSize: 17, fontWeight: '900' },
  payStatus: { fontSize: 11, fontWeight: '800', textTransform: 'uppercase', marginTop: 4 },

  deliveryCard: { borderRadius: 24, padding: 20, marginBottom: 16, ...Shadows.sm },
  delHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 25,
  },
  delTitle: { fontSize: 18, fontWeight: '800' },
  porterBadge: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  porterText: { fontSize: 11, fontWeight: '800' },

  stepContainer: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 10 },
  step: { flex: 1, alignItems: 'center' },
  stepDot: {
    width: 26,
    height: 26,
    borderRadius: 13,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 2,
  },
  stepLabel: { fontSize: 11, marginTop: 8, fontWeight: '700' },
  stepLine: { position: 'absolute', top: 13, left: '50%', width: '100%', height: 3, zIndex: 1 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
});
