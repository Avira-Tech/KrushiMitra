import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  RefreshControl,
  Dimensions,
  Image,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Colors, FontSize, Spacing, BorderRadius, Shadows } from '../../constants/theme';
import api from '../../services/api';
import { useApp } from '../../store/AppContext';
import { ScreenWrapper } from '../../components/shared/ScreenWrapper';
import { DynamicText } from '../../components/shared/DynamicText';
import Skeleton from '../../components/shared/Skeleton';
import { PaginationControls } from '../../components/shared/PaginationControls';

const { width } = Dimensions.get('window');

const TruckCard = ({ item, onVerify, colors }: any) => (
  <View style={[styles.card, { backgroundColor: colors.surface }]}>
    <View style={styles.cardHeader}>
      <View style={[styles.typeBadge, { backgroundColor: colors.primary + '15' }]}>
        <Ionicons name="bus" size={16} color={colors.primary} />
        <DynamicText style={[styles.typeText, { color: colors.primary }]}>
          {item.vehicleType?.toUpperCase()}
        </DynamicText>
      </View>
      <View style={[styles.statusBadge, { backgroundColor: '#FFF3E0' }]}>
        <DynamicText style={[styles.statusText, { color: '#E65100' }]}>PENDING VERIFICATION</DynamicText>
      </View>
    </View>

    <View style={styles.contentRow}>
      <View style={[styles.truckIconBox, { backgroundColor: colors.primary + '10' }]}>
        <Ionicons name="car-sport" size={32} color={colors.primary} />
      </View>
      <View style={styles.detailsBox}>
        <DynamicText style={[styles.plateNumber, { color: colors.text }]}>{item.plateNumber}</DynamicText>
        <DynamicText style={[styles.ownerName, { color: colors.textSecondary }]}>
          Owner: {item.owner?.name || 'Partner'}
        </DynamicText>
        <DynamicText style={[styles.capacity, { color: colors.textSecondary }]}>
          Payload: {item.capacityKg}Kg • Rate: ₹{item.pricePerKm}/km
        </DynamicText>
      </View>
    </View>

    <View style={[styles.driverSection, { borderTopColor: colors.border }]}>
      <View style={styles.driverInfo}>
        <Ionicons name="person-circle-outline" size={20} color={colors.textSecondary} />
        <DynamicText style={[styles.driverName, { color: colors.text }]}>
          Driver: {item.driverName}
        </DynamicText>
      </View>
      <TouchableOpacity 
        style={styles.callBtn} 
        onPress={() => Alert.alert('Contact Driver', `Calling ${item.driverPhone}`)}
      >
        <Ionicons name="call-outline" size={18} color={colors.primary} />
      </TouchableOpacity>
    </View>

    <View style={styles.actionRow}>
      <TouchableOpacity 
        style={[styles.actionBtn, styles.rejectBtn, { borderColor: colors.error }]} 
        onPress={() => onVerify(item._id, false)}
      >
        <DynamicText style={[styles.rejectBtnText, { color: colors.error }]}>Reject</DynamicText>
      </TouchableOpacity>
      <TouchableOpacity 
        style={styles.approveBtn} 
        onPress={() => onVerify(item._id, true)}
      >
        <LinearGradient
          colors={[colors.primary, colors.primaryDark]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.approveGradient}
        >
          <DynamicText style={styles.approveBtnText}>Approve Vehicle</DynamicText>
          <Ionicons name="checkmark-circle" size={18} color="#FFF" style={{ marginLeft: 6 }} />
        </LinearGradient>
      </TouchableOpacity>
    </View>
  </View>
);

