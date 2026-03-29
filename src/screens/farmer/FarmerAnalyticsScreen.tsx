import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Dimensions,
  Platform,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Colors, FontSize, Spacing, BorderRadius, Shadows } from '../../constants/theme';
import { useApp } from '../../store/AppContext';
import api from '../../services/api';
import { DynamicText } from '../../components/shared/DynamicText';

const { width } = Dimensions.get('window');

// UI Refined Bar Chart
const SimpleBarChart = ({
  data,
  months,
  color,
  colors,
}: {
  data: number[];
  months: string[];
  color: string;
  colors: any;
}) => {
  const max = Math.max(...data, 1);
  return (
    <View style={chartStyles.container}>
      {data.map((val, i) => (
        <View key={i} style={chartStyles.barWrapper}>
          <DynamicText style={[chartStyles.barValue, { color: colors.text }]}>
            {val > 0 ? `₹${(val / 1000).toFixed(0)}K` : ''}
          </DynamicText>
          <View
            style={[
              chartStyles.bar,
              {
                height: Math.max(8, (val / max) * 100),
                backgroundColor: color,
                borderWidth: 1,
                borderColor: 'rgba(255,255,255,0.1)',
              },
            ]}
          />
          <DynamicText style={[chartStyles.barLabel, { color: colors.textLight }]}>
            {months[i]}
          </DynamicText>
        </View>
      ))}
    </View>
  );
};

const chartStyles = StyleSheet.create({
  container: { flexDirection: 'row', alignItems: 'flex-end', height: 140, gap: 10, paddingTop: 30 },
  barWrapper: { flex: 1, alignItems: 'center' },
  bar: { width: '85%', borderRadius: 8, minHeight: 8 },
  barLabel: { fontSize: 11, fontWeight: '700', marginTop: 8 },
  barValue: { fontSize: 10, position: 'absolute', top: -22, fontWeight: '800' },
});

