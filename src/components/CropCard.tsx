import React from 'react';
import { View, TouchableOpacity, StyleSheet, Dimensions } from 'react-native';
import { DynamicText } from './shared/DynamicText';
import { Image } from 'expo-image';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Colors, FontSize, Spacing, BorderRadius, Shadows } from '../constants/theme';
import { Crop, useApp } from '../store/AppContext';

const { width } = Dimensions.get('window');
const CARD_WIDTH = (width - Spacing.md * 2 - Spacing.sm) / 2;

interface Props {
  crop: Crop;
  onPress: () => void;
  onOffer?: () => void;
  showActions?: boolean;
}

export default function CropCard({ crop, onPress, onOffer, showActions = true }: Props) {
  const { state, getColors } = useApp();
  const colors = getColors();
  const qualityColors = { A: colors.success, B: colors.warning, C: colors.error };
  const qualityLabels = { A: 'Grade A', B: 'Grade B', C: 'Grade C' };

  return (
    <TouchableOpacity
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
        },
      ]}
      onPress={onPress}
      activeOpacity={0.88}
    >
      <View style={styles.imageContainer}>
        <Image
          source={{ uri: crop.image }}
          style={styles.image}
          contentFit="cover"
          placeholder={{ uri: 'https://via.placeholder.com/200x120/E8F5E9/2E7D32?text=Crop' }}
        />
        <View style={[styles.gradeBadge, { backgroundColor: qualityColors[crop.quality] }]}>
          <DynamicText style={styles.gradeText}>{qualityLabels[crop.quality]}</DynamicText>
        </View>
        {crop.deliveryAvailable && (
          <View style={[styles.deliveryBadge, { backgroundColor: colors.accent }]}>
            <Ionicons name="car" size={10} color={Colors.white} />
          </View>
        )}
        {crop.aiBadge && (
          <View style={styles.aiBadge}>
            <DynamicText style={styles.aiText}>🤖</DynamicText>
          </View>
        )}
      </View>
      <View style={styles.content}>
        <DynamicText style={[styles.cropName, { color: colors.text }]} numberOfLines={1}>
          {crop.name}
        </DynamicText>
        <DynamicText style={[styles.farmerName, { color: colors.textSecondary }]} numberOfLines={1}>
          by {crop.farmerName}
        </DynamicText>
        <View style={styles.ratingRow}>
          <Ionicons name="star" size={11} color={Colors.gold} />
          <DynamicText style={[styles.rating, { color: colors.textSecondary }]}>
            {typeof crop.farmerRating === 'object' ? crop.farmerRating?.average : crop.farmerRating}
          </DynamicText>
          {crop.distance !== undefined && (
            <DynamicText style={[styles.distance, { color: colors.textLight }]}>
              {' · '}{crop.distance}km
            </DynamicText>
          )}
        </View>
        <View style={styles.priceRow}>
          <DynamicText style={[styles.price, { color: colors.primary }]}>
            ₹{crop.pricePerKg}/kg
          </DynamicText>
          <DynamicText
            style={[
              styles.qty,
              { color: colors.textSecondary, backgroundColor: colors.surfaceVariant },
            ]}
          >
            {(crop.quantity / 1000).toFixed(1)}T
          </DynamicText>
        </View>
        {crop.aiRecommendedPrice && (
          <View style={[styles.aiBox, { backgroundColor: colors.infoLight }]}>
            <DynamicText style={[styles.aiRecommend, { color: colors.info }]}>
              🤖 AI: ₹{crop.aiRecommendedPrice}/kg
            </DynamicText>
          </View>
        )}
        {showActions && (
          <TouchableOpacity
            style={[styles.offerBtn, { backgroundColor: colors.primary }]}
            onPress={onOffer}
            activeOpacity={0.8}
          >
            <DynamicText style={styles.offerBtnText}>Make Offer</DynamicText>
          </TouchableOpacity>
        )}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    width: CARD_WIDTH,
    borderRadius: BorderRadius.lg,
    marginBottom: Spacing.sm,
    borderWidth: 1,
    ...Shadows.sm,
  },
  imageContainer: {
    position: 'relative',
    height: 115,
    overflow: 'hidden',
    borderTopLeftRadius: BorderRadius.lg - 1,
    borderTopRightRadius: BorderRadius.lg - 1,
  },
  image: { width: '100%', height: '100%' },
  gradeBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: BorderRadius.full,
    ...Shadows.sm,
  },
  gradeText: { fontSize: 9, color: Colors.white, fontWeight: '800' },
  deliveryBadge: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    borderRadius: 12,
    padding: 5,
  },
  aiBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(0,0,0,0.65)',
    borderRadius: 12,
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
  aiText: { fontSize: 10 },
  content: { padding: Spacing.sm },
  cropName: { fontSize: FontSize.md, fontWeight: '800', letterSpacing: -0.2 },
  farmerName: { fontSize: FontSize.xs, marginTop: 2, fontWeight: '500' },
  ratingRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  rating: { fontSize: FontSize.xs, fontWeight: '700', marginLeft: 3 },
  distance: { fontSize: FontSize.xs, fontWeight: '500' },
  priceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
  },
  price: { fontSize: FontSize.md, fontWeight: '800' },
  qty: {
    fontSize: FontSize.xs,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: BorderRadius.xs,
    fontWeight: '700',
  },
  aiBox: {
    marginTop: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: BorderRadius.xs,
  },
  aiRecommend: { fontSize: 9, fontWeight: '700' },
  offerBtn: {
    borderRadius: BorderRadius.md,
    paddingVertical: 8,
    alignItems: 'center',
    marginTop: 8,
    ...Shadows.sm,
  },
  offerBtnText: { fontSize: FontSize.xs, color: Colors.white, fontWeight: '800' },
});

