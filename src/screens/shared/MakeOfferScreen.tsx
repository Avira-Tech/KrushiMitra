import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { DynamicText } from '../../components/shared/DynamicText';
import { ScreenWrapper } from '../../components/shared/ScreenWrapper';
// Theme & Global State
import { Colors, FontSize, Spacing, BorderRadius, Shadows } from '../../constants/theme';
import { useApp } from '../../store/AppContext';
import api, { handleError } from '../../services/api';
import MapView, { Marker } from 'react-native-maps';
import * as Location from 'expo-location';

export default function MakeOfferScreen({ navigation, route }: any) {
  const insets = useSafeAreaInsets();
  const { state, dispatch, getColors } = useApp();
  const colors = getColors();

  // Defensive check for route params to prevent 'undefined' crashes
  const crop = route?.params?.crop;

  // ... rest of the states ...

  // 1. Form States with initialized empty strings to prevent .toLowerCase() errors
  const [quantity, setQuantity] = useState<string>(
    crop ? String(Math.min(100, crop.quantity || 0)) : '0',
  );
  const [price, setPrice] = useState<string>(crop ? String(crop.pricePerKg || 0) : '0');
  const [deliveryLocation, setDeliveryLocation] = useState<string>('');
  const [deliveryServiceType, setDeliveryServiceType] = useState<
    'local' | 'village_to_city' | 'intercity_porter'
  >('local');
  const [paymentTerms, setPaymentTerms] = useState<'advance' | 'installments'>('advance');
  const [message, setMessage] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);

  // Map & Location
  const [deliveryCoords, setDeliveryCoords] = useState<{lat: number, lng: number} | null>(null);
  const mapRef = React.useRef<MapView>(null);
  const [cropCoords, setCropCoords] = useState<{lat: number, lng: number} | null>(null);
  const userTypedAddress = React.useRef(false);

  // Logistics Integration
  const [suggestedTrucks, setSuggestedTrucks] = useState<any[]>([]);
  const [selectedTruckId, setSelectedTruckId] = useState<string | null>(null);
  const [distanceKm, setDistanceKm] = useState<number>(0);
  const [fetchingTrucks, setFetchingTrucks] = useState(false);

  const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371; 
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
              Math.sin(dLon/2) * Math.sin(dLon/2); 
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a)); 
    return R * c;
  };

  const updateDistance = (dCoords: {lat: number, lng: number}, cCoords = cropCoords) => {
    if (cCoords) {
      const d = calculateDistance(cCoords.lat, cCoords.lng, dCoords.lat, dCoords.lng);
      setDistanceKm(Math.floor(d));
    } else {
      setDistanceKm(Math.floor(Math.random() * 50) + 10);
    }
  };

  React.useEffect(() => {
    const getCropLocation = async () => {
      if (crop?.location?.lat && crop?.location?.lng) {
        setCropCoords({ lat: crop.location.lat, lng: crop.location.lng });
      } else if (crop?.location?.address) {
        try {
          const res = await Location.geocodeAsync(crop.location.address);
          if (res && res.length > 0) {
            setCropCoords({ lat: res[0].latitude, lng: res[0].longitude });
          }
        } catch (e) {
          console.warn('Crop geocode error:', e);
        }
      }
    };
    getCropLocation();
  }, [crop]);

  React.useEffect(() => {
    if (!userTypedAddress.current || !deliveryLocation || deliveryLocation.length < 5) return;
    const geocode = async () => {
      try {
        const res = await Location.geocodeAsync(deliveryLocation);
        if (res && res.length > 0) {
          const coords = res[0];
          setDeliveryCoords({ lat: coords.latitude, lng: coords.longitude });
          mapRef.current?.animateToRegion({
            latitude: coords.latitude,
            longitude: coords.longitude,
            latitudeDelta: 0.05,
            longitudeDelta: 0.05,
          });
          updateDistance({ lat: coords.latitude, lng: coords.longitude });
        }
      } catch (e) {
        // silent
      }
    };
    const timer = setTimeout(geocode, 1500);
    return () => clearTimeout(timer);
  }, [deliveryLocation]);

  const onMapPress = async (e: any) => {
    const coords = e.nativeEvent.coordinate;
    setDeliveryCoords({ lat: coords.latitude, lng: coords.longitude });
    updateDistance({ lat: coords.latitude, lng: coords.longitude });
    userTypedAddress.current = false;
    
    try {
      const res = await Location.reverseGeocodeAsync({
        latitude: coords.latitude,
        longitude: coords.longitude,
      });
      if (res && res.length > 0) {
        const addr = res[0];
        const formatted = [addr.name, addr.street, addr.city, addr.region, addr.country]
            .filter(Boolean)
            .join(', ');
        setDeliveryLocation(formatted);
      }
    } catch (e) {
      console.log('Reverse geocode error', e);
    }
  };

  const handleAddressChange = (text: string) => {
    setDeliveryLocation(text);
    userTypedAddress.current = true;
  };

  const fetchTrucks = async (qty: string) => {
    const q = parseInt(qty);
    if (!q || q <= 0) return;

    try {
      setFetchingTrucks(true);
      const res = await api.getSuggestedTrucks(q);
      if (res.success) {
        setSuggestedTrucks(res.data);
      }
    } catch (err) {
      console.error('Fetch trucks error:', err);
    } finally {
      setFetchingTrucks(false);
    }
  };

  React.useEffect(() => {
    const timer = setTimeout(() => fetchTrucks(quantity), 500);
    return () => clearTimeout(timer);
  }, [quantity]);

  const selectedTruck = suggestedTrucks.find((t) => t._id === selectedTruckId);
  const transportCost = selectedTruck ? distanceKm * (selectedTruck.pricePerKm || 15) : 0;

  // Calculated Values
  const qtyNum = parseFloat(quantity) || 0;
  const priceNum = parseFloat(price) || 0;
  const totalAmount = qtyNum * priceNum;

  if (!crop) {
    return (
      <View style={[styles.errorContainer, { backgroundColor: colors.background }]}>
        <DynamicText style={{ color: colors.text }}>
          Crop data not found. Please go back.
        </DynamicText>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <DynamicText style={{ color: colors.primary }}>Go Back</DynamicText>
        </TouchableOpacity>
      </View>
    );
  }

  const handleSubmit = async () => {
    // Trim values safely
    const trimmedLocation = (deliveryLocation || '').trim();
    const trimmedNotes = (message || '').trim();

    // 2. Client-Side Validation (Matching Backend makeOfferSchema)
    if (qtyNum <= 0) {
      Alert.alert('Invalid Quantity', 'Quantity must be greater than 0.');
      return;
    }
    if (priceNum <= 0) {
      Alert.alert('Invalid Price', 'Price must be greater than 0.');
      return;
    }
    if (trimmedLocation.length < 3) {
      Alert.alert('Location Required', 'Please enter a valid delivery address (min 3 chars).');
      return;
    }

    setLoading(true);

    try {
      const offerData = {
        cropId: crop._id || crop.id,
        quantity: qtyNum,
        pricePerKg: priceNum,
        deliveryLocation: trimmedLocation,
        deliveryServiceType: deliveryServiceType,
        deliveryDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(), // 7 days standard
        paymentTerms: paymentTerms,
        notes: trimmedNotes,
        selectedTruck: selectedTruckId,
        transportCost: transportCost,
        distanceKm: distanceKm,
      };

      const result = await api.createOffer(offerData);

      if (result.success) {
        // Dispatch to global state
        dispatch({ type: 'ADD_OFFER', payload: result.data });

        Alert.alert('Offer Sent!', 'The farmer has been notified of your bid.', [
          { text: 'OK', onPress: () => navigation.goBack() },
        ]);
      } else {
        // Safe error extraction from backend validator array
        const errorMsg =
          result.errors && Array.isArray(result.errors)
            ? result.errors[0]?.message
            : result.error || 'Failed to submit offer';

        Alert.alert('Request Failed', errorMsg);
      }
    } catch (error: any) {
      const apiErr = handleError(error);
      Alert.alert('Submission Failed', apiErr.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenWrapper backgroundColor={colors.background} headerTransparent>
      {/* Header */}
      <LinearGradient
        colors={[colors.primaryDark, colors.primary]}
        style={[styles.header, { paddingTop: insets.top + 10 }]}
      >
        <TouchableOpacity onPress={() => navigation.goBack()} hitSlop={15}>
          <Ionicons name="arrow-back" size={24} color={Colors.white} />
        </TouchableOpacity>
        <DynamicText style={styles.headerTitle}>Make an Offer</DynamicText>
        <View style={{ width: 24 }} />
      </LinearGradient>

      <View style={{ paddingBottom: 100 }}>
        {/* Simple Crop Info Section */}
        <View style={[styles.cropSummary, { backgroundColor: colors.surface }]}>
          <DynamicText style={[styles.summaryLabel, { color: colors.primary }]}>
            OFFERING FOR
          </DynamicText>
          <DynamicText style={[styles.summaryTitle, { color: colors.text }]}>
            {crop.name}
          </DynamicText>
          <DynamicText style={[styles.summarySub, { color: colors.textSecondary }]}>
            Seller: {crop.farmer?.name || crop.farmerName || 'Registered Farmer'}
          </DynamicText>
        </View>

        <View style={styles.formContainer}>
          {/* Quantity & Price Row */}
          <View style={styles.row}>
            <View style={[styles.inputGroup, { flex: 1, marginRight: 8 }]}>
              <DynamicText style={[styles.inputLabel, { color: colors.text }]}>
                Quantity (kg)
              </DynamicText>
              <TextInput
                style={[
                  styles.textInput,
                  {
                    backgroundColor: colors.border + '33',
                    color: colors.text,
                    borderColor: colors.border,
                  },
                ]}
                keyboardType="numeric"
                value={quantity}
                onChangeText={setQuantity}
                placeholder="0"
                placeholderTextColor={colors.textLight}
              />
            </View>
            <View style={[styles.inputGroup, { flex: 1, marginLeft: 8 }]}>
              <DynamicText style={[styles.inputLabel, { color: colors.text }]}>
                Price (₹/kg)
              </DynamicText>
              <TextInput
                style={[
                  styles.textInput,
                  {
                    backgroundColor: colors.border + '33',
                    color: colors.text,
                    borderColor: colors.border,
                  },
                ]}
                keyboardType="decimal-pad"
                value={price}
                onChangeText={setPrice}
                placeholder="0.00"
                placeholderTextColor={colors.textLight}
              />
            </View>
          </View>

          {/* Delivery Location */}
          <View style={styles.inputGroup}>
            <DynamicText style={[styles.inputLabel, { color: colors.text }]}>
              Delivery Location
            </DynamicText>
            <TextInput
              style={[
                styles.textInput,
                {
                  backgroundColor: colors.border + '33',
                  color: colors.text,
                  borderColor: colors.border,
                },
              ]}
              placeholder="Full address where crop should be delivered"
              placeholderTextColor={colors.textLight}
              value={deliveryLocation}
              onChangeText={handleAddressChange}
            />
            
            <View style={{ height: 200, borderRadius: 10, overflow: 'hidden', marginTop: 10, borderWidth: 1, borderColor: colors.border }}>
              <MapView
                ref={mapRef}
                style={{ flex: 1 }}
                initialRegion={{
                  latitude: 23.0225,
                  longitude: 72.5714,
                  latitudeDelta: 0.05,
                  longitudeDelta: 0.05,
                }}
                onPress={onMapPress}
              >
                {deliveryCoords && (
                  <Marker
                    coordinate={{ latitude: deliveryCoords.lat, longitude: deliveryCoords.lng }}
                    pinColor={colors.primary}
                  />
                )}
                {cropCoords && (
                  <Marker
                    coordinate={{ latitude: cropCoords.lat, longitude: cropCoords.lng }}
                    pinColor={'#4CAF50'}
                  />
                )}
              </MapView>
            </View>
            <DynamicText style={[styles.inputLabel, { color: colors.textLight, marginTop: 5, fontSize: 11 }]}>
              Tap on map to pin delivery location. Distance: {distanceKm} km
            </DynamicText>
          </View>

          {/* Delivery Service Type */}
          <View style={styles.inputGroup}>
            <DynamicText style={[styles.inputLabel, { color: colors.text }]}>
              Delivery Service
            </DynamicText>
            <View style={styles.choiceRow}>
              {(['local', 'village_to_city', 'intercity_porter'] as const).map((type) => (
                <TouchableOpacity
                  key={type}
                  style={[
                    styles.choiceBtn,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                    deliveryServiceType === type && {
                      borderColor: colors.primary,
                      backgroundColor: colors.primary + '15',
                    },
                    { padding: 8 },
                  ]}
                  onPress={() => setDeliveryServiceType(type)}
                >
                  <DynamicText
                    style={[
                      styles.choiceText,
                      { color: colors.textSecondary },
                      deliveryServiceType === type && { color: colors.primary, fontWeight: '800' },
                      { fontSize: 10 },
                    ]}
                  >
                    {type.replace(/_/g, ' ').toUpperCase()}
                  </DynamicText>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Payment Terms Toggle */}
          <View style={styles.inputGroup}>
            <DynamicText style={[styles.inputLabel, { color: colors.text }]}>
              Payment Terms
            </DynamicText>
            <View style={styles.choiceRow}>
              {(['advance'] as const).map((term) => (
                <TouchableOpacity
                  key={term}
                  style={[
                    styles.choiceBtn,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                    paymentTerms === term && {
                      borderColor: colors.primary,
                      backgroundColor: colors.primary + '15',
                    },
                  ]}
                  onPress={() => setPaymentTerms(term)}
                >
                  <DynamicText
                    style={[
                      styles.choiceText,
                      { color: colors.textSecondary },
                      paymentTerms === term && { color: colors.primary, fontWeight: '800' },
                    ]}
                  >
                    {'Advance'}
                  </DynamicText>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Notes */}
          <View style={styles.inputGroup}>
            <DynamicText style={[styles.inputLabel, { color: colors.text }]}>
              Additional Notes (Optional)
            </DynamicText>
            <TextInput
              style={[
                styles.textInput,
                styles.textArea,
                {
                  backgroundColor: colors.border + '33',
                  color: colors.text,
                  borderColor: colors.border,
                },
              ]}
              placeholder="e.g. Need transport help, or specific packaging..."
              placeholderTextColor={colors.textLight}
              multiline
              value={message}
              onChangeText={setMessage}
            />
          </View>

          {/* Logistics Selection */}
          <View style={styles.inputGroup}>
            <DynamicText style={[styles.inputLabel, { color: colors.text }]}>
              Select Logistics Partner (Optional)
            </DynamicText>
            {fetchingTrucks ? (
              <ActivityIndicator color={colors.primary} style={{ marginVertical: 10 }} />
            ) : suggestedTrucks.length > 0 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 12, paddingVertical: 5 }}
              >
                {suggestedTrucks.map((truck) => (
                  <TouchableOpacity
                    key={truck._id}
                    style={[
                      styles.truckCard,
                      { backgroundColor: colors.surface, borderColor: colors.border },
                      selectedTruckId === truck._id && {
                        backgroundColor: colors.primary,
                        borderColor: colors.primary,
                      },
                    ]}
                    onPress={() =>
                      setSelectedTruckId(selectedTruckId === truck._id ? null : truck._id)
                    }
                  >
                    <View
                      style={[
                        styles.truckIcon,
                        { backgroundColor: colors.primary + '15' },
                        selectedTruckId === truck._id && {
                          backgroundColor: 'rgba(255,255,255,0.2)',
                        },
                      ]}
                    >
                      <Ionicons
                        name="bus"
                        size={20}
                        color={selectedTruckId === truck._id ? Colors.white : colors.primary}
                      />
                    </View>
                    <DynamicText
                      style={[
                        styles.truckPlate,
                        { color: colors.text },
                        selectedTruckId === truck._id && { color: Colors.white },
                      ]}
                    >
                      {truck.plateNumber}
                    </DynamicText>
                    <DynamicText
                      style={[
                        styles.truckInfo,
                        { color: colors.textSecondary },
                        selectedTruckId === truck._id && { color: 'rgba(255,255,255,0.8)' },
                      ]}
                    >
                      ₹{truck.pricePerKm}/km • {truck.capacityKg}kg
                    </DynamicText>
                    <DynamicText
                      style={[
                        styles.truckOwner,
                        { color: colors.textLight },
                        selectedTruckId === truck._id && { color: Colors.white },
                      ]}
                    >
                      By {truck.owner?.name}
                    </DynamicText>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            ) : (
              <DynamicText style={[styles.noTrucksText, { color: colors.textLight }]}>
                No trucks available for this quantity.
              </DynamicText>
            )}
          </View>

          {/* Pricing Card */}
          <View
            style={[
              styles.priceCard,
              { backgroundColor: colors.border + '15', borderColor: colors.border },
            ]}
          >
            <View style={styles.priceRow}>
              <DynamicText style={[styles.priceLabel, { color: colors.textSecondary }]}>
                Estimated Total
              </DynamicText>
              <DynamicText style={[styles.priceValue, { color: colors.primary }]}>
                ₹{(totalAmount + transportCost).toLocaleString('en-IN')}
              </DynamicText>
            </View>
            {selectedTruckId && (
              <View style={[styles.costBreakdown, { borderTopColor: colors.border }]}>
                <DynamicText style={[styles.breakdownText, { color: colors.textSecondary }]}>
                  Crop: ₹{totalAmount.toLocaleString('en-IN')}
                </DynamicText>
                <DynamicText style={[styles.breakdownText, { color: colors.textSecondary }]}>
                  Transport: ₹{transportCost.toLocaleString('en-IN')} ({distanceKm}km)
                </DynamicText>
              </View>
            )}
            <DynamicText style={[styles.priceSubtext, { color: colors.textLight }]}>
              * Final amount subject to negotiation and weight verification.
            </DynamicText>
          </View>

          {/* Fee Disclosure & Expiry Note */}
          <View
            style={[
              styles.disclosureBox,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={styles.disclosureRow}>
              <Ionicons name="information-circle" size={16} color={colors.primary} />
              <DynamicText style={[styles.disclosureText, { color: colors.textSecondary }]}>
                You will be responsible for{' '}
                <DynamicText style={[styles.boldText, { color: colors.text }]}>
                  Transport Costs
                </DynamicText>{' '}
                and{' '}
                <DynamicText style={[styles.boldText, { color: colors.text }]}>
                  Platform Service Charges
                </DynamicText>{' '}
                during final payment.
              </DynamicText>
            </View>
            <View style={styles.disclosureRow}>
              <Ionicons name="timer-outline" size={16} color={colors.warning} />
              <DynamicText style={[styles.disclosureText, { color: colors.textSecondary }]}>
                This offer is{' '}
                <DynamicText style={[styles.boldText, { color: colors.text }]}>
                  valid for 7 days
                </DynamicText>
                . If not accepted or countered within this period, it will expire.
              </DynamicText>
            </View>
          </View>

          {/* Submit Button */}
          <TouchableOpacity
            style={[
              styles.submitBtn,
              { backgroundColor: colors.primary },
              loading && { opacity: 0.8 },
            ]}
            onPress={handleSubmit}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color={Colors.white} />
            ) : (
              <DynamicText style={styles.submitBtnText}>Confirm and Send Offer</DynamicText>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  errorContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingBottom: 20,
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
  cropSummary: { padding: 20, backgroundColor: Colors.white, marginBottom: 10 },
  summaryLabel: { fontSize: 10, fontWeight: '800', color: Colors.primary, letterSpacing: 1 },
  summaryTitle: { fontSize: 22, fontWeight: 'bold', color: Colors.text, marginTop: 4 },
  summarySub: { fontSize: 14, color: Colors.textSecondary, marginTop: 2 },
  formContainer: { paddingHorizontal: 20 },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  inputGroup: { marginBottom: 20 },
  inputLabel: { fontSize: 13, fontWeight: '700', color: Colors.text, marginBottom: 8 },
  textInput: {
    backgroundColor: Colors.white,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 14,
    fontSize: 16,
    color: Colors.text,
  },
  textArea: { height: 100, textAlignVertical: 'top' },
  choiceRow: { flexDirection: 'row', gap: 10 },
  choiceBtn: {
    flex: 1,
    padding: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    backgroundColor: Colors.white,
  },
  choiceBtnActive: { borderColor: Colors.primary, backgroundColor: Colors.primary + '10' },
  choiceText: { fontSize: 14, fontWeight: '600', color: Colors.textSecondary },
  choiceTextActive: { color: Colors.primary, fontWeight: '800' },
  priceCard: {
    backgroundColor: '#f8fafc',
    padding: 20,
    borderRadius: 12,
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  priceRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  priceLabel: { fontWeight: '700', fontSize: 14, color: Colors.textSecondary },
  priceValue: { fontWeight: '900', fontSize: 24, color: Colors.primary },
  priceSubtext: { fontSize: 10, color: Colors.textLight, marginTop: 8, fontStyle: 'italic' },
  submitBtn: {
    backgroundColor: Colors.primary,
    borderRadius: 12,
    padding: 18,
    alignItems: 'center',
    marginTop: 25,
    marginBottom: 20,
    ...Shadows.md,
  },
  submitBtnText: { color: Colors.white, fontWeight: '800', fontSize: 16 },
  truckCard: {
    width: 140,
    backgroundColor: Colors.white,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1.5,
    borderColor: '#F1F3F5',
    ...Shadows.sm,
  },
  truckCardActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  truckIcon: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: Colors.primary + '15',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  truckPlate: { fontSize: 13, fontWeight: '800', color: Colors.text, marginBottom: 2 },
  truckInfo: { fontSize: 10, fontWeight: '600', color: Colors.textSecondary, marginBottom: 4 },
  truckOwner: { fontSize: 9, color: Colors.textLight, fontWeight: '700' },
  costBreakdown: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    gap: 4,
  },
  breakdownText: { fontSize: 12, color: Colors.textSecondary, fontWeight: '600' },
  noTrucksText: { fontSize: 13, color: Colors.textLight, fontStyle: 'italic', marginVertical: 5 },
  disclosureBox: {
    backgroundColor: Colors.white,
    borderRadius: 12,
    padding: 15,
    marginTop: 20,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 12,
  },
  disclosureRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  disclosureText: { fontSize: 12, color: Colors.textSecondary, flex: 1, lineHeight: 18 },
  boldText: { fontWeight: '800', color: Colors.text },
});
