import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Dimensions,
  ActivityIndicator,
  Platform,
  Linking,
  TextInput,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Colors, FontSize, Spacing, BorderRadius, Shadows } from '../../constants/theme';
import { useApp } from '../../store/AppContext';
import api from '../../services/api';
import * as WebBrowser from 'expo-web-browser';
import { useStripe } from '@stripe/stripe-react-native';

/**
 * PaymentScreen — Stripe Integration
 *
 * Install dependency:
 *   npx expo install react-native-razorpay
 *   # or if using bare workflow:
 *   npm install react-native-razorpay
 *
 * For Expo managed workflow use expo-web-browser to open Stripe
 * web checkout (works on both Android and iOS simulator/device).
 *
 * Flow:
 *  Step 1 — choose_type: Advance (Escrow) or Pay on Delivery
 *  Step 2 — review:      Order summary + breakdown
 *  Step 3 — processing:  Stripe checkout opens
 *  Step 4 — success / cod_confirmed
 */

const { width } = Dimensions.get('window');

type PayStep = 'choose_type' | 'review' | 'processing' | 'location_confirm' | 'success';
type PayType = 'advance' | null;

export default function PaymentScreen({ navigation, route }: any) {
  const insets = useSafeAreaInsets();
  const { state, dispatch } = useApp();
  const { initPaymentSheet, presentPaymentSheet } = useStripe();

  const {
    contractId: paramContractId,
    totalAmount: paramTotal,
    cropName: paramCrop,
    farmerName: paramFarmer,
    quantity: paramQty,
    pricePerKg: paramPrice,
  } = route?.params || {};

  // Try to find the contract in local state
  const localContract = paramContractId
    ? state.contracts.find((c: any) => c._id === paramContractId || c.id === paramContractId)
    : state.contracts[0];

  const [contract, setContract] = useState<any>(localContract || null);
  const [step, setStep] = useState<PayStep>('choose_type');
  const [payType, setPayType] = useState<PayType>(null);
  const [loading, setLoading] = useState(false);
  const [txnId, setTxnId] = useState('');
  const [payMethod, setPayMethod] = useState('');
  const [deliveryLocation, setDeliveryLocation] = useState({
    latitude: 0,
    longitude: 0,
    address: '',
  });

  const paymentStatus = contract?.payment?.status;

  // Load contract from API if not in local state
  useEffect(() => {
    if (!contract && paramContractId) {
      api
        .getContractById(paramContractId)
        .then((res: any) => {
          if (res.success) setContract(res.data.contract);
        })
        .catch((e: any) => console.error('Load contract:', e));
    }
  }, [contract, paramContractId]);

  useEffect(() => {
    if (!contract || step !== 'choose_type') return;

    if (paymentStatus === 'awaiting_payment') {
      setStep('review');
    } else if (['in_escrow', 'released', 'refunded'].includes(paymentStatus)) {
      setStep('success');
    }
  }, [contract, paymentStatus, step]);

  const transportStatus = contract?.transport?.status || 'none';
  const logisticsFee = contract?.terms?.logisticsFee || 0;

  // Display values — prefer DB contract, fall back to route params
  const cropName = contract?.cropName || contract?.terms?.cropName || paramCrop || 'Crop';
  const farmerName = contract?.farmerName || contract?.terms?.farmerName || paramFarmer || 'Farmer';
  const quantity = contract?.quantity || contract?.terms?.quantity || paramQty || 0;
  const pricePerKg = contract?.pricePerKg || contract?.terms?.pricePerKg || paramPrice || 0;
  const totalAmount = contract?.totalAmount || contract?.terms?.totalAmount || paramTotal || 0;
  const platformFee = parseFloat((totalAmount * 0.02).toFixed(2));
  const gstOnFee = 0; // Removed as per farmer rules
  const grandTotal = parseFloat((totalAmount + platformFee + logisticsFee).toFixed(2));

  const contractId = contract?._id || contract?.id || paramContractId;

  // Loading spinner while contract is being fetched
  if (!contract && !paramTotal) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={Colors.primary} />
        <Text style={styles.loadingText}>Loading contract…</Text>
      </View>
    );
  }

  // ── Step 1: Choose payment type ─────────────────────────────────────────────
  const handleChooseType = async (type: PayType) => {
    setPayType(type);
    if (!contractId) {
      Alert.alert('Error', 'Contract ID not found. Please go back and try again.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.client.post(`/contracts/${contractId}/payment/choose`, {
        paymentType: type,
      });
      if (res.data.success) {
        setContract(res.data.data?.contract || contract);
        setStep('review');
      } else {
        Alert.alert('Error', res.data.message || 'Failed to set payment type');
      }
    } catch (err: any) {
      Alert.alert('Error', api.handleError(err).message);
    } finally {
      setLoading(false);
    }
  };

  // ── Step 2: Open Stripe Payment Sheet ──────────────────────────────────────
  const handleStripePayment = async () => {
    const allowed = ['awaiting_buyer', 'awaiting_payment', 'pending'];
    if (!contract || !allowed.includes(paymentStatus)) {
      Alert.alert(
        'Payment not available',
        'This contract is not currently eligible for advance payment.',
      );
      return;
    }

    setLoading(true);
    try {
      // 1. Create Payment Intent on server
      const res = await api.initiatePayment(contractId);
      if (!res.success) throw new Error(res.message || 'Intent creation failed');

      const { clientSecret, paymentIntentId, amount, currency } = res.data;

      // 2. Initialize Payment Sheet
      const { error: initError } = await initPaymentSheet({
        paymentIntentClientSecret: clientSecret,
        merchantDisplayName: 'KrushiMitra',
        returnURL: 'krushimitra://payment-success',
        allowsDelayedPaymentMethods: true,
        defaultBillingDetails: {
          name: state.user?.name,
          email: state.user?.email,
          phone: state.user?.phone,
        },
      });

      if (initError) {
        Alert.alert('Initialization failed', initError.message);
        return;
      }

      // 3. Present Payment Sheet
      const { error: presentError } = await presentPaymentSheet();

      if (presentError) {
        if (presentError.code !== 'Canceled') {
          Alert.alert(`Payment failed`, presentError.message);
        }
        return;
      }

      // 4. Verification (Optional if relying solely on hooks, but good for immediate UI feedback)
      setStep('processing');
      const verifyRes = await api.confirmPayment({ paymentIntentId, contractId });

      if (verifyRes.success) {
        setTxnId(paymentIntentId);
        setPayMethod('Stripe');
        setStep('location_confirm');

        // Update local state
        dispatch({ type: 'UPDATE_CONTRACT', payload: { ...contract, paymentStatus: 'in_escrow' } });
        dispatch({
          type: 'ADD_NOTIFICATION',
          payload: {
            id: `pay_${Date.now()}`,
            title: '💳 Payment Secured in Escrow!',
            body: `₹${grandTotal.toLocaleString('en-IN')} secured for ${cropName}.`,
            type: 'payment',
            read: false,
            createdAt: new Date().toISOString(),
          },
        });
      } else {
        throw new Error(verifyRes.message || 'Payment verification failed');
      }
    } catch (err: any) {
      setStep('review');
      Alert.alert('Payment Error', api.handleError(err).message);
    } finally {
      setLoading(false);
    }
  };

  // ── Release escrow after delivery ────────────────────────────────────────────
  const handleReleaseEscrow = async () => {
    Alert.alert(
      'Confirm Delivery',
      'Have you received the goods in good condition? Confirming will release payment to the farmer.',
      [
        { text: 'Not Yet', style: 'cancel' },
        {
          text: 'Yes, Release Payment',
          onPress: async () => {
            setLoading(true);
            try {
              const res = await api.client.post(`/payments/${contractId}/release`);
              if (res.data.success) {
                Alert.alert('Payment Released!', 'Farmer has been notified and payment credited.');
                navigation.navigate('Contracts');
              } else {
                Alert.alert('Error', res.data.message);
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

  // ─────────────────────────────── RENDER ────────────────────────────────────

  if (step === 'location_confirm') {
    return (
      <View style={{ flex: 1, backgroundColor: Colors.background }}>
        <LinearGradient
          colors={[Colors.primaryDark, Colors.primary]}
          style={[styles.header, { paddingTop: insets.top + 12 }]}
        >
          <Text style={styles.headerTitle}>Confirm Delivery Address</Text>
        </LinearGradient>

        <ScrollView
          contentContainerStyle={{ padding: Spacing.md }}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.orderCard}>
            <Text style={[styles.sectionTitle, { color: Colors.text, marginBottom: 16 }]}>
              Where should we deliver?
            </Text>

            <Text style={styles.receiptLabel}>Manual Entry *</Text>
            <TextInput
              placeholder="House No, Street, Village, Pincode"
              placeholderTextColor={Colors.textLight}
              value={deliveryLocation.address}
              onChangeText={(text) => setDeliveryLocation((prev) => ({ ...prev, address: text }))}
              style={styles.inputField}
              multiline
            />

            <TouchableOpacity
              style={[
                styles.locationBtn,
                deliveryLocation.latitude !== 0 && styles.locationBtnActive,
              ]}
              onPress={async () => {
                const { status } =
                  await require('expo-location').requestForegroundPermissionsAsync();
                if (status !== 'granted') {
                  Alert.alert('Permission denied', 'Location permission is required.');
                  return;
                }
                setLoading(true);
                try {
                  const loc = await require('expo-location').getCurrentPositionAsync({});
                  const [addr] = await require('expo-location').reverseGeocodeAsync({
                    latitude: loc.coords.latitude,
                    longitude: loc.coords.longitude,
                  });
                  let readable = 'Location Verified';
                  if (addr) {
                    readable =
                      `${addr.name || ''}, ${addr.street || ''}, ${addr.city || ''}, ${addr.region || ''} ${addr.postalCode || ''}`
                        .trim()
                        .replace(/^, |, $/g, '');
                  }
                  setDeliveryLocation({
                    latitude: loc.coords.latitude,
                    longitude: loc.coords.longitude,
                    address: readable,
                  });
                } catch (e) {
                  Alert.alert('Error', 'Could not detect location');
                } finally {
                  setLoading(false);
                }
              }}
              activeOpacity={0.7}
            >
              <Ionicons name="location" size={20} color={Colors.white} />
              <Text style={styles.locationBtnText}>
                {deliveryLocation.latitude !== 0
                  ? 'Auto-Detect Verified'
                  : 'Auto-Detect My Location'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.primaryActionBtn, { backgroundColor: Colors.primary, marginTop: 20 }]}
              onPress={async () => {
                if (!deliveryLocation.address) {
                  Alert.alert('Required', 'Please provide a delivery address.');
                  return;
                }
                setLoading(true);
                try {
                  const res = await api.updateContractLocation(contractId, {
                    address: deliveryLocation.address,
                    lat: deliveryLocation.latitude,
                    lng: deliveryLocation.longitude,
                  });
                  if (res.success) {
                    setStep('success');
                  } else {
                    Alert.alert('Error', res.message || 'Failed to save address');
                  }
                } catch (e) {
                  Alert.alert('Error', 'Failed to update delivery address on server');
                } finally {
                  setLoading(false);
                }
              }}
            >
              <Text style={styles.primaryActionBtnText}>Confirm & View Receipt</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </View>
    );
  }

  if (step === 'processing') {
    return (
      <View style={{ flex: 1 }}>
        <LinearGradient colors={[Colors.primaryDark, Colors.primary]} style={styles.fullscreen}>
          <View style={styles.processingContent}>
            <View style={styles.processingCircle}>
              <Ionicons name="shield-checkmark" size={52} color={Colors.white} />
            </View>
            <Text style={styles.processingTitle}>Opening Stripe</Text>
            <Text style={styles.processingSubtitle}>Secure payment gateway…</Text>
            <ActivityIndicator
              size="large"
              color="rgba(255,255,255,0.8)"
              style={{ marginTop: 24 }}
            />
            <Text style={styles.processingNote}>Complete the payment in Stripe to continue</Text>
          </View>
        </LinearGradient>
      </View>
    );
  }

  if (step === 'success') {
    return (
      <LinearGradient colors={['#1B5E20', '#2E7D32']} style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={[styles.successContent, { paddingTop: insets.top + 24 }]}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.successCircle}>
            <Ionicons name="checkmark-done" size={60} color={Colors.white} />
          </View>
          <Text style={styles.successTitle}>Payment Secured!</Text>
          <Text style={styles.successAmount}>₹{grandTotal.toLocaleString('en-IN')}</Text>

          <View style={styles.receiptCard}>
            <Text style={styles.receiptHeader}>Payment Receipt</Text>
            {[
              ['Payment ID', txnId],
              ['Commodity', cropName],
              ['Seller', farmerName],
              ['Quantity', `${quantity} kg`],
              ['Rate', `₹${pricePerKg}/kg`],
              ['Commodity Value', `₹${totalAmount.toLocaleString('en-IN')}`],
              ['Platform Fee', `₹${platformFee.toLocaleString('en-IN')}`],
              ['Grand Total', `₹${grandTotal.toLocaleString('en-IN')}`],
              ['Payment Mode', 'Advance — Stripe'],
              ['Status', '🔒 In Escrow'],
            ].map(([label, value]) => (
              <View key={label} style={styles.receiptRow}>
                <Text style={styles.receiptLabel}>{label}</Text>
                <Text
                  style={[styles.receiptValue, label === 'Status' && { color: Colors.success }]}
                  numberOfLines={1}
                >
                  {value}
                </Text>
              </View>
            ))}
          </View>

          <View style={styles.escrowInfoCard}>
            <Ionicons name="information-circle-outline" size={18} color="rgba(255,255,255,0.85)" />
            <Text style={styles.escrowNote}>
              Funds are held securely. Once you receive and inspect the goods, tap "Release to
              Farmer" to complete the trade.
            </Text>
          </View>

          <TouchableOpacity
            style={styles.releaseBtn}
            onPress={handleReleaseEscrow}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color={Colors.primaryDark} />
            ) : (
              <>
                <Ionicons name="checkmark-circle-outline" size={20} color={Colors.primaryDark} />
                <Text style={styles.releaseBtnText}>Release to Farmer</Text>
              </>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.primaryActionBtn}
            onPress={() => navigation.navigate('Contracts')}
          >
            <Text style={styles.primaryActionBtnText}>View Contract</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.ghostBtn} onPress={() => navigation.navigate('Home')}>
            <Text style={styles.ghostBtnText}>Back to Market</Text>
          </TouchableOpacity>
        </ScrollView>
      </LinearGradient>
    );
  }

  // ── Choose payment type ──────────────────────────────────────────────────────
  if (step === 'choose_type') {
    return (
      <View style={{ flex: 1, backgroundColor: Colors.background }}>
        <LinearGradient
          colors={[Colors.primaryDark, Colors.primary]}
          style={[styles.header, { paddingTop: insets.top + 12 }]}
        >
          <TouchableOpacity onPress={() => navigation.goBack()} hitSlop={10}>
            <Ionicons name="arrow-back" size={24} color={Colors.white} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Order Confirmation</Text>
          <View style={styles.stripeBadge}>
            <Text style={styles.stripeBadgeText}>KrushiMitra</Text>
          </View>
        </LinearGradient>

        <ScrollView
          contentContainerStyle={{ padding: Spacing.md, paddingBottom: 120 }}
          showsVerticalScrollIndicator={false}
        >
          {/* Order summary */}
          <View style={styles.orderCard}>
            <View style={styles.orderRow}>
              <View style={styles.cropThumb}>
                <Text style={{ fontSize: 24 }}>🌾</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.orderName}>{cropName}</Text>
                <Text style={styles.orderSub}>
                  {quantity} kg · ₹{pricePerKg}/kg
                </Text>
                <Text style={styles.orderFarmer}>Seller: {farmerName}</Text>
              </View>
              <Text style={styles.orderPrice}>₹{totalAmount.toLocaleString('en-IN')}</Text>
            </View>
          </View>

          {transportStatus === 'none' || transportStatus === 'rejected' ? (
            <View style={styles.transportPrompt}>
              <View style={styles.transportHeader}>
                <Ionicons name="bus" size={28} color={Colors.primary} />
                <Text style={styles.transportTitle}>Logistics Required</Text>
              </View>
              <Text style={styles.transportDesc}>
                Before you can pay, you must select a transport partner to deliver the goods from
                the farmer to your location.
              </Text>
              {transportStatus === 'rejected' && (
                <View style={styles.rejectedPill}>
                  <Text style={styles.rejectedText}>Previous request was declined</Text>
                </View>
              )}
              <TouchableOpacity
                style={styles.findTransportBtn}
                onPress={() => navigation.navigate('TransportSelection', { contractId, quantity })}
              >
                <Text style={styles.findTransportText}>Find Available Trucks</Text>
                <Ionicons name="arrow-forward" size={18} color={Colors.white} />
              </TouchableOpacity>
            </View>
          ) : transportStatus === 'requested' ? (
            <View style={styles.transportPrompt}>
              <View style={styles.transportHeader}>
                <ActivityIndicator size="small" color={Colors.primary} />
                <Text style={styles.transportTitle}>Transport Requested</Text>
              </View>
              <Text style={styles.transportDesc}>
                Awaiting confirmation from the truck owner. You will be notified once they approve
                the job.
              </Text>
              <View style={styles.waitingPill}>
                <Text style={styles.waitingText}>Pending Logistics Approval</Text>
              </View>
              <TouchableOpacity
                style={[styles.findTransportBtn, { backgroundColor: '#ECEFF1' }]}
                onPress={() => {
                  setLoading(true);
                  api.getContractById(contractId).then((res) => {
                    if (res.success) setContract(res.data.contract);
                    setLoading(false);
                  });
                }}
              >
                <Text style={[styles.findTransportText, { color: '#607D8B' }]}>Check Status</Text>
                <Ionicons name="refresh" size={18} color="#607D8B" />
              </TouchableOpacity>
            </View>
          ) : (
            <>
              <Text style={[styles.sectionTitle, { marginTop: 24, marginBottom: 16 }]}>
                Ready for Payment
              </Text>

              <TouchableOpacity
                style={[styles.payTypeCard, payType === 'advance' && styles.payTypeCardActive]}
                onPress={() => !loading && handleChooseType('advance')}
                activeOpacity={0.85}
              >
                <View style={[styles.payTypeIconBg, { backgroundColor: Colors.primary + '15' }]}>
                  <Ionicons name="shield-checkmark" size={30} color={Colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.payTypeTitle}>Advance Payment</Text>
                  <Text style={styles.payTypeSubtitle}>Integrated Crop + Logistics</Text>
                  <Text style={styles.payTypeDesc}>
                    Pay ₹{grandTotal.toLocaleString('en-IN')} now. Funds held in escrow, including
                    transport fee of ₹{logisticsFee}.
                  </Text>
                  <View style={styles.payTypePill}>
                    <Ionicons name="star" size={10} color={Colors.primary} />
                    <Text style={styles.payTypePillText}>Verified Transport Confirmed</Text>
                  </View>
                </View>
                <Ionicons name="chevron-forward" size={22} color={Colors.primary} />
              </TouchableOpacity>
            </>
          )}

          {loading && (
            <ActivityIndicator size="large" color={Colors.primary} style={{ marginTop: 24 }} />
          )}
        </ScrollView>
      </View>
    );
  }

  // ── Review + Pay (Advance flow) ──────────────────────────────────────────────
  return (
    <View style={{ flex: 1, backgroundColor: Colors.background }}>
      <LinearGradient
        colors={[Colors.primaryDark, Colors.primary]}
        style={[styles.header, { paddingTop: insets.top + 12 }]}
      >
        <TouchableOpacity onPress={() => setStep('choose_type')} hitSlop={10}>
          <Ionicons name="arrow-back" size={24} color={Colors.white} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Secure Checkout</Text>
        <View style={styles.stripeBadge}>
          <Text style={styles.stripeBadgeText}>Stripe</Text>
        </View>
      </LinearGradient>

      <ScrollView
        contentContainerStyle={{ paddingBottom: 140 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Order summary */}
        <View style={[styles.section, { marginTop: 20 }]}>
          <Text style={styles.sectionTitle}>Review Order</Text>
          <View style={styles.orderCard}>
            <View style={styles.orderRow}>
              <View style={styles.cropThumb}>
                <Text style={{ fontSize: 22 }}>🌾</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.orderName}>{cropName}</Text>
                <Text style={styles.orderSub}>
                  {quantity} kg · ₹{pricePerKg}/kg
                </Text>
                <Text style={styles.orderFarmer}>Seller: {farmerName}</Text>
              </View>
              <Text style={styles.orderPrice}>₹{totalAmount.toLocaleString('en-IN')}</Text>
            </View>
          </View>
        </View>

        {/* Breakdown */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Price Breakdown</Text>
          <View style={styles.breakdownCard}>
            {(
              [
                ['Commodity Value', `₹${totalAmount.toLocaleString('en-IN')}`],
                ['Platform Fee (2%)', `₹${platformFee.toLocaleString('en-IN')}`],
              ] as [string, string][]
            ).map(([label, value]) => (
              <View key={label} style={styles.breakRow}>
                <Text style={styles.breakLabel}>{label}</Text>
                <Text style={styles.breakValue}>{value}</Text>
              </View>
            ))}
            <View style={styles.grandTotalRow}>
              <Text style={styles.grandTotalLabel}>Grand Total</Text>
              <Text style={styles.grandTotalValue}>₹{grandTotal.toLocaleString('en-IN')}</Text>
            </View>
          </View>
        </View>

        {/* Payment methods supported by Stripe */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Accepted Methods</Text>
          <View style={styles.methodsRow}>
            {[
              { icon: 'phone-portrait-outline', label: 'UPI' },
              { icon: 'card-outline', label: 'Card' },
              { icon: 'business-outline', label: 'Netbanking' },
              { icon: 'wallet-outline', label: 'Wallets' },
            ].map((m) => (
              <View key={m.label} style={styles.methodChip}>
                <Ionicons name={m.icon as any} size={18} color={Colors.primary} />
                <Text style={styles.methodChipText}>{m.label}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Escrow explanation */}
        <View style={styles.section}>
          <View style={styles.escrowCard}>
            <Ionicons name="shield-checkmark-outline" size={20} color={Colors.primary} />
            <Text style={styles.escrowCardText}>
              Your payment goes into KrushiMitra Escrow via Stripe. It is released to the farmer
              only after you confirm delivery of goods.
            </Text>
          </View>
        </View>
      </ScrollView>

      {/* Footer */}
      <View style={[styles.footer, { paddingBottom: Math.max(16, insets.bottom + 12) }]}>
        <View>
          <Text style={styles.footerLabel}>Total Payable</Text>
          <Text style={styles.footerAmount}>₹{grandTotal.toLocaleString('en-IN')}</Text>
        </View>
        <TouchableOpacity
          style={[styles.payBtn, loading && { opacity: 0.6 }]}
          onPress={handleStripePayment}
          disabled={loading}
          activeOpacity={0.85}
        >
          {loading ? (
            <ActivityIndicator color={Colors.white} />
          ) : (
            <>
              <Ionicons name="lock-closed-outline" size={18} color={Colors.white} />
              <Text style={styles.payBtnText}>Pay via Stripe</Text>
            </>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  inputField: {
    backgroundColor: '#F5F7F9',
    padding: 14,
    marginBottom: 16,
    borderRadius: 12,
    fontSize: 16,
    color: Colors.text,
    borderWidth: 1,
    borderColor: '#E1E8ED',
  },
  locationBtn: {
    flexDirection: 'row',
    backgroundColor: '#607D8B',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 5,
  },
  locationBtnActive: { backgroundColor: '#1E88E5' },
  locationBtnText: { color: Colors.white, fontWeight: '700', marginLeft: 8, fontSize: 14 },

  fullscreen: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background,
  },
  loadingText: { marginTop: 12, color: Colors.textSecondary, fontSize: FontSize.md },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.md,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
  },
  headerTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: '800',
    color: Colors.white,
    textAlign: 'center',
  },
  stripeBadge: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  stripeBadgeText: { fontSize: 10, color: Colors.white, fontWeight: '800' },

  section: { paddingHorizontal: Spacing.md, marginBottom: 16 },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 10,
  },

  orderCard: {
    backgroundColor: Colors.white,
    borderRadius: 14,
    padding: 16,
    ...Shadows.sm,
    elevation: 2,
  },
  orderRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cropThumb: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: Colors.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  orderName: { fontSize: 16, fontWeight: '800', color: Colors.text },
  orderSub: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  orderFarmer: { fontSize: 11, color: Colors.textLight, marginTop: 2, fontWeight: '600' },
  orderPrice: { fontSize: 18, fontWeight: '900', color: Colors.primary },

  breakdownCard: {
    backgroundColor: Colors.white,
    borderRadius: 14,
    padding: 16,
    ...Shadows.sm,
    elevation: 2,
  },
  breakRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 7 },
  breakLabel: { fontSize: 13, color: Colors.textSecondary },
  breakValue: { fontSize: 13, color: Colors.text, fontWeight: '600' },
  grandTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    marginTop: 10,
    paddingTop: 12,
  },
  grandTotalLabel: { fontSize: 16, fontWeight: '800', color: Colors.text },
  grandTotalValue: { fontSize: 22, fontWeight: '900', color: Colors.primary },

  methodsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  methodChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.white,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadows.sm,
    elevation: 1,
  },
  methodChipText: { fontSize: 12, fontWeight: '700', color: Colors.text },

  escrowCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: Colors.primary + '08',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.primary + '20',
  },
  escrowCardText: { flex: 1, fontSize: 12, color: Colors.text, lineHeight: 18 },

  // Choose type
  payTypeCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: Colors.white,
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    borderWidth: 2,
    borderColor: Colors.border,
    gap: 14,
    ...Shadows.sm,
    elevation: 3,
  },
  payTypeCardActive: { borderColor: Colors.primary },
  payTypeIconBg: {
    width: 52,
    height: 52,
    borderRadius: 26,
    justifyContent: 'center',
    alignItems: 'center',
  },
  payTypeTitle: { fontSize: 16, fontWeight: '800', color: Colors.text, marginBottom: 2 },
  payTypeSubtitle: { fontSize: 11, color: Colors.primary, fontWeight: '700', marginBottom: 6 },
  payTypeDesc: { fontSize: 12, color: Colors.textSecondary, lineHeight: 18, marginBottom: 8 },
  payTypePill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.primary + '12',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  payTypePillText: { fontSize: 10, color: Colors.primary, fontWeight: '700' },

  // Footer
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.white,
    paddingHorizontal: Spacing.md,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    gap: 16,
    ...Shadows.lg,
    elevation: 10,
  },
  footerLabel: {
    fontSize: 11,
    color: Colors.textSecondary,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  footerAmount: { fontSize: 22, fontWeight: '900', color: Colors.primary },
  payBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primary,
    borderRadius: 12,
    paddingVertical: 16,
    gap: 10,
    ...Shadows.md,
    elevation: 4,
  },
  payBtnText: { fontSize: 15, fontWeight: '900', color: Colors.white },

  // Processing
  processingContent: { alignItems: 'center', paddingHorizontal: 40 },
  processingCircle: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  processingTitle: { fontSize: 24, fontWeight: '900', color: Colors.white, marginBottom: 8 },
  processingSubtitle: { fontSize: 14, color: 'rgba(255,255,255,0.75)' },
  processingNote: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.6)',
    marginTop: 20,
    textAlign: 'center',
  },

  // Success / COD
  successContent: { alignItems: 'center', padding: Spacing.xl, paddingBottom: 60 },
  successCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  successTitle: { fontSize: 28, fontWeight: '900', color: Colors.white, marginBottom: 4 },
  successSubtitle: {
    fontSize: 15,
    color: 'rgba(255,255,255,0.8)',
    marginBottom: 24,
    textAlign: 'center',
  },
  successAmount: { fontSize: 40, fontWeight: '900', color: Colors.white, marginBottom: 28 },
  receiptCard: {
    backgroundColor: Colors.white,
    borderRadius: 16,
    padding: 18,
    width: '100%',
    marginBottom: 20,
    ...Shadows.md,
    elevation: 4,
  },
  receiptHeader: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.textSecondary,
    textAlign: 'center',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 14,
  },
  receiptRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: Colors.background,
  },
  receiptLabel: { fontSize: 12, color: Colors.textLight, fontWeight: '600', flex: 1 },
  receiptValue: {
    fontSize: 12,
    color: Colors.text,
    fontWeight: '700',
    flex: 1,
    textAlign: 'right',
  },
  escrowInfoCard: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 12,
    padding: 14,
    marginBottom: 24,
  },
  escrowNote: { flex: 1, fontSize: 12, color: 'rgba(255,255,255,0.85)', lineHeight: 18 },
  releaseBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.white,
    borderRadius: 12,
    paddingVertical: 16,
    width: '100%',
    marginBottom: 12,
    ...Shadows.md,
    elevation: 4,
  },
  releaseBtnText: { fontSize: 15, fontWeight: '800', color: Colors.primaryDark },
  primaryActionBtn: {
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderRadius: 12,
    paddingVertical: 14,
    width: '100%',
    alignItems: 'center',
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  primaryActionBtnText: { fontSize: 15, fontWeight: '700', color: Colors.white },
  ghostBtn: { paddingVertical: 10 },
  ghostBtnText: { color: 'rgba(255,255,255,0.65)', fontWeight: '700', fontSize: 14 },

  transportPrompt: {
    backgroundColor: Colors.white,
    borderRadius: 16,
    padding: 20,
    marginTop: 24,
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadows.sm,
  },
  transportHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  transportTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.text,
  },
  transportDesc: {
    fontSize: 13,
    color: Colors.textSecondary,
    lineHeight: 20,
    marginBottom: 16,
  },
  findTransportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.primary,
    borderRadius: 12,
    paddingVertical: 14,
  },
  findTransportText: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.white,
  },
  rejectedPill: {
    backgroundColor: '#FFEBEE',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    alignSelf: 'flex-start',
    marginBottom: 16,
  },
  rejectedText: {
    fontSize: 11,
    color: '#D32F2F',
    fontWeight: '700',
  },
  waitingPill: {
    backgroundColor: '#FFF8E1',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    alignSelf: 'flex-start',
    marginBottom: 16,
  },
  waitingText: {
    fontSize: 11,
    color: '#F57C00',
    fontWeight: '700',
  },
});
