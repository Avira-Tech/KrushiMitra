import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Alert,
  Platform,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { DynamicText } from '../../components/shared/DynamicText';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';
// Using the plural Shadows constant
import { Colors, FontSize, Spacing, BorderRadius, Shadows } from '../../constants/theme';
import api from '../../services/api';
import { useApp } from '../../store/AppContext';

export default function GovtSchemesScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const { state, getColors } = useApp();
  const colors = getColors();
  const isDark = colors.isDark;
  const [schemes, setSchemes] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);

  const fetchSchemes = async () => {
    if (!refreshing) setLoading(true);
    try {
      const res = await api.client.get('/cms/schemes');
      if (res.data.success) {
        setSchemes(res.data.data);
      }
    } catch (error) {
      console.error('Fetch Schemes Error:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  React.useEffect(() => {
    fetchSchemes();
  }, []);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchSchemes();
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {/* Optimized Header with Gradient */}
      <LinearGradient
        colors={[colors.primaryDark, colors.primary, colors.primaryDark]}
        style={[styles.header, { paddingTop: (insets?.top || 0) + 12 }]}
      >
        <TouchableOpacity onPress={() => navigation.goBack()} hitSlop={10}>
          <Ionicons name="arrow-back" size={24} color={Colors.white} />
        </TouchableOpacity>
        <DynamicText style={[styles.headerTitle, { color: Colors.white }]}>
          Agri Schemes & Subsidies
        </DynamicText>
        <View style={{ width: 24 }} />
      </LinearGradient>

      {loading && !refreshing ? (
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={schemes}
          keyExtractor={(item) => item._id || item.id}
          contentContainerStyle={{ padding: Spacing.md, paddingBottom: 100 }}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={colors.primary}
            />
          }
          ListEmptyComponent={
            <View style={{ alignItems: 'center', marginTop: 50 }}>
              <Ionicons name="documents-outline" size={48} color={colors.textLight} />
              <DynamicText style={{ marginTop: 15, color: colors.textLight }}>
                No schemes found.
              </DynamicText>
            </View>
          }
          ListHeaderComponent={
            <View style={[styles.infoBox, { backgroundColor: colors.surface }]}>
              <View style={[styles.infoIconBg, { backgroundColor: colors.background }]}>
                <Text style={styles.infoIcon}>🏛️</Text>
              </View>
              <View style={{ flex: 1 }}>
                <DynamicText style={[styles.infoTitle, { color: colors.text }]}>
                  Government Support
                </DynamicText>
                <DynamicText style={[styles.infoSubtitle, { color: colors.textSecondary }]}>
                  Exclusive benefits and subsidies for KrushiMitra verified farmers.
                </DynamicText>
              </View>
            </View>
          }
          renderItem={({ item }) => (
            <View
              style={[
                styles.schemeCard,
                { backgroundColor: colors.surface, borderLeftColor: item.color || colors.primary },
              ]}
            >
              <View style={styles.schemeHeader}>
                <View
                  style={[
                    styles.schemeIconContainer,
                    { backgroundColor: (item.color || colors.primary) + '15' },
                  ]}
                >
                  <Text style={styles.schemeIcon}>{item.icon || '📜'}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <DynamicText
                    style={[styles.schemeName, { color: colors.text }]}
                    numberOfLines={2}
                  >
                    {item.name}
                  </DynamicText>
                  <View
                    style={[
                      styles.benefitBadge,
                      { backgroundColor: (item.color || colors.primary) + '10' },
                    ]}
                  >
                    <DynamicText
                      style={[styles.benefitText, { color: item.color || colors.primary }]}
                    >
                      {item.benefit}
                    </DynamicText>
                  </View>
                </View>
              </View>

              <DynamicText style={[styles.schemeDescription, { color: colors.textSecondary }]}>
                {item.description}
              </DynamicText>

              <View style={[styles.eligibilityRow, { backgroundColor: colors.background }]}>
                <Ionicons name="shield-checkmark" size={14} color={colors.success} />
                <DynamicText style={[styles.eligibilityText, { color: colors.textSecondary }]}>
                  <DynamicText style={{ fontWeight: '700', color: colors.text }}>
                    Eligibility:{' '}
                  </DynamicText>
                  {item.eligibility}
                </DynamicText>
              </View>

              <TouchableOpacity
                style={[styles.applyBtn, { backgroundColor: item.color || colors.primary }]}
                onPress={() =>
                  Alert.alert(
                    item.name,
                    `Official Portal: ${item.link}\n\nWould you like to speak to a KrushiMitra advisor regarding this application?`,
                    [
                      { text: 'Later', style: 'cancel' },
                      { text: 'Speak to Advisor', onPress: () => navigation.navigate('Chat') },
                    ],
                  )
                }
                activeOpacity={0.8}
              >
                <DynamicText style={[styles.applyBtnText, { color: Colors.white }]}>
                  Apply Now
                </DynamicText>
                <Ionicons name="open-outline" size={16} color={Colors.white} />
              </TouchableOpacity>
            </View>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.md,
    borderBottomLeftRadius: BorderRadius.lg,
    borderBottomRightRadius: BorderRadius.lg,
  },
  headerTitle: {
    flex: 1,
    fontSize: FontSize.lg,
    fontWeight: '800',
    color: Colors.white,
    textAlign: 'center',
  },

  infoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.white,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginBottom: Spacing.lg,
    gap: Spacing.md,
    ...Shadows.sm,
    elevation: 2,
  },
  infoIconBg: {
    width: 50,
    height: 50,
    borderRadius: 12,
    backgroundColor: Colors.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  infoIcon: { fontSize: 28 },
  infoTitle: { fontSize: FontSize.md, fontWeight: '800', color: Colors.text },
  infoSubtitle: { fontSize: 12, color: Colors.textSecondary, marginTop: 2, lineHeight: 18 },

  schemeCard: {
    backgroundColor: Colors.white,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    borderLeftWidth: 5,
    ...Shadows.sm,
    elevation: 3,
  },
  schemeHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
    marginBottom: Spacing.md,
  },
  schemeIconContainer: {
    width: 54,
    height: 54,
    borderRadius: 27,
    justifyContent: 'center',
    alignItems: 'center',
  },
  schemeIcon: { fontSize: 26 },
  schemeName: { fontSize: FontSize.md, fontWeight: '800', color: Colors.text, marginBottom: 6 },
  benefitBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
  },
  benefitText: { fontSize: 10, fontWeight: '800', textTransform: 'uppercase' },

  schemeDescription: {
    fontSize: 13,
    color: Colors.textSecondary,
    lineHeight: 22,
    marginBottom: Spacing.md,
  },
  eligibilityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: Spacing.lg,
    backgroundColor: Colors.background,
    padding: 10,
    borderRadius: 8,
  },
  eligibilityText: { fontSize: 11, color: Colors.textSecondary, flex: 1 },

  applyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: BorderRadius.md,
    paddingVertical: 14,
    gap: 8,
    ...Shadows.md,
    elevation: 4,
  },
  applyBtnText: { fontSize: FontSize.md, fontWeight: '800', color: Colors.white },
});
