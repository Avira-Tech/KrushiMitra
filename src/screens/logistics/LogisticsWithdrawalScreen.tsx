import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  FlatList,
  RefreshControl,
  Dimensions,
  Modal,
  TextInput,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Shadows, Spacing } from '../../constants/theme';
import api from '../../services/api';
import { useApp } from '../../store/AppContext';
import { DynamicText } from '../../components/shared/DynamicText';
import { ScreenWrapper } from '../../components/shared/ScreenWrapper';

const { width } = Dimensions.get('window');

export default function LogisticsWithdrawalScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const { state, dispatch, getColors } = useApp();
  const colors = getColors();
  const pinRef = useRef<TextInput>(null);
  const otpRef = useRef<TextInput>(null);
  const isDark = colors.isDark;
  const [loading, setLoading] = useState(true);
  const [requesting, setRequesting] = useState(false);
  const [summary, setSummary] = useState<any>(null);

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
        { text: 'Add Now', onPress: () => navigation.navigate('LogisticsBankDetails') },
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
          { text: 'Set PIN Now', onPress: () => navigation.navigate('LogisticsBankDetails') },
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
        const verifyRes = await api.verifyPin(transactionPin);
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
        notes: 'Logistics partner withdrawal',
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

  const [isAmountVisible, setIsAmountVisible] = useState(true);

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
    <View style={styles.headerContainer}>
      <View style={[styles.balanceCard, { backgroundColor: colors.surface }]}>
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
        <View style={styles.amountRow}>
          <DynamicText style={[styles.amountSymbol, { color: colors.primary }]}>₹</DynamicText>
          <DynamicText style={[styles.balanceAmount, { color: colors.text }]}>
            {isAmountVisible
              ? summary?.availableBalance?.toLocaleString('en-IN', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                }) || '0.00'
              : '• • • • • •'}
          </DynamicText>
        </View>

        <View style={[styles.statsRow, { borderTopColor: colors.border }]}>
          <View style={styles.statBox}>
            <DynamicText style={[styles.statLabel, { color: colors.textSecondary }]}>
              Total Earned
            </DynamicText>
            <DynamicText style={[styles.statValue, { color: colors.text }]}>
              ₹{summary?.totalEarned?.toLocaleString('en-IN', { minimumFractionDigits: 0 }) || '0'}
            </DynamicText>
          </View>
          <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
          <View style={styles.statBox}>
            <DynamicText style={[styles.statLabel, { color: colors.textSecondary }]}>
              Withdrawn
            </DynamicText>
            <DynamicText style={[styles.statValue, { color: colors.text }]}>
              ₹
              {summary?.withdrawnAmount?.toLocaleString('en-IN', { minimumFractionDigits: 0 }) ||
                '0'}
            </DynamicText>
          </View>
        </View>
      </View>

      {!summary?.hasBankDetails && (
        <TouchableOpacity
          style={[
            styles.alertCard,
            { backgroundColor: colors.error + '10', borderColor: colors.error + '20' },
          ]}
          onPress={() => navigation.navigate('LogisticsBankDetails')}
        >
          <View style={[styles.alertIcon, { backgroundColor: colors.error + '15' }]}>
            <Ionicons name="warning" size={24} color={colors.error} />
          </View>
          <View style={{ flex: 1, marginLeft: 16 }}>
            <DynamicText style={[styles.alertTitle, { color: colors.text }]}>
              Bank Details Missing
            </DynamicText>
            <DynamicText style={[styles.alertDesc, { color: colors.textSecondary }]}>
              Update your bank info to enable transfers.
            </DynamicText>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.textLight} />
        </TouchableOpacity>
      )}

      {summary?.availablePayments && summary.availablePayments.length > 0 && (
        <>
          <View style={styles.sectionHeader}>
            <DynamicText style={[styles.sectionTitle, { color: colors.text }]}>
              Ready to Withdraw
            </DynamicText>
            <View style={[styles.badge, { backgroundColor: colors.success + '15' }]}>
              <DynamicText style={[styles.badgeText, { color: colors.success }]}>
                {summary.availablePayments.length}
              </DynamicText>
            </View>
          </View>
          {summary.availablePayments.map((payment: any) => (
            <View
              key={payment._id}
              style={[styles.availableCard, { backgroundColor: colors.surface }]}
            >
              <View style={[styles.availableIconBg, { backgroundColor: colors.primary + '10' }]}>
                <Ionicons name="cash-outline" size={24} color={colors.primary} />
              </View>
              <View style={{ flex: 1, marginLeft: 16 }}>
                <DynamicText style={[styles.txTitle, { color: colors.text }]}>
                  {payment.contract?.terms?.cropName || 'Logistics Service'}
                </DynamicText>
                <DynamicText style={[styles.txDate, { color: colors.textSecondary }]}>
                  {new Date(payment.releasedAt || payment.createdAt).toLocaleDateString()}
                </DynamicText>
              </View>
              <TouchableOpacity
                style={[styles.withdrawBtnSmall, { backgroundColor: colors.primary }]}
                onPress={() => handleWithdrawal(payment._id, payment.amount)}
              >
                <DynamicText style={styles.withdrawBtnText}>Withdraw</DynamicText>
              </TouchableOpacity>
            </View>
          ))}
        </>
      )}

      <DynamicText style={[styles.sectionTitle, { color: colors.text, marginTop: 10 }]}>
        Withdrawal History
      </DynamicText>
    </View>
  );

  const renderItem = ({ item }: { item: any }) => (
    <View style={[styles.txCard, { backgroundColor: colors.surface }]}>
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
      <View style={{ flex: 1, marginLeft: 16 }}>
        <DynamicText style={[styles.txTitle, { color: colors.text }]}>
          {item.type === 'withdrawal' ? 'Bank Withdrawal' : 'Logistics Credit'}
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
    </View>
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
        style={[styles.header, { paddingTop: insets.top + 10 }]}
      >
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color="#FFF" />
        </TouchableOpacity>
        <DynamicText style={styles.headerTitle}>Payments & Payouts</DynamicText>
        <TouchableOpacity onPress={fetchSummary} style={styles.backBtn}>
          <Ionicons name="refresh" size={22} color="#FFF" />
        </TouchableOpacity>
      </LinearGradient>

      {loading && !summary ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={summary?.recentPayouts || []}
          keyExtractor={(item) => item._id}
          renderItem={renderItem}
          ListHeaderComponent={renderHeader}
          contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 40 }]}
          refreshControl={
            <RefreshControl
              refreshing={loading}
              onRefresh={fetchSummary}
              colors={[colors.primary]}
            />
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <View style={[styles.emptyIconBg, { backgroundColor: colors.surface }]}>
                <Ionicons name="wallet-outline" size={64} color={colors.textLight + '40'} />
              </View>
              <DynamicText style={[styles.emptyText, { color: colors.textSecondary }]}>
                No withdrawal history yet.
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
                    if (isResetting) handleResetTransactionPin();
                    else if (isForgotMode) {
                      if (otpSent) handleVerifyForgotOtp();
                      else handleSendForgotOtp();
                    } else {
                      confirmWithdrawal();
                    }
                  }}
                  disabled={requesting}
                >
                  {requesting ? (
                    <ActivityIndicator color="#FFF" size="small" />
                  ) : (
                    <DynamicText style={styles.modalBtnTextPrimary}>
                      {isResetting
                        ? 'Reset PIN'
                        : isForgotMode
                          ? otpSent
                            ? 'Verify OTP'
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
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 24,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    ...Shadows.md,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#FFF',
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerContainer: {
    padding: 20,
  },
  balanceCard: {
    borderRadius: 28,
    padding: 24,
    alignItems: 'center',
    marginBottom: 24,
    ...Shadows.md,
  },
  balanceLabel: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginVertical: 10,
  },
  amountSymbol: {
    fontSize: 24,
    fontWeight: '700',
    marginRight: 4,
  },
  balanceAmount: {
    fontSize: 40,
    fontWeight: '900',
  },
  statsRow: {
    flexDirection: 'row',
    width: '100%',
    marginTop: 20,
    paddingTop: 24,
    borderTopWidth: 1,
  },
  statBox: {
    flex: 1,
    alignItems: 'center',
  },
  statLabel: {
    fontSize: 11,
    textTransform: 'uppercase',
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  statValue: {
    fontSize: 18,
    fontWeight: '900',
    marginTop: 4,
  },
  statDivider: {
    width: 1,
    opacity: 0.5,
  },
  alertCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 22,
    padding: 16,
    marginBottom: 24,
    borderWidth: 1,
  },
  alertIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  alertTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  alertDesc: {
    fontSize: 12,
    marginTop: 2,
    fontWeight: '500',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '800',
  },
  availableCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 22,
    padding: 16,
    marginBottom: 14,
    ...Shadows.sm,
  },
  availableIconBg: {
    width: 52,
    height: 52,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  withdrawBtnSmall: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    ...Shadows.sm,
  },
  withdrawBtnText: {
    fontSize: 12,
    fontWeight: '900',
    color: '#FFF',
  },
  txCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 20,
    padding: 16,
    marginBottom: 12,
    marginHorizontal: 20,
    ...Shadows.sm,
  },
  txIconBg: {
    width: 52,
    height: 52,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  txTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  txDate: {
    fontSize: 12,
    marginTop: 4,
    fontWeight: '500',
  },
  txAmount: {
    fontSize: 16,
    fontWeight: '900',
  },
  txStatus: {
    fontSize: 10,
    fontWeight: '900',
    marginTop: 4,
  },
  list: {
    paddingBottom: 40,
  },
  empty: {
    alignItems: 'center',
    marginTop: 60,
    paddingHorizontal: 40,
  },
  emptyIconBg: {
    width: 100,
    height: 100,
    borderRadius: 50,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
    ...Shadows.sm,
  },
  emptyText: {
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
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
});
