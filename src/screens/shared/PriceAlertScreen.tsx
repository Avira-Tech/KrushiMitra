import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  Modal,
  ScrollView,
  Switch,
  RefreshControl,
  Dimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect } from '@react-navigation/native';
import { Colors, Shadows, BorderRadius, Spacing } from '../../constants/theme';
import {
  getPriceAlerts,
  createPriceAlert,
  deletePriceAlert,
  togglePriceAlert,
  getMandiPrices,
  getMyCrops,
} from '../../services/api';
import { useApp } from '../../store/AppContext';
import { DynamicText } from '../../components/shared/DynamicText';

const POPULAR_CROPS = [
  { name: 'Wheat', icon: '🌾', avg: 2275 },
  { name: 'Rice', icon: '🍚', avg: 3100 },
  { name: 'Onion', icon: '🧅', avg: 1850 },
  { name: 'Tomato', icon: '🍅', avg: 1400 },
  { name: 'Cotton', icon: '🧵', avg: 6800 },
  { name: 'Soybean', icon: '🫘', avg: 4300 },
  { name: 'Maize', icon: '🌽', avg: 2050 },
  { name: 'Potato', icon: '🥔', avg: 1250 },
];

export default function PriceAlertScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const { getColors } = useApp();
  const colors = getColors();

  const [alerts, setAlerts] = useState<any[]>([]);
  const [mandiPrices, setMandiPrices] = useState<any[]>([]);
  const [myCrops, setMyCrops] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'triggered'>('all');

  // Form state
  const [cropName, setCropName] = useState('Wheat');
  const [customCrop, setCustomCrop] = useState('');
  const [targetPrice, setTargetPrice] = useState('');
  const [condition, setCondition] = useState<'ABOVE' | 'BELOW'>('ABOVE');
  const [mandiName, setMandiName] = useState('All India Avg');
  const [saving, setSaving] = useState(false);

  const fetchAlerts = useCallback(async () => {
    try {
      const [alertRes, mandiRes, myCropsRes] = await Promise.all([
        getPriceAlerts().catch(() => null),
        getMandiPrices({ limit: 15 }).catch(() => null),
        getMyCrops().catch(() => null),
      ]);

      if (alertRes?.success) {
        setAlerts(alertRes.data || []);
      }
      if (mandiRes?.success) {
        setMandiPrices(mandiRes.data || []);
      }
      if (myCropsRes?.success) {
        setMyCrops(myCropsRes.data || []);
      }
    } catch (e) {
      console.log('Price alert fetch error:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const formattedMyCrops = useMemo(() => {
    return myCrops.map((item) => {
      const name = item.cropName || item.title || item.name || 'Crop Listing';
      const unitPrice = Number(item.pricePerKg || item.price || item.expectedPrice || 0);
      const pricePerQuintal = unitPrice > 0 && unitPrice < 200 ? unitPrice * 100 : unitPrice;
      return {
        id: item._id || String(Math.random()),
        name,
        price: pricePerQuintal || 2000,
        location: item.mandiName || item.location || item.locationName || 'My Farm / Mandi',
        raw: item,
      };
    });
  }, [myCrops]);

  useFocusEffect(
    useCallback(() => {
      fetchAlerts();
    }, [fetchAlerts])
  );

  const handleToggle = async (id: string, currentVal: boolean) => {
    // Optimistic UI update
    setAlerts((prev) =>
      prev.map((item) => (item._id === id ? { ...item, isActive: !currentVal } : item))
    );
    try {
      await togglePriceAlert(id);
    } catch {
      // Revert on error
      setAlerts((prev) =>
        prev.map((item) => (item._id === id ? { ...item, isActive: currentVal } : item))
      );
      Alert.alert('Error', 'Could not update alert status');
    }
  };

  const handleDelete = (id: string) => {
    Alert.alert('Delete Alert', 'Are you sure you want to delete this price alert?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setAlerts((prev) => prev.filter((a) => a._id !== id));
          try {
            await deletePriceAlert(id);
          } catch {
            fetchAlerts();
          }
        },
      },
    ]);
  };

  const handleCreate = async () => {
    const finalCrop = customCrop.trim() || cropName;
    if (!finalCrop) return Alert.alert('Error', 'Please select or type a crop name');
    if (!targetPrice || isNaN(Number(targetPrice)) || Number(targetPrice) <= 0) {
      return Alert.alert('Error', 'Please enter a valid target price');
    }

    setSaving(true);
    try {
      const res = await createPriceAlert({
        cropName: finalCrop,
        targetPrice: Number(targetPrice),
        condition,
        mandiName: mandiName.trim() || 'All India Avg',
      });
      if (res?.success) {
        if (res.data) setAlerts((prev) => [res.data, ...prev]);
        setShowAddModal(false);
        setTargetPrice('');
        setCustomCrop('');
        fetchAlerts();
      }
    } catch (e: any) {
      Alert.alert('Error', e.response?.data?.message || 'Failed to create price alert');
    } finally {
      setSaving(false);
    }
  };

  const filteredAlerts = useMemo(() => {
    return alerts.filter((a) => {
      if (filterStatus === 'active') return a.isActive && !a.isTriggered;
      if (filterStatus === 'triggered') return a.isTriggered;
      return true;
    });
  }, [alerts, filterStatus]);

  const activeAlertCount = useMemo(() => alerts.filter((a) => a.isActive).length, [alerts]);

  const getCropIcon = (cName: string) => {
    const found = POPULAR_CROPS.find((p) => p.name.toLowerCase() === cName.toLowerCase());
    return found ? found.icon : '🌾';
  };

  const getCropCurrentPrice = (cName: string) => {
    const myMatch = formattedMyCrops.find((m) => m.name.toLowerCase() === cName.toLowerCase());
    if (myMatch && myMatch.price > 0) return myMatch.price;

    const match = mandiPrices.find(
      (m) => m.cropName?.toLowerCase() === cName.toLowerCase() || m.crop?.toLowerCase() === cName.toLowerCase()
    );
    if (match) return Number(match.modalPrice || match.price || 0);

    const found = POPULAR_CROPS.find((p) => p.name.toLowerCase() === cName.toLowerCase());
    return found ? found.avg : 2000;
  };

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
        <DynamicText style={[styles.loadingText, { color: colors.textSecondary }]}>
          Fetching price alerts & Mandi rates...
        </DynamicText>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {/* Header */}
      <LinearGradient
        colors={['#1B5E20', '#2E7D32', '#388E3C']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.header, { paddingTop: insets.top + 10 }]}
      >
        <View style={styles.headerRow}>
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={24} color="#FFF" />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <DynamicText style={styles.headerTitle}>🔔 Mandi Price Alerts</DynamicText>
            <DynamicText style={styles.headerSub}>Instant notifications when prices target your goal</DynamicText>
          </View>
          <TouchableOpacity style={styles.addHeaderBtn} onPress={() => setShowAddModal(true)}>
            <Ionicons name="add" size={24} color="#FFF" />
          </TouchableOpacity>
        </View>

        {/* Live Mandi Ticker Bar */}
        <View style={styles.tickerContainer}>
          <View style={styles.tickerHeaderRow}>
            <Ionicons name="analytics" size={14} color="rgba(255,255,255,0.9)" />
            <DynamicText style={styles.tickerHeaderTitle}>LIVE MANDI & MY LISTINGS BENCHMARKS</DynamicText>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {/* First show user's listed crops */}
            {formattedMyCrops.map((c) => (
              <TouchableOpacity
                key={`my-${c.id}`}
                style={[styles.tickerPill, { backgroundColor: 'rgba(255,255,255,0.3)', borderColor: '#81C784', borderWidth: 1 }]}
                onPress={() => {
                  setCropName(c.name);
                  setTargetPrice(String(Math.round(c.price * 1.05)));
                  setMandiName(c.location);
                  setShowAddModal(true);
                }}
              >
                <Text style={{ fontSize: 13 }}>🌾</Text>
                <Text style={styles.tickerCropName}>{c.name} (Mine)</Text>
                <Text style={styles.tickerCropPrice}>₹{c.price.toLocaleString('en-IN')}</Text>
              </TouchableOpacity>
            ))}

            {/* Popular Mandi Crops */}
            {POPULAR_CROPS.map((c) => {
              const liveP = getCropCurrentPrice(c.name);
              return (
                <TouchableOpacity
                  key={c.name}
                  style={styles.tickerPill}
                  onPress={() => {
                    setCropName(c.name);
                    setTargetPrice(String(Math.round(liveP * 1.05)));
                    setShowAddModal(true);
                  }}
                >
                  <Text style={{ fontSize: 13 }}>{c.icon}</Text>
                  <Text style={styles.tickerCropName}>{c.name}</Text>
                  <Text style={styles.tickerCropPrice}>₹{liveP.toLocaleString('en-IN')}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      </LinearGradient>

      {/* Filter Tabs */}
      <View style={styles.filterSection}>
        <View style={[styles.filterBar, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          {[
            { id: 'all', label: `All Alerts (${alerts.length})` },
            { id: 'active', label: `Active (${activeAlertCount})` },
            { id: 'triggered', label: `Triggered (${alerts.filter((a) => a.isTriggered).length})` },
          ].map((tab) => {
            const isSel = filterStatus === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                style={[
                  styles.filterTab,
                  isSel && { backgroundColor: colors.primary },
                ]}
                onPress={() => setFilterStatus(tab.id as any)}
              >
                <DynamicText
                  style={[
                    styles.filterTabText,
                    { color: colors.textSecondary },
                    isSel && { color: '#FFF', fontWeight: '800' },
                  ]}
                >
                  {tab.label}
                </DynamicText>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Alerts List */}
      <FlatList
        data={filteredAlerts}
        keyExtractor={(item) => item._id || String(Math.random())}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              fetchAlerts();
            }}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        contentContainerStyle={{ padding: 16, paddingBottom: 100 }}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <View style={[styles.emptyIconBg, { backgroundColor: colors.surfaceVariant }]}>
              <Text style={{ fontSize: 44 }}>🔔</Text>
            </View>
            <DynamicText style={[styles.emptyTitle, { color: colors.text }]}>No Price Alerts Set</DynamicText>
            <DynamicText style={[styles.emptySub, { color: colors.textSecondary }]}>
              Set target price alerts for your crops and get SMS/Push notifications when Mandi prices hit your target!
            </DynamicText>
            <TouchableOpacity
              style={[styles.createFirstBtn, { backgroundColor: colors.primary }]}
              onPress={() => setShowAddModal(true)}
            >
              <Ionicons name="add-circle-outline" size={20} color="#FFF" />
              <DynamicText style={styles.createFirstBtnText}>Create Your First Alert</DynamicText>
            </TouchableOpacity>
          </View>
        }
        renderItem={({ item }) => {
          const icon = getCropIcon(item.cropName);
          const currentP = getCropCurrentPrice(item.cropName);
          const diff = (item.targetPrice || 0) - currentP;
          const isAbove = item.condition === 'ABOVE';

          return (
            <View
              style={[
                styles.alertCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
                item.isTriggered && { borderColor: colors.secondary, borderWidth: 1.5 },
              ]}
            >
              {item.isTriggered && (
                <View style={[styles.triggeredRibbon, { backgroundColor: colors.secondary }]}>
                  <Ionicons name="notifications" size={12} color="#FFF" />
                  <DynamicText style={styles.triggeredRibbonText}>TARGET HIT!</DynamicText>
                </View>
              )}

              <View style={styles.cardHeader}>
                <View style={[styles.cropIconBg, { backgroundColor: colors.surfaceVariant }]}>
                  <Text style={{ fontSize: 26 }}>{icon}</Text>
                </View>

                <View style={{ flex: 1, marginLeft: 12 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <DynamicText style={[styles.cropTitle, { color: colors.text }]}>{item.cropName}</DynamicText>
                    <View
                      style={[
                        styles.conditionTag,
                        {
                          backgroundColor: isAbove ? colors.successLight : colors.errorLight,
                        },
                      ]}
                    >
                      <Ionicons
                        name={isAbove ? 'arrow-up-outline' : 'arrow-down-outline'}
                        size={12}
                        color={isAbove ? colors.success : colors.error}
                      />
                      <DynamicText
                        style={[
                          styles.conditionTagText,
                          { color: isAbove ? colors.success : colors.error },
                        ]}
                      >
                        {isAbove ? 'Rises Above' : 'Falls Below'}
                      </DynamicText>
                    </View>
                  </View>

                  <DynamicText style={[styles.mandiLocation, { color: colors.textSecondary }]}>
                    📍 {item.mandiName || 'All India Market'}
                  </DynamicText>
                </View>

                <Switch
                  value={item.isActive}
                  onValueChange={(val) => handleToggle(item._id, item.isActive)}
                  trackColor={{ false: colors.border, true: colors.primaryLight }}
                  thumbColor={item.isActive ? colors.primary : '#F4F3F4'}
                />
              </View>

              {/* Price Target Meter */}
              <View style={[styles.meterCard, { backgroundColor: colors.background, borderColor: colors.border }]}>
                <View style={styles.meterCol}>
                  <DynamicText style={[styles.meterLabel, { color: colors.textSecondary }]}>Live Market Price</DynamicText>
                  <Text style={[styles.meterVal, { color: colors.text }]}>₹{currentP.toLocaleString('en-IN')}</Text>
                </View>

                <View style={styles.meterArrowCol}>
                  <Ionicons
                    name={isAbove ? 'trending-up' : 'trending-down'}
                    size={20}
                    color={item.isActive ? colors.primary : colors.textLight}
                  />
                  <Text style={[styles.meterDiffText, { color: diff >= 0 ? colors.primary : colors.error }]}>
                    {diff >= 0 ? `+₹${diff}` : `-₹${Math.abs(diff)}`}
                  </Text>
                </View>

                <View style={styles.meterCol}>
                  <DynamicText style={[styles.meterLabel, { color: colors.textSecondary }]}>Alert Target</DynamicText>
                  <Text style={[styles.meterTargetVal, { color: colors.primary }]}>
                    ₹{Number(item.targetPrice).toLocaleString('en-IN')}
                  </Text>
                </View>
              </View>

              <View style={styles.cardFooter}>
                <DynamicText style={[styles.dateText, { color: colors.textLight }]}>
                  Created {new Date(item.createdAt || Date.now()).toLocaleDateString('en-IN')}
                </DynamicText>
                <TouchableOpacity onPress={() => handleDelete(item._id)} style={styles.deleteBtn}>
                  <Ionicons name="trash-outline" size={16} color={Colors.error} />
                  <DynamicText style={[styles.deleteBtnText, { color: Colors.error }]}>Delete</DynamicText>
                </TouchableOpacity>
              </View>
            </View>
          );
        }}
      />

      {/* Create Alert Modal */}
      <Modal visible={showAddModal} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setShowAddModal(false)}>
        <View style={[styles.modal, { backgroundColor: colors.background, paddingTop: insets.top + 16 }]}>
          <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
            <View>
              <DynamicText style={[styles.modalTitle, { color: colors.text }]}>Set Mandi Price Alert</DynamicText>
              <DynamicText style={[styles.modalSub, { color: colors.textSecondary }]}>
                Get notified as soon as prices hit target
              </DynamicText>
            </View>
            <TouchableOpacity onPress={() => setShowAddModal(false)}>
              <Ionicons name="close" size={24} color={colors.text} />
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
            {/* Section 1: User's Own Listed Crops if available */}
            {formattedMyCrops.length > 0 && (
              <View style={{ marginBottom: 16 }}>
                <DynamicText style={[styles.label, { color: colors.primary }]}>🌾 Select From My Crop Listings</DynamicText>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    {formattedMyCrops.map((c) => {
                      const isSel = cropName === c.name && !customCrop;
                      return (
                        <TouchableOpacity
                          key={`my-modal-${c.id}`}
                          style={[
                            styles.cropTile,
                            { backgroundColor: colors.surface, borderColor: colors.primaryLight },
                            isSel && { backgroundColor: colors.primary, borderColor: colors.primary },
                          ]}
                          onPress={() => {
                            setCropName(c.name);
                            setCustomCrop('');
                            setTargetPrice(String(Math.round(c.price * 1.05)));
                            setMandiName(c.location);
                          }}
                        >
                          <Text style={{ fontSize: 20 }}>🌱</Text>
                          <DynamicText style={[styles.cropTileName, { color: colors.textSecondary }, isSel && { color: '#FFF' }]}>
                            {c.name}
                          </DynamicText>
                          <Text style={[styles.cropTilePrice, { color: colors.primary }, isSel && { color: 'rgba(255,255,255,0.9)' }]}>
                            Listed: ₹{c.price}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </ScrollView>
              </View>
            )}

            {/* Select Popular Crop Grid */}
            <DynamicText style={[styles.label, { color: colors.text }]}>Popular Mandi Crops *</DynamicText>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {POPULAR_CROPS.map((c) => {
                  const isSel = cropName === c.name && !customCrop;
                  return (
                    <TouchableOpacity
                      key={c.name}
                      style={[
                        styles.cropTile,
                        { backgroundColor: colors.surface, borderColor: colors.border },
                        isSel && { backgroundColor: colors.primary, borderColor: colors.primary },
                      ]}
                      onPress={() => {
                        setCropName(c.name);
                        setCustomCrop('');
                        setTargetPrice(String(Math.round(c.avg * 1.05)));
                      }}
                    >
                      <Text style={{ fontSize: 22 }}>{c.icon}</Text>
                      <DynamicText style={[styles.cropTileName, { color: colors.textSecondary }, isSel && { color: '#FFF' }]}>
                        {c.name}
                      </DynamicText>
                      <Text style={[styles.cropTilePrice, { color: colors.textLight }, isSel && { color: 'rgba(255,255,255,0.85)' }]}>
                        ₹{c.avg}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>

            <DynamicText style={[styles.label, { color: colors.text }]}>Or Custom Crop Name</DynamicText>
            <TextInput
              style={[styles.input, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text }]}
              placeholder="e.g. Groundnut, Mustard, Garlic..."
              placeholderTextColor={colors.textLight}
              value={customCrop}
              onChangeText={setCustomCrop}
            />

            {/* Condition Selection */}
            <DynamicText style={[styles.label, { color: colors.text }]}>Alert Trigger Condition *</DynamicText>
            <View style={styles.conditionRow}>
              <TouchableOpacity
                style={[
                  styles.condBtn,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                  condition === 'ABOVE' && { backgroundColor: colors.success, borderColor: colors.success },
                ]}
                onPress={() => setCondition('ABOVE')}
              >
                <Ionicons
                  name="trending-up"
                  size={20}
                  color={condition === 'ABOVE' ? '#FFF' : colors.success}
                />
                <View>
                  <DynamicText
                    style={[
                      styles.condBtnTitle,
                      { color: colors.text },
                      condition === 'ABOVE' && { color: '#FFF' },
                    ]}
                  >
                    Goes Above
                  </DynamicText>
                  <DynamicText
                    style={[
                      styles.condBtnSub,
                      { color: colors.textSecondary },
                      condition === 'ABOVE' && { color: 'rgba(255,255,255,0.85)' },
                    ]}
                  >
                    Notify when market rises
                  </DynamicText>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.condBtn,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                  condition === 'BELOW' && { backgroundColor: colors.error, borderColor: colors.error },
                ]}
                onPress={() => setCondition('BELOW')}
              >
                <Ionicons
                  name="trending-down"
                  size={20}
                  color={condition === 'BELOW' ? '#FFF' : colors.error}
                />
                <View>
                  <DynamicText
                    style={[
                      styles.condBtnTitle,
                      { color: colors.text },
                      condition === 'BELOW' && { color: '#FFF' },
                    ]}
                  >
                    Falls Below
                  </DynamicText>
                  <DynamicText
                    style={[
                      styles.condBtnSub,
                      { color: colors.textSecondary },
                      condition === 'BELOW' && { color: 'rgba(255,255,255,0.85)' },
                    ]}
                  >
                    Notify when price drops
                  </DynamicText>
                </View>
              </TouchableOpacity>
            </View>

            <DynamicText style={[styles.label, { color: colors.text }]}>Target Price (₹ per Quintal) *</DynamicText>
            <TextInput
              style={[styles.input, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text }]}
              placeholder="e.g. 2500"
              placeholderTextColor={colors.textLight}
              keyboardType="numeric"
              value={targetPrice}
              onChangeText={setTargetPrice}
            />

            <DynamicText style={[styles.label, { color: colors.text }]}>Mandi / Market Location</DynamicText>
            <TextInput
              style={[styles.input, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text }]}
              placeholder="e.g. Pune Mandi, Nashik, All India"
              placeholderTextColor={colors.textLight}
              value={mandiName}
              onChangeText={setMandiName}
            />

            <TouchableOpacity
              style={[styles.submitBtn, { backgroundColor: colors.primary }, saving && { opacity: 0.7 }]}
              onPress={handleCreate}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <>
                  <Ionicons name="notifications-outline" size={20} color="#FFF" />
                  <DynamicText style={styles.submitBtnText}>Create Price Alert</DynamicText>
                </>
              )}
            </TouchableOpacity>
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { fontSize: 14, marginTop: 12, fontWeight: '600' },
  header: {
    paddingHorizontal: 16,
    paddingBottom: 18,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    ...Shadows.md,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 },
  backBtn: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: 22, fontWeight: '900', color: '#FFF' },
  headerSub: { fontSize: 13, color: 'rgba(255,255,255,0.85)', fontWeight: '500' },
  addHeaderBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.25)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  tickerContainer: {
    backgroundColor: 'rgba(0,0,0,0.18)',
    borderRadius: 14,
    padding: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  tickerHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  tickerHeaderTitle: { fontSize: 10, color: 'rgba(255,255,255,0.8)', fontWeight: '800', letterSpacing: 0.5 },
  tickerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
  },
  tickerCropName: { color: '#FFF', fontSize: 12, fontWeight: '700' },
  tickerCropPrice: { color: '#FFF', fontSize: 12, fontWeight: '900' },
  filterSection: { paddingHorizontal: 16, marginTop: 14, marginBottom: 8 },
  filterBar: { flexDirection: 'row', borderRadius: 14, padding: 4, borderWidth: 1 },
  filterTab: { flex: 1, paddingVertical: 10, borderRadius: 10, alignItems: 'center' },
  filterTabText: { fontSize: 12, fontWeight: '600' },
  alertCard: {
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    overflow: 'hidden',
    ...Shadows.sm,
  },
  triggeredRibbon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    alignSelf: 'flex-start',
    borderRadius: 8,
    marginBottom: 10,
  },
  triggeredRibbonText: { color: '#FFF', fontSize: 10, fontWeight: '900' },
  cardHeader: { flexDirection: 'row', alignItems: 'center' },
  cropIconBg: { width: 50, height: 50, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
  cropTitle: { fontSize: 17, fontWeight: '900' },
  conditionTag: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  conditionTagText: { fontSize: 11, fontWeight: '800' },
  mandiLocation: { fontSize: 12, marginTop: 4 },
  meterCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 14,
    marginTop: 14,
    borderWidth: 1,
  },
  meterCol: { flex: 1, alignItems: 'center' },
  meterLabel: { fontSize: 11, fontWeight: '600' },
  meterVal: { fontSize: 16, fontWeight: '800', marginTop: 2 },
  meterTargetVal: { fontSize: 16, fontWeight: '900', marginTop: 2 },
  meterArrowCol: { alignItems: 'center', paddingHorizontal: 8 },
  meterDiffText: { fontSize: 11, fontWeight: '800', marginTop: 2 },
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 },
  dateText: { fontSize: 11 },
  deleteBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, padding: 4 },
  deleteBtnText: { fontSize: 12, fontWeight: '700' },
  emptyBox: { alignItems: 'center', paddingTop: 40, gap: 12 },
  emptyIconBg: { width: 80, height: 80, borderRadius: 40, justifyContent: 'center', alignItems: 'center' },
  emptyTitle: { fontSize: 18, fontWeight: '800' },
  emptySub: { fontSize: 13, textAlign: 'center', maxWidth: 280, lineHeight: 18 },
  createFirstBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 14,
    marginTop: 8,
    ...Shadows.md,
  },
  createFirstBtnText: { color: '#FFF', fontWeight: '800', fontSize: 14 },
  modal: { flex: 1 },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
  },
  modalTitle: { fontSize: 20, fontWeight: '900' },
  modalSub: { fontSize: 12, marginTop: 2 },
  label: { fontSize: 14, fontWeight: '800', marginBottom: 8, marginTop: 10 },
  cropTile: {
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
    minWidth: 72,
  },
  cropTileName: { fontSize: 12, fontWeight: '700', marginTop: 4 },
  cropTilePrice: { fontSize: 10, marginTop: 2 },
  input: { borderRadius: 14, padding: 14, fontSize: 15, borderWidth: 1, marginBottom: 14 },
  conditionRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  condBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  condBtnTitle: { fontSize: 14, fontWeight: '800' },
  condBtnSub: { fontSize: 10, marginTop: 2 },
  submitBtn: {
    height: 54,
    borderRadius: 16,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginTop: 16,
    ...Shadows.md,
  },
  submitBtnText: { color: '#FFF', fontSize: 16, fontWeight: '800' },
});
