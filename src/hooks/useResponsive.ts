import { useMemo } from 'react';
import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Breakpoints } from '../constants/theme';

export type ResponsiveBreakpoint = 'mobile' | 'tabletPortrait' | 'tabletLandscape';

export interface ResponsiveInfo {
  width: number;
  height: number;
  breakpoint: ResponsiveBreakpoint;
  isMobile: boolean;
  isTabletPortrait: boolean;
  isTabletLandscape: boolean;
  isTablet: boolean;
  columns: number;
  horizontalPadding: number;
  contentMaxWidth: number;
  insets: ReturnType<typeof useSafeAreaInsets>;
  gridItemWidth: (cols?: number, gap?: number, containerPadding?: number) => number;
}

/**
 * Reactive responsive layout hook driven by `useWindowDimensions` and safe-area insets.
 * Breakpoints:
 *  - mobile: < 600px
 *  - tabletPortrait: 600px - 899px
 *  - tabletLandscape: >= 900px
 */
export function useResponsive(): ResponsiveInfo {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  return useMemo(() => {
    const isMobile = width <= Breakpoints.mobileMax;
    const isTabletPortrait =
      width >= Breakpoints.tabletPortraitMin && width < Breakpoints.tabletLandscapeMin;
    const isTabletLandscape = width >= Breakpoints.tabletLandscapeMin;
    const isTablet = !isMobile;

    const breakpoint: ResponsiveBreakpoint = isTabletLandscape
      ? 'tabletLandscape'
      : isTabletPortrait
        ? 'tabletPortrait'
        : 'mobile';

    const columns = isTabletLandscape ? 3 : isTabletPortrait ? 2 : 1;
    const horizontalPadding = isTabletLandscape ? 28 : isTabletPortrait ? 24 : 16;
    const contentMaxWidth = isTabletLandscape ? 1280 : isTabletPortrait ? 840 : width;

    const gridItemWidth = (
      cols: number = columns,
      gap: number = 12,
      containerPadding: number = horizontalPadding * 2,
    ) => {
      const effectiveWidth = Math.min(width, contentMaxWidth);
      return Math.max(120, (effectiveWidth - containerPadding - gap * (cols - 1)) / cols);
    };

    return {
      width,
      height,
      breakpoint,
      isMobile,
      isTabletPortrait,
      isTabletLandscape,
      isTablet,
      columns,
      horizontalPadding,
      contentMaxWidth,
      insets,
      gridItemWidth,
    };
  }, [width, height, insets]);
}

export default useResponsive;
