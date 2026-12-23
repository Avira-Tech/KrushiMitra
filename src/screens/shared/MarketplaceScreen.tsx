import React, { useState, useMemo, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  Modal,
  ScrollView,
  Platform,
  ActivityIndicator,
  RefreshControl,
  Dimensions,
  Image,
} from 'react-native';
import { DynamicText } from '../../components/shared/DynamicText';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Colors, FontSize, Spacing, BorderRadius, Shadows, Typography } from '../../constants/theme';
import Skeleton from '../../components/shared/Skeleton';
import { useApp } from '../../store/AppContext';
import api, { getCrops } from '../../services/api';
import { PaginationControls } from '../../components/shared/PaginationControls';
import { useResponsive } from '../../hooks/useResponsive';
import { MasterDetailLayout } from '../../components/shared/ResponsiveShell';
import { Button, EmptyState, StatusBadge } from '../../components/ui';

const { width } = Dimensions.get('window');

const CropCard = React.memo(({ item, onPress, onOfferPress, onRatingPress }: any) => {
  const { state, getColors } = useApp();
  const colors = getColors();
  const isDark = colors.isDark;
  const imageUri = item.images?.[0]?.url || item.image || 'https://via.placeholder.com/300';

  return (
    <TouchableOpacity
      style={[styles.card, { backgroundColor: colors.surface }]}
      onPress={onPress}
      activeOpacity={0.9}
    >
      <Image source={{ uri: String(imageUri) }} style={styles.cardImage} resizeMode="cover" />
      <View style={styles.cardContent}>
        <View style={styles.cardHeader}>
          <DynamicText style={[styles.cropName, { color: colors.text }]} numberOfLines={1}>
            {item.name}
          </DynamicText>
          {item.status === 'sold' ? (
            <View style={[styles.badge, { backgroundColor: colors.error + '20' }]}>
              <DynamicText style={[styles.badgeText, { color: colors.error }]}>
                SOLD OUT
              </DynamicText>
            </View>
          ) : (
            <View
              style={[
                styles.badge,
                {
                  backgroundColor:
                    item.quality === 'A' ? colors.success + '20' : colors.warning + '20',
                },
              ]}
            >
              <DynamicText
                style={[
                  styles.badgeText,
                  { color: item.quality === 'A' ? colors.success : colors.warning },
                ]}
              >
                Grade {item.quality || 'A'}
              </DynamicText>
            </View>
          )}
        </View>

        <View style={styles.infoRow}>
          <View style={[styles.farmerIcon, { backgroundColor: colors.primary + '15' }]}>
            <DynamicText style={[styles.farmerInitial, { color: colors.primary }]}>
              {(item.farmer?.name || 'F').charAt(0)}
            </DynamicText>
          </View>
          <DynamicText
            style={[styles.farmerName, { color: colors.textSecondary }]}
            numberOfLines={1}
          >
            {item.farmer?.name || 'Verified Farmer'}
          </DynamicText>
          <TouchableOpacity
            style={[styles.ratingTag, { backgroundColor: isDark ? colors.border : '#FFF9E6' }]}
            onPress={onRatingPress}
          >
            <Ionicons name="star" size={10} color="#FFD54F" />
            <DynamicText style={[styles.ratingVal, { color: isDark ? colors.text : '#B8860B' }]}>
              {item.farmer?.rating?.average || '0.0'}
            </DynamicText>
          </TouchableOpacity>
        </View>

        <View style={styles.locRow}>
          <Ionicons name="location-sharp" size={12} color={colors.primary} />
          <DynamicText style={[styles.locText, { color: colors.textLight }]} numberOfLines={1}>
            {item.location?.address || 'Local Mandi'}
          </DynamicText>
        </View>

        <View style={styles.cardFooter}>
          <View>
            <DynamicText style={[styles.priceValue, { color: colors.primary }]}>
              ₹{item.pricePerKg}/kg
            </DynamicText>
            <DynamicText style={[styles.qtyLabel, { color: colors.textLight }]}>
              {item.status === 'sold'
                ? 'No stock available'
                : `${item.availableQuantity ?? item.quantity} ${item.quantityUnit || 'kg'} available`}
            </DynamicText>
          </View>
          <TouchableOpacity
            style={[
              styles.offerBtn,
              { backgroundColor: colors.primary },
              item.status === 'sold' && { backgroundColor: colors.border },
            ]}
            onPress={onOfferPress}
            disabled={item.status === 'sold'}
          >
            <DynamicText
              style={[styles.offerBtnText, item.status === 'sold' && { color: colors.textLight }]}
            >
              Offer
            </DynamicText>
          </TouchableOpacity>
        </View>
      </View>
    </TouchableOpacity>
  );
});

