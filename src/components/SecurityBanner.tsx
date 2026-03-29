import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Colors, FontSize, Spacing, BorderRadius } from '../constants/theme';
import { useApp } from '../store/AppContext';
import { DynamicText } from './shared/DynamicText';

export default function SecurityBanner() {
  const { getColors } = useApp();
  const colors = getColors();

  return (
    <View style={styles.container}>
      <View
        style={[
          styles.bubble,
          { backgroundColor: colors.info + '15', borderColor: colors.info + '30' },
        ]}
      >
        <Ionicons name="lock-closed" size={12} color={colors.textSecondary} style={styles.icon} />
        <DynamicText style={[styles.text, { color: colors.textSecondary }]}>
          Messages are end-to-end encrypted. No one outside of this chat, not even Krushimitra, can
          read them. Tap to learn more.
        </DynamicText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    marginVertical: Spacing.sm,
    paddingHorizontal: Spacing.xl,
  },
  bubble: {
    flexDirection: 'row',
    backgroundColor: '#E1F5FE', // Very light blue for "security feel"
    padding: 8,
    borderRadius: 10,
    alignItems: 'center',
    maxWidth: '95%',
    borderWidth: 1,
    borderColor: '#B3E5FC',
  },
  icon: {
    marginRight: 6,
  },
  text: {
    fontSize: 10,
    color: '#455A64',
    textAlign: 'center',
    flex: 1,
    lineHeight: 14,
    fontWeight: '500',
  },
});
