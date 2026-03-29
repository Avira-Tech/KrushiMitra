import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Dimensions,
  RefreshControl,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect } from '@react-navigation/native';
import { Colors, Shadows, BorderRadius, Spacing } from '../../constants/theme';
import { getMandiTrends, getAIPrediction, getMandiPrices } from '../../services/api';
import { useApp } from '../../store/AppContext';
import { DynamicText } from '../../components/shared/DynamicText';

const { width } = Dimensions.get('window');
const CHART_WIDTH = width - 64;

const POPULAR_CROPS = [
  { name: 'Wheat', icon: '🌾' },
  { name: 'Rice', icon: '🍚' },
  { name: 'Onion', icon: '🧅' },
  { name: 'Tomato', icon: '🍅' },
  { name: 'Cotton', icon: '🧵' },
  { name: 'Soybean', icon: '🫘' },
  { name: 'Maize', icon: '🌽' },
  { name: 'Potato', icon: '🥔' },
];

export default function PriceTrendsScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const { getColors } = useApp();
  const colors = getColors();

  const [selectedCrop, setSelectedCrop] = useState('Wheat');
  const [customCrop, setCustomCrop] = useState('');
  const [trendData, setTrendData] = useState<any>(null);
  const [aiPrediction, setAiPrediction] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [days, setDays] = useState(30);

  const fetchTrends = useCallback(
    async (crop: string) => {
      setLoading(true);
      setTrendData(null);
      setAiPrediction(null);
      try {
        const res = await getMandiTrends({ crop, days });
        if (res?.success) setTrendData(res.data);
      } catch (e) {
        console.log('Trends error:', e);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [days]
  );

  const fetchAIPrediction = async () => {
    setAiLoading(true);
    try {
      const res = await getAIPrediction({
        cropName: customCrop.trim() || selectedCrop,
        qualityGrade: 'A',
        location: 'India',
      });
      if (res?.success) setAiPrediction(res.data);
    } catch (e) {
      console.log('AI prediction error:', e);
    } finally {
      setAiLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchTrends(selectedCrop);
    }, [selectedCrop, days, fetchTrends])
  );

  const prices: number[] = useMemo(() => {
    return trendData?.prices?.map((p: any) => Number(p.modalPrice || p.price) || 0) || [];
  }, [trendData]);

  const minPrice = prices.length ? Math.min(...prices) : 0;
  const maxPrice = prices.length ? Math.max(...prices) : 1;
  const avgPrice = prices.length ? prices.reduce((a, b) => a + b, 0) / prices.length : 0;
  const latestPrice = prices[prices.length - 1] || 0;
  const oldestPrice = prices[0] || 0;
  const priceDiff = latestPrice - oldestPrice;
  const pricePctChange = oldestPrice > 0 ? ((priceDiff / oldestPrice) * 100).toFixed(1) : '0';
  const isTrendUp = priceDiff >= 0;

  const currentCropObj = POPULAR_CROPS.find(
    (c) => c.name.toLowerCase() === selectedCrop.toLowerCase()
  ) || { name: selectedCrop, icon: '🌾' };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {/* Header */}
      <LinearGradient
        colors={['#311B92', '#4527A0', '#5E35B1']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.header, { paddingTop: insets.top + 10 }]}
      >
        <View style={styles.headerRow}>
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={24} color="#FFF" />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <DynamicText style={styles.headerTitle}>📈 Market Price Trends</DynamicText>
            <DynamicText style={styles.headerSub}>Mandi price analytics & AI sell timing</DynamicText>
          </View>
          <View style={styles.momentumBadge}>
            <Ionicons
              name={isTrendUp ? 'trending-up' : 'trending-down'}
              size={14}
              color={isTrendUp ? '#4CAF50' : '#FF5252'}
            />
            <Text style={[styles.momentumText, { color: isTrendUp ? '#4CAF50' : '#FF5252' }]}>
              {isTrendUp ? 'BULLISH' : 'BEARISH'}
            </Text>
          </View>
        </View>

        {/* Selected Crop Banner */}
        <View style={styles.selectedCropHeader}>
          <View style={styles.cropAvatarBg}>
            <Text style={{ fontSize: 26 }}>{currentCropObj.icon}</Text>
          </View>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <DynamicText style={styles.cropHeaderTitle}>{selectedCrop}</DynamicText>
            <Text style={styles.cropHeaderSub}>
              {days}-Day Historical Analysis • {prices.length} Data Points
            </Text>
          </View>
        </View>
      </LinearGradient>

      <ScrollView
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              fetchTrends(selectedCrop);
            }}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        contentContainerStyle={{ paddingBottom: 100 }}
      >
        {/* Crop Selector Chips */}
        <View style={styles.sectionContainer}>
          <DynamicText style={[styles.sectionLabel, { color: colors.text }]}>Select Crop</DynamicText>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {POPULAR_CROPS.map((c) => {
                const isSelected = selectedCrop.toLowerCase() === c.name.toLowerCase() && !customCrop;
                return (
                  <TouchableOpacity
                    key={c.name}
                    style={[
                      styles.cropChip,
                      { backgroundColor: colors.surface, borderColor: colors.border },
                      isSelected && { backgroundColor: colors.primary, borderColor: colors.primary },
                    ]}
                    onPress={() => {
                      setSelectedCrop(c.name);
                      setCustomCrop('');
                    }}
                  >
                    <Text style={{ fontSize: 16 }}>{c.icon}</Text>
                    <DynamicText
                      style={[
                        styles.cropChipText,
                        { color: colors.textSecondary },
                        isSelected && { color: '#FFF' },
                      ]}
                    >
                      {c.name}
                    </DynamicText>
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>

          {/* Search Custom Crop */}
          <View style={styles.customCropRow}>
            <View style={[styles.customInputBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Ionicons name="search" size={18} color={colors.textLight} />
              <TextInput
                style={[styles.customInput, { color: colors.text }]}
                placeholder="Search any crop (e.g. Garlic, Mustard)..."
                placeholderTextColor={colors.textLight}
                value={customCrop}
                onChangeText={setCustomCrop}
                onSubmitEditing={() => {
                  if (customCrop.trim()) setSelectedCrop(customCrop.trim());
                }}
              />
            </View>
            <TouchableOpacity
              style={[styles.searchBtn, { backgroundColor: colors.primary }]}
              onPress={() => {
                if (customCrop.trim()) setSelectedCrop(customCrop.trim());
              }}
            >
              <Ionicons name="arrow-forward" size={18} color="#FFF" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Days Period Selector */}
        <View style={styles.daysContainer}>
          {[7, 14, 30, 60, 90].map((d) => {
            const isSel = days === d;
            return (
              <TouchableOpacity
                key={d}
                style={[
                  styles.dayBtn,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                  isSel && { backgroundColor: colors.primary, borderColor: colors.primary },
                ]}
                onPress={() => setDays(d)}
              >
                <Text
                  style={[
                    styles.dayBtnText,
                    { color: colors.textSecondary },
                    isSel && { color: '#FFF', fontWeight: '800' },
                  ]}
                >
                  {d} Days
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {loading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={colors.primary} />
            <DynamicText style={[styles.loadingText, { color: colors.textSecondary }]}>
              Fetching live Mandi trends for {selectedCrop}...
            </DynamicText>
          </View>
        ) : (
          <>
            {/* Stats Row */}
            <View style={styles.statsRow}>
              <View style={[styles.statCard, { backgroundColor: colors.primary }]}>
                <DynamicText style={styles.statLabel}>Current Modal</DynamicText>
                <Text style={styles.statValue}>₹{latestPrice.toLocaleString('en-IN')}</Text>
                <DynamicText style={styles.statUnit}>/quintal</DynamicText>
              </View>

              <View
                style={[
                  styles.statCard,
                  { backgroundColor: isTrendUp ? Colors.success : Colors.error },
                ]}
              >
                <DynamicText style={styles.statLabel}>{days}D Change</DynamicText>
                <Text style={styles.statValue}>
                  {isTrendUp ? '+' : ''}
                  {pricePctChange}%
                </Text>
                <View style={styles.statTagRow}>
                  <Ionicons
                    name={isTrendUp ? 'trending-up' : 'trending-down'}
                    size={12}
                    color="rgba(255,255,255,0.9)"
                  />
                  <DynamicText style={styles.statUnit}>{isTrendUp ? 'Rising' : 'Falling'}</DynamicText>
                </View>
              </View>

              <View style={[styles.statCard, { backgroundColor: '#1565C0' }]}>
                <DynamicText style={styles.statLabel}>{days}D Average</DynamicText>
                <Text style={styles.statValue}>₹{Math.round(avgPrice).toLocaleString('en-IN')}</Text>
                <DynamicText style={styles.statUnit}>/quintal</DynamicText>
              </View>
            </View>

            {/* Price Range Slider Indicator */}
            <View style={[styles.rangeCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <View style={styles.rangeItem}>
                <Ionicons name="arrow-down" size={16} color={Colors.error} />
                <DynamicText style={[styles.rangeLabel, { color: colors.textSecondary }]}>Period Low</DynamicText>
                <Text style={[styles.rangeValue, { color: Colors.error }]}>₹{minPrice.toLocaleString('en-IN')}</Text>
              </View>
              <View style={[styles.rangeDivider, { backgroundColor: colors.border }]} />
              <View style={styles.rangeItem}>
                <Ionicons name="remove" size={16} color={colors.textSecondary} />
                <DynamicText style={[styles.rangeLabel, { color: colors.textSecondary }]}>Period Avg</DynamicText>
                <Text style={[styles.rangeValue, { color: colors.text }]}>₹{Math.round(avgPrice).toLocaleString('en-IN')}</Text>
              </View>
              <View style={[styles.rangeDivider, { backgroundColor: colors.border }]} />
              <View style={styles.rangeItem}>
                <Ionicons name="arrow-up" size={16} color={Colors.success} />
                <DynamicText style={[styles.rangeLabel, { color: colors.textSecondary }]}>Period High</DynamicText>
                <Text style={[styles.rangeValue, { color: Colors.success }]}>₹{maxPrice.toLocaleString('en-IN')}</Text>
              </View>
            </View>

            {/* Price Trend Visual Bar Chart */}
            {prices.length > 0 && (
              <View style={[styles.chartCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <View style={styles.chartHeader}>
                  <DynamicText style={[styles.chartTitle, { color: colors.text }]}>
                    {selectedCrop} Price History ({days} Days)
                  </DynamicText>
                  <View style={[styles.liveTag, { backgroundColor: colors.successLight }]}>
                    <View style={[styles.liveDot, { backgroundColor: colors.success }]} />
                    <DynamicText style={[styles.liveTagText, { color: colors.success }]}>Live Mandi</DynamicText>
                  </View>
                </View>

                <View style={styles.chartArea}>
                  <View style={styles.yAxis}>
                    <Text style={[styles.yLabel, { color: colors.textSecondary }]}>₹{maxPrice}</Text>
                    <Text style={[styles.yLabel, { color: colors.textSecondary }]}>
                      ₹{Math.round((maxPrice + minPrice) / 2)}
                    </Text>
                    <Text style={[styles.yLabel, { color: colors.textSecondary }]}>₹{minPrice}</Text>
                  </View>

                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 120, gap: 4 }}>
                      {prices.slice(-30).map((p, i) => {
                        const h = maxPrice > minPrice ? ((p - minPrice) / (maxPrice - minPrice)) * 105 + 10 : 60;
                        const isRecent = i === prices.slice(-30).length - 1;
                        const isAboveAvg = p >= avgPrice;

                        return (
                          <View key={i} style={{ alignItems: 'center', justifyContent: 'flex-end', height: 120 }}>
                            <View
                              style={[
                                styles.priceBar,
                                {
                                  height: h,
                                  backgroundColor: isRecent
                                    ? colors.primary
                                    : isAboveAvg
                                    ? colors.primary + 'CC'
                                    : colors.error + '99',
                                  width: Math.max(10, CHART_WIDTH / Math.min(prices.length, 30) - 5),
                                },
                              ]}
                            />
                          </View>
                        );
                      })}
                    </View>
                  </ScrollView>
                </View>

                <View style={styles.chartLegend}>
                  <View style={styles.legendItem}>
                    <View style={[styles.legendDot, { backgroundColor: colors.primary }]} />
                    <DynamicText style={[styles.legendText, { color: colors.textSecondary }]}>Latest Price</DynamicText>
                  </View>
                  <View style={styles.legendItem}>
                    <View style={[styles.legendDot, { backgroundColor: colors.primary + 'CC' }]} />
                    <DynamicText style={[styles.legendText, { color: colors.textSecondary }]}>Above Average</DynamicText>
                  </View>
                  <View style={styles.legendItem}>
                    <View style={[styles.legendDot, { backgroundColor: colors.error + '99' }]} />
                    <DynamicText style={[styles.legendText, { color: colors.textSecondary }]}>Below Average</DynamicText>
                  </View>
                </View>
              </View>
            )}
          </>
        )}

        {/* AI Best Time to Sell Section */}
        <View style={styles.aiSection}>
          <LinearGradient
            colors={['#4527A0', '#6A1B9A', '#8E24AA']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.aiHeader}
          >
            <View style={{ flex: 1 }}>
              <DynamicText style={styles.aiTitle}>🤖 AI Smart Market Advisor</DynamicText>
              <DynamicText style={styles.aiSubtitle}>Predict best harvest selling date & target price</DynamicText>
            </View>
            <TouchableOpacity
              style={[styles.aiBtn, aiLoading && { opacity: 0.7 }]}
              onPress={fetchAIPrediction}
              disabled={aiLoading}
            >
              {aiLoading ? (
                <ActivityIndicator color="#FFF" size="small" />
              ) : (
                <DynamicText style={styles.aiBtnText}>Run AI →</DynamicText>
              )}
            </TouchableOpacity>
          </LinearGradient>

          {aiPrediction ? (
            <View style={[styles.aiResult, { backgroundColor: colors.surface }]}>
              <View
                style={[
                  styles.confidenceBadge,
                  {
                    backgroundColor:
                      aiPrediction.confidence === 'High' ? colors.successLight : colors.warningLight,
                  },
                ]}
              >
                <DynamicText
                  style={[
                    styles.confidenceText,
                    {
                      color: aiPrediction.confidence === 'High' ? colors.success : colors.warning,
                    },
                  ]}
                >
                  🎯 {aiPrediction.confidence || 'High'} Confidence Analysis
                </DynamicText>
              </View>

              <DynamicText style={[styles.aiRecTitle, { color: colors.text }]}>Market Recommendation</DynamicText>
              <DynamicText style={[styles.aiRecText, { color: colors.textSecondary }]}>
                {aiPrediction.recommendation ||
                  aiPrediction.analysis ||
                  'Based on historic arrival volume and festival demand, market prices are projected to rise over the next 2-3 weeks.'}
              </DynamicText>

              {aiPrediction.estimatedPrice ? (
                <View
                  style={[
                    styles.estimatedPriceBox,
                    { backgroundColor: colors.successLight, borderColor: colors.success + '40' },
                  ]}
                >
                  <DynamicText style={[styles.estimatedLabel, { color: colors.success }]}>
                    Projected Peak Price Target
                  </DynamicText>
                  <Text style={[styles.estimatedValue, { color: colors.success }]}>
                    ₹{Number(aiPrediction.estimatedPrice).toLocaleString('en-IN')}/quintal
                  </Text>
                </View>
              ) : null}

              {aiPrediction.bestTimeToSell ? (
                <View style={styles.bestTimeRow}>
                  <Ionicons name="calendar-outline" size={18} color={colors.primary} />
                  <DynamicText style={[styles.bestTimeText, { color: colors.primary }]}>
                    Recommended Sell Window: {aiPrediction.bestTimeToSell}
                  </DynamicText>
                </View>
              ) : null}
            </View>
          ) : null}
        </View>

        {/* Market Insights */}
        <View style={[styles.tipsCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <DynamicText style={[styles.tipsTitle, { color: colors.text }]}>💡 Agricultural Market Strategy Tips</DynamicText>
          {[
            { icon: '📅', text: 'Prices usually peak right before festival seasons due to high consumer demand.' },
            { icon: '🌦️', text: 'Weather disruptions in key producing districts cause instant price spikes.' },
            { icon: '🏭', text: 'Harvest arrival peaks cause temporary supply overstock — consider brief storage if feasible.' },
            { icon: '📢', text: 'Compare current Mandi rate against Government MSP before agreeing to middleman offers.' },
          ].map((tip, i) => (
            <View key={i} style={styles.tipRow}>
              <Text style={{ fontSize: 18 }}>{tip.icon}</Text>
              <DynamicText style={[styles.tipText, { color: colors.textSecondary }]}>{tip.text}</DynamicText>
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 16,
    paddingBottom: 20,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    ...Shadows.md,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 },
  backBtn: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: 22, fontWeight: '900', color: '#FFF' },
  headerSub: { fontSize: 13, color: 'rgba(255,255,255,0.85)', fontWeight: '500' },
  momentumBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(0,0,0,0.25)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
  },
  momentumText: { fontSize: 10, fontWeight: '900' },
  selectedCropHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
  },
  cropAvatarBg: { width: 46, height: 46, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.25)', justifyContent: 'center', alignItems: 'center' },
  cropHeaderTitle: { fontSize: 18, fontWeight: '900', color: '#FFF' },
  cropHeaderSub: { fontSize: 11, color: 'rgba(255,255,255,0.8)', marginTop: 2 },
  sectionContainer: { paddingHorizontal: 16, marginTop: 14 },
  sectionLabel: { fontSize: 14, fontWeight: '800', marginBottom: 8 },
  cropChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  cropChipText: { fontSize: 13, fontWeight: '700' },
  customCropRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  customInputBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    gap: 8,
  },
  customInput: { flex: 1, fontSize: 13 },
  searchBtn: { width: 44, height: 44, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  daysContainer: { flexDirection: 'row', gap: 6, paddingHorizontal: 16, marginTop: 12, marginBottom: 8 },
  dayBtn: { flex: 1, paddingVertical: 8, borderRadius: 12, borderWidth: 1, alignItems: 'center' },
  dayBtnText: { fontSize: 12, fontWeight: '600' },
  loadingBox: { alignItems: 'center', paddingVertical: 40, gap: 10 },
  loadingText: { fontSize: 14 },
  statsRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, marginTop: 8 },
  statCard: { flex: 1, borderRadius: 16, padding: 12, alignItems: 'center', ...Shadows.sm },
  statLabel: { fontSize: 10, color: 'rgba(255,255,255,0.8)', fontWeight: '600' },
  statValue: { fontSize: 15, fontWeight: '900', color: '#FFF', marginVertical: 2 },
  statUnit: { fontSize: 9, color: 'rgba(255,255,255,0.7)' },
  statTagRow: { flexDirection: 'row', alignItems: 'center', gap: 2, marginTop: 2 },
  rangeCard: {
    flexDirection: 'row',
    borderRadius: 18,
    marginHorizontal: 16,
    marginTop: 12,
    padding: 14,
    alignItems: 'center',
    borderWidth: 1,
    ...Shadows.sm,
  },
  rangeItem: { flex: 1, alignItems: 'center', gap: 2 },
  rangeDivider: { width: 1, height: 32 },
  rangeLabel: { fontSize: 10, fontWeight: '600' },
  rangeValue: { fontSize: 15, fontWeight: '900' },
  chartCard: { borderRadius: 20, marginHorizontal: 16, marginTop: 12, padding: 16, borderWidth: 1, ...Shadows.sm },
  chartHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  chartTitle: { fontSize: 14, fontWeight: '800' },
  liveTag: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  liveDot: { width: 6, height: 6, borderRadius: 3 },
  liveTagText: { fontSize: 10, fontWeight: '800' },
  chartArea: { flexDirection: 'row', height: 130 },
  yAxis: { justifyContent: 'space-between', paddingRight: 6, paddingBottom: 4, width: 48 },
  yLabel: { fontSize: 9, fontWeight: '600' },
  priceBar: { borderRadius: 4 },
  chartLegend: { flexDirection: 'row', gap: 14, marginTop: 12 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendText: { fontSize: 11 },
  aiSection: { marginHorizontal: 16, marginTop: 16, borderRadius: 20, overflow: 'hidden', ...Shadows.md },
  aiHeader: { padding: 18, flexDirection: 'row', alignItems: 'center' },
  aiTitle: { fontSize: 16, fontWeight: '900', color: '#FFF' },
  aiSubtitle: { fontSize: 11, color: 'rgba(255,255,255,0.8)', marginTop: 2 },
  aiBtn: { backgroundColor: 'rgba(255,255,255,0.25)', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12 },
  aiBtnText: { color: '#FFF', fontSize: 13, fontWeight: '800' },
  aiResult: { padding: 16 },
  confidenceBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, alignSelf: 'flex-start', marginBottom: 10 },
  confidenceText: { fontSize: 11, fontWeight: '800' },
  aiRecTitle: { fontSize: 14, fontWeight: '800', marginBottom: 4 },
  aiRecText: { fontSize: 13, lineHeight: 20, marginBottom: 12 },
  estimatedPriceBox: { borderRadius: 12, padding: 12, borderWidth: 1, marginBottom: 10 },
  estimatedLabel: { fontSize: 11, fontWeight: '700' },
  estimatedValue: { fontSize: 20, fontWeight: '900', marginTop: 2 },
  bestTimeRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  bestTimeText: { fontSize: 13, fontWeight: '800' },
  tipsCard: { borderRadius: 20, marginHorizontal: 16, marginTop: 16, padding: 16, borderWidth: 1, ...Shadows.sm },
  tipsTitle: { fontSize: 14, fontWeight: '800', marginBottom: 12 },
  tipRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 10 },
  tipText: { flex: 1, fontSize: 12, lineHeight: 18 },
});
