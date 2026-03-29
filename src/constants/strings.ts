/**
 * constants/strings.ts
 *
 * Full trilingual string map: English, Hindi (hi), Gujarati (gu).
 * Usage:  const { getString } = useApp();
 *         getString('welcomeBack')  →  'Welcome Back' | 'ફરી આવો' | 'वापसी पर स्वागत'
 *
 * To add a new string:
 *   1. Add key + English value
 *   2. Add gu translation
 *   3. Add hi translation
 */

export type Language = 'en' | 'hi' | 'gu' | 'mr';

export type StringKey =
  | 'appName'
  | 'tagline'
  | 'welcomeBack'
  | 'loginToApp'
  | 'register'
  | 'login'
  | 'logout'
  | 'phone'
  | 'enterOtp'
  | 'sendOtp'
  | 'verifyLogin'
  | 'resendOtp'
  | 'selectRole'
  | 'farmer'
  | 'buyer'
  | 'admin'
  | 'marketplace'
  | 'search'
  | 'offers'
  | 'contracts'
  | 'chat'
  | 'notifications'
  | 'profile'
  | 'settings'
  | 'language'
  | 'home'
  | 'dashboard'
  | 'myCrops'
  | 'addCrop'
  | 'cropName'
  | 'quantity'
  | 'pricePerKg'
  | 'quality'
  | 'description'
  | 'harvestDate'
  | 'location'
  | 'submit'
  | 'cancel'
  | 'save'
  | 'edit'
  | 'delete'
  | 'confirm'
  | 'accept'
  | 'reject'
  | 'counter'
  | 'payNow'
  | 'offerSent'
  | 'offerAccepted'
  | 'offerRejected'
  | 'offerCountered'
  | 'contractCreated'
  | 'paymentPending'
  | 'paymentInEscrow'
  | 'paymentReleased'
  | 'deliveryPending'
  | 'deliveryInTransit'
  | 'deliveryDone'
  | 'mandiPrices'
  | 'weather'
  | 'govtSchemes'
  | 'analytics'
  | 'noData'
  | 'loading'
  | 'error'
  | 'retry'
  | 'success'
  | 'failed'
  | 'searchPlaceholder'
  | 'noResults'
  | 'recentSearches'
  | 'trending'
  | 'totalRevenue'
  | 'activeContracts'
  | 'pendingOffers'
  | 'avgPrice'
  | 'gradeA'
  | 'gradeB'
  | 'gradeC'
  | 'nearest'
  | 'priceLow'
  | 'priceHigh'
  | 'topRated'
  | 'filter'
  | 'sort'
  | 'distance'
  | 'advance'
  | 'onDelivery'
  | 'paymentType'
  | 'escrow'
  | 'trackDelivery'
  | 'raiseDispute'
  | 'pushNotifications'
  | 'appLanguage'
  | 'accountDetails'
  | 'tradeHistory'
  | 'support'
  | 'signOut'
  | 'version'
  | 'verifiedFarmer'
  | 'businessBuyer'
  | 'trustScore'
  | 'deals'
  | 'farmerGreeting'
  | 'buyerGreeting'
  | 'kmAway'
  | 'kg'
  | 'quintal'
  | 'perKg'
  | 'available'
  | 'today'
  | 'yesterday'
  | 'sellers'
  | 'marketInsights'
  | 'priceTrends'
  | 'smartBuy'
  | 'purchaseHistory'
  | 'nearby'
  | 'activeOrders'
  | 'createAccount'
  | 'step'
  | 'fullName'
  | 'email'
  | 'companyName'
  | 'gstNumber'
  | 'address'
  | 'memberAlready'
  | 'signIn'
  | 'nextStep'
  | 'finalize'
  // ─── Additional keys used in translation maps ─────────────────────────────────
  | 'procurementPortal'
  | 'buyRequest'
  | 'priceIndex'
  | 'messages'
  | 'liveMarket'
  | 'recentContacts'
  | 'viewAll'
  | 'procurementAnalytics'
  | 'monthlyVolume'
  | 'totalQty';

type StringMap = Record<StringKey, string>;

