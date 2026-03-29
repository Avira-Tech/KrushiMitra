import React from 'react';
import { View, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { DynamicText } from './DynamicText';
import { useApp } from '../../store/AppContext';
import { Shadows } from '../../constants/theme';

interface PaginationProps {
  currentPage: number;
  totalItems: number;
  limit: number;
  onPageChange: (page: number) => void;
  onLimitChange?: (limit: number) => void;
}

export const PaginationControls: React.FC<PaginationProps> = ({
  currentPage,
  totalItems,
  limit,
  onPageChange,
  onLimitChange,
}) => {
  const { getColors } = useApp();
  const colors = getColors();

  const totalPages = Math.ceil(totalItems / limit) || 1;
  const limits = [10, 20, 50, 100];

  const renderPageNumbers = () => {
    const pages = [];
    const maxVisible = 5;
    
    let start = Math.max(1, currentPage - Math.floor(maxVisible / 2));
    let end = Math.min(totalPages, start + maxVisible - 1);
    
    if (end - start + 1 < maxVisible) {
      start = Math.max(1, end - maxVisible + 1);
    }

    for (let i = start; i <= end; i++) {
      pages.push(
        <TouchableOpacity
          key={i}
          onPress={() => onPageChange(i)}
          style={[
            styles.pageBtn,
            { backgroundColor: currentPage === i ? colors.primary : colors.surface },
            currentPage === i && Shadows.sm,
          ]}
        >
          <DynamicText
            style={[
              styles.pageText,
              { color: currentPage === i ? '#FFF' : colors.text },
            ]}
          >
            {i}
          </DynamicText>
        </TouchableOpacity>
      );
    }
    return pages;
  };

  return (
    <View style={styles.container}>
      <View style={styles.paginationRow}>
        <TouchableOpacity
          onPress={() => currentPage > 1 && onPageChange(currentPage - 1)}
          disabled={currentPage === 1}
          style={[styles.arrowBtn, { backgroundColor: colors.surface, opacity: currentPage === 1 ? 0.5 : 1 }]}
        >
          <Ionicons name="chevron-back" size={20} color={colors.text} />
        </TouchableOpacity>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pagesScroll}>
          {renderPageNumbers()}
        </ScrollView>

        <TouchableOpacity
          onPress={() => currentPage < totalPages && onPageChange(currentPage + 1)}
          disabled={currentPage === totalPages}
          style={[styles.arrowBtn, { backgroundColor: colors.surface, opacity: currentPage === totalPages ? 0.5 : 1 }]}
        >
          <Ionicons name="chevron-forward" size={20} color={colors.text} />
        </TouchableOpacity>
      </View>

      {onLimitChange && (
        <View style={styles.limitRow}>
          <DynamicText style={[styles.limitLabel, { color: colors.textSecondary }]}>Show:</DynamicText>
          <View style={styles.limitOptions}>
            {limits.map((l) => (
              <TouchableOpacity
                key={l}
                onPress={() => onLimitChange(l)}
                style={[
                  styles.limitBtn,
                  { backgroundColor: limit === l ? colors.primary + '15' : 'transparent', borderColor: limit === l ? colors.primary : 'transparent' },
                ]}
              >
                <DynamicText
                  style={[
                    styles.limitText,
                    { color: limit === l ? colors.primary : colors.textSecondary },
                  ]}
                >
                  {l}
                </DynamicText>
              </TouchableOpacity>
            ))}
          </View>
          <DynamicText style={[styles.totalLabel, { color: colors.textSecondary }]}>
            Total: {totalItems}
          </DynamicText>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 15,
    gap: 12,
  },
  paginationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  arrowBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    ...Shadows.sm,
  },
  pagesScroll: {
    gap: 8,
    paddingHorizontal: 5,
  },
  pageBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pageText: {
    fontSize: 14,
    fontWeight: '700',
  },
  limitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  limitLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  limitOptions: {
    flexDirection: 'row',
    gap: 5,
  },
  limitBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
  },
  limitText: {
    fontSize: 12,
    fontWeight: '800',
  },
  totalLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
});
