import React from 'react';
import { View, StyleSheet } from 'react-native';
import Skeleton from '../shared/Skeleton';
import { useApp } from '../../store/AppContext';
import { BorderRadius, Spacing } from '../../constants/theme';

export const KpiSkeletonRow: React.FC<{ count?: number }> = ({ count = 3 }) => {
  const { getColors } = useApp();
  const colors = getColors();

  return (
    <View style={styles.kpiRow}>
      {Array.from({ length: count }).map((_, idx) => (
        <View
          key={idx}
          style={[
            styles.kpiCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Skeleton width={36} height={36} variant="circle" />
          <Skeleton width="70%" height={20} style={styles.mt8} />
          <Skeleton width="50%" height={12} style={styles.mt6} />
        </View>
      ))}
    </View>
  );
};

export const CropCardSkeleton: React.FC = () => {
  const { getColors } = useApp();
  const colors = getColors();

  return (
    <View
      style={[
        styles.cropCard,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <Skeleton width="100%" height={130} />
      <View style={styles.cropBody}>
        <Skeleton width="80%" height={16} />
        <Skeleton width="55%" height={12} style={styles.mt6} />
        <View style={styles.rowBetween}>
          <Skeleton width={70} height={18} />
          <Skeleton width={44} height={18} />
        </View>
        <Skeleton width="100%" height={40} style={styles.mt10} />
      </View>
    </View>
  );
};

export const ListSkeleton: React.FC<{ rows?: number }> = ({ rows = 4 }) => {
  const { getColors } = useApp();
  const colors = getColors();

  return (
    <View style={styles.listWrap}>
      {Array.from({ length: rows }).map((_, idx) => (
        <View
          key={idx}
          style={[
            styles.listRow,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Skeleton width={46} height={46} variant="circle" />
          <View style={styles.listText}>
            <Skeleton width="65%" height={15} />
            <Skeleton width="45%" height={12} style={styles.mt6} />
          </View>
          <Skeleton width={64} height={26} />
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  kpiRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
  },
  kpiCard: {
    flex: 1,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
  },
  cropCard: {
    flex: 1,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: Spacing.sm,
  },
  cropBody: {
    padding: Spacing.sm,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  listWrap: {
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    gap: 12,
  },
  listText: {
    flex: 1,
  },
  mt6: { marginTop: 6 },
  mt8: { marginTop: 8 },
  mt10: { marginTop: 10 },
});
