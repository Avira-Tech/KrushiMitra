import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Dimensions,
  RefreshControl,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors, Shadows, Spacing, BorderRadius, FontSize } from '../../constants/theme';
import api from '../../services/api';
import { useApp } from '../../store/AppContext';
import { DynamicText } from '../../components/shared/DynamicText';
import { ScreenWrapper } from '../../components/shared/ScreenWrapper';

const { width } = Dimensions.get('window');

export default function AdminRevenueScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const { state, getColors } = useApp();
  const colors = getColors();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [data, setData] = useState<any>(null);
  const [timeframe, setTimeframe] = useState<'daily' | 'monthly' | 'yearly'>('monthly');

  const fetchData = async () => {
    try {
      const response = await api.client.get('/admin/analytics/revenue');
      if (response.data.success) {
        setData(response.data.data);
      }
    } catch (error) {
      console.error('Revenue Fetch Error:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  if (loading && !refreshing) {
    return (
      <View style={[styles.centered, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color="#1565C0" />
        <DynamicText style={styles.loadingText}>Synthesizing Financials...</DynamicText>
      </View>
    );
  }

  const stats = data?.summary[timeframe] || { totalVolume: 0, platformFees: 0, gst: 0 };

  return (
    <ScreenWrapper backgroundColor={colors.background} headerTransparent scrollable={false}>
      <StatusBar barStyle="light-content" />
      <LinearGradient colors={['#1565C0', '#0D47A1']} style={[styles.topBar, { paddingTop: insets.top + 10 }]}>
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={24} color="#FFF" />
          </TouchableOpacity>
          <DynamicText style={styles.headerTitle}>Revenue Dashboard</DynamicText>
          <View style={{ width: 44 }} />
        </View>

        <View style={styles.tabGrid}>
          {(['daily', 'monthly', 'yearly'] as const).map(t => (
            <TouchableOpacity key={t} onPress={() => setTimeframe(t)} style={[styles.tabItem, timeframe === t && styles.tabActive]}>
              <DynamicText style={[styles.tabLabel, timeframe === t && styles.tabLabelActive]}>{t.toUpperCase()}</DynamicText>
            </TouchableOpacity>
          ))}
        </View>
      </LinearGradient>

      <ScrollView 
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchData(); }} />}
      >
        {/* Main Payout Card */}
        <LinearGradient colors={['#2196F3', '#1565C0']} style={styles.revenueCard}>
          <View style={styles.cardInfo}>
            <DynamicText style={styles.cardLabel}>NET PLATFORM EARNINGS</DynamicText>
            <DynamicText style={styles.cardValue}>₹{stats.platformFees.toLocaleString()}</DynamicText>
          </View>
          <View style={styles.divider} />
          <View style={styles.cardFooter}>
            <View>
              <DynamicText style={styles.footerLabel}>Gross Trade Volume</DynamicText>
              <DynamicText style={styles.footerValue}>₹{(stats.totalVolume / 100000).toFixed(1)}L</DynamicText>
            </View>
            <Ionicons name="trending-up" size={32} color="rgba(255,255,255,0.4)" />
          </View>
        </LinearGradient>

        {/* Breakdown */}
        <View style={[styles.sectionCard, { backgroundColor: colors.surface }]}>
          <DynamicText style={[styles.sectionTitle, { color: colors.text }]}>Revenue Breakdown</DynamicText>
          <View style={styles.metricRow}>
            <View style={styles.metricItem}>
              <DynamicText style={[styles.metricLabel, { color: colors.textSecondary }]}>COMMISSIONS</DynamicText>
              <DynamicText style={[styles.metricValue, { color: colors.primary }]}>₹{(stats.platformFees - stats.gst).toLocaleString()}</DynamicText>
            </View>
            <View style={styles.metricItem}>
              <DynamicText style={[styles.metricLabel, { color: colors.textSecondary }]}>TAX (GST)</DynamicText>
              <DynamicText style={[styles.metricValue, { color: colors.text }]}>₹{stats.gst.toLocaleString()}</DynamicText>
            </View>
          </View>
        </View>

        {/* Top Contributors */}
        <View style={[styles.sectionCard, { backgroundColor: colors.surface }]}>
          <DynamicText style={[styles.sectionTitle, { color: colors.text, marginBottom: 20 }]}>Network Power Users</DynamicText>
          {data?.userWise.slice(0, 5).map((user: any, idx: number) => (
            <View key={idx} style={[styles.userRow, idx !== 4 && { borderBottomColor: colors.border }]}>
               <View style={[styles.avatar, { backgroundColor: colors.primary + '15' }]}>
                 <DynamicText style={[styles.avatarText, { color: colors.primary }]}>{user.userName.charAt(0)}</DynamicText>
               </View>
               <View style={{ flex: 1, marginLeft: 15 }}>
                 <DynamicText style={[styles.userName, { color: colors.text }]}>{user.userName}</DynamicText>
                 <DynamicText style={[styles.userMeta, { color: colors.textSecondary }]}>Fees Paid: ₹{user.feesPaid.toLocaleString()}</DynamicText>
               </View>
               <DynamicText style={[styles.userVolume, { color: colors.text }]}>₹{(user.totalPaid / 1000).toFixed(1)}k</DynamicText>
            </View>
          ))}
        </View>
        
        <View style={{ height: 40 }} />
      </ScrollView>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  topBar: { paddingHorizontal: 20, paddingBottom: 25, borderBottomLeftRadius: 35, borderBottomRightRadius: 35, ...Shadows.lg },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  backBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.2)', justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: 22, fontWeight: '900', color: '#FFF' },

  tabGrid: { flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 15, padding: 4 },
  tabItem: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 12 },
  tabActive: { backgroundColor: '#FFF' },
  tabLabel: { fontSize: 10, fontWeight: '900', color: 'rgba(255,255,255,0.6)' },
  tabLabelActive: { color: '#0D47A1' },

  scrollContent: { padding: 20, paddingBottom: 100 },
  revenueCard: { borderRadius: 32, padding: 25, marginBottom: 25, ...Shadows.lg },
  cardInfo: { marginBottom: 20 },
  cardLabel: { fontSize: 10, fontWeight: '900', color: 'rgba(255,255,255,0.7)', letterSpacing: 1 },
  cardValue: { fontSize: 36, fontWeight: '900', color: '#FFF', marginTop: 5 },
  divider: { height: 1, backgroundColor: 'rgba(255,255,255,0.2)', marginBottom: 20 },
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  footerLabel: { fontSize: 12, color: 'rgba(255,255,255,0.6)', fontWeight: '700' },
  footerValue: { fontSize: 18, color: '#FFF', fontWeight: '800', marginTop: 2 },

  sectionCard: { borderRadius: 28, padding: 25, marginBottom: 20, ...Shadows.sm },
  sectionTitle: { fontSize: 18, fontWeight: '900' },
  metricRow: { flexDirection: 'row', gap: 20, marginTop: 20 },
  metricItem: { flex: 1 },
  metricLabel: { fontSize: 10, fontWeight: '900', letterSpacing: 0.5 },
  metricValue: { fontSize: 20, fontWeight: '900', marginTop: 5 },

  userRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 15, borderBottomWidth: 1 },
  avatar: { width: 44, height: 44, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
  avatarText: { fontSize: 18, fontWeight: '900' },
  userName: { fontSize: 15, fontWeight: '800' },
  userMeta: { fontSize: 12, fontWeight: '600', marginTop: 2 },
  userVolume: { fontSize: 16, fontWeight: '900' },

  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { fontSize: 16, fontWeight: '800', marginTop: 20, color: '#666' },
});
