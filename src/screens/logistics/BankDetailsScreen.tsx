import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  Dimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Shadows, Spacing, BorderRadius } from '../../constants/theme';
import api from '../../services/api';
import { useApp } from '../../store/AppContext';
import { DynamicText } from '../../components/shared/DynamicText';
import { ScreenWrapper } from '../../components/shared/ScreenWrapper';

const { width } = Dimensions.get('window');

const InputField = ({
  label,
  placeholder,
  value,
  onChangeText,
  keyboardType = 'default',
  icon,
  colors,
  isDark,
  autoCapitalize,
}: any) => (
  <View style={styles.inputGroup}>
    <DynamicText style={[styles.label, { color: colors.textSecondary }]}>{label}</DynamicText>
    <View
      style={[
        styles.inputWrapper,
        {
          backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.03)',
          borderColor: colors.border,
        },
      ]}
    >
      <View style={styles.iconContainer}>
        <Ionicons name={icon} size={18} color={colors.primary} />
      </View>
      <TextInput
        style={[styles.input, { color: colors.text }]}
        placeholder={placeholder}
        placeholderTextColor={colors.textLight}
        value={value}
        onChangeText={onChangeText}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
      />
    </View>
  </View>
);

export default function BankDetailsScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const { state, dispatch, getColors } = useApp();
  const colors = getColors();
  const inputRef = React.useRef<TextInput>(null);
  const isDark = colors.isDark;
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [isLocked, setIsLocked] = useState(false);
  const [isVerified, setIsVerified] = useState(false);

  // Security States
  const [activeTab, setActiveTab] = useState<'bank' | 'transaction'>('bank');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [isSetupMode, setIsSetupMode] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [needsRotation, setNeedsRotation] = useState(false);
  const [daysRemaining, setDaysRemaining] = useState<number | null>(null);

  const [form, setForm] = useState({
    accountNumber: '',
    bankName: '',
    ifscCode: '',
    accountHolderName: '',
    upiId: '',
  });

  useEffect(() => {
    // Session bypass
    if (state.isPinVerified || state.user?.role === 'buyer') {
      setIsVerified(true);
    }

    checkSecurityStatus();
    loadBankDetails();
  }, [state.user, activeTab, isVerified, isSetupMode, state.isPinVerified]);

  const checkSecurityStatus = () => {
    if (!state.user) return;

    const currentPinSet =
      activeTab === 'bank' ? state.user.hasSecurityPin : state.user.hasTransactionPin;
    const updatedAt =
      activeTab === 'bank' ? state.user.pinUpdatedAt : state.user.transactionPinUpdatedAt;

    if (!currentPinSet) {
      setIsSetupMode(true);
    } else {
      setIsSetupMode(false);
      const lastUpdated = updatedAt ? new Date(updatedAt) : new Date();
      const now = new Date();
      const diffDays = Math.floor(
        Math.abs(now.getTime() - lastUpdated.getTime()) / (1000 * 60 * 60 * 24),
      );

      const remaining = 60 - diffDays;
      setDaysRemaining(remaining);

      if (remaining <= 0) {
        setNeedsRotation(true);
        setIsSetupMode(true);
      }
    }
  };

  const loadBankDetails = async () => {
    try {
      const res = await api.getBankDetails();
      if (res.success && res.data.bankDetails) {
        setForm(res.data.bankDetails);
        if (res.data.bankDetails.accountNumber) {
          setIsLocked(true);
        }
      }
    } catch (error) {
      console.log('Failed to load details');
    } finally {
      setFetching(false);
    }
  };

  // Forgot PIN States
  const [isForgotMode, setIsForgotMode] = useState(false);
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [forgotStep, setForgotStep] = useState<'otp' | 'reset'>('otp');

  const handleVerifyPassword = async () => {
    if (!password) {
      Alert.alert('Required', 'Please enter your password.');
      return;
    }

    try {
      const res = await api.verifyPin({
        pin: password,
        type: activeTab === 'bank' ? 'security' : 'transaction',
      });
      if (res.success) {
        setIsVerified(true);
        setPassword('');
        dispatch({ type: 'SET_PIN_VERIFIED', payload: true });
        await loadBankDetails();
      } else {
        Alert.alert('Security Alert', res.message || 'Incorrect PIN.');
        setPassword('');
      }
    } catch (err: any) {
      Alert.alert('Security Block', api.handleError(err).message);
      setPassword('');
    } finally {
      setVerifying(false);
    }
  };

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
        setForgotStep('reset');
        setIsSetupMode(true);
        setIsForgotMode(false);
      } else {
        Alert.alert('Error', 'Incorrect OTP.');
      }
    } catch (err) {
      Alert.alert('Error', 'Verification failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSetupPin = async () => {
    if (password.length < 4) {
      Alert.alert('Invalid PIN', 'PIN must be at least 4 digits.');
      return;
    }

    if (!isConfirming) {
      setIsConfirming(true);
      setConfirmPassword('');
      return;
    }

    if (password !== confirmPassword) {
      Alert.alert('Mismatch', 'PINs do not match.');
      setIsConfirming(false);
      setPassword('');
      setConfirmPassword('');
      return;
    }

    // Cross-Check: Bank PIN and Transaction PIN must be different
    if (activeTab === 'transaction' && password === state.user?.securityPin) {
      Alert.alert(
        'Security Policy',
        'Transaction PIN must be different from your Bank Security PIN.',
      );
      setIsConfirming(false);
      setPassword('');
      setConfirmPassword('');
      return;
    }
    if (
      activeTab === 'bank' &&
      state.user?.transactionPin &&
      password === state.user?.transactionPin
    ) {
      Alert.alert(
        'Security Policy',
        'Bank Security PIN must be different from your Transaction PIN.',
      );
      setIsConfirming(false);
      setPassword('');
      setConfirmPassword('');
      return;
    }

    const history =
      activeTab === 'bank' ? state.user?.pinHistory || [] : state.user?.transactionPinHistory || [];
    if (history.includes(password)) {
      Alert.alert('Security Rule', 'You cannot use any of your last 3 passwords.');
      setIsConfirming(false);
      setPassword('');
      setConfirmPassword('');
      return;
    }

    setLoading(true);
    try {
      const newHistory = [password, ...history.slice(0, 2)];
      const updateData: any =
        activeTab === 'bank'
          ? {
            securityPin: password,
            pinUpdatedAt: new Date().toISOString(),
            pinHistory: newHistory,
          }
          : {
            transactionPin: password,
            transactionPinUpdatedAt: new Date().toISOString(),
            transactionPinHistory: newHistory,
          };

      const res = await api.updateProfile(updateData);
      if (res.success) {
        const flagToUpdate =
          activeTab === 'bank' ? { hasSecurityPin: true } : { hasTransactionPin: true };
        dispatch({ type: 'SET_USER', payload: { ...state.user, ...updateData, ...flagToUpdate } });
        Alert.alert(
          'Success',
          `${activeTab === 'bank' ? 'Security' : 'Transaction'} PIN configured successfully.`,
        );
        setIsSetupMode(false);
        setIsConfirming(false);
        setIsVerified(true);
        setNeedsRotation(false);
        dispatch({ type: 'SET_PIN_VERIFIED', payload: true });
      }
    } catch (err) {
      Alert.alert('Error', 'Failed to save security settings.');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (isLocked) {
      if (state.user?.bankDetailsChangeRequest?.status === 'pending') {
        Alert.alert('Request Pending', 'You have already requested a change. Please wait for admin approval.');
        return;
      }

      Alert.alert(
        'Action Required',
        'Bank details are locked for security. Do you want to send a request to the Admin to unlock them?',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Send Request',
            onPress: async () => {
              setLoading(true);
              try {
                const res = await api.requestBankDetailsChange();
                if (res.success) {
                  Alert.alert('Success', 'Change request sent to admin successfully.');
                }
              } catch (err: any) {
                const apiError = api.handleError(err);
                Alert.alert('Error', apiError.message || 'Failed to send request.');
              } finally {
                setLoading(false);
              }
            },
          },
        ],
      );
      return;
    }

    if (!form.accountNumber || !form.bankName || !form.ifscCode || !form.accountHolderName) {
      Alert.alert('Missing Info', 'Please fill all mandatory fields.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.updateBankDetails(form);
      if (res.success) {
        Alert.alert('Success', 'Bank details saved successfully.');
        navigation.goBack();
      } else {
        Alert.alert('Error', res.message || 'Failed to update details');
      }
    } catch (error: any) {
      const { message } = api.handleError(error);
      Alert.alert('Error', message);
    } finally {
      setLoading(false);
    }
  };

  if (fetching) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!isVerified || isSetupMode) {
    const title =
      activeTab === 'bank'
        ? isSetupMode
          ? isConfirming
            ? 'Confirm Security PIN'
            : 'Set Security PIN'
          : 'Bank Security Check'
        : isSetupMode
          ? isConfirming
            ? 'Confirm Transaction PIN'
            : 'Set Transaction PIN'
          : 'Transaction Security Check';
    const desc = isConfirming
      ? 'Please re-enter your new 4-digit PIN to confirm.'
      : isSetupMode
        ? `Create a secure 4-digit PIN for ${activeTab === 'bank' ? 'managing bank details' : 'processing withdrawals'}.`
        : `Enter your ${activeTab === 'bank' ? 'Security' : 'Transaction'} PIN to proceed.`;

    return (
      <ScreenWrapper headerTransparent backgroundColor={colors.background} keyboardAware={true}>
        <LinearGradient
          colors={[colors.primaryDark, colors.primary]}
          style={[styles.header, { paddingTop: (insets?.top || 0) + 10, paddingBottom: 20 }]}
        >
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={24} color="#FFF" />
          </TouchableOpacity>
          <DynamicText style={styles.headerTitle}>{title}</DynamicText>
          <View style={{ width: 44 }} />
        </LinearGradient>

        <View style={styles.content}>
          {/* Tab Switcher */}
          {!isSetupMode && !needsRotation && (
            <View
              style={[
                styles.tabBar,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <TouchableOpacity
                style={[styles.tab, activeTab === 'bank' && { backgroundColor: colors.primary }]}
                onPress={() => {
                  setActiveTab('bank');
                  setIsVerified(false);
                  setPassword('');
                }}
              >
                <DynamicText
                  style={[
                    styles.tabText,
                    { color: activeTab === 'bank' ? '#FFF' : colors.textSecondary },
                  ]}
                >
                  Bank PIN
                </DynamicText>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.tab,
                  activeTab === 'transaction' && { backgroundColor: colors.primary },
                ]}
                onPress={() => {
                  setActiveTab('transaction');
                  setIsVerified(false);
                  setPassword('');
                }}
              >
                <DynamicText
                  style={[
                    styles.tabText,
                    { color: activeTab === 'transaction' ? '#FFF' : colors.textSecondary },
                  ]}
                >
                  Transaction PIN
                </DynamicText>
              </TouchableOpacity>
            </View>
          )}
          {needsRotation && (
            <View
              style={[
                styles.alertCard,
                { backgroundColor: '#FFF5F5', borderColor: '#FED7D7', marginBottom: 20 },
              ]}
            >
              <Ionicons name="alert-circle" size={20} color="#E53E3E" />
              <DynamicText style={{ color: '#C53030', flex: 1, fontSize: 13, fontWeight: '700' }}>
                Your security PIN has expired (60 days). Please set a new one to continue.
              </DynamicText>
            </View>
          )}

          {daysRemaining !== null && daysRemaining <= 30 && daysRemaining > 0 && !isSetupMode && (
            <View
              style={[
                styles.alertCard,
                {
                  backgroundColor: colors.primary + '10',
                  borderColor: colors.primary + '20',
                  marginBottom: 20,
                },
              ]}
            >
              <Ionicons name="time" size={20} color={colors.primary} />
              <DynamicText style={{ color: colors.text, flex: 1, fontSize: 13, fontWeight: '600' }}>
                Your PIN will expire in{' '}
                <Text style={{ fontWeight: '900', color: colors.primary }}>
                  {daysRemaining} days
                </Text>
                .
              </DynamicText>
              <TouchableOpacity onPress={() => setIsSetupMode(true)}>
                <DynamicText style={{ color: colors.primary, fontWeight: '800', fontSize: 12 }}>
                  Update Now
                </DynamicText>
              </TouchableOpacity>
            </View>
          )}

          <View
            style={[
              styles.card,
              {
                backgroundColor: colors.surface,
                borderRadius: 32,
                padding: 30,
                marginTop: needsRotation ? 0 : 20,
                alignItems: 'center',
                ...Shadows.md,
              },
            ]}
          >
            <View
              style={[
                styles.lockIconBg,
                { backgroundColor: colors.primary + '15', width: 80, height: 80, borderRadius: 24 },
              ]}
            >
              <Ionicons
                name={isSetupMode ? 'shield-checkmark' : 'lock-closed'}
                size={44}
                color={colors.primary}
              />
            </View>

            <DynamicText
              style={[
                styles.cardTitle,
                { color: colors.text, fontSize: 24, fontWeight: '900', marginTop: 20 },
              ]}
            >
              {title}
            </DynamicText>

            <DynamicText
              style={[
                styles.infoDesc,
                { color: colors.textSecondary, textAlign: 'center', marginTop: 10, lineHeight: 22 },
              ]}
            >
              {desc}
            </DynamicText>

            {!isSetupMode && !isForgotMode && (
              <View
                style={[
                  styles.securityAlertBox,
                  {
                    backgroundColor: colors.error + '10',
                    borderColor: colors.error + '30',
                    borderWidth: 1,
                    borderRadius: 12,
                    padding: 12,
                    marginTop: 20,
                    flexDirection: 'row',
                    alignItems: 'center',
                  },
                ]}
              >
                <Ionicons name="alert-circle" size={16} color={colors.error} />
                <DynamicText
                  style={[
                    styles.securityAlertText,
                    { color: colors.error, marginLeft: 8, fontSize: 12, fontWeight: '700' },
                  ]}
                >
                  3 incorrect attempts will auto-block for 12 hours.
                </DynamicText>
              </View>
            )}

            {/* Visual PIN Input */}
            <TouchableOpacity activeOpacity={1} onPress={() => inputRef.current?.focus()} style={[styles.pinVisualContainer, { marginTop: 30, gap: 12, flexDirection: 'row' }]}>
              {[0, 1, 2, 3].map((index) => {
                const val = isForgotMode ? otp : isConfirming ? confirmPassword : password;
                const isFilled = val.length > index;
                const isCurrent = val.length === index;
                return (
                  <View
                    key={index}
                    style={[
                      styles.pinDigitBox,
                      {
                        width: 55,
                        height: 65,
                        borderRadius: 16,
                        borderWidth: 2,
                        borderColor: isCurrent ? colors.primary : colors.border,
                        backgroundColor: isFilled ? colors.primary + '08' : colors.background,
                        justifyContent: 'center',
                        alignItems: 'center',
                      },
                    ]}
                  >
                    {isFilled && (
                      <View
                        style={[
                          styles.pinDigitDot,
                          { backgroundColor: colors.primary, width: 14, height: 14, borderRadius: 7 },
                        ]}
                      />
                    )}
                    {!isFilled && isCurrent && (
                      <View
                        style={[
                          styles.pinDigitCursor,
                          {
                            backgroundColor: colors.primary,
                            width: 2,
                            height: 24,
                            borderRadius: 1,
                          },
                        ]}
                      />
                    )}
                  </View>
                );
              })}
            </TouchableOpacity>

            {/* Hidden Actual Input */}
            <TextInput
              ref={inputRef}
              style={{ position: 'absolute', opacity: 0, height: 1, width: 1, left: -9999 }}
              value={isForgotMode ? otp : isConfirming ? confirmPassword : password}
              onChangeText={isForgotMode ? setOtp : isConfirming ? setConfirmPassword : setPassword}
              keyboardType="numeric"
              maxLength={4}
              caretHidden
            />

            <TouchableOpacity
              style={[
                styles.securityBtn,
                {
                  backgroundColor: colors.primary,
                  borderRadius: 16,
                  paddingVertical: 18,
                  width: '100%',
                  marginTop: 40,
                  ...Shadows.sm,
                },
                loading && { opacity: 0.8 },
              ]}
              onPress={
                isForgotMode
                  ? otpSent
                    ? handleVerifyForgotOtp
                    : handleSendForgotOtp
                  : isSetupMode
                    ? handleSetupPin
                    : handleVerifyPassword
              }
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <DynamicText style={[styles.saveBtnText, { color: '#FFF', fontWeight: '900' }]}>
                  {isForgotMode
                    ? otpSent
                      ? 'Verify OTP'
                      : 'Send OTP'
                    : isConfirming
                      ? 'Confirm & Save PIN'
                      : isSetupMode
                        ? 'Continue'
                        : 'Authorize Access'}
                </DynamicText>
              )}
            </TouchableOpacity>

            {!isSetupMode && (
              <TouchableOpacity
                style={{ marginTop: 20 }}
                onPress={() => {
                  setIsForgotMode(!isForgotMode);
                  setOtpSent(false);
                  setOtp('');
                  setPassword('');
                }}
              >
                <DynamicText style={{ color: colors.primary, fontWeight: '800' }}>
                  {isForgotMode ? 'Back to PIN entry' : 'Forgot Password?'}
                </DynamicText>
              </TouchableOpacity>
            )}

            {isConfirming && !isForgotMode && (
              <TouchableOpacity style={{ marginTop: 20 }} onPress={() => setIsConfirming(false)}>
                <DynamicText style={{ color: colors.textSecondary, fontWeight: '600' }}>
                  Back to PIN entry
                </DynamicText>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </ScreenWrapper>
    );
  }

  return (
    <ScreenWrapper
      headerTransparent
      backgroundColor={colors.background}
      keyboardAware={true}
      scrollable={true}
    >
      <LinearGradient
        colors={[colors.primaryDark, colors.primary]}
        style={[styles.header, { paddingTop: (insets?.top || 0) + 10 }]}
      >
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color="#FFF" />
        </TouchableOpacity>
        <DynamicText style={styles.headerTitle}>Bank Details</DynamicText>
        <View style={{ width: 44 }} />
      </LinearGradient>

      <View style={styles.content}>
        <View style={[styles.infoCard, { backgroundColor: colors.surface }]}>
          <View
            style={[
              styles.infoIconBg,
              { backgroundColor: (isLocked ? '#E53E3E' : colors.primary) + '10' },
            ]}
          >
            <Ionicons
              name={isLocked ? 'lock-closed' : 'shield-checkmark'}
              size={32}
              color={isLocked ? '#E53E3E' : colors.primary}
            />
          </View>
          <View style={{ flex: 1 }}>
            <DynamicText style={[styles.infoTitle, { color: colors.text }]}>
              {isLocked ? 'Details Locked' : 'Secure Payouts'}
            </DynamicText>
            <DynamicText style={[styles.infoDesc, { color: colors.textSecondary }]}>
              {isLocked
                ? 'Your bank details are verified and locked. Changes now require admin approval for your security.'
                : 'Registered bank details are used to transfer your logistics earnings directly to your account.'}
            </DynamicText>
          </View>
        </View>

        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <View
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 24,
            }}
          >
            <DynamicText style={[styles.cardTitle, { color: colors.text, marginBottom: 0 }]}>
              Account Information
            </DynamicText>
            {isLocked && (
              <View style={[styles.statusBadge, { backgroundColor: colors.primary + '15' }]}>
                <Ionicons name="checkmark-circle" size={12} color={colors.primary} />
                <DynamicText style={[styles.statusBadgeText, { color: colors.primary }]}>
                  VERIFIED
                </DynamicText>
              </View>
            )}
          </View>

          <InputField
            label="Account Holder Name"
            colors={colors}
            isDark={isDark}
            value={form.accountHolderName}
            onChangeText={(v: string) => !isLocked && setForm({ ...form, accountHolderName: v })}
            placeholder="Name as per bank records"
            icon="person-outline"
            editable={!isLocked}
          />

          <InputField
            label="Bank Name"
            colors={colors}
            isDark={isDark}
            value={form.bankName}
            onChangeText={(v: string) => !isLocked && setForm({ ...form, bankName: v })}
            placeholder="e.g. HDFC Bank"
            icon="business-outline"
            editable={!isLocked}
          />

          <InputField
            label="Account Number"
            colors={colors}
            isDark={isDark}
            value={form.accountNumber}
            onChangeText={(v: string) => !isLocked && setForm({ ...form, accountNumber: v })}
            placeholder="Enter account number"
            keyboardType="numeric"
            icon="card-outline"
            editable={!isLocked}
          />

          <InputField
            label="IFSC Code"
            colors={colors}
            isDark={isDark}
            value={form.ifscCode}
            onChangeText={(v: string) =>
              !isLocked && setForm({ ...form, ifscCode: v.toUpperCase() })
            }
            placeholder="e.g. HDFC0001234"
            autoCapitalize="characters"
            icon="barcode-outline"
            editable={!isLocked}
          />

          <InputField
            label="UPI ID (Optional)"
            colors={colors}
            isDark={isDark}
            value={form.upiId}
            onChangeText={(v: string) => !isLocked && setForm({ ...form, upiId: v })}
            placeholder="username@bank"
            autoCapitalize="none"
            icon="at-outline"
            editable={!isLocked}
          />

          <TouchableOpacity
            style={[styles.saveBtn, (loading || isLocked) && { opacity: 0.9 }]}
            onPress={handleSave}
            disabled={loading}
          >
            <LinearGradient
              colors={isLocked ? ['#718096', '#4A5568'] : [colors.primaryDark, colors.primary]}
              style={styles.saveGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
            >
              {loading ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <>
                  <DynamicText style={[styles.saveBtnText, { color: '#FFF' }]}>
                    {isLocked ? (state.user?.bankDetailsChangeRequest?.status === 'pending' ? 'Request Pending' : 'Request Change Approval') : 'Save Bank Details'}
                  </DynamicText>
                  <Ionicons
                    name={isLocked ? 'lock-open-outline' : 'checkmark-circle'}
                    size={20}
                    color="#FFF"
                    style={{ marginLeft: 8 }}
                  />
                </>
              )}
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </View>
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
    paddingBottom: 28,
    borderBottomLeftRadius: 36,
    borderBottomRightRadius: 36,
    ...Shadows.md,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: '#FFF',
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    padding: 20,
  },
  infoCard: {
    borderRadius: 24,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginBottom: 24,
    ...Shadows.sm,
  },
  infoIconBg: {
    width: 56,
    height: 56,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  infoTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  infoDesc: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: 4,
  },
  card: {
    borderRadius: 28,
    padding: 24,
    ...Shadows.md,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: '800',
    marginBottom: 24,
  },
  inputGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 13,
    fontWeight: '800',
    marginBottom: 10,
    marginLeft: 2,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1.5,
  },
  iconContainer: {
    width: 48,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  input: {
    flex: 1,
    paddingVertical: 14,
    paddingRight: 16,
    fontSize: 16,
    fontWeight: '700',
  },
  saveBtn: {
    marginTop: 20,
    borderRadius: 20,
    overflow: 'hidden',
    ...Shadows.lg,
  },
  securityBtn: {
    width: '100%',
    paddingVertical: 16,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.md,
    marginTop: 10,
  },
  saveGradient: {
    paddingVertical: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    fontSize: 16,
    fontWeight: '900',
    color: '#FFF',
  },
  pinContainer: {
    width: '100%',
    height: 60,
    borderRadius: 16,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
    backgroundColor: 'rgba(0,0,0,0.02)',
  },
  pinInput: {
    fontSize: 32,
    fontWeight: '900',
    textAlign: 'center',
    width: '100%',
    letterSpacing: 20,
  },
  lockIconBg: {
    width: 100,
    height: 100,
    borderRadius: 50,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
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
  pinVisualContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 15,
    marginBottom: 30,
  },
  pinDigitBox: {
    width: 56,
    height: 64,
    borderRadius: 16,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    gap: 4,
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '900',
  },
  alertCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    gap: 12,
  },
  tabBar: {
    flexDirection: 'row',
    borderRadius: 16,
    padding: 6,
    borderWidth: 1,
    marginBottom: 20,
  },
  tab: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 12,
  },
  tabText: {
    fontSize: 14,
    fontWeight: '800',
  },
  securityAlertBox: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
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
