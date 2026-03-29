import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  ActivityIndicator, Image, Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect } from '@react-navigation/native';
import { Colors, Shadows } from '../../constants/theme';
import { getFavouriteFarmers, toggleFavouriteFarmer } from '../../services/api';
import { useApp } from '../../store/AppContext';

export default function FavouriteFarmersScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const { state } = useApp();
  const [farmers, setFarmers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchFavourites = useCallback(async () => {
    try {
      const res = await getFavouriteFarmers();
      if (res.success) setFarmers(res.data || []);
    } catch (e) { console.log(e); }
    finally { setLoading(false); }
  }, []);

  useFocusEffect(useCallback(() => { fetchFavourites(); }, [fetchFavourites]));

  const handleRemove = (farmerId: string, name: string) => {
    Alert.alert('Remove Favourite', `Remove ${name} from your favourites?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove', style: 'destructive',
        onPress: async () => {
          try {
            await toggleFavouriteFarmer(farmerId);
            setFarmers((p) => p.filter((f) => f._id !== farmerId));
          } catch { Alert.alert('Error', 'Could not remove farmer'); }
        },
      },
    ]);
  };

  const avatarColors = ['#E53935', '#8E24AA', '#1E88E5', '#00897B', '#F4511E', '#3949AB'];
  const getColor = (name: string) => avatarColors[name.charCodeAt(0) % avatarColors.length];

  return (
    <View style={{ flex: 1, backgroundColor: Colors.background }}>
      <LinearGradient
        colors={[Colors.buyerDark, Colors.buyerBlue]}
        style={[styles.header, { paddingTop: insets.top + 10 }]}
      >
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color="#FFF" />
        </TouchableOpacity>
        <View>
          <Text style={styles.headerTitle}>⭐ Favourite Farmers</Text>
          <Text style={styles.headerSub}>{farmers.length} saved farmers</Text>
        </View>
      </LinearGradient>

      {loading ? (
        <View style={styles.center}><ActivityIndicator size="large" color={Colors.buyerBlue} /></View>
      ) : (
        <FlatList
          data={farmers}
          keyExtractor={(item) => item._id}
          contentContainerStyle={{ padding: 16, paddingBottom: 100 }}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={{ fontSize: 60 }}>⭐</Text>
              <Text style={styles.emptyTitle}>No Favourite Farmers Yet</Text>
              <Text style={styles.emptySub}>
                Browse the marketplace and tap the heart icon on a farmer's profile to save them here.
              </Text>
              <TouchableOpacity
                style={styles.browseBtn}
                onPress={() => navigation.navigate('Marketplace')}
              >
                <Text style={styles.browseBtnText}>Browse Marketplace</Text>
              </TouchableOpacity>
            </View>
          }
          renderItem={({ item }) => (
            <View style={styles.farmerCard}>
              <TouchableOpacity
                style={styles.farmerContent}
                onPress={() => navigation.navigate('UserReviews', { userId: item._id, userName: item.name })}
                activeOpacity={0.8}
              >
                {/* Avatar */}
                {item.avatar ? (
                  <Image source={{ uri: item.avatar }} style={styles.avatar} />
                ) : (
                  <View style={[styles.avatarPlaceholder, { backgroundColor: getColor(item.name || 'F') }]}>
                    <Text style={styles.avatarText}>{(item.name || 'F').charAt(0).toUpperCase()}</Text>
                  </View>
                )}

                <View style={{ flex: 1, marginLeft: 14 }}>
                  <View style={styles.nameRow}>
                    <Text style={styles.farmerName}>{item.name}</Text>
                    {(item.verificationStatus === 'approved' || item.isVerified) && (
                      <View style={styles.verifiedBadge}>
                        <Ionicons name="checkmark-circle" size={14} color={Colors.success} />
                        <Text style={styles.verifiedText}>Verified</Text>
                      </View>
                    )}
                  </View>

                  <View style={styles.metaRow}>
                    {item.address?.state && (
                      <View style={styles.metaItem}>
                        <Ionicons name="location-outline" size={12} color={Colors.textSecondary} />
                        <Text style={styles.metaText}>{item.address.state}</Text>
                      </View>
                    )}
                    {item.rating?.count > 0 && (
                      <View style={styles.metaItem}>
                        <Ionicons name="star" size={12} color="#FFD700" />
                        <Text style={styles.metaText}>
                          {item.rating.average?.toFixed(1)} ({item.rating.count})
                        </Text>
                      </View>
                    )}
                  </View>

                  <View style={styles.actionRow}>
                    <TouchableOpacity
                      style={styles.chatBtn}
                      onPress={() => navigation.navigate('Chat')}
                    >
                      <Ionicons name="chatbubble-outline" size={14} color={Colors.buyerBlue} />
                      <Text style={styles.chatBtnText}>Message</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.marketBtn}
                      onPress={() => navigation.navigate('Marketplace')}
                    >
                      <Ionicons name="storefront-outline" size={14} color={Colors.primary} />
                      <Text style={styles.marketBtnText}>View Crops</Text>
                    </TouchableOpacity>
                  </View>
                </View>

                <TouchableOpacity
                  style={styles.removeBtn}
                  onPress={() => handleRemove(item._id, item.name)}
                >
                  <Ionicons name="heart" size={22} color={Colors.error} />
                </TouchableOpacity>
              </TouchableOpacity>
            </View>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingBottom: 20, gap: 12,
  },
  backBtn: { width: 40, height: 40, justifyContent: 'center' },
  headerTitle: { fontSize: 20, fontWeight: '800', color: '#FFF' },
  headerSub: { fontSize: 12, color: 'rgba(255,255,255,0.7)', fontWeight: '500' },
  empty: { alignItems: 'center', paddingTop: 60, gap: 10, paddingHorizontal: 30 },
  emptyTitle: { fontSize: 20, fontWeight: '800', color: Colors.text, textAlign: 'center' },
  emptySub: { fontSize: 14, color: Colors.textSecondary, textAlign: 'center', lineHeight: 20 },
  browseBtn: {
    backgroundColor: Colors.buyerBlue, paddingHorizontal: 28, paddingVertical: 14,
    borderRadius: 14, marginTop: 8, ...Shadows.md,
  },
  browseBtnText: { color: '#FFF', fontWeight: '800', fontSize: 15 },
  farmerCard: {
    backgroundColor: '#FFF', borderRadius: 20, marginBottom: 14, ...Shadows.md,
    overflow: 'hidden',
  },
  farmerContent: { flexDirection: 'row', alignItems: 'center', padding: 16 },
  avatar: { width: 60, height: 60, borderRadius: 30 },
  avatarPlaceholder: {
    width: 60, height: 60, borderRadius: 30,
    justifyContent: 'center', alignItems: 'center',
  },
  avatarText: { fontSize: 24, fontWeight: '900', color: '#FFF' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  farmerName: { fontSize: 17, fontWeight: '800', color: Colors.text },
  verifiedBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: Colors.successLight, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8,
  },
  verifiedText: { fontSize: 11, fontWeight: '700', color: Colors.success },
  metaRow: { flexDirection: 'row', gap: 12, marginBottom: 8 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { fontSize: 12, color: Colors.textSecondary, fontWeight: '500' },
  actionRow: { flexDirection: 'row', gap: 8 },
  chatBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: Colors.buyerLight, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10,
  },
  chatBtnText: { fontSize: 12, fontWeight: '700', color: Colors.buyerBlue },
  marketBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: Colors.successLight, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10,
  },
  marketBtnText: { fontSize: 12, fontWeight: '700', color: Colors.primary },
  removeBtn: { padding: 8 },
});