export default function AdminTruckApprovalScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const { getColors } = useApp();
  const colors = getColors();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [trucks, setTrucks] = useState<any[]>([]);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [total, setTotal] = useState(0);

  const loadTrucks = useCallback(async (p = page, l = limit) => {
    if (!refreshing) setLoading(true);
    try {
      const res = await api.getPendingTrucks({ page: p, limit: l });
      if (res.success) {
        setTrucks(res.data?.trucks || []);
        setTotal(res.pagination?.total || 0);
        setPage(p);
      }
    } catch (err) {
      console.error('Error loading pending trucks:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [refreshing, limit]);

  useEffect(() => {
    loadTrucks(1, limit);
  }, [limit]);

  const handleVerify = (truckId: string, approve: boolean) => {
    Alert.alert(
      approve ? 'Approve Vehicle' : 'Reject Vehicle',
      approve 
        ? 'Are you sure you want to approve this vehicle for logistics operations?' 
        : 'Are you sure you want to reject this vehicle registration?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: approve ? 'Confirm Approve' : 'Confirm Reject',
          style: approve ? 'default' : 'destructive',
          onPress: async () => {
            try {
              const res = await api.approveTruck(truckId, approve ? 'approve' : 'reject');
              if (res.success) {
                setTrucks(prev => prev.filter(t => t._id !== truckId));
                Alert.alert('Success', `Vehicle has been ${approve ? 'approved' : 'rejected'}.`);
              }
            } catch (err) {
              Alert.alert('Error', 'Action failed. Please try again.');
            }
          }
        }
      ]
    );
  };

  return (
    <ScreenWrapper backgroundColor={colors.background} headerTransparent scrollable={false}>
      <LinearGradient
        colors={[colors.primaryDark, colors.primary]}
        style={[styles.header, { paddingTop: insets.top + 10 }]}
      >
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={24} color="#FFF" />
          </TouchableOpacity>
          <View>
            <DynamicText style={styles.headerTitle}>Vehicle Verification</DynamicText>
            <DynamicText style={styles.headerSub}>{total} Registration Requests</DynamicText>
          </View>
          <View style={{ width: 44 }} />
        </View>
      </LinearGradient>

      {loading && !refreshing ? (
        <View style={{ padding: 20 }}>
          <Skeleton height={180} style={{ marginBottom: 15 }} />
          <Skeleton height={180} style={{ marginBottom: 15 }} />
          <Skeleton height={180} style={{ marginBottom: 15 }} />
        </View>
      ) : (
        <FlatList
          data={trucks}
          keyExtractor={item => item._id}
          renderItem={({ item }) => <TruckCard item={item} onVerify={handleVerify} colors={colors} />}
          contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 20 }]}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadTrucks(1); }} />
          }
          ListFooterComponent={
            <PaginationControls
              currentPage={page}
              totalItems={total}
              limit={limit}
              onPageChange={(p) => loadTrucks(p)}
              onLimitChange={(l) => setLimit(l)}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <View style={[styles.emptyIconCircle, { backgroundColor: colors.surfaceVariant }]}>
                <Ionicons name="checkmark-done-circle" size={64} color={colors.primary} />
              </View>
              <DynamicText style={[styles.emptyTitle, { color: colors.text }]}>All Caught Up!</DynamicText>
              <DynamicText style={[styles.emptyDesc, { color: colors.textSecondary }]}>
                No pending vehicle registrations at the moment.
              </DynamicText>
            </View>
          }
        />
      )}
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingBottom: 20,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
    ...Shadows.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#FFF',
    textAlign: 'center',
  },
  headerSub: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.8)',
    textAlign: 'center',
    marginTop: 2,
    fontWeight: '700',
  },
  scrollContent: {
    padding: 16,
  },
  card: {
    borderRadius: 24,
    padding: 16,
    marginBottom: 16,
    ...Shadows.sm,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  typeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  typeText: {
    fontSize: 11,
    fontWeight: '800',
    marginLeft: 4,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '900',
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  truckIconBox: {
    width: 60,
    height: 60,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  detailsBox: {
    flex: 1,
    marginLeft: 16,
  },
  plateNumber: {
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  ownerName: {
    fontSize: 13,
    fontWeight: '700',
    marginTop: 2,
  },
  capacity: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 1,
  },
  driverSection: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    borderTopWidth: 1,
    marginBottom: 16,
  },
  driverInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  driverName: {
    fontSize: 13,
    fontWeight: '700',
    marginLeft: 6,
  },
  callBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(0,0,0,0.03)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 12,
  },
  actionBtn: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
  },
  rejectBtn: {
    flex: 0.4,
  },
  rejectBtnText: {
    fontWeight: '800',
    fontSize: 14,
  },
  approveBtn: {
    flex: 1,
    borderRadius: 14,
    overflow: 'hidden',
    ...Shadows.md,
  },
  approveGradient: {
    width: '100%',
    height: 48,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  approveBtnText: {
    color: '#FFF',
    fontWeight: '900',
    fontSize: 14,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 60,
    paddingHorizontal: 40,
  },
  emptyIconCircle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '900',
    marginBottom: 8,
  },
  emptyDesc: {
    fontSize: 14,
    textAlign: 'center',
    fontWeight: '600',
    lineHeight: 20,
  },
});
