import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Alert,
  Dimensions,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Colors, FontSize, Spacing, BorderRadius, Shadows } from '../../constants/theme';
import { useApp } from '../../store/AppContext';
import api, { storeToken, TOKEN_KEY, REFRESH_TOKEN_KEY } from '../../services/api';
import { ScreenWrapper } from '../../components/shared/ScreenWrapper';

const { width } = Dimensions.get('window');

const InputField = ({
  label,
  placeholder,
  value,
  onChangeText,
  keyboardType = 'default',
  icon,
  colors = Colors,
  secureTextEntry = false,
}: any) => (
  <View style={styles.fieldContainer}>
    <Text style={styles.fieldLabel}>{label}</Text>
    <View style={styles.inputWrapper}>
      {icon && <Ionicons name={icon} size={18} color={colors.textLight} style={styles.inputIcon} />}
      <TextInput
        style={styles.textInput}
        placeholder={placeholder}
        placeholderTextColor={colors.textLight}
        value={value}
        onChangeText={onChangeText}
        keyboardType={keyboardType}
        secureTextEntry={secureTextEntry}
        selectionColor={Colors.primary}
      />
    </View>
  </View>
);

export default function RegisterScreen({ navigation, route }: any) {
  const insets = useSafeAreaInsets();
  const { dispatch, fetchData, getColors } = useApp();
  const colors = getColors();

  const [step, setStep] = useState(1);
  const [role, setRole] = useState<'farmer' | 'buyer' | 'logistics'>('farmer');
  const [form, setForm] = useState({
    name: '',
    phone: route?.params?.phone || '',
    email: '',
    farmerId: '',
    govtId: '',
    companyName: '',
    gstNumber: '',
    businessAddress: '',
    otp: '',
    password: '',
  });
  const [preferredLoginMethod, setPreferredLoginMethod] = useState<'otp' | 'password'>('otp');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Verification states
  const [isPhoneVerified, setIsPhoneVerified] = useState(false);
  const [isEmailVerified, setIsEmailVerified] = useState(false);
  const [phoneOtp, setPhoneOtp] = useState('');
  const [emailOtp, setEmailOtp] = useState('');
  const [showPhoneVerify, setShowPhoneVerify] = useState(false);
  const [showEmailVerify, setShowEmailVerify] = useState(false);
  const [verifyingPhone, setVerifyingPhone] = useState(false);
  const [verifyingEmail, setVerifyingEmail] = useState(false);
  const [verifyingAadhaar, setVerifyingAadhaar] = useState(false);
  const [verifyingGSTStatus, setVerifyingGSTStatus] = useState(false);

  // Aadhaar Verification States
  const [aadhaarVerified, setAadhaarVerified] = useState(false);
  const [aadhaarRefId, setAadhaarRefId] = useState('');
  const [aadhaarOtp, setAadhaarOtp] = useState('');
  const [showAadhaarOtp, setShowAadhaarOtp] = useState(false);

  // GST Verification States
  const [gstVerified, setGstVerified] = useState(false);
  const [gstData, setGstData] = useState<any>(null);

  // Availability state
  const [phoneTaken, setPhoneTaken] = useState(false);
  const [emailTaken, setEmailTaken] = useState(false);

  const updateForm = (key: string, val: string) => setForm((prev) => ({ ...prev, [key]: val }));

  React.useEffect(() => {
    if (role === 'farmer' && !form.farmerId) {
      const randomSuffix = Math.floor(1000 + Math.random() * 9000);
      const generatedId = `KM-F-${Date.now().toString().slice(-4)}${randomSuffix}`;
      updateForm('farmerId', generatedId);
    }
  }, [role]);

  // Debounced check for phone
  React.useEffect(() => {
    const cleanPhone = form.phone.replace(/\D/g, '').slice(-10);
    if (cleanPhone.length < 10) {
      setPhoneTaken(false);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        const res = await api.checkAvailability({ phone: cleanPhone });
        if (res.success) {
          setPhoneTaken(res.data.phone);
        }
      } catch (err) {
        console.error('Availability check error:', err);
      }
    }, 800);

    return () => clearTimeout(timer);
  }, [form.phone]);

  // Debounced check for email
  React.useEffect(() => {
    if (!form.email.includes('@') || form.email.length < 5) {
      setEmailTaken(false);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        const res = await api.checkAvailability({ email: form.email });
        if (res.success) {
          setEmailTaken(res.data.email);
        }
      } catch (err) {
        console.error('Email availability check error:', err);
      }
    }, 1000);

    return () => clearTimeout(timer);
  }, [form.email]);

  const handleNext = async () => {
    setError('');

    if (step === 1) {
      if (!form.name.trim()) {
        Alert.alert('Required', 'Please enter your name.');
        return;
      }
      if (!isPhoneVerified) {
        Alert.alert('Verify Phone', 'Please verify your mobile number to continue.');
        return;
      }
      if (!form.email.includes('@') || !isEmailVerified) {
        Alert.alert('Verify Email', 'Both Phone and Email OTP verification are required.');
        return;
      }
      if (preferredLoginMethod === 'password' && form.password.length < 8) {
        Alert.alert('Password Required', 'Please enter a password of at least 8 characters.');
        return;
      }
      setStep(2);
    } else if (step === 2) {
      if (role === 'farmer') {
        if (!form.govtId) {
          Alert.alert('Verification Needed', 'Aadhaar Number is required.');
          return;
        }
        if (!aadhaarVerified) {
          Alert.alert('Aadhaar Not Verified', 'Please verify your Aadhaar number to continue.');
          return;
        }
      }
      if (role === 'buyer' || role === 'logistics') {
        if (!form.gstNumber) {
          Alert.alert('GST Needed', 'GST Number is required.');
          return;
        }
        if (!gstVerified) {
          Alert.alert('GST Not Verified', 'Please verify your GST number to continue.');
          return;
        }
      }
      if (!form.companyName && (role === 'buyer' || role === 'logistics')) {
        Alert.alert('Required', 'Entity name is required.');
        return;
      }

      handleFinalRegistration();
    }
  };

  const handleSendPhoneOtp = async () => {
    const cleanPhone = form.phone.replace(/\D/g, '').slice(-10);
    if (cleanPhone.length < 10) {
      Alert.alert('Invalid Phone', 'Please enter a valid 10-digit number.');
      return;
    }

    // Final check before sending
    setVerifyingPhone(true);
    try {
      const avail = await api.checkAvailability({ phone: cleanPhone });
      if (avail.success && avail.data.phone) {
        setPhoneTaken(true);
        Alert.alert(
          'Already Registered',
          'This phone number is already registered. Please login instead.',
        );
        setVerifyingPhone(false);
        return;
      }

      const res = await api.sendOtp({ phone: cleanPhone });
      if (res.success) {
        setShowPhoneVerify(true);
        Alert.alert('OTP Sent', 'Check your messages for the 6-digit code.');
      } else {
        setError(res.message);
      }
    } catch (err: any) {
      setError(api.handleError(err).message);
    } finally {
      setVerifyingPhone(false);
    }
  };

  const handleVerifyPhone = async () => {
    if (phoneOtp.length < 6) return;
    setVerifyingPhone(true);
    try {
      const cleanPhone = form.phone.replace(/\D/g, '').slice(-10);
      const res = await api.verifyOtp({ phone: cleanPhone, otp: phoneOtp });
      if (res.success) {
        setIsPhoneVerified(true);
        setShowPhoneVerify(false);
        // We also need the OTP for the final registration call later
        updateForm('otp', phoneOtp);
        Alert.alert('Success', 'Phone number verified!');
      } else {
        Alert.alert('Error', res.message || 'Invalid OTP');
      }
    } catch (err: any) {
      Alert.alert('Error', api.handleError(err).message);
    } finally {
      setVerifyingPhone(false);
    }
  };

  const handleSendEmailOtp = async () => {
    if (!form.email.includes('@')) {
      Alert.alert('Invalid Email', 'Please enter a valid email address.');
      return;
    }

    setVerifyingEmail(true);
    try {
      const res = await api.sendEmailOtp({ email: form.email });
      if (res.success) {
        setShowEmailVerify(true);
        Alert.alert('OTP Sent', 'Check your email (and spam) for the verification code.');
      } else {
        setError(res.message);
      }
    } catch (err: any) {
      setError(api.handleError(err).message);
    } finally {
      setVerifyingEmail(false);
    }
  };

  const handleVerifyEmail = async () => {
    if (emailOtp.length < 6) return;
    setVerifyingEmail(true);
    try {
      const res = await api.verifyEmailOtp({ email: form.email, otp: emailOtp });
      if (res.success) {
        setIsEmailVerified(true);
        setShowEmailVerify(false);
        Alert.alert('Success', 'Email verified!');
      } else {
        Alert.alert('Error', res.message || 'Invalid OTP');
      }
    } catch (err: any) {
      Alert.alert('Error', api.handleError(err).message);
    } finally {
      setVerifyingEmail(false);
    }
  };

  const handleInitiateAadhaar = async () => {
    if (form.govtId.length !== 12) {
      Alert.alert('Invalid Aadhaar', 'Please enter a valid 12-digit Aadhaar number.');
      return;
    }
    setVerifyingAadhaar(true);
    try {
      const res = await api.initiateAadhaarVerification(form.govtId, form.phone);
      if (res.success) {
        setAadhaarRefId(res.data.referenceId);
        setShowAadhaarOtp(true);
        Alert.alert(
          'OTP Sent',
          'An OTP has been sent to the mobile number linked with your Aadhaar.',
        );
      } else {
        Alert.alert('Error', res.message || 'Failed to initiate verification');
      }
    } catch (err: any) {
      Alert.alert('Error', api.handleError(err).message);
    } finally {
      setVerifyingAadhaar(false);
    }
  };

  const handleVerifyAadhaarOtp = async () => {
    if (aadhaarOtp.length < 6) return;
    setVerifyingAadhaar(true);
    try {
      const res = await api.completeAadhaarVerification({
        referenceId: aadhaarRefId,
        otp: aadhaarOtp,
      });
      if (res.success && res.data.isValid) {
        setAadhaarVerified(true);
        setShowAadhaarOtp(false);
        Alert.alert('Success', 'Aadhaar verified successfully!');
      } else {
        Alert.alert('Error', res.message || 'Invalid OTP');
      }
    } catch (err: any) {
      Alert.alert('Error', api.handleError(err).message);
    } finally {
      setVerifyingAadhaar(false);
    }
  };

  const handleVerifyGST = async () => {
    if (form.gstNumber.length < 15) {
      Alert.alert('Invalid GST', 'Please enter a valid 15-digit GST number.');
      return;
    }
    setVerifyingGSTStatus(true);
    try {
      const res = await api.verifyGST(form.gstNumber);
      if (res.success && res.data.isValid) {
        setGstVerified(true);
        setGstData(res.data.gstData);
        if (res.data.gstData?.lgnm && !form.companyName) {
          updateForm('companyName', res.data.gstData.lgnm);
        }
        Alert.alert('Success', 'GST number verified!');
      } else {
        Alert.alert('Error', res.message || 'GST verification failed');
      }
    } catch (err: any) {
      Alert.alert('Error', api.handleError(err).message);
    } finally {
      setVerifyingGSTStatus(false);
    }
  };

  const handleFinalRegistration = async () => {
    setLoading(true);
    try {
      const cleanPhone = form.phone.replace(/\D/g, '').slice(-10);

      // Register — the backend verifies OTP internally as part of this call.
      // Sending a separate verifyOtp first would consume the OTP prematurely.
      const registerResult = await api.register({
        phone: cleanPhone,
        otp: form.otp, // backend uses this to verify
        name: form.name.trim(),
        role: role,
        preferredLoginMethod,
        password: form.password || undefined,
        farmerId: role === 'farmer' ? form.farmerId : undefined,
        aadhaarNumber: role === 'farmer' ? form.govtId : undefined,
        companyName: role === 'buyer' ? form.companyName : undefined,
        gstNumber: role === 'buyer' ? form.gstNumber : undefined,
        businessAddress: role === 'buyer' ? form.businessAddress : undefined,
        email: form.email,
      });

      if (registerResult.success) {
        // Backend returns `accessToken`, not `token`
        const accessToken = registerResult.data?.accessToken;
        const refreshToken = registerResult.data?.refreshToken;

        if (accessToken) {
          await storeToken(TOKEN_KEY, accessToken);
          dispatch({ type: 'SET_TOKEN', payload: accessToken });
        }
        if (refreshToken) {
          await storeToken(REFRESH_TOKEN_KEY, refreshToken);
        }

        dispatch({ type: 'SET_USER', payload: registerResult.data.user });
        dispatch({ type: 'SET_AUTH', payload: true });

        await fetchData();
        Alert.alert('Welcome! 🎉', 'Your account has been created successfully.');
      } else {
        setError(registerResult.message || 'Registration failed');
      }
    } catch (err: any) {
      setError(api.handleError(err).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenWrapper backgroundColor={Colors.background} headerTransparent>
      <LinearGradient
        colors={[Colors.primaryDark, Colors.primary, '#2E7D32']}
        style={[styles.header, { paddingTop: insets.top + 20 }]}
      >
        <View style={styles.headerContent}>
          <TouchableOpacity
            onPress={() => (step > 1 ? setStep(step - 1) : navigation.goBack())}
            style={styles.backBtn}
          >
            <Ionicons name="arrow-back" size={24} color={Colors.white} />
          </TouchableOpacity>
          <View style={styles.headerText}>
            <Text style={styles.headerTitle}>Create Account</Text>
            <Text style={styles.headerSubtitle}>Step {step} of 2</Text>
          </View>
          <View style={{ width: 40 }} />
        </View>
        <View style={styles.progressContainer}>
          {[1, 2].map((s) => (
            <View key={s} style={[styles.progressLine, s <= step && styles.progressLineActive]} />
          ))}
        </View>
      </LinearGradient>

      <View style={styles.contentBody}>
        {error ? (
          <View style={styles.errorBanner}>
            <Ionicons name="alert-circle" size={18} color="#D32F2F" />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        {step === 1 && (
          <View>
            <Text style={styles.sectionHeading}>Join the Network</Text>
            <View style={styles.roleGrid}>
              {(['farmer', 'buyer', 'logistics'] as const).map((r) => (
                <TouchableOpacity
                  key={r}
                  activeOpacity={0.8}
                  style={[
                    styles.roleTile,
                    role === r && {
                      borderColor: Colors.primary,
                      backgroundColor: Colors.primary + '08',
                    },
                  ]}
                  onPress={() => setRole(r as any)}
                >
                  <View style={styles.roleIconCircle}>
                    <Text style={{ fontSize: 30 }}>
                      {r === 'farmer' ? '👨‍🌾' : r === 'buyer' ? '🏪' : '🚚'}
                    </Text>
                  </View>
                  <Text style={[styles.roleLabel, role === r && { color: Colors.primary }]}>
                    {r.charAt(0).toUpperCase() + r.slice(1)}
                  </Text>
                  <Text style={styles.roleDesc}>
                    {r === 'farmer' ? 'Sell crops' : r === 'buyer' ? 'Buy crops' : 'Deliver crops'}
                  </Text>
                  {role === r && <View style={styles.checkDot} />}
                </TouchableOpacity>
              ))}
            </View>
            <InputField
              label="Full Name"
              placeholder="Enter legal name"
              value={form.name}
              onChangeText={(v: string) => updateForm('name', v)}
              icon="person"
              colors={colors}
            />

            {/* Phone Verification */}
            <View style={styles.verifyGroup}>
              <View style={{ flex: 1 }}>
                <InputField
                  label="Mobile Number"
                  placeholder="10-digit phone"
                  value={form.phone}
                  onChangeText={(v: string) => {
                    updateForm('phone', v.replace(/\D/g, '').slice(0, 10));
                    setIsPhoneVerified(false);
                    setPhoneTaken(false);
                  }}
                  keyboardType="phone-pad"
                  icon="call"
                  colors={colors}
                />
                {phoneTaken && <Text style={styles.inlineError}>Number already exists</Text>}
              </View>
              {!isPhoneVerified && form.phone.length === 10 && !showPhoneVerify && !phoneTaken && (
                <TouchableOpacity
                  style={styles.verifyBtn}
                  onPress={handleSendPhoneOtp}
                  disabled={verifyingPhone}
                >
                  {verifyingPhone ? (
                    <ActivityIndicator size="small" color={Colors.primary} />
                  ) : (
                    <Text style={styles.verifyBtnText}>Verify Number</Text>
                  )}
                </TouchableOpacity>
              )}
              {isPhoneVerified && (
                <View style={styles.verifiedBadge}>
                  <Ionicons name="checkmark-circle" size={20} color="#2E7D32" />
                  <Text style={styles.verifiedBadgeText}>Verified</Text>
                </View>
              )}
            </View>

            {showPhoneVerify && (
              <View style={styles.otpInlineContainer}>
                <TextInput
                  style={styles.otpInlineInput}
                  placeholder="Enter OTP"
                  keyboardType="number-pad"
                  maxLength={6}
                  value={phoneOtp}
                  onChangeText={setPhoneOtp}
                  autoFocus
                />
                <TouchableOpacity
                  style={styles.otpInlineBtn}
                  onPress={handleVerifyPhone}
                  disabled={verifyingPhone}
                >
                  {verifyingPhone ? (
                    <ActivityIndicator size="small" color="#FFF" />
                  ) : (
                    <Text style={styles.otpInlineBtnText}>Confirm</Text>
                  )}
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.otpInlineCancel}
                  onPress={() => setShowPhoneVerify(false)}
                >
                  <Ionicons name="close" size={20} color={Colors.textLight} />
                </TouchableOpacity>
              </View>
            )}

            {/* Email Verification */}
            <View style={styles.verifyGroup}>
              <View style={{ flex: 1 }}>
                <InputField
                  label="Email Address (Optional)"
                  placeholder="your@email.com"
                  value={form.email}
                  onChangeText={(v: string) => {
                    updateForm('email', v);
                    setIsEmailVerified(false);
                    setEmailTaken(false);
                  }}
                  keyboardType="email-address"
                  icon="mail"
                  colors={colors}
                />
                {emailTaken && <Text style={styles.inlineError}>Email already registered</Text>}
              </View>
              {!isEmailVerified && form.email.includes('@') && !showEmailVerify && !emailTaken && (
                <TouchableOpacity
                  style={styles.verifyBtn}
                  onPress={handleSendEmailOtp}
                  disabled={verifyingEmail}
                >
                  {verifyingEmail ? (
                    <ActivityIndicator size="small" color={Colors.primary} />
                  ) : (
                    <Text style={styles.verifyBtnText}>Verify Email</Text>
                  )}
                </TouchableOpacity>
              )}
              {isEmailVerified && (
                <View style={styles.verifiedBadge}>
                  <Ionicons name="checkmark-circle" size={20} color="#2E7D32" />
                  <Text style={styles.verifiedBadgeText}>Verified</Text>
                </View>
              )}
            </View>

            {showEmailVerify && (
              <View style={styles.otpInlineContainer}>
                <TextInput
                  style={styles.otpInlineInput}
                  placeholder="Enter OTP"
                  keyboardType="number-pad"
                  maxLength={6}
                  value={emailOtp}
                  onChangeText={setEmailOtp}
                  autoFocus
                />
                <TouchableOpacity
                  style={styles.otpInlineBtn}
                  onPress={handleVerifyEmail}
                  disabled={verifyingEmail}
                >
                  {verifyingEmail ? (
                    <ActivityIndicator size="small" color="#FFF" />
                  ) : (
                    <Text style={styles.otpInlineBtnText}>Confirm</Text>
                  )}
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.otpInlineCancel}
                  onPress={() => setShowEmailVerify(false)}
                >
                  <Ionicons name="close" size={20} color={Colors.textLight} />
                </TouchableOpacity>
              </View>
            )}

            <View style={{ marginTop: 14 }}>
              <Text style={styles.fieldLabel}>Preferred Login Method (Every Time)</Text>
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}>
                {(['otp', 'password'] as const).map((method) => {
                  const active = preferredLoginMethod === method;
                  return (
                    <TouchableOpacity
                      key={method}
                      onPress={() => setPreferredLoginMethod(method)}
                      style={{
                        flex: 1,
                        minHeight: 44,
                        borderRadius: 12,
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
                        {method === 'otp' ? '📱 OTP Only' : '🔐 Password Only'}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {preferredLoginMethod === 'password' && (
              <View style={{ marginTop: 12 }}>
                <InputField
                  label="Create Password (min 8 chars)"
                  placeholder="Enter a strong password"
                  icon="lock-closed"
                  colors={colors}
                  value={form.password}
                  onChangeText={(v: string) => updateForm('password', v)}
                  secureTextEntry
                />
              </View>
            )}
          </View>
        )}

        {step === 2 && role === 'farmer' && (
          <View>
            <Text style={styles.sectionHeading}>Farmer Verification</Text>
            <View style={styles.fieldContainer}>
              <Text style={styles.fieldLabel}>Farmer ID (Auto-generated)</Text>
              <View style={[styles.inputWrapper, { backgroundColor: '#F5F5F5' }]}>
                <Ionicons
                  name="id-card"
                  size={18}
                  color={Colors.textLight}
                  style={styles.inputIcon}
                />
                <TextInput
                  style={[styles.textInput, { color: Colors.textLight }]}
                  value={form.farmerId}
                  editable={false}
                />
              </View>
            </View>
            <View style={styles.verifyGroup}>
              <View style={{ flex: 1 }}>
                <InputField
                  label="Aadhaar Number"
                  placeholder="12-digit Aadhaar"
                  value={form.govtId}
                  onChangeText={(v: string) => {
                    updateForm('govtId', v.replace(/\D/g, '').slice(0, 12));
                    setAadhaarVerified(false);
                  }}
                  keyboardType="number-pad"
                  icon="finger-print"
                  editable={!aadhaarVerified}
                  colors={colors}
                />
              </View>
              {!aadhaarVerified && form.govtId.length === 12 && !showAadhaarOtp && (
                <TouchableOpacity
                  style={styles.verifyBtn}
                  onPress={handleInitiateAadhaar}
                  disabled={verifyingAadhaar}
                >
                  {verifyingAadhaar ? (
                    <ActivityIndicator size="small" color={Colors.primary} />
                  ) : (
                    <Text style={styles.verifyBtnText}>Get OTP</Text>
                  )}
                </TouchableOpacity>
              )}
              {aadhaarVerified && (
                <View style={styles.verifiedBadge}>
                  <Ionicons name="checkmark-circle" size={20} color="#2E7D32" />
                  <Text style={styles.verifiedBadgeText}>Verified</Text>
                </View>
              )}
            </View>

            {showAadhaarOtp && (
              <View style={styles.otpInlineContainer}>
                <TextInput
                  style={styles.otpInlineInput}
                  placeholder="Enter Aadhaar OTP"
                  keyboardType="number-pad"
                  maxLength={6}
                  value={aadhaarOtp}
                  onChangeText={setAadhaarOtp}
                  autoFocus
                />
                <TouchableOpacity
                  style={styles.otpInlineBtn}
                  onPress={handleVerifyAadhaarOtp}
                  disabled={verifyingAadhaar}
                >
                  {verifyingAadhaar ? (
                    <ActivityIndicator size="small" color="#FFF" />
                  ) : (
                    <Text style={styles.otpInlineBtnText}>Verify</Text>
                  )}
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.otpInlineCancel}
                  onPress={() => setShowAadhaarOtp(false)}
                >
                  <Ionicons name="close" size={20} color={Colors.textLight} />
                </TouchableOpacity>
              </View>
            )}

            <View style={styles.auditInfo}>
              <Ionicons name="shield-checkmark" size={20} color={Colors.primary} />
              <Text style={styles.auditText}>
                Your identity will be verified against government records to ensure network trust.
              </Text>
            </View>
          </View>
        )}

        {step === 2 && role === 'buyer' && (
          <View>
            <View style={styles.verifyGroup}>
              <View style={{ flex: 1 }}>
                <InputField
                  label="GST Number"
                  placeholder="15-digit GSTIN"
                  value={form.gstNumber}
                  onChangeText={(v: string) => {
                    updateForm('gstNumber', v.toUpperCase().slice(0, 15));
                    setGstVerified(false);
                  }}
                  icon="receipt"
                  editable={!gstVerified}
                  colors={colors}
                />
              </View>
              {!gstVerified && form.gstNumber.length === 15 && (
                <TouchableOpacity
                  style={styles.verifyBtn}
                  onPress={handleVerifyGST}
                  disabled={verifyingGSTStatus}
                >
                  {verifyingGSTStatus ? (
                    <ActivityIndicator size="small" color={Colors.primary} />
                  ) : (
                    <Text style={styles.verifyBtnText}>Verify GST</Text>
                  )}
                </TouchableOpacity>
              )}
              {gstVerified && (
                <View style={styles.verifiedBadge}>
                  <Ionicons name="checkmark-circle" size={20} color="#2E7D32" />
                  <Text style={styles.verifiedBadgeText}>Verified</Text>
                </View>
              )}
            </View>

            <InputField
              label="Company / Entity Name"
              placeholder="Business name"
              value={form.companyName}
              onChangeText={(v: string) => updateForm('companyName', v)}
              icon="business"
              colors={colors}
            />
            <InputField
              label="Warehouse / Business Address"
              placeholder="Complete address"
              value={form.businessAddress}
              onChangeText={(v: string) => updateForm('businessAddress', v)}
              icon="location"
              colors={colors}
            />
          </View>
        )}

        {step === 2 && role === 'logistics' && (
          <View>
            <View style={styles.verifyGroup}>
              <View style={{ flex: 1 }}>
                <InputField
                  label="Transport License / GST"
                  placeholder="License or GST Number"
                  value={form.gstNumber}
                  onChangeText={(v: string) => {
                    updateForm('gstNumber', v.toUpperCase());
                    setGstVerified(false);
                  }}
                  icon="document"
                  editable={!gstVerified}
                  colors={colors}
                />
              </View>
              {!gstVerified && form.gstNumber.length >= 10 && (
                <TouchableOpacity
                  style={styles.verifyBtn}
                  onPress={handleVerifyGST}
                  disabled={verifyingGSTStatus}
                >
                  {verifyingGSTStatus ? (
                    <ActivityIndicator size="small" color={Colors.primary} />
                  ) : (
                    <Text style={styles.verifyBtnText}>Verify</Text>
                  )}
                </TouchableOpacity>
              )}
              {gstVerified && (
                <View style={styles.verifiedBadge}>
                  <Ionicons name="checkmark-circle" size={20} color="#2E7D32" />
                  <Text style={styles.verifiedBadgeText}>Verified</Text>
                </View>
              )}
            </View>

            <InputField
              label="Agency / Owner Name"
              placeholder="Agency or Owner name"
              value={form.companyName}
              onChangeText={(v: string) => updateForm('companyName', v)}
              icon="business"
            />
            <InputField
              label="Base Location"
              placeholder="City or District"
              value={form.businessAddress}
              onChangeText={(v: string) => updateForm('businessAddress', v)}
              icon="location"
            />
          </View>
        )}

        <View style={{ marginTop: 20 }}>
          <TouchableOpacity
            style={[styles.actionBtn, loading && { opacity: 0.7 }]}
            onPress={handleNext}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#FFF" />
            ) : (
              <>
                <Text style={styles.actionBtnText}>
                  {step === 2 ? 'Finalize & Create' : 'Save & Continue'}
                </Text>
                <Ionicons
                  name={step === 2 ? 'checkmark-circle' : 'arrow-forward'}
                  size={20}
                  color="#FFF"
                />
              </>
            )}
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={styles.loginSwitch} onPress={() => navigation.navigate('Login')}>
          <Text style={styles.loginSwitchText}>
            Already a member?{' '}
            <Text style={{ color: Colors.primary, fontWeight: '800' }}>Sign In</Text>
          </Text>
        </TouchableOpacity>
      </View>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 20,
    paddingBottom: 30,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    ...Shadows.md,
  },
  headerContent: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerText: { alignItems: 'center' },
  headerTitle: { fontSize: 22, fontWeight: '900', color: Colors.white },
  headerSubtitle: { fontSize: 13, color: 'rgba(255,255,255,0.8)', fontWeight: '600', marginTop: 2 },
  progressContainer: { flexDirection: 'row', gap: 8, marginTop: 20 },
  progressLine: { flex: 1, height: 4, backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 2 },
  progressLineActive: { backgroundColor: '#FFD54F' },

  scrollContent: { paddingBottom: 60 },
  contentBody: { padding: 20 },
  sectionHeading: {
    fontSize: 24,
    fontWeight: '900',
    color: Colors.text,
    marginBottom: 20,
    letterSpacing: -0.5,
  },

  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFEBEE',
    padding: 12,
    borderRadius: 12,
    marginBottom: 20,
    gap: 10,
    borderWidth: 1,
    borderColor: '#FFCDD2',
  },
  errorText: { flex: 1, color: '#D32F2F', fontSize: 13, fontWeight: '700' },

  roleGrid: { flexDirection: 'row', gap: 12, marginBottom: 25 },
  roleTile: {
    flex: 1,
    backgroundColor: Colors.white,
    borderRadius: 24,
    padding: 20,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#F0F0F0',
    ...Shadows.sm,
    position: 'relative',
  },
  roleIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: '#F8F9FA',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  roleLabel: { fontSize: 17, fontWeight: '800', color: Colors.text },
  roleDesc: {
    fontSize: 10,
    color: Colors.textLight,
    textAlign: 'center',
    marginTop: 4,
    fontWeight: '600',
  },
  checkDot: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Colors.primary,
  },

  fieldContainer: { marginBottom: 18 },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 8,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.white,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#EAEAEA',
    ...Shadows.sm,
  },
  inputIcon: { marginLeft: 16 },
  textInput: { flex: 1, padding: 16, fontSize: 16, color: Colors.text, fontWeight: '600' },

  auditInfo: {
    flexDirection: 'row',
    backgroundColor: '#E8F5E9',
    borderRadius: 16,
    padding: 16,
    gap: 12,
    marginTop: 10,
  },
  auditText: { flex: 1, fontSize: 13, color: '#2E7D32', lineHeight: 20, fontWeight: '600' },

  otpHint: { fontSize: 15, color: Colors.textSecondary, fontWeight: '600', marginBottom: 20 },
  otpInputBox: {
    backgroundColor: Colors.white,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: Colors.primary,
    padding: 20,
    fontSize: 32,
    fontWeight: '900',
    textAlign: 'center',
    letterSpacing: 12,
    width: '100%',
    ...Shadows.md,
  },

  actionBtn: {
    backgroundColor: Colors.primary,
    borderRadius: 20,
    paddingVertical: 18,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
    ...Shadows.md,
  },
  actionBtnText: { fontSize: 18, fontWeight: '900', color: Colors.white },

  loginSwitch: { alignItems: 'center', marginTop: 25, paddingVertical: 10 },
  loginSwitchText: { fontSize: 14, color: Colors.textSecondary, fontWeight: '600' },
  verifyGroup: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  verifyBtn: {
    backgroundColor: Colors.white,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.primary,
    marginBottom: 22,
  },
  verifyBtnText: { color: Colors.primary, fontSize: 12, fontWeight: '800' },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 22,
    paddingHorizontal: 8,
  },
  verifiedBadgeText: { color: '#2E7D32', fontSize: 12, fontWeight: '800' },
  otpInlineContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0F4F0',
    borderRadius: 12,
    padding: 10,
    marginBottom: 15,
    gap: 10,
  },
  otpInlineInput: {
    flex: 1,
    backgroundColor: Colors.white,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 16,
    fontWeight: '700',
  },
  otpInlineBtn: {
    backgroundColor: Colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  otpInlineBtnText: { color: '#FFF', fontSize: 12, fontWeight: '800' },
  otpInlineCancel: { padding: 4 },
  inlineError: {
    color: '#D32F2F',
    fontSize: 11,
    fontWeight: '700',
    marginTop: -15,
    marginBottom: 10,
    marginLeft: 5,
  },
});
