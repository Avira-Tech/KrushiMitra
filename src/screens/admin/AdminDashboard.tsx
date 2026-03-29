import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  FlatList,
  Alert,
  ActivityIndicator,
  RefreshControl,
  Dimensions,
  Modal,
  TextInput,
  StatusBar,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Colors, Shadows, Spacing, BorderRadius, FontSize } from '../../constants/theme';
import api, {
  getAdminDashboard,
  getAdminUsers,
  verifyUser,
  getAdminActivity,
  getAdminDisputes,
  sendAdminBroadcast,
} from '../../services/api';
import Skeleton from '../../components/shared/Skeleton';
import { useApp } from '../../store/AppContext';
import { ScreenWrapper } from '../../components/shared/ScreenWrapper';
import { DynamicText } from '../../components/shared/DynamicText';
import { PaginationControls } from '../../components/shared/PaginationControls';

const { width } = Dimensions.get('window');

const ActionItem = ({ icon, label, color, onPress }: any) => (
  <TouchableOpacity style={styles.ribbonItem} onPress={onPress} activeOpacity={0.7}>
    <LinearGradient
      colors={[color, color + 'CC']}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.ribbonIcon}
    >
      <Ionicons name={icon} size={22} color="#FFF" />
    </LinearGradient>
    <DynamicText style={styles.ribbonLabel}>{label}</DynamicText>
  </TouchableOpacity>
);

const UserVerifyCard = ({ item, onVerify, colors }: any) => (
  <View style={[styles.modernCard, { backgroundColor: colors.surface }]}>
    <View style={styles.cardHeader}>
      <View
        style={[
          styles.roleBadge,
          {
            backgroundColor:
              item.role === 'farmer' ? '#E8F5E9' : item.role === 'buyer' ? '#E3F2FD' : '#FFF3E0',
          },
        ]}
      >
        <Ionicons
          name={item.role === 'farmer' ? 'leaf' : item.role === 'buyer' ? 'cart' : 'bus'}
          size={14}
          color={item.role === 'farmer' ? '#2E7D32' : item.role === 'buyer' ? '#1565C0' : '#E65100'}
        />
        <DynamicText
          style={[
            styles.roleText,
            {
              color:
                item.role === 'farmer' ? '#2E7D32' : item.role === 'buyer' ? '#1565C0' : '#E65100',
            },
          ]}
        >
          {item.role?.toUpperCase()}
        </DynamicText>
      </View>
      <TouchableOpacity
        onPress={() =>
          Alert.alert(
            'User Registration',
            `Joined: ${new Date(item.createdAt).toLocaleDateString()}\nPhone: ${item.phone}`,
          )
        }
      >
        <Ionicons name="information-circle-outline" size={20} color={colors.textSecondary} />
      </TouchableOpacity>
    </View>
    <View style={styles.userInfoRow}>
      <View style={[styles.avatarCircle, { backgroundColor: colors.primary + '15' }]}>
        <DynamicText style={[styles.avatarInitial, { color: colors.primary }]}>
          {item.name?.charAt(0) || 'U'}
        </DynamicText>
      </View>
      <View style={{ flex: 1 }}>
        <DynamicText style={[styles.userNameText, { color: colors.text }]}>{item.name || 'New User'}</DynamicText>
        <DynamicText style={[styles.userPhoneText, { color: colors.textSecondary }]}>{item.phone}</DynamicText>
      </View>
    </View>
    <View style={styles.cardActionGroup}>
      <TouchableOpacity style={styles.rejectBtn} onPress={() => onVerify(item._id, false)}>
        <DynamicText style={styles.rejectBtnText}>Decline</DynamicText>
      </TouchableOpacity>
      <TouchableOpacity style={styles.approveBtn} onPress={() => onVerify(item._id, true)}>
        <LinearGradient
          colors={[colors.primary, colors.primaryDark]}
          style={styles.approveGradient}
        >
          <DynamicText style={styles.approveBtnText}>Approve</DynamicText>
        </LinearGradient>
      </TouchableOpacity>
    </View>
  </View>
);

