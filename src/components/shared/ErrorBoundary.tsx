import React, { Component, ErrorInfo, ReactNode } from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { BorderRadius, Colors, FontSize, Spacing } from '../../constants/theme';
import { DynamicText } from './DynamicText';

interface Props {
  children: ReactNode;
  onReset?: () => void;
}

interface State {
  hasError: boolean;
  errorRef: string;
}

/**
 * Scrub potential PII (phones, 12-digit IDs, tokens) before logging or displaying error refs.
 */
function scrubPII(input: string): string {
  return String(input || '')
    .replace(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, '[ID Redacted]')
    .replace(/\b[6-9]\d{9}\b/g, '[Phone Redacted]')
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, 'Bearer [Token Redacted]');
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, errorRef: '' };
  }

  static getDerivedStateFromError(_: Error): State {
    return {
      hasError: true,
      errorRef: `ERR-${Date.now().toString(36).toUpperCase()}`,
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    if (__DEV__) {
      console.error('[ErrorBoundary]', scrubPII(error.message), info.componentStack);
    }
  }

  handleRetry = () => {
    this.setState({ hasError: false, errorRef: '' });
    this.props.onReset?.();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <View style={styles.container}>
        <View style={styles.card}>
          <View style={styles.iconWrap}>
            <Ionicons name="shield-checkmark" size={36} color={Colors.error} />
          </View>
          <DynamicText style={styles.title}>Something went wrong</DynamicText>
          <DynamicText style={styles.subtitle}>
            We prevented a crash and kept your data safe. Please tap below to recover.
          </DynamicText>
          <DynamicText style={styles.ref}>Ref: {this.state.errorRef}</DynamicText>
          <TouchableOpacity style={styles.btn} onPress={this.handleRetry} activeOpacity={0.85}>
            <DynamicText style={styles.btnText}>Reload Screen</DynamicText>
          </TouchableOpacity>
        </View>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    alignItems: 'center',
  },
  iconWrap: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: Colors.errorLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  title: {
    fontSize: FontSize.xl,
    fontWeight: '800',
    color: Colors.text,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: Spacing.sm,
  },
  ref: {
    fontSize: FontSize.xs,
    color: Colors.textLight,
    marginBottom: Spacing.md,
  },
  btn: {
    minHeight: 48,
    paddingHorizontal: 24,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: {
    color: '#FFFFFF',
    fontSize: FontSize.md,
    fontWeight: '700',
  },
});

export default ErrorBoundary;
