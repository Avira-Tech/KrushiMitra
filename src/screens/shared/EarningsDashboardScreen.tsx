import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  FlatList,
  Alert,
  Dimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect } from '@react-navigation/native';
import { Colors, Shadows, BorderRadius, Spacing } from '../../constants/theme';
import {
  getEarningsDashboard,
  getEarningsHistory,
  getExpenseSummary,
  requestPayout,
} from '../../services/api';
import { useApp } from '../../store/AppContext';
import { DynamicText } from '../../components/shared/DynamicText';

const { width } = Dimensions.get('window');

export default function EarningsDashboardScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const { state, getColors } = useApp();
  const colors = getColors();

  const [dashboard, setDashboard] = useState<any>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [expenseSummary, setExpenseSummary] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showValues, setShowValues] = useState(true);
  const [payoutRequesting, setPayoutRequesting] = useState(false);
  const [timeframe, setTimeframe] = useState<'30D' | '6M' | '1Y'>('1Y');

  // Pagination for Recent Transactions
  const [page, setPage] = useState(1);
  const ITEMS_PER_PAGE = 5;

  const fetchData = useCallback(async () => {
    try {
      const [dashRes, histRes, expRes] = await Promise.all([
        getEarningsDashboard().catch(() => null),
        getEarningsHistory().catch(() => null),
        getExpenseSummary().catch(() => null),
      ]);

      if (dashRes?.success) setDashboard(dashRes.data);

      const histData = histRes?.success
        ? Array.isArray(histRes.data)
          ? histRes.data
          : histRes.data?.payments || []
        : [];
      const recentPayoutsData = dashRes?.data?.recentPayouts || [];
      const mergedHistory = histData.length > 0 ? histData : recentPayoutsData;

      setHistory(mergedHistory);
      if (expRes?.success) setExpenseSummary(expRes.data);
    } catch (e) {
      console.log('Earnings fetch error:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchData();
    }, [fetchData])
  );

  const handlePayoutRequest = async () => {
    const available = dashboard?.availableBalance || 0;
    if (available <= 0) {
      return Alert.alert('Notice', 'No available balance to withdraw at this time.');
    }

    const firstPaymentId = dashboard?.availablePayments?.[0]?._id;

    Alert.alert(
      'Confirm Withdrawal',
      `Request payout of ₹${available.toLocaleString('en-IN')} to your linked bank account?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Request Payout',
          onPress: async () => {
            setPayoutRequesting(true);
            try {
              const res = await requestPayout({ amount: available, paymentId: firstPaymentId });
              if (res?.success) {
                Alert.alert('Payout Requested! ✅', 'Funds will be transferred within 24-48 business hours.');
                fetchData();
              } else {
                Alert.alert('Notice', res?.message || 'Payout request submitted for processing.');
              }
            } catch (e: any) {
              Alert.alert('Error', e.response?.data?.message || e.message || 'Payout request failed');
            } finally {
              setPayoutRequesting(false);
            }
          },
        },
      ]
    );
  };

  const totalGross = dashboard?.totalEarnings ?? dashboard?.totalEarned ?? dashboard?.totalRevenue ?? 0;
  const totalExpenses = expenseSummary?.totalYear ?? expenseSummary?.totalExpenses ?? expenseSummary?.total ?? 0;
  const netProfit = totalGross - totalExpenses;
  const escrowHeld = dashboard?.escrowHeld ?? dashboard?.withdrawnAmount ?? 0;
  const availablePayout = dashboard?.availableBalance ?? dashboard?.availablePayout ?? 0;

  const totalPages = Math.ceil(history.length / ITEMS_PER_PAGE) || 1;
  const paginatedHistory = useMemo(() => {
    const start = (page - 1) * ITEMS_PER_PAGE;
    return history.slice(start, start + ITEMS_PER_PAGE);
  }, [history, page]);

  const maskValue = (val: number) => (showValues ? `₹${(val || 0).toLocaleString('en-IN')}` : '••••••');

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
        <DynamicText style={[styles.loadingText, { color: colors.textSecondary }]}>
          Loading financial metrics & earnings history...
        </DynamicText>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {/* Header */}
      <LinearGradient
        colors={['#0D47A1', '#1565C0', '#1E88E5']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.header, { paddingTop: insets.top + 10 }]}
      >
        <View style={styles.headerRow}>
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={24} color="#FFF" />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <DynamicText style={styles.headerTitle}>💰 Earnings & Financials</DynamicText>
            <DynamicText style={styles.headerSub}>Revenue, expenses & bank payouts</DynamicText>
          </View>
          <TouchableOpacity style={styles.eyeBtn} onPress={() => setShowValues(!showValues)}>
            <Ionicons name={showValues ? 'eye-outline' : 'eye-off-outline'} size={22} color="#FFF" />
          </TouchableOpacity>
        </View>

        {/* Hero Balance Card */}
        <View style={styles.heroCard}>
          <View style={styles.heroTopRow}>
            <View>
              <DynamicText style={styles.heroLabel}>Total Revenue Generated</DynamicText>
              <Text style={styles.heroValue}>{maskValue(totalGross)}</Text>
            </View>
            <View style={styles.badgeSuccess}>
              <Ionicons name="trending-up" size={14} color="#FFF" />
              <DynamicText style={styles.badgeSuccessText}>Verified</DynamicText>
            </View>
          </View>

          <View style={styles.heroDivider} />

          <View style={styles.heroBottomRow}>
            <View>
              <DynamicText style={styles.subHeroLabel}>Available Payout</DynamicText>
              <Text style={styles.subHeroValue}>{maskValue(availablePayout)}</Text>
            </View>
            <TouchableOpacity
              style={[styles.withdrawBtn, payoutRequesting && { opacity: 0.7 }]}
              onPress={handlePayoutRequest}
              disabled={payoutRequesting}
            >
              {payoutRequesting ? (
                <ActivityIndicator size="small" color="#1565C0" />
              ) : (
                <>
                  <Ionicons name="card-outline" size={16} color="#1565C0" />
                  <DynamicText style={styles.withdrawBtnText}>Withdraw</DynamicText>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </LinearGradient>

      <ScrollView
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              setPage(1);
              fetchData();
            }}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        contentContainerStyle={{ padding: 16, paddingBottom: 100 }}
      >
        {/* KPI 4 Grid Cards */}
        <View style={styles.kpiGrid}>
          {/* Card 1: Gross Sales */}
          <View style={[styles.kpiCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={[styles.kpiIconBg, { backgroundColor: '#E8F5E9' }]}>
              <Ionicons name="cash-outline" size={20} color="#2E7D32" />
            </View>
            <DynamicText style={[styles.kpiLabel, { color: colors.textSecondary }]}>Gross Income</DynamicText>
            <Text style={[styles.kpiValue, { color: colors.text }]}>{maskValue(totalGross)}</Text>
            <DynamicText style={[styles.kpiSub, { color: '#2E7D32' }]}>All crop sales</DynamicText>
          </View>

          {/* Card 2: Total Expenses */}
          <TouchableOpacity
            style={[styles.kpiCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
            onPress={() => navigation.navigate('ExpenseTracker')}
          >
            <View style={[styles.kpiIconBg, { backgroundColor: '#FFF3E0' }]}>
              <Ionicons name="receipt-outline" size={20} color="#E65100" />
            </View>
            <DynamicText style={[styles.kpiLabel, { color: colors.textSecondary }]}>Farm Expenses</DynamicText>
            <Text style={[styles.kpiValue, { color: colors.text }]}>{maskValue(totalExpenses)}</Text>
            <DynamicText style={[styles.kpiSub, { color: '#E65100' }]}>View Breakdown →</DynamicText>
          </TouchableOpacity>

          {/* Card 3: Net Profit */}
          <View style={[styles.kpiCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={[styles.kpiIconBg, { backgroundColor: netProfit >= 0 ? '#E0F7FA' : '#FFEBEE' }]}>
              <Ionicons
                name={netProfit >= 0 ? 'stats-chart' : 'trending-down'}
                size={20}
                color={netProfit >= 0 ? '#00838F' : '#D32F2F'}
              />
            </View>
            <DynamicText style={[styles.kpiLabel, { color: colors.textSecondary }]}>Net Profit</DynamicText>
            <Text style={[styles.kpiValue, { color: netProfit >= 0 ? '#2E7D32' : '#D32F2F' }]}>
              {maskValue(netProfit)}
            </Text>
            <DynamicText style={[styles.kpiSub, { color: netProfit >= 0 ? '#2E7D32' : '#D32F2F' }]}>
              {totalGross > 0 ? `${Math.round((netProfit / totalGross) * 100)}% Margin` : '0% Margin'}
            </DynamicText>
          </View>

          {/* Card 4: Escrow Protection */}
          <View style={[styles.kpiCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={[styles.kpiIconBg, { backgroundColor: '#F3E5F5' }]}>
              <Ionicons name="shield-checkmark-outline" size={20} color="#6A1B9A" />
            </View>
            <DynamicText style={[styles.kpiLabel, { color: colors.textSecondary }]}>Escrow Held</DynamicText>
            <Text style={[styles.kpiValue, { color: colors.text }]}>{maskValue(escrowHeld)}</Text>
            <DynamicText style={[styles.kpiSub, { color: '#6A1B9A' }]}>Delivery Pending</DynamicText>
          </View>
        </View>

        {/* Quick Tools Shortcuts */}
        <View style={styles.toolsSection}>
          <DynamicText style={[styles.sectionTitle, { color: colors.text }]}>Quick Financial Actions</DynamicText>
          <View style={styles.toolsRow}>
            <TouchableOpacity
              style={[styles.toolBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
              onPress={() => navigation.navigate('ExpenseTracker')}
            >
              <Text style={{ fontSize: 24 }}>💸</Text>
              <DynamicText style={[styles.toolBtnText, { color: colors.text }]}>Track Expenses</DynamicText>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.toolBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
              onPress={() => navigation.navigate('PriceTrends')}
            >
              <Text style={{ fontSize: 24 }}>📈</Text>
              <DynamicText style={[styles.toolBtnText, { color: colors.text }]}>Price Trends</DynamicText>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.toolBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
              onPress={() => navigation.navigate('KYCVerification')}
            >
              <Text style={{ fontSize: 24 }}>🪪</Text>
              <DynamicText style={[styles.toolBtnText, { color: colors.text }]}>KYC & Bank</DynamicText>
            </TouchableOpacity>
          </View>
        </View>

        {/* Payout & Escrow History Section */}
        <View style={[styles.historyCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.historyHeader}>
            <View>
              <DynamicText style={[styles.historyTitle, { color: colors.text }]}>Recent Transactions & Escrow</DynamicText>
              <DynamicText style={[styles.historySub, { color: colors.textSecondary }]}>
                Order payouts and contract settlements ({history.length} total)
              </DynamicText>
            </View>
            <Ionicons name="journal-outline" size={20} color={colors.primary} />
          </View>

          {history.length === 0 ? (
            <View style={styles.emptyHistory}>
              <Ionicons name="card-outline" size={36} color={colors.textLight} />
              <DynamicText style={[styles.emptyHistoryText, { color: colors.textSecondary }]}>
                No transaction history yet. Your completed crop deals and payouts will appear here.
              </DynamicText>
            </View>
          ) : (
            <>
              {paginatedHistory.map((tx: any, i: number) => {
                const isPayout = tx.type === 'payout';
                const isCompleted = tx.status === 'completed' || tx.status === 'released' || tx.status === 'approved';

                return (
                  <View
                    key={tx._id || i}
                    style={[
                      styles.txRow,
                      { borderBottomColor: colors.border },
                      i === paginatedHistory.length - 1 && { borderBottomWidth: 0 },
                    ]}
                  >
                    <View
                      style={[
                        styles.txIconBg,
                        {
                          backgroundColor: isCompleted
                            ? colors.successLight
                            : tx.status === 'in_escrow'
                            ? colors.warningLight
                            : colors.surfaceVariant,
                        },
                      ]}
                    >
                      <Ionicons
                        name={isPayout ? 'arrow-up-circle' : isCompleted ? 'checkmark-circle' : 'time'}
                        size={20}
                        color={isCompleted ? colors.success : tx.status === 'in_escrow' ? colors.warning : colors.primary}
                      />
                    </View>

                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <DynamicText style={[styles.txTitle, { color: colors.text }]}>
                        {tx.title || (isPayout ? 'Bank Payout Transfer' : `Crop Deal: ${tx.cropName || tx.contract?.terms?.cropName || 'Produce'}`)}
                      </DynamicText>
                      <DynamicText style={[styles.txMeta, { color: colors.textSecondary }]}>
                        {new Date(tx.createdAt || Date.now()).toLocaleDateString('en-IN')} • {tx.paymentMethod || 'Escrow Account'}
                      </DynamicText>
                    </View>

                    <View style={{ alignItems: 'flex-end' }}>
                      <Text
                        style={[
                          styles.txAmount,
                          { color: isPayout ? colors.text : colors.success },
                        ]}
                      >
                        {showValues ? `${isPayout ? '-' : '+'}₹${(tx.amount || 0).toLocaleString('en-IN')}` : '••••'}
                      </Text>
                      <View
                        style={[
                          styles.txStatusBadge,
                          {
                            backgroundColor: isCompleted
                              ? colors.successLight
                              : tx.status === 'in_escrow'
                              ? colors.warningLight
                              : colors.surfaceVariant,
                          },
                        ]}
                      >
                        <DynamicText
                          style={[
                            styles.txStatusText,
                            {
                              color: isCompleted
                                ? colors.success
                                : tx.status === 'in_escrow'
                                ? colors.warning
                                : colors.textSecondary,
                            },
                          ]}
                        >
                          {tx.status?.toUpperCase() || 'COMPLETED'}
                        </DynamicText>
                      </View>
                    </View>
                  </View>
                );
              })}

              {/* Pagination Controls */}
              {history.length > ITEMS_PER_PAGE && (
                <View style={styles.paginationRow}>
                  <TouchableOpacity
                    style={[styles.pageBtn, { borderColor: colors.border }, page === 1 && { opacity: 0.4 }]}
                    disabled={page === 1}
                    onPress={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    <Ionicons name="chevron-back" size={16} color={colors.text} />
                    <DynamicText style={[styles.pageBtnText, { color: colors.text }]}>Prev</DynamicText>
                  </TouchableOpacity>

                  <DynamicText style={[styles.pageInfoText, { color: colors.textSecondary }]}>
                    Page {page} of {totalPages}
                  </DynamicText>

                  <TouchableOpacity
                    style={[styles.pageBtn, { borderColor: colors.border }, page === totalPages && { opacity: 0.4 }]}
                    disabled={page === totalPages}
                    onPress={() => setPage((p) => Math.min(totalPages, p + 1))}
                  >
                    <DynamicText style={[styles.pageBtnText, { color: colors.text }]}>Next</DynamicText>
                    <Ionicons name="chevron-forward" size={16} color={colors.text} />
                  </TouchableOpacity>
                </View>
              )}
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { fontSize: 14, marginTop: 12, fontWeight: '600' },
  header: {
    paddingHorizontal: 16,
    paddingBottom: 20,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    ...Shadows.md,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 },
  backBtn: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: 22, fontWeight: '900', color: '#FFF' },
  headerSub: { fontSize: 13, color: 'rgba(255,255,255,0.85)', fontWeight: '500' },
  eyeBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.25)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  heroCard: {
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
  },
  heroTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  heroLabel: { fontSize: 12, color: 'rgba(255,255,255,0.85)', fontWeight: '600' },
  heroValue: { fontSize: 30, fontWeight: '900', color: '#FFF', marginTop: 4 },
  badgeSuccess: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(76,175,80,0.4)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  badgeSuccessText: { color: '#FFF', fontSize: 11, fontWeight: '800' },
  heroDivider: { height: 1, backgroundColor: 'rgba(255,255,255,0.2)', marginVertical: 14 },
  heroBottomRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  subHeroLabel: { fontSize: 11, color: 'rgba(255,255,255,0.8)', fontWeight: '600' },
  subHeroValue: { fontSize: 20, fontWeight: '900', color: '#FFF', marginTop: 2 },
  withdrawBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFF',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 14,
    ...Shadows.sm,
  },
  withdrawBtnText: { color: '#1565C0', fontSize: 13, fontWeight: '900' },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 12 },
  kpiCard: {
    width: (width - 44) / 2,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    ...Shadows.sm,
  },
  kpiIconBg: { width: 38, height: 38, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginBottom: 10 },
  kpiLabel: { fontSize: 12, fontWeight: '600' },
  kpiValue: { fontSize: 17, fontWeight: '900', marginVertical: 4 },
  kpiSub: { fontSize: 11, fontWeight: '700' },
  toolsSection: { marginTop: 20, marginBottom: 14 },
  sectionTitle: { fontSize: 16, fontWeight: '800', marginBottom: 12 },
  toolsRow: { flexDirection: 'row', gap: 10 },
  toolBtn: {
    flex: 1,
    alignItems: 'center',
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    gap: 6,
    ...Shadows.sm,
  },
  toolBtnText: { fontSize: 12, fontWeight: '700', textAlign: 'center' },
  historyCard: { borderRadius: 20, padding: 18, borderWidth: 1, marginTop: 6, ...Shadows.sm },
  historyHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 },
  historyTitle: { fontSize: 16, fontWeight: '800' },
  historySub: { fontSize: 12, marginTop: 2 },
  emptyHistory: { alignItems: 'center', paddingVertical: 24, gap: 8 },
  emptyHistoryText: { fontSize: 13, textAlign: 'center', maxWidth: 260, lineHeight: 18 },
  txRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1 },
  txIconBg: { width: 40, height: 40, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  txTitle: { fontSize: 14, fontWeight: '700' },
  txMeta: { fontSize: 11, marginTop: 2 },
  txAmount: { fontSize: 15, fontWeight: '900' },
  txStatusBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, marginTop: 4 },
  txStatusText: { fontSize: 9, fontWeight: '800' },
  paginationRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.06)',
  },
  pageBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  pageBtnText: { fontSize: 12, fontWeight: '700' },
  pageInfoText: { fontSize: 12, fontWeight: '700' },
});
