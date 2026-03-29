import { Language } from '../constants/strings';

export type UserRole = 'farmer' | 'buyer' | 'admin' | 'logistics' | 'driver' | null;

export interface User {
  id: string;
  name: string;
  phone: string;
  email?: string;
  role: UserRole;
  avatar?: string;
  location?: { lat: number; lng: number; address: string };
  isVerified: boolean;
  rating: { average: number; count: number; total: number };
  reviewCount: number;
  farmerId?: string;
  gstNumber?: string;
  companyName?: string;
  securityPin?: string;
  pinUpdatedAt?: string;
  pinHistory?: string[];
  transactionPin?: string;
  transactionPinUpdatedAt?: string;
  transactionPinHistory?: string[];
}

export interface Crop {
  _id?: string;
  id: string;
  farmerId: string;
  farmerName: string;
  farmerRating: any;
  name: string;
  image: string;
  quantity: number;
  pricePerKg: number;
  quality: 'A' | 'B' | 'C';
  harvestDate: string;
  description: string;
  deliveryAvailable?: boolean;
  aiBadge?: boolean;
  location: { lat: number; lng: number; address: string };
  distance?: number;
  aiRecommendedPrice?: number;
  isAvailable: boolean;
  createdAt: string;
}

export interface Offer {
  id: string;
  _id?: string;
  cropId: string;
  cropName: string;
  crop?: any;
  contractId?: string;
  farmerId: string;
  farmerName?: string;
  farmerRating?: any;
  buyerId: string;
  buyerName: string;
  buyerRating?: any;
  quantity: number;
  pricePerKg: number;
  totalAmount: number;
  status: 'pending' | 'accepted' | 'rejected' | 'countered' | 'cancelled';
  message?: string;
  createdAt: string;
  expiresAt?: string;
  selectedTruck?: any;
  counterOffer?: {
    price: number;
    pricePerKg?: number;
    message?: string;
    by: 'farmer' | 'buyer';
  };
}

export interface Contract {
  _id?: string;
  id: string;
  offerId: string;
  cropName: string;
  farmerName: string;
  farmerRating?: number;
  buyerName: string;
  buyerRating?: number;
  quantity: number;
  pricePerKg: number;
  totalAmount: number;
  deliveryDate: string;
  paymentTerms: string;
  status: 'active' | 'completed' | 'cancelled';
  paymentStatus: 'pending' | 'escrow' | 'released';
  deliveryStatus: 'pending' | 'in_transit' | 'delivered';
  trackingId?: string;
  quality?: string;
  createdAt: string;
}

export interface Notification {
  _id?: string;
  id: string;
  title: string;
  body: string;
  type: 'offer' | 'payment' | 'delivery' | 'chat' | 'system';
  read: boolean;
  isRead?: boolean;
  createdAt: string;
}

export type AppTheme = 'light' | 'dark' | 'system' | 'custom';

export interface AppState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  language: Language;
  theme: AppTheme;
  crops: Crop[];
  myCrops: Crop[];
  offers: Offer[];
  chats: any[];
  contracts: Contract[];
  notifications: Notification[];
  unreadCount: number;
  unreadChatCount: number;
  isOffline: boolean;
  isLowNetwork: boolean;
  isMaintenance: boolean;
  maintenanceData: any;
  pendingSync: any[];
  mandiPrices: any[];
  weatherData: any;
  farmerAnalytics: any;
  activeTab: string;
  isLoading: boolean;
  isFetchingMore?: boolean;
  csrfToken: string | null;
  error: string | null;
  isPinVerified?: boolean;
  pagination: {
    crops: { total: number; skip: number; limit: number; hasMore: boolean };
    offers: { total: number; skip: number; limit: number; hasMore: boolean };
  };
}

