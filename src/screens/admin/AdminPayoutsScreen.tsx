import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Modal,
  TextInput,
  RefreshControl,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors, Shadows, Spacing, BorderRadius, FontSize } from '../../constants/theme';
import api, { getAdminPayouts, updateAdminPayout, handleError } from '../../services/api';
import { useApp } from '../../store/AppContext';
import { DynamicText } from '../../components/shared/DynamicText';
import { ScreenWrapper } from '../../components/shared/ScreenWrapper';
import { PaginationControls } from '../../components/shared/PaginationControls';

export default function AdminPayoutsScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const { state, getColors } = useApp();
  const colors = getColors();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [payouts, setPayouts] = useState<any[]>([]);
  const [filter, setFilter] = useState<string>('pending');
  const [selectedPayout, setSelectedPayout] = useState<any>(null);
  const [showModal, setShowModal] = useState(false);
  const [refNumber, setRefNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [updating, setUpdating] = useState(false);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [total, setTotal] = useState(0);

  const fetchPayouts = async (p = page, l = limit) => {
    try {
      const res = await getAdminPayouts({ status: filter, page: p, limit: l });
      if (res.success) {
        setPayouts(res.data.payouts || []);
        setTotal(res.pagination?.total || 0);
        setPage(p);
      }
    } catch (err) {
      console.error('Fetch payouts error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchPayouts(1, limit);
  }, [filter, limit]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchPayouts(1);
  };

  const handleUpdate = async (status: 'completed' | 'failed') => {
    if (status === 'completed' && !refNumber.trim()) {
      Alert.alert('Required', 'Please enter a transaction reference number.');
      return;
    }

    setUpdating(true);
    try {
      const res = await updateAdminPayout(selectedPayout._id, {
        status,
        referenceNumber: refNumber,
        notes: notes,
      });
      if (res.success) {
        Alert.alert('Success', `Payout marked as ${status}`);
        setShowModal(false);
        fetchPayouts();
      }
    } catch (err) {
      Alert.alert('Error', handleError(err).message);
    } finally {
      setUpdating(false);
    }
  };

  const renderPayoutItem = ({ item }: { item: any }) => (
    <View style={[styles.payoutCard, { backgroundColor: colors.surface }]}>
      <View style={styles.cardHeader}>
        <View style={{ flex: 1 }}>
          <DynamicText style={[styles.userName, { color: colors.text }]}>{item.farmer?.name}</DynamicText>
          <DynamicText style={[styles.userPhone, { color: colors.textSecondary }]}>{item.farmer?.phone}</DynamicText>
        </View>
        <View style={[styles.statusBadge, { backgroundColor: item.status === 'completed' ? '#E8F5E9' : '#FFF3E0' }]}>
          <DynamicText style={[styles.statusText, { color: item.status === 'completed' ? '#2E7D32' : '#EF6C00' }]}>
            {item.status.toUpperCase()}
          </DynamicText>
        </View>
      </View>

      <View style={[styles.divider, { backgroundColor: colors.border }]} />

      <View style={styles.amountRow}>
        <View>
          <DynamicText style={[styles.label, { color: colors.textLight }]}>CROP TRANSACTION</DynamicText>
          <DynamicText style={[styles.cropName, { color: colors.text }]}>{item.contract?.terms?.cropName || 'Produce'}</DynamicText>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <DynamicText style={[styles.label, { color: colors.textLight }]}>PAYOUT AMOUNT</DynamicText>
          <DynamicText style={[styles.amountValue, { color: colors.primary }]}>₹{item.amount.toLocaleString()}</DynamicText>
        </View>
      </View>

      <View style={[styles.bankBox, { backgroundColor: colors.background }]}>
        <DynamicText style={[styles.bankLabel, { color: colors.textSecondary }]}>TRANSFER TO:</DynamicText>
        <DynamicText style={[styles.bankInfo, { color: colors.text }]}>{item.farmer?.bankDetails?.bankName || 'Unknown Bank'}</DynamicText>
        <DynamicText style={[styles.bankAcc, { color: colors.textSecondary }]}>A/C: {item.farmer?.bankDetails?.accountNumber || 'N/A'}</DynamicText>
        <DynamicText style={[styles.bankAcc, { color: colors.textSecondary }]}>IFSC: {item.farmer?.bankDetails?.ifscCode || 'N/A'}</DynamicText>
      </View>

      {item.status === 'pending' && (
        <TouchableOpacity 
          style={[styles.processBtn, { backgroundColor: colors.primary }]}
          onPress={() => {
            setSelectedPayout(item);
            setRefNumber('');
            setNotes('');
            setShowModal(true);
          }}
        >
          <DynamicText style={styles.processBtnText}>EXECUTE PAYMENT</DynamicText>
          <Ionicons name="cash-outline" size={18} color="#FFF" style={{ marginLeft: 8 }} />
        </TouchableOpacity>
      )}

      {item.status === 'completed' && (
        <View style={styles.completedRef}>
          <Ionicons name="checkmark-circle" size={16} color="#4CAF50" />
          <DynamicText style={[styles.completedRefText, { color: '#4CAF50' }]}>Ref ID: {item.referenceNumber}</DynamicText>
        </View>
      )}
    </View>
  );

  return (
    <ScreenWrapper backgroundColor={colors.background} headerTransparent scrollable={false}>
      <StatusBar barStyle="light-content" />
      <LinearGradient colors={['#2E7D32', '#1B5E20']} style={[styles.topBar, { paddingTop: insets.top + 10 }]}>
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={24} color="#FFF" />
          </TouchableOpacity>
          <DynamicText style={styles.headerTitle}>Payout Processing</DynamicText>
          <View style={{ width: 44 }} />
        </View>

        <View style={styles.filterRow}>
          {['pending', 'completed', 'failed'].map(s => (
            <TouchableOpacity 
              key={s} 
              onPress={() => setFilter(s)}
              style={[styles.filterChip, filter === s && styles.filterChipActive]}
            >
              <DynamicText style={[styles.filterChipText, filter === s && styles.filterChipTextActive]}>{s.toUpperCase()}</DynamicText>
            </TouchableOpacity>
          ))}
        </View>
      </LinearGradient>

      {loading && !refreshing ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color="#2E7D32" />
        </View>
      ) : (
        <FlatList
          data={payouts}
          keyExtractor={item => item._id}
          renderItem={renderPayoutItem}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          ListFooterComponent={
            <PaginationControls
              currentPage={page}
              totalItems={total}
              limit={limit}
              onPageChange={(p) => fetchPayouts(p)}
              onLimitChange={(l) => setLimit(l)}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Ionicons name="wallet-outline" size={80} color={colors.border} />
              <DynamicText style={[styles.emptyTitle, { color: colors.textSecondary }]}>No {filter} payouts</DynamicText>
              <DynamicText style={{ color: colors.textLight }}>Payments will appear here once requested.</DynamicText>
            </View>
          }
        />
      )}

      <Modal visible={showModal} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalBox, { backgroundColor: colors.surface }]}>
            <DynamicText style={[styles.modalTitle, { color: colors.text }]}>Confirm Payment</DynamicText>
            <DynamicText style={[styles.modalSub, { color: colors.textSecondary }]}>Enter the UTR or Reference ID after transfer.</DynamicText>
            
            <TextInput
              style={[styles.modalInput, { backgroundColor: colors.background, color: colors.text }]}
              placeholder="Ref ID / UTR Number"
              placeholderTextColor={colors.textLight}
              value={refNumber}
              onChangeText={setRefNumber}
            />
            
            <TextInput
              style={[styles.modalInput, { backgroundColor: colors.background, color: colors.text, height: 80 }]}
              placeholder="Internal Notes (Optional)"
              placeholderTextColor={colors.textLight}
              multiline
              value={notes}
              onChangeText={setNotes}
            />

            <View style={styles.modalActionRow}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setShowModal(false)}>
                <DynamicText style={{ color: '#888', fontWeight: '800' }}>Cancel</DynamicText>
              </TouchableOpacity>
              <TouchableOpacity 
                style={[styles.confirmBtn, { backgroundColor: colors.primary }]} 
                onPress={() => handleUpdate('completed')}
                disabled={updating}
              >
                {updating ? <ActivityIndicator color="#FFF" /> : <DynamicText style={styles.confirmBtnText}>Complete Payout</DynamicText>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  topBar: { paddingHorizontal: 20, paddingBottom: 25, borderBottomLeftRadius: 35, borderBottomRightRadius: 35, ...Shadows.lg },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  backBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.2)', justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: 22, fontWeight: '900', color: '#FFF' },
  filterRow: { flexDirection: 'row', gap: 10 },
  filterChip: { flex: 1, paddingVertical: 10, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.1)', alignItems: 'center' },
  filterChipActive: { backgroundColor: '#FFF' },
  filterChipText: { fontSize: 11, fontWeight: '900', color: 'rgba(255,255,255,0.7)' },
  filterChipTextActive: { color: '#1B5E20' },

  listContent: { padding: 20, paddingBottom: 100 },
  payoutCard: { borderRadius: 24, padding: 20, marginBottom: 15, ...Shadows.sm },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  userName: { fontSize: 18, fontWeight: '900' },
  userPhone: { fontSize: 13, fontWeight: '700', marginTop: 2 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  statusText: { fontSize: 10, fontWeight: '900' },
  divider: { height: 1, marginVertical: 18, opacity: 0.5 },
  amountRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 18 },
  label: { fontSize: 10, fontWeight: '900', letterSpacing: 0.5 },
  cropName: { fontSize: 15, fontWeight: '800', marginTop: 4 },
  amountValue: { fontSize: 24, fontWeight: '900', marginTop: 2 },
  bankBox: { padding: 16, borderRadius: 16, marginBottom: 20 },
  bankLabel: { fontSize: 10, fontWeight: '900', marginBottom: 8 },
  bankInfo: { fontSize: 15, fontWeight: '800' },
  bankAcc: { fontSize: 13, fontWeight: '700', marginTop: 4 },
  processBtn: { height: 54, borderRadius: 16, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', ...Shadows.md },
  processBtnText: { color: '#FFF', fontWeight: '900', fontSize: 15 },
  completedRef: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 12, backgroundColor: 'rgba(0,0,0,0.03)' },
  completedRefText: { fontSize: 13, fontWeight: '800' },

  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyState: { flex: 1, justifyContent: 'center', alignItems: 'center', marginTop: 100 },
  emptyTitle: { fontSize: 20, fontWeight: '900', marginTop: 20, marginBottom: 5 },

  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 24 },
  modalBox: { borderRadius: 30, padding: 28, ...Shadows.lg },
  modalTitle: { fontSize: 22, fontWeight: '900' },
  modalSub: { fontSize: 14, marginTop: 6, fontWeight: '600', marginBottom: 25 },
  modalInput: { borderRadius: 15, padding: 18, fontSize: 16, fontWeight: '700', marginBottom: 15, textAlignVertical: 'top' },
  modalActionRow: { flexDirection: 'row', gap: 15, marginTop: 20 },
  cancelBtn: { flex: 1, height: 54, justifyContent: 'center', alignItems: 'center' },
  confirmBtn: { flex: 2, height: 54, borderRadius: 16, justifyContent: 'center', alignItems: 'center' },
  confirmBtnText: { color: '#FFF', fontWeight: '900', fontSize: 16 },
});
