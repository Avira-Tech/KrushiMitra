import { TextStyle } from 'react-native';
import { rf, rp, rs } from '../utils/responsive';

export const Breakpoints = {
  mobileMax: 599,
  tabletPortraitMin: 600,
  tabletLandscapeMin: 900,
} as const;

export const TouchTarget = {
  minSize: 48,
} as const;

export const Colors = {
  // Primary: Deep Emerald Green
  primary: '#166534',
  primaryLight: '#15803D',
  primaryDark: '#0D3B10',

  // Secondary / Accent: Harvest Amber
  secondary: '#D97706',
  secondaryLight: '#F59E0B',
  accent: '#D97706',

  // Surfaces & Backgrounds
  background: '#F8FAF9',
  surface: '#FFFFFF',
  surfaceVariant: '#ECFDF5',

  // Typography
  text: '#0F1F14',
  textSecondary: '#47554B',
  textLight: '#6B7C70',
  border: '#DCE6DF',

  // Semantic
  error: '#DC2626',
  errorLight: '#FEF2F2',
  success: '#16A34A',
  successLight: '#ECFDF5',
  warning: '#CA8A04',
  warningLight: '#FEFCE8',
  info: '#2563EB',
  infoLight: '#EFF6FF',

  // Base
  white: '#FFFFFF',
  black: '#000000',
  overlay: 'rgba(15, 23, 18, 0.55)',
  cardShadow: 'rgba(22, 101, 52, 0.08)',

  // Role Accents
  farmerGreen: '#166534',
  farmerLight: '#ECFDF5',
  farmerDark: '#0D3B10',
  buyerBlue: '#2563EB',
  buyerLight: '#EFF6FF',
  buyerDark: '#1E40AF',
  adminPurple: '#6D28D9',
  adminLight: '#F5F3FF',
  adminDark: '#4C1D95',
  logisticsOrange: '#D97706',
  logisticsLight: '#FFFBEB',
  logisticsDark: '#92400E',

  gold: '#F59E0B',
  gradientStart: '#0D3B10',
  gradientEnd: '#15803D',
  isDark: false,
};

export const DarkColors = {
  ...Colors,
  primary: '#22C55E',
  primaryLight: '#4ADE80',
  primaryDark: '#166534',
  secondary: '#F59E0B',
  secondaryLight: '#FBBF24',
  accent: '#F59E0B',
  background: '#0F1712',
  surface: '#1A241E',
  surfaceVariant: '#233128',
  text: '#F1F5F2',
  textSecondary: '#A7B8AC',
  textLight: '#7A8C7F',
  border: '#2B3B31',
  errorLight: '#3B1818',
  successLight: '#132D1E',
  warningLight: '#332A12',
  infoLight: '#17253D',
  farmerLight: '#132D1E',
  buyerLight: '#17253D',
  adminLight: '#281B3D',
  logisticsLight: '#332412',
  cardShadow: 'rgba(0, 0, 0, 0.55)',
  white: '#FFFFFF',
  gradientStart: '#0F1712',
  gradientEnd: '#166534',
  isDark: true,
};

export type ThemeColors = typeof Colors;

/** Responsive spacing — scales with screen size */
export const Spacing = {
  xs: rp(4),
  sm: rp(8),
  md: rp(16),
  lg: rp(24),
  xl: rp(32),
  xxl: rp(48),
};

/** Responsive font sizes — scale moderately across device sizes */
export const FontSize = {
  xs: rf(10),
  sm: rf(12),
  md: rf(14),
  lg: rf(16),
  xl: rf(18),
  xxl: rf(22),
  xxxl: rf(28),
  display: rf(36),
};

/** Typography presets including tabular numerals for live prices & quantities */
export const Typography: Record<string, TextStyle> = {
  tabular: {
    fontVariant: ['tabular-nums'],
  },
  priceLarge: {
    fontSize: rf(22),
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.3,
  },
  priceMedium: {
    fontSize: rf(16),
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  heading1: {
    fontSize: rf(24),
    fontWeight: '800',
    lineHeight: rf(32),
    letterSpacing: -0.4,
  },
  heading2: {
    fontSize: rf(18),
    fontWeight: '700',
    lineHeight: rf(26),
  },
  body: {
    fontSize: rf(14),
    fontWeight: '400',
    lineHeight: rf(21),
  },
  label: {
    fontSize: rf(12),
    fontWeight: '600',
    lineHeight: rf(16),
  },
};

/** Responsive border radii */
export const BorderRadius = {
  xs: rs(4),
  sm: rs(8),
  md: rs(14),
  lg: rs(20),
  xl: rs(28),
  full: 999,
};

export const Shadows = {
  sm: {
    shadowColor: '#166534',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  md: {
    shadowColor: '#166534',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 4,
  },
  lg: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.14,
    shadowRadius: 20,
    elevation: 8,
  },
  glow: {
    shadowColor: '#16A34A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 6,
  },
};
