import React from 'react';
import {
  View,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  ViewStyle,
  Animated,
  RefreshControl,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import { Colors } from '../../constants/theme';
import { useApp } from '../../store/AppContext';
import { isTablet } from '../../utils/responsive';
import { OfflineStatusBanner } from './OfflineStatusBanner';

interface ScreenWrapperProps {
  children: React.ReactNode;
  style?: ViewStyle;
  contentContainerStyle?: ViewStyle;
  scrollable?: boolean;
  keyboardAware?: boolean;
  headerTransparent?: boolean;
  backgroundColor?: string;
  onScroll?: (event: any) => void;
  scrollEventThrottle?: number;
  footer?: React.ReactNode;
  keyboardVerticalOffset?: number;
  keyboardBehavior?: 'padding' | 'height' | 'position';
  refreshControl?: React.ReactElement;
  onRefresh?: () => void;
  refreshing?: boolean;
}

export const ScreenWrapper: React.FC<ScreenWrapperProps> = ({
  children,
  style,
  contentContainerStyle,
  scrollable = true,
  keyboardAware = true,
  headerTransparent = false,
  backgroundColor,
  onScroll,
  scrollEventThrottle = 16,
  footer,
  keyboardVerticalOffset = 0,
  keyboardBehavior,
  refreshControl,
  onRefresh,
  refreshing = false,
}) => {
  const insets = useSafeAreaInsets();
  const { state, getColors } = useApp();
  const colors = getColors();
  const bgColor = backgroundColor || colors.background;
  const isDark = colors.isDark;

  const Container = keyboardAware ? KeyboardAvoidingView : View;
  const ScrollContainer = keyboardAware ? KeyboardAwareScrollView : ScrollView;

  const computedRefreshControl = refreshControl || (onRefresh ? (
    <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} />
  ) : undefined);

  const content = scrollable ? (
    <ScrollContainer
      style={styles.scrollView}
      contentContainerStyle={[
        styles.scrollContent,
        isTablet && { maxWidth: 720, alignSelf: 'center', width: '100%' },
        contentContainerStyle,
      ]}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      onScroll={onScroll}
      scrollEventThrottle={scrollEventThrottle}
      enableOnAndroid={true}
      extraScrollHeight={Platform.OS === 'ios' ? 20 : 0}
      refreshControl={computedRefreshControl}
    >
      {children}
    </ScrollContainer>
  ) : (
    <View
      style={[
        styles.inner,
        isTablet && { maxWidth: 720, alignSelf: 'center', width: '100%' },
        contentContainerStyle,
      ]}
    >
      {children}
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: bgColor }, style]}>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor="transparent"
        translucent
      />
      <OfflineStatusBanner />
      <SafeAreaView
        style={styles.safeArea}
        edges={headerTransparent ? ['bottom', 'left', 'right'] : ['top', 'bottom', 'left', 'right']}
      >
        <Container
          style={{ flex: 1 }}
          behavior={keyboardBehavior || (Platform.OS === 'ios' ? 'padding' : undefined)}
          keyboardVerticalOffset={keyboardVerticalOffset}
        >
          {content}
          {footer}
        </Container>
      </SafeAreaView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  inner: {
    flex: 1,
  },
});
