import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  RefreshControl,
  Dimensions,
  ScrollView,
  StatusBar,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Colors, Shadows, Spacing, BorderRadius, FontSize } from '../../constants/theme';
import { useApp } from '../../store/AppContext';
import { DynamicText } from '../../components/shared/DynamicText';
import api, { getAdminUsers, verifyUser } from '../../services/api';
import { ScreenWrapper } from '../../components/shared/ScreenWrapper';
import { PaginationControls } from '../../components/shared/PaginationControls';

const { width } = Dimensions.get('window');

export default function AdminUsersScreen({ navigation, route }: any) {
  const insets = useSafeAreaInsets();
  const { state, getColors } = useApp();
  const colors = getColors();
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'farmer' | 'buyer' | 'logistics'>(
    route.params?.role || 'all',
  );
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'verified'>(
    route.params?.status || 'all',
  );
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [total, setTotal] = useState(0);

  const fetchUsers = async (p = page, l = limit) => {
    if (!refreshing) setLoading(true);
    try {
      const params: any = { page: p.toString(), limit: l.toString() };
      if (filter !== 'all') params.role = filter;
      if (statusFilter !== 'all') {
        params.verificationStatus = statusFilter === 'verified' ? 'approved' : 'pending';
      }
      if (search) params.search = search;

      const res = await getAdminUsers(params);
      if (res.success) {
        setUsers(res.data?.users || []);
        setTotal(res.pagination?.total || 0);
        setPage(p);
      }
    } catch (error) {
      console.error('Fetch Users Error:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchUsers(1, limit);
  }, [filter, statusFilter, search]);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchUsers(1);
  };

  const handleAction = (userId: string, action: 'approve' | 'reject') => {
    Alert.alert(
      action === 'approve' ? 'Approve User' : 'Reject User',
      `Are you sure you want to ${action} this user?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm',
          style: action === 'approve' ? 'default' : 'destructive',
          onPress: async () => {
            setLoading(true);
            try {
              const res = await verifyUser(userId, { action });
              if (res.success) {
                fetchUsers();
                Alert.alert('Success', `User ${action === 'approve' ? 'approved' : 'rejected'}`);
              }
            } catch (err) {
              Alert.alert('Error', 'Update failed');
            } finally {
              setLoading(false);
            }
          },
        },
      ],
    );
  };

  const renderUserItem = ({ item }: { item: any }) => (
    <View style={[styles.userCard, { backgroundColor: colors.surface }]}>
      <View style={styles.userMainRow}>
        <View style={[styles.avatarBox, { backgroundColor: item.role === 'farmer' ? '#E8F5E9' : item.role === 'buyer' ? '#E3F2FD' : '#FFF3E0' }]}>
          <Ionicons 
            name={item.role === 'farmer' ? 'leaf' : item.role === 'buyer' ? 'business' : 'bus'} 
            size={24} 
            color={item.role === 'farmer' ? '#2E7D32' : item.role === 'buyer' ? '#1565C0' : '#E65100'} 
          />
        </View>
        <View style={{ flex: 1, marginLeft: 15 }}>
          <DynamicText style={[styles.userName, { color: colors.text }]}>{item.name || 'Anonymous'}</DynamicText>
          <DynamicText style={[styles.userRole, { color: colors.textSecondary }]}>{item.role?.toUpperCase()} • {item.phone}</DynamicText>
        </View>
        <View style={[styles.statusBadge, { backgroundColor: item.isVerified ? '#E8F5E9' : '#FFF3E0' }]}>
           <DynamicText style={[styles.statusText, { color: item.isVerified ? '#2E7D32' : '#EF6C00' }]}>
            {item.isVerified ? 'VERIFIED' : 'PENDING'}
          </DynamicText>
        </View>
      </View>

      <View style={[styles.divider, { backgroundColor: colors.border }]} />

      <View style={styles.actionRow}>
        <TouchableOpacity 
          style={[styles.actionBtn, { backgroundColor: colors.background }]}
          onPress={() => navigation.navigate('Chat', { recipientId: item._id, recipientName: item.name })}
        >
          <Ionicons name="chatbubble-ellipses-outline" size={18} color={colors.primary} />
          <DynamicText style={[styles.actionBtnText, { color: colors.text }]}>Message</DynamicText>
        </TouchableOpacity>

        <TouchableOpacity 
          style={[styles.actionBtn, { backgroundColor: colors.background }]}
          onPress={() => Alert.alert('Account Details', `Bank: ${item.bankDetails?.bankName || 'Not Set'}\nAcc: ${item.bankDetails?.accountNumber || 'Not Set'}`)}
        >
          <Ionicons name="card-outline" size={18} color={colors.textSecondary} />
          <DynamicText style={[styles.actionBtnText, { color: colors.text }]}>Account</DynamicText>
        </TouchableOpacity>

        {!item.isVerified && (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <TouchableOpacity style={styles.approveMiniBtn} onPress={() => handleAction(item._id, 'approve')}>
              <Ionicons name="checkmark-circle" size={24} color="#4CAF50" />
            </TouchableOpacity>
            <TouchableOpacity style={styles.rejectMiniBtn} onPress={() => handleAction(item._id, 'reject')}>
              <Ionicons name="close-circle" size={24} color="#E53E3E" />
            </TouchableOpacity>
          </View>
        )}
      </View>
    </View>
  );

  return (
    <ScreenWrapper backgroundColor={colors.background} headerTransparent scrollable={false}>
      <StatusBar barStyle="light-content" />
      <LinearGradient colors={['#1A237E', '#311B92']} style={[styles.topBar, { paddingTop: insets.top + 10 }]}>
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={24} color="#FFF" />
          </TouchableOpacity>
          <DynamicText style={styles.headerTitle}>Network Directory</DynamicText>
          <View style={{ width: 44 }} />
        </View>

        <View style={styles.searchBox}>
          <Ionicons name="search" size={20} color="rgba(255,255,255,0.6)" />
          <TextInput
            placeholder="Find a user by name or phone..."
            placeholderTextColor="rgba(255,255,255,0.4)"
            style={styles.searchInput}
            value={search}
            onChangeText={setSearch}
          />
        </View>
      </LinearGradient>

      <View style={styles.filterSection}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll}>
          {(['all', 'farmer', 'buyer', 'logistics'] as const).map(f => (
            <TouchableOpacity 
              key={f} 
              style={[styles.filterChip, filter === f && styles.filterChipActive]} 
              onPress={() => setFilter(f)}
            >
              <DynamicText style={[styles.filterChipText, filter === f && styles.filterChipTextActive]}>
                {f === 'all' ? 'All Roles' : f.charAt(0).toUpperCase() + f.slice(1)}
              </DynamicText>
            </TouchableOpacity>
          ))}
          <View style={styles.chipDivider} />
          {(['all', 'pending', 'verified'] as const).map(s => (
            <TouchableOpacity 
              key={s} 
              style={[styles.statusChip, statusFilter === s && styles.statusChipActive]} 
              onPress={() => setStatusFilter(s)}
            >
              <DynamicText style={[styles.statusChipText, statusFilter === s && styles.statusChipTextActive]}>
                {s === 'all' ? 'Any Status' : s.charAt(0).toUpperCase() + s.slice(1)}
              </DynamicText>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color="#1A237E" />
        </View>
      ) : (
        <FlatList
          data={users}
          keyExtractor={item => item._id}
          renderItem={renderUserItem}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />}
          ListFooterComponent={
            <PaginationControls
              currentPage={page}
              totalItems={total}
              limit={limit}
              onPageChange={(p) => fetchUsers(p)}
              onLimitChange={(l) => setLimit(l)}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Ionicons name="people-outline" size={80} color={colors.border} />
              <DynamicText style={[styles.emptyTitle, { color: colors.textSecondary }]}>No Users Found</DynamicText>
              <DynamicText style={{ color: colors.textLight }}>Try adjusting your search or filters.</DynamicText>
            </View>
          }
        />
      )}
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  topBar: { paddingHorizontal: 20, paddingBottom: 25, borderBottomLeftRadius: 35, borderBottomRightRadius: 35, ...Shadows.lg },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  backBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.2)', justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: 22, fontWeight: '900', color: '#FFF' },
  searchBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 20, paddingHorizontal: 18, height: 54 },
  searchInput: { flex: 1, marginLeft: 12, fontSize: 16, color: '#FFF', fontWeight: '600' },

  filterSection: { paddingVertical: 15 },
  filterScroll: { paddingHorizontal: 20, gap: 10, alignItems: 'center' },
  filterChip: { paddingHorizontal: 18, paddingVertical: 10, borderRadius: 20, backgroundColor: '#FFF', borderWidth: 1, borderColor: '#EEE' },
  filterChipActive: { backgroundColor: '#311B92', borderColor: '#311B92' },
  filterChipText: { fontSize: 14, fontWeight: '800', color: '#666' },
  filterChipTextActive: { color: '#FFF' },
  chipDivider: { width: 1, height: 20, backgroundColor: '#DDD', marginHorizontal: 5 },
  statusChip: { paddingHorizontal: 18, paddingVertical: 10, borderRadius: 20, backgroundColor: '#FFF', borderWidth: 1, borderColor: '#EEE' },
  statusChipActive: { backgroundColor: '#4A148C', borderColor: '#4A148C' },
  statusChipText: { fontSize: 14, fontWeight: '800', color: '#666' },
  statusChipTextActive: { color: '#FFF' },

  listContent: { padding: 20, paddingBottom: 100 },
  userCard: { borderRadius: 24, padding: 18, marginBottom: 15, ...Shadows.sm },
  userMainRow: { flexDirection: 'row', alignItems: 'center' },
  avatarBox: { width: 50, height: 50, borderRadius: 15, justifyContent: 'center', alignItems: 'center' },
  userName: { fontSize: 18, fontWeight: '900' },
  userRole: { fontSize: 13, fontWeight: '700', marginTop: 2 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  statusText: { fontSize: 10, fontWeight: '900' },
  divider: { height: 1, marginVertical: 15, opacity: 0.5 },
  actionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  actionBtn: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, gap: 8 },
  actionBtnText: { fontSize: 13, fontWeight: '800' },
  approveMiniBtn: { width: 36, height: 36, borderRadius: 18, justifyContent: 'center', alignItems: 'center' },
  rejectMiniBtn: { width: 36, height: 36, borderRadius: 18, justifyContent: 'center', alignItems: 'center' },

  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyState: { flex: 1, justifyContent: 'center', alignItems: 'center', marginTop: 100 },
  emptyTitle: { fontSize: 20, fontWeight: '900', marginTop: 20, marginBottom: 5 },
});
