import React, { useState, useEffect, useMemo } from 'react';
import { Text, TextProps, ActivityIndicator } from 'react-native';
import { useApp } from '../../store/AppContext';
import { translateText } from '../../services/translateService';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface DynamicTextProps extends TextProps {
  children: React.ReactNode;
  autoTranslate?: boolean;
}

/**
 * DynamicText Component
 *
 * Automatically translates the provided children string using Google Translate API
 * based on the global application language state.
 */
export const DynamicText: React.FC<DynamicTextProps> = ({
  children,
  autoTranslate = true,
  style,
  ...props
}) => {
  const { state, getColors } = useApp();
  const colors = getColors();
  const targetLanguage = state.language || 'en';
  const [translatedText, setTranslatedText] = useState<any>(children);
  const [loading, setLoading] = useState<boolean>(false);

  const isString = typeof children === 'string';
  const cacheKey = useMemo(() => {
    if (!isString) return '';
    return `trans_${targetLanguage}_${(children as string).replace(/\s+/g, '_').toLowerCase()}`;
  }, [children, targetLanguage, isString]);

  useEffect(() => {
    // Skip if not a string, language is English, or auto-translate is disabled
    if (!isString || targetLanguage === 'en' || !autoTranslate) {
      setTranslatedText(children);
      return;
    }

    const performTranslation = async () => {
      try {
        const textToTranslate = children as string;

        // 1. Check Cache
        const cached = await AsyncStorage.getItem(cacheKey);
        if (cached) {
          setTranslatedText(cached);
          return;
        }

        // 2. Call API
        setLoading(true);
        const result = await translateText(textToTranslate, targetLanguage);

        // 3. Save to Cache
        if (result && result !== textToTranslate) {
          await AsyncStorage.setItem(cacheKey, result);
          setTranslatedText(result);
        }
      } catch (err) {
        console.error('[DynamicText] Translation Error:', err);
        setTranslatedText(children);
      } finally {
        setLoading(false);
      }
    };

    performTranslation();
  }, [children, targetLanguage, autoTranslate, cacheKey, isString]);

  if (loading && !translatedText) {
    return <ActivityIndicator size="small" color={(style as any)?.color || colors.textSecondary} />;
  }

  const combinedStyle = [{ color: colors.text }, style];

  return (
    <Text style={combinedStyle} {...props}>
      {translatedText}
    </Text>
  );
};
