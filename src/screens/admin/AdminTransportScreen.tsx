import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Modal,
  TextInput,
  Switch,
  FlatList,
  Dimensions,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Colors, Shadows, Spacing, BorderRadius, FontSize } from '../../constants/theme';
import api, {
  getTransports,
  createTransport,
  updateTransport,
  deleteTransport,
} from '../../services/api';
import { useApp } from '../../store/AppContext';
import { DynamicText } from '../../components/shared/DynamicText';
import { ScreenWrapper } from '../../components/shared/ScreenWrapper';
import { PaginationControls } from '../../components/shared/PaginationControls';

export default function AdminTransportScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const { state, getColors } = useApp();
  const colors = getColors();
  const [transports, setTransports] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingTransport, setEditingTransport] = useState<any>(null);
  const [formData, setFormData] = useState({
    name: '',
    type: 'other',
    contactNumber: '',
    email: '',
    baseRate: '',
    ratePerKm: '',
    isActive: true,
  });
  const [activeTab, setActiveTab] = useState<'system' | 'logistics'>('system');
  const [pendingTrucks, setPendingTrucks] = useState<any[]>([]);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [total, setTotal] = useState(0);

  const loadData = async (p = page, l = limit) => {
    try {
      setLoading(true);
      if (activeTab === 'system') {
        const res = await getTransports({ page: p, limit: l });
        if (res.success) {
          setTransports(Array.isArray(res.data) ? res.data : res.data.transports || []);
          setTotal(res.pagination?.total || 0);
          setPage(p);
        }
      } else {
        const res = await api.getPendingTrucks({ page: p, limit: l });
        if (res.success) {
          setPendingTrucks(res.data.trucks || []);
          setTotal(res.pagination?.total || 0);
          setPage(p);
        }
      }
    } catch (err) {
      Alert.alert('Error', 'Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData(1, limit);
  }, [activeTab, limit]);

  const handleApproveTruck = (id: string, action: 'approve' | 'reject') => {
    Alert.alert(
      action === 'approve' ? 'Approve Vehicle' : 'Reject Vehicle',
      `Are you sure you want to ${action} this vehicle registration?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm',
          style: action === 'approve' ? 'default' : 'destructive',
          onPress: async () => {
            try {
              setLoading(true);
              const res = await api.approveTruck(id, action);
              if (res.success) {
                Alert.alert('Success', `Vehicle ${action}d`);
                loadData();
              }
            } catch (err) {
              Alert.alert('Error', 'Update failed');
            } finally {
              setLoading(false);
            }
          },
        },
      ]
    );
  };

  const handleSave = async () => {
    if (!formData.name) {
      Alert.alert('Required', 'Name is mandatory');
      return;
    }
    setLoading(true);
    try {
      const payload = { ...formData, baseRate: parseFloat(formData.baseRate) || 0, ratePerKm: parseFloat(formData.ratePerKm) || 0 };
      const res = editingTransport ? await updateTransport(editingTransport._id, payload) : await createTransport(payload);
      if (res.success) {
        Alert.alert('Success', 'Transport saved');
        setModalVisible(false);
        loadData();
      }
    } catch (err) {
      Alert.alert('Error', 'Save failed');
    } finally {
      setLoading(false);
    }
  };

  const renderSystemItem = ({ item }: { item: any }) => (
    <View style={[styles.partnerCard, { backgroundColor: colors.surface }]}>
      <View style={styles.cardMain}>
        <View style={[styles.iconBox, { backgroundColor: colors.primary + '10' }]}>
          <Ionicons name="bus-outline" size={24} color={colors.primary} />
        </View>
        <View style={{ flex: 1, marginLeft: 15 }}>
          <DynamicText style={[styles.partnerName, { color: colors.text }]}>{item.name}</DynamicText>
          <DynamicText style={[styles.partnerMeta, { color: colors.textSecondary }]}>{item.type?.toUpperCase()} • ₹{item.baseRate} Base</DynamicText>
        </View>
        <View style={[styles.statusTag, { backgroundColor: item.isActive ? '#E8F5E9' : '#FFF5F5' }]}>
           <DynamicText style={[styles.statusTagText, { color: item.isActive ? '#2E7D32' : '#E53E3E' }]}>{item.isActive ? 'ACTIVE' : 'INACTIVE'}</DynamicText>
        </View>
      </View>
      <View style={styles.actionGrid}>
        <TouchableOpacity style={styles.miniAction} onPress={() => { setEditingTransport(item); setFormData({ ...item, baseRate: String(item.baseRate), ratePerKm: String(item.ratePerKm) }); setModalVisible(true); }}>
          <Ionicons name="create-outline" size={18} color={colors.primary} />
          <DynamicText style={[styles.miniActionText, { color: colors.textSecondary }]}>Edit</DynamicText>
        </TouchableOpacity>
        <TouchableOpacity style={styles.miniAction} onPress={() => Alert.alert('Delete', 'Are you sure?', [{text: 'Cancel'}, {text: 'Delete', style:'destructive', onPress: async () => { await deleteTransport(item._id); loadData(); }}])}>
          <Ionicons name="trash-outline" size={18} color={colors.error} />
          <DynamicText style={[styles.miniActionText, { color: colors.textSecondary }]}>Remove</DynamicText>
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderLogisticsItem = ({ item }: { item: any }) => (
    <View style={[styles.partnerCard, { backgroundColor: colors.surface }]}>
      <View style={styles.cardMain}>
        <View style={[styles.iconBox, { backgroundColor: '#FFF3E0' }]}>
          <Ionicons name="car-sport" size={24} color="#E65100" />
        </View>
        <View style={{ flex: 1, marginLeft: 15 }}>
          <DynamicText style={[styles.partnerName, { color: colors.text }]}>{item.plateNumber}</DynamicText>
          <DynamicText style={[styles.partnerMeta, { color: colors.textSecondary }]}>{item.vehicleType} • {item.capacityKg}kg</DynamicText>
        </View>
        <View style={[styles.statusTag, { backgroundColor: '#FFF3E0' }]}>
           <DynamicText style={[styles.statusTagText, { color: '#E65100' }]}>PENDING</DynamicText>
        </View>
      </View>
      <View style={styles.driverBar}>
        <Ionicons name="person-circle-outline" size={16} color={colors.textLight} />
        <DynamicText style={[styles.driverName, { color: colors.textSecondary }]}>{item.driverName} • {item.driverPhone}</DynamicText>
      </View>
      <View style={styles.approvalGrid}>
        <TouchableOpacity style={[styles.approvalBtn, { borderColor: colors.error }]} onPress={() => handleApproveTruck(item._id, 'reject')}>
          <DynamicText style={{ color: colors.error, fontWeight: '800' }}>Decline</DynamicText>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.approvalBtn, styles.approveMain, { backgroundColor: colors.primary }]} onPress={() => handleApproveTruck(item._id, 'approve')}>
          <DynamicText style={{ color: '#FFF', fontWeight: '900' }}>Approve Registration</DynamicText>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <ScreenWrapper backgroundColor={colors.background} headerTransparent scrollable={false}>
      <StatusBar barStyle="light-content" />
      <LinearGradient colors={['#1565C0', '#0D47A1']} style={[styles.topBar, { paddingTop: insets.top + 10 }]}>
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={24} color="#FFF" />
          </TouchableOpacity>
          <DynamicText style={styles.headerTitle}>Fleet Control</DynamicText>
          <TouchableOpacity onPress={() => activeTab === 'system' ? setModalVisible(true) : null} style={styles.addBtn}>
            <Ionicons name={activeTab === 'system' ? "add" : "refresh"} size={26} color="#FFF" />
          </TouchableOpacity>
        </View>

        <View style={styles.tabGrid}>
          {(['system', 'logistics'] as const).map(tab => (
            <TouchableOpacity key={tab} onPress={() => setActiveTab(tab)} style={[styles.tabItem, activeTab === tab && styles.tabActive]}>
              <DynamicText style={[styles.tabLabel, activeTab === tab && styles.tabLabelActive]}>
                {tab === 'system' ? 'INTEGRATIONS' : 'LOGISTICS FLEET'}
              </DynamicText>
            </TouchableOpacity>
          ))}
        </View>
      </LinearGradient>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color="#1565C0" />
        </View>
      ) : (
        <FlatList
          data={activeTab === 'system' ? transports : pendingTrucks}
          renderItem={activeTab === 'system' ? renderSystemItem : renderLogisticsItem}
          keyExtractor={item => item._id}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Ionicons name="bus-outline" size={80} color={colors.border} />
              <DynamicText style={[styles.emptyTitle, { color: colors.textSecondary }]}>Queue Empty</DynamicText>
              <DynamicText style={{ color: colors.textLight }}>No items found in this category.</DynamicText>
            </View>
          }
          ListFooterComponent={
            <View style={{ paddingBottom: 40 }}>
              <PaginationControls
                currentPage={page}
                totalItems={total}
                limit={limit}
                onPageChange={(p) => loadData(p)}
                onLimitChange={(l) => setLimit(l)}
              />
            </View>
          }
        />
      )}

      <Modal visible={modalVisible} animationType="slide">
        <View style={[styles.modalBody, { backgroundColor: colors.background, paddingTop: insets.top }]}>
          <View style={styles.modalHeader}>
             <TouchableOpacity onPress={() => setModalVisible(false)}><Ionicons name="close" size={24} color={colors.text} /></TouchableOpacity>
             <DynamicText style={[styles.modalTitle, { color: colors.text }]}>{editingTransport ? 'Edit Provider' : 'Add Integration'}</DynamicText>
             <TouchableOpacity onPress={handleSave} style={[styles.saveFab, { backgroundColor: colors.primary }]}><Ionicons name="checkmark" size={24} color="#FFF" /></TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={{ padding: 25 }}>
            <DynamicText style={[styles.fieldLabel, { color: colors.textSecondary }]}>PROVIDER NAME</DynamicText>
            <TextInput style={[styles.modalInput, { backgroundColor: colors.surface, color: colors.text }]} value={formData.name} onChangeText={v => setFormData(p => ({...p, name: v}))} placeholder="Porter, Dunzo, etc." />
            
            <View style={{ flexDirection: 'row', gap: 15 }}>
              <View style={{ flex: 1 }}>
                <DynamicText style={[styles.fieldLabel, { color: colors.textSecondary }]}>BASE RATE (₹)</DynamicText>
                <TextInput style={[styles.modalInput, { backgroundColor: colors.surface, color: colors.text }]} keyboardType="numeric" value={formData.baseRate} onChangeText={v => setFormData(p => ({...p, baseRate: v}))} placeholder="0.0" />
              </View>
              <View style={{ flex: 1 }}>
                <DynamicText style={[styles.fieldLabel, { color: colors.textSecondary }]}>PER KM (₹)</DynamicText>
                <TextInput style={[styles.modalInput, { backgroundColor: colors.surface, color: colors.text }]} keyboardType="numeric" value={formData.ratePerKm} onChangeText={v => setFormData(p => ({...p, ratePerKm: v}))} placeholder="0.0" />
              </View>
            </View>

            <DynamicText style={[styles.fieldLabel, { color: colors.textSecondary }]}>SUPPORT CONTACT</DynamicText>
            <TextInput style={[styles.modalInput, { backgroundColor: colors.surface, color: colors.text }]} keyboardType="phone-pad" value={formData.contactNumber} onChangeText={v => setFormData(p => ({...p, contactNumber: v}))} placeholder="+91 ..." />
          </ScrollView>
        </View>
      </Modal>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  topBar: { paddingHorizontal: 20, paddingBottom: 25, borderBottomLeftRadius: 35, borderBottomRightRadius: 35, ...Shadows.lg },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  backBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.2)', justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: 22, fontWeight: '900', color: '#FFF' },
  addBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.3)', justifyContent: 'center', alignItems: 'center' },

  tabGrid: { flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 15, padding: 4 },
  tabItem: { flex: 1, paddingVertical: 12, alignItems: 'center', borderRadius: 12 },
  tabActive: { backgroundColor: '#FFF' },
  tabLabel: { fontSize: 11, fontWeight: '900', color: 'rgba(255,255,255,0.6)' },
  tabLabelActive: { color: '#0D47A1' },

  listContent: { padding: 20, paddingBottom: 100 },
  partnerCard: { borderRadius: 24, padding: 20, marginBottom: 15, ...Shadows.sm },
  cardMain: { flexDirection: 'row', alignItems: 'center' },
  iconBox: { width: 54, height: 54, borderRadius: 18, justifyContent: 'center', alignItems: 'center' },
  partnerName: { fontSize: 18, fontWeight: '900' },
  partnerMeta: { fontSize: 13, fontWeight: '700', marginTop: 2 },
  statusTag: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  statusTagText: { fontSize: 10, fontWeight: '900' },

  actionGrid: { flexDirection: 'row', gap: 20, marginTop: 15, borderTopWidth: 1, borderTopColor: 'rgba(0,0,0,0.03)', paddingTop: 15 },
  miniAction: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  miniActionText: { fontSize: 13, fontWeight: '800' },

  driverBar: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 15, backgroundColor: 'rgba(0,0,0,0.02)', padding: 10, borderRadius: 10 },
  driverName: { fontSize: 12, fontWeight: '700' },
  approvalGrid: { flexDirection: 'row', gap: 12, marginTop: 15 },
  approvalBtn: { flex: 1, height: 48, borderRadius: 12, justifyContent: 'center', alignItems: 'center', borderWidth: 1.5 },
  approveMain: { flex: 2, borderWidth: 0, ...Shadows.sm },

  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyState: { flex: 1, justifyContent: 'center', alignItems: 'center', marginTop: 100 },
  emptyTitle: { fontSize: 20, fontWeight: '900', marginTop: 20 },

  modalBody: { flex: 1 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 15, borderBottomWidth: 1, borderBottomColor: '#EEE' },
  modalTitle: { fontSize: 18, fontWeight: '900' },
  saveFab: { width: 48, height: 48, borderRadius: 24, justifyContent: 'center', alignItems: 'center' },
  fieldLabel: { fontSize: 11, fontWeight: '900', letterSpacing: 1, marginBottom: 10, marginTop: 20 },
  modalInput: { borderRadius: 15, padding: 18, fontSize: 16, fontWeight: '700' },
});
