import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Animated,
  Dimensions,
  Platform,
  Alert,
  ActivityIndicator,
  Modal,
  TextInput,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from 'react-native-maps';
import { Colors, FontSize, Spacing, BorderRadius, Shadows } from '../../constants/theme';
import { useApp } from '../../store/AppContext';
import api from '../../services/api';
import { LocationService } from '../../services/LocationService';
import { DynamicText } from '../../components/shared/DynamicText';
import { ScreenWrapper } from '../../components/shared/ScreenWrapper';

const { width } = Dimensions.get('window');

const STAGES = [
  {
    key: 'pending',
    label: 'Order Confirmed',
    icon: 'receipt',
    desc: 'Secure escrow payment received',
  },
  {
    key: 'scheduled',
    label: 'Truck Assigned',
    icon: 'calendar',
    desc: 'Porter logistics partner assigned',
  },
  { key: 'picked_up', label: 'Produce Loaded', icon: 'cube', desc: 'Crop inspected and loaded' },
  {
    key: 'in_transit',
    label: 'On the Way',
    icon: 'navigate',
    desc: 'Mini-truck is currently en route',
  },
  {
    key: 'delivered',
    label: 'Arrival',
    icon: 'checkmark-circle',
    desc: 'Delivered to your warehouse',
  },
];

