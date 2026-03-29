import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  FlatList,
  RefreshControl,
  Modal,
  TextInput,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Colors, Spacing, Shadows, FontSize, BorderRadius } from '../../constants/theme';
import api from '../../services/api';
import { useApp } from '../../store/AppContext';
import { DynamicText } from '../../components/shared/DynamicText';
import { ScreenWrapper } from '../../components/shared/ScreenWrapper';

export default function WithdrawalScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const { state, dispatch, getColors } = useApp();
  const colors = getColors();
  const pinRef = useRef<TextInput>(null);
  const otpRef = useRef<TextInput>(null);
  const isDark = colors.isDark;
  const [loading, setLoading] = useState(true);
  const [requesting, setRequesting] = useState(false);
  const [summary, setSummary] = useState<any>(null);
  const [selectedTx, setSelectedTx] = useState<any>(null);

  useEffect(() => {
    fetchSummary();
  }, []);

  const fetchSummary = async () => {
    if (!state.isAuthenticated || !state.token) return;
    try {
      setLoading(true);
      const res = await api.getPayoutSummary();
      if (res.success) {
        setSummary(res.data);
      }
    } catch (error) {
      console.log('Failed to fetch payout summary');
    } finally {
      setLoading(false);
    }
  };

  const [showPinModal, setShowPinModal] = useState(false);
  const [transactionPin, setTransactionPin] = useState('');
  const [activePayment, setActivePayment] = useState<any>(null);

  const handleWithdrawal = async (paymentId: string, amount: number) => {
    if (!summary?.hasBankDetails) {
      Alert.alert('Bank Details Missing', 'Please add your bank details before withdrawing.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Add Now', onPress: () => navigation.navigate('BankDetails') },
      ]);
      return;
    }

    // Check if Transaction PIN is set
    if (!state.user?.hasTransactionPin) {
      Alert.alert(
        'Security Required',
        'You must set a Transaction PIN before you can withdraw funds. This is separate from your bank details password.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Set PIN Now', onPress: () => navigation.navigate('BankDetails') },
        ],
      );
      return;
    }

    setActivePayment({ id: paymentId, amount });

    // NEW: Session-based PIN verification
    if (state.isPinVerified) {
      confirmWithdrawal(paymentId, amount);
    } else {
      setShowPinModal(true);
    }
  };

  const confirmWithdrawal = async (pId?: string, pAmount?: number) => {
    const id = pId || activePayment?.id;
    const amount = pAmount || activePayment?.amount;

    if (!id) return;

    // Skip verification if already verified in session
    if (!state.isPinVerified) {
      try {
        setLoading(true);
        const verifyRes = await api.verifyPin({ pin: transactionPin, type: 'transaction' });
        if (!verifyRes.success) {
          Alert.alert('Security Alert', verifyRes.message || 'Incorrect Transaction PIN.');
          setTransactionPin('');
          return;
        }
        // Success: Mark as verified for this session
        dispatch({ type: 'SET_PIN_VERIFIED', payload: true });
      } catch (err: any) {
        Alert.alert('Security Block', api.handleError(err).message);
        setTransactionPin('');
        return;
      } finally {
        setLoading(false);
      }
    }

    setShowPinModal(false);
    setTransactionPin('');
    setRequesting(true);

    try {
      const res = await api.requestWithdrawal({
        paymentId: id,
        notes: 'Farmer withdrawal request',
      });
      if (res.success) {
        Alert.alert(
          'Success',
          'Withdrawal request submitted! Funds will reach you in 2-3 business days.',
        );
        fetchSummary();
      } else {
        Alert.alert('Error', res.message || 'Failed to process request');
      }
    } catch (err: any) {
      Alert.alert('Error', api.handleError(err).message);
    } finally {
      setRequesting(false);
      setActivePayment(null);
    }
  };

  const [isAmountVisible, setIsAmountVisible] = useState(false);

  // Forgot PIN in Withdrawal State
  const [isForgotMode, setIsForgotMode] = useState(false);
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  const handleSendForgotOtp = async () => {
    setLoading(true);
    try {
      const res = await api.sendOtp({ phone: state.user?.phone });
      if (res.success) {
        setOtpSent(true);
        Alert.alert('OTP Sent', `A verification code has been sent to ${state.user?.phone}`);
      }
    } catch (err) {
      Alert.alert('Error', 'Failed to send OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyForgotOtp = async () => {
    if (otp.length < 4) return Alert.alert('Invalid', 'Enter valid OTP.');

    setLoading(true);
    try {
      const res = await api.verifyOtp({ phone: state.user?.phone, otp });
      if (res.success) {
        setIsResetting(true);
        setOtp('');
        setOtpSent(false);
      } else {
        Alert.alert('Error', 'Incorrect OTP.');
      }
    } catch (err) {
      Alert.alert('Error', 'Verification failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetTransactionPin = async () => {
    if (otp.length < 4) return Alert.alert('Invalid', 'PIN must be 4 digits.');
    setLoading(true);
    try {
      const updateData = {
        transactionPin: otp,
        transactionPinUpdatedAt: new Date().toISOString(),
        transactionPinHistory: [otp, ...(state.user?.transactionPinHistory?.slice(0, 2) || [])],
      };
      const res = await api.updateProfile(updateData);
      if (res.success) {
        Alert.alert('Success', 'Transaction PIN reset successfully.');
        setIsForgotMode(false);
        setIsResetting(false);
        setOtp('');
      }
    } catch (err) {
      Alert.alert('Error', 'Reset failed.');
    } finally {
      setLoading(false);
    }
  };

  const renderHeader = () => (
    <View>
      <View
        style={[
          styles.balanceCard,
          { backgroundColor: colors.surface, borderTopColor: colors.primary, borderTopWidth: 4 },
        ]}
      >
        <View
          style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}
        >
          <DynamicText style={[styles.balanceLabel, { color: colors.textSecondary }]}>
            Available Balance
          </DynamicText>
          <TouchableOpacity onPress={() => setIsAmountVisible(!isAmountVisible)}>
            <Ionicons
              name={isAmountVisible ? 'eye-outline' : 'eye-off-outline'}
              size={20}
              color={colors.textLight}
            />
          </TouchableOpacity>
        </View>
        <Text style={[styles.balanceAmount, { color: colors.primary }]}>
          {isAmountVisible
            ? `₹${summary?.availableBalance?.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) || '0.00'}`
            : '₹ • • • • • •'}
        </Text>

        <View style={[styles.statsRow, { borderTopColor: colors.border }]}>
          <View style={styles.statBox}>
            <DynamicText style={[styles.statLabel, { color: colors.textLight }]}>
              Total Earned
            </DynamicText>
            <Text style={[styles.statValue, { color: colors.text }]}>
              ₹
              {summary?.totalEarned?.toLocaleString('en-IN', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              }) || '0.00'}
            </Text>
          </View>
          <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
          <View style={styles.statBox}>
            <DynamicText style={[styles.statLabel, { color: colors.textLight }]}>
              Withdrawn
            </DynamicText>
            <Text style={[styles.statValue, { color: colors.text }]}>
              ₹
              {summary?.withdrawnAmount?.toLocaleString('en-IN', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              }) || '0.00'}
            </Text>
          </View>
        </View>
      </View>

      {!summary?.hasBankDetails && (
        <TouchableOpacity
          style={styles.alertCard}
          onPress={() => navigation.navigate('BankDetails')}
        >
          <Ionicons name="warning" size={24} color="#D32F2F" />
          <View style={{ flex: 1, marginLeft: 12 }}>
            <DynamicText style={styles.alertTitle}>Bank Details Missing</DynamicText>
            <DynamicText style={styles.alertDesc}>
              Complete your profile to enable withdrawals.
            </DynamicText>
          </View>
          <Ionicons name="chevron-forward" size={20} color="#BDBDBD" />
        </TouchableOpacity>
      )}

      {summary?.availablePayments && summary.availablePayments.length > 0 && (
        <>
          <DynamicText style={[styles.sectionTitle, { color: colors.text }]}>
            Ready for Withdrawal
          </DynamicText>
          {summary.availablePayments.map((payment: any) => (
            <View
              key={payment._id}
              style={[
                styles.availableCard,
                {
                  backgroundColor: colors.surface,
                  borderLeftColor: colors.primary,
                  borderColor: colors.border,
                  borderWidth: 1,
                },
              ]}
            >
              <View style={[styles.availableIconBg, { backgroundColor: colors.primary + '15' }]}>
                <Ionicons name="cash-outline" size={24} color={colors.primary} />
              </View>
              <View style={{ flex: 1, marginLeft: 15 }}>
                <DynamicText style={[styles.txTitle, { color: colors.text }]}>
                  {payment.contract?.terms?.cropName || 'Sale'}
                </DynamicText>
                <Text style={[styles.txDate, { color: colors.textSecondary }]}>
                  {new Date(payment.releasedAt || payment.createdAt).toLocaleDateString()}
                </Text>
              </View>
              <TouchableOpacity
                style={[styles.withdrawBtnSmall, { backgroundColor: colors.primary }]}
                onPress={() => handleWithdrawal(payment._id, payment.amount)}
              >
                <DynamicText style={[styles.withdrawBtnText, { color: Colors.white }]}>
                  WITHDRAW ₹{payment.amount.toLocaleString()}
                </DynamicText>
              </TouchableOpacity>
            </View>
          ))}
        </>
      )}

      <DynamicText style={[styles.sectionTitle, { color: colors.text }]}>
        Transaction History
      </DynamicText>
    </View>
  );

  const showTxDetails = (item: any) => {
    Alert.alert(
      'Transaction Details',
      `Type: ${item.type || 'Withdrawal'}\nAmount: ₹${item.amount.toLocaleString()}\nStatus: ${item.status.toUpperCase()}\nDate: ${new Date(item.createdAt).toLocaleString()}\n\nReference: ${item._id.toString().slice(-12).toUpperCase()}`,
      [{ text: 'Close', style: 'cancel' }],
    );
  };

  const renderItem = ({ item }: { item: any }) => (
    <TouchableOpacity
      style={[
        styles.txCard,
        { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1 },
      ]}
      onPress={() => showTxDetails(item)}
    >
      <View
        style={[
          styles.txIconBg,
          {
            backgroundColor:
              item.type === 'withdrawal' ? colors.primary + '10' : colors.success + '10',
          },
        ]}
      >
        <Ionicons
          name={item.type === 'withdrawal' ? 'arrow-up-circle' : 'arrow-down-circle'}
          size={24}
          color={item.type === 'withdrawal' ? colors.primary : colors.success}
        />
      </View>
      <View style={{ flex: 1, marginLeft: 15 }}>
        <DynamicText style={[styles.txTitle, { color: colors.text }]}>
          {item.type === 'withdrawal'
            ? 'Withdrawal'
            : item.contract?.terms?.cropName || 'Sale Credit'}
        </DynamicText>
        <DynamicText style={[styles.txDate, { color: colors.textSecondary }]}>
          {new Date(item.createdAt).toLocaleDateString()}
        </DynamicText>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <DynamicText
          style={[
            styles.txAmount,
            { color: item.type === 'withdrawal' ? '#E53E3E' : colors.success, fontWeight: '900' },
          ]}
        >
          {item.type === 'withdrawal' ? '-' : '+'}₹{item.amount.toLocaleString('en-IN')}
        </DynamicText>
        <DynamicText
          style={[
            styles.txStatus,
            { color: item.status === 'completed' ? colors.success : colors.warning },
          ]}
        >
          {item.status.toUpperCase()}
        </DynamicText>
      </View>
    </TouchableOpacity>
  );

  return (
    <ScreenWrapper
      backgroundColor={colors.background}
      headerTransparent
      scrollable={false}
      keyboardAware={false}
    >
      <LinearGradient
        colors={[colors.primaryDark, colors.primary]}
        style={[styles.header, { paddingTop: (insets?.top || 0) + 10 }]}
      >
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={Colors.white} />
        </TouchableOpacity>
        <DynamicText style={[styles.headerTitle, { color: Colors.white }]}>
          Finance & Withdrawals
        </DynamicText>
        <View style={{ width: 40 }} />
      </LinearGradient>

      {loading && !activePayment ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={summary?.recentPayouts || []}
          keyExtractor={(item) => item._id}
          renderItem={renderItem}
          ListHeaderComponent={renderHeader}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={loading}
              onRefresh={fetchSummary}
              colors={[colors.primary]}
            />
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons
                name="wallet-outline"
                size={60}
                color={colors.textSecondary}
                style={{ opacity: 0.5 }}
              />
              <DynamicText style={[styles.emptyText, { color: colors.textSecondary }]}>
                No recent withdrawal history.
              </DynamicText>
              <DynamicText style={[styles.emptySubtext, { color: colors.textLight }]}>
                Your balance will grow as orders are completed.
              </DynamicText>
            </View>
          }
        />
      )}

      {/* PIN Verification Modal */}
      <Modal
        visible={showPinModal}
        transparent
        animationType="fade"
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContentPremium, { backgroundColor: colors.surface }]}>
            <LinearGradient
              colors={[colors.primary, colors.primaryDark]}
              style={styles.modalHeaderGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
            >
              <View style={styles.modalHeaderIconBg}>
                <Ionicons
                  name={isForgotMode ? (isResetting ? 'key' : 'mail') : 'shield-checkmark'}
                  size={32}
                  color={colors.primary}
                />
              </View>
            </LinearGradient>

            <View style={styles.modalBody}>
              <DynamicText style={[styles.modalTitlePremium, { color: colors.text }]}>
                {isForgotMode
                  ? isResetting
                    ? 'Reset Transaction PIN'
                    : 'Verification Needed'
                  : 'Security Verification'}
              </DynamicText>

              <DynamicText style={[styles.modalDescPremium, { color: colors.textSecondary }]}>
                {isForgotMode
                  ? isResetting
                    ? 'Set a new 4-digit PIN for your future withdrawals.'
                    : `We've sent a 4-digit OTP to your registered phone number.`
                  : 'To ensure your funds are safe, please enter your transaction PIN to authorize this withdrawal.'}
              </DynamicText>

              {!isForgotMode && (
                <View
                  style={[
                    styles.securityAlertBox,
                    { backgroundColor: '#FFF5F5', borderColor: '#FED7D7' },
                  ]}
                >
                  <Ionicons name="alert-circle" size={16} color="#E53E3E" />
                  <DynamicText style={styles.securityAlertText}>
                    Warning: 3 incorrect attempts will auto-block your account for 12 hours.
                  </DynamicText>
                </View>
              )}

              {activePayment && !isForgotMode && (
                <View
                  style={[
                    styles.amountDisplayCard,
                    { backgroundColor: colors.primary + '08', borderColor: colors.primary + '20' },
                  ]}
                >
                  <DynamicText style={[styles.amountDisplayLabel, { color: colors.textLight }]}>
                    Withdrawal Amount
                  </DynamicText>
                  <Text style={[styles.amountDisplayValue, { color: colors.primary }]}>
                    ₹{activePayment.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </Text>
                </View>
              )}

              {/* Visual PIN Input */}
              <TouchableOpacity activeOpacity={1} onPress={() => { const ref = isForgotMode || isResetting ? otpRef : pinRef; ref.current?.focus(); }} style={styles.pinVisualContainer}>
                {[0, 1, 2, 3].map((index) => {
                  const val = isForgotMode || isResetting ? otp : transactionPin;
                  const isFilled = val.length > index;
                  const isCurrent = val.length === index;
                  return (
                    <View
                      key={index}
                      style={[
                        styles.pinDigitBox,
                        {
                          borderColor: isCurrent ? colors.primary : colors.border,
                          backgroundColor: isFilled ? colors.primary + '10' : colors.background,
                        },
                      ]}
                    >
                      {isFilled && (
                        <View style={[styles.pinDigitDot, { backgroundColor: colors.primary }]} />
                      )}
                      {!isFilled && isCurrent && (
                        <View
                          style={[styles.pinDigitCursor, { backgroundColor: colors.primary }]}
                        />
                      )}
                    </View>
                  );
                })}
              </TouchableOpacity>

              {/* Hidden Actual Input */}
              <TextInput
                ref={pinRef}
                style={[
                  styles.hiddenInput,
                  { display: isForgotMode || isResetting ? 'none' : 'flex' },
                ]}
                value={transactionPin}
                onChangeText={setTransactionPin}
                keyboardType="numeric"
                maxLength={4}
                caretHidden
              />
              <TextInput
                ref={otpRef}
                style={[
                  styles.hiddenInput,
                  { display: isForgotMode || isResetting ? 'flex' : 'none' },
                ]}
                value={otp}
                onChangeText={setOtp}
                keyboardType="numeric"
                maxLength={4}
                caretHidden
              />

              <View style={styles.modalActionsPremium}>
                <TouchableOpacity
                  style={[styles.modalBtnSecondary, { borderColor: colors.border }]}
                  onPress={() => {
                    setShowPinModal(false);
                    setIsForgotMode(false);
                    setIsResetting(false);
                    setOtp('');
                    setTransactionPin('');
                  }}
                >
                  <DynamicText
                    style={[styles.modalBtnTextSecondary, { color: colors.textSecondary }]}
                  >
                    Cancel
                  </DynamicText>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.modalBtnPrimary, { backgroundColor: colors.primary }]}
                  onPress={() => {
                    if (isForgotMode) {
                      if (isResetting) handleResetTransactionPin();
                      else if (otpSent) handleVerifyForgotOtp();
                      else handleSendForgotOtp();
                    } else {
                      confirmWithdrawal();
                    }
                  }}
                  disabled={loading}
                >
                  {loading ? (
                    <ActivityIndicator color="#FFF" />
                  ) : (
                    <DynamicText style={styles.modalBtnTextPrimary}>
                      {isForgotMode
                        ? isResetting
                          ? 'Reset PIN'
                          : otpSent
                            ? 'Verify'
                            : 'Send OTP'
                        : 'Confirm'}
                    </DynamicText>
                  )}
                </TouchableOpacity>
              </View>

              {!isResetting && (
                <TouchableOpacity
                  style={styles.forgotPinBtn}
                  onPress={() => {
                    setIsForgotMode(!isForgotMode);
                    setOtpSent(false);
                    setOtp('');
                    setTransactionPin('');
                  }}
                >
                  <DynamicText style={[styles.forgotPinText, { color: colors.primary }]}>
                    {isForgotMode ? 'Back to PIN Entry' : 'Forgot Transaction PIN?'}
                  </DynamicText>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </View>
      </Modal>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingBottom: 20,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  headerTitle: { fontSize: 18, fontWeight: '800', color: Colors.white },
  backBtn: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center' },
  list: { padding: Spacing.md },
  balanceCard: {
    backgroundColor: Colors.white,
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    marginBottom: 20,
    ...Shadows.md,
  },
  balanceLabel: { fontSize: 14, color: Colors.textSecondary, fontWeight: '600' },
  balanceAmount: { fontSize: 36, fontWeight: '900', color: Colors.primary, marginVertical: 10 },
  statsRow: {
    flexDirection: 'row',
    width: '100%',
    marginTop: 20,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: '#F1F3F5',
  },
  statBox: { flex: 1, alignItems: 'center' },
  statLabel: {
    fontSize: 11,
    color: Colors.textLight,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  statValue: { fontSize: 16, fontWeight: '800', color: Colors.text, marginTop: 4 },
  statDivider: { width: 1, backgroundColor: '#F1F3F5' },
  alertCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFEBEE',
    borderRadius: 16,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#FFCDD2',
  },
  alertTitle: { fontSize: 15, fontWeight: '800', color: '#B71C1C' },
  alertDesc: { fontSize: 12, color: '#C62828', marginTop: 2 },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.text,
    marginBottom: 15,
    marginTop: 10,
  },
  txCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.white,
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    ...Shadows.sm,
  },
  txIconBg: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#F8F9FA',
    justifyContent: 'center',
    alignItems: 'center',
  },
  txTitle: { fontSize: 15, fontWeight: '700', color: Colors.text },
  txDate: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  txAmount: { fontSize: 15, fontWeight: '800', color: Colors.text },
  txStatus: { fontSize: 10, fontWeight: '900', marginTop: 4 },
  empty: {
    alignItems: 'center',
    marginTop: 60,
    paddingHorizontal: 40,
  },
  emptyText: { fontSize: 16, fontWeight: '700', color: Colors.textSecondary, marginTop: 20 },
  emptySubtext: { fontSize: 13, color: Colors.textLight, marginTop: 5 },
  availableCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.white,
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    ...Shadows.sm,
    borderLeftWidth: 4,
    borderLeftColor: Colors.primary,
  },
  availableIconBg: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: Colors.primary + '10',
    justifyContent: 'center',
    alignItems: 'center',
  },
  withdrawBtnSmall: {
    backgroundColor: Colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  withdrawBtnText: {
    color: Colors.white,
    fontSize: 11,
    fontWeight: '800',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    padding: 24,
  },
  modalContentPremium: {
    borderRadius: 32,
    overflow: 'hidden',
    ...Shadows.lg,
    elevation: 10,
  },
  modalHeaderGradient: {
    height: 100,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalHeaderIconBg: {
    width: 64,
    height: 64,
    borderRadius: 22,
    backgroundColor: '#FFF',
    justifyContent: 'center',
    alignItems: 'center',
    ...Shadows.md,
  },
  modalBody: {
    padding: 24,
    alignItems: 'center',
  },
  modalTitlePremium: {
    fontSize: 22,
    fontWeight: '900',
    marginBottom: 8,
    textAlign: 'center',
  },
  modalDescPremium: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 24,
    paddingHorizontal: 10,
  },
  amountDisplayCard: {
    width: '100%',
    padding: 16,
    borderRadius: 20,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    marginBottom: 24,
    alignItems: 'center',
  },
  amountDisplayLabel: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 4,
  },
  amountDisplayValue: {
    fontSize: 28,
    fontWeight: '900',
  },
  pinVisualContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 15,
    marginBottom: 10,
  },
  pinDigitBox: {
    width: 56,
    height: 64,
    borderRadius: 16,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pinDigitDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
  },
  pinDigitCursor: {
    width: 2,
    height: 24,
  },
  hiddenInput: {
    position: 'absolute',
    opacity: 0,
    width: 1,
    height: 1,
  },
  modalActionsPremium: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 24,
    width: '100%',
  },
  modalBtnSecondary: {
    flex: 1,
    height: 56,
    borderRadius: 18,
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalBtnPrimary: {
    flex: 1.5,
    height: 56,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    ...Shadows.md,
  },
  modalBtnTextSecondary: {
    fontSize: 16,
    fontWeight: '700',
  },
  modalBtnTextPrimary: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFF',
  },
  forgotPinBtn: {
    marginTop: 24,
    padding: 8,
  },
  forgotPinText: {
    fontSize: 14,
    fontWeight: '700',
  },
  securityAlertBox: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 20,
    width: '100%',
    gap: 8,
  },
  securityAlertText: {
    fontSize: 12,
    color: '#C53030',
    fontWeight: '700',
    flex: 1,
  },
});
