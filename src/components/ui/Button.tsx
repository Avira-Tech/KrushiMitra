import React from 'react';
import {
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  ViewStyle,
  TextStyle,
  Vibration,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useApp } from '../../store/AppContext';
import { BorderRadius, FontSize, Shadows, TouchTarget } from '../../constants/theme';
import { DynamicText } from '../shared/DynamicText';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: keyof typeof Ionicons.glyphMap;
  iconPosition?: 'left' | 'right';
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  haptic?: boolean;
  style?: ViewStyle;
  textStyle?: TextStyle;
}

export const Button: React.FC<ButtonProps> = ({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  iconPosition = 'left',
  loading = false,
  disabled = false,
  fullWidth = false,
  haptic = true,
  style,
  textStyle,
}) => {
  const { getColors } = useApp();
  const colors = getColors();

  const isDisabled = disabled || loading;

  const handlePress = () => {
    if (isDisabled) return;
    if (haptic) {
      try {
        Vibration.vibrate(10);
      } catch {
        // Ignore on unsupported environments
      }
    }
    onPress();
  };

  const bgMap: Record<ButtonVariant, string> = {
    primary: colors.primary,
    secondary: colors.secondary,
    outline: 'transparent',
    ghost: 'transparent',
    danger: colors.error,
  };

  const fgMap: Record<ButtonVariant, string> = {
    primary: '#FFFFFF',
    secondary: '#FFFFFF',
    outline: colors.primary,
    ghost: colors.primary,
    danger: '#FFFFFF',
  };

  const borderMap: Record<ButtonVariant, ViewStyle> = {
    primary: { borderWidth: 0 },
    secondary: { borderWidth: 0 },
    outline: { borderWidth: 1.5, borderColor: colors.primary },
    ghost: { borderWidth: 0 },
    danger: { borderWidth: 0 },
  };

  const heightMap: Record<ButtonSize, number> = {
    sm: TouchTarget.minSize,
    md: 50,
    lg: 56,
  };

  const fontSizeMap: Record<ButtonSize, number> = {
    sm: FontSize.sm,
    md: FontSize.md,
    lg: FontSize.lg,
  };

  const fgColor = fgMap[variant];

  return (
    <TouchableOpacity
      onPress={handlePress}
      disabled={isDisabled}
      activeOpacity={0.82}
      accessibilityRole="button"
      accessibilityLabel={title}
      style={[
        styles.base,
        {
          backgroundColor: bgMap[variant],
          minHeight: heightMap[size],
          opacity: isDisabled ? 0.55 : 1,
          alignSelf: fullWidth ? 'stretch' : 'auto',
        },
        borderMap[variant],
        variant === 'primary' || variant === 'secondary' ? Shadows.sm : null,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={fgColor} />
      ) : (
        <View style={styles.content}>
          {icon && iconPosition === 'left' && (
            <Ionicons name={icon} size={18} color={fgColor} style={styles.iconLeft} />
          )}
          <DynamicText
            style={[
              styles.label,
              { color: fgColor, fontSize: fontSizeMap[size] },
              textStyle,
            ]}
            numberOfLines={2}
          >
            {title}
          </DynamicText>
          {icon && iconPosition === 'right' && (
            <Ionicons name={icon} size={18} color={fgColor} style={styles.iconRight} />
          )}
        </View>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  base: {
    borderRadius: BorderRadius.md,
    paddingHorizontal: 18,
    paddingVertical: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontWeight: '700',
    textAlign: 'center',
    flexShrink: 1,
  },
  iconLeft: {
    marginRight: 8,
  },
  iconRight: {
    marginLeft: 8,
  },
});

export default Button;
