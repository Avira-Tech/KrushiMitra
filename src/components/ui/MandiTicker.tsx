import React from 'react';
import { View, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useApp } from '../../store/AppContext';
import { BorderRadius, FontSize, Shadows, Spacing, Typography } from '../../constants/theme';
import { DynamicText } from '../shared/DynamicText';
import { StaleDataBadge } from './StaleDataBadge';

export interface MandiTickerItem {
  id?: string;
  commodity?: string;
  crop?: string;
  market?: string;
  mandi?: string;
  modalPrice?: number;
  price?: number;
  changePercent?: number;
}

interface MandiTickerProps {
  items: MandiTickerItem[];
  updatedAt?: string | number | Date | null;
  onItemPress?: (item: MandiTickerItem) => void;
  onViewAll?: () => void;
}

export const MandiTicker: React.FC<MandiTickerProps> = ({
  items,
  updatedAt,
  onItemPress,
  onViewAll,
}) => {
  const { getColors } = useApp();
  const colors = getColors();

  if (!items || items.length === 0) return null;

  return (
    <View style={styles.wrapper}>
      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <View style={[styles.liveDot, { backgroundColor: colors.success }]} />
          <DynamicText style={[styles.title, { color: colors.text }]}>
            Live APMC Mandi Bhav
          </DynamicText>
          <StaleDataBadge updatedAt={updatedAt ?? Date.now()} ttlMinutes={30} />
        </View>
        {onViewAll && (
          <TouchableOpacity onPress={onViewAll} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <DynamicText style={[styles.viewAll, { color: colors.primary }]}>
              View All →
            </DynamicText>
          </TouchableOpacity>
        )}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {items.slice(0, 10).map((item, idx) => {
          const name = item.commodity || item.crop || 'Commodity';
          const market = item.market || item.mandi || 'APMC';
          const price = Number(item.modalPrice ?? item.price ?? 0);
          const change = Number(item.changePercent ?? 0);
          const isUp = change >= 0;

          return (
            <TouchableOpacity
              key={item.id || `${name}-${idx}`}
              onPress={() => onItemPress?.(item)}
              activeOpacity={0.85}
              style={[
                styles.chip,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
                Shadows.sm,
              ]}
            >
              <View style={styles.chipTop}>
                <DynamicText style={[styles.cropName, { color: colors.text }]} numberOfLines={1}>
                  {name}
                </DynamicText>
                <View
                  style={[
                    styles.trendPill,
                    { backgroundColor: isUp ? colors.successLight : colors.errorLight },
                  ]}
                >
                  <Ionicons
                    name={isUp ? 'trending-up' : 'trending-down'}
                    size={11}
                    color={isUp ? colors.success : colors.error}
                  />
                  <DynamicText
                    style={[
                      styles.trendText,
                      Typography.tabular,
                      { color: isUp ? colors.success : colors.error },
                    ]}
                  >
                    {isUp ? '+' : ''}
                    {change.toFixed(1)}%
                  </DynamicText>
                </View>
              </View>

              <DynamicText
                style={[styles.priceText, Typography.tabular, { color: colors.primary }]}
              >
                ₹{price.toLocaleString('en-IN')}/qtl
              </DynamicText>
              <DynamicText style={[styles.marketText, { color: colors.textLight }]} numberOfLines={1}>
                {market}
              </DynamicText>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    marginVertical: Spacing.sm,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    marginBottom: Spacing.xs,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  title: {
    fontSize: FontSize.md,
    fontWeight: '700',
  },
  viewAll: {
    fontSize: FontSize.sm,
    fontWeight: '700',
  },
  scrollContent: {
    paddingHorizontal: Spacing.md,
    gap: 10,
    paddingVertical: 4,
  },
  chip: {
    width: 162,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    padding: 12,
  },
  chipTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
    gap: 6,
  },
  cropName: {
    fontSize: FontSize.sm,
    fontWeight: '700',
    flex: 1,
  },
  trendPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: BorderRadius.full,
    gap: 3,
  },
  trendText: {
    fontSize: 10,
    fontWeight: '700',
  },
  priceText: {
    fontSize: FontSize.lg,
    fontWeight: '800',
  },
  marketText: {
    fontSize: FontSize.xs,
    marginTop: 2,
  },
});

export default MandiTicker;
