import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  TextInput,
  Dimensions,
  ScrollView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { Shadows, Spacing } from '../../constants/theme';
import api from '../../services/api';
import { normalizeContract } from '../../utils/normalizers';
import { useApp } from '../../store/AppContext';
import { DynamicText } from '../../components/shared/DynamicText';
import { ScreenWrapper } from '../../components/shared/ScreenWrapper';

const { width } = Dimensions.get('window');

const JobCard = ({ item, navigation, colors }: any) => {
  const distance = item.transport?.distanceKm || 0;
  const pay = item.transport?.estimatedCost || 0;

  return (
    <TouchableOpacity
      style={[styles.jobCard, { backgroundColor: colors.surface }]}
      activeOpacity={0.9}
      onPress={() => navigation.navigate('JobDetails', { job: item })}
    >
      <View style={styles.jobCardTop}>
        <View style={styles.cropInfo}>
          <View style={[styles.cropIconBg, { backgroundColor: colors.primary + '10' }]}>
            <Ionicons name="leaf-outline" size={24} color={colors.primary} />
          </View>
          <View>
            <DynamicText style={[styles.cropName, { color: colors.text }]}>
              {item.cropName || 'Produce'}
            </DynamicText>
            <DynamicText style={[styles.quantity, { color: colors.textSecondary }]}>
              {item.quantity} Kg • {item.crop?.category || 'Category'}
            </DynamicText>
          </View>
        </View>
        <View style={styles.payBadge}>
          <DynamicText style={[styles.payValue, { color: colors.success }]}>
            ₹{pay.toLocaleString('en-IN')}
          </DynamicText>
          <DynamicText style={[styles.payLabel, { color: colors.textLight }]}>
            EST. EARNING
          </DynamicText>
        </View>
      </View>

      <View style={styles.routeSection}>
        <View style={styles.routeTimeline}>
          <View style={[styles.dotStart, { backgroundColor: colors.primary }]} />
          <View style={[styles.line, { backgroundColor: colors.border }]} />
          <View style={[styles.dotEnd, { backgroundColor: colors.accent }]} />
        </View>
        <View style={styles.routeDetails}>
          <View style={styles.routeItem}>
            <DynamicText style={[styles.routeLabel, { color: colors.textSecondary }]}>
              PICKUP
            </DynamicText>
            <DynamicText style={[styles.routeAddr, { color: colors.text }]} numberOfLines={1}>
              {item.farmer?.location?.address || 'Farmer Address'}
            </DynamicText>
          </View>
          <View style={styles.routeItem}>
            <DynamicText style={[styles.routeLabel, { color: colors.textSecondary }]}>
              DELIVERY
            </DynamicText>
            <DynamicText style={[styles.routeAddr, { color: colors.text }]} numberOfLines={1}>
              {item.terms?.deliveryAddress || 'Buyer Address'}
            </DynamicText>
          </View>
        </View>
      </View>

      <View style={[styles.jobCardFooter, { borderTopColor: colors.border }]}>
        <View style={styles.metaRow}>
          <View style={[styles.metaItem, { backgroundColor: colors.info + '10' }]}>
            <Ionicons name="navigate-outline" size={14} color={colors.info} />
            <DynamicText style={[styles.metaText, { color: colors.info }]}>
              {distance} km
            </DynamicText>
          </View>
          <View style={[styles.metaItem, { backgroundColor: colors.warning + '10' }]}>
            <Ionicons name="time-outline" size={14} color={colors.warning} />
            <DynamicText style={[styles.metaText, { color: colors.warning }]}>Urgent</DynamicText>
          </View>
        </View>

        <TouchableOpacity
          style={[styles.viewBtn, { backgroundColor: colors.primary }]}
          onPress={() => navigation.navigate('JobDetails', { job: item })}
        >
          <DynamicText style={styles.viewBtnText}>Details</DynamicText>
          <Ionicons name="chevron-forward" size={16} color="#FFF" />
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );
};

