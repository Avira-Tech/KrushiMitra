import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Alert,
  RefreshControl,
  Dimensions,
  ActivityIndicator,
} from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Colors, FontSize, Spacing, BorderRadius, Shadows } from '../../constants/theme';
import { useApp } from '../../store/AppContext';
import api, { getMyCrops } from '../../services/api';
import { useFocusEffect } from '@react-navigation/native';
import { DynamicText } from '../../components/shared/DynamicText';
import { ScreenWrapper } from '../../components/shared/ScreenWrapper';
import { PaginationControls } from '../../components/shared/PaginationControls';

const { width } = Dimensions.get('window');

export default function MyListingsScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const { state, getColors } = useApp();
  const colors = getColors();
  
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [myCrops, setMyCrops] = useState<any[]>([]);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [total, setTotal] = useState(0);

  const fetchMyCrops = useCallback(async (p = page, l = limit) => {
    if (!refreshing) setLoading(true);
    try {
      const res = await getMyCrops({ page: p, limit: l });
      if (res.success) {
        setMyCrops(res.data || []);
        setTotal(res.pagination?.total || 0);
        setPage(p);
      }
    } catch (error) {
      console.error('Fetch my crops error:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [refreshing, limit]);

  // Fetch when screen focuses or limit changes
  useFocusEffect(
    useCallback(() => {
      fetchMyCrops(1, limit);
    }, [fetchMyCrops, limit]),
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchMyCrops(1);
  }, [fetchMyCrops]);

  const handleDelete = (crop: any) => {
    Alert.alert('Delete Listing', `Are you sure you want to remove ${crop.name}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            const res = await api.deleteCrop(crop._id);
            if (res.success) fetchMyCrops();
          } catch (err) {
            Alert.alert('Error', 'Could not delete listing');
          }
        },
      },
    ]);
  };

  const renderListingItem = ({ item }: { item: any }) => {
    const imageUri = item.images?.[0]?.url || item.image || 'https://via.placeholder.com/150';

    return (
      <TouchableOpacity
        style={[styles.listingCard, { backgroundColor: colors.surface }]}
        activeOpacity={0.9}
        onPress={() => navigation.navigate('CropDetail', { crop: item })}
      >
        <Image
          source={{ uri: String(imageUri) }}
          style={styles.listingImage}
          contentFit="cover"
          transition={300}
        />
        <View style={styles.listingContent}>
          <View style={styles.cardHeader}>
            <View style={{ flex: 1 }}>
              <DynamicText style={[styles.listingName, { color: colors.text }]} numberOfLines={1}>
                {item.name}
              </DynamicText>
              <DynamicText style={[styles.listingDate, { color: colors.textSecondary }]}>
                Listed on{' '}
                {item.createdAt ? new Date(item.createdAt).toLocaleDateString('en-IN') : 'Recent'}
              </DynamicText>
            </View>
            <View
              style={[
                styles.qualityBadge,
                {
                  backgroundColor:
                    item.status === 'sold'
                      ? colors.error + '15'
                      : item.quality === 'A'
                        ? colors.success + '15'
                        : colors.warning + '15',
                },
              ]}
            >
              <DynamicText
                style={[
                  styles.qualityText,
                  {
                    color:
                      item.status === 'sold'
                        ? colors.error
                        : item.quality === 'A'
                          ? colors.success
                          : colors.warning,
                  },
                ]}
              >
                {item.status === 'sold' ? 'SOLD OUT' : `Grade ${item.quality || 'A'}`}
              </DynamicText>
            </View>
          </View>

          <View style={[styles.statsRow, { backgroundColor: colors.border + '33' }]}>
            <View style={styles.statBox}>
              <DynamicText style={[styles.statLabel, { color: colors.textSecondary }]}>
                Available
              </DynamicText>
              <DynamicText
                style={[
                  styles.statValue,
                  { color: colors.text },
                  item.status === 'sold' && { color: '#C62828' },
                ]}
              >
                {item.status === 'sold' ? '0' : (item.availableQuantity ?? item.quantity)}{' '}
                {item.quantityUnit || 'kg'}
              </DynamicText>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statBox}>
              <DynamicText style={[styles.statLabel, { color: colors.textSecondary }]}>
                Price
              </DynamicText>
              <DynamicText style={[styles.statValue, { color: colors.text }]}>
                ₹{item.pricePerKg}/kg
              </DynamicText>
            </View>
          </View>

          <View style={styles.listingFooter}>
            <TouchableOpacity
              style={[
                styles.statusToggle,
                {
                  backgroundColor:
                    item.status === 'sold'
                      ? colors.error
                      : item.isAvailable
                        ? colors.success
                        : colors.textLight,
                },
              ]}
              onPress={async () => {
                if (item.status === 'sold') return;
                await api.updateCrop(item._id, { isAvailable: !item.isAvailable });
                fetchMyCrops();
              }}
              disabled={item.status === 'sold'}
            >
              <Ionicons
                name={
                  item.status === 'sold'
                    ? 'cart'
                    : item.isAvailable
                      ? 'checkmark-circle'
                      : 'eye-off'
                }
                size={14}
                color="white"
              />
              <DynamicText style={styles.statusToggleText}>
                {item.status === 'sold' ? 'Sold Out' : item.isAvailable ? 'Active' : 'Hidden'}
              </DynamicText>
            </TouchableOpacity>

            <View style={styles.listingActions}>
              <TouchableOpacity
                style={[styles.actionBtn, { backgroundColor: colors.primary + '10' }]}
                onPress={() => navigation.navigate('CropDetail', { crop: item })}
              >
                <Ionicons name="eye-outline" size={18} color={colors.primary} />
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.actionBtn, { backgroundColor: '#FF525210' }]}
                onPress={() => handleDelete(item)}
              >
                <Ionicons name="trash-outline" size={18} color="#FF5252" />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <ScreenWrapper backgroundColor={colors.background} headerTransparent scrollable={false}>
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
              My Inventory
            </DynamicText>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <DynamicText style={[styles.headerSubtitle, { color: Colors.white }]}>
                {total}{' '}
              </DynamicText>
              <DynamicText style={[styles.headerSubtitle, { color: 'rgba(255,255,255,0.8)' }]}>
                Total Items
              </DynamicText>
            </View>
          </View>
          <TouchableOpacity
            onPress={() => navigation.navigate('AddCrop')}
            style={styles.addBtnHeader}
          >
            <Ionicons name="add" size={28} color={Colors.white} />
          </TouchableOpacity>
        </View>
      </LinearGradient>

      {loading && !refreshing ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={myCrops}
          keyExtractor={(item) => item._id || Math.random().toString()}
          renderItem={renderListingItem}
          contentContainerStyle={{ padding: Spacing.md, paddingBottom: 100 }}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[colors.primary]}
              tintColor={colors.primary}
            />
          }
          ListFooterComponent={
            <PaginationControls
              currentPage={page}
              totalItems={total}
              limit={limit}
              onPageChange={(p) => fetchMyCrops(p)}
              onLimitChange={(l) => setLimit(l)}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <View style={[styles.emptyIconCircle, { backgroundColor: colors.primary + '10' }]}>
                <Ionicons name="leaf-outline" size={60} color={colors.primary} />
              </View>
              <DynamicText style={[styles.emptyTitle, { color: colors.text }]}>
                No Crops Listed Yet
              </DynamicText>
              <DynamicText style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
                List your produce to connect with buyers and start earning.
              </DynamicText>
              <TouchableOpacity
                style={[styles.emptyAddBtn, { backgroundColor: colors.primary }]}
                onPress={() => navigation.navigate('AddCrop')}
              >
                <DynamicText style={styles.emptyAddBtnText}>List First Crop</DynamicText>
              </TouchableOpacity>
            </View>
          }
        />
      )}
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: Spacing.md,
    paddingBottom: 25,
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
  addBtnHeader: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },

  listingCard: {
    flexDirection: 'row',
    backgroundColor: Colors.white,
    borderRadius: 24,
    marginBottom: Spacing.md,
    overflow: 'hidden',
    ...Shadows.sm,
    elevation: 3,
  },
  listingImage: { width: 115, height: '100%', minHeight: 140 },
  listingContent: { flex: 1, padding: 12, justifyContent: 'space-between' },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  listingName: { fontSize: 18, fontWeight: '800', color: Colors.text, marginBottom: 2 },
  listingDate: { fontSize: 11, color: Colors.textLight, fontWeight: '500' },
  qualityBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  qualityText: { fontSize: 10, fontWeight: '800', textTransform: 'uppercase' },

  statsRow: {
    flexDirection: 'row',
    backgroundColor: '#F8F9FA',
    borderRadius: 12,
    padding: 8,
    marginVertical: 10,
    alignItems: 'center',
  },
  statBox: { flex: 1, alignItems: 'center' },
  statLabel: {
    fontSize: 10,
    color: Colors.textLight,
    fontWeight: '600',
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  statValue: { fontSize: 14, fontWeight: '800', color: Colors.text },
  statDivider: { width: 1, height: '60%', backgroundColor: '#E0E0E0' },

  listingFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  statusToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    gap: 4,
  },
  statusToggleText: { fontSize: 11, fontWeight: '800', color: Colors.white },
  listingActions: { flexDirection: 'row', gap: 8 },
  actionBtn: {
    padding: 8,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },

  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 60,
    paddingHorizontal: 40,
  },
  emptyIconCircle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: Colors.primary + '10',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  emptyTitle: { fontSize: 20, fontWeight: '800', color: Colors.text, marginBottom: 10 },
  emptySubtitle: {
    fontSize: 14,
    color: Colors.textLight,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 30,
  },
  emptyAddBtn: {
    backgroundColor: Colors.primary,
    paddingHorizontal: 30,
    paddingVertical: 15,
    borderRadius: 16,
    ...Shadows.md,
  },
  emptyAddBtnText: { color: Colors.white, fontSize: 16, fontWeight: '800' },
});