export default function FarmerAnalyticsScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const { state, dispatch, getColors } = useApp();
  const colors = getColors();
  const isDark = colors.isDark;
  const [period, setPeriod] = useState<'week' | 'month' | 'year'>('month');
  const [loading, setLoading] = useState(!state.farmerAnalytics);
  const [refreshing, setRefreshing] = useState(false);

  const fetchAnalytics = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else if (!state.farmerAnalytics) setLoading(true);

      try {
        const res = await api.getFarmerAnalytics();
        if (res.success) {
          dispatch({ type: 'SET_FARMER_ANALYTICS', payload: res.data });
        }
      } catch (err) {
        console.error('Failed to fetch analytics:', err);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [state.farmerAnalytics, dispatch],
  );

  useEffect(() => {
    fetchAnalytics();
  }, []);

  const analytics = state.farmerAnalytics;

  if (loading && !analytics) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: colors.background,
          justifyContent: 'center',
          alignItems: 'center',
        }}
      >
        <ActivityIndicator size="large" color={colors.primary} />
        <DynamicText style={{ marginTop: 12, color: colors.textSecondary, fontWeight: '600' }}>
          Loading Insights...
        </DynamicText>
      </View>
    );
  }

  const summary = analytics?.summary || { totalRevenue: 0, totalQuantityKg: 0, avgPricePerKg: 0 };
  const contracts = analytics?.contracts || { completed: 0 };
  const topCrops = analytics?.topCrops || [];
  const monthlyTrend = analytics?.monthlyTrend || [];
  const chartData = monthlyTrend.map((m: any) => m.revenue);
  const chartMonths = monthlyTrend.map((m: any) => m.name);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {/* Header - Aligned with Dashboard UI */}
      <LinearGradient
        colors={[colors.primaryDark, colors.primary, colors.primaryDark]}
        style={[styles.header, { paddingTop: (insets?.top || 0) + 12 }]}
      >
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={24} color={Colors.white} />
          </TouchableOpacity>
          <DynamicText style={[styles.headerTitle, { color: Colors.white }]}>
            Insights & Performance
          </DynamicText>
          <TouchableOpacity style={styles.backBtn}>
            <Ionicons name="download-outline" size={22} color={Colors.white} />
          </TouchableOpacity>
        </View>

        <View
          style={[
            styles.periodToggle,
            { backgroundColor: 'rgba(255,255,255,0.12)', borderColor: 'rgba(255,255,255,0.1)' },
          ]}
        >
          {(['week', 'month', 'year'] as const).map((p) => (
            <TouchableOpacity
              key={p}
              style={[styles.periodBtn, period === p && { backgroundColor: Colors.white }]}
              onPress={() => setPeriod(p)}
            >
              <DynamicText
                style={[
                  styles.periodBtnText,
                  { color: 'rgba(255,255,255,0.8)' },
                  period === p && { color: colors.primaryDark, fontWeight: '800' },
                ]}
              >
                {p.charAt(0).toUpperCase() + p.slice(1)}
              </DynamicText>
            </TouchableOpacity>
          ))}
        </View>
      </LinearGradient>

      <ScrollView
        contentContainerStyle={{ paddingBottom: 100 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => fetchAnalytics(true)}
            colors={[colors.primary]}
          />
        }
      >
        {/* KPI Grid - Elevated Design */}
        <View style={styles.kpiRow}>
          {[
            {
              label: 'Revenue',
              value:
                summary.totalRevenue >= 100000
                  ? `₹${(summary.totalRevenue / 100000).toFixed(2)}L`
                  : `₹${(summary.totalRevenue / 1000).toFixed(2)}K`,
              icon: '💰',
              color: '#4CAF50',
              trend: '+18%',
            },
            {
              label: 'Sold',
              value:
                summary.totalQuantityKg >= 1000
                  ? `${(summary.totalQuantityKg / 1000).toFixed(1)}T`
                  : `${summary.totalQuantityKg}Kg`,
              icon: '🌾',
              color: colors.primary,
              trend: '+12%',
            },
            {
              label: 'Avg Price',
              value: `₹${summary.avgPricePerKg?.toFixed(2)}`,
              icon: '📊',
              color: colors.secondary,
              trend: '+5%',
            },
            {
              label: 'Orders',
              value: contracts.completed?.toString() || '0',
              icon: '📜',
              color: '#673AB7',
              trend: '+23%',
            },
          ].map((kpi, i) => (
            <View
              key={i}
              style={[
                styles.kpiCard,
                {
                  backgroundColor: colors.surface,
                  borderTopColor: kpi.color,
                  borderColor: colors.border,
                  borderWidth: 1,
                },
              ]}
            >
              <View style={styles.kpiHeader}>
                <DynamicText style={styles.kpiIcon}>{kpi.icon}</DynamicText>
                <DynamicText style={[styles.kpiTrend, { color: colors.success }]}>
                  {kpi.trend}
                </DynamicText>
              </View>
              <DynamicText style={[styles.kpiValue, { color: colors.text }]}>
                {kpi.value}
              </DynamicText>
              <DynamicText style={[styles.kpiLabel, { color: colors.textSecondary }]}>
                {kpi.label}
              </DynamicText>
            </View>
          ))}
        </View>

        {/* Revenue Trend Chart Card */}
        <View
          style={[
            styles.chartCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.sectionHeader}>
            <View>
              <DynamicText style={[styles.cardTitle, { color: colors.text }]}>
                Revenue Growth
              </DynamicText>
              <DynamicText style={[styles.cardSubtitle, { color: colors.textSecondary }]}>
                Monthly earnings trend
              </DynamicText>
            </View>
            <Ionicons name="trending-up" size={20} color={colors.primary} />
          </View>
          <SimpleBarChart
            data={chartData}
            months={chartMonths}
            color={colors.primary}
            colors={colors}
          />
        </View>

        {/* Top Commodities Section */}
        {topCrops.length > 0 && (
          <View style={styles.section}>
            <DynamicText style={[styles.sectionTitle, { color: colors.text }]}>
              Top Commodities
            </DynamicText>
            {topCrops.map((crop: any, i: number) => (
              <TouchableOpacity
                key={i}
                style={[styles.topCropRow, { backgroundColor: colors.surface }]}
                activeOpacity={0.7}
              >
                <View style={[styles.rankBadge, { backgroundColor: colors.primary + '15' }]}>
                  <DynamicText style={[styles.rankText, { color: colors.primary }]}>
                    {i + 1}
                  </DynamicText>
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.cropInfoRow}>
                    <DynamicText style={[styles.topCropName, { color: colors.text }]}>
                      {crop._id}
                    </DynamicText>
                    <DynamicText style={[styles.topCropRevenue, { color: colors.primary }]}>
                      ₹{(crop.revenue / 1000).toFixed(2)}K
                    </DynamicText>
                  </View>
                  <View style={[styles.progressContainer, { backgroundColor: colors.border }]}>
                    <View
                      style={[
                        styles.progressBar,
                        {
                          width: `${(crop.revenue / (topCrops[0].revenue || 1)) * 100}%`,
                          backgroundColor: colors.primary,
                        },
                      ]}
                    />
                  </View>
                  <DynamicText style={[styles.topCropGrowth, { color: colors.success }]}>
                    {crop.deals} successful deals
                  </DynamicText>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* AI Strategy Card - Matching Home UI */}
        <View style={styles.aiSection}>
          <LinearGradient
            colors={['#283593', '#1A237E']}
            style={styles.aiCard}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            <View style={styles.aiHeader}>
              <View style={styles.aiIconCircle}>
                <DynamicText style={styles.aiIcon}>🤖</DynamicText>
              </View>
              <DynamicText style={styles.aiTitle}>AI Business Strategy</DynamicText>
            </View>
            {(
              analytics?.tips || [
                { tip: 'Wheat demand is rising; list stock now.', icon: 'trending-up' },
                { tip: 'Cotton price surge expected next month.', icon: 'trending-up' },
                { tip: 'Enable delivery to boost sales by 15%.', icon: 'bicycle' },
              ]
            ).map((item: any, i: number) => (
              <View key={i} style={styles.aiTipRow}>
                <Ionicons
                  name={(item.icon as any) || 'checkmark-circle'}
                  size={16}
                  color="#A5D6A7"
                />
                <DynamicText style={styles.aiTipText}>{item.tip}</DynamicText>
              </View>
            ))}
          </LinearGradient>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: Spacing.md,
    paddingBottom: 32,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    ...Shadows.md,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: { fontSize: 20, fontWeight: '800' },
  periodToggle: { flexDirection: 'row', borderRadius: 16, padding: 4, borderWidth: 1 },
  periodBtn: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 12 },
  periodBtnText: { fontSize: 13, fontWeight: '700' },
  kpiRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: Spacing.md,
    gap: 12,
    marginTop: 20,
  },
  kpiCard: {
    width: (width - Spacing.md * 2 - 12) / 2,
    borderRadius: 20,
    padding: 16,
    borderTopWidth: 5,
    ...Shadows.sm,
  },
  kpiHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  kpiIcon: { fontSize: 22 },
  kpiValue: { fontSize: 22, fontWeight: '900', letterSpacing: -0.5 },
  kpiLabel: { fontSize: 12, fontWeight: '600', textTransform: 'uppercase', marginTop: 2 },
  kpiTrend: { fontSize: 11, fontWeight: '800' },
  chartCard: { borderRadius: 24, margin: Spacing.md, padding: 20, ...Shadows.sm, borderWidth: 1 },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  cardTitle: { fontSize: 18, fontWeight: '800' },
  cardSubtitle: { fontSize: 12, fontWeight: '500' },
  section: { paddingHorizontal: Spacing.md, marginBottom: 24 },
  sectionTitle: { fontSize: 18, fontWeight: '800', marginBottom: 16 },
  topCropRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 20,
    padding: 16,
    marginBottom: 12,
    gap: 12,
    ...Shadows.sm,
  },
  rankBadge: {
    width: 32,
    height: 32,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  rankText: { fontSize: 14, fontWeight: '900' },
  cropInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  topCropName: { fontSize: 16, fontWeight: '700' },
  topCropRevenue: { fontSize: 16, fontWeight: '800' },
  progressContainer: { height: 8, borderRadius: 4, overflow: 'hidden', marginBottom: 6 },
  progressBar: { height: '100%', borderRadius: 4 },
  topCropGrowth: { fontSize: 11, fontWeight: '600' },
  aiSection: { paddingHorizontal: Spacing.md, marginBottom: 40 },
  aiCard: { borderRadius: 24, padding: 20, ...Shadows.md },
  aiHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 20 },
  aiIconCircle: { backgroundColor: 'rgba(255,255,255,0.2)', padding: 8, borderRadius: 14 },
  aiIcon: { fontSize: 24 },
  aiTitle: { fontSize: 18, fontWeight: '800', color: Colors.white },
  aiTipRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  aiTipText: {
    flex: 1,
    fontSize: 14,
    color: 'rgba(255,255,255,0.9)',
    fontWeight: '500',
    lineHeight: 20,
  },
});
