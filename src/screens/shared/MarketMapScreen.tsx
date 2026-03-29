import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  TouchableOpacity,
  FlatList,
  Animated,
  Image,
  TextInput,
  Keyboard,
} from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import * as Location from 'expo-location';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors, Shadows } from '../../constants/theme';
import { useApp } from '../../store/AppContext';
import api from '../../services/api';

// ✅ MapmyIndia helper
import { geocodeAddress } from '../../services/mappls';
import { translateText } from '../../services/translateService';
import { DynamicText } from '../../components/shared/DynamicText';

const { width } = Dimensions.get('window');
const CARD_WIDTH = width * 0.8;
const CARD_MARGIN = 10;
const FULL_CARD_WIDTH = CARD_WIDTH + CARD_MARGIN * 2;

export default function MarketMapScreen({ navigation, route }) {
  const insets = useSafeAreaInsets();
  const { state } = useApp();

  const mapRef = useRef(null);
  const flatListRef = useRef(null);

  const { searchQuery: globalSearch } = route?.params || {};
  const [searchQuery, setSearchQuery] = useState(globalSearch || '');
  const [enhancedCrops, setEnhancedCrops] = useState([]);
  const [buyers, setBuyers] = useState([]);
  const [loading, setLoading] = useState(true);

  const [region, setRegion] = useState({
    latitude: 23.0225,
    longitude: 72.5714,
    latitudeDelta: 0.05,
    longitudeDelta: 0.05,
  });

  // ✅ ENHANCE CROPS WITH MAPMYINDIA (villages support)
  useEffect(() => {
    const enrichCrops = async () => {
      try {
        const updated = await Promise.all(
          state.crops.map(async (crop) => {
            if (crop?.location?.lat && crop?.location?.lng) return crop;

            if (crop?.location?.address) {
              const coords = await geocodeAddress(crop.location.address);

              if (coords) {
                return {
                  ...crop,
                  location: {
                    ...crop.location,
                    lat: coords.lat,
                    lng: coords.lng,
                  },
                };
              }
            }

            return crop;
          }),
        );

        setEnhancedCrops(updated);
      } catch (err) {
        console.log('Enhance error:', err);
        setEnhancedCrops(state.crops);
      }
    };

    enrichCrops();
  }, [state.crops]);

  // ✅ FETCH BUYERS
  useEffect(() => {
    const fetchBuyers = async () => {
      try {
        const res = await api.client.get('/auth/users/buyers'); // Assume this endpoint exists or will be added
        if (res.data.success) {
          setBuyers(res.data.data);
        }
      } catch (err) {
        console.log('Fetch buyers error:', err);
      }
    };
    fetchBuyers();
  }, []);

  const mapData = useMemo(() => {
    const allCrops = enhancedCrops.map((c) => ({ ...c, mapType: 'crop' }));
    const allBuyers = buyers.map((b) => ({ ...b, mapType: 'buyer' }));

    let combined = [...allCrops, ...allBuyers];
    if (!searchQuery.trim()) return combined;

    const q = searchQuery.toLowerCase();
    return combined.filter((item: any) => {
      const name = item.mapType === 'crop' ? item.name : item.name;
      const owner = item.mapType === 'crop' ? item.farmerName : item.companyName || item.name;
      const addr = (item.location?.address || '').toLowerCase();
      return name.toLowerCase().includes(q) || owner?.toLowerCase().includes(q) || addr.includes(q);
    });
  }, [searchQuery, enhancedCrops, buyers]);

  // ✅ LOCATION FIX (no crash)
  useEffect(() => {
    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();

        if (status !== 'granted') return;

        const location = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });

        const newRegion = {
          ...region,
          latitude: location.coords.latitude,
          longitude: location.coords.longitude,
        };

        setRegion(newRegion);
        mapRef.current?.animateToRegion(newRegion, 1000);
      } catch (error) {
        console.warn('Location error:', error);
      }
    })();
  }, []);

  const onMarkerPress = (index) => {
    flatListRef.current?.scrollToIndex({
      index,
      animated: true,
      viewPosition: 0.5,
    });
  };

  const handleScroll = (event) => {
    const index = Math.round(event.nativeEvent.contentOffset.x / FULL_CARD_WIDTH);
    if (mapData[index]) {
      const item = mapData[index];

      if (item?.location?.lat && item?.location?.lng) {
        mapRef.current?.animateToRegion(
          {
            ...region,
            latitude: item.location.lat,
            longitude: item.location.lng,
            latitudeDelta: 0.02,
            longitudeDelta: 0.02,
          },
          600,
        );
      }
    }
  };

  const getCategoryColor = (category) => {
    switch (category?.toLowerCase()) {
      case 'wheat':
        return '#FFB300';
      case 'rice':
        return '#4CAF50';
      case 'vegetable':
        return '#E91E63';
      default:
        return Colors.primary;
    }
  };

  const renderMapCard = ({ item }: { item: any }) => {
    const isCrop = item.mapType === 'crop';
    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() =>
          isCrop
            ? navigation.navigate('CropDetail', { crop: item })
            : navigation.navigate('UserReviews', { userId: item._id, userName: item.name })
        }
        activeOpacity={0.9}
      >
        <View style={styles.cardContent}>
          <View style={styles.avatarContainer}>
            {item.avatar || item.farmerAvatar ? (
              <Image
                source={{ uri: item.avatar || item.farmerAvatar }}
                style={styles.cardAvatar}
                resizeMode="cover"
              />
            ) : (
              <View
                style={[
                  styles.cardAvatar,
                  styles.avatarFallback,
                  !isCrop && { backgroundColor: Colors.buyerLight },
                ]}
              >
                <Ionicons
                  name={isCrop ? 'leaf' : 'business'}
                  size={24}
                  color={isCrop ? Colors.primary : Colors.buyerBlue}
                />
              </View>
            )}
            <View
              style={[
                styles.categoryBadge,
                { backgroundColor: isCrop ? getCategoryColor(item.category) : Colors.buyerBlue },
              ]}
            />
          </View>

          <View style={{ flex: 1, marginLeft: 15 }}>
            <DynamicText style={styles.cardTitle} numberOfLines={1}>
              {isCrop ? item.name : item.name}
            </DynamicText>
            <DynamicText style={styles.cardSubtitle}>
              {isCrop ? item.farmerName || 'Farmer' : item.role?.toUpperCase() || 'BUYER'} • ⭐{' '}
              {(item.rating?.average || item.farmerRating || 0).toFixed(1)}
            </DynamicText>

            <View style={styles.priceRow}>
              {isCrop ? (
                <>
                  <Text style={styles.cardPrice}>₹{item.pricePerKg}</Text>
                  <Text style={styles.cardUnit}>/kg</Text>
                </>
              ) : (
                <Text style={[styles.cardPrice, { color: Colors.buyerBlue }]}>Top Buyer</Text>
              )}
              <View
                style={[
                  styles.distanceBadge,
                  !isCrop && { backgroundColor: Colors.buyerLight },
                ]}
              >
                <Text style={[styles.distanceText, !isCrop && { color: Colors.buyerBlue }]}>
                  Nearby
                </Text>
              </View>
            </View>
          </View>

          <Ionicons name="chevron-forward" size={20} color={Colors.textSecondary} />
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      {/* ✅ MAP FIXED */}
      <MapView
        ref={mapRef}
        style={[StyleSheet.absoluteFillObject, { flex: 1 }]}
        initialRegion={region}
        showsUserLocation
        showsMyLocationButton={false}
        onMapReady={() => console.log('Map View Ready')}
      >
        {mapData.map((item, index) => {
          if (!item?.location?.lat || !item?.location?.lng) return null;
          const isCrop = item.mapType === 'crop';
          const color = isCrop ? getCategoryColor(item.category) : Colors.buyerBlue;

          return (
            <Marker
              key={item.id || item._id || index}
              coordinate={{
                latitude: Number(item.location.lat),
                longitude: Number(item.location.lng),
              }}
              onPress={() => onMarkerPress(index)}
            >
              <View style={[styles.customMarker, { borderColor: color }]}>
                {item.avatar || item.farmerAvatar ? (
                  <Image
                    source={{ uri: item.avatar || item.farmerAvatar }}
                    style={styles.markerImage}
                  />
                ) : (
                  <View
                    style={[
                      styles.markerImage,
                      styles.avatarFallback,
                      !isCrop && { backgroundColor: Colors.buyerLight },
                    ]}
                  >
                    <Ionicons
                      name={isCrop ? 'leaf' : 'business'}
                      size={isCrop ? 14 : 16}
                      color={color}
                    />
                  </View>
                )}
                <View style={[styles.markerArrow, { borderTopColor: color }]} />
              </View>
            </Marker>
          );
        })}
      </MapView>

      {/* HEADER */}
      <View style={[styles.floatingHeader, { top: insets.top + 10 }]}>
        <TouchableOpacity style={styles.iconBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={22} color={Colors.text} />
        </TouchableOpacity>

        <View style={styles.searchContainer}>
          <Ionicons name="search" size={20} color={Colors.textSecondary} />
          <TextInput
            style={styles.searchInput}
            placeholder={state.user?.role === 'farmer' ? 'Search buyers...' : 'Search crops...'}
            placeholderTextColor={Colors.textSecondary}
            value={searchQuery}
            onChangeText={setSearchQuery}
            returnKeyType="search"
            onSubmitEditing={Keyboard.dismiss}
          />
        </View>
      </View>

      {/* CARDS */}
      <Animated.FlatList
        ref={flatListRef}
        data={mapData}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        snapToInterval={FULL_CARD_WIDTH}
        onMomentumScrollEnd={handleScroll}
        contentContainerStyle={{
          paddingHorizontal: (width - FULL_CARD_WIDTH) / 2,
        }}
        style={styles.scrollView}
        keyExtractor={(item) => item.id}
        renderItem={renderMapCard}
      />
    </View>
  );
}
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },

  floatingHeader: {
    position: 'absolute',
    left: 20,
    right: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },

  iconBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'white',
    justifyContent: 'center',
    alignItems: 'center',
    ...Shadows.md,
  },

  searchContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    backgroundColor: 'white',
    borderRadius: 24,
    paddingHorizontal: 15,
    ...Shadows.md,
  },

  searchInput: {
    flex: 1,
    fontSize: 15,
    color: Colors.text,
    fontWeight: '500',
    marginLeft: 10,
  },

  customMarker: {
    height: 42,
    width: 42,
    borderRadius: 21,
    borderWidth: 2,
    backgroundColor: 'white',
    justifyContent: 'center',
    alignItems: 'center',
    ...Shadows.md,
  },

  markerImage: {
    height: 34,
    width: 34,
    borderRadius: 17,
  },

  markerArrow: {
    position: 'absolute',
    bottom: -8,
    width: 0,
    height: 0,
    borderLeftWidth: 6,
    borderRightWidth: 6,
    borderTopWidth: 8,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
  },

  scrollView: {
    position: 'absolute',
    bottom: 35,
    paddingVertical: 10,
  },

  card: {
    backgroundColor: 'white',
    borderRadius: 24,
    marginHorizontal: CARD_MARGIN,
    width: CARD_WIDTH,
    height: 110,
    ...Shadows.lg,
    justifyContent: 'center',
  },

  cardContent: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 15,
  },

  avatarContainer: {
    position: 'relative',
  },

  cardAvatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#f8f9fa',
  },

  avatarFallback: {
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.buyerLight,
  },

  categoryBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: 'white',
  },

  cardTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: Colors.text,
  },

  cardSubtitle: {
    fontSize: 13,
    color: Colors.textSecondary,
    marginTop: 2,
    fontWeight: '500',
  },

  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
  },

  cardPrice: {
    fontSize: 18,
    fontWeight: '900',
    color: Colors.primary,
  },

  cardUnit: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginLeft: 2,
    fontWeight: '600',
  },

  distanceBadge: {
    marginLeft: 10,
    backgroundColor: '#E8F5E9',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },

  distanceText: {
    fontSize: 10,
    color: '#2E7D32',
    fontWeight: '800',
  },
});
