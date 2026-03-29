import { rf, rp, rs } from '../utils/responsive';

export const Colors = {
  primary: '#1B5E20',
  primaryLight: '#388E3C',
  primaryDark: '#0D3B10',
  secondary: '#F57C00',
  secondaryLight: '#FF9800',
  accent: '#0097A7',
  background: '#F4F7F4',
  surface: '#FFFFFF',
  surfaceVariant: '#EBF4EB',
  text: '#112211',
  textSecondary: '#526652',
  textLight: '#738A73',
  border: '#DCE8DC',
  error: '#D32F2F',
  errorLight: '#FFEBEE',
  success: '#2E7D32',
  successLight: '#E8F5E9',
  warning: '#F57F17',
  warningLight: '#FFF8E1',
  info: '#0288D1',
  infoLight: '#E1F5FE',
  white: '#FFFFFF',
  black: '#000000',
  overlay: 'rgba(0,0,0,0.5)',
  cardShadow: 'rgba(27,94,32,0.08)',
  farmerGreen: '#1B5E20',
  farmerLight: '#F1F8E9',
  farmerDark: '#0D3B10',
  buyerBlue: '#1565C0',
  buyerLight: '#E3F2FD',
  buyerDark: '#0D47A1',
  adminPurple: '#6A1B9A',
  adminLight: '#F3E5F5',
  adminDark: '#4A148C',
  logisticsOrange: '#E65100',
  logisticsLight: '#FFF3E0',
  logisticsDark: '#BF360C',
  gold: '#FFD700',
  gradientStart: '#0D3B10',
  gradientEnd: '#2E7D32',
  isDark: false,
};

export const DarkColors = {
  ...Colors,
  background: '#0F170F',
  surface: '#182418',
  surfaceVariant: '#223322',
  text: '#F2F7F2',
  textSecondary: '#9EAF9E',
  textLight: '#728572',
  border: '#2A3C2A',
  cardShadow: 'rgba(0,0,0,0.5)',
  white: '#FFFFFF',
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
    shadowColor: '#1B5E20',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  md: {
    shadowColor: '#1B5E20',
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
    shadowColor: '#2E7D32',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 6,
  },
};


