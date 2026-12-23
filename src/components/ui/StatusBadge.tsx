import React from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useApp } from '../../store/AppContext';
import { BorderRadius, FontSize } from '../../constants/theme';
import { DynamicText } from '../shared/DynamicText';

export type StatusType =
  | 'pending'
  | 'under_review'
  | 'approved'
  | 'rejected'
  | 'accepted'
  | 'countered'
  | 'cancelled'
  | 'scheduled'
  | 'picked_up'
  | 'in_transit'
  | 'delivered'
  | 'active'
  | 'suspended'
  | 'banned';

interface StatusBadgeProps {
  status: StatusType | string;
  label?: string;
  compact?: boolean;
  style?: ViewStyle;
}

const STATUS_META: Record<
  string,
  { label: string; tone: 'success' | 'warning' | 'error' | 'info'; icon: keyof typeof Ionicons.glyphMap }
> = {
  approved: { label: 'Approved', tone: 'success', icon: 'checkmark-circle' },
  accepted: { label: 'Accepted', tone: 'success', icon: 'checkmark-circle' },
  delivered: { label: 'Delivered', tone: 'success', icon: 'checkmark-done-circle' },
  active: { label: 'Active', tone: 'success', icon: 'radio-button-on' },
  pending: { label: 'Pending', tone: 'warning', icon: 'time' },
  under_review: { label: 'Under Review', tone: 'info', icon: 'document-text' },
  countered: { label: 'Countered', tone: 'warning', icon: 'swap-horizontal' },
  scheduled: { label: 'Scheduled', tone: 'info', icon: 'calendar' },
  picked_up: { label: 'Picked Up', tone: 'info', icon: 'cube' },
  in_transit: { label: 'In Transit', tone: 'info', icon: 'navigate' },
  rejected: { label: 'Rejected', tone: 'error', icon: 'close-circle' },
  cancelled: { label: 'Cancelled', tone: 'error', icon: 'ban' },
  suspended: { label: 'Suspended', tone: 'warning', icon: 'pause-circle' },
  banned: { label: 'Banned', tone: 'error', icon: 'shield' },
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  status,
  label,
  compact = false,
  style,
}) => {
  const { getColors } = useApp();
  const colors = getColors();

  const key = String(status || 'pending').toLowerCase();
  const meta = STATUS_META[key] || {
    label: status || 'Pending',
    tone: 'info',
    icon: 'information-circle' as const,
  };

  const palette = {
    success: { bg: colors.successLight, fg: colors.success },
    warning: { bg: colors.warningLight, fg: colors.warning },
    error: { bg: colors.errorLight, fg: colors.error },
    info: { bg: colors.infoLight, fg: colors.info },
  }[meta.tone];

  return (
    <View
      style={[
        styles.badge,
        compact ? styles.compact : null,
        { backgroundColor: palette.bg },
        style,
      ]}
    >
      <Ionicons name={meta.icon} size={compact ? 11 : 13} color={palette.fg} />
      <DynamicText
        style={[
          styles.text,
          compact ? styles.textCompact : null,
          { color: palette.fg },
        ]}
        numberOfLines={1}
      >
        {label || meta.label}
      </DynamicText>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: BorderRadius.full,
    gap: 5,
  },
  compact: {
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  text: {
    fontSize: FontSize.xs,
    fontWeight: '700',
  },
  textCompact: {
    fontSize: 10,
  },
});

export default StatusBadge;
