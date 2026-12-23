import React from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useApp, Crop } from '../../store/AppContext';
import {
  BorderRadius,
  FontSize,
  Shadows,
  Spacing,
  TouchTarget,
  Typography,
} from '../../constants/theme';
import { DynamicText } from '../shared/DynamicText';

interface AgriCropCardProps {
  crop: Crop;
  onPress: () => void;
  onOffer?: () => void;
  showActions?: boolean;
  width?: number;
}

export const AgriCropCard: React.FC<AgriCropCardProps> = ({
  crop,
  onPress,
  onOffer,
  showActions = true,
  width,
}) => {
  const { getColors } = useApp();
  const colors = getColors();

  const qualityMap = {
    A: { bg: colors.success, label: 'Grade A' },
    B: { bg: colors.warning, label: 'Grade B' },
    C: { bg: colors.error, label: 'Grade C' },
  } as const;

  const quality = qualityMap[crop.quality] || qualityMap.A;
  const ratingValue =
    typeof crop.farmerRating === 'object' ? crop.farmerRating?.average : crop.farmerRating;

  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.88}
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          width: width ?? '100%',
        },
        Shadows.sm,
      ]}
    >
      <View style={styles.imageWrap}>
        <Image
          source={{ uri: crop.image }}
          style={styles.image}
          contentFit="cover"
          placeholder={{ uri: 'https://via.placeholder.com/300x180/ECFDF5/166534?text=Crop' }}
        />
        <View style={[styles.gradePill, { backgroundColor: quality.bg }]}>
          <DynamicText style={styles.gradeText}>{quality.label}</DynamicText>
        </View>
        {crop.deliveryAvailable && (
          <View style={[styles.deliveryPill, { backgroundColor: colors.info }]}>
            <Ionicons name="car" size={12} color="#FFFFFF" />
          </View>
        )}
      </View>

      <View style={styles.body}>
        <DynamicText style={[styles.title, { color: colors.text }]} numberOfLines={1}>
          {crop.name}
        </DynamicText>
        <DynamicText style={[styles.farmer, { color: colors.textSecondary }]} numberOfLines={1}>
          {crop.farmerName}
        </DynamicText>

        <View style={styles.metaRow}>
          <Ionicons name="star" size={12} color={colors.gold} />
          <DynamicText style={[styles.metaText, Typography.tabular, { color: colors.textSecondary }]}>
            {ratingValue ?? '4.8'}
          </DynamicText>
          {crop.distance !== undefined && (
            <DynamicText style={[styles.metaText, Typography.tabular, { color: colors.textLight }]}>
              {' · '}
              {crop.distance} km
            </DynamicText>
          )}
        </View>

        <View style={styles.priceRow}>
          <DynamicText style={[styles.price, Typography.tabular, { color: colors.primary }]}>
            ₹{crop.pricePerKg}/kg
          </DynamicText>
          <View style={[styles.qtyChip, { backgroundColor: colors.surfaceVariant }]}>
            <DynamicText style={[styles.qtyText, Typography.tabular, { color: colors.primary }]}>
              {(crop.quantity / 1000).toFixed(1)}T
            </DynamicText>
          </View>
        </View>

        {showActions && onOffer && (
          <TouchableOpacity
            onPress={onOffer}
            activeOpacity={0.85}
            style={[styles.offerBtn, { backgroundColor: colors.primary }]}
          >
            <Ionicons name="pricetag" size={14} color="#FFFFFF" />
            <DynamicText style={styles.offerText}>Make Offer</DynamicText>
          </TouchableOpacity>
        )}
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: Spacing.sm,
  },
  imageWrap: {
    width: '100%',
    aspectRatio: 16 / 10,
    position: 'relative',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  gradePill: {
    position: 'absolute',
    top: 8,
    left: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: BorderRadius.full,
  },
  gradeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  deliveryPill: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    padding: 12,
  },
  title: {
    fontSize: FontSize.md,
    fontWeight: '700',
  },
  farmer: {
    fontSize: FontSize.xs,
    marginTop: 2,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 6,
  },
  metaText: {
    fontSize: FontSize.xs,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  price: {
    fontSize: FontSize.lg,
    fontWeight: '800',
  },
  qtyChip: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: BorderRadius.sm,
  },
  qtyText: {
    fontSize: FontSize.xs,
    fontWeight: '700',
  },
  offerBtn: {
    marginTop: 10,
    minHeight: TouchTarget.minSize,
    borderRadius: BorderRadius.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  offerText: {
    color: '#FFFFFF',
    fontSize: FontSize.sm,
    fontWeight: '700',
  },
});

export default AgriCropCard;
