import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, StatusBar } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors, FontSize, Spacing, Shadows, BorderRadius } from '../constants/theme';
import { useApp } from '../store/AppContext';

interface Props {
  title: string;
  subtitle?: string;
  showBack?: boolean;
  onBack?: () => void;
  rightIcon?: string;
  onRight?: () => void;
  showNotification?: boolean;
  transparent?: boolean;
}

export default function KrushiHeader({
  title,
  subtitle,
  showBack,
  onBack,
  rightIcon,
  onRight,
  showNotification,
  transparent,
}: Props) {
  const insets = useSafeAreaInsets();
  const { state } = useApp();

  if (transparent) {
    return (
      <View style={[styles.transparentContainer, { paddingTop: insets.top + 8 }]}>
        <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
        <View style={styles.row}>
          {showBack ? (
            <TouchableOpacity onPress={onBack} style={styles.iconTile} activeOpacity={0.8}>
              <Ionicons name="arrow-back" size={22} color={Colors.white} />
            </TouchableOpacity>
          ) : (
            <View style={styles.logoContainer}>
              <Text style={styles.logoIcon}>🌾</Text>
            </View>
          )}
          <View style={styles.titleContainer}>
            <Text style={styles.title} numberOfLines={1}>{title}</Text>
            {subtitle ? <Text style={styles.subtitle} numberOfLines={1}>{subtitle}</Text> : null}
          </View>
          <View style={styles.rightContainer}>
            {showNotification && (
              <TouchableOpacity style={styles.iconTile} activeOpacity={0.8}>
                <Ionicons name="notifications-outline" size={22} color={Colors.white} />
                {state.unreadCount > 0 && (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>
                      {state.unreadCount > 9 ? '9+' : state.unreadCount}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            )}
            {rightIcon && (
              <TouchableOpacity onPress={onRight} style={styles.iconTile} activeOpacity={0.8}>
                <Ionicons name={rightIcon as any} size={22} color={Colors.white} />
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>
    );
  }

  return (
    <LinearGradient
      colors={[Colors.gradientStart, Colors.primary]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.container, { paddingTop: insets.top + 8 }]}
    >
      <StatusBar barStyle="light-content" backgroundColor={Colors.gradientStart} translucent />
      <View style={styles.row}>
        {showBack ? (
          <TouchableOpacity onPress={onBack} style={styles.iconTile} activeOpacity={0.8}>
            <Ionicons name="arrow-back" size={22} color={Colors.white} />
          </TouchableOpacity>
        ) : (
          <View style={styles.logoContainer}>
            <Text style={styles.logoIcon}>🌾</Text>
          </View>
        )}
        <View style={styles.titleContainer}>
          <Text style={styles.title} numberOfLines={1}>{title}</Text>
          {subtitle ? <Text style={styles.subtitle} numberOfLines={1}>{subtitle}</Text> : null}
        </View>
        <View style={styles.rightContainer}>
          {showNotification && (
            <TouchableOpacity style={styles.iconTile} activeOpacity={0.8}>
              <Ionicons name="notifications-outline" size={22} color={Colors.white} />
              {state.unreadCount > 0 && (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>
                    {state.unreadCount > 9 ? '9+' : state.unreadCount}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          )}
          {rightIcon && (
            <TouchableOpacity onPress={onRight} style={styles.iconTile} activeOpacity={0.8}>
              <Ionicons name={rightIcon as any} size={22} color={Colors.white} />
            </TouchableOpacity>
          )}
        </View>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.md,
    borderBottomLeftRadius: BorderRadius.lg,
    borderBottomRightRadius: BorderRadius.lg,
    ...Shadows.md,
  },
  transparentContainer: {
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.md,
    backgroundColor: 'transparent',
  },
  row: { flexDirection: 'row', alignItems: 'center' },
  logoContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.18)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
  },
  logoIcon: { fontSize: 22 },
  iconTile: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.18)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
    position: 'relative',
  },
  titleContainer: { flex: 1, marginLeft: Spacing.sm, marginRight: Spacing.xs },
  title: { fontSize: FontSize.xl, fontWeight: '800', color: Colors.white, letterSpacing: -0.2 },
  subtitle: { fontSize: FontSize.xs, color: 'rgba(255,255,255,0.85)', marginTop: 1, fontWeight: '500' },
  rightContainer: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  badge: {
    position: 'absolute',
    top: -3,
    right: -3,
    backgroundColor: Colors.secondary,
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 3,
    borderWidth: 2,
    borderColor: Colors.primaryDark,
  },
  badgeText: { fontSize: 9, color: Colors.white, fontWeight: '900' },
});

