import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Image,
  Dimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Colors, FontSize, Spacing, Shadows, BorderRadius } from '../../constants/theme';
import api from '../../services/api';

const { width } = Dimensions.get('window');

export default function TransportSelectionScreen({ navigation, route }: any) {
  const insets = useSafeAreaInsets();
  const { contractId, quantity } = route.params;

  const [loading, setLoading] = useState(true);
  const [trucks, setTrucks] = useState<any[]>([]);
  const [requesting, setRequesting] = useState<string | null>(null);

  useEffect(() => {
    loadTrucks();
  }, []);

  const loadTrucks = async () => {
    try {
      const res = await api.getSuggestedTrucks(quantity || 100);
      if (res.success) {
        setTrucks(res.data);
      }
    } catch (e) {
      console.error('Load trucks:', e);
    } finally {
      setLoading(false);
    }
  };

  const handleRequest = async (truckId: string) => {
    setRequesting(truckId);
    try {
      const res = await api.requestTransport(contractId, truckId);
      if (res.success) {
        Alert.alert(
          'Request Sent!',
          'The truck owner has been notified. They will confirm the availability shortly.',
          [{ text: 'OK', onPress: () => navigation.goBack() }],
        );
      } else {
        Alert.alert('Error', res.message);
      }
    } catch (e) {
      Alert.alert('Error', 'Failed to send request');
    } finally {
      setRequesting(null);
    }
  };

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={[Colors.primaryDark, Colors.primary]}
        style={[styles.header, { paddingTop: insets.top + 12 }]}
      >
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={Colors.white} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Select Transport</Text>
      </LinearGradient>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={Colors.primary} />
          <Text style={styles.loadingText}>Finding nearby trucks...</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <View style={styles.infoBox}>
            <Ionicons name="information-circle" size={20} color={Colors.primary} />
            <Text style={styles.infoText}>
              Select a truck to deliver your {quantity}kg crop. The owner will provide a price quote
              based on distance.
            </Text>
          </View>

          {trucks.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="bus-outline" size={64} color={Colors.textLight} />
              <Text style={styles.emptyTitle}>No trucks available</Text>
              <Text style={styles.emptySubtitle}>Try again later or check for local options.</Text>
            </View>
          ) : (
            trucks.map((truck) => (
              <TouchableOpacity
                key={truck._id}
                style={styles.truckCard}
                activeOpacity={0.9}
                onPress={() => handleRequest(truck._id)}
                disabled={!!requesting}
              >
                <View style={styles.truckImageContainer}>
                  <Text style={styles.truckIcon}>🚛</Text>
                </View>

                <View style={styles.truckDetails}>
                  <View style={styles.row}>
                    <Text style={styles.truckType}>{truck.vehicleType}</Text>
                    <View style={styles.ratingBadge}>
                      <Ionicons name="star" size={12} color="#FFB300" />
                      <Text style={styles.ratingText}>{truck.owner?.rating?.average || '4.5'}</Text>
                    </View>
                  </View>

                  <Text style={styles.plateNumber}>{truck.plateNumber}</Text>
                  <Text style={styles.ownerName}>Owned by: {truck.owner?.name}</Text>

                  <View style={styles.specsRow}>
                    <View style={styles.spec}>
                      <Ionicons name="cube-outline" size={14} color={Colors.textSecondary} />
                      <Text style={styles.specText}>{truck.capacityKg} kg</Text>
                    </View>
                    <View style={styles.spec}>
                      <Ionicons name="cash-outline" size={14} color={Colors.textSecondary} />
                      <Text style={styles.specText}>₹{truck.pricePerKm}/km</Text>
                    </View>
                  </View>
                </View>

                <View style={styles.actionArea}>
                  {requesting === truck._id ? (
                    <ActivityIndicator color={Colors.primary} />
                  ) : (
                    <Ionicons name="chevron-forward" size={24} color={Colors.primary} />
                  )}
                </View>
              </TouchableOpacity>
            ))
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 16,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: '800',
    color: Colors.white,
    textAlign: 'center',
    marginRight: 40,
  },

  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { marginTop: 12, color: Colors.textSecondary, fontWeight: '600' },

  scrollContent: { padding: 16 },
  infoBox: {
    flexDirection: 'row',
    backgroundColor: Colors.primary + '10',
    padding: 12,
    borderRadius: 12,
    marginBottom: 20,
    alignItems: 'center',
    gap: 10,
  },
  infoText: { flex: 1, fontSize: 12, color: Colors.text, lineHeight: 18 },

  truckCard: {
    flexDirection: 'row',
    backgroundColor: Colors.white,
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    ...Shadows.sm,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  truckImageContainer: {
    width: 60,
    height: 60,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  truckIcon: { fontSize: 32 },

  truckDetails: { flex: 1, marginLeft: 16 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  truckType: { fontSize: 16, fontWeight: '800', color: Colors.text },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFF8E1',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  ratingText: { fontSize: 12, fontWeight: '700', color: '#FF8F00' },

  plateNumber: { fontSize: 12, fontWeight: '600', color: Colors.textSecondary, marginBottom: 2 },
  ownerName: { fontSize: 11, color: Colors.textLight, marginBottom: 8 },

  specsRow: { flexDirection: 'row', gap: 12 },
  spec: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  specText: { fontSize: 12, color: Colors.textSecondary, fontWeight: '600' },

  actionArea: { justifyContent: 'center', paddingLeft: 8 },

  emptyState: { alignItems: 'center', marginTop: 100 },
  emptyTitle: { fontSize: 18, fontWeight: '800', color: Colors.text, marginTop: 16 },
  emptySubtitle: {
    fontSize: 14,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginTop: 8,
    paddingHorizontal: 40,
  },
});
