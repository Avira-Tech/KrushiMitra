import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  TextInput,
  RefreshControl,
  Alert,
  ScrollView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Colors, FontSize, Spacing, BorderRadius, Shadows } from '../../constants/theme';
import api from '../../services/api';
import { useApp } from '../../store/AppContext';
import { DynamicText } from '../../components/shared/DynamicText';

export default function HelpCenterScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const { state, getColors } = useApp();
  const colors = getColors();
  const isDark = colors.isDark;
  const [loading, setLoading] = useState(true);
  const [articles, setArticles] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  const categories = ['General', 'Payments', 'Farming', 'App Usage', 'Orders', 'Security'];

  const fetchArticles = async () => {
    setLoading(true);
    try {
      const params: any = {};
      if (selectedCategory) params.category = selectedCategory;
      const res = await api.client.get('/cms/articles', { params });
      if (res.data.success) {
        setArticles(res.data.data);
      }
    } catch (error) {
      console.error('Fetch Articles Error:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchArticles();
  }, [selectedCategory]);

  const filteredArticles = articles.filter(
    (a) =>
      a.title.toLowerCase().includes(search.toLowerCase()) ||
      a.content.toLowerCase().includes(search.toLowerCase()),
  );

  const renderArticle = ({ item }: { item: any }) => (
    <TouchableOpacity
      style={styles.articleCard}
      onPress={() => Alert.alert(item.title, item.content)}
    >
      <View style={styles.articleHeader}>
        <Text style={styles.articleTitle}>{item.title}</Text>
        <Ionicons name="chevron-forward" size={18} color={Colors.textLight} />
      </View>
      <Text style={styles.articlePreview} numberOfLines={2}>
        {item.content}
      </Text>
      <View style={styles.categoryBadge}>
        <Text style={styles.categoryText}>{item.category}</Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <View
      style={[styles.container, { backgroundColor: colors.background, paddingTop: insets.top }]}
    >
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <DynamicText style={[styles.title, { color: colors.text }]}>Help Center</DynamicText>
      </View>

      <View style={[styles.searchBar, { backgroundColor: colors.surface }]}>
        <Ionicons name="search" size={20} color={colors.textLight} />
        <TextInput
          style={[styles.searchInput, { color: colors.text }]}
          placeholder="Search for help..."
          placeholderTextColor={colors.textLight}
          value={search}
          onChangeText={setSearch}
        />
      </View>

      <View style={{ height: 50, marginBottom: 10 }}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.catScroll}
          contentContainerStyle={{ paddingHorizontal: 20 }}
        >
          <TouchableOpacity
            style={[
              styles.catChip,
              { backgroundColor: colors.surface, borderColor: colors.border },
              !selectedCategory && { backgroundColor: colors.primary, borderColor: colors.primary },
            ]}
            onPress={() => setSelectedCategory(null)}
          >
            <DynamicText
              style={[
                styles.catText,
                { color: colors.textSecondary },
                !selectedCategory && { color: Colors.white },
              ]}
            >
              All Topics
            </DynamicText>
          </TouchableOpacity>
          {categories.map((cat) => (
            <TouchableOpacity
              key={cat}
              style={[
                styles.catChip,
                { backgroundColor: colors.surface, borderColor: colors.border },
                selectedCategory === cat && {
                  backgroundColor: colors.primary,
                  borderColor: colors.primary,
                },
              ]}
              onPress={() => setSelectedCategory(cat)}
            >
              <DynamicText
                style={[
                  styles.catText,
                  { color: colors.textSecondary },
                  selectedCategory === cat && { color: Colors.white },
                ]}
              >
                {cat}
              </DynamicText>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={filteredArticles}
          keyExtractor={(item) => item._id}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[styles.articleCard, { backgroundColor: colors.surface }]}
              onPress={() => Alert.alert(item.title, item.content)}
            >
              <View style={styles.articleHeader}>
                <DynamicText style={[styles.articleTitle, { color: colors.text }]}>
                  {item.title}
                </DynamicText>
                <Ionicons name="chevron-forward" size={18} color={colors.textLight} />
              </View>
              <DynamicText
                style={[styles.articlePreview, { color: colors.textSecondary }]}
                numberOfLines={2}
              >
                {item.content}
              </DynamicText>
              <View style={[styles.categoryBadge, { backgroundColor: colors.border + '33' }]}>
                <DynamicText style={[styles.categoryText, { color: colors.textLight }]}>
                  {item.category}
                </DynamicText>
              </View>
            </TouchableOpacity>
          )}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="help-circle-outline" size={64} color={colors.border} />
              <DynamicText style={[styles.emptyText, { color: colors.textLight }]}>
                No articles found.
              </DynamicText>
            </View>
          }
        />
      )}

      <View
        style={[styles.footer, { backgroundColor: colors.surface, borderTopColor: colors.border }]}
      >
        <DynamicText style={[styles.footerText, { color: colors.textLight }]}>
          Need more help?
        </DynamicText>
        <TouchableOpacity
          style={[styles.supportBtn, { backgroundColor: colors.primary }]}
          onPress={async () => {
            try {
              const res = await api.startChat('000000000000000000000000');
              if (res.success) {
                navigation.navigate('Chat', { conversationId: res.data._id });
              } else {
                navigation.navigate('Chat');
              }
            } catch (err) {
              navigation.navigate('Chat');
            }
          }}
        >
          <DynamicText style={styles.supportBtnText}>Ask KrushiMitra Assistant</DynamicText>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', padding: 20, gap: 15 },
  title: { fontSize: 22, fontWeight: '800' },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    margin: 20,
    marginTop: 0,
    paddingHorizontal: 15,
    height: 50,
    borderRadius: 12,
    ...Shadows.sm,
  },
  searchInput: { flex: 1, marginLeft: 10, fontSize: 15 },
  catScroll: { maxHeight: 50, marginBottom: 10 },
  catChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 10,
    borderWidth: 1,
  },
  catChipActive: {},
  catText: { fontSize: 13, fontWeight: '600' },
  catTextActive: {},
  list: { padding: 20 },
  articleCard: { borderRadius: 16, padding: 20, marginBottom: 15, ...Shadows.sm },
  articleHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  articleTitle: { fontSize: 16, fontWeight: '700', flex: 1 },
  articlePreview: { fontSize: 13, lineHeight: 20, marginBottom: 12 },
  categoryBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  categoryText: { fontSize: 10, fontWeight: '700', textTransform: 'uppercase' },
  footer: { padding: 20, alignItems: 'center', borderTopWidth: 1 },
  footerText: { marginBottom: 10 },
  supportBtn: { paddingHorizontal: 30, paddingVertical: 12, borderRadius: 12 },
  supportBtnText: { color: Colors.white, fontWeight: '800' },
  empty: { alignItems: 'center', marginTop: 60 },
  emptyText: { marginTop: 10 },
  centered: { flex: 1, justifyContent: 'center' },
});
