'use strict';
const { sanitizeForLLM } = require('../utils/piiSanitizer');

const CROP_KEYWORDS = [
  { canonical: 'Wheat', patterns: ['wheat', 'gehu', 'gehun', 'गेहूं', 'ઘઉં', 'गहू'] },
  { canonical: 'Cotton', patterns: ['cotton', 'kapas', 'कपास', 'કપાસ', 'कापूस'] },
  { canonical: 'Onion', patterns: ['onion', 'pyaz', 'kanda', 'प्याज', 'ડુંગળી', 'कांदा'] },
  { canonical: 'Rice', patterns: ['rice', 'chawal', 'dhan', 'चावल', 'ચોખા', 'तांदूळ'] },
  { canonical: 'Soybean', patterns: ['soybean', 'soya', 'सोयाबीन', 'સોયાબીન'] },
  { canonical: 'Potato', patterns: ['potato', 'aloo', 'आलू', 'બટાકા', 'बटाटा'] },
  { canonical: 'Tomato', patterns: ['tomato', 'tamatar', 'टमाटर', 'ટામેટા'] },
  { canonical: 'Groundnut', patterns: ['groundnut', 'peanut', 'mungfali', 'मूंगफली', 'મગફળી'] },
];

function extractNumberAfter(text, regex) {
  const match = text.match(regex);
  return match ? Number(match[1]) : null;
}

/**
 * Deterministic multilingual fallback NLU parser for English, Hindi, Gujarati, and Marathi.
 */
function parseMitraDeterministic(cleanText, role) {
  const lower = cleanText.toLowerCase();

  const matchedCrop = CROP_KEYWORDS.find((c) =>
    c.patterns.some((p) => lower.includes(p.toLowerCase())),
  );
  const cropName = matchedCrop ? matchedCrop.canonical : 'Wheat';

  const qty =
    extractNumberAfter(lower, /(\d+(?:\.\d+)?)\s*(?:kg|kilo|kilogram|किलो|કિલો|टन|ton|qtl)/i) ||
    100;
  const price =
    extractNumberAfter(lower, /(?:@|at|rs\.?|₹|rupees?|रुपये|રૂપિયા|रुपये)\s*(\d+(?:\.\d+)?)/i) ||
    extractNumberAfter(lower, /(\d+(?:\.\d+)?)\s*(?:\/kg|per\s*kg|rs|₹|rupees?|रुपये|રૂપિયા)/i) ||
    30;

  const gradeMatch = lower.match(/\bgrade\s*([abc])\b/i);
  const quality = gradeMatch ? gradeMatch[1].toUpperCase() : 'A';

  // Farmer intents
  if (
    role === 'farmer' &&
    /(create|add|sell|list|post|बेच|बना|ઉમેરો|વેચ|टाका|विक)/i.test(lower)
  ) {
    return {
      intent: 'CREATE_CROP',
      summary: `Create ${cropName} listing: ${qty} kg at ₹${price}/kg (Grade ${quality})`,
      requiresConfirmation: true,
      draftPayload: {
        name: cropName,
        category: 'Grains',
        quantity: qty,
        pricePerKg: price,
        quality,
        description: `Listed via Hey Mitra Assistant (${cleanText})`,
      },
      navigateTo: 'AddCrop',
    };
  }

  // Buyer intents
  if (
    role === 'buyer' &&
    /(offer|bid|buy|purchase|खरीद|ઓફર|ખરીદ)/i.test(lower)
  ) {
    return {
      intent: 'SEARCH_MARKET',
      summary: `Search marketplace for ${cropName} (${qty} kg around ₹${price}/kg)`,
      requiresConfirmation: false,
      draftPayload: { search: cropName, quantity: qty, pricePerKg: price },
      navigateTo: 'Marketplace',
    };
  }

  // Logistics intents
  if (
    role === 'logistics' &&
    /(job|trip|truck|load|deliver|गाड़ी|ट्रक|કામ|ટ્રક)/i.test(lower)
  ) {
    return {
      intent: 'OPEN_LOGISTICS_JOBS',
      summary: 'Open available transport jobs board',
      requiresConfirmation: false,
      draftPayload: {},
      navigateTo: 'LogisticsJobs',
    };
  }

  // Admin intents
  if (role === 'admin' && /(dispute|kyc|approve|pending|विवाद|મંજૂરી)/i.test(lower)) {
    const isDispute = /dispute|विवाद/i.test(lower);
    return {
      intent: isDispute ? 'OPEN_DISPUTES' : 'OPEN_ADMIN_USERS',
      summary: isDispute ? 'Open Admin Dispute Resolution split-screen' : 'Open Admin User & KYC queue',
      requiresConfirmation: false,
      draftPayload: {},
      navigateTo: isDispute ? 'AdminDisputeResolution' : 'AdminUsers',
    };
  }

  // Shared intents across all roles
  if (/(mandi|bhav|price|rate|मंडी|भाव|ભાવ|बाजार)/i.test(lower)) {
    return {
      intent: 'OPEN_MANDI',
      summary: `Check live APMC Mandi prices for ${cropName}`,
      requiresConfirmation: false,
      draftPayload: { crop: cropName },
      navigateTo: 'MandiPrices',
    };
  }
  if (/(weather|rain|मौसम|बारिश|હવામાન|पाऊस)/i.test(lower)) {
    return {
      intent: 'OPEN_WEATHER',
      summary: 'Open local weather forecast',
      requiresConfirmation: false,
      draftPayload: {},
      navigateTo: 'Weather',
    };
  }
  if (/(track|delivery|order|ट्रैक|डिलीवरी|ટ્રેક)/i.test(lower)) {
    return {
      intent: 'OPEN_TRACKING',
      summary: 'Open live delivery tracking',
      requiresConfirmation: false,
      draftPayload: {},
      navigateTo: 'TrackDelivery',
    };
  }
  if (/(offer|negotiation|contract|ऑफर|करार)/i.test(lower)) {
    return {
      intent: 'OPEN_OFFERS',
      summary: 'Open Offers & Negotiations',
      requiresConfirmation: false,
      draftPayload: {},
      navigateTo: 'Offers',
    };
  }

  return {
    intent: 'OPEN_MARKETPLACE',
    summary: `Search KrushiMitra for "${cleanText}"`,
    requiresConfirmation: false,
    draftPayload: { search: matchedCrop ? cropName : cleanText },
    navigateTo: 'Marketplace',
  };
}

