import React, { useState, useCallback, useMemo } from 'react';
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
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect } from '@react-navigation/native';
import { Colors, Shadows, BorderRadius, Spacing } from '../../constants/theme';
import {
  getForumPosts,
  createForumPost,
  voteForumPost,
  getForumPost,
  addForumComment,
} from '../../services/api';
import { useApp } from '../../store/AppContext';
import { DynamicText } from '../../components/shared/DynamicText';

const CATEGORIES = [
  { id: 'all', label: '🏠 All Topics' },
  { id: 'crop_advice', label: '🌾 Crop Advice' },
  { id: 'market_tips', label: '📈 Market & Pricing' },
  { id: 'weather', label: '⛅ Weather & Season' },
  { id: 'government', label: '🏛️ Govt Schemes' },
  { id: 'success_story', label: '🎉 Success Stories' },
  { id: 'general', label: '💬 General Discussion' },
];

export default function CommunityForumScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const { getColors } = useApp();
  const colors = getColors();

  const [posts, setPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [category, setCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'latest' | 'upvotes'>('latest');

  // Modal states
  const [showCreate, setShowCreate] = useState(false);
  const [showDetail, setShowDetail] = useState(false);
  const [selectedPost, setSelectedPost] = useState<any>(null);
  const [comments, setComments] = useState<any[]>([]);
  const [commentText, setCommentText] = useState('');
  const [form, setForm] = useState({ title: '', content: '', category: 'crop_advice' });
  const [saving, setSaving] = useState(false);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [sendingComment, setSendingComment] = useState(false);

  const fetchPosts = useCallback(async () => {
    try {
      const params: any = {};
      if (category !== 'all') params.category = category;
      const res = await getForumPosts(params);
      if (res?.success) setPosts(res.data?.posts || []);
    } catch (e) {
      console.log('Forum fetch error:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [category]);

  useFocusEffect(
    useCallback(() => {
      fetchPosts();
    }, [fetchPosts])
  );

  const openPost = async (post: any) => {
    setLoadingDetail(true);
    setShowDetail(true);
    setSelectedPost(post);
    try {
      const res = await getForumPost(post._id);
      if (res?.success) {
        setSelectedPost(res.data.post || post);
        setComments(res.data.comments || []);
      }
    } catch (e) {
      console.log('Post detail error:', e);
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleCreate = async () => {
    if (!form.title.trim()) return Alert.alert('Error', 'Please enter a title for your post');
    if (!form.content.trim()) return Alert.alert('Error', 'Please enter details for your discussion');

    setSaving(true);
    try {
      const res = await createForumPost(form);
      if (res?.success) {
        if (res.data) setPosts((prev) => [res.data, ...prev]);
        setShowCreate(false);
        setForm({ title: '', content: '', category: 'crop_advice' });
        fetchPosts();
      }
    } catch (e: any) {
      Alert.alert('Error', e.response?.data?.message || 'Failed to submit post');
    } finally {
      setSaving(false);
    }
  };

  const handleVote = async (postId: string, type: 'up' | 'down') => {
    // Optimistic UI update
    setPosts((prev) =>
      prev.map((p) => {
        if (p._id === postId) {
          const curUp = p.upvotes?.length || 0;
          const newUp = type === 'up' ? curUp + 1 : Math.max(0, curUp - 1);
          return { ...p, upvotes: Array(newUp).fill(null) };
        }
        return p;
      })
    );

    if (selectedPost && selectedPost._id === postId) {
      const curUp = selectedPost.upvotes?.length || 0;
      setSelectedPost({
        ...selectedPost,
        upvotes: Array(type === 'up' ? curUp + 1 : Math.max(0, curUp - 1)).fill(null),
      });
    }

    try {
      await voteForumPost(postId, type);
    } catch {
      fetchPosts();
    }
  };

  const handleComment = async () => {
    if (!commentText.trim()) return;
    setSendingComment(true);
    try {
      const res = await addForumComment(selectedPost._id, { content: commentText.trim() });
      if (res?.success) {
        if (res.data) setComments((prev) => [...prev, res.data]);
        setCommentText('');
        setSelectedPost((p: any) => ({ ...p, commentCount: (p.commentCount || 0) + 1 }));
      }
    } catch {
      Alert.alert('Error', 'Could not post reply. Please try again.');
    } finally {
      setSendingComment(false);
    }
  };

  const filteredPosts = useMemo(() => {
    let result = posts.filter((p) => {
      const matchesCategory = category === 'all' || p.category === category;
      const matchesSearch =
        searchQuery.trim() === '' ||
        p.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.content?.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesCategory && matchesSearch;
    });

    if (sortBy === 'upvotes') {
      result.sort((a, b) => (b.upvotes?.length || 0) - (a.upvotes?.length || 0));
    }
    return result;
  }, [posts, category, searchQuery, sortBy]);

  const getCategoryLabel = (id: string) => CATEGORIES.find((c) => c.id === id)?.label || id;

  const timeAgo = (dateStr: string) => {
    if (!dateStr) return 'Recently';
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    return `${Math.floor(hrs / 24)}d ago`;
  };

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
        <DynamicText style={[styles.loadingText, { color: colors.textSecondary }]}>
          Loading Krushimitra Farmer Forum...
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
            <DynamicText style={styles.headerTitle}>🌐 Farmer Community Forum</DynamicText>
            <DynamicText style={styles.headerSub}>Ask questions, share advice & connect</DynamicText>
          </View>
          <TouchableOpacity style={styles.addHeaderBtn} onPress={() => setShowCreate(true)}>
            <Ionicons name="create-outline" size={22} color="#FFF" />
          </TouchableOpacity>
        </View>

        {/* Search Bar */}
        <View style={styles.searchBox}>
          <Ionicons name="search" size={18} color="rgba(255,255,255,0.7)" />
          <TextInput
            style={styles.searchInput}
            placeholder="Search discussions or crops..."
            placeholderTextColor="rgba(255,255,255,0.7)"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={18} color="rgba(255,255,255,0.7)" />
            </TouchableOpacity>
          )}
        </View>
      </LinearGradient>

      {/* Category Scroll & Sort Bar */}
      <View style={{ paddingTop: 10 }}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 16, gap: 8, paddingBottom: 8 }}
        >
          {CATEGORIES.map((c) => {
            const isSel = category === c.id;
            return (
              <TouchableOpacity
                key={c.id}
                style={[
                  styles.catChip,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                  isSel && { backgroundColor: colors.primary, borderColor: colors.primary },
                ]}
                onPress={() => setCategory(c.id)}
              >
                <DynamicText
                  style={[
                    styles.catChipText,
                    { color: colors.textSecondary },
                    isSel && { color: '#FFF', fontWeight: '800' },
                  ]}
                >
                  {c.label}
                </DynamicText>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Sort Controls */}
        <View style={styles.sortBar}>
          <DynamicText style={[styles.sortCountText, { color: colors.textSecondary }]}>
            Showing {filteredPosts.length} Topics
          </DynamicText>
          <View style={styles.sortToggleRow}>
            <TouchableOpacity
              style={[
                styles.sortBtn,
                sortBy === 'latest' && { backgroundColor: colors.primary + '20' },
              ]}
              onPress={() => setSortBy('latest')}
            >
              <DynamicText
                style={[
                  styles.sortBtnText,
                  { color: sortBy === 'latest' ? colors.primary : colors.textSecondary },
                ]}
              >
                Latest
              </DynamicText>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.sortBtn,
                sortBy === 'upvotes' && { backgroundColor: colors.primary + '20' },
              ]}
              onPress={() => setSortBy('upvotes')}
            >
              <DynamicText
                style={[
                  styles.sortBtnText,
                  { color: sortBy === 'upvotes' ? colors.primary : colors.textSecondary },
                ]}
              >
                Top Voted
              </DynamicText>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* Post List */}
      <FlatList
        data={filteredPosts}
        keyExtractor={(item) => item._id || String(Math.random())}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              fetchPosts();
            }}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        contentContainerStyle={{ padding: 16, paddingBottom: 100 }}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Text style={{ fontSize: 56 }}>💬</Text>
            <DynamicText style={[styles.emptyTitle, { color: colors.text }]}>No topics found</DynamicText>
            <DynamicText style={[styles.emptySub, { color: colors.textSecondary }]}>
              {searchQuery ? 'Try clearing your search filters' : 'Be the first farmer to start a community discussion!'}
            </DynamicText>
            <TouchableOpacity
              style={[styles.createFirstBtn, { backgroundColor: colors.primary }]}
              onPress={() => setShowCreate(true)}
            >
              <Ionicons name="create-outline" size={18} color="#FFF" />
              <DynamicText style={styles.createFirstBtnText}>Start New Discussion</DynamicText>
            </TouchableOpacity>
          </View>
        }
        renderItem={({ item }) => {
          const authorInitial = (item.author?.name || 'F').charAt(0).toUpperCase();

          return (
            <TouchableOpacity
              style={[
                styles.postCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
                item.isPinned && { borderColor: colors.secondary, borderWidth: 1.5 },
              ]}
              onPress={() => openPost(item)}
              activeOpacity={0.88}
            >
              {item.isPinned && (
                <View style={[styles.pinnedBadge, { backgroundColor: colors.secondary }]}>
                  <Ionicons name="pin" size={11} color="#FFF" />
                  <DynamicText style={styles.pinnedText}>FEATURED DISCUSSION</DynamicText>
                </View>
              )}

              <View style={styles.postHeader}>
                <View style={[styles.authorAvatar, { backgroundColor: colors.primary }]}>
                  <Text style={styles.authorInitial}>{authorInitial}</Text>
                </View>

                <View style={{ flex: 1, marginLeft: 10 }}>
                  <View style={styles.authorRow}>
                    <DynamicText style={[styles.authorName, { color: colors.text }]}>
                      {item.author?.name || 'Krushi Farmer'}
                    </DynamicText>
                    <Ionicons name="checkmark-circle" size={14} color={colors.success} />
                  </View>
                  <DynamicText style={[styles.postMeta, { color: colors.textSecondary }]}>
                    {getCategoryLabel(item.category)} • {timeAgo(item.createdAt)}
                  </DynamicText>
                </View>
              </View>

              <DynamicText style={[styles.postTitle, { color: colors.text }]}>{item.title}</DynamicText>
              <DynamicText style={[styles.postExcerpt, { color: colors.textSecondary }]} numberOfLines={3}>
                {item.content}
              </DynamicText>

              <View style={styles.postFooter}>
                <View style={styles.voteGroup}>
                  <TouchableOpacity
                    style={[styles.voteBtn, { backgroundColor: colors.background, borderColor: colors.border }]}
                    onPress={() => handleVote(item._id, 'up')}
                  >
                    <Ionicons name="arrow-up" size={16} color={colors.success} />
                    <Text style={[styles.voteBtnText, { color: colors.text }]}>
                      {item.upvotes?.length || 0}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.voteBtn, { backgroundColor: colors.background, borderColor: colors.border }]}
                    onPress={() => handleVote(item._id, 'down')}
                  >
                    <Ionicons name="arrow-down" size={16} color={colors.error} />
                  </TouchableOpacity>
                </View>

                <View style={styles.commentCount}>
                  <Ionicons name="chatbubble-outline" size={15} color={colors.textSecondary} />
                  <Text style={[styles.commentCountText, { color: colors.textSecondary }]}>
                    {item.commentCount || 0} Replies
                  </Text>
                </View>

                <View style={styles.viewCount}>
                  <Ionicons name="eye-outline" size={14} color={colors.textLight} />
                  <Text style={[styles.viewCountText, { color: colors.textLight }]}>
                    {item.viewCount || 12}
                  </Text>
                </View>
              </View>
            </TouchableOpacity>
          );
        }}
      />

      {/* Floating Add Post FAB */}
      <TouchableOpacity
        style={[styles.fab, { backgroundColor: colors.primary }]}
        onPress={() => setShowCreate(true)}
        activeOpacity={0.85}
      >
        <Ionicons name="create" size={26} color="#FFF" />
      </TouchableOpacity>

      {/* Create Post Modal */}
      <Modal visible={showCreate} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setShowCreate(false)}>
        <View style={[styles.modal, { backgroundColor: colors.background, paddingTop: insets.top + 16 }]}>
          <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
            <View>
              <DynamicText style={[styles.modalTitle, { color: colors.text }]}>New Community Topic</DynamicText>
              <DynamicText style={[styles.modalSub, { color: colors.textSecondary }]}>
                Ask advice from 50,000+ verified farmers
              </DynamicText>
            </View>
            <TouchableOpacity onPress={() => setShowCreate(false)}>
              <Ionicons name="close" size={24} color={colors.text} />
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
            <DynamicText style={[styles.label, { color: colors.text }]}>Topic Category *</DynamicText>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {CATEGORIES.filter((c) => c.id !== 'all').map((c) => {
                  const isSel = form.category === c.id;
                  return (
                    <TouchableOpacity
                      key={c.id}
                      style={[
                        styles.catChipSelect,
                        { backgroundColor: colors.surface, borderColor: colors.border },
                        isSel && { backgroundColor: colors.primary, borderColor: colors.primary },
                      ]}
                      onPress={() => setForm((p) => ({ ...p, category: c.id }))}
                    >
                      <DynamicText
                        style={[
                          styles.catChipSelectText,
                          { color: colors.textSecondary },
                          isSel && { color: '#FFF' },
                        ]}
                      >
                        {c.label}
                      </DynamicText>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>

            <DynamicText style={[styles.label, { color: colors.text }]}>Question / Title *</DynamicText>
            <TextInput
              style={[styles.input, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text }]}
              placeholder="e.g. Best organic pesticide for yellow leaf spot on Cotton?"
              placeholderTextColor={colors.textLight}
              value={form.title}
              onChangeText={(t) => setForm((p) => ({ ...p, title: t }))}
            />

            <DynamicText style={[styles.label, { color: colors.text }]}>Detailed Description *</DynamicText>
            <TextInput
              style={[
                styles.input,
                { height: 140, textAlignVertical: 'top', backgroundColor: colors.surface, borderColor: colors.border, color: colors.text },
              ]}
              placeholder="Describe crop symptoms, region, or market scenario in detail..."
              placeholderTextColor={colors.textLight}
              multiline
              value={form.content}
              onChangeText={(t) => setForm((p) => ({ ...p, content: t }))}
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
                  <Ionicons name="send-outline" size={20} color="#FFF" />
                  <DynamicText style={styles.submitBtnText}>Post to Community</DynamicText>
                </>
              )}
            </TouchableOpacity>
          </ScrollView>
        </View>
      </Modal>

      {/* Post Detail & Discussion Modal */}
      <Modal visible={showDetail} animationType="slide">
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={[styles.modal, { backgroundColor: colors.background, paddingTop: insets.top }]}>
            <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
              <TouchableOpacity
                onPress={() => {
                  setShowDetail(false);
                  setSelectedPost(null);
                  setComments([]);
                }}
              >
                <Ionicons name="arrow-back" size={24} color={colors.text} />
              </TouchableOpacity>
              <DynamicText style={[styles.modalTitle, { color: colors.text, flex: 1, marginLeft: 12 }]}>
                Community Discussion
              </DynamicText>
            </View>

            {loadingDetail ? (
              <View style={styles.center}>
                <ActivityIndicator size="large" color={colors.primary} />
              </View>
            ) : (
              <FlatList
                data={comments}
                keyExtractor={(item, i) => item._id || String(i)}
                contentContainerStyle={{ padding: 16, paddingBottom: 20 }}
                ListHeaderComponent={
                  selectedPost ? (
                    <View style={styles.detailHeaderCard}>
                      <View style={styles.postHeader}>
                        <View style={[styles.authorAvatar, { backgroundColor: colors.primary }]}>
                          <Text style={styles.authorInitial}>
                            {(selectedPost.author?.name || 'F').charAt(0).toUpperCase()}
                          </Text>
                        </View>
                        <View style={{ flex: 1, marginLeft: 10 }}>
                          <DynamicText style={[styles.authorName, { color: colors.text }]}>
                            {selectedPost.author?.name || 'Farmer'}
                          </DynamicText>
                          <DynamicText style={[styles.postMeta, { color: colors.textSecondary }]}>
                            {timeAgo(selectedPost.createdAt)}
                          </DynamicText>
                        </View>
                      </View>

                      <DynamicText style={[styles.detailTitle, { color: colors.text }]}>{selectedPost.title}</DynamicText>
                      <DynamicText style={[styles.detailContent, { color: colors.text }]}>{selectedPost.content}</DynamicText>

                      <View style={styles.detailVoteRow}>
                        <TouchableOpacity
                          style={[styles.voteBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
                          onPress={() => handleVote(selectedPost._id, 'up')}
                        >
                          <Ionicons name="arrow-up" size={16} color={colors.success} />
                          <Text style={[styles.voteBtnText, { color: colors.text }]}>
                            {selectedPost.upvotes?.length || 0} Upvotes
                          </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={[styles.voteBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
                          onPress={() => handleVote(selectedPost._id, 'down')}
                        >
                          <Ionicons name="arrow-down" size={16} color={colors.error} />
                        </TouchableOpacity>
                      </View>

                      <View style={[styles.divider, { backgroundColor: colors.border }]} />
                      <DynamicText style={[styles.commentsSectionTitle, { color: colors.text }]}>
                        Replies ({comments.length})
                      </DynamicText>
                    </View>
                  ) : null
                }
                renderItem={({ item }) => (
                  <View style={[styles.commentCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                    <View style={[styles.commentAvatar, { backgroundColor: colors.primary }]}>
                      <Text style={styles.commentInitial}>
                        {(item.author?.name || 'F').charAt(0).toUpperCase()}
                      </Text>
                    </View>
                    <View style={{ flex: 1, marginLeft: 10 }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <DynamicText style={[styles.commentAuthor, { color: colors.text }]}>
                          {item.author?.name || 'Farmer Member'}
                        </DynamicText>
                        <DynamicText style={[styles.commentTime, { color: colors.textLight }]}>
                          {timeAgo(item.createdAt)}
                        </DynamicText>
                      </View>
                      <DynamicText style={[styles.commentBody, { color: colors.text }]}>{item.content}</DynamicText>
                    </View>
                  </View>
                )}
              />
            )}

            {/* Bottom Reply Bar */}
            <View style={[styles.bottomReplyBar, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
              <TextInput
                style={[styles.replyInput, { backgroundColor: colors.background, borderColor: colors.border, color: colors.text }]}
                placeholder="Share your advice or answer..."
                placeholderTextColor={colors.textLight}
                value={commentText}
                onChangeText={setCommentText}
                multiline
              />
              <TouchableOpacity
                style={[styles.sendBtn, { backgroundColor: colors.primary }, sendingComment && { opacity: 0.7 }]}
                onPress={handleComment}
                disabled={sendingComment}
              >
                {sendingComment ? (
                  <ActivityIndicator size="small" color="#FFF" />
                ) : (
                  <Ionicons name="send" size={18} color="#FFF" />
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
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
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.2)',
    borderRadius: 14,
    paddingHorizontal: 12,
    height: 44,
    gap: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  searchInput: { flex: 1, color: '#FFF', fontSize: 14 },
  catChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1 },
  catChipText: { fontSize: 12, fontWeight: '700' },
  sortBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  sortCountText: { fontSize: 12, fontWeight: '600' },
  sortToggleRow: { flexDirection: 'row', gap: 4 },
  sortBtn: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  sortBtnText: { fontSize: 12, fontWeight: '700' },
  postCard: { borderRadius: 18, padding: 16, marginBottom: 14, borderWidth: 1, ...Shadows.sm },
  pinnedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    alignSelf: 'flex-start',
    marginBottom: 10,
  },
  pinnedText: { color: '#FFF', fontSize: 10, fontWeight: '900' },
  postHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  authorAvatar: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
  authorInitial: { color: '#FFF', fontSize: 16, fontWeight: '900' },
  authorRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  authorName: { fontSize: 14, fontWeight: '800' },
  postMeta: { fontSize: 11, marginTop: 2 },
  postTitle: { fontSize: 16, fontWeight: '900', marginBottom: 6 },
  postExcerpt: { fontSize: 14, lineHeight: 20, marginBottom: 12 },
  postFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  voteGroup: { flexDirection: 'row', gap: 6 },
  voteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
  },
  voteBtnText: { fontSize: 12, fontWeight: '800' },
  commentCount: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  commentCountText: { fontSize: 12, fontWeight: '600' },
  viewCount: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  viewCountText: { fontSize: 11 },
  emptyBox: { alignItems: 'center', paddingTop: 40, gap: 10 },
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
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
  },
  modalTitle: { fontSize: 20, fontWeight: '900' },
  modalSub: { fontSize: 12, marginTop: 2 },
  label: { fontSize: 14, fontWeight: '800', marginBottom: 8, marginTop: 10 },
  input: { borderRadius: 14, padding: 14, fontSize: 15, borderWidth: 1, marginBottom: 14 },
  catChipSelect: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12, borderWidth: 1 },
  catChipSelectText: { fontSize: 12, fontWeight: '700' },
  submitBtn: {
    height: 54,
    borderRadius: 16,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginTop: 14,
    ...Shadows.md,
  },
  submitBtnText: { color: '#FFF', fontSize: 16, fontWeight: '800' },
  detailHeaderCard: { marginBottom: 16 },
  detailTitle: { fontSize: 19, fontWeight: '900', marginVertical: 8 },
  detailContent: { fontSize: 15, lineHeight: 22, marginBottom: 12 },
  detailVoteRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  divider: { height: 1, marginVertical: 14 },
  commentsSectionTitle: { fontSize: 16, fontWeight: '800', marginBottom: 10 },
  commentCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderRadius: 14,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
  },
  commentAvatar: { width: 34, height: 34, borderRadius: 17, justifyContent: 'center', alignItems: 'center' },
  commentInitial: { color: '#FFF', fontSize: 14, fontWeight: '900' },
  commentAuthor: { fontSize: 13, fontWeight: '800' },
  commentTime: { fontSize: 10 },
  commentBody: { fontSize: 13, lineHeight: 18, marginTop: 4 },
  bottomReplyBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderTopWidth: 1,
  },
  replyInput: {
    flex: 1,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 14,
    maxHeight: 100,
    borderWidth: 1,
  },
  sendBtn: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center' },
});
