import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Platform,
  RefreshControl,
  Dimensions,
} from 'react-native';
import { DynamicText } from '../../components/shared/DynamicText';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Colors, FontSize, Spacing, BorderRadius, Shadows } from '../../constants/theme';
import { useApp } from '../../store/AppContext';
import { ScreenWrapper } from '../../components/shared/ScreenWrapper';

const { width } = Dimensions.get('window');

const WeatherIcon = ({
  icon,
  size = 32,
  color = Colors.white,
}: {
  icon: string;
  size?: number;
  color?: string;
}) => {
  const icons: Record<string, any> = {
    '01d': 'sunny',
    '01n': 'moon',
    '02d': 'partly-sunny',
    '02n': 'cloudy-night',
    '03d': 'cloud',
    '04d': 'cloudy',
    '09d': 'rainy',
    '10d': 'rainy-outline',
    '11d': 'thunderstorm',
    '13d': 'snow',
    '50d': 'cloud-outline',
  };
  return <Ionicons name={icons[icon] || 'partly-sunny-outline'} size={size} color={color} />;
};

export default function WeatherScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const { state, fetchData, getColors } = useApp();
  const colors = getColors();
  const weather = state.weatherData || {};
  const [refreshing, setRefreshing] = useState(false);

  const getWeatherGradient = () => {
    if (weather.rainChance > 70) return ['#263238', '#455A64', '#546E7A'];
    if (weather.temperature > 38) return ['#BF360C', '#FF7043', '#FFAB91'];
    return [colors.primaryDark, colors.primary, colors.primaryDark];
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await fetchData(true);
    } catch (err) {
      console.error('Weather sync failed');
    } finally {
      setRefreshing(false);
    }
  }, [fetchData]);

  return (
    <ScreenWrapper
      backgroundColor={colors.background}
      scrollable={true}
      headerTransparent
      contentContainerStyle={{ paddingBottom: 100 }}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
      }
    >
      {/* Immersive Dynamic Header */}
      <LinearGradient
        colors={getWeatherGradient() as any}
        style={[styles.header, { paddingTop: insets.top + 12 }]}
      >
        <View style={styles.headerTop}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerBtn}>
            <Ionicons name="arrow-back" size={24} color={Colors.white} />
          </TouchableOpacity>
          <DynamicText style={[styles.headerTitle, { color: Colors.white }]}>
            Agri-Weather Insights
          </DynamicText>
          <TouchableOpacity onPress={onRefresh} style={styles.headerBtn}>
            <Ionicons name="refresh" size={22} color={Colors.white} />
          </TouchableOpacity>
        </View>

        <View style={styles.mainWeather}>
          <View style={styles.iconCircleLarge}>
            <WeatherIcon icon={weather.icon} size={80} />
          </View>
          <DynamicText style={[styles.temperature, { color: Colors.white }]}>
            {weather.temperature || 0}°
          </DynamicText>
          <DynamicText style={[styles.description, { color: 'rgba(255,255,255,0.9)' }]}>
            {(weather.description || 'Loading...').toUpperCase()}
          </DynamicText>

          <View style={styles.locationTag}>
            <Ionicons name="location" size={14} color="#FFF" />
            <DynamicText style={[styles.locationText, { color: Colors.white }]}>
              {refreshing ? 'Detecting Location...' : weather.city || 'Gujarat'}
              {!refreshing && ', India'}
            </DynamicText>
          </View>
        </View>

        {/* Glassmorphism Vital Stats Strip */}
        <View
          style={[
            styles.statsStrip,
            { backgroundColor: 'rgba(255,255,255,0.15)', borderColor: 'rgba(255,255,255,0.1)' },
          ]}
        >
          <View style={styles.statBox}>
            <Ionicons name="water" size={18} color="rgba(255,255,255,0.9)" />
            <DynamicText style={[styles.statValue, { color: Colors.white }]}>
              {weather.humidity || 0}%
            </DynamicText>
            <DynamicText style={[styles.statLabel, { color: 'rgba(255,255,255,0.7)' }]}>
              Humidity
            </DynamicText>
          </View>
          <View style={[styles.vDivider, { backgroundColor: 'rgba(255,255,255,0.2)' }]} />
          <View style={styles.statBox}>
            <Ionicons name="umbrella" size={18} color="rgba(255,255,255,0.9)" />
            <DynamicText style={[styles.statValue, { color: Colors.white }]}>
              {weather.rainChance || 0}%
            </DynamicText>
            <DynamicText style={[styles.statLabel, { color: 'rgba(255,255,255,0.7)' }]}>
              Rain Prob.
            </DynamicText>
          </View>
          <View style={[styles.vDivider, { backgroundColor: 'rgba(255,255,255,0.2)' }]} />
          <View style={styles.statBox}>
            <Ionicons name="swap-horizontal" size={18} color="rgba(255,255,255,0.9)" />
            <DynamicText style={[styles.statValue, { color: Colors.white }]}>
              {weather.windSpeed || 0}
            </DynamicText>
            <DynamicText style={[styles.statLabel, { color: 'rgba(255,255,255,0.7)' }]}>
              km/h Wind
            </DynamicText>
          </View>
        </View>
      </LinearGradient>

      {/* Alerts Section */}
      {(weather.alerts || []).map((alert: any, i: number) => (
        <View
          key={i}
          style={[
            styles.alertCard,
            {
              backgroundColor:
                alert.severity === 'warning' ? colors.warning + '15' : colors.error + '15',
              borderLeftColor: alert.severity === 'warning' ? colors.warning : colors.error,
            },
          ]}
        >
          <View
            style={[
              styles.alertIconCircle,
              {
                backgroundColor:
                  alert.severity === 'warning' ? colors.warning + '20' : colors.error + '20',
              },
            ]}
          >
            <Ionicons
              name="warning"
              size={20}
              color={alert.severity === 'warning' ? colors.warning : colors.error}
            />
          </View>
          <View style={{ flex: 1 }}>
            <DynamicText style={[styles.alertTitle, { color: colors.text }]}>
              {(alert.severity || 'Update').toUpperCase()}
            </DynamicText>
            <DynamicText style={[styles.alertMsg, { color: colors.textSecondary }]}>
              {alert.message}
            </DynamicText>
          </View>
        </View>
      ))}

      {/* Agricultural Intelligence Cards */}
      <View style={styles.insightGrid}>
        <View
          style={[
            styles.insightCard,
            { backgroundColor: colors.surface, borderLeftColor: colors.primary },
          ]}
        >
          <View style={styles.cardTop}>
            <View style={[styles.iconContainer, { backgroundColor: colors.primary + '12' }]}>
              <Ionicons name="time" size={20} color={colors.primary} />
            </View>
            <DynamicText style={[styles.cardTitle, { color: colors.text }]}>
              Harvest Window
            </DynamicText>
          </View>
          <DynamicText style={[styles.cardBody, { color: colors.textSecondary }]}>
            {weather.harvestSuggestion || 'Analysis in progress...'}
          </DynamicText>
        </View>

        <View
          style={[
            styles.insightCard,
            { backgroundColor: colors.surface, borderLeftColor: colors.success },
          ]}
        >
          <View style={styles.cardTop}>
            <View style={[styles.iconContainer, { backgroundColor: colors.success + '12' }]}>
              <Ionicons name="bug" size={20} color={colors.success} />
            </View>
            <DynamicText style={[styles.cardTitle, { color: colors.text }]}>Pest Risk</DynamicText>
          </View>
          <DynamicText style={[styles.cardBody, { color: colors.textSecondary }]}>
            {weather.pestAlert || 'Low risk levels detected.'}
          </DynamicText>
        </View>
      </View>

      {/* 7-Day Forecast */}
      <View style={styles.section}>
        <View style={styles.sectionHeaderRow}>
          <DynamicText style={[styles.sectionTitle, { color: colors.text }]}>
            7-Day Forecast
          </DynamicText>
          <Ionicons name="calendar-outline" size={16} color={colors.textLight} />
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.forecastScroll}
        >
          {(weather.forecast || []).map((day: any, i: number) => (
            <View key={i} style={[styles.forecastTile, { backgroundColor: colors.surface }]}>
              <DynamicText style={[styles.dayLabel, { color: colors.textSecondary }]}>
                {day.day}
              </DynamicText>
              <View style={styles.tileIcon}>
                <WeatherIcon icon={day.icon} size={24} color={colors.primary} />
              </View>
              <Text style={[styles.dayTemp, { color: colors.text }]}>{day.temp}°</Text>
              <View style={styles.rainChance}>
                <Ionicons name="water" size={10} color={colors.primary} />
                <Text style={[styles.rainText, { color: colors.primary }]}>{day.rain}%</Text>
              </View>
            </View>
          ))}
        </ScrollView>
      </View>

      {/* Expert Advice Strip */}
      <View style={styles.section}>
        <DynamicText style={[styles.sectionTitle, { color: colors.text }]}>
          Farming Tips for Today
        </DynamicText>
        {[
          { icon: 'sunny-outline', tip: 'Irrigate crops before 9 AM to reduce loss.', tag: 'Heat' },
          {
            icon: 'shield-checkmark-outline',
            tip: 'Check moisture levels before fertilizer application.',
            tag: 'Soil',
          },
        ].map((item, i) => (
          <TouchableOpacity
            key={i}
            style={[
              styles.tipCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
            activeOpacity={0.7}
          >
            <View style={[styles.tipIconCircle, { backgroundColor: colors.primary + '10' }]}>
              <Ionicons name={item.icon as any} size={20} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <DynamicText style={[styles.tipBody, { color: colors.text }]}>{item.tip}</DynamicText>
              <View style={[styles.tag, { backgroundColor: colors.primary + '10' }]}>
                <DynamicText style={[styles.tagText, { color: colors.primary }]}>
                  {item.tag}
                </DynamicText>
              </View>
            </View>
          </TouchableOpacity>
        ))}
      </View>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 20,
    paddingBottom: 30,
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
  headerBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.white,
    textTransform: 'uppercase',
    letterSpacing: 1.5,
  },

  mainWeather: { alignItems: 'center', marginBottom: 25 },
  iconCircleLarge: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: 'rgba(255,255,255,0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  temperature: { fontSize: 80, fontWeight: '200', color: Colors.white, marginLeft: 15 },
  description: {
    fontSize: 20,
    color: 'rgba(255,255,255,0.9)',
    fontWeight: '800',
    letterSpacing: 3,
    marginTop: -5,
  },
  locationTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.15)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginTop: 15,
  },
  locationText: { fontSize: 13, color: '#FFF', fontWeight: '700', marginLeft: 6 },

  statsStrip: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 24,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  statBox: { flex: 1, alignItems: 'center' },
  statValue: { fontSize: 20, fontWeight: '800', color: Colors.white, marginTop: 5 },
  statLabel: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.7)',
    fontWeight: '700',
    textTransform: 'uppercase',
    marginTop: 2,
  },
  vDivider: { width: 1, height: '60%', backgroundColor: 'rgba(255,255,255,0.2)' },

  alertCard: {
    flexDirection: 'row',
    backgroundColor: '#FFFBE6',
    margin: 20,
    marginBottom: 0,
    borderRadius: 20,
    padding: 16,
    borderLeftWidth: 6,
    gap: 15,
    ...Shadows.sm,
  },
  alertIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  alertTitle: { fontSize: 11, fontWeight: '900', color: Colors.text, marginBottom: 2 },
  alertMsg: { fontSize: 14, color: Colors.textSecondary, lineHeight: 20, fontWeight: '500' },

  insightGrid: { paddingHorizontal: 20, marginTop: 25, gap: 15 },
  insightCard: {
    backgroundColor: Colors.white,
    borderRadius: 24,
    padding: 18,
    borderLeftWidth: 6,
    borderLeftColor: Colors.primary,
    ...Shadows.sm,
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardTitle: { fontSize: 16, fontWeight: '800', color: Colors.text },
  cardBody: { fontSize: 14, color: Colors.textSecondary, lineHeight: 22, fontWeight: '500' },

  section: { marginTop: 30 },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 15,
  },
  sectionTitle: { fontSize: 17, fontWeight: '800', color: Colors.text },

  forecastScroll: { paddingLeft: 20, paddingRight: 10, paddingBottom: 10 },
  forecastTile: {
    width: 80,
    backgroundColor: Colors.white,
    borderRadius: 20,
    padding: 15,
    marginRight: 12,
    alignItems: 'center',
    ...Shadows.sm,
  },
  dayLabel: { fontSize: 12, color: Colors.textSecondary, fontWeight: '800', marginBottom: 10 },
  tileIcon: { marginBottom: 8 },
  dayTemp: { fontSize: 16, fontWeight: '800', color: Colors.text },
  rainChance: { flexDirection: 'row', alignItems: 'center', gap: 2, marginTop: 4 },
  rainText: { fontSize: 10, color: Colors.primary, fontWeight: '800' },

  tipCard: {
    flexDirection: 'row',
    backgroundColor: Colors.white,
    borderRadius: 24,
    padding: 16,
    marginHorizontal: 20,
    marginBottom: 12,
    alignItems: 'center',
    gap: 15,
    ...Shadows.sm,
  },
  tipIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: Colors.primary + '10',
    justifyContent: 'center',
    alignItems: 'center',
  },
  tipBody: { fontSize: 14, color: Colors.text, fontWeight: '600', lineHeight: 20 },
  tag: {
    alignSelf: 'flex-start',
    backgroundColor: '#F1F8E9',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    marginTop: 6,
  },
  tagText: { fontSize: 10, color: Colors.primary, fontWeight: '800', textTransform: 'uppercase' },
});