/**
 * Parse a natural-language "Hey Mitra" command using Gemini (when configured)
 * with instant multilingual deterministic fallback.
 */
async function parseMitraCommand({ commandText, language = 'en', role = 'farmer' }) {
  const cleanText = sanitizeForLLM(commandText);
  if (!cleanText) {
    const err = new Error('Please enter or speak a command for Mitra');
    err.statusCode = 400;
    throw err;
  }

  const fallback = parseMitraDeterministic(cleanText, role);

  if (process.env.GEMINI_API_KEY) {
    try {
      const { GoogleGenAI } = require('@google/genai');
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const prompt = `You are "Hey Mitra", an agricultural marketplace assistant.
User role: ${role}. Language: ${language}.
User command: "${cleanText}"
Return ONLY strict JSON with keys:
- intent: one of ["CREATE_CROP","SEARCH_MARKET","OPEN_MANDI","OPEN_WEATHER","OPEN_OFFERS","OPEN_TRACKING","OPEN_LOGISTICS_JOBS","OPEN_DISPUTES","OPEN_ADMIN_USERS","OPEN_MARKETPLACE"]
- summary: concise 1-sentence summary in user's language or simple English
- requiresConfirmation: boolean (true ONLY for CREATE_CROP)
- draftPayload: object (for CREATE_CROP include {name, category, quantity, pricePerKg, quality})
- navigateTo: screen name string`;

      const response = await ai.models.generateContent({
        model: 'gemini-2.0-flash',
        contents: prompt,
      });
      const raw = response?.text || '';
      const jsonMatch = raw.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        if (parsed && parsed.intent && parsed.summary) {
          return {
            ...fallback,
            ...parsed,
            draftPayload: parsed.draftPayload || fallback.draftPayload,
          };
        }
      }
    } catch {
      // Fallback cleanly to deterministic NLU
    }
  }

  return fallback;
}

module.exports = {
  parseMitraCommand,
  parseMitraDeterministic,
};