export default function TrackDeliveryScreen({ navigation, route }: any) {
  const insets = useSafeAreaInsets();
  const { state, dispatch, getColors } = useApp();
  const colors = getColors();
  const isDark = colors.isDark;
  const isAdmin = state.user?.role === 'admin';
  const isFarmer = state.user?.role === 'farmer';
  const isBuyer = state.user?.role === 'buyer';

  // Normalizing contract data
  const contract = route?.params?.contract || state.contracts[0];

  const pulseAnim = useRef(new Animated.Value(1)).current;
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [vehicleLocation, setVehicleLocation] = useState<any>(null);
  const [otpModalVisible, setOtpModalVisible] = useState(false);
  const [otpValue, setOtpValue] = useState('');
  const [otpType, setOtpType] = useState<'pickup' | 'delivery'>('pickup');
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [resendingOtp, setResendingOtp] = useState(false);
  const [ratingModalVisible, setRatingModalVisible] = useState(false);
  const [userRating, setUserRating] = useState(0);
  const [ratingComment, setRatingComment] = useState('');
  const [submittingRating, setSubmittingRating] = useState(false);

  if (!contract) {
    return (
      <View style={[styles.emptyContainer, { backgroundColor: colors.background }]}>
        <Ionicons name="bus-outline" size={80} color={colors.primary + '30'} />
        <DynamicText style={[styles.emptyTitle, { color: colors.text }]}>
          No Active Tracking
        </DynamicText>
        <TouchableOpacity
          style={[styles.emptyBtn, { backgroundColor: colors.primary }]}
          onPress={() => navigation.goBack()}
        >
          <DynamicText style={[styles.emptyBtnText, { color: Colors.white }]}>Go Back</DynamicText>
        </TouchableOpacity>
      </View>
    );
  }

  const farmerCoords = contract?.farmer?.location?.coordinates || [72.5714, 23.0225];
  const buyerCoords = contract?.delivery?.buyerLocation?.coordinates ||
    contract?.buyer?.location?.coordinates || [72.8777, 19.076];

  const isValidCoords = (coords: any) =>
    Array.isArray(coords) && coords.length >= 2 && !isNaN(coords[0]) && !isNaN(coords[1]);

  const fLat = isValidCoords(farmerCoords) ? farmerCoords[1] : 23.0225;
  const fLng = isValidCoords(farmerCoords) ? farmerCoords[0] : 72.5714;
  const bLat = isValidCoords(buyerCoords) ? buyerCoords[1] : 19.076;
  const bLng = isValidCoords(buyerCoords) ? buyerCoords[0] : 72.8777;
  const currentStatus = contract?.deliveryStatus || 'in_transit';
  const currentIdx = STAGES.findIndex((s) => s.key === currentStatus);

  useEffect(() => {
    if (state.user?.role === 'logistics' && currentStatus === 'in_transit') {
      LocationService.requestPermissions().then((granted) => {
        if (granted) LocationService.startTracking(contract._id || contract.id);
      });
    }
    return () => {
      if (state.user?.role === 'logistics') LocationService.stopTracking();
    };
  }, [currentStatus]);

  useEffect(() => {
    // If real coordinates exist in the contract transport data, use them
    if (contract.transport?.currentLocation) {
      setVehicleLocation({
        latitude: contract.transport.currentLocation.lat,
        longitude: contract.transport.currentLocation.lng,
      });
      return;
    }

    // Fallback: Mocking vehicle movement from Farmer to Buyer
    let progress = 0;
    const interval = setInterval(() => {
      progress += 0.01;
      if (progress > 1) progress = 1;

      const lat = fLat + (bLat - fLat) * progress;
      const lng = fLng + (bLng - fLng) * progress;

      setVehicleLocation({ latitude: lat, longitude: lng });

      if (progress === 1) clearInterval(interval);
    }, 5000);

    return () => clearInterval(interval);
  }, [fLat, fLng, bLat, bLng, contract.transport?.currentLocation]);

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.2, duration: 1000, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 1000, useNativeDriver: true }),
      ]),
    ).start();
  }, []);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const res = await api.getContractById(contract._id || contract.id);
      if (res.success) {
        dispatch({ type: 'UPDATE_CONTRACT', payload: res.data });
      }
    } catch (err) {
      console.error('Refresh error:', err);
    } finally {
      setRefreshing(false);
    }
  };

  const handleVerifyOTP = async (type: 'pickup' | 'delivery') => {
    setOtpType(type);
    setOtpModalVisible(true);
  };

  const submitOtp = async () => {
    if (!otpValue || otpValue.length !== 6) {
      Alert.alert('Error', 'Please enter a valid 6-digit OTP');
      return;
    }
    setVerifyingOtp(true);
    try {
      const res =
        otpType === 'pickup'
          ? await api.verifyPickup({ contractId: contract._id || contract.id, otp: otpValue })
          : await api.verifyDelivery({ contractId: contract._id || contract.id, otp: otpValue });

      if (res.success) {
        Alert.alert(
          '✅ Success',
          `${otpType.charAt(0).toUpperCase() + otpType.slice(1)} verified!`,
        );
        setOtpModalVisible(false);
        setOtpValue('');
        navigation.goBack();
      } else {
        Alert.alert('Error', res.message || 'Invalid OTP');
      }
    } catch (e) {
      Alert.alert('Error', 'Verification failed');
    } finally {
      setVerifyingOtp(false);
    }
  };

  const handleResendOtp = async () => {
    setResendingOtp(true);
    try {
      const res = await api.resendOtp({ contractId: contract._id || contract.id, type: otpType });
      if (res.success) {
        Alert.alert('✅ Sent', res.message || 'OTP has been resent successfully.');
      } else {
        Alert.alert('Error', res.message || 'Failed to resend OTP');
      }
    } catch (err: any) {
      Alert.alert('Error', api.handleError(err).message);
    } finally {
      setResendingOtp(false);
    }
  };

  const handleConfirmDelivery = () => {
    if (state.user?.role === 'logistics') {
      if (currentStatus === 'delivered') {
        navigation.goBack();
        return;
      }
      if (currentStatus === 'scheduled' || currentStatus === 'pending') {
        handleVerifyOTP('pickup');
      } else if (currentStatus === 'picked_up' || currentStatus === 'in_transit') {
        handleVerifyOTP('delivery');
      }
      return;
    }

    Alert.alert(
      isAdmin ? 'Admin Override: Confirm Delivery' : 'Verify Goods',
      isAdmin
        ? 'As an administrator, you are bypassing buyer confirmation. Funds will be released to the farmer immediately.'
        : 'By confirming, you agree that the produce has arrived in expected condition and funds will be released to the farmer.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: isAdmin ? 'Confirm & Release' : 'Verify & Release',
          onPress: async () => {
            setLoading(true);
            try {
              const contractId = contract._id || contract.id;
              const res = await api.releasePayment(contractId);

              if (res.success) {
                dispatch({
                  type: 'UPDATE_CONTRACT',
                  payload: {
                    ...contract,
                    deliveryStatus: 'delivered',
                    paymentStatus: 'released',
                    status: 'completed',
                  },
                });
                Alert.alert('Success', 'Delivery verified. Escrow funds released.');
                navigation.navigate(isBuyer ? 'OrderHistory' : isFarmer ? 'Contracts' : 'Home');
              } else {
                Alert.alert('Payment Error', res.message || 'Failed to release payment.');
              }
            } catch (err: any) {
              Alert.alert('Error', api.handleError(err).message);
            } finally {
              setLoading(false);
            }
          },
        },
      ],
    );
  };

  const handleRateShipment = () => {
    setRatingModalVisible(true);
  };

  const submitRating = async () => {
    if (userRating === 0) {
      Alert.alert('Selection Required', 'Please select a star rating before submitting.');
      return;
    }
    setSubmittingRating(true);
    try {
      const transportPartner = contract.transport?.logisticsPartner;
      const farmerId = contract.farmer?._id || contract.farmer;
      const buyerId = contract.buyer?._id || contract.buyer;

      const revieweeId =
        (typeof transportPartner === 'object'
          ? transportPartner?._id || transportPartner?.id
          : transportPartner) ||
        contract.transport?.driverId ||
        contract.logisticsPartnerId ||
        (state.user?.role === 'buyer' ? farmerId : buyerId);

      if (!revieweeId) {
        Alert.alert(
          'Error',
          'Could not identify the party to review. Please ensure the shipment is fully confirmed.',
        );
        setSubmittingRating(false);
        return;
      }

      const res = await api.rateTransport({
        contractId: contract._id || contract.id,
        rating: userRating,
        comment: ratingComment,
        revieweeId: revieweeId,
      });

      if (res.success) {
        Alert.alert('✅ Thank You!', 'Your feedback helps us improve our logistics network.');
        setRatingModalVisible(false);
        setUserRating(0);
        setRatingComment('');
        // Optionally update contract state if needed
      } else {
        Alert.alert('Error', res.message || 'Failed to submit rating');
      }
    } catch (err: any) {
      Alert.alert('Error', api.handleError(err).message);
    } finally {
      setSubmittingRating(false);
    }
  };

  return (
    <>
      <ScreenWrapper
        backgroundColor={colors.background}
        scrollable={false}
        headerTransparent
        footer={
          <View
            style={[
              styles.footer,
              {
                backgroundColor: colors.surface,
                borderTopColor: colors.border,
                paddingBottom: Math.max(12, insets.bottom),
              },
            ]}
          >
            {currentStatus === 'delivered' && state.user?.role !== 'logistics' ? (
              <TouchableOpacity
                style={[styles.rateBtn, { backgroundColor: colors.secondary }]}
                activeOpacity={0.8}
                onPress={handleRateShipment}
              >
                <Ionicons name="star" size={20} color={Colors.white} />
                <DynamicText style={[styles.actionText, { color: Colors.white }]}>
                  Rate Shipment Experience
                </DynamicText>
              </TouchableOpacity>
            ) : (
              <View style={styles.footerContent}>
                <TouchableOpacity
                  style={[
                    styles.mainActionBtn,
                    { backgroundColor: colors.primary },
                    loading && { opacity: 0.7 },
                    isFarmer &&
                      currentStatus !== 'delivered' && {
                        backgroundColor: colors.textLight,
                        opacity: 0.8,
                      },
                  ]}
                  onPress={handleConfirmDelivery}
                  disabled={loading || (isFarmer && currentStatus !== 'delivered')}
                >
                  {loading ? (
                    <ActivityIndicator color={Colors.white} />
                  ) : (
                    <>
                      <Ionicons
                        name={
                          currentStatus === 'delivered' ? 'checkmark-circle' : 'shield-checkmark'
                        }
                        size={20}
                        color={Colors.white}
                      />
                      <DynamicText style={[styles.actionText, { color: Colors.white }]}>
                        {state.user?.role === 'logistics'
                          ? currentStatus === 'delivered'
                            ? 'Job Completed'
                            : currentStatus === 'picked_up' || currentStatus === 'in_transit'
                              ? 'Verify Arrival (OTP)'
                              : 'Verify Pickup (OTP)'
                          : isFarmer
                            ? currentStatus === 'delivered'
                              ? 'Transaction Finished'
                              : 'Waiting for Buyer'
                            : isAdmin
                              ? 'Admin Release'
                              : 'Verify & Confirm Arrival'}
                      </DynamicText>
                    </>
                  )}
                </TouchableOpacity>
                <DynamicText style={[styles.escrowNote, { color: colors.textLight }]}>
                  {currentStatus === 'delivered'
                    ? 'Shipment completed successfully.'
                    : isFarmer
                      ? 'Farmer cannot release funds. Awaiting buyer confirmation.'
                      : 'Verification triggers automated payment release.'}
                </DynamicText>
              </View>
            )}
          </View>
        }
      >
        {/* Dynamic Persona Header */}
        <LinearGradient
          colors={
            currentStatus === 'delivered'
              ? [colors.success, colors.primary, colors.success]
              : [colors.primaryDark, colors.primary, '#1976D2']
          }
          style={[styles.header, { paddingTop: (insets?.top || 0) + 12 }]}
        >
          <View style={styles.headerRow}>
            <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backCircle}>
              <Ionicons name="arrow-back" size={24} color={Colors.white} />
            </TouchableOpacity>
            <View style={{ alignItems: 'center' }}>
              <DynamicText style={styles.headerTitle}>Live Logistics</DynamicText>
              <DynamicText style={styles.headerSubtitle}>Porter Tracking Integrated</DynamicText>
            </View>
            <TouchableOpacity onPress={handleRefresh} style={styles.backCircle}>
              <Ionicons name={refreshing ? 'sync' : 'refresh'} size={22} color={Colors.white} />
            </TouchableOpacity>
          </View>

          <View style={styles.statusInfoRow}>
            <View style={styles.liveIndicator}>
              <Animated.View
                style={[
                  styles.pulseDot,
                  { transform: [{ scale: pulseAnim }], backgroundColor: colors.success },
                ]}
              />
              <DynamicText style={[styles.liveLabel, { color: Colors.white }]}>
                {currentStatus === 'delivered' ? 'COMPLETED' : 'EN ROUTE'}
              </DynamicText>
            </View>
            <View style={styles.idBadge}>
              <DynamicText style={[styles.idBadgeText, { color: 'rgba(255,255,255,0.8)' }]}>
                Porter ID: {contract.trackingId || 'PR-2026-881'}
              </DynamicText>
            </View>
          </View>
        </LinearGradient>

        {/* Real-time Map Section */}
        <View style={styles.mapContainer}>
          <MapView
            provider={PROVIDER_GOOGLE}
            style={styles.map}
            initialRegion={{
              latitude: (fLat + bLat) / 2,
              longitude: (fLng + bLng) / 2,
              latitudeDelta: Math.abs(fLat - bLat) * 1.5,
              longitudeDelta: Math.abs(fLng - bLng) * 1.5,
            }}
          >
            <Marker
              coordinate={{ latitude: fLat, longitude: fLng }}
              title="Pickup (Farmer)"
              pinColor={Colors.success}
            />
            <Marker
              coordinate={{ latitude: bLat, longitude: bLng }}
              title="Drop-off (Buyer)"
              pinColor={Colors.error}
            />
            {vehicleLocation && (
              <Marker coordinate={vehicleLocation}>
                <View style={styles.vehicleMarker}>
                  <Ionicons name="bus" size={24} color={Colors.white} />
                </View>
              </Marker>
            )}
            <Polyline
              coordinates={[
                { latitude: fLat, longitude: fLng },
                { latitude: bLat, longitude: bLng },
              ]}
              strokeColor={colors.primary}
              strokeWidth={3}
              lineDashPattern={[5, 5]}
            />
          </MapView>
          <LinearGradient colors={['transparent', colors.background]} style={styles.mapOverlay} />
        </View>

        <ScrollView
          contentContainerStyle={{ paddingBottom: 150 }}
          showsVerticalScrollIndicator={false}
        >
          {/* Shipment Overview Tile */}
          <View style={[styles.summaryTile, { backgroundColor: colors.surface }]}>
            <View style={styles.tileHeader}>
              <View style={[styles.iconCircle, { backgroundColor: colors.primary + '10' }]}>
                <Ionicons name="leaf" size={20} color={colors.primary} />
              </View>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <DynamicText style={[styles.summaryName, { color: colors.text }]}>
                  {contract.cropName}
                </DynamicText>
                <DynamicText style={[styles.summaryStats, { color: colors.textLight }]}>
                  {contract.quantity} kg • Grade {contract.quality || 'A'}
                </DynamicText>
              </View>
              <View
                style={[
                  styles.milestoneBadge,
                  {
                    backgroundColor:
                      currentStatus === 'delivered' ? colors.success + '15' : colors.primary + '15',
                  },
                ]}
              >
                <DynamicText
                  style={[
                    styles.milestoneBadgeText,
                    { color: currentStatus === 'delivered' ? colors.success : colors.primary },
                  ]}
                >
                  {STAGES[currentIdx]?.label}
                </DynamicText>
              </View>
            </View>
          </View>

          {/* OTP DISPLAY SECTION */}
          {((isFarmer && (currentStatus === 'scheduled' || currentStatus === 'pending')) ||
            (isBuyer && (currentStatus === 'picked_up' || currentStatus === 'in_transit'))) && (
            <View style={[styles.otpCard, { backgroundColor: colors.surface }]}>
              <LinearGradient
                colors={isDark ? [colors.surface, colors.surface] : ['#FFF8E1', '#FFFDE7']}
                style={styles.otpGradient}
              >
                <Ionicons name="lock-closed" size={24} color="#F57C00" />
                <View style={{ flex: 1 }}>
                  <DynamicText style={[styles.otpLabel, { color: '#F57C00' }]}>
                    {isFarmer ? 'PICKUP OTP' : 'DELIVERY OTP'}
                  </DynamicText>
                  <DynamicText style={[styles.otpDesc, { color: colors.textSecondary }]}>
                    Share this with the driver to confirm {isFarmer ? 'pickup' : 'arrival'}.
                  </DynamicText>
                </View>
                <DynamicText style={[styles.otpValue, { color: '#F57C00' }]}>
                  {isFarmer ? contract.transport?.pickupOtp : contract.transport?.deliveryOtp}
                </DynamicText>
              </LinearGradient>
            </View>
          )}

          {/* Timeline Journey */}
          <View style={styles.section}>
            <DynamicText style={[styles.sectionLabel, { color: colors.textLight }]}>
              Shipment Timeline
            </DynamicText>
            <View style={styles.timelineBox}>
              {STAGES.map((stage, i) => {
                const isPast = i < currentIdx;
                const isNow = i === currentIdx;
                const isFuture = i > currentIdx;

                return (
                  <View key={stage.key} style={styles.milestoneRow}>
                    <View style={styles.milestoneLeft}>
                      <View style={[styles.dot, isPast && styles.dotPast, isNow && styles.dotNow]}>
                        {isPast ? <Ionicons name="checkmark" size={12} color="white" /> : null}
                      </View>
                      {i < STAGES.length - 1 && (
                        <View style={[styles.line, isPast && styles.linePast]} />
                      )}
                    </View>

                    <View
                      style={[
                        styles.milestoneCard,
                        isNow && { backgroundColor: colors.primary + '05', borderRadius: 20 },
                      ]}
                    >
                      <View style={styles.milestoneContentHead}>
                        <Ionicons
                          name={stage.icon as any}
                          size={16}
                          color={isFuture ? colors.textLight : colors.primary}
                        />
                        <DynamicText
                          style={[
                            styles.milestoneTitle,
                            { color: colors.text },
                            isFuture && { color: colors.textLight },
                          ]}
                        >
                          {stage.label}
                        </DynamicText>
                        {isNow && (
                          <View style={[styles.currentTag, { backgroundColor: colors.primary }]}>
                            <DynamicText style={[styles.currentTagText, { color: Colors.white }]}>
                              NOW
                            </DynamicText>
                          </View>
                        )}
                      </View>
                      <DynamicText style={[styles.milestoneDesc, { color: colors.textSecondary }]}>
                        {stage.desc}
                      </DynamicText>
                    </View>
                  </View>
                );
              })}
            </View>
          </View>

          {/* Partner Card */}
          {(contract.transport?.driverName ||
            contract.transport?.logisticsPartner ||
            contract.transport?.vehicleNumber) && (
            <View style={styles.section}>
              <View style={[styles.driverTile, { backgroundColor: colors.surface }]}>
                <View style={[styles.driverAvatar, { backgroundColor: '#FFD54F' }]}>
                  <DynamicText style={[styles.driverInitial, { color: '#795548' }]}>
                    {(
                      contract.transport?.logisticsPartner?.name ||
                      contract.transport?.driverName ||
                      'L'
                    ).charAt(0)}
                  </DynamicText>
                </View>
                <View style={{ flex: 1, marginLeft: 15 }}>
                  <DynamicText style={[styles.driverName, { color: colors.text }]}>
                    {contract.transport?.logisticsPartner?.name ||
                      contract.transport?.driverName ||
                      'Logistics Partner'}
                  </DynamicText>
                  <DynamicText style={[styles.vehicleInfo, { color: colors.textSecondary }]}>
                    {contract.transport?.vehicleNumber || 'KA-01-XX-0000'} •{' '}
                    {contract.transport?.vehicleType || 'Truck'}
                  </DynamicText>
                  <DynamicText style={[styles.etaInfo, { color: colors.primary }]}>
                    {contract.transport?.logisticsPartner
                      ? 'Verified KrushiMitra Partner'
                      : `Live Tracking via ${contract.transport?.provider?.toUpperCase()}`}
                  </DynamicText>
                </View>
                {(contract.transport?.logisticsPartner?.phone ||
                  contract.transport?.driverPhone) && (
                  <TouchableOpacity
                    style={[styles.callBtn, { backgroundColor: colors.success }]}
                    onPress={() =>
                      Alert.alert(
                        'Calling Driver',
                        `Contacting ${contract.transport?.logisticsPartner?.phone || contract.transport?.driverPhone}`,
                      )
                    }
                  >
                    <Ionicons name="call" size={22} color={Colors.white} />
                  </TouchableOpacity>
                )}
              </View>
            </View>
          )}

          {/* Addresses */}
          <View style={styles.section}>
            <DynamicText style={[styles.sectionLabel, { color: colors.textLight }]}>
              Route Details
            </DynamicText>
            <View style={[styles.addressBox, { backgroundColor: colors.surface }]}>
              <View style={styles.addressRow}>
                <View style={[styles.addrCircle, { backgroundColor: colors.success + '15' }]}>
                  <Ionicons name="pin" size={16} color={colors.success} />
                </View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <DynamicText style={[styles.addrSub, { color: colors.textLight }]}>
                    PICKUP FROM FARMER
                  </DynamicText>
                  <DynamicText style={[styles.addrMain, { color: colors.text }]}>
                    {contract.farmerName}
                  </DynamicText>
                </View>
              </View>
              <View style={[styles.addrLine, { backgroundColor: colors.border }]} />
              <View style={styles.addressRow}>
                <View style={[styles.addrCircle, { backgroundColor: colors.error + '15' }]}>
                  <Ionicons name="location" size={16} color={colors.error} />
                </View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <DynamicText style={[styles.addrSub, { color: colors.textLight }]}>
                    DROP-OFF TO BUYER
                  </DynamicText>
                  <DynamicText style={[styles.addrMain, { color: colors.text }]}>
                    {contract.buyerName}
                  </DynamicText>
                </View>
              </View>
            </View>
          </View>
        </ScrollView>
      </ScreenWrapper>

      {/* OTP Verification Modal */}
      <Modal
        visible={otpModalVisible}
        animationType="fade"
        transparent
        onRequestClose={() => setOtpModalVisible(false)}
      >
        <View style={styles.disputeOverlay}>
          <View style={[styles.disputeContent, { backgroundColor: colors.surface }]}>
            <View style={styles.disputeHeader}>
              <DynamicText style={[styles.disputeTitle, { color: colors.text }]}>
                Verify {otpType.toUpperCase()}
              </DynamicText>
              <TouchableOpacity onPress={() => setOtpModalVisible(false)}>
                <Ionicons name="close" size={24} color={colors.textLight} />
              </TouchableOpacity>
            </View>

            <DynamicText style={[styles.disputeLabel, { color: colors.textSecondary }]}>
              Ask the {otpType === 'pickup' ? 'Farmer' : 'Buyer'} for the 6-digit verification code.
            </DynamicText>

            <TextInput
              style={[
                styles.disputeInput,
                {
                  height: 60,
                  fontSize: 24,
                  textAlign: 'center',
                  letterSpacing: 8,
                  backgroundColor: colors.border + '15',
                  color: colors.text,
                  borderColor: colors.border,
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

            <TouchableOpacity
              style={[
                styles.mainActionBtn,
                { backgroundColor: colors.primary, marginTop: 20 },
                (otpValue.length < 6 || verifyingOtp) && { opacity: 0.6 },
              ]}
              onPress={submitOtp}
              disabled={otpValue.length < 6 || verifyingOtp}
            >
              {verifyingOtp ? (
                <ActivityIndicator color={Colors.white} />
              ) : (
                <>
                  <Ionicons name="shield-checkmark-outline" size={20} color={Colors.white} />
                  <DynamicText style={[styles.actionText, { color: Colors.white }]}>
                    Verify OTP
                  </DynamicText>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.rateBtn,
                {
                  marginTop: 12,
                  backgroundColor: 'transparent',
                  borderWidth: 1,
                  borderColor: colors.primary,
                  borderStyle: 'dashed',
                },
              ]}
              onPress={handleResendOtp}
              disabled={resendingOtp}
            >
              {resendingOtp ? (
                <ActivityIndicator color={colors.primary} />
              ) : (
                <>
                  <Ionicons name="refresh-outline" size={18} color={colors.primary} />
                  <DynamicText style={[styles.actionText, { color: colors.primary, fontSize: 14 }]}>
                    Resend OTP to {otpType === 'pickup' ? 'Farmer' : 'Buyer'}
                  </DynamicText>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Rating Modal */}
      <Modal
        visible={ratingModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setRatingModalVisible(false)}
      >
        <View style={styles.disputeOverlay}>
          <View style={[styles.disputeContent, { backgroundColor: colors.surface }]}>
            <View style={styles.disputeHeader}>
              <DynamicText style={[styles.disputeTitle, { color: colors.text }]}>
                Rate Your Experience
              </DynamicText>
              <TouchableOpacity onPress={() => setRatingModalVisible(false)}>
                <Ionicons name="close" size={24} color={colors.textLight} />
              </TouchableOpacity>
            </View>

            <View style={styles.ratingStarsRow}>
              {[1, 2, 3, 4, 5].map((star) => (
                <TouchableOpacity key={star} onPress={() => setUserRating(star)}>
                  <Ionicons
                    name={star <= userRating ? 'star' : 'star-outline'}
                    size={40}
                    color={star <= userRating ? '#FFD700' : colors.textLight}
                  />
                </TouchableOpacity>
              ))}
            </View>

            <DynamicText
              style={[
                styles.disputeLabel,
                { color: colors.textSecondary, textAlign: 'center', marginTop: 10 },
              ]}
            >
              {userRating === 5
                ? 'Excellent Service!'
                : userRating === 4
                  ? 'Very Good'
                  : userRating === 3
                    ? 'Average'
                    : userRating === 2
                      ? 'Poor'
                      : userRating === 1
                        ? 'Very Poor'
                        : 'Tap to rate'}
            </DynamicText>

            <TextInput
              style={[
                styles.disputeInput,
                {
                  height: 100,
                  backgroundColor: colors.border + '15',
                  color: colors.text,
                  borderColor: colors.border,
                  marginTop: 20,
                },
              ]}
              placeholder="Tell us about the delivery, driver behavior, etc. (optional)"
              placeholderTextColor={colors.textLight}
              multiline
              value={ratingComment}
              onChangeText={setRatingComment}
            />

            <TouchableOpacity
              style={[
                styles.mainActionBtn,
                { backgroundColor: colors.primary, marginTop: 20 },
                submittingRating && { opacity: 0.6 },
              ]}
              onPress={submitRating}
              disabled={submittingRating}
            >
              {submittingRating ? (
                <ActivityIndicator color={Colors.white} />
              ) : (
                <>
                  <Ionicons name="send-outline" size={20} color={Colors.white} />
                  <DynamicText style={[styles.actionText, { color: Colors.white }]}>
                    Submit Feedback
                  </DynamicText>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  disputeOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    padding: 20,
  },
  disputeContent: { backgroundColor: Colors.white, borderRadius: 28, padding: 24, ...Shadows.lg },
  ratingStarsRow: { flexDirection: 'row', justifyContent: 'center', gap: 15, marginVertical: 20 },
  disputeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  disputeTitle: { fontSize: 20, fontWeight: '800', color: Colors.text },
  disputeLabel: { fontSize: 14, color: Colors.textSecondary, marginBottom: 12, fontWeight: '600' },
  disputeInput: {
    backgroundColor: '#F8F9FA',
    borderRadius: 16,
    padding: 16,
    height: 120,
    textAlignVertical: 'top',
    borderWidth: 1,
    borderColor: '#EDF2F7',
    fontSize: 15,
    color: Colors.text,
  },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 25,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    ...Shadows.md,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  backCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: { fontSize: 20, fontWeight: '800', color: Colors.white },
  headerSubtitle: { fontSize: 12, color: 'rgba(255,255,255,0.7)', fontWeight: '600' },

  mapContainer: { height: 300, width: '100%', overflow: 'hidden' },
  map: { ...StyleSheet.absoluteFillObject },
  mapOverlay: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 60 },
  vehicleMarker: {
    backgroundColor: Colors.primary,
    padding: 6,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: Colors.white,
    ...Shadows.md,
  },

  statusInfoRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  liveIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.15)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  pulseDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#69F0AE', marginRight: 8 },
  liveLabel: { fontSize: 11, color: Colors.white, fontWeight: '900', letterSpacing: 1 },
  idBadge: { borderLeftWidth: 1, borderLeftColor: 'rgba(255,255,255,0.3)', paddingLeft: 12 },
  idBadgeText: { fontSize: 12, color: 'rgba(255,255,255,0.8)', fontWeight: '700' },

  summaryTile: {
    backgroundColor: Colors.white,
    margin: 20,
    borderRadius: 24,
    padding: 16,
    ...Shadows.sm,
  },
  tileHeader: { flexDirection: 'row', alignItems: 'center' },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: Colors.primary + '10',
    justifyContent: 'center',
    alignItems: 'center',
  },
  summaryName: { fontSize: 18, fontWeight: '800', color: Colors.text },
  summaryStats: { fontSize: 13, color: Colors.textLight, marginTop: 2, fontWeight: '600' },
  milestoneBadge: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10 },
  milestoneBadgeText: { fontSize: 11, fontWeight: '800' },

  section: { paddingHorizontal: 20, marginBottom: 25 },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.textLight,
    textTransform: 'uppercase',
    marginBottom: 15,
    letterSpacing: 1,
  },

  timelineBox: { paddingLeft: 10 },
  milestoneRow: { flexDirection: 'row', marginBottom: 5 },
  milestoneLeft: { alignItems: 'center', width: 30 },
  dot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#EEE',
    zIndex: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dotPast: { backgroundColor: Colors.primary },
  dotNow: { backgroundColor: Colors.primary, borderWidth: 4, borderColor: Colors.primary + '30' },
  line: { width: 3, flex: 1, backgroundColor: '#EEE', marginVertical: 2 },
  linePast: { backgroundColor: Colors.primary },

  milestoneCard: { flex: 1, paddingLeft: 15, paddingBottom: 25 },
  milestoneCardActive: {
    backgroundColor: Colors.primary + '05',
    borderRadius: 20,
    padding: 15,
    marginLeft: 5,
  },
  milestoneContentHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  milestoneTitle: { fontSize: 16, fontWeight: '700', color: Colors.text },
  milestoneDesc: { fontSize: 13, color: Colors.textSecondary, lineHeight: 18 },
  currentTag: {
    backgroundColor: Colors.primary,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  currentTagText: { fontSize: 9, color: Colors.white, fontWeight: '900' },

  driverTile: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.white,
    borderRadius: 24,
    padding: 18,
    ...Shadows.md,
  },
  driverAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#FFD54F',
    justifyContent: 'center',
    alignItems: 'center',
  },
  driverInitial: { fontSize: 24, fontWeight: '900', color: '#795548' },
  driverName: { fontSize: 16, fontWeight: '800', color: Colors.text },
  vehicleInfo: { fontSize: 12, color: Colors.textSecondary, marginTop: 2, fontWeight: '500' },
  etaInfo: { fontSize: 13, color: Colors.primary, fontWeight: '800', marginTop: 4 },
  callBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#4CAF50',
    justifyContent: 'center',
    alignItems: 'center',
    ...Shadows.sm,
  },

  addressBox: { backgroundColor: Colors.white, borderRadius: 24, padding: 20, ...Shadows.sm },
  addressRow: { flexDirection: 'row', alignItems: 'center' },
  addrCircle: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  addrSub: { fontSize: 10, fontWeight: '800', color: Colors.textLight, letterSpacing: 0.5 },
  addrMain: { fontSize: 15, fontWeight: '700', color: Colors.text, marginTop: 2 },
  addrLine: { height: 1, backgroundColor: '#F1F3F5', marginVertical: 15 },

  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: Colors.white,
    padding: 20,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    ...Shadows.lg,
  },
  footerContent: { alignItems: 'center' },
  mainActionBtn: {
    width: '100%',
    flexDirection: 'row',
    height: 60,
    backgroundColor: Colors.primary,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    ...Shadows.md,
  },
  rateBtn: {
    width: '100%',
    flexDirection: 'row',
    height: 60,
    backgroundColor: Colors.secondary,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  actionText: { fontSize: 18, fontWeight: '800', color: Colors.white },
  escrowNote: { fontSize: 11, color: Colors.textLight, marginTop: 10, fontWeight: '600' },

  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background,
    padding: 40,
  },
  emptyTitle: { fontSize: 20, fontWeight: '800', color: Colors.text, marginTop: 20 },
  emptyBtn: {
    marginTop: 30,
    backgroundColor: Colors.primary,
    paddingHorizontal: 30,
    paddingVertical: 15,
    borderRadius: 16,
  },
  emptyBtnText: { color: Colors.white, fontWeight: '800', fontSize: 16 },

  otpCard: {
    marginHorizontal: 20,
    marginBottom: 20,
    borderRadius: 20,
    overflow: 'hidden',
    ...Shadows.sm,
  },
  otpGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    gap: 15,
  },
  otpLabel: {
    fontSize: 10,
    fontWeight: '900',
    color: '#F57C00',
    letterSpacing: 1,
  },
  otpDesc: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  otpValue: {
    fontSize: 28,
    fontWeight: '900',
    color: '#F57C00',
    letterSpacing: 2,
  },
});
