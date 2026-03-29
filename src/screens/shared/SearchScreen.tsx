import React, { useState, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  Dimensions,
  Platform,
  ScrollView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { Colors, FontSize, Spacing, BorderRadius, Shadows } from '../../constants/theme';
import { useApp } from '../../store/AppContext';

const { width } = Dimensions.get('window');

const TRENDING = ['Wheat', 'Tomatoes', 'Cotton', 'Onions', 'Rice', 'Potatoes', 'Cumin'];
const RECENT_SEARCHES = ['Wheat Ahmedabad', 'Grade A Cotton'];

const safe = (val: unknown): string => String(val ?? '').toLowerCase();

export default function SearchScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const { state } = useApp();
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<TextInput>(null);

  const results = useCallback(() => {
    if (query.length <= 1) return [];
    const q = query.toLowerCase();
    return (state.crops ?? []).filter((c) => {
      if (!c) return false;
      return (
        safe(c.name).includes(q) ||
        safe(c.farmerName).includes(q) ||
        safe(c.location?.address).includes(q) ||
        safe(c.category).includes(q)
      );
    });
  }, [query, state.crops])();

  const categories = [
    { label: 'Grains', icon: '🌾', color: Colors.primary },
    { label: 'Veggie', icon: '🥦', color: '#2E7D32' },
    { label: 'Fruits', icon: '🍎', color: '#C62828' },
    { label: 'Spices', icon: '🌶️', color: '#E65100' },
    { label: 'Seeds', icon: '🌻', color: '#F57F17' },
    { label: 'Pulses', icon: '🫘', color: '#4E342E' },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: Colors.background }}>
      {/* Signature Gradient Header */}
      <LinearGradient
        colors={[Colors.primaryDark, Colors.primary, '#2E7D32']}
        style={[styles.header, { paddingTop: insets.top + 12 }]}
      >
        <View style={styles.headerContent}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={24} color={Colors.white} />
          </TouchableOpacity>
          <View style={[styles.searchBar, focused && styles.searchBarFocused]}>
            <Ionicons name="search" size={18} color={focused ? Colors.primary : Colors.textLight} />
            <TextInput
              ref={inputRef}
              style={styles.searchInput}
              placeholder="Search crop or city..."
              placeholderTextColor={Colors.textLight}
              value={query}
              onChangeText={setQuery}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              selectionColor={Colors.primary}
            />
            {query.length > 0 && (
              <TouchableOpacity onPress={() => setQuery('')}>
                <Ionicons name="close-circle" size={18} color={Colors.textLight} />
              </TouchableOpacity>
            )}
          </View>
        </View>
      </LinearGradient>

      {query.length === 0 ? (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContainer}
        >
          {/* Recent Searches */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Recent Searches</Text>
              <TouchableOpacity>
                <Text style={styles.clearText}>Clear</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.recentList}>
              {RECENT_SEARCHES.map((s, i) => (
                <TouchableOpacity key={i} style={styles.recentItem} onPress={() => setQuery(s)}>
                  <Ionicons name="time-outline" size={18} color={Colors.textLight} />
                  <Text style={styles.recentText}>{s}</Text>
                  <Ionicons
                    name="arrow-up-outline"
                    size={16}
                    color={Colors.textLight}
                    style={{ transform: [{ rotate: '45deg' }] }}
                  />
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Trending Grid */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>🔥 Trending Crops</Text>
            <View style={styles.trendingGrid}>
              {TRENDING.map((crop, i) => (
                <TouchableOpacity
                  key={i}
                  style={styles.trendingChip}
                  onPress={() => setQuery(crop)}
                >
                  <Text style={styles.trendingText}>{crop}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Commodity Categories */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Commodity Categories</Text>
            <View style={styles.categoryGrid}>
              {categories.map((cat, i) => (
                <TouchableOpacity
                  key={i}
                  style={[styles.categoryCard, { borderTopColor: cat.color }]}
                  onPress={() => setQuery(cat.label)}
                >
                  <View style={styles.categoryIconCircle}>
                    <Text style={styles.categoryIconText}>{cat.icon}</Text>
                  </View>
                  <Text style={styles.categoryLabel}>{cat.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </ScrollView>
      ) : (
        <FlatList
          data={results}
          keyExtractor={(item) => String(item.id || item._id)}
          contentContainerStyle={styles.resultsContainer}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={
            results.length > 0 ? (
              <Text style={styles.resultsCount}>Found {results.length} active listings</Text>
            ) : null
          }
          ListEmptyComponent={
            <View style={styles.noResults}>
              <View style={styles.noResultsIconCircle}>
                <Ionicons name="search-outline" size={50} color={Colors.primary} />
              </View>
              <Text style={styles.noResultsTitle}>No results for "{query}"</Text>
              <Text style={styles.noResultsSubtitle}>
                Try searching for broader terms like "Rice" or "Wheat"
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.resultCard}
              onPress={() => navigation.navigate('CropDetail', { crop: item })}
              activeOpacity={0.9}
            >
              <Image
                source={{
                  uri: item.image || item.images?.[0]?.url || 'https://via.placeholder.com/150',
                }}
                style={styles.resultImage}
                contentFit="cover"
              />
              <View style={styles.resultContent}>
                <View style={styles.resultHeader}>
                  <Text style={styles.resultName} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <View
                    style={[
                      styles.qualityBadge,
                      { backgroundColor: item.quality === 'A' ? '#E8F5E9' : '#FFF3E0' },
                    ]}
                  >
                    <Text
                      style={[
                        styles.qualityText,
                        { color: item.quality === 'A' ? '#2E7D32' : '#EF6C00' },
                      ]}
                    >
                      {item.quality || 'A'}
                    </Text>
                  </View>
                </View>
                <Text style={styles.resultFarmer}>Farmer: {item.farmerName || 'Verified'}</Text>
                <View style={styles.resultFooter}>
                  <Text style={styles.resultPrice}>₹{item.pricePerKg}/kg</Text>
                  <Text style={styles.resultDistance}>{item.distance || 0} km away</Text>
                </View>
              </View>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={Colors.border}
                style={{ marginRight: 12 }}
              />
            </TouchableOpacity>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 16,
    paddingBottom: 25,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    ...Shadows.md,
  },
  headerContent: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderRadius: 16,
    paddingHorizontal: 12,
    height: 48,
    gap: 10,
    ...Shadows.sm,
  },
  searchBarFocused: {
    backgroundColor: Colors.white,
    borderWidth: 1.5,
    borderColor: Colors.primary,
  },
  searchInput: { flex: 1, fontSize: 16, color: Colors.text, fontWeight: '600' },

  scrollContainer: { paddingBottom: 100, paddingTop: 10 },
  section: { paddingHorizontal: 20, marginTop: 25 },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  clearText: { fontSize: 13, color: Colors.primary, fontWeight: '700' },

  recentList: { backgroundColor: Colors.white, borderRadius: 24, padding: 8, ...Shadows.sm },
  recentItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 15,
    gap: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F3F5',
  },
  recentText: { flex: 1, fontSize: 15, color: Colors.text, fontWeight: '600' },

  trendingGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  trendingChip: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 16,
    backgroundColor: Colors.white,
    borderWidth: 1.5,
    borderColor: '#F0F0F0',
    ...Shadows.sm,
  },
  trendingText: { fontSize: 13, color: Colors.text, fontWeight: '700' },

  categoryGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  categoryCard: {
    width: (width - 60) / 3,
    backgroundColor: Colors.white,
    borderRadius: 20,
    padding: 15,
    alignItems: 'center',
    borderTopWidth: 4,
    marginBottom: 12,
    ...Shadows.sm,
  },
  categoryIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 15,
    backgroundColor: '#F8F9FA',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  categoryIconText: { fontSize: 22 },
  categoryLabel: { fontSize: 11, fontWeight: '800', color: Colors.text, textAlign: 'center' },

  resultsContainer: { padding: 16, paddingBottom: 100 },
  resultsCount: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.textLight,
    marginBottom: 15,
    textTransform: 'uppercase',
  },

  resultCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.white,
    borderRadius: 24,
    marginBottom: 12,
    overflow: 'hidden',
    ...Shadows.sm,
  },
  resultImage: { width: 95, height: 110 },
  resultContent: { flex: 1, padding: 12, justifyContent: 'space-between' },
  resultHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  resultName: { fontSize: 17, fontWeight: '800', color: Colors.text },
  qualityBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  qualityText: { fontSize: 10, fontWeight: '900' },
  resultFarmer: { fontSize: 12, color: Colors.textSecondary, fontWeight: '500', marginTop: 2 },
  resultFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
  },
  resultPrice: { fontSize: 18, fontWeight: '900', color: Colors.primary },
  resultDistance: { fontSize: 11, color: Colors.textLight, fontWeight: '600' },

  noResults: { alignItems: 'center', marginTop: 80, paddingHorizontal: 40 },
  noResultsIconCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: Colors.primary + '10',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  noResultsTitle: { fontSize: 20, fontWeight: '800', color: Colors.text, marginBottom: 8 },
  noResultsSubtitle: {
    fontSize: 14,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
  },
});