const DisputeCard = ({ item, onResolve, colors }: any) => {
  const isResolved = item.status !== 'disputed';

  return (
    <View style={[styles.modernCard, { backgroundColor: colors.surface }]}>
      <View style={[styles.disputeTag, { backgroundColor: isResolved ? '#E8F5E9' : '#FFF5F5' }]}>
        <DynamicText style={[styles.disputeTagText, { color: isResolved ? '#2E7D32' : '#E53E3E' }]}>
          {isResolved ? 'RESOLVED' : 'ACTIVE DISPUTE'}
        </DynamicText>
      </View>
      <DynamicText style={[styles.disputeTitle, { color: colors.text }]}>
        Contract #{item.contractId?.slice(-6).toUpperCase()}
      </DynamicText>
      <View style={styles.disputeDetails}>
        <DynamicText style={[styles.disputeAmount, { color: colors.text }]}>₹{item.terms?.totalAmount?.toLocaleString()}</DynamicText>
        <DynamicText style={[styles.disputeDate, { color: colors.textSecondary }]}>{new Date(item.createdAt).toLocaleDateString()}</DynamicText>
      </View>
      <View style={[styles.reasonBox, { backgroundColor: colors.background }]}>
        <DynamicText style={[styles.reasonLabel, { color: colors.textSecondary }]}>Reason:</DynamicText>
        <DynamicText style={[styles.reasonText, { color: colors.text }]}>{item.dispute?.reason}</DynamicText>
      </View>
      {!isResolved && (
        <TouchableOpacity style={styles.actionBtnFull} onPress={() => onResolve(item)}>
          <LinearGradient colors={['#FF5722', '#E64A19']} style={styles.btnGradient}>
            <DynamicText style={styles.btnText}>Arbitrate Dispute</DynamicText>
            <Ionicons name="shield-checkmark-outline" size={18} color="#FFF" style={{ marginLeft: 8 }} />
          </LinearGradient>
        </TouchableOpacity>
      )}
    </View>
  );
};

