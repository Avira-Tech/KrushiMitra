# 🌾 KrushiMitra - Smart Farming & Mandi Bhav

![KrushiMitra Logo](file:///home/sinojiya-manthan/Desktop/Krushimitra/assets/krushimitra_logo.png)

**KrushiMitra** is a comprehensive smart agriculture ecosystem designed to empower Indian farmers, buyers, and administrators. It bridges the gap between the field and the market through real-time data, secure trading, and advanced agricultural tools.

---

## 🚀 Key Features

### 👨‍🌾 For Farmers
- **Direct Crop Listings**: Add and manage crop listings with photos and details.
- **Real-time Mandi Prices**: Stay updated with the latest APMC prices across India.
- **Smart Analytics**: Track sales, earnings, and market trends via a personalized dashboard.
- **Secure Payouts**: Integrated bank details management and seamless withdrawal system.
- **Agricultural Tools**: Weather updates, crop price prediction, and government scheme access.

### 🛒 For Buyers
- **Marketplace**: Browse and search for fresh produce directly from farmers.
- **Negotiation System**: Make offers, counter-offers, and finalize deals securely.
- **Order Tracking**: Monitor delivery status and history of all purchases.
- **Verified Listings**: Quality-assured crops with farmer ratings and reviews.

### 🛠️ Shared Features
- **Real-time Communication**: Integrated Chat, Voice, and Video calls via **Agora**.
- **Secure Payments**: Powered by **Stripe** for transparent and safe transactions.
- **Offline Mode**: Local data persistence and sync queue for areas with low connectivity.
- **Digital Contracts**: Automated contract generation for every successful trade.
- **Multi-language Support**: Available in English, Hindi, and Marathi.

---

## 💻 Tech Stack

- **Framework**: [Expo](https://expo.dev/) (React Native)
- **Language**: TypeScript
- **State Management**: React Context API with `useReducer`
- **Navigation**: React Navigation (Native Stack & Bottom Tabs)
- **UI Components**: React Native Paper, Expo Linear Gradient
- **Maps & Location**: React Native Maps, Expo Location
- **Real-time**: Socket.io, Agora SDK
- **Payments**: Stripe SDK
- **Backend API**: Axios with automated token refresh and CSRF protection

---

## 📈 App Store Optimization (ASO)

The project includes a comprehensive ASO strategy to ensure maximum visibility:
- **Optimized Metadata**: Strategic use of keywords like "Mandi Bhav", "Kisan", and "Smart Farming".
- **Localization**: Localized metadata for Hindi and Marathi speaking regions.
- **Premium Mockups**: High-fidelity app store screenshots showcasing core features.

*See [ASO_METADATA.md](file:///home/sinojiya-manthan/Desktop/Krushimitra/ASO_METADATA.md) for full details.*

---

## 📸 Screenshots

````carousel
![Splash Screen](file:///home/sinojiya-manthan/.gemini/antigravity/brain/42e7603c-eca1-4f0d-82a7-3f6a67869807/krushimitra_screenshot_1_splash_1777994879500.png)
<!-- slide -->
![Mandi Prices](file:///home/sinojiya-manthan/.gemini/antigravity/brain/42e7603c-eca1-4f0d-82a7-3f6a67869807/krushimitra_screenshot_2_mandi_prices_1777994900521.png)
<!-- slide -->
![Marketplace](file:///home/sinojiya-manthan/.gemini/antigravity/brain/42e7603c-eca1-4f0d-82a7-3f6a67869807/krushimitra_screenshot_3_marketplace_1777994936387.png)
````

---

## 🛠️ Project Structure

```text
Krushimitra/
├── assets/             # Images, fonts, and brand assets
├── src/
│   ├── components/     # Reusable UI components
│   ├── constants/      # Theme, colors, and strings
│   ├── navigation/     # App flow and role-based routing
│   ├── screens/        # Farmer, Buyer, Admin, and Shared screens
│   ├── services/       # API clients and offline sync logic
│   ├── store/          # AppContext and state management
│   └── utils/          # Helpers and normalizers
├── app.json            # Expo configuration (ASO Optimized)
└── ASO_METADATA.md     # Optimized store listing copy
```

---

## 🏁 Getting Started

1. **Install Dependencies**:
   ```bash
   npm install
   ```
2. **Setup Environment**:
   Create a `.env` file and add your `EXPO_PUBLIC_API_URL`.
3. **Run Locally**:
   ```bash
   npx expo start
   ```

---

## 🛡️ License

This project is licensed under the ISC License.
