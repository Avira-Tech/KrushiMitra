import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  FlatList,
  Alert,
  Dimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Shadows, Spacing } from '../../constants/theme';
import api from '../../services/api';
import { useApp } from '../../store/AppContext';
import { DynamicText } from '../../components/shared/DynamicText';
import { ScreenWrapper } from '../../components/shared/ScreenWrapper';

const { width } = Dimensions.get('window');

export default function MyTrucksScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const { state, getColors } = useApp();
  const colors = getColors();
  const isDark = colors.isDark;
  const [loading, setLoading] = useState(true);
  const [trucks, setTrucks] = useState<any[]>([]);

  useEffect(() => {
    fetchTrucks();
  }, []);

  const fetchTrucks = async () => {
    try {
      setLoading(true);
      const res = await api.getMyTrucks();
      if (res.success) {
        setTrucks(res.data);
      }
    } catch (error) {
      console.log('Failed to fetch trucks');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteTruck = (id: string) => {
    Alert.alert('Delete Truck', 'Are you sure you want to remove this truck from your fleet?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            const res = await api.deleteTruck(id);
            if (res.success) {
              Alert.alert('Success', 'Truck removed successfully');
              fetchTrucks();
            }
          } catch (err) {
            Alert.alert('Error', 'Failed to delete truck');
          }
        },
      },
    ]);
  };

  const renderTruckCard = ({ item }: { item: any }) => (
    <View style={[styles.truckCard, { backgroundColor: colors.surface }]}>
      <View style={styles.truckHeader}>
        <LinearGradient
          colors={[colors.primary + '20', colors.primary + '05']}
          style={styles.truckIconBg}
        >
          <Ionicons name="bus" size={28} color={colors.primary} />
        </LinearGradient>
        <View style={{ flex: 1, marginLeft: 16 }}>
          <DynamicText style={[styles.plateNumber, { color: colors.text }]}>
            {item.plateNumber}
          </DynamicText>
          <DynamicText style={[styles.vehicleType, { color: colors.textSecondary }]}>
            {item.vehicleType}
          </DynamicText>
        </View>
        <View
          style={[
            styles.statusBadge,
            { backgroundColor: item.isApproved ? colors.success + '15' : colors.warning + '15' },
          ]}
        >
          <View
            style={[
              styles.statusDot,
              { backgroundColor: item.isApproved ? colors.success : colors.warning },
            ]}
          />
          <DynamicText
            style={[
              styles.statusText,
              { color: item.isApproved ? colors.success : colors.warning },
            ]}
          >
            {item.isApproved ? 'VERIFIED' : 'PENDING'}
          </DynamicText>
        </View>
      </View>

      <View style={[styles.detailsRow, { borderTopColor: colors.border }]}>
        <View style={styles.detailItem}>
          <View style={[styles.detailIcon, { backgroundColor: colors.info + '10' }]}>
            <Ionicons name="cube-outline" size={14} color={colors.info} />
          </View>
          <View>
            <DynamicText style={[styles.detailLabel, { color: colors.textLight }]}>
              Capacity
            </DynamicText>
            <DynamicText style={[styles.detailValue, { color: colors.text }]}>
              {item.capacityKg} kg
            </DynamicText>
          </View>
        </View>
        <View style={styles.detailItem}>
          <View style={[styles.detailIcon, { backgroundColor: colors.success + '10' }]}>
            <Ionicons name="cash-outline" size={14} color={colors.success} />
          </View>
          <View>
            <DynamicText style={[styles.detailLabel, { color: colors.textLight }]}>
              Rate
            </DynamicText>
            <DynamicText style={[styles.detailValue, { color: colors.text }]}>
              ₹{item.pricePerKm}/km
            </DynamicText>
          </View>
        </View>
        <View style={styles.detailItem}>
          <View style={[styles.detailIcon, { backgroundColor: colors.accent + '10' }]}>
            <Ionicons name="person-outline" size={14} color={colors.accent} />
          </View>
          <View>
            <DynamicText style={[styles.detailLabel, { color: colors.textLight }]}>
              Driver
            </DynamicText>
            <DynamicText style={[styles.detailValue, { color: colors.text }]}>
              {item.driverName || 'Self'}
            </DynamicText>
          </View>
        </View>
      </View>

      <View
        style={[
          styles.actionRow,
          { backgroundColor: isDark ? colors.border + '20' : colors.background },
        ]}
      >
        <TouchableOpacity
          style={styles.actionBtn}
          onPress={() => navigation.navigate('AddTruck', { truck: item })}
        >
          <Ionicons name="create-outline" size={18} color={colors.primary} />
          <DynamicText style={[styles.actionBtnText, { color: colors.primary }]}>
            Edit Details
          </DynamicText>
        </TouchableOpacity>
        <View style={[styles.actionDivider, { backgroundColor: colors.border }]} />
        <TouchableOpacity style={styles.actionBtn} onPress={() => handleDeleteTruck(item._id)}>
          <Ionicons name="trash-outline" size={18} color={colors.error} />
          <DynamicText style={[styles.actionBtnText, { color: colors.error }]}>Remove</DynamicText>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <ScreenWrapper backgroundColor={colors.background} headerTransparent scrollable={false}>
      <LinearGradient
        colors={[colors.primaryDark, colors.primary]}
        style={[styles.header, { paddingTop: insets.top + 10 }]}
      >
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color="#FFF" />
        </TouchableOpacity>
        <DynamicText style={styles.headerTitle}>My Fleet</DynamicText>
        <TouchableOpacity onPress={() => navigation.navigate('AddTruck')} style={styles.addBtn}>
          <Ionicons name="add" size={28} color="#FFF" />
        </TouchableOpacity>
      </LinearGradient>

      {loading && trucks.length === 0 ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={trucks}
          keyExtractor={(item) => item._id}
          renderItem={renderTruckCard}
          contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 40 }]}
          refreshControl={
            <RefreshControl
              refreshing={loading}
              onRefresh={fetchTrucks}
              colors={[colors.primary]}
            />
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <View style={[styles.emptyIconContainer, { backgroundColor: colors.primary + '10' }]}>
                <Ionicons name="bus-outline" size={60} color={colors.primary} />
              </View>
              <DynamicText style={[styles.emptyText, { color: colors.text }]}>
                No trucks registered
              </DynamicText>
              <DynamicText style={[styles.emptySubtext, { color: colors.textSecondary }]}>
                Add your vehicles to start accepting transport jobs and earning.
              </DynamicText>
              <TouchableOpacity
                style={[styles.emptyAddBtn, { backgroundColor: colors.primary }]}
                onPress={() => navigation.navigate('AddTruck')}
              >
                <Ionicons name="add-circle" size={20} color="#FFF" />
                <DynamicText style={styles.emptyAddBtnText}>Register First Truck</DynamicText>
              </TouchableOpacity>
            </View>
          }
        />
      )}
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 24,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    ...Shadows.md,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#FFF',
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
  },
  addBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'flex-end',
  },
  list: {
    padding: 20,
  },
  truckCard: {
    borderRadius: 28,
    padding: 20,
    marginBottom: 20,
    ...Shadows.md,
  },
  truckHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  truckIconBg: {
    width: 60,
    height: 60,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  plateNumber: {
    fontSize: 18,
    fontWeight: '900',
  },
  vehicleType: {
    fontSize: 13,
    marginTop: 4,
    fontWeight: '600',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    gap: 6,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  detailsRow: {
    flexDirection: 'row',
    marginTop: 24,
    paddingTop: 20,
    borderTopWidth: 1,
    justifyContent: 'space-between',
  },
  detailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  detailIcon: {
    width: 28,
    height: 28,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  detailLabel: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  detailValue: {
    fontSize: 14,
    fontWeight: '800',
    marginTop: 1,
  },
  actionRow: {
    flexDirection: 'row',
    marginTop: 20,
    borderRadius: 16,
    overflow: 'hidden',
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    gap: 8,
  },
  actionBtnText: {
    fontSize: 14,
    fontWeight: '800',
  },
  actionDivider: {
    width: 1,
    marginVertical: 10,
    opacity: 0.3,
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    marginTop: 80,
    paddingHorizontal: 40,
  },
  emptyIconContainer: {
    width: 120,
    height: 120,
    borderRadius: 60,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  emptyText: {
    fontSize: 22,
    fontWeight: '900',
    marginTop: 0,
    textAlign: 'center',
  },
  emptySubtext: {
    fontSize: 14,
    marginTop: 12,
    textAlign: 'center',
    lineHeight: 22,
    opacity: 0.8,
  },
  emptyAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 28,
    paddingVertical: 16,
    borderRadius: 20,
    marginTop: 32,
    ...Shadows.md,
  },
  emptyAddBtnText: {
    fontWeight: '900',
    fontSize: 16,
    color: '#FFF',
  },
});
