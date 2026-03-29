import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  Modal,
  FlatList,
  RefreshControl,
  Dimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect } from '@react-navigation/native';
import { Colors, Shadows, BorderRadius, Spacing, FontSize } from '../../constants/theme';
import { getExpenses, createExpense, deleteExpense, getExpenseSummary } from '../../services/api';
import { useApp } from '../../store/AppContext';
import { DynamicText } from '../../components/shared/DynamicText';

const { width } = Dimensions.get('window');

const CATEGORIES = [
  { id: 'seeds', label: 'Seeds', icon: '🌱', color: '#2E7D32', bg: '#E8F5E9' },
  { id: 'fertilizer', label: 'Fertilizer', icon: '🧪', color: '#1565C0', bg: '#E3F2FD' },
  { id: 'pesticide', label: 'Pesticide', icon: '🐛', color: '#E65100', bg: '#FFF3E0' },
  { id: 'labor', label: 'Labor', icon: '👨‍🌾', color: '#6A1B9A', bg: '#F3E5F5' },
  { id: 'equipment', label: 'Equipment', icon: '🚜', color: '#37474F', bg: '#ECEFF1' },
  { id: 'irrigation', label: 'Irrigation', icon: '💧', color: '#00838F', bg: '#E0F7FA' },
  { id: 'transport', label: 'Transport', icon: '🚛', color: '#FF8F00', bg: '#FFF8E1' },
  { id: 'other', label: 'Other', icon: '📦', color: '#546E7A', bg: '#ECEFF1' },
];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export default function ExpenseTrackerScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const { getColors } = useApp();
  const colors = getColors();

  const [expenses, setExpenses] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [activeTab, setActiveTab] = useState<'list' | 'analytics'>('list');
  const [filterCategory, setFilterCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Add form state
  const [form, setForm] = useState({
    category: 'seeds',
    title: '',
    amount: '',
    notes: '',
    cropName: '',
  });
  const [saving, setSaving] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      const [expRes, sumRes] = await Promise.all([getExpenses(), getExpenseSummary()]);
      if (expRes?.success) setExpenses(expRes.data?.expenses || []);
      if (sumRes?.success) setSummary(sumRes.data);
    } catch (e) {
      console.log('Expense fetch error:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchData();
    }, [fetchData])
  );

  const handleAdd = async () => {
    if (!form.title.trim()) return Alert.alert('Error', 'Please enter an expense title');
    if (!form.amount || isNaN(Number(form.amount)) || Number(form.amount) <= 0) {
      return Alert.alert('Error', 'Please enter a valid amount');
    }
    setSaving(true);
    try {
      const res = await createExpense({
        category: form.category,
        title: form.title.trim(),
        amount: Number(form.amount),
        notes: form.notes.trim(),
        cropName: form.cropName.trim(),
      });
      if (res?.success) {
        if (res.data) {
          setExpenses((prev) => [res.data, ...prev]);
        }
        setShowAddModal(false);
        setForm({ category: 'seeds', title: '', amount: '', notes: '', cropName: '' });
        fetchData(); // refresh summary from server
      }
    } catch (e: any) {
      Alert.alert('Error', e.response?.data?.message || 'Failed to record expense');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (id: string) => {
    Alert.alert('Delete Expense', 'Are you sure you want to remove this expense record?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteExpense(id);
            setExpenses((prev) => prev.filter((e) => e._id !== id));
            fetchData();
          } catch {
            Alert.alert('Error', 'Could not delete expense record');
          }
        },
      },
    ]);
  };

  const filteredExpenses = useMemo(() => {
    return expenses.filter((item) => {
      const matchesCategory = filterCategory === 'all' || item.category === filterCategory;
      const matchesSearch =
        searchQuery.trim() === '' ||
        item.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.cropName?.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesCategory && matchesSearch;
    });
  }, [expenses, filterCategory, searchQuery]);

  const getCat = (id: string) => CATEGORIES.find((c) => c.id === id) || CATEGORIES[7];

  const formatCurrency = (v: number) => `₹${(v || 0).toLocaleString('en-IN')}`;

  const totalFilteredSpent = useMemo(() => {
    return filteredExpenses.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  }, [filteredExpenses]);

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
        <DynamicText style={[styles.loadingText, { color: colors.textSecondary }]}>
          Loading expense records...
        </DynamicText>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {/* Header */}
      <LinearGradient
        colors={[colors.primaryDark, colors.primary, colors.primaryLight]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.header, { paddingTop: insets.top + 10 }]}
      >
        <View style={styles.headerTopRow}>
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={24} color="#FFF" />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <DynamicText style={styles.headerTitle}>🌾 Farm Expense Tracker</DynamicText>
            <DynamicText style={styles.headerSubtitle}>Manage input costs & track profit</DynamicText>
          </View>
          <TouchableOpacity style={styles.addHeaderBtn} onPress={() => setShowAddModal(true)}>
            <Ionicons name="add" size={24} color="#FFF" />
          </TouchableOpacity>
        </View>

        {/* Hero Expense Badge */}
        <View style={styles.heroCard}>
          <View style={{ flex: 1 }}>
            <DynamicText style={styles.heroLabel}>Total Farm Expenditure</DynamicText>
            <Text style={styles.heroAmount}>{formatCurrency(summary?.totalYear || totalFilteredSpent)}</Text>
          </View>
          <View style={styles.heroBadgeRight}>
            <View style={styles.heroCountBadge}>
              <Ionicons name="receipt-outline" size={14} color="#FFF" />
              <Text style={styles.heroCountText}>{expenses.length} Records</Text>
            </View>
          </View>
        </View>
      </LinearGradient>

      {/* Main Tabs */}
      <View style={styles.tabContainer}>
        <View style={[styles.tabs, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <TouchableOpacity
            style={[
              styles.tab,
              activeTab === 'list' && { backgroundColor: colors.primary, shadowColor: colors.primary },
            ]}
            onPress={() => setActiveTab('list')}
          >
            <Ionicons
              name="list"
              size={16}
              color={activeTab === 'list' ? '#FFF' : colors.textSecondary}
            />
            <DynamicText
              style={[
                styles.tabText,
                { color: colors.textSecondary },
                activeTab === 'list' && { color: '#FFF', fontWeight: '800' },
              ]}
            >
              Transactions
            </DynamicText>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.tab,
              activeTab === 'analytics' && { backgroundColor: colors.primary, shadowColor: colors.primary },
            ]}
            onPress={() => setActiveTab('analytics')}
          >
            <Ionicons
              name="pie-chart"
              size={16}
              color={activeTab === 'analytics' ? '#FFF' : colors.textSecondary}
            />
            <DynamicText
              style={[
                styles.tabText,
                { color: colors.textSecondary },
                activeTab === 'analytics' && { color: '#FFF', fontWeight: '800' },
              ]}
            >
              Breakdown & Charts
            </DynamicText>
          </TouchableOpacity>
        </View>
      </View>

      {activeTab === 'list' ? (
        <>
          {/* Search Bar */}
          <View style={styles.searchSection}>
            <View style={[styles.searchBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Ionicons name="search" size={18} color={colors.textLight} />
              <TextInput
                style={[styles.searchInput, { color: colors.text }]}
                placeholder="Search by title or crop (e.g. Wheat)..."
                placeholderTextColor={colors.textLight}
                value={searchQuery}
                onChangeText={setSearchQuery}
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity onPress={() => setSearchQuery('')}>
                  <Ionicons name="close-circle" size={18} color={colors.textLight} />
                </TouchableOpacity>
              )}
            </View>
          </View>

          {/* Category Chips Scroll */}
          <View style={{ height: 48, marginBottom: 8 }}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: 16, gap: 8, alignItems: 'center' }}
            >
              <TouchableOpacity
                style={[
                  styles.filterChip,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                  filterCategory === 'all' && { backgroundColor: colors.primary, borderColor: colors.primary },
                ]}
                onPress={() => setFilterCategory('all')}
              >
                <DynamicText
                  style={[
                    styles.filterChipText,
                    { color: colors.textSecondary },
                    filterCategory === 'all' && { color: '#FFF' },
                  ]}
                >
                  All ({expenses.length})
                </DynamicText>
              </TouchableOpacity>

              {CATEGORIES.map((c) => {
                const count = expenses.filter((e) => e.category === c.id).length;
                const isSelected = filterCategory === c.id;
                return (
                  <TouchableOpacity
                    key={c.id}
                    style={[
                      styles.filterChip,
                      { backgroundColor: colors.surface, borderColor: colors.border },
                      isSelected && { backgroundColor: c.color, borderColor: c.color },
                    ]}
                    onPress={() => setFilterCategory(c.id)}
                  >
                    <Text style={{ fontSize: 14 }}>{c.icon}</Text>
                    <DynamicText
                      style={[
                        styles.filterChipText,
                        { color: colors.textSecondary },
                        isSelected && { color: '#FFF' },
                      ]}
                    >
                      {c.label} {count > 0 ? `(${count})` : ''}
                    </DynamicText>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          {/* Expense FlatList */}
          <FlatList
            data={filteredExpenses}
            keyExtractor={(item) => item._id || String(Math.random())}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => {
                  setRefreshing(true);
                  fetchData();
                }}
                tintColor={colors.primary}
                colors={[colors.primary]}
              />
            }
            contentContainerStyle={{ padding: 16, paddingBottom: 100 }}
            ListEmptyComponent={
              <View style={styles.empty}>
                <View style={[styles.emptyIconBg, { backgroundColor: colors.surfaceVariant }]}>
                  <Text style={{ fontSize: 44 }}>💸</Text>
                </View>
                <DynamicText style={[styles.emptyText, { color: colors.text }]}>No expenses found</DynamicText>
                <DynamicText style={[styles.emptySubtext, { color: colors.textSecondary }]}>
                  {searchQuery ? 'Try clearing your search query' : 'Tap the + button to log your farming expenses'}
                </DynamicText>
                <TouchableOpacity
                  style={[styles.addFirstBtn, { backgroundColor: colors.primary }]}
                  onPress={() => setShowAddModal(true)}
                >
                  <Ionicons name="add-circle-outline" size={18} color="#FFF" />
                  <DynamicText style={styles.addFirstBtnText}>Add New Expense</DynamicText>
                </TouchableOpacity>
              </View>
            }
            renderItem={({ item }) => {
              const c = getCat(item.category);
              const formattedDate = item.date
                ? new Date(item.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
                : 'Recent';

              return (
                <View
                  style={[
                    styles.expenseCard,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <View style={[styles.expenseIcon, { backgroundColor: c.bg }]}>
                    <Text style={{ fontSize: 24 }}>{c.icon}</Text>
                  </View>
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <DynamicText style={[styles.expenseTitle, { color: colors.text }]}>{item.title}</DynamicText>
                    <View style={styles.expenseMetaRow}>
                      <View style={[styles.categoryBadge, { backgroundColor: c.bg }]}>
                        <DynamicText style={[styles.categoryBadgeText, { color: c.color }]}>{c.label}</DynamicText>
                      </View>
                      <Text style={[styles.expenseDate, { color: colors.textLight }]}>• {formattedDate}</Text>
                    </View>
                    {item.cropName ? (
                      <View style={styles.cropTag}>
                        <Ionicons name="leaf-outline" size={12} color={colors.primary} />
                        <DynamicText style={[styles.cropTagText, { color: colors.primary }]}>{item.cropName}</DynamicText>
                      </View>
                    ) : null}
                    {item.notes ? (
                      <DynamicText style={[styles.expenseNotes, { color: colors.textSecondary }]} numberOfLines={1}>
                        💬 {item.notes}
                      </DynamicText>
                    ) : null}
                  </View>

                  <View style={{ alignItems: 'flex-end', justifyContent: 'space-between' }}>
                    <Text style={[styles.expenseAmount, { color: c.color }]}>
                      -₹{Number(item.amount).toLocaleString('en-IN')}
                    </Text>
                    <TouchableOpacity
                      onPress={() => handleDelete(item._id)}
                      style={styles.deleteTouch}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <Ionicons name="trash-outline" size={18} color={Colors.error} />
                    </TouchableOpacity>
                  </View>
                </View>
              );
            }}
          />
        </>
      ) : (
        /* Analytics Tab */
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 100 }}>
          {/* Monthly Trend */}
          <View style={[styles.chartCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.chartHeader}>
              <View>
                <DynamicText style={[styles.chartTitle, { color: colors.text }]}>
                  Monthly Breakdown ({new Date().getFullYear()})
                </DynamicText>
                <DynamicText style={[styles.chartSub, { color: colors.textSecondary }]}>
                  Seasonal farming expenditure distribution
                </DynamicText>
              </View>
              <View style={[styles.chartBadge, { backgroundColor: colors.surfaceVariant }]}>
                <Ionicons name="bar-chart-outline" size={16} color={colors.primary} />
              </View>
            </View>

            {(summary?.monthly || []).map((m: any, i: number) => {
              const maxVal = Math.max(...(summary?.monthly || []).map((x: any) => x.total), 1);
              const barWidth = Math.min(100, Math.max(5, (m.total / maxVal) * 100));
              const isCurrentMonth = new Date().getMonth() === i;

              return (
                <View key={i} style={styles.barRow}>
                  <DynamicText
                    style={[
                      styles.barLabel,
                      { color: isCurrentMonth ? colors.primary : colors.textSecondary },
                      isCurrentMonth && { fontWeight: '800' },
                    ]}
                  >
                    {MONTHS[i]}
                  </DynamicText>
                  <View style={[styles.barTrack, { backgroundColor: colors.surfaceVariant }]}>
                    <LinearGradient
                      colors={isCurrentMonth ? [colors.primary, colors.primaryLight] : [cForVal(m.total), cForVal(m.total) + 'BB']}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                      style={[styles.barFill, { width: `${barWidth}%` }]}
                    />
                  </View>
                  <Text
                    style={[
                      styles.barAmount,
                      { color: isCurrentMonth ? colors.primary : colors.text },
                      isCurrentMonth && { fontWeight: '800' },
                    ]}
                  >
                    {m.total > 0 ? `₹${(m.total / 1000).toFixed(1)}k` : '₹0'}
                  </Text>
                </View>
              );
            })}
          </View>

          {/* Category Share Breakdown */}
          <View style={[styles.chartCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <DynamicText style={[styles.chartTitle, { color: colors.text }]}>Category Share</DynamicText>
            <DynamicText style={[styles.chartSub, { color: colors.textSecondary, marginBottom: 16 }]}>
              Where your farming budget is allocated
            </DynamicText>

            {(summary?.byCategory ? Object.entries(summary.byCategory) : []).map(([cat, amt]: any) => {
              const c = getCat(cat);
              const total = summary?.totalYear || 1;
              const pct = Math.round(((Number(amt) || 0) / total) * 100);

              return (
                <View key={cat} style={styles.catRow}>
                  <View style={[styles.catIconCircle, { backgroundColor: c.bg }]}>
                    <Text style={{ fontSize: 16 }}>{c.icon}</Text>
                  </View>
                  <View style={{ flex: 1, marginHorizontal: 10 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                      <DynamicText style={[styles.catLabel, { color: colors.text }]}>{c.label}</DynamicText>
                      <Text style={[styles.catAmt, { color: colors.text }]}>{formatCurrency(amt)}</Text>
                    </View>
                    <View style={[styles.catBarTrack, { backgroundColor: colors.surfaceVariant }]}>
                      <View style={[styles.catBarFill, { width: `${Math.max(4, pct)}%`, backgroundColor: c.color }]} />
                    </View>
                  </View>
                  <View style={[styles.catPctBadge, { backgroundColor: c.bg }]}>
                    <Text style={[styles.catPctText, { color: c.color }]}>{pct}%</Text>
                  </View>
                </View>
              );
            })}
          </View>
        </ScrollView>
      )}

      {/* Floating Add FAB */}
      {activeTab === 'list' && (
        <TouchableOpacity
          style={[styles.fab, { backgroundColor: colors.primary }]}
          onPress={() => setShowAddModal(true)}
          activeOpacity={0.85}
        >
          <Ionicons name="add" size={28} color="#FFF" />
        </TouchableOpacity>
      )}

      {/* Add Expense Modal */}
      <Modal visible={showAddModal} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setShowAddModal(false)}>
        <View style={[styles.modal, { backgroundColor: colors.background, paddingTop: insets.top + 16 }]}>
          <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
            <View>
              <DynamicText style={[styles.modalTitle, { color: colors.text }]}>Record New Expense</DynamicText>
              <DynamicText style={[styles.modalSub, { color: colors.textSecondary }]}>Keep your farming finances accurate</DynamicText>
            </View>
            <TouchableOpacity style={styles.closeBtn} onPress={() => setShowAddModal(false)}>
              <Ionicons name="close" size={22} color={colors.text} />
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
            {/* Category Selector Grid */}
            <DynamicText style={[styles.label, { color: colors.text }]}>Category *</DynamicText>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 18 }}>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {CATEGORIES.map((c) => {
                  const isSelected = form.category === c.id;
                  return (
                    <TouchableOpacity
                      key={c.id}
                      style={[
                        styles.catChipSelect,
                        { backgroundColor: colors.surface, borderColor: colors.border },
                        isSelected && { backgroundColor: c.color, borderColor: c.color },
                      ]}
                      onPress={() => setForm((p) => ({ ...p, category: c.id }))}
                    >
                      <Text style={{ fontSize: 20 }}>{c.icon}</Text>
                      <DynamicText
                        style={[
                          styles.catChipSelectText,
                          { color: colors.textSecondary },
                          isSelected && { color: '#FFF' },
                        ]}
                      >
                        {c.label}
                      </DynamicText>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>

            <DynamicText style={[styles.label, { color: colors.text }]}>Expense Title *</DynamicText>
            <TextInput
              style={[styles.input, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text }]}
              placeholder="e.g. Urea Fertilizer 50kg, Hired 4 Workers"
              placeholderTextColor={colors.textLight}
              value={form.title}
              onChangeText={(t) => setForm((p) => ({ ...p, title: t }))}
            />

            <DynamicText style={[styles.label, { color: colors.text }]}>Amount (₹) *</DynamicText>
            <TextInput
              style={[styles.input, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text }]}
              placeholder="0.00"
              placeholderTextColor={colors.textLight}
              keyboardType="numeric"
              value={form.amount}
              onChangeText={(t) => setForm((p) => ({ ...p, amount: t }))}
            />

            <DynamicText style={[styles.label, { color: colors.text }]}>Crop Name (Optional)</DynamicText>
            <TextInput
              style={[styles.input, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text }]}
              placeholder="e.g. Wheat, Cotton, Mustard"
              placeholderTextColor={colors.textLight}
              value={form.cropName}
              onChangeText={(t) => setForm((p) => ({ ...p, cropName: t }))}
            />

            <DynamicText style={[styles.label, { color: colors.text }]}>Notes (Optional)</DynamicText>
            <TextInput
              style={[
                styles.input,
                { height: 80, textAlignVertical: 'top', backgroundColor: colors.surface, borderColor: colors.border, color: colors.text },
              ]}
              placeholder="Vendor details, receipt notes, payment method..."
              placeholderTextColor={colors.textLight}
              multiline
              value={form.notes}
              onChangeText={(t) => setForm((p) => ({ ...p, notes: t }))}
            />

            <TouchableOpacity
              style={[styles.submitBtn, { backgroundColor: colors.primary }, saving && { opacity: 0.7 }]}
              onPress={handleAdd}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <>
                  <Ionicons name="checkmark-circle-outline" size={20} color="#FFF" />
                  <DynamicText style={styles.submitBtnText}>Save Expense</DynamicText>
                </>
              )}
            </TouchableOpacity>
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

function cForVal(val: number) {
  if (val > 50000) return '#1565C0';
  if (val > 20000) return '#2E7D32';
  return '#FF8F00';
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { fontSize: 14, marginTop: 12, fontWeight: '600' },
  header: {
    paddingHorizontal: 16,
    paddingBottom: 20,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    ...Shadows.md,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
  },
  backBtn: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: 22, fontWeight: '900', color: '#FFF' },
  headerSubtitle: { fontSize: 13, color: 'rgba(255,255,255,0.85)', fontWeight: '500' },
  addHeaderBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.25)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  heroCard: {
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderRadius: 18,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
  },
  heroLabel: { fontSize: 12, color: 'rgba(255,255,255,0.85)', fontWeight: '600' },
  heroAmount: { fontSize: 26, fontWeight: '900', color: '#FFF', marginTop: 4 },
  heroBadgeRight: { alignItems: 'flex-end' },
  heroCountBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(0,0,0,0.2)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  heroCountText: { color: '#FFF', fontSize: 12, fontWeight: '700' },
  tabContainer: {
    paddingHorizontal: 16,
    marginTop: 12,
    marginBottom: 8,
  },
  tabs: {
    flexDirection: 'row',
    borderRadius: 14,
    padding: 4,
    borderWidth: 1,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
  },
  tabText: { fontSize: 13, fontWeight: '700' },
  searchSection: {
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    gap: 8,
  },
  searchInput: { flex: 1, fontSize: 14 },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  filterChipText: { fontSize: 12, fontWeight: '700' },
  expenseCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    ...Shadows.sm,
  },
  expenseIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  expenseTitle: { fontSize: 15, fontWeight: '800' },
  expenseMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  categoryBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  categoryBadgeText: { fontSize: 11, fontWeight: '800' },
  expenseDate: { fontSize: 11 },
  cropTag: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  cropTagText: { fontSize: 11, fontWeight: '700' },
  expenseNotes: { fontSize: 11, marginTop: 4, fontStyle: 'italic' },
  expenseAmount: { fontSize: 16, fontWeight: '900' },
  deleteTouch: { padding: 4, marginTop: 4 },
  empty: { alignItems: 'center', paddingTop: 40, gap: 10 },
  emptyIconBg: { width: 80, height: 80, borderRadius: 40, justifyContent: 'center', alignItems: 'center' },
  emptyText: { fontSize: 18, fontWeight: '800' },
  emptySubtext: { fontSize: 13, textAlign: 'center', maxWidth: 260 },
  addFirstBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 14,
    marginTop: 10,
    ...Shadows.md,
  },
  addFirstBtnText: { color: '#FFF', fontWeight: '800', fontSize: 14 },
  chartCard: { borderRadius: 20, padding: 18, marginBottom: 16, borderWidth: 1, ...Shadows.sm },
  chartHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 },
  chartTitle: { fontSize: 16, fontWeight: '800' },
  chartSub: { fontSize: 12, marginTop: 2 },
  chartBadge: { width: 36, height: 36, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  barRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  barLabel: { width: 36, fontSize: 12, fontWeight: '600' },
  barTrack: { flex: 1, height: 10, borderRadius: 5, marginHorizontal: 8, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 5 },
  barAmount: { width: 54, fontSize: 12, textAlign: 'right' },
  catRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
  catIconCircle: { width: 36, height: 36, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  catLabel: { fontSize: 13, fontWeight: '700' },
  catAmt: { fontSize: 13, fontWeight: '800' },
  catBarTrack: { height: 6, borderRadius: 3, overflow: 'hidden', marginTop: 4 },
  catBarFill: { height: '100%', borderRadius: 3 },
  catPctBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  catPctText: { fontSize: 11, fontWeight: '800' },
  fab: {
    position: 'absolute',
    bottom: 24,
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    ...Shadows.lg,
  },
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
  closeBtn: { width: 36, height: 36, borderRadius: 18, justifyContent: 'center', alignItems: 'center' },
  label: { fontSize: 14, fontWeight: '800', marginBottom: 8, marginTop: 6 },
  input: {
    borderRadius: 14,
    padding: 14,
    fontSize: 15,
    borderWidth: 1,
    marginBottom: 16,
  },
  catChipSelect: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  catChipSelectText: { fontSize: 13, fontWeight: '700' },
  submitBtn: {
    height: 54,
    borderRadius: 16,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
    ...Shadows.md,
  },
  submitBtnText: { color: '#FFF', fontSize: 16, fontWeight: '800' },
});
