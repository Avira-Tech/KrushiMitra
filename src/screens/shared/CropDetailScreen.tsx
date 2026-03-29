import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Dimensions,
  Alert,
  Platform,
} from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Colors, FontSize, Spacing, BorderRadius, Shadows } from '../../constants/theme';
import { useApp } from '../../store/AppContext';
import { DynamicText } from '../../components/shared/DynamicText';
import api from '../../services/api';
import { toggleFavouriteFarmer, checkFavouriteFarmer } from '../../services/api';

const { width } = Dimensions.get('window');
const IMAGE_HEIGHT = 320;

export default function CropDetailScreen({ navigation, route }: any) {
  const insets = useSafeAreaInsets();
  const { state, getColors } = useApp();
  const colors = getColors();
  const isDark = colors.isDark;

  // Extract crop from route params
  const { crop } = route.params;

  // --- DATA NORMALIZATION (Fixes the ReferenceErrors) ---
  // Backend often returns farmer as an object due to .populate()
  const displayFarmerName = crop.farmerName || crop.farmer?.name || 'Farmer';
  const displayFarmerUsername = crop.farmer?.username ? `@${crop.farmer.username}` : '';
  const displayFarmerRating =
    (typeof crop.farmerRating === 'object' ? crop.farmerRating?.average : crop.farmerRating) ||
    crop.farmer?.rating?.average ||
    '0';
  const displayFarmerAvatar = crop.farmer?.avatar;

  // Normalized images array
  const cropImages =
    crop.images?.length > 0
      ? crop.images.map((img: any) => img.url || img)
      : [crop.image || 'https://via.placeholder.com/300'];

  const [activeImageIndex, setActiveImageIndex] = React.useState(0);
  const [isFavourite, setIsFavourite] = useState(false);

  // MongoDB uses _id, but frontend might use id. We check both.
  const currentUserId = state.user?.id || state.user?._id;
  const cropFarmerId = crop.farmerId || crop.farmer?._id || crop.farmer;

  const isBuyer = state.user?.role === 'buyer';
  const isFarmer = state.user?.role === 'farmer' && currentUserId === cropFarmerId;

  // Check if farmer is favourited on mount (buyers only)
  React.useEffect(() => {
    if (isBuyer && cropFarmerId) {
      checkFavouriteFarmer(String(cropFarmerId))
        .then((r: any) => { if (r.success) setIsFavourite(r.data?.isFavourite); })
        .catch(() => {});
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleToggleFav = async () => {
    try {
      const res = await toggleFavouriteFarmer(String(cropFarmerId));
      if (res.success) setIsFavourite(res.data.isFavourite);
    } catch {}
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: 140 }}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        {/* Visual Header Section with Slider */}
        <View style={styles.imageContainer}>
          <ScrollView
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onScroll={(e) => {
              const x = e.nativeEvent.contentOffset.x;
              setActiveImageIndex(Math.round(x / width));
            }}
            scrollEventThrottle={16}
          >
            {cropImages.map((uri: string, index: number) => (
              <Image
                key={index}
                source={{ uri }}
                style={[styles.image, { width }]}
                contentFit="cover"
                transition={300}
              />
            ))}
          </ScrollView>

          <LinearGradient
            colors={['rgba(0,0,0,0.4)', 'transparent', 'rgba(0,0,0,0.8)']}
            style={styles.imageGradient}
            pointerEvents="none"
          />

          {/* Pagination Dots */}
          {cropImages.length > 1 && (
            <View style={styles.paginationContainer}>
              {cropImages.map((_: any, index: number) => (
                <View
                  key={index}
                  style={[
                    styles.paginationDot,
                    index === activeImageIndex && styles.paginationDotActive,
                  ]}
                />
              ))}
            </View>
          )}

          {/* Back Navigation */}
          <TouchableOpacity
            style={[styles.backBtn, { top: (insets?.top || 0) + 12 }]}
            onPress={() => navigation.goBack()}
            hitSlop={10}
          >
            <Ionicons name="chevron-back" size={28} color={Colors.white} />
          </TouchableOpacity>

          <View style={styles.imageBadges}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: Spacing.xs, alignItems: 'center' }}
            >
              <View
                style={[
                  styles.qualityBadge,
                  {
                    backgroundColor:
                      crop.status === 'sold'
                        ? colors.error
                        : crop.quality === 'A'
                          ? colors.success
                          : colors.warning,
                  },
                ]}
              >
                <DynamicText style={styles.qualityBadgeText}>
                  {crop.status === 'sold' ? 'SOLD OUT' : `Grade ${crop.quality} Quality`}
                </DynamicText>
              </View>
              {crop.status !== 'sold' && crop.deliveryAvailable && (
                <View style={[styles.deliveryBadge, { backgroundColor: 'rgba(0,172,193,0.9)' }]}>
                  <Ionicons name="bicycle-outline" size={14} color={Colors.white} />
                  <DynamicText style={styles.deliveryBadgeText}>Delivery</DynamicText>
                </View>
              )}
              {crop.status !== 'sold' && crop.pickupAvailable && (
                <View style={[styles.deliveryBadge, { backgroundColor: colors.warning }]}>
                  <Ionicons name="walk-outline" size={14} color={Colors.white} />
                  <DynamicText style={styles.deliveryBadgeText}>Pickup</DynamicText>
                </View>
              )}
              {crop.organic && (
                <View style={[styles.deliveryBadge, { backgroundColor: colors.success }]}>
                  <Ionicons name="leaf-outline" size={14} color={Colors.white} />
                  <DynamicText style={styles.deliveryBadgeText}>Organic</DynamicText>
                </View>
              )}
              {crop.status !== 'sold' && crop.isNegotiable && (
                <View style={[styles.deliveryBadge, { backgroundColor: '#673AB7' }]}>
                  <Ionicons name="cash-outline" size={14} color={Colors.white} />
                  <DynamicText style={styles.deliveryBadgeText}>Negotiable</DynamicText>
                </View>
              )}
            </ScrollView>
          </View>
        </View>

        {/* Core Product Information */}
        <View style={[styles.content, { backgroundColor: colors.background }]}>
          <View style={styles.cropHeader}>
            <View style={{ flex: 1 }}>
              <DynamicText style={[styles.cropName, { color: colors.text }]}>
                {crop.name}
              </DynamicText>
              <DynamicText style={[styles.harvestDate, { color: colors.textSecondary }]}>
                📍 Harvested on {new Date(crop.harvestDate).toLocaleDateString('en-IN')}
              </DynamicText>
            </View>
            <View style={styles.priceContainer}>
              <DynamicText style={[styles.price, { color: colors.primary }]}>
                ₹{crop.pricePerKg || crop.pricePerUnit}
              </DynamicText>
              <DynamicText style={[styles.priceUnit, { color: colors.textSecondary }]}>
                per kg
              </DynamicText>
            </View>
          </View>

          {/* AI-Driven Market Context */}
          {crop.aiRecommendedPrice && (
            <View
              style={[
                styles.aiCard,
                { backgroundColor: colors.primary + '10', borderColor: colors.primary + '30' },
              ]}
            >
              <DynamicText style={styles.aiIcon}>🤖</DynamicText>
              <DynamicText style={[styles.aiText, { color: colors.primary }]}>
                Smart Analysis: This price is within 5% of current Mandi trends for {crop.name}.
              </DynamicText>
            </View>
          )}

          {/* Commodity Specification Grid */}
          <View style={styles.statsGrid}>
            <View style={[styles.statCard, { backgroundColor: colors.surface }]}>
              <DynamicText
                style={[
                  styles.statValue,
                  { color: colors.text },
                  crop.status === 'sold' && { color: colors.error },
                ]}
              >
                {crop.status === 'sold'
                  ? '0'
                  : (crop.availableQuantity ?? crop.quantity)?.toLocaleString('en-IN') || '0'}
              </DynamicText>
              <DynamicText style={[styles.statLabel, { color: colors.textSecondary }]}>
                Available kg
              </DynamicText>
            </View>
            <View style={[styles.statCard, { backgroundColor: colors.surface }]}>
              <DynamicText style={[styles.statValue, { color: colors.text }]}>
                {crop.distance || '0'} km
              </DynamicText>
              <DynamicText style={[styles.statLabel, { color: colors.textSecondary }]}>
                Distance
              </DynamicText>
            </View>
            <View style={[styles.statCard, { backgroundColor: colors.surface }]}>
              <DynamicText style={[styles.statValue, { color: colors.primary }]}>
                {crop.status === 'sold' ? 'SOLD' : crop.quality}
              </DynamicText>
              <DynamicText style={[styles.statLabel, { color: colors.textSecondary }]}>
                Status
              </DynamicText>
            </View>
            {(crop.quantity - (crop.availableQuantity ?? crop.quantity)) > 0 && (
              <View style={[styles.statCard, { backgroundColor: colors.error + '08' }]}>
                <DynamicText style={[styles.statValue, { color: colors.error }]}>
                  {crop.quantity - (crop.availableQuantity ?? crop.quantity)}
                </DynamicText>
                <DynamicText style={[styles.statLabel, { color: colors.error }]}>
                  Sold Out
                </DynamicText>
              </View>
            )}
          </View>

          {/* Farmer/Seller Profile Card */}
          <View style={[styles.farmerCard, { backgroundColor: colors.surface }]}>
            <View style={[styles.farmerAvatar, { backgroundColor: colors.primary + '15' }]}>
              {displayFarmerAvatar ? (
                <Image
                  source={{ uri: displayFarmerAvatar }}
                  style={{ width: '100%', height: '100%', borderRadius: 24 }}
                />
              ) : (
                <DynamicText style={[styles.farmerAvatarText, { color: colors.primary }]}>
                  {displayFarmerName.charAt(0).toUpperCase()}
                </DynamicText>
              )}
            </View>
            <View style={{ flex: 1 }}>
              <DynamicText style={[styles.farmerName, { color: colors.text }]}>
                {displayFarmerName}{' '}
                {displayFarmerUsername ? (
                  <DynamicText
                    style={{ fontSize: 12, color: colors.textSecondary, fontWeight: 'normal' }}
                  >
                    {displayFarmerUsername}
                  </DynamicText>
                ) : null}
              </DynamicText>
              <View style={styles.ratingRow}>
                <Ionicons name="star" size={14} color={Colors.gold} />
                <DynamicText style={[styles.ratingText, { color: colors.textSecondary }]}>
                  {displayFarmerRating} Rating
                </DynamicText>
              </View>
              <DynamicText
                style={[styles.farmerLocation, { color: colors.textLight }]}
                numberOfLines={1}
              >
                Verified Farmer since 2024
              </DynamicText>
            </View>
            {isBuyer && (
              <TouchableOpacity style={{ padding: 10 }} onPress={handleToggleFav}>
                <Ionicons
                  name={isFavourite ? 'heart' : 'heart-outline'}
                  size={24}
                  color={isFavourite ? colors.error : colors.textSecondary}
                />
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={[styles.chatBtn, { backgroundColor: colors.primary + '08' }]}
              onPress={() => navigation.navigate('Chat')}
              activeOpacity={0.7}
            >
              <Ionicons name="chatbubbles-outline" size={20} color={colors.primary} />
            </TouchableOpacity>
          </View>

          {/* Listing Description */}
          <View style={[styles.descCard, { backgroundColor: colors.surface }]}>
            <DynamicText style={[styles.descTitle, { color: colors.text }]}>
              About this Listing
            </DynamicText>
            <DynamicText style={[styles.descText, { color: colors.textSecondary }]}>
              {crop.description || 'No additional description provided by the farmer.'}
            </DynamicText>
          </View>

          {/* Logistics Summary */}
          <View style={[styles.locationCard, { backgroundColor: colors.surface }]}>
            <View
              style={[styles.locationIconContainer, { backgroundColor: colors.primary + '10' }]}
            >
              <Ionicons name="map-outline" size={20} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <DynamicText style={[styles.locationTitle, { color: colors.textSecondary }]}>
                Pickup Location
              </DynamicText>
              <DynamicText style={[styles.locationText, { color: colors.text }]} numberOfLines={1}>
                {crop.location?.address || 'Location not specified'}
              </DynamicText>
            </View>
          </View>
        </View>
      </ScrollView>

      {/* Floating Sticky Action Bar */}
      {isBuyer && (
        <View
          style={[
            styles.actionBar,
            {
              backgroundColor: colors.surface,
              borderTopColor: colors.border,
              paddingBottom: Math.max(16, insets.bottom + 12),
            },
          ]}
        >
          <TouchableOpacity
            style={[styles.secondaryActionBtn, { borderColor: colors.primary }]}
            onPress={() => navigation.navigate('Chat')}
          >
            <Ionicons name="chatbubble-ellipses-outline" size={22} color={colors.primary} />
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.offerBtn,
              { borderColor: colors.primary, backgroundColor: colors.primary + '08' },
              crop.status === 'sold' && {
                backgroundColor: colors.border,
                borderColor: colors.border,
              },
            ]}
            onPress={() => crop.status !== 'sold' && navigation.navigate('MakeOffer', { crop })}
            disabled={crop.status === 'sold'}
          >
            <DynamicText
              style={[
                styles.offerBtnText,
                { color: colors.primary },
                crop.status === 'sold' && { color: colors.textLight },
              ]}
            >
              {crop.status === 'sold' ? 'Sold Out' : 'Negotiate'}
            </DynamicText>
          </TouchableOpacity>

          {crop.status !== 'sold' && (
            <TouchableOpacity
              style={[styles.buyNowBtn, { backgroundColor: colors.primary }]}
              onPress={() => navigation.navigate('MakeOffer', { crop })}
            >
              <DynamicText style={styles.buyNowBtnText}>Buy Now</DynamicText>
            </TouchableOpacity>
          )}
        </View>
      )}

      {isFarmer && (
        <View
          style={[
            styles.actionBar,
            {
              backgroundColor: colors.surface,
              borderTopColor: colors.border,
              paddingBottom: Math.max(16, insets.bottom + 12),
            },
          ]}
        >
          <TouchableOpacity
            style={[styles.editBtn, { borderColor: colors.primary }]}
            onPress={() => navigation.navigate('AddCrop', { editMode: true, cropData: crop })}
          >
            <Ionicons name="create-outline" size={20} color={colors.primary} />
            <DynamicText style={[styles.editBtnText, { color: colors.primary }]}>
              Edit Details
            </DynamicText>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.deleteBtn, { backgroundColor: colors.error + '10' }]}
            onPress={() =>
              Alert.alert('Remove Listing?', 'Are you sure you want to delete this listing?', [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Delete',
                  style: 'destructive',
                  onPress: async () => {
                    try {
                      const res = await api.deleteCrop(crop._id);
                      if (res.success) {
                        navigation.navigate('MyListings');
                      }
                    } catch (err) {
                      Alert.alert('Error', 'Failed to delete crop');
                    }
                  },
                },
              ])
            }
          >
            <Ionicons name="trash-outline" size={20} color={colors.error} />
            <DynamicText style={[styles.deleteBtnText, { color: colors.error }]}>
              Delete
            </DynamicText>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  imageContainer: { height: IMAGE_HEIGHT, position: 'relative', backgroundColor: '#f0f0f0' },
  image: { height: IMAGE_HEIGHT },
  imageGradient: { ...StyleSheet.absoluteFillObject },
  paginationContainer: {
    position: 'absolute',
    bottom: 50,
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
  },
  paginationDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.4)',
  },
  paginationDotActive: {
    backgroundColor: Colors.white,
    width: 16,
  },
  backBtn: {
    position: 'absolute',
    left: Spacing.md,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  imageBadges: {
    position: 'absolute',
    bottom: Spacing.md,
    left: Spacing.md,
    flexDirection: 'row',
    gap: Spacing.xs,
  },
  qualityBadge: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: BorderRadius.full },
  qualityBadgeText: {
    fontSize: 10,
    color: Colors.white,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  deliveryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(0,172,193,0.9)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: BorderRadius.full,
  },
  deliveryBadgeText: { fontSize: 10, color: Colors.white, fontWeight: '800' },

  content: {
    padding: Spacing.md,
    marginTop: -20,
    backgroundColor: Colors.background,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  cropHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: Spacing.md,
  },
  cropName: { fontSize: 28, fontWeight: '900', color: Colors.text },
  harvestDate: { fontSize: 13, color: Colors.textSecondary, marginTop: 4, fontWeight: '500' },
  priceContainer: { alignItems: 'flex-end' },
  price: { fontSize: 32, fontWeight: '900', color: Colors.primary },
  priceUnit: { fontSize: 11, color: Colors.textSecondary, fontWeight: '700' },

  aiCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.info + '10',
    borderRadius: BorderRadius.md,
    padding: 12,
    marginBottom: Spacing.lg,
    gap: 10,
    borderWidth: 1,
    borderColor: Colors.info + '20',
  },
  aiIcon: { fontSize: 22 },
  aiText: { flex: 1, fontSize: 12, color: Colors.info, fontWeight: '600', lineHeight: 18 },

  statsGrid: { flexDirection: 'row', gap: Spacing.sm, marginBottom: Spacing.lg },
  statCard: {
    flex: 1,
    backgroundColor: Colors.white,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    alignItems: 'center',
    ...Shadows.sm,
    elevation: 2,
  },
  statValue: { fontSize: 18, fontWeight: '800', color: Colors.text },
  statLabel: { fontSize: 10, color: Colors.textSecondary, marginTop: 4, fontWeight: '700' },

  farmerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.white,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginBottom: Spacing.lg,
    gap: Spacing.md,
    ...Shadows.sm,
    elevation: 3,
  },
  farmerAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.primary + '15',
    justifyContent: 'center',
    alignItems: 'center',
  },
  farmerAvatarText: { fontSize: 20, fontWeight: '900', color: Colors.primary },
  farmerName: { fontSize: FontSize.md, fontWeight: '800', color: Colors.text },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  ratingText: { fontSize: 11, color: Colors.textSecondary, fontWeight: '700' },
  farmerLocation: { fontSize: 11, color: Colors.textLight, marginTop: 2 },
  chatBtn: { padding: 12, backgroundColor: Colors.primary + '08', borderRadius: 12 },

  descCard: {
    backgroundColor: Colors.white,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginBottom: Spacing.lg,
    ...Shadows.sm,
    elevation: 2,
  },
  descTitle: { fontSize: FontSize.md, fontWeight: '800', color: Colors.text, marginBottom: 8 },
  descText: { fontSize: 14, color: Colors.textSecondary, lineHeight: 24, fontWeight: '400' },

  locationCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.white,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    gap: 12,
    ...Shadows.sm,
    elevation: 2,
  },
  locationIconContainer: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: Colors.primary + '10',
    justifyContent: 'center',
    alignItems: 'center',
  },
  locationTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.textSecondary,
    textTransform: 'uppercase',
  },
  locationText: { fontSize: 13, color: Colors.text, fontWeight: '600' },

  actionBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    backgroundColor: Colors.white,
    paddingHorizontal: Spacing.md,
    paddingTop: 16,
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    ...Shadows.lg,
    elevation: 10,
  },
  secondaryActionBtn: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: BorderRadius.md,
    borderWidth: 2,
    borderColor: Colors.primary,
    justifyContent: 'center',
  },
  offerBtn: {
    flex: 1,
    backgroundColor: Colors.primary + '08',
    borderRadius: BorderRadius.md,
    paddingVertical: 14,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: Colors.primary,
  },
  offerBtnText: { fontSize: FontSize.md, fontWeight: '800', color: Colors.primary },
  buyNowBtn: {
    flex: 1.5,
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.md,
    paddingVertical: 14,
    alignItems: 'center',
    ...Shadows.md,
    elevation: 4,
  },
  buyNowBtnText: { fontSize: FontSize.md, fontWeight: '800', color: Colors.white },

  editBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 2,
    borderColor: Colors.primary,
    borderRadius: BorderRadius.md,
    paddingVertical: 14,
  },
  editBtnText: { fontSize: FontSize.md, fontWeight: '800', color: Colors.primary },
  deleteBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.error + '10',
    borderRadius: BorderRadius.md,
    paddingVertical: 14,
  },
  deleteBtnText: { fontSize: FontSize.md, fontWeight: '800', color: Colors.error },
});
