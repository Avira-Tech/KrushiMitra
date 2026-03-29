import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  TextInput,
  Modal,
  Dimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { Shadows, Spacing, BorderRadius } from '../../constants/theme';
import { useApp } from '../../store/AppContext';
import api from '../../services/api';
import { DynamicText } from '../../components/shared/DynamicText';
import { ScreenWrapper } from '../../components/shared/ScreenWrapper';

const { width } = Dimensions.get('window');

export default function JobDetailsScreen({ navigation, route }: any) {
  const insets = useSafeAreaInsets();
  const { state, getColors } = useApp();
  const colors = getColors();
  const { job } = route.params;
  const [loading, setLoading] = useState(false);
  const [myTrucks, setMyTrucks] = useState<any[]>([]);
  const [selectedTruck, setSelectedTruck] = useState<string | null>(null);
  const [otpModalVisible, setOtpModalVisible] = useState(false);
  const [otpType, setOtpType] = useState<'pickup' | 'delivery'>('pickup');
  const [otpValue, setOtpValue] = useState('');
  const [resendingOtp, setResendingOtp] = useState(false);

  useEffect(() => {
    const fetchTrucks = async () => {
      const res = await api.getMyTrucks();
      if (res.success) {
        setMyTrucks(res.data.filter((t: any) => t.isApproved && t.status === 'available'));
      }
    };
    fetchTrucks();
  }, []);

  const handleAcceptJob = async () => {
    if (!selectedTruck) {
      Alert.alert('Select Truck', 'Please select a truck to accept this job.');
      return;
    }

    try {
      setLoading(true);
      const res = await api.acceptJob({ contractId: job._id, truckId: selectedTruck });
      if (res.success) {
        Alert.alert('Success', 'Job accepted! You can now proceed to pickup.');
        navigation.goBack();
      } else {
        Alert.alert('Error', res.message || 'Failed to accept job');
      }
    } catch (err) {
      Alert.alert('Error', 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (otpValue.length < 6) return;

    try {
      setLoading(true);
      const method = otpType === 'pickup' ? api.verifyPickup : api.verifyDelivery;
      const res = await method({ contractId: job._id, otp: otpValue });

      if (res.success) {
        Alert.alert(
          'Success',
          `${otpType.charAt(0).toUpperCase() + otpType.slice(1)} verified successfully!`,
        );
        setOtpModalVisible(false);
        setOtpValue('');
        navigation.goBack();
      } else {
        Alert.alert('Error', res.message || 'Invalid OTP');
      }
    } catch (err) {
      Alert.alert('Error', 'Verification failed');
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    setResendingOtp(true);
    try {
      const res = await api.resendOtp({ contractId: job._id, type: otpType });
      if (res.success) {
        Alert.alert('✅ Sent', res.message || 'OTP has been resent successfully.');
      } else {
        Alert.alert('Error', res.message || 'Failed to resend OTP');
      }
    } catch (err: any) {
      Alert.alert('Error', 'Failed to resend OTP');
    } finally {
      setResendingOtp(false);
    }
  };

  const status = job.delivery?.status || job.transport?.status;

  return (
    <ScreenWrapper backgroundColor={colors.background} headerTransparent scrollable={false}>
      <LinearGradient
        colors={[colors.primaryDark, colors.primary]}
        style={[styles.header, { paddingTop: insets.top + 10 }]}
      >
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color="#FFF" />
        </TouchableOpacity>
        <DynamicText style={styles.headerTitle}>Transport Details</DynamicText>
        <View style={{ width: 44 }} />
      </LinearGradient>

      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 40 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Status Badge Section */}
        <View style={styles.statusSection}>
          <View style={[styles.statusBadge, { backgroundColor: colors.primary + '15' }]}>
            <View style={[styles.pulseDot, { backgroundColor: colors.primary }]} />
            <DynamicText style={[styles.statusText, { color: colors.primary }]}>
              {status.toUpperCase().replace('_', ' ')}
            </DynamicText>
          </View>
        </View>

        {/* Crop Info Card */}
        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <View style={styles.cropRow}>
            <View style={[styles.cropIconContainer, { backgroundColor: colors.primary + '10' }]}>
              <Ionicons name="leaf-outline" size={28} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <DynamicText style={[styles.cropName, { color: colors.text }]}>
                {job.cropName || job.crop?.name}
              </DynamicText>
              <DynamicText style={[styles.quantity, { color: colors.textSecondary }]}>
                {job.quantity || job.terms?.quantity} kg • {job.crop?.category || 'Category'}
              </DynamicText>
            </View>
            <View style={styles.earningContainer}>
              <DynamicText style={[styles.earningLabel, { color: colors.textSecondary }]}>
                Estimated Pay
              </DynamicText>
              <DynamicText style={[styles.earningValue, { color: colors.success }]}>
                ₹{job.transport?.estimatedCost || job.logisticsFee || 0}
              </DynamicText>
            </View>
          </View>

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Ionicons name="map-outline" size={18} color={colors.textLight} />
              <DynamicText style={[styles.statValue, { color: colors.text }]}>
                {job.transport?.distanceKm} km
              </DynamicText>
              <DynamicText style={[styles.statLabel, { color: colors.textSecondary }]}>
                Distance
              </DynamicText>
            </View>
            <View style={[styles.verticalDivider, { backgroundColor: colors.border }]} />
            <View style={styles.statItem}>
              <Ionicons name="calendar-outline" size={18} color={colors.textLight} />
              <DynamicText style={[styles.statValue, { color: colors.text }]}>Today</DynamicText>
              <DynamicText style={[styles.statLabel, { color: colors.textSecondary }]}>
                Schedule
              </DynamicText>
            </View>
          </View>
        </View>

        {/* Locations Section */}
        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <DynamicText style={[styles.sectionTitle, { color: colors.text }]}>
            Route Information
          </DynamicText>

          {/* Pickup */}
          <View style={styles.routeItem}>
            <View style={styles.routeIconColumn}>
              <View style={[styles.dot, { backgroundColor: colors.primary }]} />
              <View style={[styles.routeLine, { backgroundColor: colors.border }]} />
            </View>
            <View style={styles.routeInfo}>
              <DynamicText style={[styles.routeLabel, { color: colors.textSecondary }]}>
                PICKUP FROM
              </DynamicText>
              <DynamicText style={[styles.personName, { color: colors.text }]}>
                {job.farmerName || job.farmer?.name}
              </DynamicText>
              <DynamicText style={[styles.addressText, { color: colors.textSecondary }]}>
                {job.farmer?.location?.address || 'Pickup address'}
              </DynamicText>
            </View>
          </View>

          {/* Delivery */}
          <View style={styles.routeItem}>
            <View style={styles.routeIconColumn}>
              <View style={[styles.dot, { backgroundColor: colors.accent }]} />
            </View>
            <View style={styles.routeInfo}>
              <DynamicText style={[styles.routeLabel, { color: colors.textSecondary }]}>
                DELIVER TO
              </DynamicText>
              <DynamicText style={[styles.personName, { color: colors.text }]}>
                {job.buyerName || job.buyer?.name}
              </DynamicText>
              <DynamicText style={[styles.addressText, { color: colors.textSecondary }]}>
                {job.deliveryAddress || job.terms?.deliveryAddress || 'Delivery address'}
              </DynamicText>
            </View>
          </View>
        </View>

        {/* Actions / Truck Selection */}
        {status === 'pending' || status === 'requested' ? (
          <View style={[styles.card, { backgroundColor: colors.surface }]}>
            <DynamicText style={[styles.sectionTitle, { color: colors.text }]}>
              Assign Vehicle
            </DynamicText>
            {myTrucks.length > 0 ? (
              myTrucks.map((truck) => (
                <TouchableOpacity
                  key={truck._id}
                  style={[
                    styles.truckItem,
                    { borderColor: colors.border },
                    selectedTruck === truck._id && {
                      borderColor: colors.primary,
                      backgroundColor: colors.primary + '05',
                    },
                  ]}
                  onPress={() => setSelectedTruck(truck._id)}
                >
                  <View
                    style={[
                      styles.truckIcon,
                      {
                        backgroundColor:
                          selectedTruck === truck._id ? colors.primary : colors.textLight + '20',
                      },
                    ]}
                  >
                    <Ionicons
                      name="bus"
                      size={20}
                      color={selectedTruck === truck._id ? '#FFF' : colors.textLight}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <DynamicText style={[styles.truckPlate, { color: colors.text }]}>
                      {truck.plateNumber}
                    </DynamicText>
                    <DynamicText style={[styles.truckType, { color: colors.textSecondary }]}>
                      {truck.vehicleType} • {truck.capacityKg} kg
                    </DynamicText>
                  </View>
                  <Ionicons
                    name={selectedTruck === truck._id ? 'checkmark-circle' : 'ellipse-outline'}
                    size={24}
                    color={selectedTruck === truck._id ? colors.primary : colors.border}
                  />
                </TouchableOpacity>
              ))
            ) : (
              <View style={[styles.emptyBox, { backgroundColor: colors.error + '05' }]}>
                <Ionicons name="alert-circle" size={24} color={colors.error} />
                <DynamicText style={[styles.emptyText, { color: colors.error }]}>
                  No verified trucks available.
                </DynamicText>
              </View>
            )}

            <TouchableOpacity
              style={[
                styles.primaryBtn,
                { backgroundColor: colors.primary },
                (!selectedTruck || loading) && { opacity: 0.6 },
              ]}
              onPress={handleAcceptJob}
              disabled={!selectedTruck || loading}
            >
              {loading ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <>
                  <DynamicText style={styles.primaryBtnText}>Accept Transport Job</DynamicText>
                  <Ionicons name="arrow-forward" size={20} color="#FFF" />
                </>
              )}
            </TouchableOpacity>
          </View>
        ) : (
          <View style={[styles.card, { backgroundColor: colors.surface, alignItems: 'center' }]}>
            <DynamicText style={[styles.sectionTitle, { color: colors.text, marginBottom: 20 }]}>
              Job Actions
            </DynamicText>

            {status === 'scheduled' || status === 'confirmed' ? (
              <TouchableOpacity
                style={[styles.primaryBtn, { backgroundColor: colors.primary, width: '100%' }]}
                onPress={() => {
                  setOtpType('pickup');
                  setOtpModalVisible(true);
                }}
              >
                <Ionicons name="qr-code-outline" size={22} color="#FFF" />
                <DynamicText style={styles.primaryBtnText}>Verify Pickup OTP</DynamicText>
              </TouchableOpacity>
            ) : status === 'picked_up' ? (
              <TouchableOpacity
                style={[styles.primaryBtn, { backgroundColor: colors.accent, width: '100%' }]}
                onPress={() => {
                  setOtpType('delivery');
                  setOtpModalVisible(true);
                }}
              >
                <Ionicons name="checkmark-done" size={22} color="#FFF" />
                <DynamicText style={styles.primaryBtnText}>Verify Delivery OTP</DynamicText>
              </TouchableOpacity>
            ) : (
              <View style={[styles.statusInfoBox, { backgroundColor: colors.success + '10' }]}>
                <Ionicons name="checkmark-circle" size={24} color={colors.success} />
                <DynamicText style={[styles.statusInfoText, { color: colors.success }]}>
                  This job is completed.
                </DynamicText>
              </View>
            )}
          </View>
        )}
      </ScrollView>

      <Modal visible={otpModalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
            <View style={[styles.modalIcon, { backgroundColor: colors.primary + '15' }]}>
              <Ionicons name="shield-checkmark" size={32} color={colors.primary} />
            </View>
            <DynamicText style={[styles.modalTitle, { color: colors.text }]}>
              Verification Required
            </DynamicText>
            <DynamicText style={[styles.modalSub, { color: colors.textSecondary }]}>
              Enter the 6-digit OTP provided by the {otpType === 'pickup' ? 'Farmer' : 'Buyer'}.
            </DynamicText>

            <TextInput
              style={[
                styles.otpInput,
                {
                  backgroundColor: colors.border + '33',
                  color: colors.text,
                  borderColor: colors.primary,
                },
              ]}
              placeholder="000000"
              placeholderTextColor={colors.textLight}
              keyboardType="number-pad"
              maxLength={6}
              value={otpValue}
              onChangeText={setOtpValue}
              autoFocus
            />

            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setOtpModalVisible(false)}>
                <DynamicText style={[styles.cancelBtnText, { color: colors.textSecondary }]}>
                  Cancel
                </DynamicText>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.confirmBtn,
                  { backgroundColor: colors.primary },
                  otpValue.length < 6 && { opacity: 0.5 },
                ]}
                onPress={handleVerifyOtp}
                disabled={otpValue.length < 6 || loading}
              >
                {loading ? (
                  <ActivityIndicator color="#FFF" />
                ) : (
                  <DynamicText style={styles.confirmBtnText}>Verify OTP</DynamicText>
                )}
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={[styles.resendBtn, resendingOtp && { opacity: 0.7 }]}
              onPress={handleResendOtp}
              disabled={resendingOtp}
            >
              {resendingOtp ? (
                <ActivityIndicator color={colors.primary} size="small" />
              ) : (
                <DynamicText style={[styles.resendBtnText, { color: colors.primary }]}>
                  Resend OTP to {otpType === 'pickup' ? 'Farmer' : 'Buyer'}
                </DynamicText>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 20,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
    ...Shadows.md,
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
  },
  scrollContent: {
    padding: 20,
  },
  statusSection: {
    alignItems: 'center',
    marginBottom: 20,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 8,
  },
  pulseDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1,
  },
  card: {
    borderRadius: 28,
    padding: 20,
    marginBottom: 20,
    ...Shadows.md,
  },
  cropRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  cropIconContainer: {
    width: 56,
    height: 56,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cropName: {
    fontSize: 20,
    fontWeight: '900',
  },
  quantity: {
    fontSize: 14,
    fontWeight: '600',
    marginTop: 2,
  },
  earningContainer: {
    alignItems: 'flex-end',
  },
  earningLabel: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  earningValue: {
    fontSize: 18,
    fontWeight: '900',
  },
  divider: {
    height: 1,
    marginVertical: 20,
    opacity: 0.5,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  statItem: {
    alignItems: 'center',
    gap: 4,
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '700',
  },
  statValue: {
    fontSize: 18,
    fontWeight: '900',
  },
  verticalDivider: {
    width: 1,
    height: 30,
    opacity: 0.3,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    marginBottom: 20,
  },
  routeItem: {
    flexDirection: 'row',
    gap: 16,
  },
  routeIconColumn: {
    alignItems: 'center',
    width: 20,
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginTop: 4,
  },
  routeLine: {
    width: 2,
    flex: 1,
    marginVertical: 4,
  },
  routeInfo: {
    flex: 1,
    paddingBottom: 24,
  },
  routeLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  personName: {
    fontSize: 16,
    fontWeight: '800',
  },
  addressText: {
    fontSize: 14,
    fontWeight: '500',
    lineHeight: 20,
    marginTop: 2,
  },
  truckItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    padding: 16,
    borderRadius: 20,
    borderWidth: 1.5,
    marginBottom: 12,
  },
  truckIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  truckPlate: {
    fontSize: 16,
    fontWeight: '800',
  },
  truckType: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  emptyBox: {
    padding: 20,
    borderRadius: 16,
    alignItems: 'center',
    gap: 8,
    marginBottom: 20,
  },
  emptyText: {
    fontSize: 14,
    fontWeight: '700',
  },
  primaryBtn: {
    borderRadius: 20,
    paddingVertical: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginTop: 10,
    ...Shadows.md,
  },
  primaryBtnText: {
    fontSize: 16,
    fontWeight: '900',
    color: '#FFF',
  },
  statusInfoBox: {
    padding: 20,
    borderRadius: 20,
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  statusInfoText: {
    fontSize: 15,
    fontWeight: '800',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    padding: 24,
  },
  modalContent: {
    borderRadius: 32,
    padding: 28,
    alignItems: 'center',
    ...Shadows.lg,
  },
  modalIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: '900',
    marginBottom: 10,
  },
  modalSub: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 28,
    lineHeight: 20,
    paddingHorizontal: 10,
  },
  otpInput: {
    borderRadius: 16,
    padding: 16,
    width: '100%',
    fontSize: 32,
    fontWeight: '900',
    textAlign: 'center',
    letterSpacing: 12,
    borderWidth: 1,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 16,
    marginTop: 32,
    width: '100%',
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 16,
    alignItems: 'center',
  },
  cancelBtnText: {
    fontWeight: '800',
    fontSize: 15,
  },
  confirmBtn: {
    flex: 2,
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: 'center',
    ...Shadows.sm,
  },
  confirmBtnText: {
    fontWeight: '900',
    color: '#FFF',
    fontSize: 16,
  },
  resendBtn: {
    marginTop: 24,
    padding: 10,
  },
  resendBtnText: {
    fontWeight: '800',
    fontSize: 14,
    textDecorationLine: 'underline',
  },
});