export default function AdminDashboard({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const { state, getColors } = useApp();
  const colors = getColors();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<'overview' | 'verify' | 'disputes'>('overview');
  const [stats, setStats] = useState({
    farmers: 0,
    buyers: 0,
    revenue: 0,
    payouts: 0,
    pendingVerif: 0,
    disputes: 0,
  });
  const [pendingUsers, setPendingUsers] = useState<any[]>([]);
  const [pendingTrucks, setPendingTrucks] = useState<any[]>([]);
  const [disputes, setDisputes] = useState<any[]>([]);
  const [activity, setActivity] = useState<any[]>([]);
  const [activityPage, setActivityPage] = useState(1);
  const [activityTotal, setActivityTotal] = useState(0);
  const [activityLimit, setActivityLimit] = useState(10);
  const [loadingMoreActivity, setLoadingMoreActivity] = useState(false);
  const [isAmountVisible, setIsAmountVisible] = useState(false);
  const [showBroadcastModal, setShowBroadcastModal] = useState(false);
  const [broadcastData, setBroadcastData] = useState({ title: '', body: '' });
  const [activeLogistics, setActiveLogistics] = useState<any[]>([]);

  const fetchActivity = async (page = 1, limit = activityLimit) => {
    setLoadingMoreActivity(true);
    try {
      const res = await getAdminActivity({ page, limit });
      if (res.success) {
        setActivity(res.data || []);
        setActivityTotal(res.pagination?.total || 0);
        setActivityPage(page);
      }
    } catch (err) {
      console.error('Fetch activity error:', err);
    } finally {
      setLoadingMoreActivity(false);
    }
  };

  const fetchData = useCallback(async () => {
    if (!refreshing) setLoading(true);
    try {
      const [dash, users, activityRes, disputesRes, trucksRes, logisticsRes] = await Promise.allSettled([
        getAdminDashboard(),
        getAdminUsers({ verificationStatus: 'pending' }),
        getAdminActivity({ page: 1, limit: activityLimit }),
        getAdminDisputes(),
        api.getPendingTrucks(),
        api.getContracts({ status: 'accepted,in_transit' }),
      ]);

      if (dash.status === 'fulfilled' && dash.value.success) {
        const d = dash.value.data;
        setStats({
          farmers: d.users?.farmer?.count || 0,
          buyers: d.users?.buyer?.count || 0,
          revenue: d.payments?.totalFees || 0,
          payouts: d.pendingPayouts || 0,
          pendingVerif: d.pendingVerifications || 0,
          disputes: d.activeDisputes || 0,
        });
      }

      if (users.status === 'fulfilled' && users.value.success) {
        setPendingUsers(users.value.data?.users || []);
      }

      if (trucksRes.status === 'fulfilled' && trucksRes.value.success) {
        setPendingTrucks(trucksRes.value.data?.trucks || []);
      }

      if (activityRes.status === 'fulfilled' && activityRes.value.success) {
        setActivity(activityRes.value.data || []);
        setActivityTotal(activityRes.value.pagination?.total || 0);
        setActivityPage(1);
      }

      if (disputesRes.status === 'fulfilled' && disputesRes.value.success) {
        setDisputes(disputesRes.value.data?.disputes || []);
      }

      if (logisticsRes.status === 'fulfilled' && logisticsRes.value.success) {
        setActiveLogistics(logisticsRes.value.data?.contracts || []);
      }
    } catch (err) {
      console.error('Fetch Error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [refreshing, activityLimit]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchData();
  };

  const handleVerify = async (userId: string, approve: boolean) => {
    try {
      const res = await verifyUser(userId, { action: approve ? 'approve' : 'reject' });
      if (res.success) {
        setPendingUsers(prev => prev.filter(u => u._id !== userId));
        Alert.alert('Success', `User ${approve ? 'approved' : 'rejected'}`);
      }
    } catch (err) {
      Alert.alert('Error', 'Action failed');
    }
  };

  const handleBroadcast = async () => {
    if (!broadcastData.title || !broadcastData.body) return;
    try {
      const res = await sendAdminBroadcast(broadcastData);
      if (res.success) {
        Alert.alert('Sent', 'Broadcast sent successfully');
        setShowBroadcastModal(false);
        setBroadcastData({ title: '', body: '' });
      }
    } catch (err) {
      Alert.alert('Error', 'Failed to send broadcast');
    }
  };

  const renderOverview = () => (
    <FlatList
      data={activity}
      keyExtractor={(item, index) => `activity-${index}`}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      contentContainerStyle={{ paddingBottom: 100 }}
      ListHeaderComponent={
        <View style={{ padding: 20 }}>
          <View style={styles.statsGrid}>
            <TouchableOpacity
              style={[styles.statCard, { backgroundColor: '#4A148C', width: '100%' }]}
              onPress={() => navigation.navigate('AdminRevenue')}
            >
              <View style={styles.statIconBox}>
                <Ionicons name="wallet" size={24} color="#FFF" />
              </View>
              <View style={{ flex: 1, marginLeft: 15 }}>
                <DynamicText style={styles.statLabelLight}>Total Net Revenue</DynamicText>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <DynamicText style={styles.statValueLight}>
                    {isAmountVisible ? `₹${stats.revenue.toLocaleString()}` : '₹ ••••••'}
                  </DynamicText>
                  <TouchableOpacity onPress={() => setIsAmountVisible(!isAmountVisible)} style={{ marginLeft: 10 }}>
                    <Ionicons name={isAmountVisible ? 'eye-off' : 'eye'} size={20} color="rgba(255,255,255,0.6)" />
                  </TouchableOpacity>
                </View>
              </View>
              <Ionicons name="chevron-forward" size={20} color="rgba(255,255,255,0.4)" />
            </TouchableOpacity>

            <View style={styles.gridRow}>
              <TouchableOpacity
                style={[styles.smallStatCard, { backgroundColor: colors.surface }]}
                onPress={() => navigation.navigate('AdminUsers', { role: 'farmer' })}
              >
                <Ionicons name="leaf" size={20} color="#4CAF50" />
                <DynamicText style={[styles.smallStatValue, { color: colors.text }]}>{stats.farmers}</DynamicText>
                <DynamicText style={[styles.smallStatLabel, { color: colors.textSecondary }]}>Farmers</DynamicText>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.smallStatCard, { backgroundColor: colors.surface }]}
                onPress={() => navigation.navigate('AdminUsers', { role: 'buyer' })}
              >
                <Ionicons name="cart" size={20} color="#2196F3" />
                <DynamicText style={[styles.smallStatValue, { color: colors.text }]}>{stats.buyers}</DynamicText>
                <DynamicText style={[styles.smallStatLabel, { color: colors.textSecondary }]}>Buyers</DynamicText>
              </TouchableOpacity>
            </View>

            <View style={styles.gridRow}>
              <TouchableOpacity
                style={[styles.smallStatCard, { backgroundColor: colors.surface }]}
                onPress={() => navigation.navigate('AdminPayouts')}
              >
                <Ionicons name="cash" size={20} color="#E91E63" />
                <DynamicText style={[styles.smallStatValue, { color: colors.text }]}>{stats.payouts}</DynamicText>
                <DynamicText style={[styles.smallStatLabel, { color: colors.textSecondary }]}>Payouts</DynamicText>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.smallStatCard, { backgroundColor: colors.surface }]}
                onPress={() => setActiveTab('verify')}
              >
                <Ionicons name="shield-checkmark" size={20} color="#FF9800" />
                <DynamicText style={[styles.smallStatValue, { color: colors.text }]}>{pendingUsers.length + pendingTrucks.length}</DynamicText>
                <DynamicText style={[styles.smallStatLabel, { color: colors.textSecondary }]}>Verifications</DynamicText>
              </TouchableOpacity>
            </View>
          </View>

          <DynamicText style={[styles.sectionTitle, { color: colors.text }]}>Management Hub</DynamicText>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.actionRibbon} contentContainerStyle={{ paddingRight: 20 }}>
            <ActionItem color="#3F51B5" icon="megaphone-outline" label="Broadcast" onPress={() => setShowBroadcastModal(true)} />
            <ActionItem color="#FF9800" icon="card-outline" label="Payouts" onPress={() => navigation.navigate('AdminPayouts')} />
            <ActionItem color="#00BCD4" icon="people-outline" label="Users" onPress={() => navigation.navigate('AdminUsers')} />
            <ActionItem color="#FF5722" icon="bus-outline" label="Trucks" onPress={() => navigation.navigate('AdminTruckApproval')} />
            <ActionItem color="#673AB7" icon="receipt-outline" label="Audit" onPress={() => navigation.navigate('AdminAuditLogs')} />
            <ActionItem color="#4CAF50" icon="stats-chart-outline" label="Analytics" onPress={() => navigation.navigate('AdminAnalytics')} />
            <ActionItem color="#607D8B" icon="layers-outline" label="CMS" onPress={() => navigation.navigate('AdminCMS')} />
            <ActionItem color="#795548" icon="cog-outline" label="Settings" onPress={() => navigation.navigate('AdminSettings')} />
          </ScrollView>

          <DynamicText style={[styles.sectionTitle, { color: colors.text }]}>Active Logistics</DynamicText>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 25 }} contentContainerStyle={{ gap: 15 }}>
            {activeLogistics.length > 0 ? (
              activeLogistics.map((job, idx) => (
                <TouchableOpacity key={idx} style={[styles.logisticsMiniCard, { backgroundColor: colors.surface }]} onPress={() => navigation.navigate('AdminTransport')}>
                  <View style={styles.logisticsHeader}>
                    <View style={[styles.statusDot, { backgroundColor: job.status === 'in_transit' ? '#4CAF50' : '#FF9800' }]} />
                    <DynamicText style={[styles.logisticsStatus, { color: colors.textSecondary }]}>{job.status?.toUpperCase()}</DynamicText>
                  </View>
                  <DynamicText style={[styles.logisticsCrop, { color: colors.text }]}>{job.terms?.cropName}</DynamicText>
                  <DynamicText style={[styles.logisticsRoute, { color: colors.textLight }]}>{job.farmer?.location?.city} ➔ {job.buyer?.location?.city}</DynamicText>
                  <View style={styles.logisticsFooter}>
                    <Ionicons name="time-outline" size={12} color={colors.textLight} />
                    <DynamicText style={[styles.logisticsTime, { color: colors.textLight }]}>Sched: {new Date(job.transport?.pickupDate || job.createdAt).toLocaleDateString()}</DynamicText>
                  </View>
                </TouchableOpacity>
              ))
            ) : (
              <View style={[styles.emptyLogistics, { backgroundColor: colors.surface }]}>
                <Ionicons name="bus-outline" size={24} color={colors.border} />
                <DynamicText style={{ color: colors.textLight, marginLeft: 10 }}>No live fleet in transit</DynamicText>
              </View>
            )}
          </ScrollView>

          <DynamicText style={[styles.sectionTitle, { color: colors.text }]}>Real-time Network Activity</DynamicText>
        </View>
      }
      renderItem={({ item, index }) => (
        <View style={{ paddingHorizontal: 20 }}>
          <View style={[styles.activityRow, { backgroundColor: colors.surface, borderBottomColor: colors.border, borderBottomWidth: 1, borderRadius: index === 0 ? 20 : 0, borderTopLeftRadius: index === 0 ? 20 : 0, borderTopRightRadius: index === 0 ? 20 : 0 }]}>
            <View style={[styles.activityDot, { backgroundColor: item.color || colors.primary }]} />
            <View style={{ flex: 1 }}>
              <DynamicText style={[styles.activityText, { color: colors.text }]}>{item.text}</DynamicText>
              <DynamicText style={[styles.activityTime, { color: colors.textSecondary }]}>{new Date(item.time).toLocaleTimeString()}</DynamicText>
            </View>
            <Ionicons name="chevron-forward" size={14} color={colors.border} />
          </View>
        </View>
      )}
      ListFooterComponent={
        <View style={{ paddingVertical: 20 }}>
          {loadingMoreActivity ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <PaginationControls
              currentPage={activityPage}
              totalItems={activityTotal}
              limit={activityLimit}
              onPageChange={(p) => fetchActivity(p)}
              onLimitChange={(l) => {
                setActivityLimit(l);
                fetchActivity(1, l);
              }}
            />
          )}
        </View>
      }
      ListEmptyComponent={
        !loading ? (
          <View style={styles.emptyState}>
            <Ionicons name="pulse-outline" size={40} color={colors.border} />
            <DynamicText style={{ color: colors.textSecondary, marginTop: 10 }}>Monitoring network events...</DynamicText>
          </View>
        ) : null
      }
    />
  );

  return (
    <ScreenWrapper backgroundColor={colors.background} headerTransparent scrollable={false}>
      <StatusBar barStyle="light-content" />

      <LinearGradient
        colors={['#1A237E', '#4A148C']}
        style={[styles.header, { paddingTop: insets.top + 10 }]}
      >
        <View style={styles.headerTop}>
          <View>
            <DynamicText style={styles.headerSubtitle}>KRUSHIMITRA ADMIN</DynamicText>
            <DynamicText style={styles.headerTitle}>System Control</DynamicText>
          </View>
          <TouchableOpacity style={styles.profileBtn} onPress={() => navigation.navigate('Profile')}>
            <LinearGradient colors={['#FF4081', '#C2185B']} style={styles.avatarGradient}>
              <DynamicText style={styles.avatarText}>{state.user?.name?.charAt(0) || 'A'}</DynamicText>
            </LinearGradient>
          </TouchableOpacity>
        </View>

        <View style={styles.tabContainer}>
          {(['overview', 'verify', 'disputes'] as const).map(tab => (
            <TouchableOpacity
              key={tab}
              onPress={() => setActiveTab(tab)}
              style={[styles.tabItem, activeTab === tab && styles.tabItemActive]}
            >
              <DynamicText style={[styles.tabLabel, activeTab === tab && styles.tabLabelActive]}>
                {tab === 'verify' ? `Verify (${pendingUsers.length + pendingTrucks.length})` : tab.toUpperCase()}
              </DynamicText>
            </TouchableOpacity>
          ))}
        </View>
      </LinearGradient>

      {loading && !refreshing ? (
        <View style={{ flex: 1, padding: 20 }}>
          <Skeleton height={150} style={{ borderRadius: 20, marginBottom: 20 }} />
          <View style={{ flexDirection: 'row', gap: 15, marginBottom: 20 }}>
            <Skeleton width={(width - 55) / 2} height={100} style={{ borderRadius: 20 }} />
            <Skeleton width={(width - 55) / 2} height={100} style={{ borderRadius: 20 }} />
          </View>
          <Skeleton height={200} style={{ borderRadius: 20 }} />
        </View>
      ) : (
        <View style={{ flex: 1 }}>
          {activeTab === 'overview' ? renderOverview() : (
            <FlatList
              data={activeTab === 'verify' ? [...pendingUsers, ...pendingTrucks.map(t => ({...t, role: 'logistics', name: t.plateNumber}))] : disputes}
              keyExtractor={item => item._id}
              contentContainerStyle={{ padding: 20, paddingBottom: 100 }}
              renderItem={({ item }) => activeTab === 'verify'
                ? <UserVerifyCard item={item} onVerify={handleVerify} colors={colors} />
                : <DisputeCard item={item} onResolve={() => { }} colors={colors} />
              }
              ListEmptyComponent={
                <View style={styles.emptyStateCenter}>
                  <Ionicons name={activeTab === 'verify' ? 'checkmark-circle-outline' : 'happy-outline'} size={80} color={colors.border} />
                  <DynamicText style={[styles.emptyTitle, { color: colors.textSecondary }]}>
                    {activeTab === 'verify' ? 'All Verified' : 'Zero Disputes'}
                  </DynamicText>
                  <DynamicText style={{ color: colors.textLight, textAlign: 'center' }}>
                    {activeTab === 'verify' ? 'No pending registrations at the moment.' : 'The network is running smoothly with no active conflicts.'}
                  </DynamicText>
                </View>
              }
            />
          )}
        </View>
      )}

      <Modal visible={showBroadcastModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <DynamicText style={styles.modalTitle}>System Broadcast</DynamicText>
              <TouchableOpacity onPress={() => setShowBroadcastModal(false)}>
                <Ionicons name="close" size={24} color="#333" />
              </TouchableOpacity>
            </View>
            <TextInput
              style={styles.modalInput}
              placeholder="Broadcast Title"
              value={broadcastData.title}
              onChangeText={t => setBroadcastData(prev => ({ ...prev, title: t }))}
            />
            <TextInput
              style={[styles.modalInput, { height: 120, textAlignVertical: 'top' }]}
              placeholder="Message Content..."
              multiline
              value={broadcastData.body}
              onChangeText={t => setBroadcastData(prev => ({ ...prev, body: t }))}
            />
            <TouchableOpacity style={styles.modalBtn} onPress={handleBroadcast}>
              <LinearGradient colors={['#3F51B5', '#1A237E']} style={styles.modalBtnGradient}>
                <DynamicText style={styles.modalBtnText}>Push to All Users</DynamicText>
                <Ionicons name="send" size={16} color="#FFF" style={{ marginLeft: 10 }} />
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 20,
    paddingBottom: 20,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
    ...Shadows.lg,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  headerSubtitle: { color: 'rgba(255,255,255,0.7)', fontSize: 10, fontWeight: '900', letterSpacing: 1.5 },
  headerTitle: { color: '#FFF', fontSize: 24, fontWeight: '900' },
  profileBtn: { width: 44, height: 44, borderRadius: 22, overflow: 'hidden', borderWidth: 2, borderColor: 'rgba(255,255,255,0.3)' },
  avatarGradient: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  avatarText: { color: '#FFF', fontWeight: '900', fontSize: 18 },
  tabContainer: { flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 15, padding: 4 },
  tabItem: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 12 },
  tabItemActive: { backgroundColor: 'rgba(255,255,255,0.2)' },
  tabLabel: { color: 'rgba(255,255,255,0.6)', fontSize: 11, fontWeight: '800' },
  tabLabelActive: { color: '#FFF' },

  statsGrid: { marginBottom: 25 },
  statCard: { borderRadius: 24, padding: 20, flexDirection: 'row', alignItems: 'center', marginBottom: 15, ...Shadows.md },
  statIconBox: { width: 48, height: 48, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.15)', justifyContent: 'center', alignItems: 'center' },
  statLabelLight: { color: 'rgba(255,255,255,0.7)', fontSize: 12, fontWeight: '700' },
  statValueLight: { color: '#FFF', fontSize: 24, fontWeight: '900', marginTop: 2 },
  gridRow: { flexDirection: 'row', gap: 15, marginBottom: 15 },
  smallStatCard: { flex: 1, borderRadius: 20, padding: 15, alignItems: 'center', ...Shadows.sm },
  smallStatValue: { fontSize: 20, fontWeight: '900', marginTop: 8 },
  smallStatLabel: { fontSize: 11, fontWeight: '700', marginTop: 2 },

  sectionTitle: { fontSize: 17, fontWeight: '900', marginBottom: 15 },
  actionRibbon: { marginBottom: 25 },
  ribbonItem: { alignItems: 'center', marginRight: 20, width: 70 },
  ribbonIcon: { width: 54, height: 54, borderRadius: 18, justifyContent: 'center', alignItems: 'center', marginBottom: 8, ...Shadows.sm },
  ribbonLabel: { fontSize: 10, fontWeight: '800', textAlign: 'center' },

  activityContainer: { borderRadius: 24, padding: 10, ...Shadows.sm },
  activityRow: { flexDirection: 'row', alignItems: 'center', padding: 15 },
  activityDot: { width: 8, height: 8, borderRadius: 4, marginRight: 15 },
  activityText: { fontSize: 13, fontWeight: '700' },
  activityTime: { fontSize: 10, marginTop: 4, fontWeight: '600' },
  emptyState: { alignItems: 'center', padding: 30 },

  logisticsMiniCard: { width: 220, borderRadius: 20, padding: 15, ...Shadows.sm },
  logisticsHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  statusDot: { width: 6, height: 6, borderRadius: 3, marginRight: 6 },
  logisticsStatus: { fontSize: 9, fontWeight: '900', letterSpacing: 0.5 },
  logisticsCrop: { fontSize: 15, fontWeight: '900', marginBottom: 4 },
  logisticsRoute: { fontSize: 11, fontWeight: '600' },
  logisticsFooter: { flexDirection: 'row', alignItems: 'center', marginTop: 10, gap: 4 },
  logisticsTime: { fontSize: 10, fontWeight: '700' },
  emptyLogistics: { flex: 1, height: 100, borderRadius: 20, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', borderStyle: 'dashed', borderWidth: 1, borderColor: '#DDD' },
  endText: { textAlign: 'center', fontSize: 12, fontWeight: '700', padding: 20 },

  modernCard: { borderRadius: 24, padding: 18, marginBottom: 15, ...Shadows.sm },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 },
  roleBadge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  roleText: { fontSize: 10, fontWeight: '900', marginLeft: 5 },
  userInfoRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  avatarCircle: { width: 50, height: 50, borderRadius: 16, justifyContent: 'center', alignItems: 'center', marginRight: 15 },
  avatarInitial: { fontSize: 20, fontWeight: '900' },
  userNameText: { fontSize: 18, fontWeight: '900' },
  userPhoneText: { fontSize: 13, fontWeight: '700' },
  cardActionGroup: { flexDirection: 'row', gap: 10 },
  rejectBtn: { flex: 1, height: 48, borderRadius: 14, backgroundColor: '#FFF', borderWidth: 1, borderColor: '#EEE', justifyContent: 'center', alignItems: 'center' },
  rejectBtnText: { color: '#E53E3E', fontWeight: '800' },
  approveBtn: { flex: 1.5, height: 48, borderRadius: 14, overflow: 'hidden' },
  approveGradient: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  approveBtnText: { color: '#FFF', fontWeight: '900' },

  disputeTag: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, marginBottom: 10 },
  disputeTagText: { fontSize: 10, fontWeight: '900' },
  disputeTitle: { fontSize: 16, fontWeight: '900' },
  disputeDetails: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 5 },
  disputeAmount: { fontSize: 14, fontWeight: '800' },
  disputeDate: { fontSize: 12, fontWeight: '600' },
  reasonBox: { padding: 15, borderRadius: 15, marginTop: 15 },
  reasonLabel: { fontSize: 11, fontWeight: '800' },
  reasonText: { fontSize: 13, marginTop: 5, fontWeight: '600', lineHeight: 18 },
  actionBtnFull: { marginTop: 15, height: 50, borderRadius: 15, overflow: 'hidden' },
  btnGradient: { flex: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'center' },
  btnText: { color: '#FFF', fontWeight: '900' },

  emptyStateCenter: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40, marginTop: 40 },
  emptyTitle: { fontSize: 20, fontWeight: '900', marginTop: 20, marginBottom: 10 },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 20 },
  modalContent: { backgroundColor: '#FFF', borderRadius: 30, padding: 25 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  modalTitle: { fontSize: 20, fontWeight: '900' },
  modalInput: { backgroundColor: '#F5F5F5', borderRadius: 15, padding: 15, fontSize: 16, fontWeight: '600', marginBottom: 15 },
  modalBtn: { borderRadius: 15, overflow: 'hidden' },
  modalBtnGradient: { paddingVertical: 16, flexDirection: 'row', justifyContent: 'center', alignItems: 'center' },
  modalBtnText: { color: '#FFF', fontWeight: '900', fontSize: 16 },
});
