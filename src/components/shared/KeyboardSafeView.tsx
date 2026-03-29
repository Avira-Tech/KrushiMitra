import React from 'react';
import {
  KeyboardAvoidingView,
  ScrollView,
  Platform,
  StyleSheet,
  ScrollViewProps,
  KeyboardAvoidingViewProps,
} from 'react-native';

interface KeyboardSafeViewProps {
  children: React.ReactNode;
  scrollViewProps?: ScrollViewProps;
  keyboardAvoidingViewProps?: KeyboardAvoidingViewProps;
}

/**
 * A reusable component that ensures the keyboard doesn't obscure inputs
 * and allows for full scrolling.
 */
export default function KeyboardSafeView({
  children,
  scrollViewProps,
  keyboardAvoidingViewProps,
}: KeyboardSafeViewProps) {
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.container}
      {...keyboardAvoidingViewProps}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        automaticallyAdjustKeyboardInsets={true}
        {...scrollViewProps}
      >
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: Platform.OS === 'ios' ? 100 : 60, // Extra space for bottom-most inputs
  },
});