const en: StringMap = {
  appName: 'KrushiMitra',
  tagline: 'From Farm to Market, A Trustworthy Bridge',
  welcomeBack: 'Welcome Back',
  loginToApp: 'Login to KrushiMitra',
  register: 'Create Account',
  login: 'Login',
  logout: 'Sign Out',
  phone: 'Phone Number',
  enterOtp: 'Enter OTP',
  sendOtp: 'Send OTP',
  verifyLogin: 'Verify & Login',
  resendOtp: 'Resend OTP',
  selectRole: 'I am a…',
  farmer: 'Farmer',
  buyer: 'Buyer',
  admin: 'Admin',
  marketplace: 'Marketplace',
  search: 'Search',
  offers: 'Offers',
  contracts: 'Contracts',
  chat: 'Chat',
  notifications: 'Notifications',
  profile: 'Profile',
  settings: 'Settings',
  language: 'Language',
  home: 'Home',
  dashboard: 'Dashboard',
  myCrops: 'My Listings',
  addCrop: 'Add Crop',
  cropName: 'Crop Name',
  quantity: 'Quantity',
  pricePerKg: 'Price per kg',
  quality: 'Quality Grade',
  description: 'Description',
  harvestDate: 'Harvest Date',
  location: 'Location',
  submit: 'Submit',
  cancel: 'Cancel',
  save: 'Save',
  edit: 'Edit',
  delete: 'Delete',
  confirm: 'Confirm',
  accept: 'Accept',
  reject: 'Reject',
  counter: 'Counter',
  payNow: 'Pay Now',
  offerSent: 'Offer Sent!',
  offerAccepted: 'Offer Accepted!',
  offerRejected: 'Offer Rejected',
  offerCountered: 'Counter Offer',
  contractCreated: 'Contract Created',
  paymentPending: 'Payment Pending',
  paymentInEscrow: 'In Escrow',
  paymentReleased: 'Payment Released',
  deliveryPending: 'Pending',
  deliveryInTransit: 'In Transit',
  deliveryDone: 'Delivered',
  mandiPrices: 'Mandi Prices',
  weather: 'Weather',
  govtSchemes: 'Govt Schemes',
  analytics: 'Analytics',
  noData: 'No data found',
  loading: 'Loading…',
  error: 'Something went wrong',
  retry: 'Retry',
  success: 'Success',
  failed: 'Failed',
  searchPlaceholder: 'Search crop, farmer or city…',
  noResults: 'No results found',
  recentSearches: 'Recent Searches',
  trending: 'Trending',
  totalRevenue: 'Total Revenue',
  activeContracts: 'Active Contracts',
  pendingOffers: 'Pending Offers',
  avgPrice: 'Avg Price',
  gradeA: 'Grade A',
  gradeB: 'Grade B',
  gradeC: 'Grade C',
  nearest: 'Nearest',
  priceLow: 'Price: Low to High',
  priceHigh: 'Price: High to Low',
  topRated: 'Top Rated',
  filter: 'Filter',
  sort: 'Sort',
  distance: 'Distance',
  advance: 'Advance Payment',
  onDelivery: 'Pay on Delivery',
  paymentType: 'Payment Method',
  escrow: 'Escrow',
  trackDelivery: 'Track Delivery',
  raiseDispute: 'Raise Dispute',
  pushNotifications: 'Push Notifications',
  appLanguage: 'App Language',
  accountDetails: 'Account Details',
  tradeHistory: 'Trade History',
  support: 'Support',
  signOut: 'Sign Out',
  version: 'Version',
  verifiedFarmer: 'Verified Farmer',
  businessBuyer: 'Business Buyer',
  trustScore: 'Trust Score',
  deals: 'Deals',
  farmerGreeting: 'Jai Kisan! 🌾',
  buyerGreeting: 'Welcome Back!',
  kmAway: 'km away',
  kg: 'kg',
  quintal: 'Quintal',
  perKg: '/kg',
  available: 'Available',
  today: 'Today',
  yesterday: 'Yesterday',
  procurementPortal: 'Procurement Portal',
  buyRequest: 'Buy Request',
  priceIndex: 'Price Index',
  messages: 'Messages',
  liveMarket: 'LIVE MARKET',
  recentContacts: 'Recent Contacts',
  viewAll: 'View All',
  procurementAnalytics: 'Procurement Analytics',
  monthlyVolume: 'Monthly Volume',
  totalQty: 'Total Qty',
  sellers: 'Sellers',
  marketInsights: 'Market Insights',
  priceTrends: 'Price Trends',
  smartBuy: 'Smart Buy',
  purchaseHistory: 'History',
  nearby: 'Nearby',
  activeOrders: 'Active Orders',
  createAccount: 'Create Account',
  step: 'Step',
  fullName: 'Full Name',
  email: 'Email',
  companyName: 'Company Name',
  gstNumber: 'GST Number',
  address: 'Address',
  memberAlready: 'Already a member?',
  signIn: 'Sign In',
  nextStep: 'Next Step',
  finalize: 'Finalize & Create',
};

