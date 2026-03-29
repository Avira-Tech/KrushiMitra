import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  FlatList,
  Dimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Shadows, Spacing } from '../../constants/theme';
import api from '../../services/api';
import { useApp } from '../../store/AppContext';
import { DynamicText } from '../../components/shared/DynamicText';
import { ScreenWrapper } from '../../components/shared/ScreenWrapper';

const { width } = Dimensions.get('window');

export default function LogisticsEarningsScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const { state, getColors } = useApp();
  const colors = getColors();
  const isDark = colors.isDark;
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<any>(null);
  const [earningsByTruck, setEarningsByTruck] = useState<any[]>([]);
  const [isAmountVisible, setIsAmountVisible] = useState(false);

  useEffect(() => {
    fetchEarnings();
  }, []);

  const fetchEarnings = async () => {
    try {
      setLoading(true);
      const res = await api.getContracts({ status: 'completed' });
      if (res.success) {
        const contracts = res.data.contracts || [];

        const grouped: any = {};
        let total = 0;

        contracts.forEach((c: any) => {
          const plate = c.transport?.vehicleNumber || 'Unknown';
          const amount = c.transport?.estimatedCost || 0;
          total += amount;

          if (!grouped[plate]) {
            grouped[plate] = {
              plate,
              vehicleType: c.transport?.vehicleType || 'Truck',
              totalAmount: 0,
              trips: 0,
            };
          }
          grouped[plate].totalAmount += amount;
          grouped[plate].trips += 1;
        });

        setEarningsByTruck(
          Object.values(grouped).sort((a: any, b: any) => b.totalAmount - a.totalAmount),
        );
        setStats({ totalEarnings: total, totalTrips: contracts.length });
      }
    } catch (error) {
      console.log('Failed to fetch earnings');
    } finally {
      setLoading(false);
    }
  };

  const renderHeader = () => (
    <View style={styles.headerContainer}>
      <LinearGradient
        colors={[colors.primary, colors.primaryDark]}
        style={styles.summaryCard}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        <View style={styles.summaryHeader}>
          <DynamicText style={styles.summaryLabel}>PLATFORM EARNINGS</DynamicText>
          <View style={styles.periodBadge}>
            <DynamicText style={styles.periodText}>Lifetime</DynamicText>
          </View>
        </View>
        <View style={styles.amountRow}>
          <DynamicText style={styles.summarySymbol}>₹</DynamicText>
          <DynamicText style={styles.summaryAmount}>
            {isAmountVisible ? stats?.totalEarnings?.toLocaleString('en-IN') || '0' : '••••••'}
          </DynamicText>
          <TouchableOpacity
            onPress={() => setIsAmountVisible(!isAmountVisible)}
            style={{ marginLeft: 15 }}
          >
            <Ionicons name={isAmountVisible ? 'eye-off' : 'eye'} size={24} color="#FFF" />
          </TouchableOpacity>
        </View>

        <View style={[styles.summaryStats, { borderTopColor: 'rgba(255,255,255,0.15)' }]}>
          <View style={styles.summaryStatItem}>
            <DynamicText style={styles.summaryStatVal}>{stats?.totalTrips || 0}</DynamicText>
            <DynamicText style={styles.summaryStatLab}>Completed Trips</DynamicText>
          </View>
          <View
            style={[styles.summaryStatDivider, { backgroundColor: 'rgba(255,255,255,0.15)' }]}
          />
          <View style={styles.summaryStatItem}>
            <DynamicText style={styles.summaryStatVal}>{earningsByTruck.length}</DynamicText>
            <DynamicText style={styles.summaryStatLab}>Active Fleet</DynamicText>
          </View>
        </View>
      </LinearGradient>

      <View style={styles.sectionHeader}>
        <DynamicText style={[styles.sectionTitle, { color: colors.text }]}>
          Fleet Performance
        </DynamicText>
        <TouchableOpacity onPress={fetchEarnings}>
          <Ionicons name="filter-outline" size={20} color={colors.primary} />
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderTruckEarnings = ({ item }: { item: any }) => (
    <TouchableOpacity style={[styles.truckEarnCard, { backgroundColor: colors.surface }]}>
      <View style={[styles.truckEarnIcon, { backgroundColor: colors.primary + '10' }]}>
        <Ionicons name="bus" size={24} color={colors.primary} />
      </View>
      <View style={{ flex: 1, marginLeft: 16 }}>
        <DynamicText style={[styles.truckEarnPlate, { color: colors.text }]}>
          {item.plate}
        </DynamicText>
        <DynamicText style={[styles.truckEarnType, { color: colors.textSecondary }]}>
          {item.vehicleType} • {item.trips} Trips
        </DynamicText>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <DynamicText style={[styles.truckEarnAmount, { color: colors.success }]}>
          {isAmountVisible ? `₹${item.totalAmount.toLocaleString('en-IN')}` : '₹••••'}
        </DynamicText>
        <DynamicText style={[styles.truckEarnSub, { color: colors.textLight }]}>
          Revenue
        </DynamicText>
      </View>
    </TouchableOpacity>
  );

  return (
    <ScreenWrapper backgroundColor={colors.background} headerTransparent scrollable={false}>
      <LinearGradient
        colors={[colors.primaryDark, colors.primary]}
        style={[styles.header, { paddingTop: insets.top + 10 }]}
      >
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color="#FFF" />
        </TouchableOpacity>
        <DynamicText style={styles.headerTitle}>Earnings Report</DynamicText>
        <TouchableOpacity onPress={fetchEarnings} style={styles.backBtn}>
          <Ionicons name="refresh" size={22} color="#FFF" />
        </TouchableOpacity>
      </LinearGradient>

      {loading && earningsByTruck.length === 0 ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={earningsByTruck}
          keyExtractor={(item) => item.plate}
          renderItem={renderTruckEarnings}
          ListHeaderComponent={renderHeader}
          contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 40 }]}
          refreshControl={
            <RefreshControl
              refreshing={loading}
              onRefresh={fetchEarnings}
              colors={[colors.primary]}
            />
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <View style={[styles.emptyIconBg, { backgroundColor: colors.surface }]}>
                <Ionicons name="bar-chart-outline" size={64} color={colors.textLight + '40'} />
              </View>
              <DynamicText style={[styles.emptyTitle, { color: colors.text }]}>
                No earnings yet
              </DynamicText>
              <DynamicText style={[styles.emptySub, { color: colors.textSecondary }]}>
                Complete transport jobs to see your revenue breakdown here.
              </DynamicText>
            </View>
          }
        />
      )}
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 24,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    ...Shadows.md,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#FFF',
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerContainer: {
    padding: 20,
  },
  summaryCard: {
    borderRadius: 28,
    padding: 24,
    ...Shadows.lg,
    marginBottom: 28,
  },
  summaryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryLabel: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1,
  },
  periodBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.15)',
  },
  periodText: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: '800',
  },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginVertical: 12,
  },
  summarySymbol: {
    color: '#FFF',
    fontSize: 24,
    fontWeight: '700',
    marginRight: 4,
  },
  summaryAmount: {
    color: '#FFF',
    fontSize: 40,
    fontWeight: '900',
  },
  summaryStats: {
    flexDirection: 'row',
    marginTop: 16,
    paddingTop: 20,
    borderTopWidth: 1,
  },
  summaryStatItem: {
    flex: 1,
    alignItems: 'center',
  },
  summaryStatVal: {
    color: '#FFF',
    fontSize: 20,
    fontWeight: '900',
  },
  summaryStatLab: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 10,
    fontWeight: '700',
    marginTop: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  summaryStatDivider: {
    width: 1,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  list: {
    paddingBottom: 40,
  },
  truckEarnCard: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 20,
    padding: 18,
    borderRadius: 22,
    marginBottom: 14,
    ...Shadows.sm,
  },
  truckEarnIcon: {
    width: 52,
    height: 52,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  truckEarnPlate: {
    fontSize: 17,
    fontWeight: '800',
  },
  truckEarnType: {
    fontSize: 12,
    marginTop: 4,
    fontWeight: '600',
  },
  truckEarnAmount: {
    fontSize: 18,
    fontWeight: '900',
  },
  truckEarnSub: {
    fontSize: 10,
    fontWeight: '800',
    marginTop: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  empty: {
    alignItems: 'center',
    marginTop: 60,
    paddingHorizontal: 40,
  },
  emptyIconBg: {
    width: 100,
    height: 100,
    borderRadius: 50,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
    ...Shadows.sm,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '900',
  },
  emptySub: {
    fontSize: 14,
    textAlign: 'center',
    marginTop: 10,
    lineHeight: 22,
    opacity: 0.7,
  },
});
