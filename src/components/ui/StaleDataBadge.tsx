import React from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useApp } from '../../store/AppContext';
import { BorderRadius, Typography } from '../../constants/theme';
import { DynamicText } from '../shared/DynamicText';

interface StaleDataBadgeProps {
  updatedAt?: string | number | Date | null;
  ttlMinutes?: number;
  style?: ViewStyle;
}

/**
 * Displays freshness status for Mandi prices and Weather cards.
 * Highlights stale data in amber when age exceeds `ttlMinutes` (default 30 min).
 */
export const StaleDataBadge: React.FC<StaleDataBadgeProps> = ({
  updatedAt,
  ttlMinutes = 30,
  style,
}) => {
  const { getColors } = useApp();
  const colors = getColors();

  const timestamp = updatedAt ? new Date(updatedAt).getTime() : 0;
  const ageMinutes = timestamp > 0 ? Math.max(0, Math.floor((Date.now() - timestamp) / 60000)) : null;
  const isStale = ageMinutes === null || ageMinutes > ttlMinutes;

  const label =
    ageMinutes === null
      ? 'Cached'
      : ageMinutes < 1
        ? 'Live'
        : ageMinutes < 60
          ? `${isStale ? 'Stale · ' : ''}${ageMinutes}m ago`
          : `${isStale ? 'Stale · ' : ''}${Math.floor(ageMinutes / 60)}h ago`;

  const bg = isStale ? colors.warningLight : colors.successLight;
  const fg = isStale ? colors.warning : colors.success;

  return (
    <View style={[styles.badge, { backgroundColor: bg }, style]}>
      <Ionicons name={isStale ? 'time-outline' : 'radio-button-on'} size={11} color={fg} />
      <DynamicText style={[styles.text, Typography.tabular, { color: fg }]}>
        {label}
      </DynamicText>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: BorderRadius.full,
    gap: 4,
  },
  text: {
    fontSize: 10,
    fontWeight: '700',
  },
});

export default StaleDataBadge;