const gu: StringMap = {
  appName: 'કૃષિમિત્ર',
  tagline: 'ખેતરથી બજાર સુધી, વિશ્વાસનો સેતુ',
  welcomeBack: 'ફરી આવો',
  loginToApp: 'કૃષિમિત્રમાં પ્રવેશ કરો',
  register: 'નવું ખાતું બનાવો',
  login: 'પ્રવેશ',
  logout: 'બહાર નીકળો',
  phone: 'ફોન નંબર',
  enterOtp: 'OTP દાખલ કરો',
  sendOtp: 'OTP મોકલો',
  verifyLogin: 'ચકાસો અને પ્રવેશ કરો',
  resendOtp: 'OTP ફરી મોકલો',
  selectRole: 'હું છું…',
  farmer: 'ખેડૂત',
  buyer: 'ખરીદનાર',
  admin: 'વ્યવસ્થાપક',
  marketplace: 'બજાર',
  search: 'શોધ',
  offers: 'ઓફર',
  contracts: 'કરાર',
  chat: 'ચેટ',
  notifications: 'સૂચનાઓ',
  profile: 'પ્રોફાઇલ',
  settings: 'સેટિંગ',
  language: 'ભાષા',
  home: 'ઘર',
  dashboard: 'ડેશબોર્ડ',
  myCrops: 'મારી સૂચિ',
  addCrop: 'પાક ઉમેરો',
  cropName: 'પાકનું નામ',
  quantity: 'જથ્થો',
  pricePerKg: 'ભાવ પ્રતિ કિ.ગ્રા.',
  quality: 'ગુણવત્તા ગ્રેડ',
  description: 'વર્ણન',
  harvestDate: 'કાપણીની તારીખ',
  location: 'સ્થળ',
  submit: 'સબમિટ કરો',
  cancel: 'રદ કરો',
  save: 'સેવ કરો',
  edit: 'સંપાદિત',
  delete: 'કાઢી નાખો',
  confirm: 'પુષ્ટિ',
  accept: 'સ્વીકારો',
  reject: 'નકારો',
  counter: 'વળતો ભાવ',
  payNow: 'હવે ચૂકવો',
  offerSent: 'ઓફર મોકલી!',
  offerAccepted: 'ઓફર સ્વીકારી!',
  offerRejected: 'ઓફર નકારી',
  offerCountered: 'વળતી ઓફર',
  contractCreated: 'કરાર બન્યો',
  paymentPending: 'ચૂકવણી બાકી',
  paymentInEscrow: 'એસ્ક્રોમાં',
  paymentReleased: 'ચૂકવણી છૂટી',
  deliveryPending: 'બાકી',
  deliveryInTransit: 'રસ્તે',
  deliveryDone: 'પહોંચ્યો',
  mandiPrices: 'મંડી ભાવ',
  weather: 'હવામાન',
  govtSchemes: 'સરકારી યોજنا',
  analytics: 'વિશ્લેષણ',
  noData: 'ડેટા મળ્યો નથી',
  loading: 'લોડ થઈ રહ્યું છે…',
  error: 'કંઈક ખોટું થયું',
  retry: 'ફરી પ્રયાસ',
  success: 'સફળ',
  failed: 'નિષ્ફળ',
  searchPlaceholder: 'પાક, ખેડૂત અથવા શહેર શોધો…',
  noResults: 'કોઈ પરિણામ મળ્યું નથી',
  recentSearches: 'તાજેતરની શોધ',
  trending: 'ટ્રેન્ડિંગ',
  totalRevenue: 'કુલ આવક',
  activeContracts: 'સક્રિય કરારો',
  pendingOffers: 'બાકી ઓફર',
  avgPrice: 'સરેરાશ ભાવ',
  gradeA: 'ગ્રેડ A',
  gradeB: 'ગ્રેડ B',
  gradeC: 'ગ્રેડ C',
  nearest: 'નજીક',
  priceLow: 'ભાવ: ઓછો-વધુ',
  priceHigh: 'ભાવ: વધુ-ઓછો',
  topRated: 'ટોચ-રેટેડ',
  filter: 'ફિલ્ટર',
  sort: 'ક્રમ',
  distance: 'અંતર',
  advance: 'અગ્રિમ ચૂકવણી',
  onDelivery: 'ડિલિવરી પર ચૂકવો',
  paymentType: 'ચૂકવણી પ્રકાર',
  escrow: 'એસ્ક્રો',
  trackDelivery: 'ડિલિવરી ટ્રૅક',
  raiseDispute: 'ફરિયાદ નોંધો',
  pushNotifications: 'પુશ સૂચનાઓ',
  appLanguage: 'એપ ભાષા',
  accountDetails: 'ખાતાની વિગત',
  tradeHistory: 'વ્યાપાર ઇતિહાસ',
  support: 'સહાય',
  signOut: 'બહાર નીકળો',
  version: 'આવૃત્તિ',
  verifiedFarmer: 'ચકાસાયેલ ખેડૂત',
  businessBuyer: 'વ્યવસાય ખરીદનાર',
  trustScore: 'વિશ્વાસ સ્કોર',
  deals: 'સોદા',
  farmerGreeting: 'જય કિસાન! 🌾',
  buyerGreeting: 'ફરી આવ્યા!',
  kmAway: 'કિ.મી. દૂર',
  kg: 'કિ.ગ્રા.',
  quintal: 'ક્વિન્ટલ',
  perKg: '/કિ.ગ્રા.',
  available: 'ઉપલબ્ધ',
  today: 'આજે',
  yesterday: 'ગઈ કાલે',
  procurementPortal: 'ખરીદી પોર્ટલ',
  buyRequest: 'ખરીદી વિનંતી',
  priceIndex: 'ભાવ સૂચકાંક',
  messages: 'સંદેશાઓ',
  liveMarket: 'લાઇવ માર્કેટ',
  recentContacts: 'તાજેતરના સંપર્કો',
  viewAll: 'બધું જુઓ',
  procurementAnalytics: 'ખરીદી વિશ્લેષણ',
  monthlyVolume: 'માસિક વોલ્યુમ',
  totalQty: 'કુલ જથ્થો',
  sellers: 'વિક્રેતાઓ',
  marketInsights: 'બજાર સૂચનો',
  priceTrends: 'ભાવ વલણો',
  smartBuy: 'સ્માર્ટ ખરીદી',
  purchaseHistory: 'ઇતિહાસ',
  nearby: 'નજીકમાં',
  activeOrders: 'સક્રિય ઓર્ડર',
  createAccount: 'ખાતું બનાવો',
  step: 'પગલું',
  fullName: 'પૂરું નામ',
  email: 'ઈમેલ',
  companyName: 'કંપનીનું નામ',
  gstNumber: 'GST નંબર',
  address: 'સરનામું',
  memberAlready: 'પહેલેથી જ સભ્ય છો?',
  signIn: 'સાઇન ઇન કરો',
  nextStep: 'આગળનું પગલું',
  finalize: 'ખાતું બનાવો',
};

