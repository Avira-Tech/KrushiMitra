import React from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useApp } from '../../store/AppContext';
import { BorderRadius, FontSize, Spacing } from '../../constants/theme';
import { DynamicText } from '../shared/DynamicText';
import { Button } from './Button';

interface EmptyStateProps {
  icon?: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
  style?: ViewStyle;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon = 'leaf-outline',
  title,
  subtitle,
  actionLabel,
  onAction,
  style,
}) => {
  const { getColors } = useApp();
  const colors = getColors();

  return (
    <View style={[styles.container, style]}>
      <View style={[styles.iconCircle, { backgroundColor: colors.surfaceVariant }]}>
        <Ionicons name={icon} size={36} color={colors.primary} />
      </View>
      <DynamicText style={[styles.title, { color: colors.text }]}>{title}</DynamicText>
      {subtitle && (
        <DynamicText style={[styles.subtitle, { color: colors.textSecondary }]}>
          {subtitle}
        </DynamicText>
      )}
      {actionLabel && onAction && (
        <Button
          title={actionLabel}
          onPress={onAction}
          variant="primary"
          size="md"
          style={styles.button}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.xl,
    paddingHorizontal: Spacing.lg,
  },
  iconCircle: {
    width: 72,
    height: 72,
    borderRadius: BorderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  title: {
    fontSize: FontSize.lg,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 6,
  },
  subtitle: {
    fontSize: FontSize.sm,
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 320,
  },
  button: {
    marginTop: Spacing.md,
    minWidth: 160,
  },
});

export default EmptyState;
