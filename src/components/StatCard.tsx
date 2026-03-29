import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { DynamicText } from './shared/DynamicText';
import { Colors, FontSize, Spacing, BorderRadius, Shadows } from '../constants/theme';
import { useApp } from '../store/AppContext';

interface Props {
  label: string;
  value: string;
  icon: string;
  color: string;
  trend?: string;
  trendUp?: boolean;
}

export default function StatCard({ label, value, icon, color, trend, trendUp }: Props) {
  const { getColors } = useApp();
  const colors = getColors();

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderLeftColor: color,
        },
      ]}
    >
      <View style={styles.topRow}>
        <View style={[styles.iconContainer, { backgroundColor: color + '18' }]}>
          <DynamicText style={styles.icon}>{icon}</DynamicText>
        </View>
        {trend && (
          <View
            style={[
              styles.trendBadge,
              {
                backgroundColor: trendUp ? colors.successLight : colors.errorLight,
              },
            ]}
          >
            <DynamicText
              style={[
                styles.trendText,
                { color: trendUp ? colors.success : colors.error },
              ]}
            >
              {trendUp ? '↑' : '↓'} {trend}
            </DynamicText>
          </View>
        )}
      </View>
      <View style={styles.content}>
        <DynamicText style={[styles.value, { color: colors.text }]} numberOfLines={1}>
          {value}
        </DynamicText>
        <DynamicText style={[styles.label, { color: colors.textSecondary }]} numberOfLines={1}>
          {label}
        </DynamicText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderLeftWidth: 4,
    ...Shadows.sm,
    margin: Spacing.xs,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.xs,
  },
  iconContainer: {
    width: 42,
    height: 42,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  icon: { fontSize: 20 },
  trendBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: BorderRadius.full,
  },
  trendText: {
    fontSize: FontSize.xs,
    fontWeight: '700',
  },
  content: {
    marginTop: Spacing.xs,
  },
  value: {
    fontSize: FontSize.xxl,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  label: {
    fontSize: FontSize.xs,
    marginTop: 2,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
});

