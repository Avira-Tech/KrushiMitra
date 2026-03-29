import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Dimensions,
  Platform,
  StatusBar,
  ScrollView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors, Shadows, Spacing, BorderRadius, FontSize } from '../../constants/theme';
import { useApp } from '../../store/AppContext';
import api from '../../services/api';
import { normalizeContract } from '../../utils/normalizers';
import { ScreenWrapper } from '../../components/shared/ScreenWrapper';
import { DynamicText } from '../../components/shared/DynamicText';

const { width } = Dimensions.get('window');

export default function LogisticsDashboard({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const { state, getColors } = useApp();
  const colors = getColors();
  if (!state.user) return null;

  const [refreshing, setRefreshing] = useState(false);
  const [isAmountVisible, setIsAmountVisible] = useState(false);
  const [stats, setStats] = useState({
    activeJobs: 0,
    completedJobs: 0,
    totalEarnings: 0,
    truckCount: 0,
    availableBalance: 0,
  });
  const [loading, setLoading] = useState(true);
  const [requests, setRequests] = useState<any[]>([]);

  const loadData = async () => {
    try {
      const [trucksRes, jobsRes, payoutRes] = await Promise.all([
        api.getMyTrucks(),
        api.getContracts({ role: 'logistics' }),
        api.getPayoutSummary().catch(() => ({ success: false })),
      ]);

      if (trucksRes.success) {
        const rawJobs = jobsRes.success ? (Array.isArray(jobsRes.data) ? jobsRes.data : jobsRes.data?.contracts || []) : [];
        const jobs = rawJobs.map(normalizeContract);

        setRequests(jobs.filter((j: any) => j.transport?.status === 'requested'));
        setStats({
          truckCount: trucksRes.data.length,
          activeJobs: jobs.filter((j: any) => j.status !== 'completed' && j.status !== 'cancelled' && j.transport?.status === 'confirmed').length,
          completedJobs: jobs.filter((j: any) => j.status === 'completed').length,
          totalEarnings: jobs.reduce((acc: number, j: any) => acc + (j.transport?.estimatedCost || 0), 0),
          availableBalance: payoutRes.success ? payoutRes.data.availableBalance : 0,
        });
      }
    } catch (err) {
      console.error('Dashboard error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', loadData);
    return unsubscribe;
  }, [navigation]);

  const handleRespond = async (id: string, action: 'approve' | 'reject') => {
    try {
      const res = await api.respondTransport(id, action);
      if (res.success) {
        Alert.alert('Success', `Transport request ${action}d`);
        loadData();
      }
    } catch (e) {
      Alert.alert('Error', 'Action failed');
    }
  };

  return (
    <ScreenWrapper backgroundColor={colors.background} headerTransparent scrollable={true} onRefresh={() => { setRefreshing(true); loadData(); }} refreshing={refreshing}>
      <StatusBar barStyle="light-content" />
      <LinearGradient colors={['#FF6F00', '#E65100']} style={[styles.topBar, { paddingTop: insets.top + 10 }]}>
        <View style={styles.headerRow}>
          <View>
            <DynamicText style={styles.welcomeLabel}>FLEET PARTNER</DynamicText>
            <DynamicText style={styles.userName}>{state.user?.name || 'Partner'}</DynamicText>
          </View>
          <TouchableOpacity style={styles.profileBtn} onPress={() => navigation.navigate('Profile')}>
            <Ionicons name="person-circle" size={40} color="#FFF" />
          </TouchableOpacity>
        </View>

        <View style={styles.balanceBox}>
          <View>
            <DynamicText style={styles.balanceTitle}>Available Earnings</DynamicText>
            <View style={styles.balanceRow}>
              <DynamicText style={styles.balanceValue}>
                ₹{isAmountVisible ? stats.availableBalance.toLocaleString() : '••••••'}
              </DynamicText>
              <TouchableOpacity onPress={() => setIsAmountVisible(!isAmountVisible)} style={{ marginLeft: 10 }}>
                <Ionicons name={isAmountVisible ? 'eye-off' : 'eye'} size={20} color="rgba(255,255,255,0.7)" />
              </TouchableOpacity>
            </View>
          </View>
          <TouchableOpacity style={styles.withdrawBtn} onPress={() => navigation.navigate('LogisticsWithdrawal')}>
            <DynamicText style={{ color: '#E65100', fontWeight: '900' }}>Withdraw</DynamicText>
          </TouchableOpacity>
        </View>
      </LinearGradient>

      <View style={styles.content}>
        {/* Stats Grid */}
        <View style={styles.statsGrid}>
          <TouchableOpacity style={[styles.statCard, { backgroundColor: colors.surface }]} onPress={() => navigation.navigate('Contracts', { status: 'confirmed' })}>
            <Ionicons name="time" size={24} color="#FF9800" />
            <DynamicText style={[styles.statNum, { color: colors.text }]}>{stats.activeJobs}</DynamicText>
            <DynamicText style={[styles.statLabel, { color: colors.textSecondary }]}>Active Deliveries</DynamicText>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.statCard, { backgroundColor: colors.surface }]} onPress={() => navigation.navigate('MyTrucks')}>
            <Ionicons name="bus" size={24} color="#2196F3" />
            <DynamicText style={[styles.statNum, { color: colors.text }]}>{stats.truckCount}</DynamicText>
            <DynamicText style={[styles.statLabel, { color: colors.textSecondary }]}>My Fleet</DynamicText>
          </TouchableOpacity>
        </View>

        {/* Requests */}
        {requests.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHead}>
              <DynamicText style={[styles.sectionTitle, { color: colors.text }]}>New Transport Requests</DynamicText>
              <View style={styles.countBadge}><DynamicText style={styles.countText}>{requests.length}</DynamicText></View>
            </View>
            {requests.map(req => (
              <TouchableOpacity key={req._id} style={[styles.reqCard, { backgroundColor: colors.surface }]} onPress={() => navigation.navigate('JobDetails', { job: req })}>
                <View style={styles.reqMain}>
                  <View style={[styles.reqIcon, { backgroundColor: colors.primary + '15' }]}>
                    <Ionicons name="location" size={24} color={colors.primary} />
                  </View>
                  <View style={{ flex: 1, marginLeft: 15 }}>
                    <DynamicText style={[styles.reqCrop, { color: colors.text }]}>{req.cropName}</DynamicText>
                    <DynamicText style={[styles.reqRoute, { color: colors.textSecondary }]}>{req.farmer?.location?.city} ➔ {req.buyer?.location?.city}</DynamicText>
                    <DynamicText style={[styles.reqPrice, { color: colors.success }]}>₹{req.transport?.estimatedCost}</DynamicText>
                  </View>
                  <View style={styles.reqActions}>
                    <TouchableOpacity style={[styles.miniAction, { backgroundColor: '#E8F5E9' }]} onPress={() => handleRespond(req._id, 'approve')}>
                      <Ionicons name="checkmark" size={20} color="#2E7D32" />
                    </TouchableOpacity>
                    <TouchableOpacity style={[styles.miniAction, { backgroundColor: '#FFF5F5' }]} onPress={() => handleRespond(req._id, 'reject')}>
                      <Ionicons name="close" size={20} color="#E53E3E" />
                    </TouchableOpacity>
                  </View>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Management Tools */}
        <DynamicText style={[styles.sectionTitle, { color: colors.text, marginTop: 10, marginBottom: 15 }]}>Business Management</DynamicText>
        <View style={styles.toolGrid}>
          {[
            { label: 'Add Truck', icon: 'add-circle', color: '#4CAF50', route: 'AddTruck' },
            { label: 'Find Jobs', icon: 'search', color: '#2196F3', route: 'LogisticsJobs' },
            { label: 'Earnings', icon: 'bar-chart', color: '#9C27B0', route: 'LogisticsEarnings' },
            { label: 'Bank Info', icon: 'card', color: '#FF9800', route: 'LogisticsBankDetails' },
          ].map(tool => (
            <TouchableOpacity key={tool.label} style={[styles.toolCard, { backgroundColor: colors.surface }]} onPress={() => navigation.navigate(tool.route)}>
              <View style={[styles.toolIcon, { backgroundColor: tool.color + '15' }]}>
                <Ionicons name={tool.icon as any} size={24} color={tool.color} />
              </View>
              <DynamicText style={[styles.toolLabel, { color: colors.text }]}>{tool.label}</DynamicText>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  topBar: { paddingHorizontal: 20, paddingBottom: 30, borderBottomLeftRadius: 40, borderBottomRightRadius: 40, ...Shadows.lg },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 25 },
  welcomeLabel: { fontSize: 10, fontWeight: '900', color: 'rgba(255,255,255,0.7)', letterSpacing: 1 },
  userName: { fontSize: 24, fontWeight: '900', color: '#FFF', marginTop: 4 },
  profileBtn: { opacity: 0.9 },
  balanceBox: { backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 25, padding: 20, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  balanceTitle: { fontSize: 12, fontWeight: '700', color: 'rgba(255,255,255,0.8)' },
  balanceRow: { flexDirection: 'row', alignItems: 'center', marginTop: 5 },
  balanceValue: { fontSize: 28, fontWeight: '900', color: '#FFF' },
  withdrawBtn: { backgroundColor: '#FFF', paddingHorizontal: 15, paddingVertical: 10, borderRadius: 12 },

  content: { padding: 20 },
  statsGrid: { flexDirection: 'row', gap: 15, marginBottom: 25 },
  statCard: { flex: 1, borderRadius: 24, padding: 20, ...Shadows.sm },
  statNum: { fontSize: 22, fontWeight: '900', marginTop: 10 },
  statLabel: { fontSize: 12, fontWeight: '700', marginTop: 2 },

  section: { marginBottom: 25 },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 },
  sectionTitle: { fontSize: 18, fontWeight: '900' },
  countBadge: { backgroundColor: '#E65100', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 10 },
  countText: { color: '#FFF', fontSize: 10, fontWeight: '900' },

  reqCard: { borderRadius: 24, padding: 15, marginBottom: 12, ...Shadows.sm },
  reqMain: { flexDirection: 'row', alignItems: 'center' },
  reqIcon: { width: 50, height: 50, borderRadius: 15, justifyContent: 'center', alignItems: 'center' },
  reqCrop: { fontSize: 16, fontWeight: '800' },
  reqRoute: { fontSize: 13, fontWeight: '600', marginTop: 2 },
  reqPrice: { fontSize: 15, fontWeight: '900', marginTop: 4 },
  reqActions: { gap: 10 },
  miniAction: { width: 36, height: 36, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },

  toolGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  toolCard: { width: (width - 52) / 2, borderRadius: 24, padding: 20, alignItems: 'center', ...Shadows.sm },
  toolIcon: { width: 50, height: 50, borderRadius: 15, justifyContent: 'center', alignItems: 'center', marginBottom: 12 },
  toolLabel: { fontSize: 14, fontWeight: '800' },

  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
});
