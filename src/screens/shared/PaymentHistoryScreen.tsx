import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  TouchableOpacity,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import api from '../../services/api';
import { Colors, FontSize, Spacing, BorderRadius, Shadows } from '../../constants/theme';
import { useApp } from '../../store/AppContext';
import { DynamicText } from '../../components/shared/DynamicText';
export default function PaymentHistoryScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const { state, getColors } = useApp();
  const colors = getColors();
  const [payments, setPayments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const isFarmer = state.user?.role === 'farmer';

  useEffect(() => {
    fetchPayments();
  }, []);

  const fetchPayments = async () => {
    try {
      setLoading(true);
      const res = await api.getPaymentHistory();
      if (res.success) {
        setPayments(res.data);
      } else {
        setError(res.message || 'Failed to fetch payments');
      }
    } catch (err: any) {
      setError(api.handleError(err).message);
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'captured':
      case 'released':
        return Colors.success;
      case 'initiated':
      case 'in_escrow':
        return Colors.warning;
      case 'failed':
      case 'refunded':
      case 'refund_initiated':
        return Colors.error;
      default:
        return colors.textSecondary;
    }
  };

  const isAdmin = state.user?.role === 'admin';

  const renderItem = ({ item }: { item: any }) => (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={styles.cardHeader}>
        <View style={styles.row}>
          <Ionicons
            name={isAdmin ? 'swap-horizontal' : isFarmer ? 'arrow-down-circle' : 'arrow-up-circle'}
            size={24}
            color={isAdmin ? colors.primary : isFarmer ? colors.success : colors.error}
          />
          <DynamicText style={[styles.cardTitle, { color: colors.text }]}>
            {item.type?.toUpperCase() || 'PAYMENT'}
          </DynamicText>
        </View>
        <DynamicText
          style={[
            styles.statusTag,
            {
              color: getStatusColor(item.status),
              backgroundColor: getStatusColor(item.status) + '15',
            },
          ]}
        >
          {item.status.replace(/_/g, ' ').toUpperCase()}
        </DynamicText>
      </View>

      <View style={styles.cardBody}>
        <View style={styles.infoCol}>
          <DynamicText style={[styles.label, { color: colors.textSecondary }]}>Amount</DynamicText>
          <DynamicText style={[styles.amount, { color: colors.text }]}>
            ₹{item.amount.toLocaleString('en-IN')}
          </DynamicText>
        </View>
        <View style={styles.infoCol}>
          <DynamicText style={[styles.label, { color: colors.textSecondary }]}>Date</DynamicText>
          <DynamicText style={[styles.value, { color: colors.text }]}>
            {new Date(item.createdAt).toLocaleDateString()}
          </DynamicText>
        </View>
      </View>

      {isAdmin && (
        <View style={styles.adminExtra}>
          <View style={styles.partyRow}>
            <Text style={styles.partyLabel}>FROM:</Text>
            <Text style={styles.partyValue}>{item.payer?.name || 'Unknown'}</Text>
          </View>
          <View style={styles.partyRow}>
            <Text style={styles.partyLabel}>TO:</Text>
            <Text style={styles.partyValue}>{item.payee?.name || 'Unknown'}</Text>
          </View>
        </View>
      )}

      {item.receiptId && (
        <DynamicText
          style={[styles.txId, { color: colors.textLight, borderTopColor: colors.border }]}
        >
          Txn ID: {item.receiptId}
        </DynamicText>
      )}
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <LinearGradient
        colors={[colors.primaryDark, colors.primary]}
        style={[styles.header, { paddingTop: (insets?.top || 0) + 12 }]}
      >
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="arrow-back" size={24} color={Colors.white} />
        </TouchableOpacity>
        <DynamicText style={[styles.headerTitle, { color: Colors.white }]}>
          Payment History
        </DynamicText>
        <View style={{ width: 24 }} />
      </LinearGradient>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity onPress={fetchPayments} style={styles.retryBtn}>
            <Text style={styles.retryBtnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : payments.length === 0 ? (
        <View style={styles.center}>
          <Ionicons name="receipt-outline" size={64} color={Colors.textSecondary} />
          <Text style={styles.emptyText}>No payment history found</Text>
        </View>
      ) : (
        <FlatList
          data={payments}
          keyExtractor={(item) => item._id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.md,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
    justifyContent: 'space-between',
  },
  headerTitle: { fontSize: 18, fontWeight: '800', color: Colors.white, textAlign: 'center' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: Spacing.xl },
  errorText: { color: Colors.error, fontSize: 16, textAlign: 'center', marginBottom: 16 },
  retryBtn: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: Colors.primary,
    borderRadius: 8,
  },
  retryBtnText: { color: Colors.white, fontWeight: 'bold' },
  emptyText: { marginTop: 16, fontSize: 16, color: Colors.textSecondary, fontWeight: '600' },
  listContent: { padding: Spacing.md, paddingBottom: 100 },
  card: {
    backgroundColor: Colors.white,
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    ...Shadows.sm,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardTitle: { fontSize: 16, fontWeight: '800', color: Colors.text },
  statusTag: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    fontSize: 10,
    fontWeight: 'bold',
  },
  cardBody: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  infoCol: { flex: 1 },
  label: { fontSize: 12, color: Colors.textSecondary, marginBottom: 4 },
  value: { fontSize: 14, fontWeight: '600', color: Colors.text },
  amount: { fontSize: 18, fontWeight: '800', color: Colors.text },
  txId: {
    fontSize: 11,
    color: Colors.textLight,
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  adminExtra: { backgroundColor: '#F8F9FA', borderRadius: 8, padding: 10, marginTop: 4 },
  partyRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  partyLabel: { fontSize: 10, fontWeight: '800', color: Colors.textLight },
  partyValue: { fontSize: 11, fontWeight: '700', color: Colors.textSecondary },
});
