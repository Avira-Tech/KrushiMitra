import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Switch,
  Platform,
  TextInput,
  ActivityIndicator,
  Dimensions,
  Image,
  KeyboardAvoidingView,
} from 'react-native';
import { DynamicText } from '../../components/shared/DynamicText';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Colors, FontSize, Spacing, BorderRadius, Shadows } from '../../constants/theme';
import Skeleton from '../../components/shared/Skeleton';
import { useApp } from '../../store/AppContext';
import { ScreenWrapper } from '../../components/shared/ScreenWrapper';
import { Language } from '../../constants/strings';
import api from '../../services/api';

const { width } = Dimensions.get('window');

export default function ProfileScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const { state, dispatch, fetchData, handleLogout: appLogout, getColors, getString } = useApp();
  const colors = getColors();
  const isDark = colors.isDark;

  // ── Persona Styling ────────────────────────────────────────────────────────
  const roleGradient: [string, string, string] = [
    colors.primaryDark,
    colors.primary,
    colors.primary + 'AA',
  ];
  const accentColor = colors.primary;

  const avatarBgColors = [
    '#F44336',
    '#E91E63',
    '#9C27B0',
    '#673AB7',
    '#3F51B5',
    '#2196F3',
    '#009688',
    '#4CAF50',
    '#8BC34A',
    '#FF9800',
    '#795548',
  ];
  const getAvatarBg = (name: string) => {
    const code = (name || 'U').charCodeAt(0) % avatarBgColors.length;
    return avatarBgColors[code];
  };

  // ── Hooks ──────────────────────────────────────────────────────────────────
  const [notifications, setNotifications] = useState(true);
  const [editMode, setEditMode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const [editForm, setEditForm] = useState({
    name: state.user?.name ?? '',
    username: state.user?.username ?? '',
    email: state.user?.email ?? '',
    address: state.user?.location?.address ?? '',
    avatar: state.user?.avatar ?? '',
    lat: state.user?.location?.coordinates?.[1] ?? 0,
    lng: state.user?.location?.coordinates?.[0] ?? 0,
  });

  const [isNewAvatar, setIsNewAvatar] = useState(false);

  const handlePickAvatar = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Denied', 'Camera roll permissions are required to change your avatar.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: 'images' as any,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.6,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setEditForm((prev) => ({ ...prev, avatar: result.assets[0].uri }));
        setIsNewAvatar(true);
      }
    } catch (err) {
      Alert.alert('Error', 'Failed to pick image');
    }
  };

  const [locationLoading, setLocationLoading] = useState(false);

  const handleGetLocation = async () => {
    setLocationLoading(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Denied', 'Allow location access to auto-detect your address.');
        return;
      }

      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const [addressResult] = await Location.reverseGeocodeAsync({
        latitude: loc.coords.latitude,
        longitude: loc.coords.longitude,
      });

      if (addressResult) {
        const readable =
          `${addressResult.name || ''}, ${addressResult.street || ''}, ${addressResult.city || ''}, ${addressResult.region || ''}`
            .replace(/^, |, $/g, '')
            .replace(/ , /g, ' ');
        setEditForm((prev) => ({
          ...prev,
          address: readable,
          lat: loc.coords.latitude,
          lng: loc.coords.longitude,
        }));
      }
    } catch (err) {
      Alert.alert('Error', 'Failed to detect location.');
    } finally {
      setLocationLoading(false);
    }
  };

  // ── Handlers ───────────────────────────────────────────────────────────────
  const handleSaveProfile = async () => {
    setLoading(true);
    try {
      let payload: any;
      if (isNewAvatar && editForm.avatar) {
        payload = new FormData();
        payload.append('name', editForm.name.trim());
        payload.append('username', editForm.username.trim());
        payload.append('email', editForm.email.trim());
        payload.append(
          'location',
          JSON.stringify({
            address: editForm.address.trim(),
            lat: editForm.lat,
            lng: editForm.lng,
          }),
        );

        const uri = editForm.avatar;
        const filename = uri.split('/').pop() || 'avatar.jpg';
        const match = /\.(\w+)$/.exec(filename);
        const type = match ? `image/${match[1]}` : `image/jpeg`;

        payload.append('avatar', {
          uri: Platform.OS === 'ios' ? uri.replace('file://', '') : uri,
          name: filename,
          type,
        } as any);
      } else {
        payload = {
          name: editForm.name.trim(),
          username: editForm.username.trim(),
          email: editForm.email.trim(),
          avatar: editForm.avatar?.trim(),
          location: {
            address: editForm.address.trim(),
            lat: editForm.lat,
            lng: editForm.lng,
          },
        };
      }

      const result = await api.updateProfile(payload);
      if (result.success) {
        dispatch({ type: 'SET_USER', payload: result.data.user });
        // Refresh all global data (crops, etc.) to reflect the new profile info everywhere
        fetchData(true);
        Alert.alert('Success', 'Profile identity updated securely.');
        setEditMode(false);
      }
    } catch (err: any) {
      Alert.alert('Error', api.handleError(err).message);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    Alert.alert('Sign Out', 'Safely exit the KrushiMitra trade network?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: async () => {
          appLogout();
        },
      },
    ]);
  };

  const handleContactSupport = async () => {
    setActionLoading('Support Chat');
    try {
      const adminRes = await api.getChatAdmin();
      if (adminRes.success) {
        const startRes = await api.startChat(adminRes.data._id);
        if (startRes.success) {
          navigation.navigate('Chat', { conversationId: startRes.data._id });
        }
      }
    } catch (err) {
      Alert.alert('Error', 'Support is currently unavailable.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleLanguageChange = (lang: Language) => {
    dispatch({ type: 'SET_LANGUAGE', payload: lang });
    const labels: Record<Language, string> = {
      en: 'English',
      hi: 'Hindi',
      gu: 'Gujarati',
      mr: 'Marathi',
    };
    Alert.alert('Updated', `Interface language: ${labels[lang]}`);
  };

  if (!state.user && state.isLoading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <View
          style={[
            styles.header,
            {
              paddingTop: insets.top + 12,
              height: 260,
              alignItems: 'center',
              backgroundColor: colors.primary,
            },
          ]}
        >
          <Skeleton
            width={100}
            height={100}
            variant="circle"
            style={{ backgroundColor: 'rgba(255,255,255,0.2)', marginBottom: 20 }}
          />
          <Skeleton
            width={150}
            height={30}
            variant="text"
            style={{ backgroundColor: 'rgba(255,255,255,0.1)', marginBottom: 10 }}
          />
          <Skeleton
            width={100}
            height={20}
            variant="text"
            style={{ backgroundColor: 'rgba(255,255,255,0.05)' }}
          />
        </View>
        <View style={{ padding: 20 }}>
          <Skeleton height={60} style={{ marginBottom: 15 }} />
          <Skeleton height={200} style={{ marginBottom: 15 }} />
          <Skeleton height={200} />
        </View>
      </View>
    );
  }

  if (!state.user) return null;
  const user = state.user;

  return (
    <ScreenWrapper
      backgroundColor={colors.background}
      scrollable={true}
      headerTransparent
      contentContainerStyle={{ paddingBottom: 60 }}
    >
      {/* Dynamic Header */}
      <LinearGradient
        colors={roleGradient}
        style={[styles.header, { paddingTop: insets.top + 12 }]}
      >
        <View style={styles.headerTop}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={24} color={Colors.white} />
          </TouchableOpacity>
          <DynamicText style={[styles.headerTitle, { color: Colors.white }]}>
            Account Profile
          </DynamicText>
          <TouchableOpacity onPress={() => setEditMode(!editMode)} style={styles.backBtn}>
            <Ionicons name={editMode ? 'close' : 'create-outline'} size={22} color={Colors.white} />
          </TouchableOpacity>
        </View>

        <View style={styles.profileHero}>
          <View style={styles.avatarWrapper}>
            <View
              style={[
                styles.avatar,
                !user.avatar && { backgroundColor: getAvatarBg(user.name || 'U') },
              ]}
            >
              {user.avatar ? (
                <Image
                  source={{ uri: user.avatar }}
                  style={{ width: '100%', height: '100%', borderRadius: 45 }}
                />
              ) : (
                <DynamicText style={[styles.avatarChar, { color: Colors.white }]}>
                  {user.name?.charAt(0)?.toUpperCase() ?? 'U'}
                </DynamicText>
              )}
            </View>
            <View
              style={[
                styles.verifiedBadge,
                { backgroundColor: user.isVerified ? '#4CAF50' : '#FFB74D' },
              ]}
            >
              <Ionicons
                name={user.isVerified ? 'checkmark' : 'time'}
                size={14}
                color={Colors.white}
              />
            </View>
          </View>

          <DynamicText style={[styles.nameText, { color: Colors.white }]}>{user.name}</DynamicText>
          <DynamicText style={[styles.phoneText, { color: 'rgba(255,255,255,0.85)' }]}>
            +91 {user.phone}
          </DynamicText>

          <View style={styles.roleBadge}>
            <DynamicText style={[styles.roleText, { color: Colors.white }]}>
              {user.role === 'farmer'
                ? '🌾 VERIFIED FARMER'
                : user.role === 'buyer'
                  ? '🏪 BUSINESS BUYER'
                  : user.role === 'logistics'
                    ? '🚛 LOGISTICS PARTNER'
                    : '👔 ADMINISTRATOR'}
            </DynamicText>
          </View>

          {/* Glassmorphism Stats Strip */}
          <View
            style={[
              styles.kpiStrip,
              { backgroundColor: 'rgba(255,255,255,0.15)', borderColor: 'rgba(255,255,255,0.1)' },
            ]}
          >
            <TouchableOpacity
              style={styles.kpiItem}
              onPress={() =>
                navigation.navigate('UserReviews', {
                  userId: user.id || user._id,
                  userName: user.name,
                })
              }
            >
              <DynamicText style={[styles.kpiValue, { color: Colors.white }]}>
                {Number(user.rating?.average ?? 0).toFixed(1)}
              </DynamicText>
              <DynamicText style={[styles.kpiLabel, { color: 'rgba(255,255,255,0.7)' }]}>
                Trust Score
              </DynamicText>
            </TouchableOpacity>
            <View style={styles.kpiDivider} />
            <View style={styles.kpiItem}>
              <DynamicText style={[styles.kpiValue, { color: Colors.white }]}>
                {state.contracts.length}
              </DynamicText>
              <DynamicText style={[styles.kpiLabel, { color: 'rgba(255,255,255,0.7)' }]}>
                Total Deals
              </DynamicText>
            </View>
          </View>
        </View>
      </LinearGradient>

      {/* Profile Edit Panel */}
      {editMode && (
        <View style={[styles.editCard, { backgroundColor: colors.surface }]}>
          <Text style={[styles.sectionHeader, { color: colors.text }]}>Edit Public Profile</Text>

          {/* Avatar Upload Trigger */}
          <TouchableOpacity
            style={[
              styles.avatarPicker,
              { backgroundColor: isDark ? colors.border : '#F8F9FA', borderColor: colors.border },
            ]}
            onPress={handlePickAvatar}
          >
            {editForm.avatar ? (
              <Image source={{ uri: editForm.avatar }} style={styles.pickerImage} />
            ) : (
              <View style={styles.pickerPlaceholder}>
                <Ionicons name="camera" size={32} color={colors.textLight} />
                <Text style={[styles.pickerText, { color: colors.textLight }]}>Change Photo</Text>
              </View>
            )}
          </TouchableOpacity>

          {(['username', 'name', 'email'] as const).map((field) => (
            <View key={field} style={styles.inputGroup}>
              <Text style={[styles.inputLabel, { color: colors.textLight }]}>{field}</Text>
              <TextInput
                style={[
                  styles.textInput,
                  {
                    backgroundColor: isDark ? colors.border : '#F8F9FA',
                    color: colors.text,
                    borderColor: colors.border,
                  },
                ]}
                value={editForm[field]}
                onChangeText={(v) => setEditForm((prev) => ({ ...prev, [field]: v }))}
                placeholder={`Your ${field}`}
                placeholderTextColor={colors.textLight}
              />
            </View>
          ))}

          <View style={styles.inputGroup}>
            <Text style={[styles.inputLabel, { color: colors.textLight }]}>address</Text>
            <View
              style={[
                styles.addressInputWrapper,
                { backgroundColor: isDark ? colors.border : '#F8F9FA', borderColor: colors.border },
              ]}
            >
              <TextInput
                style={[
                  styles.textInput,
                  {
                    flex: 1,
                    backgroundColor: 'transparent',
                    borderBottomWidth: 0,
                    padding: 0,
                    color: colors.text,
                  },
                ]}
                value={editForm.address}
                onChangeText={(v) => setEditForm((prev) => ({ ...prev, address: v }))}
                placeholder="Your address"
                placeholderTextColor={colors.textLight}
              />
              <TouchableOpacity onPress={handleGetLocation} style={styles.locationSmallBtn}>
                {locationLoading ? (
                  <ActivityIndicator size="small" color={accentColor} />
                ) : (
                  <Ionicons name="location" size={18} color={accentColor} />
                )}
              </TouchableOpacity>
            </View>
          </View>
          <TouchableOpacity
            style={[styles.saveBtn, { backgroundColor: accentColor }]}
            onPress={handleSaveProfile}
          >
            {loading ? (
              <ActivityIndicator color="#FFF" />
            ) : (
              <Text style={styles.saveBtnText}>Update Profile</Text>
            )}
          </TouchableOpacity>
        </View>
      )}

      {/* Identification Section */}
      {(user.farmerId || user.gstNumber) && (
        <View style={[styles.idTile, { backgroundColor: colors.surface }]}>
          <View style={[styles.idIconBg, { backgroundColor: accentColor + '15' }]}>
            <Ionicons name="id-card" size={24} color={accentColor} />
          </View>
          <View style={{ flex: 1, marginLeft: 15 }}>
            <Text style={[styles.idSub, { color: colors.textLight }]}>
              {user.role === 'farmer' ? 'Farmer ID' : 'Business GST'}
            </Text>
            <Text style={[styles.idMain, { color: colors.text }]}>
              {user.farmerId ?? user.gstNumber}
            </Text>
          </View>
          <View
            style={[
              styles.statusBadge,
              { backgroundColor: user.isVerified ? '#E8F5E9' : '#FFF3E0' },
            ]}
          >
            <Text
              style={[styles.statusBadgeText, { color: user.isVerified ? '#2E7D32' : '#EF6C00' }]}
            >
              {user.isVerified ? 'VERIFIED' : 'PENDING'}
            </Text>
          </View>
        </View>
      )}

      {/* Global Settings */}
      <View style={[styles.settingsGroup, { backgroundColor: colors.surface }]}>
        <Text style={[styles.sectionLabel, { color: colors.textLight }]}>System Preferences</Text>
        <View style={[styles.settingRow, { borderBottomColor: colors.border }]}>
          <View style={styles.settingIconLabel}>
            <Ionicons name="notifications-outline" size={22} color={colors.textSecondary} />
            <Text style={[styles.settingTitle, { color: colors.text }]}>Push Notifications</Text>
          </View>
          <Switch
            value={notifications}
            onValueChange={setNotifications}
            trackColor={{ false: colors.border, true: accentColor + '80' }}
            thumbColor={notifications ? accentColor : isDark ? '#555' : '#999'}
          />
        </View>

        <View style={styles.langSection}>
          <Text style={[styles.langTitle, { color: colors.textSecondary }]}>App Theme</Text>
          <View style={styles.langGrid}>
            {[
              { id: 'system', label: 'System', icon: 'settings-outline' },
              { id: 'light', label: 'Light', icon: 'sunny-outline' },
              { id: 'dark', label: 'Dark', icon: 'moon-outline' },
              { id: 'custom', label: 'Persona', icon: 'color-palette-outline' },
            ].map((t) => (
              <TouchableOpacity
                key={t.id}
                style={[
                  styles.themeBtn,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                  state.theme === t.id && {
                    borderColor: accentColor,
                    backgroundColor: accentColor + '15',
                  },
                ]}
                onPress={() => dispatch({ type: 'SET_THEME', payload: t.id })}
              >
                <Ionicons
                  name={t.icon as any}
                  size={18}
                  color={state.theme === t.id ? accentColor : colors.textSecondary}
                />
                <Text
                  style={[
                    styles.themeBtnText,
                    { color: colors.textSecondary },
                    state.theme === t.id && { color: accentColor, fontWeight: '800' },
                  ]}
                >
                  {t.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.langSection}>
          <Text style={[styles.langTitle, { color: colors.textSecondary }]}>
            Interface Language
          </Text>
          <View style={styles.langGrid}>
            {(['en', 'hi', 'gu', 'mr'] as Language[]).map((lang) => (
              <TouchableOpacity
                key={lang}
                style={[
                  styles.langBtn,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                  state.language === lang && {
                    borderColor: accentColor,
                    backgroundColor: accentColor + '15',
                  },
                ]}
                onPress={() => handleLanguageChange(lang)}
              >
                <Text
                  style={[
                    styles.langBtnText,
                    { color: colors.textSecondary },
                    state.language === lang && { color: accentColor, fontWeight: '800' },
                  ]}
                >
                  {lang === 'en'
                    ? 'English'
                    : lang === 'hi'
                      ? 'हिंदी'
                      : lang === 'gu'
                        ? 'ગુજરાતી'
                        : 'मराठी'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </View>

      {/* Navigation Menu */}
      <View style={[styles.menuGroup, { backgroundColor: colors.surface }]}>
        <DynamicText style={[styles.sectionLabel, { color: colors.textLight }]}>
          Trade & Support
        </DynamicText>
        {(() => {
          const common = [
            {
              icon: 'chatbubble-ellipses-outline',
              label: 'My Reviews',
              action: () =>
                navigation.navigate('UserReviews', {
                  userId: state.user.id || state.user._id,
                  userName: state.user.name,
                }),
            },
            { icon: 'help-buoy-outline', label: 'Help & FAQs', screen: 'HelpCenter' },
            { icon: 'chatbubbles-outline', label: 'Support Chat', action: handleContactSupport },
          ];

          let items = [];
          switch (state.user.role) {
            case 'farmer':
              items = [
                { icon: 'list-outline', label: 'My Listings', screen: 'MyListings' },
                {
                  icon: 'stats-chart-outline',
                  label: 'Farmer Analytics',
                  screen: 'FarmerAnalytics',
                },
                { icon: 'receipt-outline', label: 'Trade History', screen: 'Contracts' },
                { icon: 'time-outline', label: 'My Payouts', screen: 'PaymentHistory' },
                { icon: 'business-outline', label: 'Bank Details', screen: 'BankDetails' },
                ...common,
              ];
              break;
            case 'buyer':
              items = [
                {
                  icon: 'storefront-outline',
                  label: 'Marketplace',
                  screen: 'Home',
                  params: { screen: 'Marketplace' },
                },
                {
                  icon: 'receipt-outline',
                  label: 'Order History',
                  screen: 'Home',
                  params: { screen: 'Orders' },
                },
                { icon: 'wallet-outline', label: 'Payment Methods', screen: 'Payment' },
                { icon: 'card-outline', label: 'Payments', screen: 'PaymentHistory' },
                ...common,
              ];
              break;
            case 'logistics':
              items = [
                { icon: 'bus-outline', label: 'My Fleet', screen: 'MyTrucks' },
                { icon: 'receipt-outline', label: 'Job History', screen: 'Contracts' },
                {
                  icon: 'wallet-outline',
                  label: 'Earnings & Withdrawals',
                  screen: 'LogisticsEarnings',
                },
                { icon: 'business-outline', label: 'Bank Details', screen: 'LogisticsBankDetails' },
                ...common,
              ];
              break;
            case 'admin':
              items = [
                { icon: 'people-outline', label: 'Admin Users', screen: 'AdminUsers' },
                { icon: 'analytics-outline', label: 'Admin Analytics', screen: 'AdminAnalytics' },
                { icon: 'receipt-outline', label: 'Order History', screen: 'OrderHistory' },
                { icon: 'card-outline', label: 'Payment History', screen: 'PaymentHistory' },
                ...common,
              ];
              break;
            default:
              items = common;
          }

          return items.map((item, i) => (
            <TouchableOpacity
              key={i}
              style={[styles.menuItem, { borderBottomColor: colors.border }]}
              onPress={item.action || (() => navigation.navigate(item.screen, item.params))}
            >
              <View style={styles.menuItemLeft}>
                <Ionicons name={item.icon as any} size={20} color={colors.textSecondary} />
                <Text style={[styles.menuItemText, { color: colors.text }]}>{item.label}</Text>
              </View>
              {actionLoading === item.label ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : (
                <Ionicons name="chevron-forward" size={16} color={colors.textLight} />
              )}
            </TouchableOpacity>
          ));
        })()}
      </View>

      <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
        <Ionicons name="log-out-outline" size={20} color="#FF5252" />
        <Text style={styles.logoutText}>Sign Out Securely</Text>
      </TouchableOpacity>

      <Text style={styles.versionText}>KrushiMitra v1.0.26 • SECURED PLATFORM</Text>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 20,
    paddingBottom: 30,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    ...Shadows.md,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  headerTitle: { fontSize: 20, fontWeight: '800', color: Colors.white },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },

  profileHero: { alignItems: 'center' },
  avatarWrapper: { position: 'relative', marginBottom: 15 },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: 'rgba(255,255,255,0.25)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.5)',
  },
  avatarChar: { fontSize: 44, fontWeight: '900', color: Colors.white },
  verifiedBadge: {
    position: 'absolute',
    bottom: 5,
    right: 5,
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#FFF',
  },

  nameText: { fontSize: 26, fontWeight: '900', color: Colors.white },
  phoneText: { fontSize: 15, color: 'rgba(255,255,255,0.85)', marginTop: 4, fontWeight: '600' },
  roleBadge: {
    backgroundColor: 'rgba(0,0,0,0.15)',
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 20,
    marginTop: 12,
  },
  roleText: { fontSize: 10, color: Colors.white, fontWeight: '800', letterSpacing: 1.2 },

  kpiStrip: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 24,
    padding: 18,
    marginTop: 25,
    width: '100%',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  kpiItem: { flex: 1, alignItems: 'center' },
  kpiValue: { fontSize: 22, fontWeight: '900', color: Colors.white },
  kpiLabel: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.7)',
    fontWeight: '700',
    textTransform: 'uppercase',
    marginTop: 4,
  },
  kpiDivider: { width: 1, backgroundColor: 'rgba(255,255,255,0.2)' },

  editCard: { margin: 20, borderRadius: 24, padding: 20, ...Shadows.md },
  sectionHeader: { fontSize: 18, fontWeight: '800', marginBottom: 15 },
  inputGroup: { marginBottom: 15 },
  inputLabel: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', marginBottom: 6 },
  textInput: { borderRadius: 12, borderWidth: 1, padding: 12, fontSize: 16 },
  saveBtn: {
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 10,
    ...Shadows.sm,
  },
  saveBtnText: { fontSize: 16, fontWeight: '800', color: Colors.white },

  idTile: {
    flexDirection: 'row',
    alignItems: 'center',
    margin: 20,
    borderRadius: 24,
    padding: 20,
    ...Shadows.sm,
  },
  idIconBg: {
    width: 50,
    height: 50,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  idSub: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
  idMain: { fontSize: 16, fontWeight: '800', marginTop: 2 },
  statusBadge: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10 },
  statusBadgeText: { fontSize: 10, fontWeight: '800' },

  settingsGroup: {
    marginHorizontal: 20,
    borderRadius: 24,
    padding: 20,
    marginBottom: 20,
    ...Shadows.sm,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    marginBottom: 15,
  },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 15,
    borderBottomWidth: 1,
  },
  settingIconLabel: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  settingTitle: { fontSize: 16, fontWeight: '600' },

  langSection: { marginTop: 15 },
  langTitle: { fontSize: 14, fontWeight: '700', marginBottom: 12 },
  langGrid: { flexDirection: 'row', gap: 10 },
  langBtn: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1.5,
  },
  langBtnText: { fontSize: 14, fontWeight: '600' },
  themeBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1.5,
    gap: 4,
  },
  themeBtnText: { fontSize: 10, fontWeight: '700', textTransform: 'uppercase' },

  menuGroup: {
    marginHorizontal: 20,
    borderRadius: 24,
    paddingHorizontal: 20,
    paddingVertical: 10,
    marginBottom: 20,
    ...Shadows.sm,
  },
  menuItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  menuItemLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  menuItemText: { fontSize: 16, fontWeight: '600' },

  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 20,
    borderRadius: 16,
    padding: 18,
    gap: 10,
    borderWidth: 1,
    backgroundColor: 'rgba(255, 82, 82, 0.05)',
    borderColor: 'rgba(255, 82, 82, 0.2)',
  },
  logoutText: { fontSize: 16, fontWeight: '800', color: '#FF5252' },
  versionText: {
    textAlign: 'center',
    fontSize: 11,
    marginVertical: 30,
    fontWeight: '700',
    letterSpacing: 1,
  },
  avatarPicker: {
    width: 100,
    height: 100,
    borderRadius: 50,
    alignSelf: 'center',
    marginBottom: 25,
    overflow: 'hidden',
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pickerImage: { width: '100%', height: '100%' },
  pickerPlaceholder: { alignItems: 'center' },
  pickerText: { fontSize: 10, fontWeight: '700', marginTop: 4, textTransform: 'uppercase' },
  addressInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  locationSmallBtn: { padding: 8, marginLeft: 5 },
});
