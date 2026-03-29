import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  TouchableOpacity,
  RefreshControl,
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

export default function AdminAuditLogsScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const { state, getColors } = useApp();
  const colors = getColors();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [logs, setLogs] = useState<any[]>([]);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [total, setTotal] = useState(0);

  const fetchLogs = async (p = page, l = limit) => {
    if (!refreshing) setLoading(true);
    try {
      const res = await api.client.get('/admin/logs', { params: { page: p, limit: l } });
      if (res.data.success) {
        setLogs(res.data.data);
        setTotal(res.data.pagination?.total || 0);
        setPage(p);
      }
    } catch (error) {
      console.error('Fetch Logs Error:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchLogs(1, limit);
  }, [limit]);

  const getActionTheme = (action: string) => {
    if (action.includes('USER')) return { icon: 'people', color: '#1E88E5' };
    if (action.includes('SCHEME') || action.includes('ARTICLE')) return { icon: 'document-text', color: '#43A047' };
    if (action.includes('SETTING')) return { icon: 'settings', color: '#FB8C00' };
    if (action.includes('DISPUTE')) return { icon: 'alert-circle', color: '#E53935' };
    return { icon: 'flash', color: '#546E7A' };
  };

  const renderLogItem = ({ item }: { item: any }) => {
    const theme = getActionTheme(item.action);
    const date = new Date(item.createdAt);

    return (
      <View style={[styles.logCard, { backgroundColor: colors.surface }]}>
        <View style={[styles.iconCircle, { backgroundColor: theme.color + '15' }]}>
          <Ionicons name={theme.icon as any} size={20} color={theme.color} />
        </View>
        <View style={styles.logBody}>
          <View style={styles.logHeader}>
            <DynamicText style={[styles.logAction, { color: colors.text }]}>{item.action.replace(/_/g, ' ')}</DynamicText>
            <DynamicText style={[styles.logTime, { color: colors.textLight }]}>{date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</DynamicText>
          </View>
          <DynamicText style={[styles.logAdmin, { color: colors.textSecondary }]}>
            Executed by <DynamicText style={{ fontWeight: '800', color: colors.text }}>{item.admin?.name || 'System Admin'}</DynamicText>
          </DynamicText>
          { (item.details?.name || item.details?.title) && (
            <DynamicText style={[styles.logTarget, { color: colors.textLight }]}>
              Target: {item.details.name || item.details.title}
            </DynamicText>
          )}
          <DynamicText style={[styles.logDate, { color: colors.textLight }]}>{date.toLocaleDateString()}</DynamicText>
        </View>
      </View>
    );
  };

  return (
    <ScreenWrapper backgroundColor={colors.background} headerTransparent scrollable={false}>
      <StatusBar barStyle="light-content" />
      <LinearGradient colors={['#37474F', '#263238']} style={[styles.topBar, { paddingTop: insets.top + 10 }]}>
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={24} color="#FFF" />
          </TouchableOpacity>
          <DynamicText style={styles.headerTitle}>Audit Trail</DynamicText>
          <View style={{ width: 44 }} />
        </View>
      </LinearGradient>

      {loading && !refreshing ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color="#37474F" />
        </View>
      ) : (
        <FlatList
          data={logs}
          keyExtractor={item => item._id}
          renderItem={renderLogItem}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchLogs(1); }} />}
          ListFooterComponent={
            <PaginationControls
              currentPage={page}
              totalItems={total}
              limit={limit}
              onPageChange={(p) => fetchLogs(p)}
              onLimitChange={(l) => setLimit(l)}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Ionicons name="shield-outline" size={80} color={colors.border} />
              <DynamicText style={[styles.emptyTitle, { color: colors.textSecondary }]}>Logs Clear</DynamicText>
              <DynamicText style={{ color: colors.textLight }}>No administrative activities recorded.</DynamicText>
            </View>
          }
        />
      )}
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  topBar: { paddingHorizontal: 20, paddingBottom: 25, borderBottomLeftRadius: 35, borderBottomRightRadius: 35, ...Shadows.lg },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  backBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.2)', justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: 22, fontWeight: '900', color: '#FFF' },

  listContent: { padding: 20, paddingBottom: 100 },
  logCard: { flexDirection: 'row', borderRadius: 24, padding: 18, marginBottom: 15, ...Shadows.sm },
  iconCircle: { width: 44, height: 44, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
  logBody: { flex: 1, marginLeft: 15 },
  logHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  logAction: { fontSize: 13, fontWeight: '900', textTransform: 'uppercase', letterSpacing: 0.5 },
  logTime: { fontSize: 11, fontWeight: '700' },
  logAdmin: { fontSize: 13, marginTop: 4, fontWeight: '600' },
  logTarget: { fontSize: 12, marginTop: 2, fontWeight: '500', fontStyle: 'italic' },
  logDate: { fontSize: 10, marginTop: 8, fontWeight: '800', opacity: 0.6 },

  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyState: { flex: 1, justifyContent: 'center', alignItems: 'center', marginTop: 100 },
  emptyTitle: { fontSize: 20, fontWeight: '900', marginTop: 20 },
});
