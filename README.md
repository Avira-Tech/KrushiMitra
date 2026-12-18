# 🌾 KrushiMitra — Smart Farming, Agri-Marketplace & Mandi Bhav

<p align="center">
  <img src="./assets/krushimitra_logo.png" alt="KrushiMitra Logo" width="160" />
</p>

**KrushiMitra** is a full-stack smart agriculture platform connecting **Farmers**, **Buyers**, **Logistics Partners**, and **Administrators**. It combines a React Native (Expo) mobile application with a Node.js/Express REST & Socket.IO backend for direct crop trading, live APMC mandi prices, escrow payments, AI-assisted crop intelligence, and shipment tracking.

---

## ✨ Key Features

### 👨‍🌾 Farmers
- **Crop Listings & Management**: Publish, edit, and manage crop listings with photos, quantity, and quality grades.
- **Mandi Prices & Price Alerts**: Live APMC commodity rates, price trends, and custom price-alert notifications.
- **Expense Tracker & Analytics**: Track farming expenses, earnings, and sales performance.
- **Bank Details & Withdrawals**: Manage payout bank accounts and request earnings withdrawals.
- **Agri Tools**: Weather forecasts, crop price prediction, and government scheme discovery.

### 🛒 Buyers
- **Marketplace & Map Discovery**: Search, filter, and explore crop listings and nearby markets.
- **Offers & Negotiation**: Send offers, negotiate counter-offers, and finalize digital contracts.
- **Favourite Farmers & Reviews**: Save trusted farmers and view/submit verified ratings.
- **Transport Selection & Tracking**: Book logistics partners and track deliveries in real time.

### 🚚 Logistics Partners
- **Fleet Management**: Register and manage trucks (subject to admin approval).
- **Job Board & Delivery Tracking**: Browse transport jobs, accept bookings, and update delivery status.
- **Logistics Earnings & Payouts**: Track completed jobs, bank details, and withdrawals.

### 🛡️ Shared & Platform Capabilities
- **Real-time Chat & Calls**: Socket.IO messaging plus voice/video calling via **Agora**.
- **Escrow Payments & Payouts**: Integrated **Stripe** and **Razorpay** payment flows with webhook verification.
- **Digital Contracts & KYC**: Automated trade contract generation and KYC verification workflows.
- **AI & Support**: AI crop/price insights (Google Gemini), dispute chatbot, community forum, and help center.
- **Offline Support**: Local caching and offline sync queue (`OfflineQueue`) for low-connectivity areas.
- **Multi-language UI**: Supports English (`en`), Hindi (`hi`), Gujarati (`gu`), and Marathi (`mr`).

### 📊 Admin Dashboard
- **Platform Operations**: User management, KYC & truck approvals, CMS management, and maintenance mode toggle.
- **Monitoring & Finance**: Revenue dashboards, payout approvals, transport monitoring, and audit logs.

---

## 🧰 Tech Stack

### Mobile App (`/`)
- **Framework**: Expo (`~55`) + React Native (`0.83`) + TypeScript (`~5.9`)
- **Navigation**: React Navigation (Native Stack & Bottom Tabs)
- **State & Data**: React Context (`AppContext`, `AuthContext`), TanStack React Query, AsyncStorage, Expo Secure Store
- **Maps & Location**: `react-native-maps`, `expo-location`
- **Real-time & Media**: `socket.io-client`, `react-native-agora`, `expo-notifications`, `expo-image-picker`
- **Payments**: `@stripe/stripe-react-native` & Razorpay checkout flow
- **Testing & Quality**: Jest (`jest-expo`), React Native Testing Library, ESLint, Prettier

### Backend API (`/backend`)
- **Runtime & Framework**: Node.js (`>=18`), Express (`^4.19`)
- **Database & Cache**: MongoDB (Mongoose), Redis (`ioredis`) + BullMQ background workers
- **Real-time**: Socket.IO (with Redis adapter)
- **AI & External Services**: Google Gemini (`@google/genai`), OpenWeather/Weatherstack, Agmarknet, Porter/Blackbuck/ULIP
- **Payments & Media**: Stripe, Razorpay, Cloudinary, Twilio / AWS SNS, Firebase Admin (FCM), Nodemailer
- **Security & Docs**: JWT, Helmet, CORS whitelist, `express-rate-limit` / `rate-limit-redis`, `express-mongo-sanitize`, `xss-clean`, `hpp`, Winston logging, Swagger UI (`/docs`)

---

## 📂 Project Structure

