import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Alert,
  Platform,
  ActivityIndicator,
  ScrollView,
  KeyboardAvoidingView,
  StatusBar,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Colors, FontSize, Spacing, BorderRadius, Shadows } from '../../constants/theme';
import { useApp } from '../../store/AppContext';
import api, { storeToken, setCsrfToken, TOKEN_KEY, REFRESH_TOKEN_KEY } from '../../services/api';
import { ScreenWrapper } from '../../components/shared/ScreenWrapper';
import { rf, rp, rs, isTablet, isSmallPhone } from '../../utils/responsive';

export default function LoginScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const { state, dispatch, fetchData, getColors } = useApp();
  const colors = getColors();

  const [phone, setPhone] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [identifierType, setIdentifierType] = useState<'phone' | 'email'>('phone');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginMode, setLoginMode] = useState<'otp' | 'password'>('otp');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [selectedRole, setSelectedRole] = useState<'farmer' | 'buyer' | 'admin' | 'logistics'>(
    'farmer',
  );
  const otpRef = useRef<TextInput>(null);

  // Auto-focus logic for better UX
  useEffect(() => {
    if (otpSent) {
      const t = setTimeout(() => otpRef.current?.focus(), 150);
      return () => clearTimeout(t);
    }
  }, [otpSent]);

  const handleSendOtp = async () => {
    const cleanPhone = phone.replace(/\D/g, '').slice(-10);
    if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      setError('Enter a valid 10-digit mobile number');
      return;
    }

    setLoading(true);
    setError('');

    try {
      // 1. First check if user exists
      const checkResult = await api.checkUser({ phone: cleanPhone });

      if (checkResult.success && !checkResult.data.exists) {
        // User is new - redirect to registration
        Alert.alert(
          'Account Required',
          "We couldn't find a profile for this number. Please register to continue.",
          [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Register Now',
              onPress: () => navigation.navigate('Register', { phone: cleanPhone }),
            },
          ],
        );
        return;
      }

      if (checkResult.success && checkResult.data?.preferredLoginMethod === 'password') {
        setLoginMode('password');
        setIdentifier(cleanPhone);
        setError('This account uses Password login. Please enter your password below.');
        return;
      }

      // 2. Existing user - send OTP for login
      const result = await api.sendOtp({ phone: cleanPhone });
      if (result.success) {
        setOtpSent(true);
        Alert.alert('OTP Sent', `A verification code has been sent to +91 ${cleanPhone}`);
      } else {
        setError(result.message || 'Failed to send OTP');
      }
    } catch (err: any) {
      const { message } = api.handleError(err);
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (otp.length !== 6) {
      setError('Please enter the 6-digit OTP');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const cleanPhone = phone.replace(/\D/g, '').slice(-10);
      const result = await api.verifyOtp({ phone: cleanPhone, otp });

      if (!result.success) {
        setError(result.message || 'Invalid OTP');
        return;
      }

      // Backend returns `accessToken`, not `token`
      const { accessToken, refreshToken, csrfToken, user, isNewUser } = result.data;

      if (isNewUser) {
        Alert.alert(
          'Account Required',
          "We couldn't find a profile for this number. Please register to continue.",
        );
        navigation.navigate('Register', { phone: cleanPhone });
        return;
      }

      // Secure Storage
      if (accessToken) await storeToken(TOKEN_KEY, accessToken);
      if (refreshToken) await storeToken(REFRESH_TOKEN_KEY, refreshToken);
      if (csrfToken) setCsrfToken(csrfToken);

      // Global State Update
      dispatch({ type: 'SET_USER', payload: user });
      dispatch({ type: 'SET_TOKEN', payload: accessToken });
      if (csrfToken) dispatch({ type: 'SET_CSRF_TOKEN', payload: csrfToken });
      dispatch({ type: 'SET_AUTH', payload: true });

      // Refresh data and Navigate
      fetchData().catch(() => {});
    } catch (err: any) {
      const { message } = api.handleError(err);
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordLogin = async () => {
    const idValue = identifier.trim() || phone.replace(/\D/g, '').slice(-10);
    if (!idValue || password.length < 8) {
      setError('Enter your registered phone/email and password (min 8 characters)');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const result = await api.loginWithPassword({ identifier: idValue, password });
      if (!result.success) {
        setError(result.message || 'Invalid credentials');
        return;
      }
      const { accessToken, refreshToken, csrfToken, user } = result.data;
      if (accessToken) await storeToken(TOKEN_KEY, accessToken);
      if (refreshToken) await storeToken(REFRESH_TOKEN_KEY, refreshToken);
      if (csrfToken) setCsrfToken(csrfToken);

      dispatch({ type: 'SET_USER', payload: user });
      dispatch({ type: 'SET_TOKEN', payload: accessToken });
      if (csrfToken) dispatch({ type: 'SET_CSRF_TOKEN', payload: csrfToken });
      dispatch({ type: 'SET_AUTH', payload: true });
      fetchData().catch(() => {});
    } catch (err: any) {
      const { message } = api.handleError(err);
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const roles = [
    { key: 'farmer', label: 'Farmer', icon: '👨‍🌾', color: Colors.primary, desc: 'Sell produce' },
    { key: 'buyer', label: 'Buyer', icon: '🏪', color: '#1976D2', desc: 'Direct sourcing' },
    { key: 'logistics', label: 'Partner', icon: '🚛', color: '#F57C00', desc: 'Transport crops' },
  ];

  const topInset = Math.max(insets.top, Platform.OS === 'android' ? StatusBar.currentHeight || 24 : 0);

  return (
    <ScreenWrapper backgroundColor={Colors.background} headerTransparent scrollable={false}>
      <LinearGradient
        colors={[Colors.primaryDark, Colors.primary, '#2E7D32']}
        style={[styles.header, { paddingTop: topInset + 12 }]}
      >
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={Colors.white} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Welcome Back</Text>
        <Text style={styles.headerSubtitle}>Sign in to your KrushiMitra account</Text>
      </LinearGradient>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={[styles.scrollContent, { paddingBottom: Math.max(insets.bottom, 24) + 24 }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.contentBody}>
        {/* Role Selection Grid */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>I am logging in as...</Text>
          <View style={styles.roleGrid}>
            {roles.map((r) => {
              const isSelected = selectedRole === r.key;

              return (
                <TouchableOpacity
                  key={r.key}
                  activeOpacity={0.85}
                  style={[styles.roleCard, isSelected && styles.roleCardSelected]}
                  onPress={() => setSelectedRole(r.key as any)}
                >
                  <View style={[styles.roleIconCircle, isSelected && { backgroundColor: r.color }]}>
                    <Text style={{ fontSize: 22 }}>{r.icon}</Text>
                  </View>

                  <Text style={[styles.roleLabel, isSelected && { color: r.color }]}>
                    {r.label}
                  </Text>

                  <Text style={styles.roleDesc}>{r.desc}</Text>

                  {isSelected && (
                    <View style={styles.checkBadge}>
                      <Ionicons name="checkmark" size={12} color="#FFF" />
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Login Method Selector */}
        <View style={[styles.section, { marginBottom: 12 }]}>
          <Text style={styles.sectionTitle}>Sign In Method</Text>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {(['otp', 'password'] as const).map((mode) => {
              const active = loginMode === mode;
              return (
                <TouchableOpacity
                  key={mode}
                  onPress={() => {
                    setLoginMode(mode);
                    setError('');
                    setOtpSent(false);
                  }}
                  style={{
                    flex: 1,
                    minHeight: 46,
                    borderRadius: BorderRadius.md,
                    borderWidth: 1.5,
                    borderColor: active ? colors.primary : colors.border,
                    backgroundColor: active ? colors.surfaceVariant : colors.surface,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text
                    style={{
                      fontWeight: '700',
                      color: active ? colors.primary : colors.textSecondary,
                    }}
                  >
                    {mode === 'otp' ? '📱 OTP Login' : '🔐 Password Login'}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {loginMode === 'otp' ? (
          <>
            {/* Input Fields */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Mobile Number</Text>
              <View style={styles.inputRow}>
                <View style={styles.prefix}>
                  <Text style={styles.prefixText}>🇮🇳 +91</Text>
                </View>
                <TextInput
                  style={styles.phoneInput}
                  placeholder="10-digit mobile number"
                  placeholderTextColor={colors.textLight}
                  keyboardType="phone-pad"
                  maxLength={10}
                  value={phone}
                  onChangeText={(v) => {
                    setPhone(v.replace(/\D/g, ''));
                    setError('');
                  }}
                  editable={!loading && !otpSent}
                />
              </View>
              {!!error && !otpSent && <Text style={styles.errorText}>{error}</Text>}
            </View>

            {otpSent && (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Enter 6-Digit OTP</Text>
                <TextInput
                  ref={otpRef}
                  style={styles.otpInput}
                  placeholder="• • • • • •"
                  placeholderTextColor={colors.textLight}
                  keyboardType="number-pad"
                  maxLength={6}
                  value={otp}
                  onChangeText={(v) => {
                    setOtp(v.replace(/\D/g, ''));
                    setError('');
                  }}
                />
                <View style={styles.otpFooter}>
                  <TouchableOpacity
                    onPress={() => {
                      setOtpSent(false);
                      setOtp('');
                    }}
                  >
                    <Text style={styles.changePhone}>Change Number</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={handleSendOtp} disabled={loading}>
                    <Text style={[styles.resendText, loading && { opacity: 0.5 }]}>
                      Resend OTP
                    </Text>
                  </TouchableOpacity>
                </View>
                {!!error && <Text style={[styles.errorText, { textAlign: 'center' }]}>{error}</Text>}
              </View>
            )}

            <View style={{ marginTop: 20 }}>
              <TouchableOpacity
                style={[styles.mainBtn, loading && { opacity: 0.7 }]}
                onPress={otpSent ? handleVerifyOtp : handleSendOtp}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#FFF" />
                ) : (
                  <Text style={styles.mainBtnText}>{otpSent ? 'Verify & Sign In' : 'Send OTP'}</Text>
                )}
              </TouchableOpacity>
            </View>
          </>
        ) : (
          <>
            <View style={styles.section}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <Text style={[styles.sectionTitle, { marginBottom: 0 }]}>
                  {identifierType === 'phone' ? 'Mobile Number' : 'Email Address'}
                </Text>
                <TouchableOpacity
                  onPress={() => {
                    setIdentifierType((prev) => (prev === 'phone' ? 'email' : 'phone'));
                    setIdentifier('');
                    setError('');
                  }}
                >
                  <Text style={{ fontSize: rf(12), fontWeight: '700', color: colors.primary }}>
                    {identifierType === 'phone' ? 'Use Email instead' : 'Use Mobile Number'}
                  </Text>
                </TouchableOpacity>
              </View>
              <View style={styles.inputRow}>
                <View style={styles.prefix}>
                  {identifierType === 'phone' ? (
                    <Text style={styles.prefixText}>🇮🇳 +91</Text>
                  ) : (
                    <Ionicons name="mail-outline" size={18} color={colors.textSecondary} />
                  )}
                </View>
                <TextInput
                  style={styles.phoneInput}
                  placeholder={identifierType === 'phone' ? '10-digit mobile number' : 'Enter email address'}
                  placeholderTextColor={colors.textLight}
                  keyboardType={identifierType === 'phone' ? 'phone-pad' : 'email-address'}
                  maxLength={identifierType === 'phone' ? 10 : 100}
                  autoCapitalize="none"
                  value={identifier}
                  onChangeText={(v) => {
                    setIdentifier(identifierType === 'phone' ? v.replace(/\D/g, '') : v);
                    setError('');
                  }}
                  editable={!loading}
                />
              </View>
            </View>
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Password</Text>
              <View style={styles.inputRow}>
                <View style={styles.prefix}>
                  <Ionicons name="lock-closed-outline" size={18} color={colors.textSecondary} />
                </View>
                <TextInput
                  style={styles.phoneInput}
                  placeholder="Enter your password"
                  placeholderTextColor={colors.textLight}
                  secureTextEntry={!showPassword}
                  value={password}
                  onChangeText={(v) => {
                    setPassword(v);
                    setError('');
                  }}
                  editable={!loading}
                />
                <TouchableOpacity
                  onPress={() => setShowPassword((prev) => !prev)}
                  style={{ paddingHorizontal: 14, justifyContent: 'center', alignItems: 'center' }}
                >
                  <Ionicons
                    name={showPassword ? 'eye-off' : 'eye'}
                    size={20}
                    color={colors.textSecondary}
                  />
                </TouchableOpacity>
              </View>
              {!!error && <Text style={styles.errorText}>{error}</Text>}
            </View>

            <View style={{ marginTop: 20 }}>
              <TouchableOpacity
                style={[styles.mainBtn, loading && { opacity: 0.7 }]}
                onPress={handlePasswordLogin}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#FFF" />
                ) : (
                  <Text style={styles.mainBtnText}>Sign In with Password</Text>
                )}
              </TouchableOpacity>
            </View>
          </>
        )}

        <View style={styles.divider}>
          <View style={styles.line} />
          <Text style={styles.dividerText}>NEW TO KRUSHIMITRA?</Text>
          <View style={styles.line} />
        </View>

        <TouchableOpacity
          style={styles.registerBtn}
          onPress={() => navigation.navigate('Register')}
        >
          <Text style={styles.registerText}>Create a New Account</Text>
        </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: rp(20),
    paddingBottom: rp(24),
    borderBottomLeftRadius: rs(28),
    borderBottomRightRadius: rs(28),
    ...Shadows.md,
  },
  backBtn: {
    width: rs(40),
    height: rs(40),
    borderRadius: rs(20),
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: rp(12),
  },
  headerTitle: { fontSize: rf(26), fontWeight: '900', color: Colors.white },
  headerSubtitle: {
    fontSize: rf(14),
    color: 'rgba(255,255,255,0.85)',
    fontWeight: '600',
    marginTop: rp(4),
  },

  scrollContent: { paddingBottom: rp(60) },
  contentBody: { padding: rp(20) },
  section: { marginBottom: rp(24) },
  sectionTitle: {
    fontSize: rf(12),
    fontWeight: '800',
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: rp(12),
  },

  roleGrid: {
    flexDirection: 'row',
    gap: rp(10),
  },

  roleCard: {
    flex: 1,
    backgroundColor: '#FFF',
    borderRadius: rs(20),
    paddingVertical: rp(16),
    paddingHorizontal: rp(8),
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#EDEDED',
    ...Shadows.sm,
  },

  roleCardSelected: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primary + '10',
    transform: [{ scale: 1.03 }],
    ...Shadows.md,
  },

  roleIconCircle: {
    width: rs(46),
    height: rs(46),
    borderRadius: rs(13),
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
    marginBottom: rp(8),
  },

  roleLabel: {
    fontSize: rf(14),
    fontWeight: '900',
    color: Colors.text,
  },

  roleDesc: {
    fontSize: rf(10),
    color: Colors.textLight,
    marginTop: rp(3),
    fontWeight: '600',
    textAlign: 'center',
  },

  checkBadge: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: rs(20),
    height: rs(20),
    borderRadius: rs(10),
    backgroundColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FFF',
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 54,
    backgroundColor: Colors.white,
    borderRadius: rs(16),
    borderWidth: 1.5,
    borderColor: '#EAEAEA',
    overflow: 'hidden',
    ...Shadows.sm,
  },
  prefix: {
    paddingHorizontal: rp(14),
    justifyContent: 'center',
    backgroundColor: '#F8F9FA',
    borderRightWidth: 1,
    borderRightColor: '#EEE',
  },
  prefixText: { fontSize: rf(14), fontWeight: '700', color: Colors.text },
  phoneInput: { flex: 1, padding: rp(15), fontSize: rf(15), fontWeight: '600', color: Colors.text },

  otpInput: {
    backgroundColor: Colors.white,
    borderRadius: rs(16),
    borderWidth: 2,
    borderColor: Colors.primary,
    padding: rp(15),
    fontSize: rf(26),
    fontWeight: '900',
    textAlign: 'center',
    letterSpacing: 10,
    ...Shadows.md,
  },
  otpFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: rp(12),
    paddingHorizontal: rp(5),
  },
  changePhone: {
    fontSize: rf(12),
    color: Colors.textSecondary,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  resendText: { fontSize: rf(12), color: Colors.primary, fontWeight: '800' },

  errorText: { color: '#FF5252', fontSize: rf(12), fontWeight: '700', marginTop: rp(8) },

  mainBtn: {
    backgroundColor: Colors.primary,
    borderRadius: rs(18),
    paddingVertical: rp(17),
    alignItems: 'center',
    ...Shadows.md,
    elevation: 4,
  },
  mainBtnText: { fontSize: rf(15), fontWeight: '900', color: Colors.white },

  divider: { flexDirection: 'row', alignItems: 'center', marginVertical: rp(28) },
  line: { flex: 1, height: 1, backgroundColor: '#EEE' },
  dividerText: {
    marginHorizontal: rp(12),
    fontSize: rf(10),
    fontWeight: '800',
    color: Colors.textLight,
    letterSpacing: 1,
  },

  registerBtn: {
    width: '100%',
    paddingVertical: rp(15),
    borderRadius: rs(18),
    borderWidth: 2,
    borderColor: '#F0F0F0',
    alignItems: 'center',
    backgroundColor: '#FBFBFB',
  },
  registerText: { fontSize: rf(14), fontWeight: '800', color: Colors.textSecondary },
});
