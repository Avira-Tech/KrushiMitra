import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Modal,
  TextInput,
  RefreshControl,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect } from '@react-navigation/native';
import { Colors, Shadows, BorderRadius, Spacing } from '../../constants/theme';
import {
  getKycStatus,
  initiateAadhaarVerification,
  completeAadhaarVerification,
  verifyGST,
} from '../../services/api';
import { useApp } from '../../store/AppContext';
import { DynamicText } from '../../components/shared/DynamicText';

const KYC_STEPS = [
  {
    id: 'phone',
    title: 'Mobile Phone Verification',
    desc: 'Verified via OTP linked with your Krushimitra profile',
    icon: '📱',
  },
  {
    id: 'aadhaar',
    title: 'Aadhaar e-KYC Verification',
    desc: 'Link your 12-digit Aadhaar for government identity proof',
    icon: '🪪',
  },
  {
    id: 'bank',
    title: 'Bank Account & UPI Details',
    desc: 'Add bank details to receive instant escrow payouts',
    icon: '🏦',
  },
  {
    id: 'admin',
    title: 'Admin Verification & Trust Seal',
    desc: 'Manual check by Krushimitra safety team (24h)',
    icon: '✅',
  },
];

export default function KYCVerificationScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const { state, getColors } = useApp();
  const colors = getColors();

  const [kycData, setKycData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Aadhaar Modal
  const [showAadhaarModal, setShowAadhaarModal] = useState(false);
  const [showOtpModal, setShowOtpModal] = useState(false);
  const [aadhaarNum, setAadhaarNum] = useState('');
  const [otp, setOtp] = useState('');
  const [refId, setRefId] = useState('');
  const [verifying, setVerifying] = useState(false);

  // GST Modal
  const [gstNum, setGstNum] = useState('');
  const [showGSTModal, setShowGSTModal] = useState(false);
  const [gstVerifying, setGstVerifying] = useState(false);

  const fetchKYC = useCallback(async () => {
    try {
      const res = await getKycStatus();
      if (res?.success) setKycData(res.data);
    } catch (e) {
      console.log('KYC fetch error:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchKYC();
    }, [fetchKYC])
  );

  const handleAadhaarInitiate = async () => {
    const cleanAadhaar = aadhaarNum.replace(/\s+/g, '');
    if (cleanAadhaar.length !== 12 || isNaN(Number(cleanAadhaar))) {
      return Alert.alert('Error', 'Please enter a valid 12-digit Aadhaar number');
    }
    setVerifying(true);
    try {
      const res = await initiateAadhaarVerification(cleanAadhaar, state.user?.phone);
      if (res?.success) {
        setRefId(res.data?.referenceId || 'REF-' + Date.now());
        setShowAadhaarModal(false);
        setShowOtpModal(true);
      }
    } catch (e: any) {
      Alert.alert('Error', e.response?.data?.message || 'Aadhaar OTP initiation failed. Try again.');
    } finally {
      setVerifying(false);
    }
  };

  const handleAadhaarComplete = async () => {
    if (!otp.trim() || otp.length < 4) {
      return Alert.alert('Error', 'Please enter a valid OTP code');
    }
    setVerifying(true);
    try {
      const res = await completeAadhaarVerification({ referenceId: refId, otp });
      if (res?.success) {
        Alert.alert('Verification Successful! ✅', 'Your Aadhaar identity has been verified.');
        setShowOtpModal(false);
        setAadhaarNum('');
        setOtp('');
        fetchKYC();
      }
    } catch (e: any) {
      Alert.alert('Error', e.response?.data?.message || 'OTP verification failed');
    } finally {
      setVerifying(false);
    }
  };

  const handleGSTVerify = async () => {
    const cleanGST = gstNum.trim().toUpperCase();
    if (cleanGST.length !== 15) {
      return Alert.alert('Error', 'Please enter a valid 15-character GSTIN number');
    }
    setGstVerifying(true);
    try {
      const res = await verifyGST(cleanGST);
      if (res?.success) {
        Alert.alert(
          'GST Verified! ✅',
          `Business Name: ${res.data?.legalName || 'Verified Enterprise'}`
        );
        setShowGSTModal(false);
        setGstNum('');
        fetchKYC();
      }
    } catch (e: any) {
      Alert.alert('Error', e.response?.data?.message || 'GST verification failed');
    } finally {
      setGstVerifying(false);
    }
  };

  const getStepStatus = (stepId: string) => {
    if (!kycData) return 'pending';
    switch (stepId) {
      case 'phone':
        return 'done';
      case 'aadhaar':
        return kycData.aadhaarVerified ? 'done' : 'pending';
      case 'bank':
        return state.user?.bankDetails?.accountNumber || kycData.bankVerified ? 'done' : 'pending';
      case 'admin':
        return kycData.verificationStatus === 'approved'
          ? 'done'
          : kycData.verificationStatus === 'under_review'
          ? 'processing'
          : 'pending';
      default:
        return 'pending';
    }
  };

  const overallStatus = kycData?.verificationStatus || 'pending';
  const isFullyVerified = overallStatus === 'approved';

  // Calculate completion percentage
  const completedSteps = ['phone', 'aadhaar', 'bank', 'admin'].filter(
    (id) => getStepStatus(id) === 'done'
  ).length;
  const progressPct = Math.round((completedSteps / 4) * 100);

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
        <DynamicText style={[styles.loadingText, { color: colors.textSecondary }]}>
          Loading KYC verification status...
        </DynamicText>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {/* Header */}
      <LinearGradient
        colors={isFullyVerified ? ['#1B5E20', '#2E7D32', '#388E3C'] : ['#263238', '#37474F', '#455A64']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.header, { paddingTop: insets.top + 10 }]}
      >
        <View style={styles.headerRow}>
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={24} color="#FFF" />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <DynamicText style={styles.headerTitle}>🪪 KYC Identity Verification</DynamicText>
            <DynamicText style={styles.headerSub}>Verify account to build trust & unlock payouts</DynamicText>
          </View>
          {isFullyVerified && (
            <View style={styles.verifiedBadge}>
              <Ionicons name="shield-checkmark" size={16} color="#FFF" />
              <DynamicText style={styles.verifiedBadgeText}>VERIFIED</DynamicText>
            </View>
          )}
        </View>

        {/* Progress Bar Card */}
        <View style={styles.progressCard}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
            <DynamicText style={styles.progressTitle}>Verification Progress</DynamicText>
            <Text style={styles.progressPctText}>{progressPct}% Complete</Text>
          </View>

          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${progressPct}%` }]} />
          </View>
        </View>
      </LinearGradient>

      <ScrollView
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              fetchKYC();
            }}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        contentContainerStyle={{ padding: 16, paddingBottom: 100 }}
      >
        {/* Status Banner */}
        <View
          style={[
            styles.statusBanner,
            {
              backgroundColor: isFullyVerified
                ? colors.successLight
                : overallStatus === 'under_review'
                ? colors.warningLight
                : colors.errorLight,
              borderColor: isFullyVerified
                ? colors.success
                : overallStatus === 'under_review'
                ? colors.warning
                : colors.error,
            },
          ]}
        >
          <Ionicons
            name={isFullyVerified ? 'shield-checkmark' : overallStatus === 'under_review' ? 'time' : 'alert-circle'}
            size={28}
            color={isFullyVerified ? colors.success : overallStatus === 'under_review' ? colors.warning : colors.error}
          />
          <View style={{ flex: 1, marginLeft: 12 }}>
            <DynamicText
              style={[
                styles.statusTitle,
                {
                  color: isFullyVerified
                    ? colors.success
                    : overallStatus === 'under_review'
                    ? colors.warning
                    : colors.error,
                },
              ]}
            >
              {isFullyVerified
                ? 'Account Fully Verified ✅'
                : overallStatus === 'under_review'
                ? 'Under Review — Final Admin Verification'
                : 'Action Required — Complete KYC'}
            </DynamicText>
            <DynamicText style={[styles.statusDesc, { color: colors.textSecondary }]}>
              {isFullyVerified
                ? 'Your account is verified. You have full access to high-value contracts and escrow payouts.'
                : overallStatus === 'under_review'
                ? 'Our compliance team is verifying your submitted documents. Usually completes in 12-24 hours.'
                : 'Complete Aadhaar and Bank verification below to enable digital contract signing & instant payouts.'}
            </DynamicText>
          </View>
        </View>

        {/* Benefits Card */}
        {!isFullyVerified && (
          <View style={[styles.benefitsCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <DynamicText style={[styles.benefitsTitle, { color: colors.text }]}>🎁 Benefits of Account Verification</DynamicText>
            {[
              '✅ Green Verified Badge on your public profile',
              '💰 Higher daily payout & bank transfer limits',
              '🤝 100% Escrow buyer payment security protection',
              '📋 Instant digital contract generation & signing',
              '🚚 Fast-track pickup priority for logistics delivery',
            ].map((b, i) => (
              <DynamicText key={i} style={[styles.benefitItem, { color: colors.text }]}>
                {b}
              </DynamicText>
            ))}
          </View>
        )}

        {/* Steps List */}
        <DynamicText style={[styles.sectionTitle, { color: colors.text }]}>Verification Checklist</DynamicText>
        {KYC_STEPS.map((step) => {
          const status = getStepStatus(step.id);
          const isDone = status === 'done';
          const isProc = status === 'processing';

          return (
            <View
              key={step.id}
              style={[
                styles.stepCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
                isDone && { borderColor: colors.success + '60' },
              ]}
            >
              <View
                style={[
                  styles.stepIcon,
                  {
                    backgroundColor: isDone
                      ? colors.successLight
                      : isProc
                      ? colors.warningLight
                      : colors.surfaceVariant,
                  },
                ]}
              >
                <Text style={{ fontSize: 24 }}>{isDone ? '✅' : step.icon}</Text>
              </View>

              <View style={{ flex: 1, marginLeft: 14 }}>
                <View style={styles.stepTitleRow}>
                  <DynamicText style={[styles.stepTitle, { color: colors.text }]}>{step.title}</DynamicText>
                  <View
                    style={[
                      styles.stepBadge,
                      {
                        backgroundColor: isDone
                          ? colors.successLight
                          : isProc
                          ? colors.warningLight
                          : colors.surfaceVariant,
                      },
                    ]}
                  >
                    <DynamicText
                      style={[
                        styles.stepBadgeText,
                        {
                          color: isDone
                            ? colors.success
                            : isProc
                            ? colors.warning
                            : colors.textSecondary,
                        },
                      ]}
                    >
                      {isDone ? 'VERIFIED' : isProc ? 'IN REVIEW' : 'PENDING'}
                    </DynamicText>
                  </View>
                </View>

                <DynamicText style={[styles.stepDesc, { color: colors.textSecondary }]}>{step.desc}</DynamicText>

                {/* Direct Action Buttons */}
                {!isDone && step.id === 'aadhaar' && (
                  <TouchableOpacity
                    style={[styles.actionBtn, { backgroundColor: colors.primary }]}
                    onPress={() => setShowAadhaarModal(true)}
                  >
                    <Ionicons name="card-outline" size={16} color="#FFF" />
                    <DynamicText style={styles.actionBtnText}>Verify Aadhaar Now →</DynamicText>
                  </TouchableOpacity>
                )}

                {!isDone && step.id === 'bank' && (
                  <TouchableOpacity
                    style={[styles.actionBtn, { backgroundColor: colors.primary }]}
                    onPress={() => navigation.navigate('BankDetails')}
                  >
                    <Ionicons name="business-outline" size={16} color="#FFF" />
                    <DynamicText style={styles.actionBtnText}>Add Bank & UPI Details →</DynamicText>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          );
        })}

        {/* GST Verification for Buyers */}
        {state.user?.role === 'buyer' && (
          <View style={[styles.gstCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.gstHeaderRow}>
              <View style={[styles.gstIconBg, { backgroundColor: '#E3F2FD' }]}>
                <Text style={{ fontSize: 24 }}>🏢</Text>
              </View>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <DynamicText style={[styles.gstTitle, { color: colors.text }]}>GSTIN Business Verification</DynamicText>
                <DynamicText style={[styles.gstDesc, { color: colors.textSecondary }]}>
                  Required for institutional bulk purchases & tax invoices
                </DynamicText>
              </View>
            </View>

            {kycData?.gstVerified ? (
              <View style={[styles.gstVerifiedBanner, { backgroundColor: colors.successLight }]}>
                <Ionicons name="checkmark-circle" size={18} color={colors.success} />
                <DynamicText style={[styles.gstStatusText, { color: colors.success }]}>
                  GSTIN Verified ({kycData?.gstNumber || 'Active Enterprise'})
                </DynamicText>
              </View>
            ) : (
              <TouchableOpacity
                style={[styles.gstBtn, { backgroundColor: colors.primary }]}
                onPress={() => setShowGSTModal(true)}
              >
                <Ionicons name="business" size={18} color="#FFF" />
                <DynamicText style={styles.gstBtnText}>Verify GST Number</DynamicText>
              </TouchableOpacity>
            )}
          </View>
        )}
      </ScrollView>

      {/* Aadhaar Input Modal */}
      <Modal visible={showAadhaarModal} animationType="slide" presentationStyle="formSheet" onRequestClose={() => setShowAadhaarModal(false)}>
        <View style={[styles.sheetModal, { backgroundColor: colors.background, paddingTop: 24 }]}>
          <DynamicText style={[styles.sheetTitle, { color: colors.text }]}>🪪 Aadhaar e-KYC</DynamicText>
          <DynamicText style={[styles.sheetDesc, { color: colors.textSecondary }]}>
            Enter your 12-digit Aadhaar number. An OTP will be sent to your registered mobile.
          </DynamicText>

          <TextInput
            style={[styles.bigInput, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text }]}
            placeholder="XXXX XXXX XXXX"
            placeholderTextColor={colors.textLight}
            keyboardType="numeric"
            maxLength={12}
            value={aadhaarNum}
            onChangeText={(t) => setAadhaarNum(t.replace(/[^0-9]/g, ''))}
          />

          <TouchableOpacity
            style={[styles.verifyBtn, { backgroundColor: colors.primary }, verifying && { opacity: 0.7 }]}
            onPress={handleAadhaarInitiate}
            disabled={verifying}
          >
            {verifying ? (
              <ActivityIndicator color="#FFF" />
            ) : (
              <>
                <Ionicons name="send" size={18} color="#FFF" />
                <DynamicText style={styles.verifyBtnText}>Send Aadhaar OTP</DynamicText>
              </>
            )}
          </TouchableOpacity>

          <TouchableOpacity style={styles.cancelBtn} onPress={() => setShowAadhaarModal(false)}>
            <DynamicText style={[styles.cancelText, { color: colors.textSecondary }]}>Cancel</DynamicText>
          </TouchableOpacity>
        </View>
      </Modal>

      {/* OTP Modal */}
      <Modal visible={showOtpModal} animationType="slide" presentationStyle="formSheet" onRequestClose={() => setShowOtpModal(false)}>
        <View style={[styles.sheetModal, { backgroundColor: colors.background, paddingTop: 24 }]}>
          <DynamicText style={[styles.sheetTitle, { color: colors.text }]}>📲 Enter Aadhaar OTP</DynamicText>
          <DynamicText style={[styles.sheetDesc, { color: colors.textSecondary }]}>
            Enter the 6-digit OTP code received on your Aadhaar-registered mobile number.
          </DynamicText>

          <TextInput
            style={[styles.bigInput, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text }]}
            placeholder="• • • • • •"
            placeholderTextColor={colors.textLight}
            keyboardType="numeric"
            maxLength={6}
            value={otp}
            onChangeText={setOtp}
          />

          <TouchableOpacity
            style={[styles.verifyBtn, { backgroundColor: colors.primary }, verifying && { opacity: 0.7 }]}
            onPress={handleAadhaarComplete}
            disabled={verifying}
          >
            {verifying ? (
              <ActivityIndicator color="#FFF" />
            ) : (
              <>
                <Ionicons name="checkmark-circle" size={18} color="#FFF" />
                <DynamicText style={styles.verifyBtnText}>Complete Verification</DynamicText>
              </>
            )}
          </TouchableOpacity>

          <TouchableOpacity style={styles.cancelBtn} onPress={() => setShowOtpModal(false)}>
            <DynamicText style={[styles.cancelText, { color: colors.textSecondary }]}>Cancel</DynamicText>
          </TouchableOpacity>
        </View>
      </Modal>

      {/* GST Modal */}
      <Modal visible={showGSTModal} animationType="slide" presentationStyle="formSheet" onRequestClose={() => setShowGSTModal(false)}>
        <View style={[styles.sheetModal, { backgroundColor: colors.background, paddingTop: 24 }]}>
          <DynamicText style={[styles.sheetTitle, { color: colors.text }]}>🏢 GSTIN Business Check</DynamicText>
          <DynamicText style={[styles.sheetDesc, { color: colors.textSecondary }]}>
            Enter your 15-character GSTIN identification number.
          </DynamicText>

          <TextInput
            style={[styles.bigInput, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text, fontSize: 18, letterSpacing: 2 }]}
            placeholder="27AABCU9603R1ZX"
            placeholderTextColor={colors.textLight}
            autoCapitalize="characters"
            maxLength={15}
            value={gstNum}
            onChangeText={setGstNum}
          />

          <TouchableOpacity
            style={[styles.verifyBtn, { backgroundColor: colors.primary }, gstVerifying && { opacity: 0.7 }]}
            onPress={handleGSTVerify}
            disabled={gstVerifying}
          >
            {gstVerifying ? (
              <ActivityIndicator color="#FFF" />
            ) : (
              <>
                <Ionicons name="business" size={18} color="#FFF" />
                <DynamicText style={styles.verifyBtnText}>Verify GST Number</DynamicText>
              </>
            )}
          </TouchableOpacity>

          <TouchableOpacity style={styles.cancelBtn} onPress={() => setShowGSTModal(false)}>
            <DynamicText style={[styles.cancelText, { color: colors.textSecondary }]}>Cancel</DynamicText>
          </TouchableOpacity>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { fontSize: 14, marginTop: 12, fontWeight: '600' },
  header: {
    paddingHorizontal: 16,
    paddingBottom: 20,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    ...Shadows.md,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 },
  backBtn: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: 22, fontWeight: '900', color: '#FFF' },
  headerSub: { fontSize: 13, color: 'rgba(255,255,255,0.85)', fontWeight: '500' },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.25)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 14,
  },
  verifiedBadgeText: { fontSize: 11, fontWeight: '900', color: '#FFF' },
  progressCard: {
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
  },
  progressTitle: { fontSize: 12, color: 'rgba(255,255,255,0.9)', fontWeight: '700' },
  progressPctText: { fontSize: 12, color: '#FFF', fontWeight: '900' },
  progressTrack: { height: 8, backgroundColor: 'rgba(0,0,0,0.2)', borderRadius: 4, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: '#4CAF50', borderRadius: 4 },
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 16,
    borderRadius: 18,
    borderWidth: 1.5,
    marginTop: 14,
    marginBottom: 16,
    ...Shadows.sm,
  },
  statusTitle: { fontSize: 16, fontWeight: '900', marginBottom: 4 },
  statusDesc: { fontSize: 13, lineHeight: 18 },
  benefitsCard: { borderRadius: 18, padding: 16, marginBottom: 18, borderWidth: 1, ...Shadows.sm },
  benefitsTitle: { fontSize: 15, fontWeight: '800', marginBottom: 10 },
  benefitItem: { fontSize: 13, paddingVertical: 4, lineHeight: 20 },
  sectionTitle: { fontSize: 16, fontWeight: '800', marginBottom: 12 },
  stepCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderRadius: 18,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    ...Shadows.sm,
  },
  stepIcon: { width: 48, height: 48, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
  stepTitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginBottom: 4 },
  stepTitle: { fontSize: 15, fontWeight: '800', flex: 1 },
  stepBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  stepBadgeText: { fontSize: 10, fontWeight: '800' },
  stepDesc: { fontSize: 12, lineHeight: 18 },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    marginTop: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    ...Shadows.sm,
  },
  actionBtnText: { color: '#FFF', fontSize: 12, fontWeight: '800' },
  gstCard: { borderRadius: 18, padding: 16, marginTop: 6, borderWidth: 1, ...Shadows.sm },
  gstHeaderRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  gstIconBg: { width: 44, height: 44, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
  gstTitle: { fontSize: 15, fontWeight: '800' },
  gstDesc: { fontSize: 12, marginTop: 2 },
  gstVerifiedBanner: { flexDirection: 'row', alignItems: 'center', gap: 6, padding: 10, borderRadius: 10 },
  gstStatusText: { fontSize: 13, fontWeight: '800' },
  gstBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 12,
    alignSelf: 'flex-start',
    ...Shadows.sm,
  },
  gstBtnText: { color: '#FFF', fontWeight: '800', fontSize: 14 },
  sheetModal: { flex: 1, padding: 24 },
  sheetTitle: { fontSize: 22, fontWeight: '900', marginBottom: 6 },
  sheetDesc: { fontSize: 13, lineHeight: 18, marginBottom: 24 },
  bigInput: {
    borderRadius: 16,
    padding: 16,
    fontSize: 22,
    letterSpacing: 4,
    borderWidth: 1,
    marginBottom: 20,
    textAlign: 'center',
    fontWeight: '800',
  },
  verifyBtn: {
    height: 54,
    borderRadius: 16,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    ...Shadows.md,
  },
  verifyBtnText: { color: '#FFF', fontSize: 16, fontWeight: '800' },
  cancelBtn: { alignItems: 'center', marginTop: 16, paddingVertical: 10 },
  cancelText: { fontSize: 14, fontWeight: '600' },
});