```text
KrushiMitra_App/
├── assets/                     # App icons, logos, and brand assets
├── src/
│   ├── components/             # Reusable UI & shared components
│   ├── constants/              # Theme tokens and multilingual strings
│   ├── hooks/                  # Custom React hooks
│   ├── navigation/             # Role-based navigators (Farmer, Buyer, Logistics, Admin)
│   ├── screens/
│   │   ├── admin/              # Admin analytics, users, approvals, CMS, settings
│   │   ├── auth/               # Welcome, Login, Register
│   │   ├── buyer/              # Buyer dashboard, favourites, transport selection
│   │   ├── farmer/             # Listings, analytics, expenses, bank & withdrawals
│   │   ├── logistics/          # Truck management, jobs, earnings, payouts
│   │   └── shared/             # Marketplace, chat, contracts, payments, mandi, weather, etc.
│   ├── services/               # Axios API client, offline queue, caching, location, maps
│   ├── store/                  # AppContext, AuthContext, and TypeScript types
│   └── utils/                  # Normalizers, validators, security, helpers, unit tests
├── backend/
│   ├── scripts/                # Database index & migration scripts
│   ├── src/
│   │   ├── config/             # DB, Redis, Firebase, Cloudinary, Stripe, Razorpay, Swagger
│   │   ├── controllers/        # Route handlers for all API modules
│   │   ├── middlewares/        # Auth, CSRF, rate limiting, validation, uploads, logging
│   │   ├── models/             # Mongoose schemas
│   │   ├── routes/             # Express API v1 routes
│   │   ├── services/           # Business logic & third-party integrations
│   │   ├── sockets/            # Socket.IO handlers
│   │   ├── tests/              # Jest + Supertest API tests
│   │   ├── utils/              # Logger, JWT, sanitizer, email, healthcheck, pagination
│   │   ├── validators/         # Request validation schemas
│   │   └── workers/            # BullMQ background workers
│   ├── app.js                  # Express app setup
│   ├── server.js               # HTTP & Socket.IO server entrypoint
│   ├── Dockerfile              # Backend container definition
│   └── docker-compose.yml      # Backend + MongoDB local container stack
├── app.json                    # Expo app configuration
├── eas.json                    # EAS Build profiles (development, preview, production)
├── ASO_METADATA.md             # App Store / Play Store listing metadata
└── package.json                # Mobile app dependencies and scripts
```

---

## 🚀 Getting Started

### Prerequisites
- **Node.js** `>= 18.0.0` and **npm**
- **MongoDB** (local or MongoDB Atlas) and **Redis** (for backend queues & rate limiting)
- **Expo Go** or Android/iOS emulator (for running the mobile app)

### 1. Clone the Repository
```bash
git clone https://github.com/Manthan-Sinojiya/KrushiMitra_App.git
cd KrushiMitra_App
```

### 2. Setup & Run the Backend (`/backend`)
```bash
cd backend
npm install
```

Create `backend/.env` with your local configuration (never commit `.env` files):
```env
NODE_ENV=development
PORT=5000
MONGODB_URI=mongodb://localhost:27017/krushimitra
REDIS_URL=redis://localhost:6379
JWT_SECRET=your_jwt_secret
JWT_REFRESH_SECRET=your_refresh_secret
CLIENT_URL=http://localhost:8081
ALLOWED_ORIGINS=http://localhost:8081
```
> Additional optional keys for Stripe, Razorpay, Cloudinary, Firebase, Twilio/AWS SNS, Gemini AI, OpenWeather, Agmarknet, Porter, Agora, and SMTP are loaded from `backend/.env` (see `backend/src/config/envValidator.js`).

Start the backend server:
```bash
npm run dev      # Development server with nodemon
# or
npm start        # Production server
```

Or run via Docker Compose from `backend/`:
```bash
docker compose up --build
```

Once running:
- **API Base**: `http://localhost:5000/api/v1`
- **Health Check**: `http://localhost:5000/health`
- **Swagger Docs**: `http://localhost:5000/docs`

### 3. Setup & Run the Mobile App (`/`)
From the repository root:
```bash
npm install
```

Create a root `.env` file (never commit `.env` files):
```env
EXPO_PUBLIC_API_URL=http://<YOUR_LOCAL_IP>:5000/api/v1
EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_your_key
EXPO_PUBLIC_AGORA_APP_ID=your_agora_app_id
```

Start Expo:
```bash
npx expo start
```

---

## 📜 Available Scripts

### Mobile App (`/`)
| Command | Description |
| :--- | :--- |
| `npm start` | Start Expo development server |
| `npm run android` | Run native Android build |
| `npm run ios` | Run native iOS build |
| `npm run web` | Start Expo in web mode |
| `npm run lint` | Run ESLint across the app |
| `npm test` | Run Jest unit tests |
| `npm run build:android` | Trigger EAS Android build |
| `npm run build:ios` | Trigger EAS iOS build |

### Backend (`/backend`)
| Command | Description |
| :--- | :--- |
| `npm run dev` | Start backend with `nodemon` |
| `npm start` | Start backend with `node server.js` |
| `npm test` | Run Jest + Supertest test suite |

---

## 🔗 Main Backend API Modules (`/api/v1`)

| Prefix | Purpose |
| :--- | :--- |
| `/api/v1/auth` | Registration, login, OTP verification, token refresh |
| `/api/v1/crops` | Crop listings, search, and AI insights |
| `/api/v1/offers` | Trade offers and price negotiation |
| `/api/v1/contracts` | Digital contracts |
| `/api/v1/payments` | Stripe/Razorpay payments and webhooks |
| `/api/v1/payouts` | Farmer & logistics payouts |
| `/api/v1/logistics` & `/api/v1/bookings` | Truck management, transport selection, and bookings |
| `/api/v1/mandi` & `/api/v1/price-alerts` | APMC mandi prices and alerts |
| `/api/v1/weather` | Location-based weather data |
| `/api/v1/chats` & `/api/v1/notifications` | Real-time messaging and push notifications |
| `/api/v1/expenses` & `/api/v1/community` | Farm expense tracker and community forum |
| `/api/v1/reviews` & `/api/v1/cms` | User reviews, help center, and CMS |
| `/api/v1/admin` | Admin analytics, approvals, audit logs, and settings |

---

## 📄 Additional Documentation
- [Backend Documentation](./backend/README.md)
- [App Store Optimization (ASO) Metadata](./ASO_METADATA.md)

---

## 🛡️ License

This project is licensed under the **ISC License**.
