import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  Dimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { Shadows, Spacing } from '../../constants/theme';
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
      />
    </View>
  </View>
);

export default function AddTruckScreen({ navigation, route }: any) {
  const insets = useSafeAreaInsets();
  const { state, getColors } = useApp();
  const colors = getColors();
  const isDark = colors.isDark;
  const truck = route?.params?.truck;
  const isEdit = !!truck;

  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    plateNumber: truck?.plateNumber || '',
    vehicleType: truck?.vehicleType || 'Mini Truck',
    capacityKg: truck?.capacityKg?.toString() || '',
    driverName: truck?.driverName || '',
    driverPhone: truck?.driverPhone || '',
    pricePerKm: truck?.pricePerKm?.toString() || '',
  });

  const vehicleTypes = [
    { label: 'Mini Truck', icon: 'cube-outline', capacity: 'Up to 1.5T' },
    { label: 'Pickup', icon: 'car-outline', capacity: 'Up to 3T' },
    { label: 'Large Truck', icon: 'bus-outline', capacity: 'Up to 15T' },
    { label: 'Trailer', icon: 'grid-outline', capacity: 'Over 20T' },
  ];

  const handleSubmit = async () => {
    if (
      !form.plateNumber ||
      !form.capacityKg ||
      !form.driverName ||
      !form.driverPhone ||
      !form.pricePerKm
    ) {
      Alert.alert('Missing Info', 'Please fill all fields to proceed.');
      return;
    }

    try {
      setLoading(true);
      const data = {
        ...form,
        capacityKg: Number(form.capacityKg),
        pricePerKm: Number(form.pricePerKm),
      };

      const res = isEdit ? await api.updateTruck(truck._id, data) : await api.registerTruck(data);

      if (res.success) {
        Alert.alert(
          'Success',
          isEdit ? 'Truck updated successfully' : 'Truck registered successfully!',
          [{ text: 'OK', onPress: () => navigation.goBack() }],
        );
      } else {
        Alert.alert('Error', res.message || 'Failed to process request');
      }
    } catch (err) {
      Alert.alert('Error', 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenWrapper
      backgroundColor={colors.background}
      keyboardAware
      scrollable={false}
      headerTransparent
    >
      <LinearGradient
        colors={[colors.primaryDark, colors.primary]}
        style={[styles.header, { paddingTop: insets.top + 10 }]}
      >
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color="#FFF" />
        </TouchableOpacity>
        <DynamicText style={styles.headerTitle}>
          {isEdit ? 'Edit Vehicle' : 'Add Vehicle'}
        </DynamicText>
        <View style={{ width: 44 }} />
      </LinearGradient>

      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 40 }]}
        showsVerticalScrollIndicator={false}
      >
        <View
          style={[
            styles.infoBanner,
            { backgroundColor: colors.primary + '10', borderColor: colors.primary + '20' },
          ]}
        >
          <Ionicons name="shield-checkmark" size={20} color={colors.primary} />
          <DynamicText style={[styles.infoBannerText, { color: colors.primary }]}>
            Verified vehicles get 3x more transport requests.
          </DynamicText>
        </View>

        <View style={styles.sectionHeader}>
          <DynamicText style={[styles.sectionTitle, { color: colors.text }]}>
            Vehicle Type
          </DynamicText>
          <DynamicText style={[styles.sectionSub, { color: colors.textSecondary }]}>
            Choose your fleet category
          </DynamicText>
        </View>

        <View style={styles.typeGrid}>
          {vehicleTypes.map((item) => (
            <TouchableOpacity
              key={item.label}
              style={[
                styles.typeCard,
                { backgroundColor: colors.surface },
                form.vehicleType === item.label && {
                  borderColor: colors.primary,
                  backgroundColor: colors.primary + '05',
                },
              ]}
              onPress={() => setForm({ ...form, vehicleType: item.label })}
            >
              <View
                style={[
                  styles.typeIconBg,
                  { backgroundColor: colors.border + '20' },
                  form.vehicleType === item.label && { backgroundColor: colors.primary },
                ]}
              >
                <Ionicons
                  name={item.icon as any}
                  size={24}
                  color={form.vehicleType === item.label ? '#FFF' : colors.primary}
                />
              </View>
              <DynamicText
                style={[
                  styles.typeLabel,
                  { color: colors.text },
                  form.vehicleType === item.label && { color: colors.primary },
                ]}
              >
                {item.label}
              </DynamicText>
              <DynamicText style={[styles.typeCap, { color: colors.textLight }]}>
                {item.capacity}
              </DynamicText>
            </TouchableOpacity>
          ))}
        </View>

        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <DynamicText style={[styles.cardTitle, { color: colors.text }]}>
            Technical Details
          </DynamicText>

          <InputField
            label="Registration Plate Number"
            placeholder="e.g. MH-12-AB-1234"
            value={form.plateNumber}
            onChangeText={(t: string) => setForm({ ...form, plateNumber: t.toUpperCase() })}
            icon="barcode-outline"
            colors={colors}
            isDark={isDark}
          />

          <View style={styles.row}>
            <View style={{ flex: 1, marginRight: 10 }}>
              <InputField
                label="Payload Capacity (kg)"
                placeholder="2000"
                value={form.capacityKg}
                onChangeText={(t: string) => setForm({ ...form, capacityKg: t.replace(/\D/g, '') })}
                keyboardType="numeric"
                icon="cube-outline"
                colors={colors}
                isDark={isDark}
              />
            </View>
            <View style={{ flex: 1, marginLeft: 10 }}>
              <InputField
                label="Rate per KM (₹)"
                placeholder="15"
                value={form.pricePerKm}
                onChangeText={(t: string) => setForm({ ...form, pricePerKm: t.replace(/\D/g, '') })}
                keyboardType="numeric"
                icon="cash-outline"
                colors={colors}
                isDark={isDark}
              />
            </View>
          </View>

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          <DynamicText style={[styles.cardTitle, { color: colors.text }]}>
            Driver Details
          </DynamicText>

          <InputField
            label="Driver Full Name"
            placeholder="Enter name"
            value={form.driverName}
            onChangeText={(t: string) => setForm({ ...form, driverName: t })}
            icon="person-outline"
            colors={colors}
            isDark={isDark}
          />

          <InputField
            label="Driver Mobile Number"
            placeholder="10-digit number"
            value={form.driverPhone}
            onChangeText={(t: string) =>
              setForm({ ...form, driverPhone: t.replace(/\D/g, '').slice(0, 10) })
            }
            keyboardType="phone-pad"
            icon="call-outline"
            colors={colors}
            isDark={isDark}
          />

          <TouchableOpacity
            style={[styles.submitBtn, loading && { opacity: 0.8 }]}
            onPress={handleSubmit}
            disabled={loading}
          >
            <LinearGradient
              colors={[colors.primaryDark, colors.primary]}
              style={styles.submitGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
            >
              {loading ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <>
                  <DynamicText style={styles.submitBtnText}>
                    {isEdit ? 'Update Vehicle' : 'Register Vehicle'}
                  </DynamicText>
                  <Ionicons
                    name="chevron-forward"
                    size={20}
                    color="#FFF"
                    style={{ marginLeft: 8 }}
                  />
                </>
              )}
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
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
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: '#FFF',
  },
  scrollContent: {
    padding: 20,
  },
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 18,
    marginBottom: 28,
    borderWidth: 1,
  },
  infoBannerText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    marginLeft: 12,
  },
  sectionHeader: {
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '900',
  },
  sectionSub: {
    fontSize: 13,
    marginTop: 4,
    fontWeight: '600',
  },
  typeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 28,
  },
  typeCard: {
    width: (width - 52) / 2,
    borderRadius: 24,
    padding: 18,
    alignItems: 'center',
    ...Shadows.sm,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  typeIconBg: {
    width: 52,
    height: 52,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  typeLabel: {
    fontSize: 15,
    fontWeight: '900',
  },
  typeCap: {
    fontSize: 10,
    fontWeight: '800',
    marginTop: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  card: {
    borderRadius: 28,
    padding: 24,
    ...Shadows.md,
    marginBottom: 20,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: '800',
    marginBottom: 24,
  },
  row: {
    flexDirection: 'row',
  },
  label: {
    fontSize: 13,
    fontWeight: '800',
    marginBottom: 10,
    marginLeft: 2,
  },
  inputGroup: {
    marginBottom: 20,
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
  divider: {
    height: 1,
    marginVertical: 24,
    opacity: 0.5,
  },
  submitBtn: {
    marginTop: 20,
    borderRadius: 20,
    overflow: 'hidden',
    ...Shadows.lg,
  },
  submitGradient: {
    paddingVertical: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitBtnText: {
    fontSize: 16,
    fontWeight: '900',
    color: '#FFF',
  },
});
