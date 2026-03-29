import React, { useState, useEffect } from 'react';
import {
  View,
  ScrollView,
  TextInput,
  Alert,
  ActivityIndicator,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  KeyboardAvoidingView,
  Platform,
  Dimensions,
  Switch,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import api from '../../services/api';
import { Colors, Spacing, BorderRadius, Shadows, FontSize } from '../../constants/theme';
import { useApp } from '../../store/AppContext';
import { DynamicText } from '../../components/shared/DynamicText';

const { width } = Dimensions.get('window');

// Logic Update: Define the initial state structure separately for easy reuse
const initialFormData = {
  name: '',
  category: 'grain',
  quantity: '',
  availableQuantity: '',
  unit: 'kg',
  pricePerUnit: '',
  quality: 'A',
  description: '',
  harvestDate: new Date().toISOString().split('T')[0],
  images: [] as string[],
  location: {
    latitude: 0,
    longitude: 0,
    address: '',
  },
  soilType: 'Black',
  pesticides: false,
  isNegotiable: true,
  organic: false,
  pickupAvailable: true,
  availableFrom: new Date().toISOString().split('T')[0],
};

export default function AddCropScreen({ navigation, route }: any) {
  const insets = useSafeAreaInsets();
  const { state, getColors } = useApp();
  const colors = getColors();
  const [loading, setLoading] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);

  const editMode = route?.params?.editMode || false;
  const cropData = route?.params?.cropData || null;

  // Logic Update: Use the initialFormData structure
  const [formData, setFormData] = useState(initialFormData);

  useEffect(() => {
    if (editMode && cropData) {
      setFormData({
        name: cropData.name || '',
        category: cropData.category || 'grain',
        quantity: cropData.quantity ? cropData.quantity.toString() : '',
        availableQuantity: cropData.availableQuantity ? cropData.availableQuantity.toString() : '',
        unit: cropData.unit || 'kg',
        pricePerUnit: cropData.pricePerKg
          ? cropData.pricePerKg.toString()
          : cropData.pricePerUnit
            ? cropData.pricePerUnit.toString()
            : '',
        quality: cropData.quality || 'A',
        description: cropData.description || '',
        harvestDate: cropData.harvestDate
          ? new Date(cropData.harvestDate).toISOString().split('T')[0]
          : new Date().toISOString().split('T')[0],
        images: cropData.images
          ? cropData.images.map((img: any) => img.url || img)
          : cropData.image
            ? [cropData.image]
            : [],
        location: {
          latitude: cropData.location?.coordinates?.[1] || cropData.location?.latitude || 0,
          longitude: cropData.location?.coordinates?.[0] || cropData.location?.longitude || 0,
          address: cropData.location?.address || '',
        },
        soilType: cropData.soilType || 'Black',
        pesticides: cropData.pesticides || false,
        isNegotiable: cropData.isNegotiable !== undefined ? cropData.isNegotiable : true,
        organic: cropData.organic || false,
        pickupAvailable: cropData.pickupAvailable !== undefined ? cropData.pickupAvailable : true,
        availableFrom: cropData.availableFrom
          ? new Date(cropData.availableFrom).toISOString().split('T')[0]
          : new Date().toISOString().split('T')[0],
      });
    } else if (!editMode && state.user?.location) {
      // Default to user's profile location for new listings
      setFormData((prev) => ({
        ...prev,
        location: {
          latitude: state.user.location.coordinates?.[1] || 0,
          longitude: state.user.location.coordinates?.[0] || 0,
          address: state.user.location.address || '',
        },
      }));
    }
  }, [editMode, cropData, state.user?.location]);

  // Logic Update: Add reset function
  const resetForm = () => {
    // We create a fresh object with a fresh location object to ensure state updates correctly
    setFormData({
      ...initialFormData,
      location: { ...initialFormData.location },
      images: [],
    });
  };

  const handleAIPrediction = async () => {
    if (!formData.name) {
      Alert.alert('Missing Field', 'Please enter a Crop Name first to get an AI suggestion.');
      return;
    }
    setAiLoading(true);
    try {
      // Dummy check for Mandi price if available, otherwise just rely on GenAI
      const res = await api.predictCropPrice({
        cropName: formData.name,
        quality: formData.quality,
        description: formData.description,
      });

      if (res.success && res.data && res.data.suggestedPrice) {
        Alert.alert(
          'AI Suggestion',
          `Suggested Price: ₹${res.data.suggestedPrice}/kg\nReasoning: ${res.data.reasoning || 'Based on current market trends.'}`,
        );
        setFormData((prev) => ({ ...prev, pricePerUnit: res.data.suggestedPrice.toString() }));
      } else {
        Alert.alert('Info', 'Could not fetch a reliable prediction at this time.');
      }
    } catch (error: any) {
      console.log('AI Prediction Error:', error);
      Alert.alert('Error', 'Failed to get AI prediction.');
    } finally {
      setAiLoading(false);
    }
  };

  const getLocation = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission denied', 'Location permission is required.');
        return;
      }

      setLoading(true);
      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      const [addressResult] = await Location.reverseGeocodeAsync({
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
      });

      let readableAddress = 'Current Location Verified';
      if (addressResult) {
        readableAddress =
          `${addressResult.name || ''}, ${addressResult.street || ''}, ${addressResult.city || ''}, ${addressResult.region || ''} ${addressResult.postalCode || ''}`
            .replace(/^, |, $/g, '')
            .replace(/ , /g, ' ');
      }

      setFormData((prev) => ({
        ...prev,
        location: {
          ...prev.location,
          latitude: location.coords.latitude,
          longitude: location.coords.longitude,
          address: readableAddress,
        },
      }));
    } catch (error) {
      Alert.alert('Error', 'Failed to get GPS location.');
    } finally {
      setLoading(false);
    }
  };

  const pickImages = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      quality: 0.6,
    });

    if (!result.canceled && result.assets) {
      const uris = result.assets.map((asset) => asset.uri);
      setFormData((prev) => ({
        ...prev,
        images: [...prev.images, ...uris].slice(0, 5),
      }));
    }
  };

  const removeImage = (index: number) => {
    const newImages = [...formData.images];
    newImages.splice(index, 1);
    setFormData({ ...formData, images: newImages });
  };

  const handleSubmit = async () => {
    const qty = parseFloat(editMode ? formData.availableQuantity : formData.quantity);
    const price = parseFloat(formData.pricePerUnit);

    if (
      !formData.name ||
      isNaN(qty) ||
      qty <= 0 ||
      isNaN(price) ||
      price <= 0 ||
      formData.location.latitude === 0
    ) {
      Alert.alert(
        'Invalid Entry',
        'Please provide valid crop name, positive quantity, price, and location.',
      );
      return;
    }

    setLoading(true);
    try {
      const payload: any = {
        ...formData,
        location: {
          lat: formData.location.latitude,
          lng: formData.location.longitude,
          address: formData.location.address,
        },
        pricePerKg: parseFloat(formData.pricePerUnit),
        images: formData.images,
      };

      if (editMode && cropData) {
        const soldQuantity = Math.max(
          0,
          parseFloat(cropData.quantity || '0') - parseFloat(cropData.availableQuantity || '0')
        );
        payload.availableQuantity = parseFloat(formData.availableQuantity);
        payload.quantity = parseFloat(formData.availableQuantity) + soldQuantity;
        await api.updateCrop(cropData._id || cropData.id, payload);
        Alert.alert('Success', 'Your crop has been updated!');
      } else {
        payload.quantity = parseFloat(formData.quantity);
        payload.availableQuantity = parseFloat(formData.quantity);
        await api.addCrop(payload);
        Alert.alert('Success', 'Your crop is now listed!');
        resetForm();
      }

      navigation.goBack();
    } catch (error: any) {
      const { message } = api.handleError(error);
      Alert.alert('Error', message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {/* Header - Matching Home UI */}
      <LinearGradient
        colors={[colors.primaryDark, colors.primary, colors.primaryDark]}
        style={[styles.header, { paddingTop: (insets?.top || 0) + 12 }]}
      >
        <View style={styles.headerContent}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={24} color={Colors.white} />
          </TouchableOpacity>
          <View style={styles.headerTextContainer}>
            <DynamicText style={[styles.headerTitle, { color: Colors.white }]}>
              {editMode ? 'Update Crop' : 'List New Crop'}
            </DynamicText>
            <DynamicText style={[styles.headerSubtitle, { color: 'rgba(255,255,255,0.8)' }]}>
              {editMode ? 'Edit your crop details 🌾' : 'Reach buyers instantly 🌾'}
            </DynamicText>
          </View>
          <View style={{ width: 40 }} />
        </View>
      </LinearGradient>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
        style={{ flex: 1 }}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContainer}
        >
          {/* Main Form Card - Matching Home Card Style */}
          <View style={styles.section}>
            <DynamicText style={[styles.sectionTitle, { color: colors.text }]}>
              Crop Details
            </DynamicText>
            <View style={[styles.mainCard, { backgroundColor: colors.surface }]}>
              <DynamicText style={[styles.inputLabel, { color: colors.textSecondary }]}>
                Crop Name *
              </DynamicText>
              <TextInput
                placeholder="e.g. Organic Basmati Rice"
                placeholderTextColor={colors.textLight}
                value={formData.name}
                onChangeText={(text) => setFormData((prev) => ({ ...prev, name: text }))}
                style={[
                  styles.inputField,
                  {
                    backgroundColor: colors.border + '33',
                    color: colors.text,
                    borderColor: colors.border,
                  },
                ]}
              />

              <View style={styles.row}>
                <View style={{ flex: 1, marginRight: Spacing.sm }}>
                  <DynamicText style={[styles.inputLabel, { color: colors.textSecondary }]}>
                    {editMode ? 'Remaining Quantity (kg) *' : 'Quantity (kg) *'}
                  </DynamicText>
                  <TextInput
                    keyboardType="decimal-pad"
                    placeholder="0.0"
                    placeholderTextColor={colors.textLight}
                    value={editMode ? formData.availableQuantity : formData.quantity}
                    onChangeText={(text) =>
                      editMode
                        ? setFormData((prev) => ({ ...prev, availableQuantity: text }))
                        : setFormData((prev) => ({ ...prev, quantity: text }))
                    }
                    style={[
                      styles.inputField,
                      {
                        backgroundColor: colors.border + '33',
                        color: colors.text,
                        borderColor: colors.border,
                      },
                    ]}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <DynamicText style={[styles.inputLabel, { color: colors.textSecondary }]}>
                    Price/kg (₹) *
                  </DynamicText>
                  <TextInput
                    keyboardType="decimal-pad"
                    placeholder="0.0"
                    placeholderTextColor={colors.textLight}
                    value={formData.pricePerUnit}
                    onChangeText={(text) =>
                      setFormData((prev) => ({ ...prev, pricePerUnit: text }))
                    }
                    style={[
                      styles.inputField,
                      {
                        backgroundColor: colors.border + '33',
                        color: colors.text,
                        borderColor: colors.border,
                      },
                    ]}
                  />
                  <TouchableOpacity
                    style={[styles.aiButton, { backgroundColor: colors.primary + '10' }]}
                    onPress={handleAIPrediction}
                    disabled={aiLoading}
                  >
                    {aiLoading ? (
                      <ActivityIndicator size="small" color={colors.primary} />
                    ) : (
                      <>
                        <Ionicons
                          name="sparkles"
                          size={14}
                          color={colors.primary}
                          style={{ marginRight: 4 }}
                        />
                        <DynamicText style={[styles.aiButtonText, { color: colors.primary }]}>
                          AI Suggest Price
                        </DynamicText>
                      </>
                    )}
                  </TouchableOpacity>
                </View>
              </View>

              {/* Additional Options */}
              <View style={{ marginBottom: 16 }}>
                <DynamicText style={[styles.inputLabel, { marginBottom: 12 }]}>
                  Options & Attributes
                </DynamicText>

                <View
                  style={[
                    styles.switchRow,
                    { backgroundColor: colors.border + '20', borderColor: colors.border },
                  ]}
                >
                  <DynamicText style={[styles.switchLabel, { color: colors.text }]}>
                    Enable Negotiations
                  </DynamicText>
                  <Switch
                    value={formData.isNegotiable}
                    onValueChange={(val) => setFormData((prev) => ({ ...prev, isNegotiable: val }))}
                    trackColor={{ false: colors.border, true: colors.primary }}
                  />
                </View>

                <View
                  style={[
                    styles.switchRow,
                    { backgroundColor: colors.border + '20', borderColor: colors.border },
                  ]}
                >
                  <DynamicText style={[styles.switchLabel, { color: colors.text }]}>
                    Certified Organic
                  </DynamicText>
                  <Switch
                    value={formData.organic}
                    onValueChange={(val) => setFormData((prev) => ({ ...prev, organic: val }))}
                    trackColor={{ false: colors.border, true: colors.primary }}
                  />
                </View>

                <View
                  style={[
                    styles.switchRow,
                    { backgroundColor: colors.border + '20', borderColor: colors.border },
                  ]}
                >
                  <DynamicText style={[styles.switchLabel, { color: colors.text }]}>
                    Pickup Available
                  </DynamicText>
                  <Switch
                    value={formData.pickupAvailable}
                    onValueChange={(val) =>
                      setFormData((prev) => ({ ...prev, pickupAvailable: val }))
                    }
                    trackColor={{ false: colors.border, true: colors.primary }}
                  />
                </View>

                <View style={{ marginTop: 8 }}>
                  <DynamicText style={[styles.inputLabel, { color: colors.textSecondary }]}>
                    Available From (YYYY-MM-DD)
                  </DynamicText>
                  <TextInput
                    placeholder="YYYY-MM-DD"
                    placeholderTextColor={colors.textLight}
                    value={formData.availableFrom}
                    onChangeText={(text) =>
                      setFormData((prev) => ({ ...prev, availableFrom: text }))
                    }
                    style={[
                      styles.inputField,
                      {
                        backgroundColor: colors.border + '33',
                        color: colors.text,
                        borderColor: colors.border,
                      },
                    ]}
                  />
                </View>
              </View>

              <DynamicText style={[styles.inputLabel, { color: colors.textSecondary }]}>
                Description
              </DynamicText>
              <TextInput
                placeholder="Mention quality, harvest date, moisture etc."
                placeholderTextColor={colors.textLight}
                value={formData.description}
                onChangeText={(text) => setFormData((prev) => ({ ...prev, description: text }))}
                multiline
                numberOfLines={4}
                style={[
                  styles.inputField,
                  {
                    height: 100,
                    textAlignVertical: 'top',
                    backgroundColor: colors.border + '33',
                    color: colors.text,
                    borderColor: colors.border,
                  },
                ]}
              />
            </View>
          </View>

          {/* Media Section */}
          <View style={styles.section}>
            <DynamicText style={[styles.sectionTitle, { color: colors.text }]}>
              Photos & Verification
            </DynamicText>
            <View style={[styles.mainCard, { backgroundColor: colors.surface }]}>
              <DynamicText style={[styles.inputLabel, { color: colors.textSecondary }]}>
                Upload Images (Max 5)
              </DynamicText>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.imageScroll}
              >
                {formData.images.map((uri, index) => (
                  <View key={index} style={styles.imageWrapper}>
                    <Image
                      source={{ uri }}
                      style={[styles.previewImage, { borderColor: colors.border }]}
                    />
                    <TouchableOpacity style={styles.removeBadge} onPress={() => removeImage(index)}>
                      <Ionicons name="close" size={14} color="white" />
                    </TouchableOpacity>
                  </View>
                ))}
                {formData.images.length < 5 && (
                  <TouchableOpacity
                    style={[
                      styles.imagePickerSquare,
                      { borderColor: colors.primary, backgroundColor: colors.primary + '08' },
                    ]}
                    onPress={pickImages}
                  >
                    <Ionicons name="camera" size={28} color={colors.primary} />
                    <DynamicText style={[styles.imagePickerText, { color: colors.primary }]}>
                      Add
                    </DynamicText>
                  </TouchableOpacity>
                )}
              </ScrollView>

              <TextInput
                placeholder="e.g. Village, District, State, Pincode"
                placeholderTextColor={colors.textLight}
                value={formData.location.address}
                onChangeText={(text) =>
                  setFormData((prev) => ({
                    ...prev,
                    location: { ...prev.location, address: text },
                  }))
                }
                style={[
                  styles.inputField,
                  {
                    backgroundColor: colors.border + '33',
                    color: colors.text,
                    borderColor: colors.border,
                  },
                ]}
              />

              <TouchableOpacity
                style={[
                  styles.locationBtn,
                  formData.location.latitude !== 0 && styles.locationBtnActive,
                ]}
                onPress={getLocation}
                activeOpacity={0.7}
              >
                <Ionicons
                  name={formData.location.latitude !== 0 ? 'location' : 'location-outline'}
                  size={20}
                  color={Colors.white}
                />
                <DynamicText style={styles.locationBtnText}>
                  {formData.location.latitude !== 0
                    ? 'Auto-Detect Verified'
                    : 'Auto-Detect My Location'}
                </DynamicText>
                {formData.location.latitude !== 0 && (
                  <Ionicons
                    name="checkmark-circle"
                    size={18}
                    color="#A5D6A7"
                    style={{ marginLeft: 5 }}
                  />
                )}
              </TouchableOpacity>
              <DynamicText style={[styles.hintText, { color: colors.textLight }]}>
                Auto-detect provides more accurate results for nearby buyers.
              </DynamicText>
            </View>
          </View>

          {/* Submit Button */}
          <View style={{ paddingHorizontal: Spacing.md, marginTop: 10 }}>
            {loading ? (
              <ActivityIndicator
                size="large"
                color={colors.primary}
                style={{ marginVertical: 20 }}
              />
            ) : (
              <TouchableOpacity style={styles.submitBtn} onPress={handleSubmit}>
                <LinearGradient
                  colors={[colors.primary, colors.primaryDark]}
                  style={styles.gradientBtn}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                >
                  <DynamicText style={[styles.submitText, { color: Colors.white }]}>
                    {editMode ? 'Update Crop' : 'List Crop for Sale'}
                  </DynamicText>
                  <Ionicons name="arrow-forward" size={20} color={Colors.white} />
                </LinearGradient>
              </TouchableOpacity>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: Spacing.md,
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
  headerTextContainer: { alignItems: 'center' },
  headerTitle: { fontSize: 22, fontWeight: '800', color: Colors.white },
  headerSubtitle: { fontSize: 12, color: 'rgba(255,255,255,0.8)', fontWeight: '500' },
  scrollContainer: { paddingBottom: 60, paddingTop: 10 },
  section: { paddingHorizontal: Spacing.md, marginBottom: Spacing.lg },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: Colors.text,
    marginBottom: 12,
    letterSpacing: -0.3,
  },
  mainCard: {
    backgroundColor: Colors.surface,
    borderRadius: 24,
    padding: Spacing.lg,
    ...Shadows.sm,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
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
  row: { flexDirection: 'row' },
  imageScroll: { flexDirection: 'row', marginBottom: 20 },
  imageWrapper: { marginRight: 12, position: 'relative' },
  previewImage: { width: 85, height: 85, borderRadius: 16, borderWidth: 1, borderColor: '#E1E8ED' },
  removeBadge: {
    position: 'absolute',
    top: -5,
    right: -5,
    backgroundColor: '#FF5252',
    borderRadius: 12,
    padding: 3,
    borderWidth: 2,
    borderColor: Colors.white,
    ...Shadows.sm,
  },
  aiButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 8,
    borderRadius: 8,
    backgroundColor: '#E8F5E9',
    marginTop: -10,
    marginBottom: 10,
  },
  aiButtonText: {
    color: Colors.primary,
    fontSize: 12,
    fontWeight: 'bold',
  },
  imagePickerSquare: {
    width: 85,
    height: 85,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: Colors.primary,
    borderStyle: 'dashed',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.primary + '08',
  },
  imagePickerText: { fontSize: 12, color: Colors.primary, fontWeight: '700', marginTop: 4 },
  locationBtn: {
    flexDirection: 'row',
    backgroundColor: '#607D8B',
    paddingVertical: 16,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 5,
  },
  locationBtnActive: { backgroundColor: '#1E88E5' },
  locationBtnText: { color: Colors.white, fontWeight: '700', marginLeft: 8, fontSize: 15 },
  submitBtn: {
    borderRadius: 18,
    overflow: 'hidden',
    ...Shadows.md,
    elevation: 4,
  },
  gradientBtn: {
    flexDirection: 'row',
    paddingVertical: 18,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  submitText: { color: Colors.white, fontSize: 18, fontWeight: '800' },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F5F7F9',
    padding: 14,
    marginBottom: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E1E8ED',
  },
  switchLabel: {
    fontSize: 14,
    color: Colors.text,
    fontWeight: '600',
  },
  hintText: {
    fontSize: 11,
    color: Colors.textLight,
    marginTop: 8,
    textAlign: 'center',
    fontStyle: 'italic',
  },
  soldBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    marginTop: -10,
    marginBottom: 10,
    gap: 4,
  },
  soldBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
});
