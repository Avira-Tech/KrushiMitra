/**
 * responsive.ts
 *
 * Responsive scaling utilities for all screen sizes:
 *  - iPhone SE (320 × 568)
 *  - iPhone 12/13/14 (390 × 844)
 *  - iPhone 14 Pro Max (430 × 932)
 *  - iPad mini (768 × 1024)
 *  - iPad Pro 12.9" (1024 × 1366)
 *  - Android phones (360 – 480 px wide)
 *  - Android tablets (600 – 900 px wide)
 *
 * Usage:
 *   import { rs, rf, rp, sw, sh, isTablet, isSmallPhone } from '../utils/responsive';
 *
 *   fontSize: rf(16),        // responsive font size
 *   padding: rp(16),         // responsive padding/spacing
 *   width: sw(0.9),          // 90% of screen width
 *   height: sh(0.3),         // 30% of screen height
 */

import { Dimensions, PixelRatio, Platform } from 'react-native';

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('window');

// ─── Device classification ────────────────────────────────────────────────────
/** True when the device's shorter side is >= 600 dp (tablets / iPads) */
export const isTablet = Math.min(SCREEN_W, SCREEN_H) >= 600;

/** True for tiny phones (iPhone SE 1st gen, older Androids < 360 dp wide) */
export const isSmallPhone = SCREEN_W < 360;

/** True for large phones (iPhone Plus / Max, Pixel XL, etc. > 400 dp wide) */
export const isLargePhone = SCREEN_W >= 400 && !isTablet;

// ─── Base design dimensions (iPhone 12 = 390 × 844) ─────────────────────────
const BASE_W = 390;
const BASE_H = 844;

// ─── Core scale helpers ───────────────────────────────────────────────────────

/**
 * Horizontal scale — scales a value relative to screen width.
 * Good for widths, horizontal padding/margins.
 */
export const hs = (size: number): number => (SCREEN_W / BASE_W) * size;

/**
 * Vertical scale — scales a value relative to screen height.
 * Good for heights, vertical padding/margins.
 */
export const vs = (size: number): number => (SCREEN_H / BASE_H) * size;

/**
 * Moderate scale — weighted average of horizontal and vertical scale.
 * `factor` (0–1) controls how much scaling is applied (default 0.5 = 50%).
 * Use for values that should scale, but not as aggressively as pure hs/vs.
 */
export const ms = (size: number, factor = 0.5): number =>
  size + (hs(size) - size) * factor;

// ─── Convenience aliases ──────────────────────────────────────────────────────

/** Responsive spacing / padding / margin (moderate scale, factor 0.4) */
export const rp = (size: number): number => ms(size, 0.4);

/** Responsive font size (moderate scale, factor 0.35 — fonts scale less) */
export const rf = (size: number): number => ms(size, 0.35);

/**
 * Responsive size — generic moderate scale (factor 0.5).
 * Good for icon sizes, border radii, component dimensions.
 */
export const rs = (size: number): number => ms(size, 0.5);

// ─── Percentage helpers ───────────────────────────────────────────────────────

/** Returns `pct` percent of screen width (e.g. sw(0.9) → 90% width) */
export const sw = (pct: number): number => SCREEN_W * pct;

/** Returns `pct` percent of screen height (e.g. sh(0.2) → 20% height) */
export const sh = (pct: number): number => SCREEN_H * pct;

// ─── Grid helpers ─────────────────────────────────────────────────────────────

/**
 * Returns width for a grid column.
 * @param columns  Number of columns in the row
 * @param gap      Gap between columns (dp)
 * @param padding  Total horizontal padding on both sides (dp)
 */
export const gridColumnWidth = (columns: number, gap = 12, padding = 32): number =>
  (SCREEN_W - padding - gap * (columns - 1)) / columns;

// ─── iPad layout helpers ──────────────────────────────────────────────────────

/**
 * Constrain a width value on tablets so content doesn't stretch too wide.
 * @param value     Desired width on phones
 * @param maxWidth  Maximum width allowed on tablets (default 600)
 */
export const tabletConstrain = (value: number, maxWidth = 600): number =>
  isTablet ? Math.min(value, maxWidth) : value;

// ─── Safe area / status bar ───────────────────────────────────────────────────
export const STATUSBAR_HEIGHT =
  Platform.OS === 'android' ? (PixelRatio.roundToNearestPixel(24) || 24) : 0;

// ─── Export screen dimensions (live — use these instead of Dimensions.get) ───
export { SCREEN_W as screenWidth, SCREEN_H as screenHeight };
