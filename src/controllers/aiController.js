const { GoogleGenAI } = require('@google/genai');

const aiConfig = {
  apiKey: process.env.GEMINI_API_KEY || 'MISSING_API_KEY',
};

const ai = new GoogleGenAI(aiConfig);

/**
 * Predict optimal crop price based on image (if provided),
 * crop type, and current Mandi prices.
 * POST /api/crops/predict-price
 * Body: { imageUrl: string, cropName: string, currentMandiPrice: number, quality: string }
 */
exports.predictPrice = async (req, res) => {
  try {
    const { cropName, currentMandiPrice, quality, description } = req.body;

    if (!cropName) {
      return res
        .status(400)
        .json({ success: false, message: 'cropName is required for prediction' });
    }

    if (!process.env.GEMINI_API_KEY) {
      // Graceful fallback for demo/development if no key is provided
      const dummySuggestion = currentMandiPrice ? Number(currentMandiPrice) * 1.05 : 1500;
      return res.status(200).json({
        success: true,
        data: {
          suggestedPrice: Math.round(dummySuggestion),
          reasoning: 'AI API Key not configured. Using standard baseline plus 5% margin.',
        },
      });
    }

    const promptText = `
      You are an expert agricultural AI assistant.
      A farmer wants to sell a crop with the following details:
      - Crop Name: ${cropName}
      - Quality reported: ${quality || 'Standard'}
      - Current standard Mandi (Market) Price: ₹${currentMandiPrice || 'Unknown'} per quintal
      - Description: ${description || 'None'}
      
      Based on this information (and current typical market trends in India if Mandi price is unknown), suggest the BEST competitive price for the farmer to list this crop per quintal on a digital marketplace.
      Please consider a reasonable profit margin if quality is high.
      
      Return ONLY a valid JSON object with exact keys:
      {
        "suggestedPrice": <number>,
        "reasoning": "<short string explaining why this price is suggested>"
      }
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: promptText,
    });

    const text = response.text || '';
    // Extract JSON from potential markdown wrapping
    let jsonMatch = text.match(/```json\n([\s\S]*?)\n```/);
    let parsedData = null;

    if (jsonMatch) {
      parsedData = JSON.parse(jsonMatch[1]);
    } else {
      // Try parsing the text directly
      const fallbackClean = text
        .replace(/```json/g, '')
        .replace(/```/g, '')
        .trim();
      parsedData = JSON.parse(fallbackClean);
    }

    if (!parsedData || !parsedData.suggestedPrice) {
      throw new Error('Failed to parse valid price from AI.');
    }

    res.status(200).json({
      success: true,
      data: parsedData,
    });
  } catch (error) {
    console.error('AI Prediction error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to generate AI price prediction',
      error: process.env.NODE_ENV === 'development' ? error.toString() : 'AI Error',
    });
  }
};

const CROP_ALIASES = [
  { pattern: /\b(wheat|gehu|gehun|ghau|gahu)\b|गेहूं|ઘઉં|गहू/i, name: 'Wheat' },
  { pattern: /\b(cotton|kapas|kapus)\b|कपास|કપાસ|कापूस/i, name: 'Cotton' },
  { pattern: /\b(onion|pyaj|kanda|dungri)\b|प्याज|ડુંગળી|कांदा/i, name: 'Onion' },
  { pattern: /\b(rice|chawal|dhan|chokha|tandul)\b|चावल|ચોખા|तांदूळ/i, name: 'Rice' },
  { pattern: /\b(potato|aloo|bataka|batata)\b|आलू|બટાકા|बटाटा/i, name: 'Potato' },
  { pattern: /\b(tomato|tamatar|tameta)\b|टमाटर|ટમેટા|टोमॅटो/i, name: 'Tomato' },
  { pattern: /\b(soybean|soya)\b|सोयाबीन|સોયાબીન/i, name: 'Soybean' },
  { pattern: /\b(groundnut|peanut|moongfali|magfali|shengdana)\b|मूंगफली|મગફળી|शेंगदाणा/i, name: 'Groundnut' },
];

function deterministicMitraParse(command, role = 'farmer') {
  const cleaned = String(command || '')
    .replace(/^(hey\s+mitra|hi\s+mitra|ok\s+mitra|mitra|हे\s*मित्रा|હે\s*મિત્રા|હે\s*મિત્ર)[,:\s]*/i, '')
    .trim();

  const lower = cleaned.toLowerCase();

  let detectedCrop = '';
  for (const entry of CROP_ALIASES) {
    if (entry.pattern.test(cleaned)) {
      detectedCrop = entry.name;
      break;
    }
  }

  let quantity = 0;
  const qtyMatch = cleaned.match(/(\d+(?:\.\d+)?)\s*(kg|kilogram|kilo|quintal|qtl|ton|tonne|किलो|ક્વિન્ટલ|ટન)?/i);
  if (qtyMatch) {
    const val = Number(qtyMatch[1]);
    const unit = (qtyMatch[2] || 'kg').toLowerCase();
    if (unit.startsWith('q') || unit === 'ક્વિન્ટલ') quantity = Math.round(val * 100);
    else if (unit.startsWith('t') || unit === 'ટન') quantity = Math.round(val * 1000);
    else quantity = Math.round(val);
  }

  let pricePerKg = 0;
  const priceMatch =
    cleaned.match(/(?:at|@|rs\.?|inr|₹|price|rate|bhav|rupees?|रुपये|રૂપિયા)\s*(\d+(?:\.\d+)?)/i) ||
    cleaned.match(/(\d+(?:\.\d+)?)\s*(?:rs|inr|₹|rupees?|\/kg|per\s*kg|रुपये|રૂપિયા)/i);
  if (priceMatch) {
    pricePerKg = Number(priceMatch[1]);
  }

  const qualityMatch = cleaned.match(/grade\s*([abc])/i);
  const quality = qualityMatch ? qualityMatch[1].toUpperCase() : 'A';

  if (
    role === 'farmer' &&
    (/create|add|list|sell|post|publish|बनाओ|डालो|બનાવો|વેચો|टाका/i.test(lower) ||
      (detectedCrop && (quantity > 0 || pricePerKg > 0)))
  ) {
    const cropName = detectedCrop || 'Wheat';
    const finalQty = quantity > 0 ? quantity : 100;
    const finalPrice = pricePerKg > 0 ? pricePerKg : 30;
    return {
      intent: 'CREATE_CROP',
      reply: `Mitra ready! Please verify crop details: ${cropName}, ${finalQty} kg at ₹${finalPrice}/kg (Grade ${quality}).`,
      requiresConfirmation: true,
      confirmLabel: 'Confirm & Publish Crop',
      targetScreen: 'AddCrop',
      draftPayload: {
        name: cropName,
        quantity: finalQty,
        pricePerKg: finalPrice,
        quality,
      },
    };
  }

  if (/mandi|bhav|price|rate|मंडी|ભાવ|बाजार/i.test(lower)) {
    return {
      intent: 'CHECK_MANDI',
      reply: 'Opening live APMC Mandi Bhav rates for you.',
      requiresConfirmation: false,
      targetScreen: 'MandiPrices',
    };
  }

  if (/weather|rain|mausam|मौसम|હવામાન|हवामान/i.test(lower)) {
    return {
      intent: 'VIEW_WEATHER',
      reply: 'Opening local farm weather forecast.',
      requiresConfirmation: false,
      targetScreen: 'Weather',
    };
  }

  if (/offer|bid|negotiation|ऑफर|ઓફર/i.test(lower)) {
    return {
      intent: 'VIEW_OFFERS',
      reply: 'Opening your active offers and negotiations.',
      requiresConfirmation: false,
      targetScreen: 'Offers',
    };
  }

  if (/track|delivery|shipment|डिलीवरी|ડિલિવરી/i.test(lower)) {
    return {
      intent: 'TRACK_DELIVERY',
      reply: 'Opening live shipment tracking.',
      requiresConfirmation: false,
      targetScreen: 'TrackDelivery',
    };
  }

  if (role === 'buyer' && (/search|buy|find|market|खरीद|શોધો|ખરીદવું/i.test(lower) || detectedCrop)) {
    return {
      intent: 'SEARCH_MARKETPLACE',
      reply: detectedCrop
        ? `Opening Marketplace for ${detectedCrop}.`
        : 'Opening Agri Marketplace for you.',
      requiresConfirmation: false,
      targetScreen: 'Marketplace',
      draftPayload: detectedCrop ? { searchQuery: detectedCrop } : undefined,
    };
  }

  if (role === 'logistics' && /job|trip|load|truck|जॉब|ટ્રક/i.test(lower)) {
    const isTruck = /truck|fleet|ટ્રક/i.test(lower);
    return {
      intent: isTruck ? 'VIEW_MY_TRUCKS' : 'VIEW_AVAILABLE_JOBS',
      reply: isTruck ? 'Opening your registered fleet.' : 'Opening available transport jobs.',
      requiresConfirmation: false,
      targetScreen: isTruck ? 'MyTrucks' : 'LogisticsJobs',
    };
  }

  if (role === 'admin' && /dispute|user|kyc|payout|analytics|विवाद/i.test(lower)) {
    const target = /dispute|विवाद/i.test(lower)
      ? 'AdminDisputeResolution'
      : /user|kyc/i.test(lower)
        ? 'AdminUsers'
        : /payout/i.test(lower)
          ? 'AdminPayouts'
          : 'AdminAnalytics';
    return {
      intent: 'ADMIN_NAV',
      reply: `Opening ${target.replace('Admin', 'Admin ')} panel.`,
      requiresConfirmation: false,
      targetScreen: target,
    };
  }

  return {
    intent: 'HELP',
    reply:
      'Namaste! I am Mitra. Try saying: "Hey Mitra, create crop Wheat 500 kg at 28 rupees", "Show Mandi prices", "Open offers", or "Track delivery".',
    requiresConfirmation: false,
  };
}

/**
 * Hey Mitra AI Assistant command parser for all roles (farmer, buyer, logistics, admin).
 * POST /api/v1/ai/mitra-command
 */
exports.parseMitraCommand = async (req, res) => {
  try {
    const { sanitizeForLLM } = require('../utils/piiSanitizer');
    const rawCommand = sanitizeForLLM(req.body?.command || '');
    const role = req.user?.role || req.body?.role || 'farmer';
    const language = req.body?.language || 'en';

    if (!rawCommand) {
      return res.status(400).json({ success: false, message: 'Command text is required' });
    }

    const fallbackResult = deterministicMitraParse(rawCommand, role);

    if (!process.env.GEMINI_API_KEY) {
      return res.status(200).json({ success: true, data: fallbackResult });
    }

    try {
      const prompt = `You are "Mitra", the voice assistant for KrushiMitra (like Siri/Alexa for agriculture).
User role: ${role}. UI language: ${language}.
Command: "${rawCommand}"
Return ONLY valid JSON with keys:
{
  "intent": "CREATE_CROP" | "CHECK_MANDI" | "VIEW_WEATHER" | "VIEW_OFFERS" | "SEARCH_MARKETPLACE" | "TRACK_DELIVERY" | "VIEW_AVAILABLE_JOBS" | "ADMIN_NAV" | "HELP",
  "reply": "<friendly 1-sentence confirmation in user's language>",
  "requiresConfirmation": <boolean, true when creating/modifying data like CREATE_CROP>,
  "confirmLabel": "<button label if requiresConfirmation>",
  "targetScreen": "<screen name such as AddCrop, MandiPrices, Weather, Offers, Marketplace, TrackDelivery, LogisticsJobs, AdminDisputeResolution>",
  "draftPayload": <optional object e.g. {"name":"Wheat","quantity":500,"pricePerKg":28,"quality":"A"}>
}`;
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
      });
      const text = response.text || '';
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        if (parsed && parsed.intent && parsed.reply) {
          return res.status(200).json({ success: true, data: parsed });
        }
      }
    } catch {
      // Fall back seamlessly to deterministic multilingual parser
    }

    return res.status(200).json({ success: true, data: fallbackResult });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
