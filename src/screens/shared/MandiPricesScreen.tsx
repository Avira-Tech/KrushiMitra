import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  Platform,
  RefreshControl,
  Dimensions,
} from 'react-native';
import { DynamicText } from '../../components/shared/DynamicText';
import { ScreenWrapper } from '../../components/shared/ScreenWrapper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Colors, FontSize, Spacing, BorderRadius, Shadows } from '../../constants/theme';
import Skeleton from '../../components/shared/Skeleton';
import { useApp } from '../../store/AppContext';

const { width } = Dimensions.get('window');

export default function MandiPricesScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const [search, setSearch] = useState('');
  const [selectedMarket, setSelectedMarket] = useState('All');
  const [refreshing, setRefreshing] = useState(false);

  const { state, fetchData, getColors } = useApp();
  const colors = getColors();
  const markets: string[] = ['All', ...(Array.from(new Set(state.mandiPrices.map((p: any) => p.market))) as string[])];

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  }, [fetchData]);

  const filteredPrices = state.mandiPrices.filter((p) => {
    const matchSearch = p.commodity.toLowerCase().includes(search.toLowerCase());
    const matchMarket = selectedMarket === 'All' || p.market === selectedMarket;
    return matchSearch && matchMarket;
  });

  const getPriceTrend = (min: number, max: number, modal: number) => {
    const ratio = (modal - min) / (max - min);
    if (ratio > 0.7) return { icon: 'trending-up', color: colors.success, label: 'High' };
    if (ratio < 0.3) return { icon: 'trending-down', color: colors.error, label: 'Low' };
    return { icon: 'remove', color: colors.warning, label: 'Avg' };
  };

  if (state.isLoading && !refreshing && state.mandiPrices.length === 0) {
    return (
      <ScreenWrapper backgroundColor={colors.background} scrollable={false} headerTransparent>
        <LinearGradient
          colors={[colors.primaryDark, colors.primary]}
          style={[styles.header, { paddingTop: insets.top + 12, paddingBottom: 25 }]}
        >
          <Skeleton
            width={200}
            height={28}
            variant="text"
            style={{ backgroundColor: 'rgba(255,255,255,0.2)', marginBottom: 20 }}
          />
        </LinearGradient>

        <View style={{ padding: 15, marginTop: -20 }}>
          <Skeleton
            height={50}
            style={{
              borderRadius: 15,
              marginBottom: 20,
              ...Shadows.sm,
              backgroundColor: colors.surface,
            }}
          />

          <View style={{ flexDirection: 'row', gap: 10, marginBottom: 20 }}>
            {[1, 2, 3, 4].map((i) => (
              <Skeleton
                key={i}
                width={70}
                height={35}
                style={{ borderRadius: 10, backgroundColor: colors.surface }}
              />
            ))}
          </View>

          {[1, 2, 3, 4, 5].map((i) => (
            <View
              key={i}
              style={{
                backgroundColor: colors.surface,
                borderRadius: 20,
                padding: 15,
                marginBottom: 15,
                flexDirection: 'row',
                alignItems: 'center',
                ...Shadows.sm,
              }}
            >
              <Skeleton
                width={50}
                height={50}
                variant="circle"
                style={{ marginRight: 15, backgroundColor: colors.border }}
              />
              <View style={{ flex: 1 }}>
                <Skeleton
                  width="60%"
                  height={20}
                  style={{ marginBottom: 8, backgroundColor: colors.border }}
                />
                <Skeleton width="40%" height={15} style={{ backgroundColor: colors.border }} />
              </View>
              <Skeleton
                width={80}
                height={30}
                style={{ borderRadius: 10, backgroundColor: colors.border }}
              />
            </View>
          ))}
        </View>
      </ScreenWrapper>
    );
  }

  return (
    <ScreenWrapper backgroundColor={colors.background} scrollable={false} headerTransparent>
      {/* Visual Gradient Header */}
      <LinearGradient
        colors={[colors.primaryDark, colors.primary, colors.primaryDark]}
        style={[styles.header, { paddingTop: insets.top + 12 }]}
      >
        <View style={styles.headerContent}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={24} color={Colors.white} />
          </TouchableOpacity>
          <View style={styles.headerText}>
            <DynamicText style={[styles.headerTitle, { color: Colors.white }]}>
              Mandi Live Rates
            </DynamicText>
            <View style={styles.liveIndicator}>
              <View style={[styles.pulseDot, { backgroundColor: colors.success }]} />
              <DynamicText style={[styles.headerSubtitle, { color: 'rgba(255,255,255,0.8)' }]}>
                Real-time Agmarknet Feed
              </DynamicText>
            </View>
          </View>
          <TouchableOpacity onPress={onRefresh} style={styles.backBtn}>
            <Ionicons name="refresh" size={22} color={Colors.white} />
          </TouchableOpacity>
        </View>
      </LinearGradient>

      {/* Interactive Search Bar */}
      <View style={styles.searchSection}>
        <View
          style={[
            styles.searchBar,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Ionicons name="search" size={20} color={colors.textLight} />
          <TextInput
            style={[styles.searchInput, { color: colors.text }]}
            placeholder="Search crop (e.g. Wheat, Rice)..."
            placeholderTextColor={colors.textLight}
            value={search}
            onChangeText={setSearch}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch('')}>
              <Ionicons name="close-circle" size={20} color={colors.textLight} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Horizontal Market Filter */}
      <View style={{ marginBottom: 15 }}>
        <FlatList<string>
          horizontal
          showsHorizontalScrollIndicator={false}
          data={markets}
          keyExtractor={(item) => item}
          contentContainerStyle={styles.marketFilterContainer}
          renderItem={({ item }: { item: string }) => (
            <TouchableOpacity
              style={[
                styles.marketChip,
                { backgroundColor: colors.surface, borderColor: colors.border },
                selectedMarket === item && [
                  styles.marketChipActive,
                  { backgroundColor: colors.primary, borderColor: colors.primary },
                ],
              ]}
              onPress={() => setSelectedMarket(item)}
            >
              <DynamicText
                style={[
                  styles.marketChipText,
                  { color: colors.textSecondary },
                  selectedMarket === item && styles.marketChipTextActive,
                ]}
              >
                {item}
              </DynamicText>
            </TouchableOpacity>
          )}
        />
      </View>

      {/* Main List */}
      <FlatList
        data={filteredPrices}
        keyExtractor={(item, index) => `${item.commodity}-${index}`}
        contentContainerStyle={{ paddingBottom: 100 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} />
        }
        ListHeaderComponent={
          <>
            <View
              style={[
                styles.infoBox,
                { backgroundColor: colors.primary + '10', borderColor: colors.primary + '20' },
              ]}
            >
              <Ionicons name="information-circle" size={18} color={colors.primary} />
              <DynamicText style={[styles.infoText, { color: colors.primary }]}>
                Rates per Quintal (100kg). Market prices fluctuate based on demand and quality.
              </DynamicText>
            </View>
            <View
              style={[
                styles.tableHeader,
                { backgroundColor: colors.surface, borderBottomColor: colors.border },
              ]}
            >
              <DynamicText style={[styles.tableHeaderText, { flex: 2, color: colors.textLight }]}>
                Commodity
              </DynamicText>
              <DynamicText style={[styles.tableHeaderText, { flex: 1.5, color: colors.textLight }]}>
                Market
              </DynamicText>
              <DynamicText
                style={[
                  styles.tableHeaderText,
                  { flex: 1.2, textAlign: 'right', color: colors.textLight },
                ]}
              >
                Modal Price
              </DynamicText>
              <DynamicText
                style={[
                  styles.tableHeaderText,
                  { flex: 0.8, textAlign: 'center', color: colors.textLight },
                ]}
              >
                Trend
              </DynamicText>
            </View>
          </>
        }
        renderItem={({ item, index }) => {
          const trend = getPriceTrend(item.minPrice, item.maxPrice, item.modalPrice);
          return (
            <View
              style={[
                styles.priceRow,
                { backgroundColor: colors.surface, borderBottomColor: colors.border },
                index % 2 === 0 && { backgroundColor: colors.background },
              ]}
            >
              <View style={{ flex: 2 }}>
                <DynamicText style={[styles.commodity, { color: colors.text }]}>
                  {item.commodity}
                </DynamicText>
                <DynamicText style={[styles.priceRange, { color: colors.textLight }]}>
                  Range: ₹{item.minPrice} - {item.maxPrice}
                </DynamicText>
              </View>
              <DynamicText
                style={[styles.marketText, { flex: 1.5, color: colors.textSecondary }]}
                numberOfLines={1}
              >
                {item.market}
              </DynamicText>
              <View style={{ flex: 1.2, alignItems: 'flex-end' }}>
                <DynamicText style={[styles.modalPrice, { color: colors.primary }]}>
                  ₹{item.modalPrice}
                </DynamicText>
                <DynamicText style={[styles.unitText, { color: colors.textLight }]}>
                  per {item.unit || 'qt'}
                </DynamicText>
              </View>
              <View style={{ flex: 0.8, alignItems: 'center' }}>
                <View style={[styles.trendIconContainer, { backgroundColor: trend.color + '15' }]}>
                  <Ionicons name={trend.icon as any} size={16} color={trend.color} />
                </View>
              </View>
            </View>
          );
        }}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="search-outline" size={48} color={colors.textLight} />
            <DynamicText style={[styles.emptyText, { color: colors.textLight }]}>
              No rates found for "{search}"
            </DynamicText>
          </View>
        }
      />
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
  headerText: { alignItems: 'center' },
  headerTitle: { fontSize: 20, fontWeight: '800', color: Colors.white },
  liveIndicator: { flexDirection: 'row', alignItems: 'center', marginTop: 2 },
  pulseDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#81C784', marginRight: 6 },
  headerSubtitle: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.8)',
    fontWeight: '600',
    letterSpacing: 0.5,
  },

  searchSection: { paddingHorizontal: Spacing.md, marginTop: -25, marginBottom: 20 },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.white,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: Platform.OS === 'ios' ? 14 : 10,
    gap: 12,
    ...Shadows.md,
    elevation: 4,
  },
  searchInput: { flex: 1, fontSize: 16, color: Colors.text, fontWeight: '600' },

  marketFilterContainer: { paddingHorizontal: Spacing.md, gap: 8 },
  marketChip: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 16,
    backgroundColor: Colors.white,
    borderWidth: 1.5,
    borderColor: '#F0F0F0',
  },
  marketChipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  marketChipText: { fontSize: 13, color: Colors.textSecondary, fontWeight: '700' },
  marketChipTextActive: { color: Colors.white },

  tableHeader: {
    flexDirection: 'row',
    backgroundColor: '#F8F9FA',
    paddingHorizontal: Spacing.md,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#EEE',
  },
  tableHeaderText: {
    fontSize: 10,
    color: Colors.textLight,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },

  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: 18,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
    backgroundColor: Colors.white,
  },
  priceRowEven: { backgroundColor: '#FBFCFB' },
  commodity: { fontSize: 16, fontWeight: '800', color: Colors.text },
  priceRange: { fontSize: 11, color: Colors.textLight, marginTop: 4, fontWeight: '600' },
  marketText: { fontSize: 14, color: Colors.textSecondary, fontWeight: '600' },
  modalPrice: { fontSize: 18, fontWeight: '900', color: Colors.primary },
  unitText: {
    fontSize: 10,
    color: Colors.textLight,
    fontWeight: '700',
    textTransform: 'uppercase',
  },

  trendIconContainer: {
    width: 36,
    height: 36,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },

  infoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#E1F5FE',
    padding: 16,
    margin: Spacing.md,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#B3E5FC',
  },
  infoText: { flex: 1, fontSize: 12, color: '#0277BD', lineHeight: 18, fontWeight: '600' },

  emptyContainer: { padding: 60, alignItems: 'center' },
  emptyText: { color: Colors.textLight, fontSize: 16, fontWeight: '600', marginTop: 12 },
});
