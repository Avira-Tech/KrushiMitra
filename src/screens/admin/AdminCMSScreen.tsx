import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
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
import { PaginationControls } from '../../components/shared/PaginationControls';

export default function AdminCMSScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const { state, getColors } = useApp();
  const colors = getColors();
  const [activeTab, setActiveTab] = useState<'schemes' | 'help'>('schemes');
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any[]>([]);
  const [editingItem, setEditingItem] = useState<any>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [total, setTotal] = useState(0);

  const fetchData = async (p = page, l = limit) => {
    setLoading(true);
    try {
      const endpoint = activeTab === 'schemes' ? '/cms/schemes' : '/cms/articles';
      const res = await api.client.get(endpoint, { params: { page: p, limit: l } });
      if (res.data.success) {
        setData(res.data.data);
        setTotal(res.data.pagination?.total || 0);
        setPage(p);
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to load content');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData(1, limit);
  }, [activeTab, limit]);

  const handleSave = async (formData: any) => {
    try {
      const endpoint = activeTab === 'schemes' ? '/admin/cms/schemes' : '/admin/cms/articles';
      const method = editingItem?._id ? 'patch' : 'post';
      const url = editingItem?._id ? `${endpoint}/${editingItem._id}` : endpoint;

      const res = await api.client[method](url, formData);
      if (res.data.success) {
        Alert.alert('Success', 'Content published');
        setModalVisible(false);
        setEditingItem(null);
        fetchData();
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to save content');
    }
  };

  const handleDelete = (id: string) => {
    Alert.alert('Delete Content', 'This action cannot be undone.', [
      { text: 'Cancel' },
      {
        text: 'Delete Permanently',
        style: 'destructive',
        onPress: async () => {
          try {
            const endpoint = activeTab === 'schemes' ? '/admin/cms/schemes' : '/admin/cms/articles';
            await api.client.delete(`${endpoint}/${id}`);
            fetchData();
          } catch (error) {
            Alert.alert('Error', 'Delete failed');
          }
        },
      },
    ]);
  };

  const renderItem = ({ item }: { item: any }) => (
    <View style={[styles.cmsCard, { backgroundColor: colors.surface }]}>
      <View style={styles.cardTop}>
        <View style={styles.iconCircle}>
          <DynamicText style={{ fontSize: 24 }}>{item.icon || (activeTab === 'schemes' ? '🌾' : '📄')}</DynamicText>
        </View>
        <View style={{ flex: 1, marginLeft: 15 }}>
          <DynamicText style={[styles.cardName, { color: colors.text }]}>{item.name || item.title}</DynamicText>
          <DynamicText style={[styles.cardTag, { color: colors.textSecondary }]}>{item.benefit || item.category || 'System Content'}</DynamicText>
        </View>
        <View style={styles.actionColumn}>
          <TouchableOpacity 
            onPress={() => { setEditingItem(item); setModalVisible(true); }}
            style={styles.miniBtn}
          >
            <Ionicons name="create-outline" size={20} color={colors.primary} />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => handleDelete(item._id)} style={styles.miniBtn}>
            <Ionicons name="trash-outline" size={20} color={colors.error} />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );

  return (
    <ScreenWrapper backgroundColor={colors.background} headerTransparent scrollable={false}>
      <StatusBar barStyle="light-content" />
      <LinearGradient colors={['#455A64', '#263238']} style={[styles.topBar, { paddingTop: insets.top + 10 }]}>
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={24} color="#FFF" />
          </TouchableOpacity>
          <DynamicText style={styles.headerTitle}>CMS Engine</DynamicText>
          <TouchableOpacity 
            style={styles.addCircle} 
            onPress={() => { setEditingItem(null); setModalVisible(true); }}
          >
            <Ionicons name="add" size={28} color="#FFF" />
          </TouchableOpacity>
        </View>

        <View style={styles.tabSwitcher}>
          {(['schemes', 'help'] as const).map(tab => (
            <TouchableOpacity 
              key={tab} 
              onPress={() => setActiveTab(tab)}
              style={[styles.tabBtn, activeTab === tab && styles.tabBtnActive]}
            >
              <DynamicText style={[styles.tabLabel, activeTab === tab && styles.tabLabelActive]}>
                {tab === 'schemes' ? 'AGRI SCHEMES' : 'HELP CENTER'}
              </DynamicText>
            </TouchableOpacity>
          ))}
        </View>
      </LinearGradient>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color="#455A64" />
        </View>
      ) : (
        <FlatList
          data={data}
          keyExtractor={item => item._id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          ListFooterComponent={
            <PaginationControls
              currentPage={page}
              totalItems={total}
              limit={limit}
              onPageChange={(p) => fetchData(p)}
              onLimitChange={(l) => setLimit(l)}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Ionicons name="layers-outline" size={80} color={colors.border} />
              <DynamicText style={[styles.emptyTitle, { color: colors.textSecondary }]}>Repository Empty</DynamicText>
              <DynamicText style={{ color: colors.textLight }}>No content has been published yet.</DynamicText>
            </View>
          }
        />
      )}

      <Modal visible={modalVisible} animationType="slide">
        <View style={[styles.modalBody, { backgroundColor: colors.background, paddingTop: insets.top }]}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setModalVisible(false)} style={styles.closeBtn}>
              <Ionicons name="close" size={24} color={colors.text} />
            </TouchableOpacity>
            <DynamicText style={[styles.modalTitle, { color: colors.text }]}>{editingItem ? 'Edit Asset' : 'New Asset'}</DynamicText>
            <TouchableOpacity 
              onPress={() => handleSave(editingItem)} 
              style={[styles.saveFab, { backgroundColor: colors.primary }]}
            >
              <Ionicons name="checkmark" size={24} color="#FFF" />
            </TouchableOpacity>
          </View>
          
          <ScrollView contentContainerStyle={{ padding: 25 }}>
            <DynamicText style={[styles.fieldLabel, { color: colors.textSecondary }]}>TITLE / NAME</DynamicText>
            <TextInput
              style={[styles.modalInput, { backgroundColor: colors.surface, color: colors.text }]}
              defaultValue={editingItem?.name || editingItem?.title}
              placeholder="e.g. PM-Kisan Scheme"
              onChangeText={v => setEditingItem((p: any) => ({...p, [activeTab === 'schemes' ? 'name' : 'title']: v}))}
            />

            <DynamicText style={[styles.fieldLabel, { color: colors.textSecondary }]}>CONTENT / DESCRIPTION</DynamicText>
            <TextInput
              style={[styles.modalInput, { backgroundColor: colors.surface, color: colors.text, height: 150, textAlignVertical: 'top' }]}
              multiline
              defaultValue={editingItem?.description || editingItem?.content}
              placeholder="Detailed explanation..."
              onChangeText={v => setEditingItem((p: any) => ({...p, [activeTab === 'schemes' ? 'description' : 'content']: v}))}
            />

            {activeTab === 'schemes' ? (
              <>
                <View style={{ flexDirection: 'row', gap: 15 }}>
                  <View style={{ flex: 1 }}>
                    <DynamicText style={[styles.fieldLabel, { color: colors.textSecondary }]}>BENEFIT</DynamicText>
                    <TextInput
                      style={[styles.modalInput, { backgroundColor: colors.surface, color: colors.text }]}
                      defaultValue={editingItem?.benefit}
                      placeholder="₹6000/yr"
                      onChangeText={v => setEditingItem((p: any) => ({...p, benefit: v}))}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <DynamicText style={[styles.fieldLabel, { color: colors.textSecondary }]}>ICON</DynamicText>
                    <TextInput
                      style={[styles.modalInput, { backgroundColor: colors.surface, color: colors.text }]}
                      defaultValue={editingItem?.icon}
                      placeholder="🌾"
                      onChangeText={v => setEditingItem((p: any) => ({...p, icon: v}))}
                    />
                  </View>
                </View>
                <DynamicText style={[styles.fieldLabel, { color: colors.textSecondary }]}>OFFICIAL LINK</DynamicText>
                <TextInput
                  style={[styles.modalInput, { backgroundColor: colors.surface, color: colors.text }]}
                  defaultValue={editingItem?.link}
                  placeholder="https://..."
                  onChangeText={v => setEditingItem((p: any) => ({...p, link: v}))}
                />
              </>
            ) : (
              <View style={{ flexDirection: 'row', gap: 15 }}>
                <View style={{ flex: 1 }}>
                  <DynamicText style={[styles.fieldLabel, { color: colors.textSecondary }]}>CATEGORY</DynamicText>
                  <TextInput
                    style={[styles.modalInput, { backgroundColor: colors.surface, color: colors.text }]}
                    defaultValue={editingItem?.category}
                    placeholder="General"
                    onChangeText={v => setEditingItem((p: any) => ({...p, category: v}))}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <DynamicText style={[styles.fieldLabel, { color: colors.textSecondary }]}>PRIORITY</DynamicText>
                  <TextInput
                    style={[styles.modalInput, { backgroundColor: colors.surface, color: colors.text }]}
                    defaultValue={String(editingItem?.priority || 0)}
                    keyboardType="numeric"
                    onChangeText={v => setEditingItem((p: any) => ({...p, priority: parseInt(v) || 0}))}
                  />
                </View>
              </View>
            )}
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
  addCircle: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.3)', justifyContent: 'center', alignItems: 'center' },

  tabSwitcher: { flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 15, padding: 4 },
  tabBtn: { flex: 1, paddingVertical: 12, alignItems: 'center', borderRadius: 12 },
  tabBtnActive: { backgroundColor: '#FFF' },
  tabLabel: { fontSize: 11, fontWeight: '900', color: 'rgba(255,255,255,0.6)' },
  tabLabelActive: { color: '#263238' },

  listContent: { padding: 20, paddingBottom: 100 },
  cmsCard: { borderRadius: 24, padding: 18, marginBottom: 15, ...Shadows.sm },
  cardTop: { flexDirection: 'row', alignItems: 'center' },
  iconCircle: { width: 50, height: 50, borderRadius: 15, backgroundColor: 'rgba(0,0,0,0.03)', justifyContent: 'center', alignItems: 'center' },
  cardName: { fontSize: 17, fontWeight: '900' },
  cardTag: { fontSize: 13, fontWeight: '700', marginTop: 2 },
  actionColumn: { gap: 10 },
  miniBtn: { width: 36, height: 36, borderRadius: 18, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.03)' },

  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyState: { flex: 1, justifyContent: 'center', alignItems: 'center', marginTop: 100 },
  emptyTitle: { fontSize: 20, fontWeight: '900', marginTop: 20 },

  modalBody: { flex: 1 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 15, borderBottomWidth: 1, borderBottomColor: '#EEE' },
  closeBtn: { padding: 10 },
  modalTitle: { fontSize: 18, fontWeight: '900' },
  saveFab: { width: 48, height: 48, borderRadius: 24, justifyContent: 'center', alignItems: 'center', ...Shadows.md },
  fieldLabel: { fontSize: 11, fontWeight: '900', letterSpacing: 1, marginBottom: 10, marginTop: 20 },
  modalInput: { borderRadius: 15, padding: 18, fontSize: 16, fontWeight: '700' },
});
