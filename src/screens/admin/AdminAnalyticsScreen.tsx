import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Dimensions,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors, Shadows, Spacing, BorderRadius, FontSize } from '../../constants/theme';
import api from '../../services/api';
import { useApp } from '../../store/AppContext';
import { DynamicText } from '../../components/shared/DynamicText';
import { ScreenWrapper } from '../../components/shared/ScreenWrapper';

const { width } = Dimensions.get('window');

export default function AdminAnalyticsScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const { state, getColors } = useApp();
  const colors = getColors();
  const [loading, setLoading] = useState(true);
  const [geoData, setGeoData] = useState<any[]>([]);
  const [performance, setPerformance] = useState<any>(null);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [geoRes, dashRes] = await Promise.all([
        api.client.get('/admin/analytics/geo'),
        api.client.get('/admin/dashboard'),
      ]);

      if (geoRes.data.success) {
        setGeoData(geoRes.data.data.geoStats || []);
      }
      if (dashRes.data.success) {
        setPerformance(dashRes.data.data.performance);
      }
    } catch (error) {
      console.error('Analytics Fetch Error:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const totalVolume = Array.isArray(geoData)
    ? geoData.reduce((acc, curr) => acc + (curr.totalVolume || 0), 0)
    : 0;

  return (
    <ScreenWrapper backgroundColor={colors.background} headerTransparent scrollable={false}>
      <StatusBar barStyle="light-content" />
      <LinearGradient colors={['#004D40', '#00796B']} style={[styles.topBar, { paddingTop: insets.top + 10 }]}>
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={24} color="#FFF" />
          </TouchableOpacity>
          <DynamicText style={styles.headerTitle}>Network Intelligence</DynamicText>
          <View style={{ width: 44 }} />
        </View>
      </LinearGradient>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color="#00796B" />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scrollContent}>
          {/* Headline Stats */}
          <View style={styles.headlineRow}>
            <View style={[styles.headlineCard, { backgroundColor: colors.surface }]}>
              <DynamicText style={[styles.headlineLabel, { color: colors.textSecondary }]}>GROSS VOLUME</DynamicText>
              <DynamicText style={[styles.headlineValue, { color: colors.text }]}>₹{(totalVolume / 100000).toFixed(1)}L</DynamicText>
            </View>
            <View style={[styles.headlineCard, { backgroundColor: colors.surface }]}>
              <DynamicText style={[styles.headlineLabel, { color: colors.textSecondary }]}>NET GROWTH</DynamicText>
              <DynamicText style={[styles.headlineValue, { color: '#4CAF50' }]}>+{performance?.growth || '0'}%</DynamicText>
            </View>
          </View>

          {/* Regional Velocity */}
          <View style={[styles.sectionCard, { backgroundColor: colors.surface }]}>
            <View style={styles.sectionHeader}>
              <DynamicText style={[styles.sectionTitle, { color: colors.text }]}>Regional Trade Velocity</DynamicText>
              <Ionicons name="map-outline" size={20} color={colors.primary} />
            </View>

            {geoData.map((item, idx) => {
              const percentage = totalVolume > 0 ? (item.totalVolume / totalVolume) * 100 : 0;
              return (
                <View key={idx} style={styles.geoRow}>
                  <View style={styles.geoMeta}>
                    <DynamicText style={[styles.geoName, { color: colors.text }]}>{item.state || 'Unknown'}</DynamicText>
                    <DynamicText style={[styles.geoVolume, { color: colors.textSecondary }]}>₹{item.totalVolume.toLocaleString()}</DynamicText>
                  </View>
                  <View style={[styles.progressBar, { backgroundColor: colors.background }]}>
                    <View style={[styles.progressFill, { width: `${percentage}%`, backgroundColor: colors.primary }]} />
                  </View>
                  <DynamicText style={[styles.geoSub, { color: colors.textLight }]}>{item.orderCount} Trades • {item.farmerCount} Active Farmers</DynamicText>
                </View>
              );
            })}
          </View>

          {/* Platform Health */}
          <View style={[styles.sectionCard, { backgroundColor: colors.surface }]}>
            <DynamicText style={[styles.sectionTitle, { color: colors.text, marginBottom: 20 }]}>Platform Integrity Index</DynamicText>
            <View style={styles.healthGrid}>
              <View style={styles.healthItem}>
                <View style={[styles.healthIcon, { backgroundColor: '#E8F5E9' }]}>
                  <Ionicons name="shield-checkmark" size={20} color="#4CAF50" />
                </View>
                <DynamicText style={[styles.healthLabel, { color: colors.textSecondary }]}>SAFETY RATE</DynamicText>
                <DynamicText style={[styles.healthValue, { color: '#4CAF50' }]}>{performance?.safetyRate || '99.8'}%</DynamicText>
              </View>
              <View style={styles.healthItem}>
                <View style={[styles.healthIcon, { backgroundColor: '#FFF5F5' }]}>
                  <Ionicons name="alert-circle" size={20} color="#E53E3E" />
                </View>
                <DynamicText style={[styles.healthLabel, { color: colors.textSecondary }]}>DISPUTE RATE</DynamicText>
                <DynamicText style={[styles.healthValue, { color: '#E53E3E' }]}>{performance?.disputeRate || '0.2'}%</DynamicText>
              </View>
            </View>
          </View>
          
          <View style={{ height: 40 }} />
        </ScrollView>
      )}
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  topBar: { paddingHorizontal: 20, paddingBottom: 25, borderBottomLeftRadius: 35, borderBottomRightRadius: 35, ...Shadows.lg },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  backBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.2)', justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: 22, fontWeight: '900', color: '#FFF' },

  scrollContent: { padding: 20, paddingBottom: 100 },
  headlineRow: { flexDirection: 'row', gap: 15, marginBottom: 25 },
  headlineCard: { flex: 1, borderRadius: 24, padding: 20, ...Shadows.sm },
  headlineLabel: { fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  headlineValue: { fontSize: 24, fontWeight: '900', marginTop: 8 },

  sectionCard: { borderRadius: 28, padding: 24, marginBottom: 20, ...Shadows.sm },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 25 },
  sectionTitle: { fontSize: 18, fontWeight: '900' },

  geoRow: { marginBottom: 20 },
  geoMeta: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  geoName: { fontSize: 15, fontWeight: '800' },
  geoVolume: { fontSize: 15, fontWeight: '900' },
  progressBar: { height: 8, borderRadius: 4, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 4 },
  geoSub: { fontSize: 12, fontWeight: '700', marginTop: 8 },

  healthGrid: { flexDirection: 'row', gap: 20 },
  healthItem: { flex: 1, alignItems: 'center' },
  healthIcon: { width: 44, height: 44, borderRadius: 14, justifyContent: 'center', alignItems: 'center', marginBottom: 12 },
  healthLabel: { fontSize: 10, fontWeight: '900', letterSpacing: 0.5 },
  healthValue: { fontSize: 20, fontWeight: '900', marginTop: 4 },

  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
});
