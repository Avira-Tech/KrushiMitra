import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Alert,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
// Renamed Shadows (plural) fix applied here
import { Colors, FontSize, Spacing, BorderRadius, Shadows } from '../../constants/theme';
import { useApp } from '../../store/AppContext';
import { DynamicText } from '../../components/shared/DynamicText';
import api from '../../services/api';

export default function ReviewScreen({ navigation, route }: any) {
  const insets = useSafeAreaInsets();
  const { state, dispatch, getColors } = useApp();
  const colors = getColors();
  const isDark = colors.isDark;
  const { contract, reviewee } = route?.params || {};

  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [categories, setCategories] = useState({
    quality: 0,
    communication: 0,
    delivery: 0,
    pricing: 0,
  });
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);

  const categoryLabels = [
    { key: 'quality', label: 'Crop Quality', icon: 'leaf-outline' },
    { key: 'communication', label: 'Communication', icon: 'chatbubbles-outline' },
    { key: 'delivery', label: 'Delivery Speed', icon: 'truck-outline' },
    { key: 'pricing', label: 'Fair Pricing', icon: 'cash-outline' },
  ];

  const ratingLabels = ['', 'Poor', 'Fair', 'Good', 'Very Good', 'Excellent'];

  const handleSubmit = () => {
    if (rating === 0) {
      Alert.alert('Rating Required', 'Please select an overall rating.');
      return;
    }
    if (comment.trim().length < 5) {
      Alert.alert('Feedback Required', 'Please share a brief note about your experience.');
      return;
    }

    setLoading(true);
    api
      .createReview({
        contractId: contract?._id || contract?.id,
        revieweeId: reviewee?._id || reviewee?.id,
        rating,
        categories,
        comment,
      })
      .then((res) => {
        if (res.success) {
          setSubmitted(true);
          dispatch({
            type: 'ADD_NOTIFICATION',
            payload: {
              id: `rev_${Date.now()}`,
              title: 'Feedback Shared! ⭐',
              body: `Your review for ${reviewee?.name || 'the trade'} helps build trust.`,
              type: 'system',
              read: false,
              createdAt: new Date().toISOString(),
            },
          });
        } else {
          Alert.alert('Error', res.message || 'Failed to post review');
        }
      })
      .catch((err) => {
        Alert.alert('Error', api.handleError(err).message);
      })
      .finally(() => {
        setLoading(false);
      });
  };

  if (submitted) {
    return (
      <View style={styles.successContainer}>
        <LinearGradient colors={[colors.primaryDark, colors.primary]} style={styles.successGrad}>
          <View style={styles.successContent}>
            <View style={styles.successCircle}>
              <Ionicons name="star" size={50} color={Colors.gold} />
            </View>
            <DynamicText style={styles.successTitle}>Review Posted!</DynamicText>
            <DynamicText style={styles.successSubtitle}>
              Your feedback strengthens the KrushiMitra community trust score.
            </DynamicText>
            <TouchableOpacity
              style={styles.successBtn}
              onPress={() => navigation.goBack()}
              activeOpacity={0.8}
            >
              <DynamicText style={[styles.successBtnText, { color: colors.primaryDark }]}>
                Return to Dashboard
              </DynamicText>
            </TouchableOpacity>
          </View>
        </LinearGradient>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <LinearGradient
        colors={[colors.primaryDark, colors.primary]}
        style={[styles.header, { paddingTop: insets.top + 12 }]}
      >
        <TouchableOpacity onPress={() => navigation.goBack()} hitSlop={10}>
          <Ionicons name="arrow-back" size={24} color={Colors.white} />
        </TouchableOpacity>
        <DynamicText style={styles.headerTitle}>Write Review</DynamicText>
        <View style={{ width: 24 }} />
      </LinearGradient>

      <ScrollView
        contentContainerStyle={{ paddingBottom: 60 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Reviewee Header */}
        <View style={[styles.userCard, { backgroundColor: colors.surface }]}>
          <View style={[styles.userAvatar, { backgroundColor: colors.primary + '15' }]}>
            <DynamicText style={[styles.userAvatarText, { color: colors.primary }]}>
              {(reviewee?.name || 'U').charAt(0)}
            </DynamicText>
          </View>
          <View style={{ flex: 1 }}>
            <DynamicText style={[styles.userName, { color: colors.text }]}>
              {reviewee?.name || 'Trade Partner'}
            </DynamicText>
            <DynamicText style={[styles.userRole, { color: colors.textSecondary }]}>
              {state.user?.role === 'farmer' ? '🏪 Business Buyer' : '👨‍🌾 Verified Farmer'}
            </DynamicText>
            {contract && (
              <DynamicText style={[styles.contractRef, { color: colors.textLight }]}>
                Deal: {contract.cropName}
              </DynamicText>
            )}
          </View>
        </View>

        {/* Big Star Rating */}
        <View style={styles.section}>
          <DynamicText style={[styles.sectionTitle, { color: colors.textSecondary }]}>
            Overall Experience
          </DynamicText>
          <View style={styles.starsContainer}>
            {[1, 2, 3, 4, 5].map((star) => (
              <TouchableOpacity
                key={star}
                onPress={() => setRating(star)}
                activeOpacity={0.6}
                style={styles.starBtn}
              >
                <Ionicons
                  name={star <= rating ? 'star' : 'star-outline'}
                  size={42}
                  color={star <= rating ? Colors.gold : colors.border}
                />
              </TouchableOpacity>
            ))}
          </View>
          {rating > 0 && (
            <DynamicText style={[styles.ratingLabel, { color: colors.warning }]}>
              {ratingLabels[rating]}
            </DynamicText>
          )}
        </View>

        {/* Detailed Criteria */}
        <View style={styles.section}>
          <DynamicText style={[styles.sectionTitle, { color: colors.textSecondary }]}>
            Detailed Rating
          </DynamicText>
          {categoryLabels.map((cat) => (
            <View key={cat.key} style={[styles.categoryRow, { backgroundColor: colors.surface }]}>
              <Ionicons name={cat.icon as any} size={18} color={colors.textSecondary} />
              <DynamicText style={[styles.categoryLabelText, { color: colors.text }]}>
                {cat.label}
              </DynamicText>
              <View style={styles.categoryStars}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <TouchableOpacity
                    key={star}
                    onPress={() => setCategories((prev) => ({ ...prev, [cat.key]: star }))}
                    hitSlop={5}
                  >
                    <Ionicons
                      name={star <= (categories as any)[cat.key] ? 'star' : 'star-outline'}
                      size={20}
                      color={star <= (categories as any)[cat.key] ? colors.warning : colors.border}
                    />
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          ))}
        </View>

        {/* Written Review */}
        <View style={styles.section}>
          <DynamicText style={[styles.sectionTitle, { color: colors.textSecondary }]}>
            Written Feedback
          </DynamicText>
          <TextInput
            style={[
              styles.commentInput,
              { backgroundColor: colors.surface, color: colors.text, borderColor: colors.border },
            ]}
            placeholder="What was good or what could be improved?"
            placeholderTextColor={colors.textLight}
            multiline
            numberOfLines={4}
            value={comment}
            onChangeText={setComment}
            maxLength={500}
            selectionColor={colors.primary}
          />
          <DynamicText style={[styles.charCount, { color: colors.textLight }]}>
            {comment.length}/500
          </DynamicText>
        </View>

        {/* Quick Suggestion Chips */}
        <View style={styles.section}>
          <View style={styles.tagsContainer}>
            {['High Quality', 'Professional', 'Fast Payment', 'Secure', 'Fair Deal'].map((tag) => (
              <TouchableOpacity
                key={tag}
                style={[
                  styles.tag,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                  comment.includes(tag) && {
                    borderColor: colors.primary,
                    backgroundColor: colors.primary + '08',
                  },
                ]}
                onPress={() => setComment((prev) => (prev ? `${prev}, ${tag}` : tag))}
              >
                <DynamicText
                  style={[
                    styles.tagText,
                    { color: colors.textSecondary },
                    comment.includes(tag) && { color: colors.primary, fontWeight: '800' },
                  ]}
                >
                  {tag}
                </DynamicText>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <TouchableOpacity
          style={[
            styles.submitBtn,
            { backgroundColor: colors.primary },
            (loading || rating === 0) && { backgroundColor: colors.border, elevation: 0 },
          ]}
          onPress={handleSubmit}
          disabled={loading || rating === 0}
        >
          <DynamicText style={styles.submitBtnText}>
            {loading ? 'Posting...' : 'Confirm Review'}
          </DynamicText>
          {!loading && <Ionicons name="chevron-forward" size={18} color={Colors.white} />}
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  successContainer: { flex: 1 },
  successGrad: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: Spacing.xl },
  successContent: { alignItems: 'center' },
  successCircle: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  successTitle: { fontSize: 28, fontWeight: '900', color: Colors.white, marginBottom: 8 },
  successSubtitle: {
    fontSize: 15,
    color: 'rgba(255,255,255,0.85)',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 32,
  },
  successBtn: {
    backgroundColor: Colors.white,
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 40,
    ...Shadows.md,
    elevation: 4,
  },
  successBtnText: { fontSize: 16, fontWeight: '800', color: Colors.primaryDark },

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
    fontSize: 18,
    fontWeight: '800',
    color: Colors.white,
    textAlign: 'center',
  },

  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.white,
    margin: Spacing.md,
    borderRadius: 12,
    padding: 16,
    gap: 16,
    ...Shadows.sm,
    elevation: 2,
  },
  userAvatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: Colors.primary + '15',
    justifyContent: 'center',
    alignItems: 'center',
  },
  userAvatarText: { fontSize: 22, fontWeight: '900', color: Colors.primary },
  userName: { fontSize: 16, fontWeight: '800', color: Colors.text },
  userRole: { fontSize: 12, color: Colors.textSecondary, fontWeight: '600' },
  contractRef: { fontSize: 11, color: Colors.textLight, marginTop: 2 },

  section: { paddingHorizontal: Spacing.md, marginBottom: 20 },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.textSecondary,
    marginBottom: 12,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },

  starsContainer: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginBottom: 8 },
  starBtn: { padding: 4 },
  ratingLabel: { textAlign: 'center', fontSize: 18, fontWeight: '900', color: Colors.gold },

  categoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.white,
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
    gap: 12,
    ...Shadows.sm,
    elevation: 1,
  },
  categoryLabelText: { flex: 1, fontSize: 14, fontWeight: '600', color: Colors.text },
  categoryStars: { flexDirection: 'row', gap: 4 },

  commentInput: {
    backgroundColor: Colors.white,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: Colors.border,
    padding: 16,
    fontSize: 15,
    color: Colors.text,
    height: 120,
    textAlignVertical: 'top',
    ...Shadows.sm,
    elevation: 1,
  },
  charCount: {
    fontSize: 11,
    color: Colors.textLight,
    textAlign: 'right',
    marginTop: 6,
    fontWeight: '600',
  },

  tagsContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tag: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: BorderRadius.full,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
  },
  tagActive: { borderColor: Colors.primary, backgroundColor: Colors.primary + '08' },
  tagText: { fontSize: 12, color: Colors.textSecondary, fontWeight: '600' },
  tagTextActive: { color: Colors.primary, fontWeight: '800' },

  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primary,
    borderRadius: 12,
    paddingVertical: 16,
    marginHorizontal: Spacing.md,
    marginBottom: 40,
    gap: 10,
    ...Shadows.md,
    elevation: 4,
  },
  submitBtnDisabled: { backgroundColor: Colors.border, elevation: 0 },
  submitBtnText: { fontSize: 16, fontWeight: '900', color: Colors.white },
});
