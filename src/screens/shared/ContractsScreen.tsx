import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Modal,
  Alert,
  ScrollView,
  Platform,
  RefreshControl,
  ActivityIndicator,
  Dimensions,
  TextInput,
} from 'react-native';
import { DynamicText } from '../../components/shared/DynamicText';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system/legacy';
import { ScreenWrapper } from '../../components/shared/ScreenWrapper';
import { generateContractHTML } from '../../utils/contractTemplate';

// Theme & Global State
import { Colors, Shadows, Spacing } from '../../constants/theme';
import Skeleton from '../../components/shared/Skeleton';
import { useApp } from '../../store/AppContext';
import api from '../../services/api';

const { width } = Dimensions.get('window');

const getStatusColor = (colors: any) => ({
  active: colors.primary,
  confirmed: colors.info,
  completed: colors.success,
  cancelled: colors.error,
  disputed: colors.warning,
});

const getPaymentColor = (colors: any) => ({
  awaiting_buyer: colors.warning,
  awaiting_payment: colors.warning,
  in_escrow: colors.info,
  released: colors.success,
  pending: colors.warning,
  refunded: colors.error,
});

export default function ContractsScreen({ navigation, route }: any) {
  const insets = useSafeAreaInsets();
  const { state, dispatch, getColors } = useApp();
  const colors = getColors();
  const isDark = colors.isDark;

  const [selected, setSelected] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<'all' | 'active' | 'completed'>('all');
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [releasing, setReleasing] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [transports, setTransports] = useState<any[]>([]);
  const [reviewModalVisible, setReviewModalVisible] = useState(false);
  const [transportModalVisible, setTransportModalVisible] = useState(false);
  const [settingTransport, setSettingTransport] = useState(false);
  const [disputeModalVisible, setDisputeModalVisible] = useState(false);
  const [disputeReason, setDisputeReason] = useState('');
  const [disputing, setDisputing] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [fetchingQuote, setFetchingQuote] = useState(false);
  const [otpModalVisible, setOtpModalVisible] = useState(false);
  const [otpValue, setOtpValue] = useState('');
  const [otpType, setOtpType] = useState<'pickup' | 'delivery'>('pickup');
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [resendingOtp, setResendingOtp] = useState(false);

  // ── Load contracts from API ───────────────────────────────────────────────
  const loadContracts = useCallback(async () => {
    try {
      const res = await api.getContracts();
      if (res.success) {
        const contracts = res.data?.contracts ?? res.data ?? [];
        dispatch({ type: 'SET_CONTRACTS', payload: Array.isArray(contracts) ? contracts : [] });
      }
    } catch (err) {
      console.error('Load contracts error:', err);
    }
  }, [dispatch]);

  useEffect(() => {
    setLoading(true);
    loadContracts().finally(() => {
      setLoading(false);
      // Auto-select if passed from nav
      const paramId = route?.params?.contractId;
      if (paramId) {
        const found = (state.contracts || []).find(
          (c: any) => c.id === paramId || c._id === paramId,
        );
        if (found) setSelected(found);
      }
    });
  }, [loadContracts, route?.params?.contractId]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadContracts();
    setRefreshing(false);
  };

  // ── Filter by tab ─────────────────────────────────────────────────────────
  const filteredContracts = (state.contracts ?? []).filter((c: any) => {
    if (activeTab === 'active') return ['active', 'confirmed'].includes(c.status);
    if (activeTab === 'completed') return ['completed', 'cancelled', 'disputed'].includes(c.status);
    return true;
  });

  const isBuyer = state.user?.role === 'buyer';

  // ── Release escrow ────────────────────────────────────────────────────────
  const handleRelease = (contract: any) => {
    Alert.alert(
      'Confirm Receipt',
      'Have you received the produce in the agreed quality? Releasing payment is irreversible.',
      [
        { text: 'Wait', style: 'cancel' },
        {
          text: 'Release Funds',
          onPress: async () => {
            setReleasing(true);
            try {
              const cId = contract._id || contract.id;
              const res = await api.releasePayment(cId);
              if (res.success) {
                Alert.alert('✅ Success', 'Trade completed. Funds sent to farmer.');
                setSelected(null);
                await loadContracts();
              } else {
                Alert.alert('Error', res.data.message || 'Failed to release payment');
              }
            } catch (err: any) {
              Alert.alert('Error', api.handleError(err).message);
            } finally {
              setReleasing(false);
            }
          },
        },
      ],
    );
  };

  // ── Capture Buyer Location ────────────────────────────────────────────────
  const handleCaptureLocation = async (contract: any) => {
    setCapturing(true);
    try {
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(
          'Permission Denied',
          'Location permission is required to confirm delivery spot.',
        );
        return;
      }

      let location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const { latitude, longitude } = location.coords;

      // Optional: reverse geocode to get address
      let addressStr = '';
      try {
        let rev = await Location.reverseGeocodeAsync({ latitude, longitude });
        if (rev.length > 0) {
          const { street, city, region, postalCode } = rev[0];
          addressStr = [street, city, region, postalCode].filter(Boolean).join(', ');
        }
      } catch (e) {
        console.log('Reverse geocode error', e);
      }

      const cId = contract._id || contract.id;
      const res = await api.updateContractLocation(cId, {
        lat: latitude,
        lng: longitude,
        address: addressStr,
      });

      if (res.success) {
        Alert.alert(
          '📍 Location Set',
          'Your current location has been saved as the delivery point.',
        );
        await loadContracts();
      } else {
        Alert.alert('Error', res.message || 'Failed to update location');
      }
    } catch (err: any) {
      Alert.alert('GPS Error', 'Please ensure your location is on and try again.');
    } finally {
      setCapturing(false);
    }
  };

  const handleRaiseDispute = async () => {
    if (!disputeReason.trim()) {
      Alert.alert('Error', 'Please provide a reason for the dispute.');
      return;
    }

    setDisputing(true);
    try {
      const cId = selected._id || selected.id;
      const res = await api.raiseDispute(cId, disputeReason);
      if (res.success) {
        Alert.alert('✅ Dispute Raised', 'Admin will review your case within 24 hours.');
        setDisputeModalVisible(false);
        setDisputeReason('');
        setSelected(null);
        await loadContracts();
      } else {
        Alert.alert('Error', res.message || 'Failed to raise dispute');
      }
    } catch (err: any) {
      Alert.alert('Error', api.handleError(err).message);
    } finally {
      setDisputing(false);
    }
  };

  const handleGetQuote = async (contract: any) => {
    setFetchingQuote(true);
    try {
      const cId = contract._id || contract.id;
      const res = await api.getTransportQuote(cId);
      if (res.success) {
        Alert.alert(
          '✅ Quote Generated',
          `Transport via ${res.data.provider.toUpperCase()} will cost ₹${res.data.estimatedCost}. Distance: ${res.data.distance}km`,
        );
        await loadContracts();
      }
    } catch (err: any) {
      Alert.alert('Quote Error', api.handleError(err).message);
    } finally {
      setFetchingQuote(false);
    }
  };

  const handleAssignTransport = async (transportId: string) => {
    setSettingTransport(true);
    try {
      const cId = selected._id || selected.id;
      const res = await api.setContractTransport(cId, transportId);
      if (res.success) {
        Alert.alert('✅ Success', res.message || 'Transport partner assigned.');
        setTransportModalVisible(false);
        await loadContracts();
        setSelected(null);
      }
    } catch (err: any) {
      Alert.alert('Error', api.handleError(err).message);
    } finally {
      setSettingTransport(false);
    }
  };

  const loadTransports = async () => {
    try {
      const res = await api.getTransports();
      if (res.success) {
        setTransports(res.data);
      }
    } catch (err) {
      console.error('Load transports error:', err);
    }
  };

  useEffect(() => {
    if (state.user?.role === 'admin') {
      loadTransports();
    }
  }, [state.user?.role]);

  const handleReview = async () => {
    if (!reviewComment.trim()) {
      Alert.alert('Error', 'Please provide a comment for the review.');
      return;
    }

    setSubmittingReview(true);
    try {
      const isPartyFarmer =
        selected.farmer?._id === state.user?._id || selected.farmer === state.user?._id;
      const revieweeId = isPartyFarmer
        ? selected.buyer?._id || selected.buyer
        : selected.farmer?._id || selected.farmer;

      const res = await api.createReview({
        contractId: selected._id || selected.id,
        revieweeId,
        rating: reviewRating,
        comment: reviewComment,
      });

      if (res.success) {
        Alert.alert('Success', 'Thank you for your feedback!');
        setReviewModalVisible(false);
        setReviewComment('');
        setReviewRating(5);
        await loadContracts();
      }
    } catch (err: any) {
      Alert.alert('Error', api.handleError(err).message);
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (otpValue.length < 6) {
      Alert.alert('Error', 'Please enter a valid 6-digit OTP');
      return;
    }

    setVerifyingOtp(true);
    try {
      const cId = selected._id || selected.id;
      const res =
        otpType === 'pickup'
          ? await api.verifyPickup({ contractId: cId, otp: otpValue })
          : await api.verifyDelivery({ contractId: cId, otp: otpValue });

      if (res.success) {
        Alert.alert(
          '✅ Success',
          `${otpType.charAt(0).toUpperCase() + otpType.slice(1)} verified successfully!`,
        );
        setOtpModalVisible(false);
        setOtpValue('');
        setSelected(null);
        await loadContracts();
      } else {
        Alert.alert('Error', res.message || 'Invalid OTP');
      }
    } catch (err: any) {
      Alert.alert('Error', api.handleError(err).message);
    } finally {
      setVerifyingOtp(false);
    }
  };

  const handleResendOtp = async () => {
    setResendingOtp(true);
    try {
      const cId = selected._id || selected.id;
      const res = await api.resendOtp({ contractId: cId, type: otpType });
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

  const handleDownload = async (contract: any) => {
    try {
      setLoading(true);
      const htmlContent = generateContractHTML(contract);
      const { uri } = await Print.printToFileAsync({ html: htmlContent });

      // Convert to Base64 for email
      let pdfBase64 = '';
      try {
        pdfBase64 = await FileSystem.readAsStringAsync(uri, {
          encoding: 'base64',
        });
      } catch (fsErr) {
        console.error('FS error:', fsErr);
      }

      if (Platform.OS === 'ios') {
        await Sharing.shareAsync(uri);
      } else {
        await Sharing.shareAsync(uri, {
          mimeType: 'application/pdf',
          dialogTitle: 'Save Digital Agreement',
          UTI: 'com.adobe.pdf',
        });
      }

      // Email notification
      if (state.user?.email) {
        try {
          await api.sendContractEmail(contract._id || contract.id, { pdfBase64 });
        } catch (emailErr) {
          console.error('Email error:', emailErr);
        }
      }
    } catch (err) {
      console.error('Download error:', err);
      Alert.alert('Error', 'Failed to generate agreement PDF');
    } finally {
      setLoading(false);
    }
  };

  // ── Visual Helpers ────────────────────────────────────────────────────────
  const getStepProgress = (c: any) => {
    const status = (c.status || '').toLowerCase();
    const dStatus = (c.deliveryStatus || '').toLowerCase();
    const pStatus = (c.paymentStatus || '').toLowerCase();

    if (status === 'completed') return 1.0;
    if (dStatus === 'delivered') return 0.8;
    if (dStatus === 'in_transit' || dStatus === 'picked_up') return 0.6;
    if (pStatus === 'in_escrow') return 0.4;
    return 0.2;
  };

  const getFormatDate = (date: any) => {
    if (!date) return 'N/A';
    return new Date(date).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  // ── Contract detail modal ─────────────────────────────────────────────────
  const renderDetail = () => {
    if (!selected) return null;
    const c = selected;

    const cropName = c.cropName || 'Unknown Crop';
    const farmerName = c.farmerName || 'Farmer';
    const buyerName = c.buyerName || 'Buyer';
    const qty = c.quantity || 0;
    const price = c.pricePerKg || 0;
    const total = c.totalAmount || 0;
    const payStatus = c.paymentStatus || 'pending';
    const delStatus =
      c.transport?.status &&
      c.transport.status !== 'none' &&
      c.transport.status !== 'confirmed' &&
      (c.deliveryStatus === 'pending' || !c.deliveryStatus)
        ? c.transport.status
        : c.deliveryStatus || 'pending';
    const contractNo = c.contractId || (c.id || c._id || '').toString().slice(-8).toUpperCase();

    const STATUS_COLORS = getStatusColor(colors);
    const PAYMENT_COLORS = getPaymentColor(colors);
    const canRelease = (isBuyer || state.user?.role === 'admin') && payStatus === 'in_escrow';

    return (
      <Modal
        visible
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setSelected(null)}
      >
        <View style={[styles.modalRoot, { backgroundColor: colors.background }]}>
          {/* Header */}
          <LinearGradient
            colors={[colors.primary, colors.primary + 'CC']}
            style={[styles.modalHeader, { paddingTop: Platform.OS === 'ios' ? 20 : 40 }]}
          >
            <View style={styles.modalHeaderNav}>
              <TouchableOpacity onPress={() => setSelected(null)} style={styles.modalCloseBtn}>
                <Ionicons name="close" size={24} color={Colors.white} />
              </TouchableOpacity>
              <DynamicText style={styles.modalHeaderTitle}>Digital Agreement</DynamicText>
              <TouchableOpacity onPress={() => handleDownload(c)} style={styles.modalCloseBtn}>
                <Ionicons name="cloud-download-outline" size={22} color={Colors.white} />
              </TouchableOpacity>
            </View>
            <View style={styles.modalMeta}>
              <Text style={styles.modalID}>KM-AG-{contractNo}</Text>
              <View style={styles.modalBadgeRow}>
                <View style={styles.securityBadge}>
                  <Ionicons name="shield-checkmark" size={12} color={Colors.white} />
                  <DynamicText style={styles.securityText}>
                    Blockchain Secured & Verified
                  </DynamicText>
                </View>
              </View>
            </View>
          </LinearGradient>

          <ScrollView
            style={styles.modalScroll}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 100 }}
          >
            <View style={styles.docWrapper}>
              {/* Progress Stepper */}
              <View style={[styles.docSection, { borderBottomColor: colors.border }]}>
                <DynamicText style={[styles.docSectionTitle, { color: colors.text }]}>
                  Agreement Lifecycle
                </DynamicText>
                <View style={styles.stepperRow}>
                  {[
                    {
                      label: 'Escrow',
                      icon: 'shield-checkmark',
                      status: payStatus === 'in_escrow' || payStatus === 'released',
                    },
                    {
                      label: 'Transit',
                      icon: 'bus',
                      status:
                        delStatus === 'picked_up' ||
                        delStatus === 'in_transit' ||
                        delStatus === 'delivered',
                    },
                    { label: 'Arrival', icon: 'home', status: delStatus === 'delivered' },
                    { label: 'Paid', icon: 'cash', status: payStatus === 'released' },
                  ].map((step, i) => (
                    <React.Fragment key={i}>
                      <View style={styles.stepItem}>
                        <View
                          style={[
                            styles.stepIconCircle,
                            { borderColor: colors.border },
                            step.status && {
                              backgroundColor: colors.primary,
                              borderColor: colors.primary,
                            },
                          ]}
                        >
                          <Ionicons
                            name={step.icon as any}
                            size={16}
                            color={step.status ? Colors.white : colors.textLight}
                          />
                        </View>
                        <Text
                          style={[
                            styles.stepLabelText,
                            { color: colors.textSecondary },
                            step.status && { color: colors.primary, fontWeight: '800' },
                          ]}
                        >
                          {step.label}
                        </Text>
                      </View>
                      {i < 3 && (
                        <View
                          style={[
                            styles.stepLineShort,
                            { backgroundColor: colors.border },
                            step.status && { backgroundColor: colors.primary },
                          ]}
                        />
                      )}
                    </React.Fragment>
                  ))}
                </View>
              </View>

              {/* Parties Card */}
              <View style={[styles.docSection, { borderBottomColor: colors.border }]}>
                <DynamicText style={[styles.docSectionTitle, { color: colors.text }]}>
                  Contracting Parties
                </DynamicText>
                <View style={styles.partiesContainer}>
                  <View style={[styles.partyDetailCard, { backgroundColor: colors.surface }]}>
                    <View style={[styles.partyAvatar, { backgroundColor: colors.primary + '15' }]}>
                      <Text style={[styles.avatarText, { color: colors.primary }]}>
                        {farmerName.charAt(0)}
                      </Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.partyRoleLabel, { color: colors.textLight }]}>
                        Verified Farmer
                      </Text>
                      <Text style={[styles.partyMainName, { color: colors.text }]}>
                        {farmerName}
                      </Text>
                      <View style={styles.docRatingBadge}>
                        <Ionicons name="star" size={10} color={Colors.gold} />
                        <Text style={[styles.docRatingText, { color: colors.textSecondary }]}>
                          {typeof c.farmerRating === 'object'
                            ? c.farmerRating?.average
                            : c.farmerRating || '0.0'}
                        </Text>
                      </View>
                    </View>
                  </View>

                  <View style={styles.partyLinkLine}>
                    <View style={[styles.vLine, { backgroundColor: colors.border }]} />
                    <View
                      style={[
                        styles.linkIconCircle,
                        { backgroundColor: colors.background, borderColor: colors.border },
                      ]}
                    >
                      <Ionicons name="swap-vertical" size={14} color={colors.primary} />
                    </View>
                  </View>

                  <View style={[styles.partyDetailCard, { backgroundColor: colors.surface }]}>
                    <View style={[styles.partyAvatar, { backgroundColor: colors.info + '15' }]}>
                      <Text style={[styles.avatarText, { color: colors.info }]}>
                        {buyerName.charAt(0)}
                      </Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.partyRoleLabel, { color: colors.info }]}>
                        Business Buyer
                      </Text>
                      <Text style={[styles.partyMainName, { color: colors.text }]}>
                        {buyerName}
                      </Text>
                      <View style={styles.docRatingBadge}>
                        <Ionicons name="star" size={10} color={Colors.gold} />
                        <Text style={[styles.docRatingText, { color: colors.textSecondary }]}>
                          {typeof c.buyerRating === 'object'
                            ? c.buyerRating?.average
                            : c.buyerRating || '0.0'}
                        </Text>
                      </View>
                    </View>
                  </View>
                </View>
              </View>

              {/* Logistics Section */}
              {(c.transport?.status === 'confirmed' ||
                c.transport?.status === 'requested' ||
                c.transport?.status === 'rejected') && (
                <View
                  style={[
                    styles.docSection,
                    {
                      backgroundColor: c.transport.status === 'rejected' ? '#FEF2F2' : '#F0F9FF',
                      borderRadius: 24,
                      padding: 16,
                      borderLeftWidth: 4,
                      borderLeftColor:
                        c.transport.status === 'rejected' ? Colors.error : Colors.info,
                    },
                  ]}
                >
                  <View
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: 12,
                    }}
                  >
                    <DynamicText
                      style={[
                        styles.docSectionTitle,
                        {
                          color: c.transport.status === 'rejected' ? Colors.error : '#0369A1',
                          marginBottom: 0,
                        },
                      ]}
                    >
                      {c.transport.status === 'rejected'
                        ? 'Transport Declined'
                        : 'Logistics Assignment'}
                    </DynamicText>
                    <View
                      style={[
                        styles.statusBadgeSmall,
                        {
                          backgroundColor:
                            c.transport.status === 'confirmed' ? Colors.success : Colors.info,
                        },
                      ]}
                    >
                      <Text style={styles.statusBadgeTextSmall}>
                        {c.transport.status.toUpperCase()}
                      </Text>
                    </View>
                  </View>
                  {c.transport.status === 'rejected' ? (
                    <DynamicText style={{ fontSize: 13, color: Colors.textSecondary }}>
                      The logistics partner declined this request. Please select another truck.
                    </DynamicText>
                  ) : (
                    <View style={styles.logisticsSummary}>
                      <View style={styles.logisticsRow}>
                        <Ionicons name="person-circle-outline" size={16} color={Colors.textLight} />
                        <Text style={styles.logisticsVal}>
                          Driver:{' '}
                          <Text style={{ color: Colors.text, fontWeight: '700' }}>
                            {c.transport.driverName || 'Assigned'}
                          </Text>
                        </Text>
                      </View>
                      <View style={styles.logisticsRow}>
                        <Ionicons name="bus-outline" size={16} color={Colors.textLight} />
                        <Text style={styles.logisticsVal}>
                          Vehicle:{' '}
                          <Text style={{ color: Colors.text, fontWeight: '700' }}>
                            {c.transport.vehicleNumber || 'Verified'}
                          </Text>
                        </Text>
                      </View>
                      <View style={styles.logisticsRow}>
                        <Ionicons name="business-outline" size={16} color={Colors.textLight} />
                        <Text style={styles.logisticsVal}>
                          Partner:{' '}
                          <Text style={{ color: Colors.text, fontWeight: '700' }}>
                            {typeof c.transport.logisticsPartner === 'object'
                              ? c.transport.logisticsPartner?.name
                              : c.transport.logisticsPartner || 'Local Partner'}
                          </Text>
                        </Text>
                      </View>
                    </View>
                  )}
                </View>
              )}

              {/* Provisions Table */}
              <View style={[styles.docSection, { borderBottomColor: colors.border }]}>
                <DynamicText style={[styles.docSectionTitle, { color: colors.text }]}>
                  Trade Provisions
                </DynamicText>
                <View style={[styles.provisionsDoc, { backgroundColor: colors.surface }]}>
                  {[
                    { label: 'Commodity', value: cropName, icon: 'leaf' },
                    { label: 'Quantity', value: `${qty} kg`, icon: 'cube' },
                    { label: 'Rate / kg', value: `₹${price}`, icon: 'pricetag' },
                    { label: 'Agreed Date', value: getFormatDate(c.createdAt), icon: 'calendar' },
                  ].map((p, i) => (
                    <View
                      key={i}
                      style={[styles.provisionRow, { borderBottomColor: colors.border }]}
                    >
                      <View style={styles.provisionLeft}>
                        <Ionicons name={p.icon as any} size={16} color={colors.textLight} />
                        <Text style={[styles.provisionLabelText, { color: colors.textSecondary }]}>
                          {p.label}
                        </Text>
                      </View>
                      <Text style={[styles.provisionValueText, { color: colors.text }]}>
                        {p.value}
                      </Text>
                    </View>
                  ))}
                </View>

                <View
                  style={[
                    styles.finalBillBox,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <View style={styles.billRow}>
                    <Text style={[styles.billLabel, { color: colors.textSecondary }]}>
                      Produce Subtotal
                    </Text>
                    <Text style={[styles.billValue, { color: colors.text }]}>
                      ₹{(qty * price).toLocaleString('en-IN')}
                    </Text>
                  </View>
                  {(c.transport?.estimatedCost > 0 || c.logisticsFee > 0) && (
                    <View style={styles.billRow}>
                      <Text style={[styles.billLabel, { color: colors.textSecondary }]}>
                        Logistics Fee ({c.transport?.provider?.toUpperCase() || 'KM'})
                      </Text>
                      <Text style={[styles.billValue, { color: colors.info }]}>
                        + ₹{(c.transport?.estimatedCost || c.logisticsFee).toLocaleString('en-IN')}
                      </Text>
                    </View>
                  )}
                  <View style={[styles.billDivider, { backgroundColor: colors.border }]} />
                  <View style={styles.billRow}>
                    <Text
                      style={[
                        styles.billLabel,
                        { fontSize: 16, color: colors.text, fontWeight: '800' },
                      ]}
                    >
                      Total Settlement
                    </Text>
                    <Text style={[styles.billTotalValue, { color: colors.primary }]}>
                      ₹
                      {(total + (c.transport?.estimatedCost || c.logisticsFee || 0)).toLocaleString(
                        'en-IN',
                      )}
                    </Text>
                  </View>
                </View>
              </View>

              {/* Status Section */}
              <View style={styles.docSection}>
                <DynamicText style={[styles.docSectionTitle, { color: colors.text }]}>
                  Verification States
                </DynamicText>
                <View style={styles.stateContainer}>
                  <View
                    style={[
                      styles.stateItem,
                      { backgroundColor: (PAYMENT_COLORS[payStatus] || colors.textLight) + '10' },
                    ]}
                  >
                    <Ionicons
                      name="wallet-outline"
                      size={20}
                      color={PAYMENT_COLORS[payStatus] || colors.textLight}
                    />
                    <View>
                      <DynamicText style={[styles.stateLabel, { color: colors.textLight }]}>
                        Payment Status
                      </DynamicText>
                      <DynamicText
                        style={[
                          styles.stateValue,
                          { color: PAYMENT_COLORS[payStatus] || colors.textLight },
                        ]}
                      >
                        {payStatus.replace('_', ' ').toUpperCase()}
                      </DynamicText>
                    </View>
                  </View>
                  <View style={[styles.stateItem, { backgroundColor: colors.info + '10' }]}>
                    <Ionicons name="navigate-outline" size={20} color={colors.info} />
                    <View>
                      <Text style={[styles.stateLabel, { color: colors.textLight }]}>
                        Delivery Phase
                      </Text>
                      <Text style={[styles.stateValue, { color: colors.info }]}>
                        {delStatus.replace('_', ' ').toUpperCase()}
                      </Text>
                    </View>
                  </View>
                </View>
              </View>

              {/* Action Buttons */}
              <View style={styles.modalActions}>
                {isBuyer && c.status === 'active' && (
                  <TouchableOpacity
                    style={[styles.btnPrimary, { backgroundColor: Colors.info }]}
                    onPress={() => handleGetQuote(c)}
                    disabled={fetchingQuote}
                  >
                    {fetchingQuote ? (
                      <ActivityIndicator color={Colors.white} size="small" />
                    ) : (
                      <>
                        <Ionicons name="bus-outline" size={20} color={Colors.white} />
                        <DynamicText style={styles.btnPrimaryText}>
                          Generate Transport Quote
                        </DynamicText>
                      </>
                    )}
                  </TouchableOpacity>
                )}

                {isBuyer && c.status === 'active' && !c.delivery?.locationCaptured && (
                  <TouchableOpacity
                    style={[styles.btnPrimary, { backgroundColor: '#FF8F00' }]}
                    onPress={() => handleCaptureLocation(c)}
                    disabled={capturing}
                  >
                    {capturing ? (
                      <ActivityIndicator color={Colors.white} size="small" />
                    ) : (
                      <>
                        <Ionicons name="location" size={20} color={Colors.white} />
                        <DynamicText style={styles.btnPrimaryText}>
                          Set Delivery GPS Spot
                        </DynamicText>
                      </>
                    )}
                  </TouchableOpacity>
                )}

                {canRelease && (
                  <TouchableOpacity
                    style={styles.btnPrimary}
                    onPress={() => handleRelease(c)}
                    disabled={releasing}
                  >
                    {releasing ? (
                      <ActivityIndicator color={Colors.white} size="small" />
                    ) : (
                      <>
                        <Ionicons name="shield-checkmark" size={20} color={Colors.white} />
                        <DynamicText style={styles.btnPrimaryText}>
                          Release Escrow Funds
                        </DynamicText>
                      </>
                    )}
                  </TouchableOpacity>
                )}

                <View style={styles.actionGrid}>
                  <TouchableOpacity
                    style={styles.actionGridItem}
                    onPress={() => {
                      setSelected(null);
                      navigation.navigate('ContractGenerator', { contract: c });
                    }}
                  >
                    <View style={styles.gridIcon}>
                      <Ionicons name="document-text-outline" size={20} color={Colors.text} />
                    </View>
                    <Text style={styles.gridLabel}>Agreement</Text>
                  </TouchableOpacity>

                  {c.delivery?.trackingId && (
                    <TouchableOpacity
                      style={styles.actionGridItem}
                      onPress={() => {
                        setSelected(null);
                        navigation.navigate('TrackDelivery', { contract: c });
                      }}
                    >
                      <View style={[styles.gridIcon, { backgroundColor: Colors.info + '10' }]}>
                        <Ionicons name="navigate-outline" size={20} color={Colors.info} />
                      </View>
                      <Text style={[styles.gridLabel, { color: Colors.info }]}>Track</Text>
                    </TouchableOpacity>
                  )}

                  {c.status === 'completed' && (
                    <TouchableOpacity
                      style={styles.actionGridItem}
                      onPress={() => setReviewModalVisible(true)}
                    >
                      <View style={[styles.gridIcon, { backgroundColor: Colors.success + '10' }]}>
                        <Ionicons name="star" size={20} color={Colors.success} />
                      </View>
                      <Text style={[styles.gridLabel, { color: Colors.success }]}>Rate</Text>
                    </TouchableOpacity>
                  )}

                  {c.transport?.logisticsPartner && state.user?.role !== 'logistics' && (
                    <TouchableOpacity
                      style={styles.actionGridItem}
                      onPress={async () => {
                        try {
                          setLoading(true);
                          const res = await api.startChat(
                            c.transport.logisticsPartner._id || c.transport.logisticsPartner,
                          );
                          if (res.success) {
                            setSelected(null);
                            navigation.navigate('Chat', { conversationId: res.data._id });
                          }
                        } catch (err) {
                          Alert.alert('Error', 'Failed to start chat');
                        } finally {
                          setLoading(false);
                        }
                      }}
                    >
                      <View style={[styles.gridIcon, { backgroundColor: '#673AB710' }]}>
                        <Ionicons name="chatbubble-ellipses" size={20} color="#673AB7" />
                      </View>
                      <Text style={[styles.gridLabel, { color: '#673AB7' }]}>Support</Text>
                    </TouchableOpacity>
                  )}
                </View>

                {state.user?.role === 'admin' && (
                  <TouchableOpacity
                    style={[
                      styles.btnSecondary,
                      { borderColor: Colors.adminPurple, borderWidth: 1 },
                    ]}
                    onPress={() => setTransportModalVisible(true)}
                  >
                    <Ionicons name="bus" size={20} color={Colors.adminPurple} />
                    <DynamicText style={[styles.btnSecondaryText, { color: Colors.adminPurple }]}>
                      Admin: Assign Logistics
                    </DynamicText>
                  </TouchableOpacity>
                )}

                <TouchableOpacity
                  style={styles.btnDispute}
                  onPress={() => setDisputeModalVisible(true)}
                >
                  <DynamicText style={styles.btnDisputeText}>
                    Report Issue / Raise Dispute
                  </DynamicText>
                </TouchableOpacity>

                {state.user?.role === 'logistics' && delStatus === 'scheduled' && (
                  <TouchableOpacity
                    style={[styles.btnPrimary, { backgroundColor: Colors.info, marginTop: 12 }]}
                    onPress={() => {
                      setOtpType('pickup');
                      setOtpModalVisible(true);
                    }}
                  >
                    <Ionicons name="scan-outline" size={20} color={Colors.white} />
                    <DynamicText style={styles.btnPrimaryText}>Verify Pickup (OTP)</DynamicText>
                  </TouchableOpacity>
                )}

                {state.user?.role === 'logistics' && delStatus === 'picked_up' && (
                  <TouchableOpacity
                    style={[styles.btnPrimary, { backgroundColor: Colors.success, marginTop: 12 }]}
                    onPress={() => {
                      setOtpType('delivery');
                      setOtpModalVisible(true);
                    }}
                  >
                    <Ionicons name="checkmark-done-circle" size={20} color={Colors.white} />
                    <DynamicText style={styles.btnPrimaryText}>Verify Delivery (OTP)</DynamicText>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          </ScrollView>
        </View>
      </Modal>
    );
  };

  // ── Main List Render ──────────────────────────────────────────────────────
  const renderItem = ({ item: c }: { item: any }) => {
    const cropName = c.cropName || 'Unknown Crop';
    const partyName = isBuyer ? c.farmerName || 'Farmer' : c.buyerName || 'Buyer';
    const total = c.totalAmount || 0;
    const progress = getStepProgress(c);
    const status = (c.status || 'pending').toLowerCase();
    const payStatus = (c.paymentStatus || 'pending').toLowerCase();
    const delStatus = (c.deliveryStatus || 'pending').toLowerCase();
    const STATUS_COLORS = getStatusColor(colors);
    const PAYMENT_COLORS = getPaymentColor(colors);

    return (
      <TouchableOpacity
        style={[
          styles.agreementCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
        activeOpacity={0.9}
        onPress={() => setSelected(c)}
      >
        <View style={styles.cardHeader}>
          <View style={styles.commodityBox}>
            <View style={[styles.commodityIcon, { backgroundColor: colors.primary + '10' }]}>
              <Ionicons name="leaf" size={20} color={colors.primary} />
            </View>
            <View>
              <DynamicText style={[styles.commodityName, { color: colors.text }]}>
                {cropName}
              </DynamicText>
              <View style={styles.partnerRow}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <DynamicText style={[styles.commodityParty, { color: colors.textSecondary }]}>
                    With{' '}
                  </DynamicText>
                  <DynamicText
                    style={[
                      styles.docPartyName,
                      { color: colors.text, fontSize: 13, fontWeight: '700' },
                    ]}
                  >
                    {partyName}
                  </DynamicText>
                </View>
                <View style={styles.ratingBadge}>
                  <Ionicons name="star" size={10} color={Colors.gold} />
                  <Text style={styles.ratingText}>
                    {isBuyer
                      ? typeof c.farmerRating === 'object'
                        ? c.farmerRating?.average
                        : c.farmerRating || '0.0'
                      : typeof c.buyerRating === 'object'
                        ? c.buyerRating?.average
                        : c.buyerRating || '0.0'}
                  </Text>
                </View>
              </View>
            </View>
          </View>
          <View
            style={[
              styles.cardStatusPill,
              { backgroundColor: (STATUS_COLORS[status] || colors.textLight) + '15' },
            ]}
          >
            <DynamicText
              style={[styles.cardStatusText, { color: STATUS_COLORS[status] || colors.textLight }]}
            >
              {status.toUpperCase()}
            </DynamicText>
          </View>
        </View>

        <View
          style={[styles.cardValueRow, { backgroundColor: isDark ? colors.background : '#F8F9FA' }]}
        >
          <View style={styles.valueItem}>
            <Text style={[styles.valueLabel, { color: colors.textLight }]}>Agreement Value</Text>
            <Text style={[styles.valueText, { color: colors.primary }]}>
              ₹{total.toLocaleString('en-IN')}
            </Text>
          </View>
          <View style={styles.valueItem}>
            <Text style={[styles.valueLabel, { color: colors.textLight }]}>Date Created</Text>
            <Text style={[styles.dateText, { color: colors.text }]}>
              {getFormatDate(c.createdAt)}
            </Text>
          </View>
        </View>

        {/* Life-cycle Progress */}
        <View style={styles.progressRow}>
          <View style={[styles.progressTrack, { backgroundColor: colors.border }]}>
            <View
              style={[
                styles.progressIndicator,
                { width: `${progress * 100}%`, backgroundColor: colors.primary },
              ]}
            />
          </View>
          <View style={styles.progressPoints}>
            {[
              { label: 'Escrow', active: payStatus === 'in_escrow' || payStatus === 'released' },
              {
                label: 'Transit',
                active:
                  delStatus === 'picked_up' ||
                  delStatus === 'in_transit' ||
                  delStatus === 'delivered',
              },
              { label: 'Arrival', active: delStatus === 'delivered' },
              { label: 'Closed', active: status === 'completed' },
            ].map((p, i) => (
              <View key={i} style={styles.pointBox}>
                <View
                  style={[
                    styles.pointDot,
                    { backgroundColor: colors.border },
                    p.active && { backgroundColor: colors.primary },
                  ]}
                />
                <Text
                  style={[
                    styles.pointLabel,
                    { color: colors.textLight },
                    p.active && { color: colors.primary },
                  ]}
                >
                  {p.label}
                </Text>
              </View>
            ))}
          </View>
        </View>

        <View style={[styles.cardActionArea, { borderTopColor: colors.border }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Ionicons name="document-text-outline" size={16} color={colors.textLight} />
            <Text style={[styles.viewDetailsPrompt, { color: colors.textSecondary }]}>
              {' '}
              Digital Agreement Details
            </Text>
          </View>
          {payStatus === 'in_escrow' && (
            <View style={[styles.escrowBadge, { backgroundColor: colors.success }]}>
              <Ionicons name="shield-checkmark" size={12} color={Colors.white} />
              <DynamicText style={styles.escrowBadgeText}>SECURED ESCROW</DynamicText>
            </View>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  if (loading && !refreshing && (state.contracts || []).length === 0) {
    return (
      <ScreenWrapper backgroundColor={colors.background} scrollable={false} headerTransparent>
        <LinearGradient
          colors={[colors.primary, colors.primary + 'CC']}
          style={[styles.header, { paddingTop: insets.top + 12, paddingBottom: 25 }]}
        >
          <View style={styles.headerTop}>
            <Skeleton
              width={180}
              height={28}
              variant="text"
              style={{ backgroundColor: 'rgba(255,255,255,0.2)' }}
            />
          </View>

          <View style={{ flexDirection: 'row', gap: 15, marginTop: 20 }}>
            <Skeleton
              width={80}
              height={35}
              style={{ borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.1)' }}
            />
            <Skeleton
              width={80}
              height={35}
              style={{ borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.1)' }}
            />
            <Skeleton
              width={80}
              height={35}
              style={{ borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.1)' }}
            />
          </View>
        </LinearGradient>

        <ScrollView style={{ padding: 15 }}>
          {[1, 2, 3].map((i) => (
            <View
              key={i}
              style={{
                backgroundColor: colors.surface,
                borderRadius: 24,
                padding: 20,
                marginBottom: 20,
                ...Shadows.sm,
              }}
            >
              <View
                style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 15 }}
              >
                <Skeleton width={120} height={20} />
                <Skeleton width={60} height={20} style={{ borderRadius: 8 }} />
              </View>
              <Skeleton width="100%" height={15} style={{ marginBottom: 10 }} />
              <Skeleton width="80%" height={15} style={{ marginBottom: 20 }} />
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Skeleton width={100} height={30} style={{ borderRadius: 10 }} />
                <Skeleton width={100} height={30} style={{ borderRadius: 10 }} />
              </View>
            </View>
          ))}
        </ScrollView>
      </ScreenWrapper>
    );
  }

  return (
    <ScreenWrapper backgroundColor={colors.background} scrollable={false} headerTransparent>
      {/* Premium Header */}
      <LinearGradient
        colors={[colors.primary, colors.primary + 'CC']}
        style={[styles.header, { paddingTop: insets.top + 12 }]}
      >
        <View style={styles.headerTop}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerBtn}>
            <Ionicons name="arrow-back" size={24} color={Colors.white} />
          </TouchableOpacity>
          <View style={styles.headerTitleBox}>
            <Text style={styles.headerTitle}>Agreements</Text>
            <Text style={styles.headerSubtitle}>Legal Smart Contracts Verified</Text>
          </View>
          <TouchableOpacity style={styles.headerBtn} onPress={() => navigation.navigate('Chat')}>
            <Ionicons name="chatbubbles-outline" size={22} color={Colors.white} />
          </TouchableOpacity>
        </View>
      </LinearGradient>

      {/* Tabs / Filter */}
      <View
        style={[styles.tabStrip, { backgroundColor: colors.surface, borderColor: colors.border }]}
      >
        {(['all', 'active', 'completed'] as const).map((tab) => (
          <TouchableOpacity
            key={tab}
            style={[
              styles.tabBtn,
              activeTab === tab && [
                styles.tabBtnActive,
                { backgroundColor: colors.primary + '10' },
              ],
            ]}
            onPress={() => setActiveTab(tab)}
          >
            <Text
              style={[
                styles.tabLabel,
                { color: colors.textSecondary },
                activeTab === tab && { color: colors.primary },
              ]}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {loading && !refreshing && (state.contracts || []).length === 0 ? (
        <View style={{ padding: 20 }}>
          <Skeleton height={150} style={{ marginBottom: 15 }} />
          <Skeleton height={150} style={{ marginBottom: 15 }} />
          <Skeleton height={150} style={{ marginBottom: 15 }} />
        </View>
      ) : (
        <FlatList
          data={filteredContracts}
          keyExtractor={(item) => (item.id || item._id) + activeTab}
          renderItem={renderItem}
          contentContainerStyle={styles.listContainer}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[colors.primary]}
              tintColor={colors.primary}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <View style={[styles.emptyCircle, { backgroundColor: colors.primary + '08' }]}>
                <Ionicons name="document-text-outline" size={50} color={colors.primary} />
              </View>
              <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                No agreements found for this period.
              </Text>
            </View>
          }
        />
      )}

      {renderDetail()}

      {/* Dispute Reason Modal */}
      <Modal
        visible={disputeModalVisible}
        animationType="fade"
        transparent
        onRequestClose={() => setDisputeModalVisible(false)}
      >
        <View style={styles.disputeOverlay}>
          <View style={styles.disputeContent}>
            <View style={styles.disputeHeader}>
              <Text style={styles.disputeTitle}>Raise Dispute</Text>
              <TouchableOpacity onPress={() => setDisputeModalVisible(false)}>
                <Ionicons name="close" size={24} color={Colors.textLight} />
              </TouchableOpacity>
            </View>

            <Text style={styles.disputeLabel}>Please describe the issue in detail:</Text>
            <TextInput
              style={[
                styles.disputeInput,
                {
                  backgroundColor: isDark ? colors.background : '#F8F9FA',
                  color: colors.text,
                  borderColor: colors.border,
                },
              ]}
              placeholder="e.g. Quality not as described, Delivery delayed, etc."
              placeholderTextColor={colors.textLight}
              multiline
              numberOfLines={4}
              value={disputeReason}
              onChangeText={setDisputeReason}
            />

            <TouchableOpacity
              style={[styles.btnPrimary, { backgroundColor: colors.error, marginTop: 20 }]}
              onPress={handleRaiseDispute}
              disabled={disputing}
            >
              {disputing ? (
                <ActivityIndicator color={Colors.white} />
              ) : (
                <>
                  <Ionicons name="alert-circle" size={20} color={Colors.white} />
                  <Text style={styles.btnPrimaryText}>Confirm Dispute</Text>
                </>
              )}
            </TouchableOpacity>

            <Text style={[styles.disputeWarning, { color: colors.textLight }]}>
              Note: Misuse of the dispute system may lead to account suspension.
            </Text>
          </View>
        </View>
      </Modal>
      {/* Review Modal */}
      <Modal
        visible={reviewModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setReviewModalVisible(false)}
      >
        <View style={styles.disputeOverlay}>
          <View style={[styles.disputeContent, { backgroundColor: colors.surface }]}>
            <View style={styles.disputeHeader}>
              <Text style={[styles.disputeTitle, { color: colors.text }]}>
                Rate Your Experience
              </Text>
              <TouchableOpacity onPress={() => setReviewModalVisible(false)}>
                <Ionicons name="close" size={24} color={colors.textLight} />
              </TouchableOpacity>
            </View>

            <View style={styles.ratingRow}>
              {[1, 2, 3, 4, 5].map((star) => (
                <TouchableOpacity key={star} onPress={() => setReviewRating(star)}>
                  <Ionicons
                    name={star <= reviewRating ? 'star' : 'star-outline'}
                    size={36}
                    color={star <= reviewRating ? '#FFD700' : Colors.textLight}
                  />
                </TouchableOpacity>
              ))}
            </View>

            <Text style={[styles.disputeLabel, { color: colors.textSecondary, marginTop: 20 }]}>
              Any specific feedback?
            </Text>
            <TextInput
              style={[
                styles.disputeInput,
                {
                  backgroundColor: isDark ? colors.background : '#F8F9FA',
                  color: colors.text,
                  borderColor: colors.border,
                },
              ]}
              placeholder="How was the quality? Any issues with delivery or payment?"
              placeholderTextColor={colors.textLight}
              multiline
              numberOfLines={4}
              value={reviewComment}
              onChangeText={setReviewComment}
            />

            <TouchableOpacity
              style={[styles.btnPrimary, { marginTop: 20 }]}
              onPress={handleReview}
              disabled={submittingReview}
            >
              {submittingReview ? (
                <ActivityIndicator color={Colors.white} />
              ) : (
                <Text style={styles.btnPrimaryText}>Submit Review</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
      {/* Transport Selection Modal */}
      <Modal
        visible={transportModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setTransportModalVisible(false)}
      >
        <View style={styles.disputeOverlay}>
          <View style={styles.disputeContent}>
            <View style={styles.disputeHeader}>
              <Text style={styles.disputeTitle}>Assign Transport Partner</Text>
              <TouchableOpacity onPress={() => setTransportModalVisible(false)}>
                <Ionicons name="close" size={24} color={Colors.textLight} />
              </TouchableOpacity>
            </View>

            <Text style={styles.disputeLabel}>Select a delivery partner for this contract:</Text>

            {transports.length > 0 ? (
              <FlatList
                data={transports}
                keyExtractor={(item) => item._id}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={styles.transportOption}
                    onPress={() => handleAssignTransport(item._id)}
                  >
                    <View style={styles.transportInfo}>
                      <Text style={styles.transportName}>{item.name}</Text>
                      <Text style={styles.transportDetails}>
                        {item.type.toUpperCase()} • ₹{item.baseRate} base
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={20} color={Colors.textLight} />
                  </TouchableOpacity>
                )}
                style={{ maxHeight: 300, marginTop: 10 }}
              />
            ) : (
              <View style={{ padding: 20, alignItems: 'center' }}>
                <Text style={{ color: Colors.textLight }}>No active transport partners found.</Text>
                <TouchableOpacity
                  onPress={() => {
                    setTransportModalVisible(false);
                    navigation.navigate('AdminTransport');
                  }}
                  style={{ marginTop: 10 }}
                >
                  <Text style={{ color: Colors.adminPurple, fontWeight: '700' }}>
                    Manage Transport Partners
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {settingTransport && (
              <ActivityIndicator
                size="small"
                color={Colors.adminPurple}
                style={{ marginTop: 15 }}
              />
            )}
          </View>
        </View>
      </Modal>

      {/* OTP Verification Modal */}
      <Modal
        visible={otpModalVisible}
        animationType="fade"
        transparent
        onRequestClose={() => setOtpModalVisible(false)}
      >
        <View style={styles.disputeOverlay}>
          <View style={styles.disputeContent}>
            <View style={styles.disputeHeader}>
              <Text style={styles.disputeTitle}>Verify {otpType.toUpperCase()}</Text>
              <TouchableOpacity onPress={() => setOtpModalVisible(false)}>
                <Ionicons name="close" size={24} color={Colors.textLight} />
              </TouchableOpacity>
            </View>

            <Text style={styles.disputeLabel}>
              Ask the {otpType === 'pickup' ? 'Farmer' : 'Buyer'} for the 6-digit verification code.
            </Text>

            <TextInput
              style={[
                styles.disputeInput,
                { height: 60, fontSize: 24, textAlign: 'center', letterSpacing: 8 },
              ]}
              placeholder="000000"
              keyboardType="number-pad"
              maxLength={6}
              value={otpValue}
              onChangeText={setOtpValue}
              autoFocus
            />

            <TouchableOpacity
              style={[
                styles.btnPrimary,
                { marginTop: 20 },
                (otpValue.length < 6 || verifyingOtp) && { opacity: 0.6 },
              ]}
              onPress={handleVerifyOtp}
              disabled={otpValue.length < 6 || verifyingOtp}
            >
              {verifyingOtp ? (
                <ActivityIndicator color={Colors.white} />
              ) : (
                <>
                  <Ionicons name="shield-checkmark-outline" size={20} color={Colors.white} />
                  <Text style={styles.btnPrimaryText}>Verify OTP</Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.btnSecondary, { marginTop: 12, borderStyle: 'dashed' }]}
              onPress={handleResendOtp}
              disabled={resendingOtp}
            >
              {resendingOtp ? (
                <ActivityIndicator color={Colors.primary} />
              ) : (
                <>
                  <Ionicons name="refresh-outline" size={18} color={Colors.primary} />
                  <Text style={[styles.btnSecondaryText, { color: Colors.primary }]}>
                    Resend OTP to {otpType === 'pickup' ? 'Farmer' : 'Buyer'}
                  </Text>
                </>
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
    paddingHorizontal: 20,
    paddingBottom: 40,
    borderBottomLeftRadius: 36,
    borderBottomRightRadius: 36,
    ...Shadows.md,
  },
  headerTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  headerBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitleBox: { alignItems: 'center' },
  headerTitle: { fontSize: 22, fontWeight: '900', color: Colors.white, letterSpacing: 0.5 },
  headerSubtitle: { fontSize: 11, color: 'rgba(255,255,255,0.7)', fontWeight: '600', marginTop: 2 },

  tabStrip: {
    flexDirection: 'row',
    backgroundColor: Colors.white,
    marginHorizontal: 25,
    marginTop: -25,
    borderRadius: 18,
    padding: 6,
    ...Shadows.md,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.05)',
  },
  tabBtn: { flex: 1, paddingVertical: 12, alignItems: 'center', borderRadius: 14 },
  tabBtnActive: { backgroundColor: Colors.primary + '10' },
  tabLabel: { fontSize: 14, fontWeight: '700', color: Colors.textSecondary },
  tabLabelActive: { color: Colors.primary },

  listContainer: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 100 },
  centerRef: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingTop: 100 },
  emptyContainer: { alignItems: 'center', marginTop: 60, paddingHorizontal: 40 },
  emptyCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: Colors.primary + '08',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  emptyText: { fontSize: 15, color: Colors.textSecondary, textAlign: 'center', fontWeight: '500' },

  agreementCard: {
    backgroundColor: Colors.white,
    borderRadius: 28,
    padding: 20,
    marginBottom: 20,
    ...Shadows.sm,
    borderWidth: 1.5,
    borderColor: '#F1F3F5',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 20,
  },
  commodityBox: { flexDirection: 'row', gap: 12, flex: 1 },
  commodityIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: Colors.primary + '08',
    justifyContent: 'center',
    alignItems: 'center',
  },
  commodityName: { fontSize: 18, fontWeight: '800', color: Colors.text },
  commodityParty: { fontSize: 12, color: Colors.textSecondary, fontWeight: '500', marginTop: 2 },
  cardStatusPill: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  cardStatusText: { fontSize: 10, fontWeight: '900', letterSpacing: 0.5 },

  cardValueRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
    backgroundColor: '#F8F9FA',
    padding: 14,
    borderRadius: 16,
  },
  valueItem: { flex: 1 },
  valueLabel: {
    fontSize: 10,
    color: Colors.textLight,
    fontWeight: '800',
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  valueText: { fontSize: 17, fontWeight: '900', color: Colors.primary },
  dateText: { fontSize: 14, fontWeight: '700', color: Colors.text },

  progressRow: { marginBottom: 15 },
  progressTrack: { height: 6, backgroundColor: '#E9ECEF', borderRadius: 3, marginBottom: 8 },
  progressIndicator: { height: '100%', backgroundColor: Colors.primary, borderRadius: 3 },
  progressPoints: { flexDirection: 'row', justifyContent: 'space-between' },
  pointBox: { alignItems: 'center' },
  pointDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#CED4DA', marginBottom: 4 },
  pointDotActive: { backgroundColor: Colors.primary },
  pointLabel: {
    fontSize: 9,
    color: Colors.textLight,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  pointLabelActive: { color: Colors.primary },
  escrowBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.success,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    marginLeft: 10,
  },
  escrowBadgeText: {
    fontSize: 9,
    fontWeight: '900',
    color: Colors.white,
    letterSpacing: 0.5,
  },

  cardActionArea: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#F1F3F5',
    paddingTop: 12,
  },
  viewDetailsPrompt: { fontSize: 13, fontWeight: '800', color: Colors.textSecondary },

  // Detail Modal Styles
  modalRoot: { flex: 1, backgroundColor: '#F9FBFA' },
  modalHeader: {
    paddingHorizontal: 20,
    paddingBottom: 35,
    borderBottomLeftRadius: 36,
    borderBottomRightRadius: 36,
    ...Shadows.md,
  },
  modalHeaderNav: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalCloseBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalHeaderTitle: { fontSize: 18, fontWeight: '800', color: Colors.white },
  modalMeta: { alignItems: 'center' },
  modalID: { fontSize: 24, fontWeight: '900', color: Colors.white, letterSpacing: 1 },
  modalBadgeRow: { marginTop: 10 },
  securityBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.15)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  securityText: { fontSize: 11, color: Colors.white, fontWeight: '700' },

  modalScroll: { flex: 1, padding: 20 },
  docWrapper: { backgroundColor: Colors.white, borderRadius: 32, padding: 24, ...Shadows.md },
  docSection: { marginBottom: 30 },
  docSectionTitle: {
    fontSize: 11,
    fontWeight: '900',
    color: Colors.textLight,
    textTransform: 'uppercase',
    letterSpacing: 1.5,
    marginBottom: 20,
  },
  docPartiesRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  docPartyBox: { flex: 1, alignItems: 'center' },
  docPartyIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#F8F9FA',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#F1F3F5',
  },
  docPartyRole: {
    fontSize: 10,
    fontWeight: '800',
    color: Colors.textLight,
    textTransform: 'uppercase',
  },
  docPartyName: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.text,
    marginTop: 4,
    textAlign: 'center',
  },
  docPartyConnector: { flex: 0.5, alignItems: 'center' },
  connectorLine: {
    position: 'absolute',
    top: 28,
    width: '100%',
    height: 2,
    backgroundColor: Colors.primary + '20',
  },
  connectorIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.primary + '30',
    justifyContent: 'center',
    alignItems: 'center',
  },

  provisionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  provisionItem: {
    width: (width - 100) / 2,
    backgroundColor: '#F8F9FA',
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#EDF2F7',
  },
  provisionLabel: { fontSize: 11, color: Colors.textLight, fontWeight: '700', marginBottom: 6 },
  provisionValue: { fontSize: 15, fontWeight: '800', color: Colors.text },

  summaryTotalBox: {
    marginTop: 15,
    backgroundColor: Colors.primary + '08',
    padding: 20,
    borderRadius: 22,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.primary + '15',
  },
  summaryTotalLabel: { fontSize: 12, fontWeight: '700', color: Colors.primary, marginBottom: 4 },
  summaryTotalValue: { fontSize: 26, fontWeight: '900', color: Colors.primary },

  statusInfoRow: { flexDirection: 'row', gap: 15 },
  statusInfoItem: { flex: 1 },
  statusInfoLabel: { fontSize: 11, color: Colors.textLight, fontWeight: '700', marginBottom: 8 },
  statusInfoBadge: { padding: 12, borderRadius: 14, alignItems: 'center' },
  statusInfoBadgeText: { fontSize: 12, fontWeight: '900' },

  modalActions: { gap: 12, marginTop: 10 },
  btnPrimary: {
    flexDirection: 'row',
    height: 64,
    backgroundColor: Colors.primary,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    ...Shadows.md,
  },
  btnPrimaryText: { fontSize: 16, fontWeight: '900', color: Colors.white },
  btnSecondary: {
    flexDirection: 'row',
    height: 58,
    backgroundColor: Colors.white,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1.5,
    borderColor: '#E9ECEF',
  },
  btnSecondaryText: { fontSize: 14, fontWeight: '800', color: Colors.text },
  btnDispute: { alignItems: 'center', paddingTop: 10 },
  btnDisputeText: { fontSize: 13, fontWeight: '800', color: Colors.error },

  disputeOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    padding: 20,
  },
  disputeContent: { backgroundColor: Colors.white, borderRadius: 28, padding: 24, ...Shadows.lg },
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
  disputeWarning: {
    fontSize: 11,
    color: Colors.textLight,
    marginTop: 15,
    textAlign: 'center',
    fontStyle: 'italic',
  },

  // Transport selection styles
  transportOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F3F5',
  },
  transportInfo: { flex: 1 },
  transportName: { fontSize: 16, fontWeight: '700', color: Colors.text },
  transportDetails: { fontSize: 12, color: Colors.textLight, marginTop: 2 },

  partnerRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: Colors.gold + '15',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  ratingText: { fontSize: 10, fontWeight: '800', color: '#B8860B' },
  docRatingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: Colors.gold + '15',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    marginTop: 4,
  },
  docRatingText: { fontSize: 11, fontWeight: '800', color: '#B8860B' },
  ratingRow: { flexDirection: 'row', justifyContent: 'center', gap: 12, marginVertical: 10 },

  // New Premium Styles
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
  },
  stepItem: { alignItems: 'center', zIndex: 2 },
  stepIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F1F3F5',
    borderWidth: 2,
    borderColor: '#E9ECEF',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 6,
  },
  stepLabelText: { fontSize: 10, color: Colors.textLight, fontWeight: '600' },
  stepLineShort: { flex: 1, height: 2, backgroundColor: '#E9ECEF', marginTop: -18 },

  partiesContainer: { gap: 0 },
  partyDetailCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8F9FA',
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#EDF2F7',
    gap: 15,
  },
  partyAvatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#E8F5E9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: { fontSize: 20, fontWeight: '900', color: '#2E7D32' },
  partyRoleLabel: { fontSize: 10, fontWeight: '800', color: '#2E7D32', textTransform: 'uppercase' },
  partyMainName: { fontSize: 16, fontWeight: '700', color: Colors.text },
  partyLinkLine: { height: 40, width: 50, alignItems: 'center' },
  vLine: { width: 2, height: '100%', backgroundColor: Colors.primary + '20' },
  linkIconCircle: {
    position: 'absolute',
    top: 10,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.primary + '30',
    justifyContent: 'center',
    alignItems: 'center',
  },

  logisticsSummary: { gap: 8 },
  logisticsRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logisticsVal: { fontSize: 13, color: Colors.textSecondary },
  statusBadgeSmall: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  statusBadgeTextSmall: { fontSize: 9, fontWeight: '900', color: Colors.white },

  provisionsDoc: {
    backgroundColor: '#FDFDFD',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#F1F3F5',
    gap: 12,
  },
  provisionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  provisionLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  provisionLabelText: { fontSize: 13, color: Colors.textSecondary, fontWeight: '500' },
  provisionValueText: { fontSize: 14, fontWeight: '700', color: Colors.text },

  finalBillBox: {
    marginTop: 20,
    backgroundColor: Colors.primary + '05',
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: Colors.primary + '10',
  },
  billRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  billLabel: { fontSize: 13, color: Colors.textSecondary, fontWeight: '600' },
  billValue: { fontSize: 14, fontWeight: '700', color: Colors.text },
  billDivider: { height: 1, backgroundColor: Colors.primary + '10', marginVertical: 12 },
  billTotalValue: { fontSize: 24, fontWeight: '900', color: Colors.primary },

  stateContainer: { flexDirection: 'row', gap: 12 },
  stateItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 18,
  },
  stateLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.textLight,
    textTransform: 'uppercase',
  },
  stateValue: { fontSize: 13, fontWeight: '800' },

  actionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 10 },
  actionGridItem: {
    width: (width - 64) / 3,
    backgroundColor: '#F8F9FA',
    borderRadius: 20,
    padding: 15,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#EDF2F7',
  },
  gridIcon: {
    width: 44,
    height: 44,
    borderRadius: 15,
    backgroundColor: Colors.white,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
    ...Shadows.sm,
  },
  gridLabel: { fontSize: 11, fontWeight: '700', color: Colors.textSecondary },
});
