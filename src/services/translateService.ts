import axios from 'axios';

/**
 * translateService.ts
 *
 * Handles dynamic translations using the Google Translate API.
 * Uses EXPO_PUBLIC_GOOGLE_TRANSLATE_API_KEY from .env if available.
 */

const API_KEY = process.env.EXPO_PUBLIC_GOOGLE_TRANSLATE_API_KEY;
const BASE_URL = 'https://translation.googleapis.com/language/translate/v2';

let hasWarned = false;

// In-memory translation cache to eliminate redundant network calls
const translationCache = new Map<string, string>();

const getCacheKey = (text: string, lang: string) => `${lang}:${text.trim()}`;

export const translateText = async (text: string, targetLanguage: string): Promise<string> => {
  if (!text || !targetLanguage || targetLanguage === 'en') return text;

  const cacheKey = getCacheKey(text, targetLanguage);
  if (translationCache.has(cacheKey)) {
    return translationCache.get(cacheKey)!;
  }

  // If we don't have a key, we'll use MyMemory API (Free, no key required for small usage)
  if (!API_KEY) {
    try {
      if (__DEV__ && !hasWarned) {
        console.info(
          '[TranslateService] Using MyMemory API (Free Fallback) because Google API Key is missing.',
        );
        hasWarned = true;
      }

      const response = await axios.get(`https://api.mymemory.translated.net/get`, {
        params: {
          q: text,
          langpair: `en|${targetLanguage}`,
        },
      });

      if (response.data?.responseData?.translatedText) {
        const translated = response.data.responseData.translatedText;
        translationCache.set(cacheKey, translated);
        return translated;
      }
      return text;
    } catch (fallbackError) {
      return text;
    }
  }

  try {
    const response = await axios.post(`${BASE_URL}?key=${API_KEY}`, {
      q: text,
      target: targetLanguage,
    });

    if (response.data?.data?.translations?.[0]?.translatedText) {
      const translated = response.data.data.translations[0].translatedText;
      translationCache.set(cacheKey, translated);
      return translated;
    }
    return text;
  } catch (error) {
    console.error('[TranslateService] Translation Error:', error);
    return text;
  }
};

/**
 * Translates an array of strings in bulk.
 */
export const translateBulk = async (texts: string[], targetLanguage: string): Promise<string[]> => {
  if (!texts.length || targetLanguage === 'en') return texts;

  // Filter uncached
  const uncachedIndexes: number[] = [];
  const uncachedTexts: string[] = [];
  const result: string[] = new Array(texts.length);

  texts.forEach((text, i) => {
    const key = getCacheKey(text, targetLanguage);
    if (translationCache.has(key)) {
      result[i] = translationCache.get(key)!;
    } else {
      uncachedIndexes.push(i);
      uncachedTexts.push(text);
    }
  });

  if (uncachedTexts.length === 0) {
    return result;
  }

  if (!API_KEY) {
    try {
      const fetched = await Promise.all(uncachedTexts.map((t) => translateText(t, targetLanguage)));
      fetched.forEach((tr, i) => {
        result[uncachedIndexes[i]] = tr;
      });
      return result;
    } catch (err) {
      return texts;
    }
  }

  try {
    const response = await axios.post(`${BASE_URL}?key=${API_KEY}`, {
      q: uncachedTexts,
      target: targetLanguage,
    });

    const translations: string[] =
      response.data?.data?.translations?.map((t: any) => t.translatedText) || uncachedTexts;

    translations.forEach((tr, i) => {
      const origText = uncachedTexts[i];
      translationCache.set(getCacheKey(origText, targetLanguage), tr);
      result[uncachedIndexes[i]] = tr;
    });

    return result;
  } catch (error) {
    console.error('[TranslateService] Bulk Translation Error:', error);
    return texts;
  }
};