export default function LogisticsJobsScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const { state, getColors } = useApp();
  const colors = getColors();
  const isDark = colors.isDark;
  const [jobs, setJobs] = useState<any[]>([]);
  const [filteredJobs, setFilteredJobs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState('All');

  const loadJobs = async () => {
    try {
      setLoading(true);
      const res = await api.getAvailableJobs();
      if (res.success) {
        const normalizedJobs = (res.data || []).map(normalizeContract);
        setJobs(normalizedJobs);
        setFilteredJobs(normalizedJobs);
      }
    } catch (err) {
      console.error('Load jobs error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadJobs();
  }, []);

  const handleSearch = (text: string) => {
    setSearchQuery(text);
    filterJobs(text, activeFilter);
  };

  const handleFilterChange = (filter: string) => {
    setActiveFilter(filter);
    filterJobs(searchQuery, filter);
  };

  const filterJobs = (query: string, filter: string) => {
    let result = jobs;

    if (query) {
      result = result.filter(
        (j) =>
          j.crop?.name?.toLowerCase().includes(query.toLowerCase()) ||
          j.farmer?.location?.address?.toLowerCase().includes(query.toLowerCase()) ||
          j.terms?.deliveryAddress?.toLowerCase().includes(query.toLowerCase()),
      );
    }

    if (filter !== 'All') {
      if (filter === 'High Pay')
        result = result.filter((j) => (j.transport?.estimatedCost || 0) > 5000);
      if (filter === 'Near Me') result = result.slice(0, 5);
    }

    setFilteredJobs(result);
  };

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadJobs();
  }, []);

  return (
    <ScreenWrapper backgroundColor={colors.background} headerTransparent scrollable={false}>
      <LinearGradient
        colors={[colors.primaryDark, colors.primary]}
        style={[styles.header, { paddingTop: insets.top + 10 }]}
      >
        <View style={styles.headerNav}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={24} color="#FFF" />
          </TouchableOpacity>
          <DynamicText style={styles.headerTitle}>Available Routes</DynamicText>
          <TouchableOpacity onPress={loadJobs} style={styles.backBtn}>
            <Ionicons name="refresh" size={22} color="#FFF" />
          </TouchableOpacity>
        </View>

        <View
          style={[
            styles.searchBar,
            { backgroundColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.2)' },
          ]}
        >
          <Ionicons name="search" size={20} color="rgba(255,255,255,0.8)" />
          <TextInput
            style={styles.searchInput}
            placeholder="Search routes..."
            placeholderTextColor="rgba(255,255,255,0.6)"
            value={searchQuery}
            onChangeText={handleSearch}
          />
        </View>
      </LinearGradient>

      <View style={styles.filterStrip}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterScroll}
        >
          {['All', 'High Pay', 'Near Me', 'Mini Truck', 'Large Truck'].map((filter) => (
            <TouchableOpacity
              key={filter}
              style={[
                styles.filterChip,
                { backgroundColor: colors.surface, borderColor: colors.border },
                activeFilter === filter && {
                  backgroundColor: colors.primary,
                  borderColor: colors.primary,
                },
              ]}
              onPress={() => handleFilterChange(filter)}
            >
              <DynamicText
                style={[
                  styles.filterText,
                  { color: colors.textSecondary },
                  activeFilter === filter && { color: '#FFF' },
                ]}
              >
                {filter}
              </DynamicText>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {loading && !refreshing ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.primary} />
          <DynamicText style={[styles.loadingText, { color: colors.textSecondary }]}>
            Finding best routes for you...
          </DynamicText>
        </View>
      ) : (
        <FlatList
          data={filteredJobs}
          renderItem={({ item }) => <JobCard item={item} navigation={navigation} colors={colors} />}
          keyExtractor={(item: any) => item._id}
          contentContainerStyle={[styles.listContent, { paddingBottom: insets.bottom + 40 }]}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[colors.primary]}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <View style={[styles.emptyIconBg, { backgroundColor: colors.surface }]}>
                <Ionicons name="trail-sign-outline" size={64} color={colors.textLight + '40'} />
              </View>
              <DynamicText style={[styles.emptyTitle, { color: colors.text }]}>
                No Jobs Found
              </DynamicText>
              <DynamicText style={[styles.emptySub, { color: colors.textSecondary }]}>
                Try adjusting your filters or search terms.
              </DynamicText>
              <TouchableOpacity
                style={[styles.resetBtn, { backgroundColor: colors.primary }]}
                onPress={() => {
                  setSearchQuery('');
                  setActiveFilter('All');
                  filterJobs('', 'All');
                }}
              >
                <DynamicText style={styles.resetBtnText}>Clear Filters</DynamicText>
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
    paddingHorizontal: 20,
    paddingBottom: 28,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    ...Shadows.md,
  },
  headerNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: '#FFF',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 18,
    paddingHorizontal: 16,
    height: 52,
  },
  searchInput: {
    flex: 1,
    marginLeft: 12,
    fontSize: 15,
    fontWeight: '600',
    color: '#FFF',
  },
  filterStrip: {
    paddingVertical: 16,
  },
  filterScroll: {
    paddingHorizontal: 20,
    gap: 10,
  },
  filterChip: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
    ...Shadows.sm,
  },
  filterText: {
    fontSize: 13,
    fontWeight: '800',
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingBottom: 100,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 14,
    fontWeight: '700',
  },
  listContent: {
    padding: 20,
  },
  jobCard: {
    borderRadius: 28,
    padding: 20,
    marginBottom: 20,
    ...Shadows.md,
  },
  jobCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 24,
  },
  cropInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  cropIconBg: {
    width: 52,
    height: 52,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cropName: {
    fontSize: 18,
    fontWeight: '900',
  },
  quantity: {
    fontSize: 13,
    fontWeight: '600',
    marginTop: 4,
  },
  payBadge: {
    alignItems: 'flex-end',
  },
  payLabel: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.5,
    marginTop: 4,
  },
  payValue: {
    fontSize: 18,
    fontWeight: '900',
  },
  routeSection: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 24,
  },
  routeTimeline: {
    alignItems: 'center',
    paddingTop: 6,
    width: 12,
  },
  dotStart: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  line: {
    width: 2,
    flex: 1,
    marginVertical: 4,
    opacity: 0.5,
  },
  dotEnd: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  routeDetails: {
    flex: 1,
    gap: 16,
  },
  routeItem: {
    gap: 4,
  },
  routeLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  routeAddr: {
    fontSize: 14,
    fontWeight: '700',
  },
  jobCardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 18,
    borderTopWidth: 1,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  metaText: {
    fontSize: 12,
    fontWeight: '800',
  },
  viewBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    ...Shadows.sm,
  },
  viewBtnText: {
    fontWeight: '900',
    fontSize: 14,
    color: '#FFF',
  },
  emptyState: {
    alignItems: 'center',
    marginTop: 80,
    paddingHorizontal: 40,
  },
  emptyIconBg: {
    width: 120,
    height: 120,
    borderRadius: 60,
    justifyContent: 'center',
    alignItems: 'center',
    ...Shadows.sm,
    marginBottom: 28,
  },
  emptyTitle: {
    fontSize: 22,
    fontWeight: '900',
  },
  emptySub: {
    fontSize: 14,
    textAlign: 'center',
    marginTop: 12,
    lineHeight: 22,
    opacity: 0.8,
  },
  resetBtn: {
    marginTop: 32,
    paddingVertical: 14,
    paddingHorizontal: 28,
    borderRadius: 18,
    ...Shadows.md,
  },
  resetBtnText: {
    fontWeight: '900',
    fontSize: 15,
    color: '#FFF',
  },
});