export default function MarketplaceScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const { state, getColors } = useApp();
  const colors = getColors();

  const [crops, setCrops] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedQuality, setSelectedQuality] = useState<string>('All');
  const [maxDistance, setMaxDistance] = useState(500);
  const [showFilter, setShowFilter] = useState(false);
  const [sortBy, setSortBy] = useState('createdAt');
  
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [total, setTotal] = useState(0);

  const loadCrops = useCallback(async (p = page, l = limit) => {
    if (!refreshing) setLoading(true);
    try {
      const params: any = {
        page: p,
        limit: l,
        search: search || undefined,
        quality: selectedQuality !== 'All' ? selectedQuality : undefined,
        sortBy,
        maxDistance: maxDistance !== 500 ? maxDistance : undefined,
      };
      const res = await getCrops(params);
      if (res.success) {
        setCrops(res.data || []);
        setTotal(res.pagination?.total || 0);
        setPage(p);
      }
    } catch (err) {
      console.error('Load crops error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [search, selectedQuality, sortBy, maxDistance, refreshing, limit]);

  useEffect(() => {
    loadCrops(1, limit);
  }, [search, selectedQuality, sortBy, maxDistance, limit]);

  const { isTabletPortrait, isTabletLandscape } = useResponsive();
  const [selectedCrop, setSelectedCrop] = useState<any>(null);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadCrops(1);
  }, [loadCrops]);

  if (loading && !refreshing && crops.length === 0) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <LinearGradient
          colors={[colors.primary, colors.primary + 'CC']}
          style={[styles.header, { paddingTop: insets.top + 12, paddingBottom: 25 }]}
        >
          <Skeleton
            width={180}
            height={28}
            variant="text"
            style={{ backgroundColor: 'rgba(255,255,255,0.2)', marginBottom: 20 }}
          />
          <Skeleton
            height={50}
            style={{ backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 16 }}
          />
        </LinearGradient>

        <View style={{ padding: 15 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 20 }}>
            <Skeleton width={90} height={35} style={{ borderRadius: 12 }} />
            <Skeleton width={90} height={35} style={{ borderRadius: 12 }} />
          </View>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 15 }}>
            {[1, 2, 3, 4].map((i) => (
              <View
                key={i}
                style={{
                  width: (width - 45) / 2,
                  backgroundColor: Colors.white,
                  borderRadius: 20,
                  overflow: 'hidden',
                  height: 260,
                  ...Shadows.sm,
                }}
              >
                <Skeleton height={140} />
                <View style={{ padding: 10 }}>
                  <Skeleton height={20} width="80%" style={{ marginBottom: 10 }} />
                  <Skeleton height={15} width="60%" style={{ marginBottom: 10 }} />
                  <Skeleton height={35} width="100%" style={{ marginTop: 10, borderRadius: 10 }} />
                </View>
              </View>
            ))}
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <LinearGradient
        colors={[colors.primary, colors.primary + 'CC', colors.primary + '99']}
        style={[styles.header, { paddingTop: insets.top + 12 }]}
      >
        <View style={styles.headerTop}>
          <DynamicText style={styles.headerTitle}>Agri Marketplace</DynamicText>
          <TouchableOpacity style={styles.filterToggle} onPress={() => setShowFilter(true)}>
            <Ionicons name="options" size={22} color={Colors.white} />
          </TouchableOpacity>
        </View>

        <View style={[styles.searchSection, { backgroundColor: colors.surface }]}>
          <Ionicons name="search" size={18} color={colors.textLight} />
          <TextInput
            style={[styles.searchInput, { color: colors.text }]}
            placeholder="Search crop, farmer or city..."
            placeholderTextColor={colors.textLight}
            value={search}
            onChangeText={setSearch}
          />
        </View>
      </LinearGradient>

      <View
        style={[
          styles.filterBar,
          { backgroundColor: colors.surface, borderBottomColor: colors.border },
        ]}
      >
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipScroll}
        >
          <Text style={[styles.barLabel, { color: colors.textLight }]}>Distance:</Text>
          {[50, 100, 500].map((d) => (
            <TouchableOpacity
              key={d}
              style={[
                styles.chip,
                { backgroundColor: colors.border, borderColor: colors.border },
                maxDistance === d && [
                  styles.chipActive,
                  { backgroundColor: colors.primary, borderColor: colors.primary },
                ],
              ]}
              onPress={() => setMaxDistance(d)}
            >
              <DynamicText
                style={[
                  styles.chipText,
                  { color: colors.textSecondary },
                  maxDistance === d && styles.chipTextActive,
                ]}
              >
                {d}km
              </DynamicText>
            </TouchableOpacity>
          ))}
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <Text style={[styles.barLabel, { color: colors.textLight }]}>Quality:</Text>
          {['A', 'B'].map((q) => (
            <TouchableOpacity
              key={q}
              style={[
                styles.chip,
                { backgroundColor: colors.border, borderColor: colors.border },
                selectedQuality === q && [
                  styles.chipActive,
                  { backgroundColor: colors.primary, borderColor: colors.primary },
                ],
              ]}
              onPress={() => setSelectedQuality(selectedQuality === q ? 'All' : q)}
            >
              <DynamicText
                style={[
                  styles.chipText,
                  { color: colors.textSecondary },
                  selectedQuality === q && styles.chipTextActive,
                ]}
              >
                Grade {q}
              </DynamicText>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <MasterDetailLayout
        master={
          <FlatList
            key={isTabletPortrait ? 'tablet-2col' : 'list-1col'}
            numColumns={isTabletPortrait ? 2 : 1}
            columnWrapperStyle={isTabletPortrait ? { gap: Spacing.sm } : undefined}
            data={crops}
            renderItem={({ item }) => (
              <View style={isTabletPortrait ? { flex: 1 } : undefined}>
                <CropCard
                  item={item}
                  onPress={() => {
                    if (isTabletLandscape) {
                      setSelectedCrop(item);
                    } else {
                      navigation.navigate('CropDetail', { crop: item });
                    }
                  }}
                  onOfferPress={() =>
                    item.status !== 'sold' && navigation.navigate('MakeOffer', { crop: item })
                  }
                  onRatingPress={() =>
                    navigation.navigate('UserReviews', {
                      userId: item.farmer?._id || item.farmer,
                      userName: item.farmer?.name,
                    })
                  }
                />
              </View>
            )}
            keyExtractor={(item) => item._id || item.id || Math.random().toString()}
            contentContainerStyle={{ padding: Spacing.md, paddingBottom: 100 }}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                colors={[Colors.primary]}
              />
            }
            ListFooterComponent={
              <PaginationControls
                currentPage={page}
                totalItems={total}
                limit={limit}
                onPageChange={(p) => loadCrops(p)}
                onLimitChange={(l) => setLimit(l)}
              />
            }
            ListEmptyComponent={
              <EmptyState
                icon="leaf-outline"
                title="No Crops Found"
                subtitle="Try adjusting your filters or search terms."
              />
            }
          />
        }
        detail={
          selectedCrop ? (
            <ScrollView
              style={{ flex: 1, backgroundColor: colors.background }}
              contentContainerStyle={{ padding: Spacing.lg }}
            >
              <Image
                source={{
                  uri: String(
                    selectedCrop.images?.[0]?.url ||
                      selectedCrop.image ||
                      'https://via.placeholder.com/600x320',
                  ),
                }}
                style={{ width: '100%', height: 240, borderRadius: BorderRadius.lg }}
                resizeMode="cover"
              />
              <View style={{ marginTop: Spacing.md, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <DynamicText style={[{ fontSize: FontSize.xxl, fontWeight: '800', color: colors.text, flex: 1 }]}>
                  {selectedCrop.name}
                </DynamicText>
                <StatusBadge
                  status={selectedCrop.status === 'sold' ? 'rejected' : 'approved'}
                  label={selectedCrop.status === 'sold' ? 'Sold Out' : `Grade ${selectedCrop.quality || 'A'}`}
                />
              </View>
              <DynamicText style={[{ fontSize: FontSize.xl, fontWeight: '800', color: colors.primary, marginTop: 8 }, Typography.tabular]}>
                ₹{selectedCrop.pricePerKg}/kg · {((selectedCrop.quantity || 0) / 1000).toFixed(1)}T available
              </DynamicText>
              <DynamicText style={{ fontSize: FontSize.sm, color: colors.textSecondary, marginTop: 6 }}>
                Farmer: {selectedCrop.farmer?.name || selectedCrop.farmerName || 'Verified Farmer'}
              </DynamicText>
              {selectedCrop.description ? (
                <DynamicText style={{ fontSize: FontSize.md, color: colors.text, marginTop: Spacing.md, lineHeight: 22 }}>
                  {selectedCrop.description}
                </DynamicText>
              ) : null}
              <View style={{ flexDirection: 'row', gap: 12, marginTop: Spacing.lg }}>
                <Button
                  title="Make Offer"
                  icon="pricetag"
                  variant="primary"
                  disabled={selectedCrop.status === 'sold'}
                  onPress={() => navigation.navigate('MakeOffer', { crop: selectedCrop })}
                  style={{ flex: 1 }}
                />
                <Button
                  title="Full Details"
                  icon="open-outline"
                  variant="outline"
                  onPress={() => navigation.navigate('CropDetail', { crop: selectedCrop })}
                  style={{ flex: 1 }}
                />
              </View>
            </ScrollView>
          ) : null
        }
        emptyDetail={
          <EmptyState
            icon="storefront-outline"
            title="Select a Crop"
            subtitle="Tap any crop listing on the left to inspect quality, pricing, and make an offer."
          />
        }
      />

      <Modal visible={showFilter} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <TouchableOpacity style={{ flex: 1 }} onPress={() => setShowFilter(false)} />
          <View
            style={[
              styles.modalContent,
              { backgroundColor: colors.surface, paddingBottom: insets.bottom + 20 },
            ]}
          >
            <View style={[styles.modalDrag, { backgroundColor: colors.border }]} />
            <DynamicText style={[styles.modalTitle, { color: colors.text }]}>
              Sort Marketplace
            </DynamicText>
            {[
              { key: 'createdAt', label: 'Recently Listed', icon: 'time-outline' },
              { key: 'price', label: 'Lowest Price', icon: 'trending-down-outline' },
              { key: 'rating', label: 'Top Rated Sellers', icon: 'star-outline' },
              { key: 'distance', label: 'Nearest to Me', icon: 'location-outline' },
            ].map((s) => (
              <TouchableOpacity
                key={s.key}
                style={[styles.sortOption, { borderBottomColor: colors.border }]}
                onPress={() => {
                  setSortBy(s.key);
                  setShowFilter(false);
                }}
              >
                <View style={styles.sortLeft}>
                  <Ionicons
                    name={s.icon as any}
                    size={20}
                    color={sortBy === s.key ? colors.primary : colors.textLight}
                  />
                  <DynamicText
                    style={[
                      styles.sortLabel,
                      { color: colors.textSecondary },
                      sortBy === s.key && { color: colors.primary, fontWeight: '800' },
                    ]}
                  >
                    {s.label}
                  </DynamicText>
                </View>
                {sortBy === s.key && (
                  <Ionicons name="checkmark-circle" size={22} color={colors.primary} />
                )}
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 20,
    paddingBottom: 25,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    ...Shadows.md,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  headerTitle: { fontSize: 22, fontWeight: '900', color: Colors.white, letterSpacing: -0.5 },
  filterToggle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  searchSection: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.white,
    borderRadius: 16,
    paddingHorizontal: 15,
    height: 50,
    ...Shadows.sm,
  },
  searchInput: { flex: 1, marginLeft: 10, fontSize: 16, color: Colors.text, fontWeight: '600' },

  filterBar: {
    backgroundColor: Colors.white,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  chipScroll: { paddingHorizontal: 20, alignItems: 'center' },
  barLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.textLight,
    textTransform: 'uppercase',
    marginRight: 10,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: '#F8F9FA',
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#EEE',
  },
  chipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  chipText: { fontSize: 12, color: Colors.textSecondary, fontWeight: '700' },
  chipTextActive: { color: Colors.white },
  divider: { width: 1, height: 20, backgroundColor: '#EEE', marginHorizontal: 10 },

  card: {
    flexDirection: 'row',
    backgroundColor: Colors.white,
    borderRadius: 24,
    marginBottom: 16,
    overflow: 'hidden',
    ...Shadows.sm,
    elevation: 3,
  },
  cardImage: { width: 120, height: '100%', minHeight: 150 },
  cardContent: { flex: 1, padding: 15, justifyContent: 'space-between' },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cropName: { fontSize: 18, fontWeight: '800', color: Colors.text, flex: 1 },
  badge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  badgeText: { fontSize: 10, fontWeight: '900', textTransform: 'uppercase' },

  infoRow: { flexDirection: 'row', alignItems: 'center', marginVertical: 6 },
  farmerIcon: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: Colors.primary + '15',
    justifyContent: 'center',
    alignItems: 'center',
  },
  farmerInitial: { fontSize: 10, fontWeight: '800', color: Colors.primary },
  farmerName: {
    fontSize: 13,
    color: Colors.textSecondary,
    fontWeight: '600',
    marginLeft: 6,
    flex: 1,
  },
  ratingTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: '#FFF9E6',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  ratingVal: { fontSize: 10, fontWeight: '800', color: '#B8860B' },

  locRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  locText: { fontSize: 12, color: Colors.textLight, marginLeft: 4, fontWeight: '500' },

  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  priceValue: { fontSize: 22, fontWeight: '900', color: Colors.primary },
  qtyLabel: { fontSize: 11, color: Colors.textLight, fontWeight: '600' },
  offerBtn: {
    backgroundColor: Colors.primary,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 14,
    ...Shadows.sm,
  },
  offerBtnText: { color: Colors.white, fontWeight: '800', fontSize: 14 },

  empty: { alignItems: 'center', marginTop: 100, paddingHorizontal: 40 },
  emptyTitle: { fontSize: 20, fontWeight: '800', color: Colors.text, marginTop: 15 },
  emptySub: { fontSize: 14, color: Colors.textSecondary, textAlign: 'center', marginTop: 5 },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  modalContent: {
    backgroundColor: Colors.white,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    padding: 25,
  },
  modalDrag: {
    width: 40,
    height: 5,
    backgroundColor: '#EEE',
    borderRadius: 10,
    alignSelf: 'center',
    marginBottom: 20,
  },
  modalTitle: { fontSize: 20, fontWeight: '900', color: Colors.text, marginBottom: 15 },
  sortOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 18,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F3F5',
  },
  sortLeft: { flexDirection: 'row', alignItems: 'center', gap: 15 },
  sortLabel: { fontSize: 16, color: Colors.textSecondary, fontWeight: '600' },
});
