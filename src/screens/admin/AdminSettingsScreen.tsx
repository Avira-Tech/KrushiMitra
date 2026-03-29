import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  Switch,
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

export default function AdminSettingsScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const { state, getColors } = useApp();
  const colors = getColors();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [settings, setSettings] = useState<any[]>([]);
  const [localValues, setLocalValues] = useState<any>({});

  const fetchSettings = async () => {
    setLoading(true);
    try {
      const res = await api.client.get('/admin/settings');
      if (res.data.success) {
        setSettings(res.data.data);
        const vals: any = {};
        res.data.data.forEach((s: any) => {
          vals[s.key] = s.value;
        });
        setLocalValues(vals);
      }
    } catch (error) {
      console.error('Fetch Settings Error:', error);
      Alert.alert('Error', 'Failed to load system settings');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  const handleUpdate = async (key: string, manualValue?: any) => {
    const value = manualValue !== undefined ? manualValue : localValues[key];
    setSaving(key);
    try {
      let finalValue = value;
      if (
        typeof value !== 'boolean' &&
        (key.includes('rate') ||
          key.includes('limit') ||
          key.includes('minimum') ||
          key.includes('payout') ||
          key.includes('gst'))
      ) {
        finalValue = parseFloat(value);
        if (isNaN(finalValue)) {
          Alert.alert('Invalid Input', 'Please enter a valid number');
          setSaving(null);
          return;
        }
      }

      const res = await api.client.patch('/admin/settings', { key, value: finalValue });
      if (res.data.success) {
        setSettings((prev) => prev.map((s) => (s.key === key ? res.data.data : s)));
        Alert.alert('Success', 'Setting updated');
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to update setting');
    } finally {
      setSaving(null);
    }
  };

  const renderSettingRow = (setting: any) => {
    const isFee = setting.key.includes('rate') || setting.key.includes('gst') || setting.key.includes('commission');

    return (
      <View key={setting.key} style={[styles.settingCard, { backgroundColor: colors.surface }]}>
        <View style={styles.settingInfo}>
          <DynamicText style={[styles.settingLabel, { color: colors.text }]}>
            {setting.key.replace(/_/g, ' ').toUpperCase()}
          </DynamicText>
          <DynamicText style={[styles.settingDesc, { color: colors.textSecondary }]}>
            {setting.description || 'System configuration parameter.'}
          </DynamicText>
        </View>

        <View style={styles.settingActionRow}>
          <View style={[styles.inputWrapper, { backgroundColor: colors.background }]}>
            <TextInput
              style={[styles.input, { color: colors.primary }]}
              value={String(localValues[setting.key] ?? '')}
              keyboardType="numeric"
              onChangeText={(val) =>
                setLocalValues((prev: any) => ({ ...prev, [setting.key]: val }))
              }
              placeholder="0.00"
            />
            {isFee && <DynamicText style={styles.unit}>%</DynamicText>}
          </View>
          <TouchableOpacity
            style={[styles.updateBtn, { backgroundColor: colors.primary }]}
            onPress={() => handleUpdate(setting.key)}
            disabled={saving === setting.key}
          >
            {saving === setting.key ? (
              <ActivityIndicator size="small" color="#FFF" />
            ) : (
              <DynamicText style={styles.updateBtnText}>Update</DynamicText>
            )}
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <ScreenWrapper backgroundColor={colors.background} headerTransparent scrollable={false}>
      <StatusBar barStyle="light-content" />
      <LinearGradient colors={['#303F9F', '#1A237E']} style={[styles.topBar, { paddingTop: insets.top + 10 }]}>
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={24} color="#FFF" />
          </TouchableOpacity>
          <DynamicText style={styles.headerTitle}>System Settings</DynamicText>
          <View style={{ width: 44 }} />
        </View>
      </LinearGradient>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color="#303F9F" />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <View style={styles.section}>
            <DynamicText style={[styles.sectionTitle, { color: colors.primary }]}>Economy & Commissions</DynamicText>
            {settings
              .filter(s => (s.key.includes('commission') || s.key.includes('payout') || s.key.includes('limit') || s.key.includes('rate')) && typeof s.value !== 'boolean')
              .map(renderSettingRow)}
          </View>

          <View style={styles.section}>
            <DynamicText style={[styles.sectionTitle, { color: colors.primary }]}>Platform Governance</DynamicText>
            
            {/* Maintenance Mode */}
            <View style={[styles.settingCard, { backgroundColor: colors.surface }]}>
              <View style={styles.toggleRow}>
                <View style={{ flex: 1 }}>
                  <DynamicText style={[styles.settingLabel, { color: colors.text }]}>MAINTENANCE MODE</DynamicText>
                  <DynamicText style={[styles.settingDesc, { color: colors.textSecondary }]}>Lock system for updates.</DynamicText>
                </View>
                <Switch
                  value={localValues['maintenance_mode'] || false}
                  onValueChange={(val) => {
                    setLocalValues((prev: any) => ({ ...prev, maintenance_mode: val }));
                    handleUpdate('maintenance_mode', val);
                  }}
                  trackColor={{ false: '#DDD', true: '#4CAF50' }}
                />
              </View>
            </View>

            {/* Maintenance Message */}
            <View style={[styles.settingCard, { backgroundColor: colors.surface }]}>
              <DynamicText style={[styles.settingLabel, { color: colors.text }]}>MAINTENANCE MESSAGE</DynamicText>
              <TextInput
                style={[styles.textArea, { backgroundColor: colors.background, color: colors.text }]}
                value={localValues['maintenance_message'] ?? ''}
                onChangeText={v => setLocalValues(p => ({...p, maintenance_message: v}))}
                multiline
                placeholder="Message shown during maintenance..."
              />
              <TouchableOpacity 
                style={[styles.saveBtn, { backgroundColor: colors.primary }]}
                onPress={() => handleUpdate('maintenance_message')}
              >
                <DynamicText style={styles.saveBtnText}>Save Message</DynamicText>
              </TouchableOpacity>
            </View>
          </View>

          <TouchableOpacity style={styles.syncBtn} onPress={fetchSettings}>
            <Ionicons name="refresh" size={18} color={colors.primary} />
            <DynamicText style={[styles.syncBtnText, { color: colors.primary }]}>Sync Server State</DynamicText>
          </TouchableOpacity>
          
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
  section: { marginBottom: 30 },
  sectionTitle: { fontSize: 13, fontWeight: '900', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 15, marginLeft: 5 },
  settingCard: { borderRadius: 24, padding: 20, marginBottom: 15, ...Shadows.sm },
  settingInfo: { marginBottom: 15 },
  settingLabel: { fontSize: 15, fontWeight: '900' },
  settingDesc: { fontSize: 13, marginTop: 4, fontWeight: '600', lineHeight: 18 },
  settingActionRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  inputWrapper: { flex: 1, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 15, borderRadius: 12, height: 48 },
  input: { flex: 1, fontSize: 16, fontWeight: '800' },
  unit: { fontSize: 15, fontWeight: '900', color: '#888', marginLeft: 5 },
  updateBtn: { paddingHorizontal: 18, height: 48, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  updateBtnText: { color: '#FFF', fontWeight: '800', fontSize: 14 },

  toggleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  textArea: { borderRadius: 12, padding: 15, fontSize: 15, fontWeight: '600', height: 80, textAlignVertical: 'top', marginTop: 12 },
  saveBtn: { marginTop: 12, height: 44, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  saveBtnText: { color: '#FFF', fontWeight: '800' },

  syncBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, padding: 15, borderRadius: 15, backgroundColor: 'rgba(0,0,0,0.03)', marginTop: 10 },
  syncBtnText: { fontSize: 14, fontWeight: '800' },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
});