const mr: StringMap = {
  appName: 'कृषिमित्र',
  tagline: 'शेतापासून बाजारपेठेपर्यंत, एक विश्वासार्ह पूल',
  welcomeBack: 'पुन्हा स्वागत आहे',
  loginToApp: 'कृषिमित्र मध्ये लॉगिन करा',
  register: 'नवीन खाते तयार करा',
  login: 'लॉगिन',
  logout: 'बाहेर पडा',
  phone: 'फोन नंबर',
  enterOtp: 'OTP प्रविष्ट करा',
  sendOtp: 'OTP पाठवा',
  verifyLogin: 'सत्यापित करा आणि लॉगिन करा',
  resendOtp: 'OTP पुन्हा पाठवा',
  selectRole: 'मी एक… आहे',
  farmer: 'शेतकरी',
  buyer: 'खरेदीदार',
  admin: 'प्रशासक',
  marketplace: 'मार्केटप्लेस',
  search: 'शोधा',
  offers: 'ऑफर',
  contracts: 'करार',
  chat: 'चॅट',
  notifications: 'सूचना',
  profile: 'प्रोफाइल',
  settings: 'सेटिंग्ज',
  language: 'भाषा',
  home: 'होम',
  dashboard: 'डॅशबोर्ड',
  myCrops: 'माझ्या नोंदी',
  addCrop: 'पीक जोडा',
  cropName: 'पिकाचे नाव',
  quantity: 'प्रमाण',
  pricePerKg: 'दर प्रति किलो',
  quality: 'गुणवत्ता श्रेणी',
  description: 'वर्णन',
  harvestDate: 'कापणीची तारीख',
  location: 'ठिकाण',
  submit: 'सादर करा',
  cancel: 'रद्द करा',
  save: 'जतन करा',
  edit: 'संपादित करा',
  delete: 'हटवा',
  confirm: 'पुष्टी करा',
  accept: 'स्वीकारा',
  reject: 'नकारा',
  counter: 'काऊंटर ऑफर',
  payNow: 'आता पे करा',
  offerSent: 'ऑफर पाठवली!',
  offerAccepted: 'ऑफर स्वीकारली!',
  offerRejected: 'ऑफर नाकारली',
  offerCountered: 'काऊंटर ऑफर',
  contractCreated: 'करार तयार झाला',
  paymentPending: 'पेमेंट प्रलंबित',
  paymentInEscrow: 'एस्क्रोमध्ये',
  paymentReleased: 'पेमेंट रिलीज झाले',
  deliveryPending: 'प्रलंबित',
  deliveryInTransit: 'वाटेत आहे',
  deliveryDone: 'पोहोचले',
  mandiPrices: 'मंडी भाव',
  weather: 'हवामान',
  govtSchemes: 'सरकारी योजना',
  analytics: 'विश्लेषण',
  noData: 'माहिती उपलब्ध नाही',
  loading: 'लोड होत आहे…',
  error: 'काहीतरी चुकला आहे',
  retry: 'पुन्हा प्रयत्न करा',
  success: 'यशस्वी',
  failed: 'अयशस्वी',
  searchPlaceholder: 'पीक, शेतकरी किंवा शहर शोधा…',
  noResults: 'निकाल आढळले नाहीत',
  recentSearches: 'अलीकडील शोध',
  trending: 'ट्रेंडिंग',
  totalRevenue: 'एकूण महसूल',
  activeContracts: 'सक्रिय करार',
  pendingOffers: 'प्रलंबित ऑफर्स',
  avgPrice: 'सरासरी किंमत',
  gradeA: 'ग्रेड A',
  gradeB: 'ग्रेड B',
  gradeC: 'ग्रेड C',
  nearest: 'जवळपासचे',
  priceLow: 'किंमत: कमी ते जास्त',
  priceHigh: 'किंमत: जास्त ते कमी',
  topRated: 'सर्वात जास्त रेट केलेले',
  filter: 'फिल्टर',
  sort: 'क्रमवारी',
  distance: 'अंतर',
  advance: 'आगाऊ रक्कम',
  onDelivery: 'डिलिवरीवर पे करा',
  paymentType: 'पेमेंट पद्धत',
  escrow: 'एस्क्रो',
  trackDelivery: 'डिलिवरी ट्रॅक करा',
  raiseDispute: 'तक्रार नोंदवा',
  pushNotifications: 'पुश सूचना',
  appLanguage: 'अ‍ॅपची भाषा',
  accountDetails: 'खात्याचा तपशील',
  tradeHistory: 'व्यापार इतिहास',
  support: 'सपोर्ट',
  signOut: 'बाहेर पडा',
  version: 'आवृत्ती',
  verifiedFarmer: 'व्हेरिफाइड शेतकरी',
  businessBuyer: 'बिझनेस खरेदीदार',
  trustScore: 'ट्रस्ट स्कोअर',
  deals: 'सौदे',
  farmerGreeting: 'जय किसान! 🌾',
  buyerGreeting: 'पुन्हा स्वागत आहे!',
  kmAway: 'किमी लांब',
  kg: 'किलो',
  quintal: 'क्विंटल',
  perKg: '/किलो',
  available: 'उपलब्ध',
  today: 'आज',
  yesterday: 'काल',
  procurementPortal: 'खरेदी पोर्टल',
  buyRequest: 'खरेदी विनंती',
  priceIndex: 'किंमत निर्देशांक',
  messages: 'संदेश',
  liveMarket: 'लाइव्ह मार्केट',
  recentContacts: 'अलीकडील संपर्क',
  viewAll: 'सर्व पहा',
  procurementAnalytics: 'खरेदी विश्लेषण',
  monthlyVolume: 'मासिक उलाढाल',
  totalQty: 'एकूण प्रमाण',
  sellers: 'विक्रेते',
  marketInsights: 'बाजार अंतर्दृष्टी',
  priceTrends: 'किंमत कल',
  smartBuy: 'स्मार्ट खरेदी',
  purchaseHistory: 'इतिहास',
  nearby: 'जवळचे',
  activeOrders: 'सक्रिय ऑर्डर्स',
  createAccount: 'खाते तयार करा',
  step: 'टप्पा',
  fullName: 'पूर्ण नाव',
  email: 'ईमेल',
  companyName: 'कंपनीचे नाव',
  gstNumber: 'जीएसटी क्रमांक',
  address: 'पत्ता',
  memberAlready: 'आधीच सदस्य आहात का?',
  signIn: 'साइन इन करा',
  nextStep: 'पुढील टप्पा',
  finalize: 'खाते तयार करा',
};
const hi: StringMap = {
  appName: 'कृषिमित्र',
  tagline: 'खेत से बाज़ार तक, एक विश्वसनीय पुल',
  welcomeBack: 'वापसी पर स्वागत',
  loginToApp: 'कृषिमित्र में लॉगिन करें',
  register: 'नया खाता बनाएं',
  login: 'लॉगिन',
  logout: 'बाहर जाएं',
  phone: 'फ़ोन नंबर',
  enterOtp: 'OTP दर्ज करें',
  sendOtp: 'OTP भेजें',
  verifyLogin: 'सत्यापित करें और लॉगिन करें',
  resendOtp: 'OTP फिर भेजें',
  selectRole: 'मैं हूं…',
  farmer: 'किसान',
  buyer: 'खरीदार',
  admin: 'प्रशासक',
  marketplace: 'बाज़ार',
  search: 'खोज',
  offers: 'ऑफर',
  contracts: 'अनुबंध',
  chat: 'चैट',
  notifications: 'सूचनाएं',
  profile: 'प्रोफाइल',
  settings: 'सेटिंग',
  language: 'भाषा',
  home: 'होम',
  dashboard: 'डैशबोर्ड',
  myCrops: 'मेरी फ़सलें',
  addCrop: 'फ़सल जोड़ें',
  cropName: 'फ़सल का नाम',
  quantity: 'मात्रा',
  pricePerKg: 'मूल्य प्रति कि.ग्रा.',
  quality: 'गुणवत्ता ग्रेड',
  description: 'विवरण',
  harvestDate: 'कटाई तिथि',
  location: 'स्थान',
  submit: 'जमा करें',
  cancel: 'रद्द करें',
  save: 'सहेजें',
  edit: 'संपादित',
  delete: 'हटाएं',
  confirm: 'पुष्टि',
  accept: 'स्वीकार',
  reject: 'अस्वीकार',
  counter: 'पलटवार',
  payNow: 'अभी भुगतान करें',
  offerSent: 'ऑफर भेजा!',
  offerAccepted: 'ऑफर स्वीकार!',
  offerRejected: 'ऑफर अस्वीकार',
  offerCountered: 'पलटवार ऑफर',
  contractCreated: 'अनुबंध बना',
  paymentPending: 'भुगतान बाकी',
  paymentInEscrow: 'एस्क्रो में',
  paymentReleased: 'भुगतान जारी',
  deliveryPending: 'बाकी',
  deliveryInTransit: 'रास्ते में',
  deliveryDone: 'पहुंचा',
  mandiPrices: 'मंडी भाव',
  weather: 'मौसम',
  govtSchemes: 'सरकारी योजनाएं',
  analytics: 'विश्लेषण',
  noData: 'कोई डेटा नहीं',
  loading: 'लोड हो रहा है…',
  error: 'कुछ गलत हुआ',
  retry: 'पुनः प्रयास',
  success: 'सफल',
  failed: 'विफल',
  searchPlaceholder: 'फ़सल, किसान या शहर खोजें…',
  noResults: 'कोई परिणाम नहीं',
  recentSearches: 'हाल की खोजें',
  trending: 'ट्रेंडिंग',
  totalRevenue: 'कुल आय',
  activeContracts: 'सक्रिय अनुबंध',
  pendingOffers: 'लंबित ऑफर',
  avgPrice: 'औसत मूल्य',
  gradeA: 'ग्रेड A',
  gradeB: 'ग्रेड B',
  gradeC: 'ग्रेड C',
  nearest: 'निकटतम',
  priceLow: 'मूल्य: कम-अधिक',
  priceHigh: 'मूल्य: अधिक-कम',
  topRated: 'शीर्ष-रेटेड',
  filter: 'फिल्टर',
  sort: 'क्रम',
  distance: 'दूरी',
  advance: 'अग्रिम भुगतान',
  onDelivery: 'डिलीवरी पर भुगतान',
  paymentType: 'भुगतान प्रकार',
  escrow: 'एस्क्रो',
  trackDelivery: 'डिलीवरी ट्रैक',
  raiseDispute: 'शिकायत दर्ज',
  pushNotifications: 'पुश सूचनाएं',
  appLanguage: 'ऐप भाषा',
  accountDetails: 'खाता विवरण',
  tradeHistory: 'व्यापार इतिहास',
  support: 'सहायता',
  signOut: 'बाहर जाएं',
  version: 'संस्करण',
  verifiedFarmer: 'सत्यापित किसान',
  businessBuyer: 'व्यापार खरीदार',
  trustScore: 'विश्वास स्कोर',
  deals: 'सौदे',
  farmerGreeting: 'जय किसान! 🌾',
  buyerGreeting: 'वापसी पर स्वागत!',
  kmAway: 'कि.मी. दूर',
  kg: 'कि.ग्रा.',
  quintal: 'क्विंटल',
  perKg: '/कि.ग्रा.',
  available: 'उपलब्ध',
  today: 'आज',
  yesterday: 'कल',
  procurementPortal: 'खरीद पोर्टल',
  buyRequest: 'खरीद अनुरोध',
  priceIndex: 'मूल्य सूचकांक',
  messages: 'संदेश',
  liveMarket: 'लाइव मार्केट',
  recentContacts: 'हाल के संपर्क',
  viewAll: 'सभी देखें',
  procurementAnalytics: 'खरीद विश्लेषण',
  monthlyVolume: 'मासिक मात्रा',
  totalQty: 'कुल मात्रा',
  sellers: 'विक्रेता',
  marketInsights: 'बाजार अंतर्दृष्टि',
  priceTrends: 'मूल्य रुझान',
  smartBuy: 'स्मार्ट खरीद',
  purchaseHistory: 'इतिहास',
  nearby: 'पास के',
  activeOrders: 'सक्रिय ऑर्डर',
  createAccount: 'खाता बनाएं',
  step: 'चरण',
  fullName: 'पूरा नाम',
  email: 'ईमेल',
  companyName: 'कंपनी का नाम',
  gstNumber: 'जीएसटी नंबर',
  address: 'पता',
  memberAlready: 'पहले से ही सदस्य हैं?',
  signIn: 'साइन इन करें',
  nextStep: 'अगला कदम',
  finalize: 'खाता बनाएं',
};

export const Strings: Record<Language, StringMap> = { en, hi, gu, mr };

/**
 * Standalone helper for use outside React (e.g. in controllers, cron jobs).
 * Within React components use useApp().getString(key) instead.
 */
export const t = (key: StringKey, lang: Language = 'en'): string =>
  Strings[lang]?.[key] ?? Strings.en[key] ?? key;
