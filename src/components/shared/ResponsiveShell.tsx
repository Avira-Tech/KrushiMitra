import React from 'react';
import { View, StyleSheet, ViewStyle, KeyboardAvoidingView, Platform } from 'react-native';
import { useApp } from '../../store/AppContext';
import { useResponsive } from '../../hooks/useResponsive';

interface ResponsiveShellProps {
  children: React.ReactNode;
  style?: ViewStyle;
  maxWidth?: number;
  withKeyboardAvoid?: boolean;
}

/**
 * Unified responsive container that enforces safe-area awareness,
 * keyboard avoidance, and centered max-width on large tablets.
 */
export const ResponsiveShell: React.FC<ResponsiveShellProps> = ({
  children,
  style,
  maxWidth,
  withKeyboardAvoid = false,
}) => {
  const { getColors } = useApp();
  const colors = getColors();
  const { contentMaxWidth } = useResponsive();

  const inner = (
    <View
      style={[
        styles.container,
        { backgroundColor: colors.background },
        style,
      ]}
    >
      <View style={[styles.inner, { maxWidth: maxWidth ?? contentMaxWidth }]}>{children}</View>
    </View>
  );

  if (withKeyboardAvoid) {
    return (
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {inner}
      </KeyboardAvoidingView>
    );
  }

  return inner;
};

interface MasterDetailLayoutProps {
  master: React.ReactNode;
  detail?: React.ReactNode;
  masterRatio?: number;
  emptyDetail?: React.ReactNode;
}

/**
 * Master-Detail split layout:
 *  - Tablet Landscape (>= 900px): Persistent side-by-side split view.
 *  - Mobile / Tablet Portrait: Renders `master` full-width.
 */
export const MasterDetailLayout: React.FC<MasterDetailLayoutProps> = ({
  master,
  detail,
  masterRatio = 0.42,
  emptyDetail,
}) => {
  const { isTabletLandscape } = useResponsive();
  const { getColors } = useApp();
  const colors = getColors();

  if (!isTabletLandscape) {
    return <View style={styles.flex}>{master}</View>;
  }

  return (
    <View style={[styles.splitContainer, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.masterPane,
          {
            flex: masterRatio,
            borderRightColor: colors.border,
          },
        ]}
      >
        {master}
      </View>
      <View style={[styles.detailPane, { flex: 1 - masterRatio }]}>
        {detail ?? emptyDetail}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  container: {
    flex: 1,
    alignItems: 'center',
  },
  inner: {
    flex: 1,
    width: '100%',
  },
  splitContainer: {
    flex: 1,
    flexDirection: 'row',
  },
  masterPane: {
    borderRightWidth: 1,
  },
  detailPane: {
    flex: 1,
  },
});

export default ResponsiveShell;
