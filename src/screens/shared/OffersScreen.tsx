import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Modal,
  TextInput,
  Alert,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Colors, FontSize, Spacing, BorderRadius, Shadows, Typography } from '../../constants/theme';
import { useApp, Offer } from '../../store/AppContext';
import { normalizeOffer } from '../../utils/normalizers';
import OfferCard from '../../components/OfferCard';
import Skeleton from '../../components/shared/Skeleton';
import api from '../../services/api';
import { DynamicText } from '../../components/shared/DynamicText';
import { ScreenWrapper } from '../../components/shared/ScreenWrapper';
import { PaginationControls } from '../../components/shared/PaginationControls';
import { useResponsive } from '../../hooks/useResponsive';
import { MasterDetailLayout } from '../../components/shared/ResponsiveShell';
import { Button, EmptyState, StatusBadge } from '../../components/ui';
export default function OffersScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const { state, dispatch, getColors } = useApp();
  const colors = getColors();
  const isDark = colors.isDark;
  const [showCounterModal, setShowCounterModal] = useState(false);
  const [selectedOffer, setSelectedOffer] = useState<Offer | null>(null);
  const [counterPrice, setCounterPrice] = useState('');
  const [activeTab, setActiveTab] = useState<'all' | 'incoming' | 'accepted' | 'rejected'>(
    'incoming',
  );
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [total, setTotal] = useState(0);
  const [offers, setOffers] = useState<Offer[]>([]);
  const userId = String(state.user?.id || state.user?._id || '');
  const isFarmer = state.user?.role === 'farmer';
  const { isTabletLandscape } = useResponsive();
  const [inspectedOffer, setInspectedOffer] = useState<Offer | null>(null);


  const loadOffers = useCallback(
    async (p = page, l = limit) => {
      try {
        setLoading(true);
        let status;
        if (activeTab === 'incoming') status = 'pending,countered';
        else if (activeTab === 'accepted') status = 'accepted';
        else if (activeTab === 'rejected') status = 'rejected,cancelled';

        const res = await api.getOffers({ status, page: p, limit: l });
        if (res.success) {
          const normalized = (res.data || []).map(normalizeOffer);
          setOffers(normalized);
          setTotal(res.pagination?.total || 0);
          setPage(p);
        }
      } catch (err) {
        console.error('Load offers error:', err);
      } finally {
        setLoading(false);
      }
    },
    [activeTab, page, limit],
  );

  useEffect(() => {
    loadOffers(1, limit);
  }, [activeTab, limit]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadOffers();
    setRefreshing(false);
  };

  const handleAccept = async (offer: Offer) => {
    Alert.alert(
      'Accept Negotiation',
      `Accept ₹${offer.counterOffer?.price || offer.pricePerKg}/kg for ${offer.cropName}?\n\nThis will lock the inventory and create an agreement.`,
      [
        { text: 'Review', style: 'cancel' },
        {
          text: 'Accept & Proceed',
          onPress: async () => {
            setLoading(true);
            try {
              const res = await api.acceptOffer(offer.id);
              if (res.success) {
                await loadOffers();
                Alert.alert('Success', 'Offer accepted! Agreement created.', [
                  {
                    text: 'Go to Details',
                    onPress: () => navigation.navigate(isFarmer ? 'Contracts' : 'Orders'),
                  },
                  { text: 'OK' },
                ]);
              }
            } catch (err: any) {
              Alert.alert('Error', 'Failed to accept offer. Please try again.');
            } finally {
              setLoading(false);
            }
          },
        },
      ],
    );
  };

  const handleCounter = (offer: Offer) => {
    setSelectedOffer(offer);
    const basePrice = offer.counterOffer?.price || offer.pricePerKg;
    setCounterPrice(String(basePrice));
    setShowCounterModal(true);
  };

  const submitCounter = async () => {
    const price = parseFloat(counterPrice);
    if (!price || price <= 0 || !selectedOffer) return;
    try {
      setLoading(true);
      await api.counterOffer(selectedOffer.id, { pricePerKg: price });
      setShowCounterModal(false);
      await loadOffers();
      Alert.alert('Counter Sent', `Suggested price of ₹${price}/kg sent.`);
    } catch (err: any) {
      const apiErr = api.handleError(err);
      Alert.alert('Error', apiErr.message);
    } finally {
      setLoading(false);
    }
  };

  const handleReject = (offer: Offer) => {
    Alert.alert('Reject Negotiation', 'Are you sure you want to end this negotiation?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Yes, Reject',
        style: 'destructive',
        onPress: async () => {
          setLoading(true);
          try {
            await api.rejectOffer(offer.id);
            await loadOffers();
            Alert.alert('Rejected', 'The offer has been closed.');
          } catch (err: any) {
            console.error(err);
          } finally {
            setLoading(false);
          }
        },
      },
    ]);
  };

  const labels = {
    all: 'All',
    incoming: 'Active',
    accepted: 'Accepted',
    rejected: 'Closed',
  };

  const renderOffer = ({ item: offer }: { item: Offer }) => {
    const contract = (offer as any).contract;
    const paymentStatus = contract?.payment?.status;
    // Consider paid if status is beyond the initial stages
    const isPaid =
      contract && !['pending', 'awaiting_buyer', 'awaiting_payment'].includes(paymentStatus);

    return (
      <View style={styles.offerContainer}>
        <OfferCard
          offer={offer}
          isFarmer={isFarmer}
          onAccept={() => handleAccept(offer)}
          onReject={() => handleReject(offer)}
          onCounter={() => handleCounter(offer)}
          onChatWithDriver={async () => {
            const truckOwnerId =
              (offer.selectedTruck as any)?.owner?._id || (offer.selectedTruck as any)?.owner;
            if (truckOwnerId) {
              try {
                const res = await api.startChat(truckOwnerId);
                if (res.success) {
                  navigation.navigate('Chat', { conversationId: res.data._id });
                }
              } catch (err) {
                Alert.alert('Error', 'Failed to start chat with driver');
              }
            } else {
              Alert.alert('Info', 'Logistics partner details not available yet.');
            }
          }}
        />

        {!isFarmer && offer.status === 'accepted' && (
          <TouchableOpacity
            style={[
              styles.payNowFloating,
              { backgroundColor: isPaid ? colors.primary : '#1B5E20' },
            ]}
            onPress={() => {
              if (isPaid) {
                navigation.navigate('Orders');
              } else {
                navigation.navigate('Payment', { contractId: contract?._id || offer.contractId });
              }
            }}
          >
            <DynamicText style={[styles.payNowText, { color: Colors.white }]}>
              {isPaid ? 'View Order Details' : 'Proceed to Payment'}
            </DynamicText>
            <Ionicons
              name={isPaid ? 'receipt-outline' : 'arrow-forward'}
              size={18}
              color={Colors.white}
            />
          </TouchableOpacity>
        )}
      </View>
    );
  };

  if (state.isLoading && offers.length === 0) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <View
          style={[
            styles.header,
            { paddingTop: insets.top + 12, height: 120, backgroundColor: colors.primary },
          ]}
        >
          <Skeleton
            width={150}
            height={30}
            variant="text"
            style={{ backgroundColor: 'rgba(255,255,255,0.2)' }}
          />
        </View>
        <View style={{ padding: 20 }}>
          <Skeleton height={120} style={{ marginBottom: 15 }} />
          <Skeleton height={120} style={{ marginBottom: 15 }} />
          <Skeleton height={120} style={{ marginBottom: 15 }} />
        </View>
      </View>
    );
  }

  return (
    <ScreenWrapper backgroundColor={colors.background} headerTransparent scrollable={false}>
      <LinearGradient
        colors={[colors.primaryDark, colors.primary, colors.primaryDark]}
        style={[styles.header, { paddingTop: (insets?.top || 0) + 12 }]}
      >
        <View style={styles.headerContent}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={24} color={Colors.white} />
          </TouchableOpacity>
          <DynamicText style={[styles.headerTitle, { color: Colors.white }]}>
            Negotiations
          </DynamicText>
          <View style={{ width: 40 }} />
        </View>
      </LinearGradient>

      <View
        style={[
          styles.policyNotice,
          { backgroundColor: colors.primary + '15', borderBottomColor: colors.primary + '30' },
        ]}
      >
        <Ionicons name="information-circle-outline" size={14} color={colors.primary} />
        <DynamicText style={[styles.policyText, { color: colors.primary }]}>
          Offers and counter-proposals are active for 7 days only. Buyer pays transport & platform
          fees.
        </DynamicText>
      </View>

      <View style={[styles.tabsContainer, { backgroundColor: colors.surface }]}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 16 }}
        >
          {(['incoming', 'accepted', 'rejected', 'all'] as const).map((tab) => (
            <TouchableOpacity
              key={tab}
              style={[
                styles.tab,
                { backgroundColor: colors.border + '33' },
                activeTab === tab && { backgroundColor: colors.primary },
              ]}
              onPress={() => setActiveTab(tab)}
            >
              <DynamicText
                style={[
                  styles.tabText,
                  { color: colors.textSecondary },
                  activeTab === tab && { color: Colors.white },
                ]}
              >
                {tab.charAt(0).toUpperCase() + tab.slice(1)}
              </DynamicText>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>
      <MasterDetailLayout
        master={
          <FlatList
            data={offers}
            keyExtractor={(item) => String(item.id)}
            contentContainerStyle={{ padding: Spacing.md, paddingBottom: 100 }}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                colors={[colors.primary]}
              />
            }
            renderItem={(info) => (
              <TouchableOpacity
                activeOpacity={0.92}
                onPress={() => isTabletLandscape && setInspectedOffer(info.item)}
              >
                {renderOffer(info)}
              </TouchableOpacity>
            )}
            ListEmptyComponent={
              <EmptyState
                icon="chatbubbles-outline"
                title="No Negotiations"
                subtitle="Negotiations for your crop biddings will appear here."
              />
            }
            ListFooterComponent={
              <View style={{ paddingBottom: 40 }}>
                <PaginationControls
                  currentPage={page}
                  totalItems={total}
                  limit={limit}
                  onPageChange={(p) => loadOffers(p)}
                  onLimitChange={(l) => setLimit(l)}
                />
              </View>
            }
          />
        }
        detail={
          inspectedOffer ? (
            <ScrollView
              style={{ flex: 1, backgroundColor: colors.background }}
              contentContainerStyle={{ padding: Spacing.lg }}
            >
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <DynamicText style={{ fontSize: FontSize.xl, fontWeight: '800', color: colors.text }}>
                  {inspectedOffer.cropName || 'Crop Offer'}
                </DynamicText>
                <StatusBadge status={inspectedOffer.status} />
              </View>
              <View
                style={{
                  marginTop: Spacing.md,
                  padding: Spacing.md,
                  borderRadius: BorderRadius.md,
                  backgroundColor: colors.surface,
                  borderWidth: 1,
                  borderColor: colors.border,
                  gap: 8,
                }}
              >
                <DynamicText style={[{ fontSize: FontSize.xxl, fontWeight: '800', color: colors.primary }, Typography.tabular]}>
                  ₹{inspectedOffer.pricePerKg}/kg
                </DynamicText>
                <DynamicText style={[{ fontSize: FontSize.md, color: colors.textSecondary }, Typography.tabular]}>
                  Quantity: {inspectedOffer.quantity} kg · Total: ₹
                  {(inspectedOffer.totalAmount || (inspectedOffer.pricePerKg || 0) * (inspectedOffer.quantity || 0)).toLocaleString('en-IN')}
                </DynamicText>
                <DynamicText style={{ fontSize: FontSize.sm, color: colors.textLight }}>
                  {isFarmer ? `Buyer: ${inspectedOffer.buyerName}` : `Farmer: ${inspectedOffer.farmerName}`}
                </DynamicText>
              </View>
              <View style={{ flexDirection: 'row', gap: 12, marginTop: Spacing.lg }}>
                <Button
                  title="Open Contracts"
                  icon="document-text"
                  variant="primary"
                  onPress={() => navigation.navigate('Contracts')}
                  style={{ flex: 1 }}
                />
                <Button
                  title="Counter Offer"
                  icon="swap-horizontal"
                  variant="outline"
                  onPress={() => {
                    setSelectedOffer(inspectedOffer);
                    setCounterPrice(String(inspectedOffer.pricePerKg || ''));
                    setShowCounterModal(true);
                  }}
                  style={{ flex: 1 }}
                />
              </View>
            </ScrollView>
          ) : null
        }
        emptyDetail={
          <EmptyState
            icon="document-text-outline"
            title="Select a Negotiation"
            subtitle="Tap an offer on the left to review pricing, quantity, and contract actions."
          />
        }
      />

      <Modal visible={showCounterModal} transparent animationType="slide">
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <TouchableOpacity style={{ flex: 1 }} onPress={() => setShowCounterModal(false)} />
          <View
            style={[
              styles.counterModal,
              {
                backgroundColor: colors.surface,
                paddingBottom: Math.max(Spacing.xl, insets.bottom + 16),
              },
            ]}
          >
            <View style={[styles.dragHandle, { backgroundColor: colors.border }]} />
            <DynamicText style={[styles.modalHeading, { color: colors.text }]}>
              Propose Counter Price
            </DynamicText>

            {selectedOffer && (
              <View style={[styles.summaryCard, { backgroundColor: colors.border + '33' }]}>
                <DynamicText style={[styles.summaryValue, { color: colors.text }]}>
                  {selectedOffer.cropName}
                </DynamicText>
                <DynamicText style={[styles.originalBid, { color: colors.primary }]}>
                  Current Price: ₹{selectedOffer.counterOffer?.price || selectedOffer.pricePerKg}/kg
                </DynamicText>
              </View>
            )}

            <TextInput
              style={[
                styles.priceInput,
                { backgroundColor: colors.border + '33', color: colors.primary },
              ]}
              keyboardType="decimal-pad"
              autoFocus
              value={counterPrice}
              onChangeText={setCounterPrice}
              placeholder="0.00"
              placeholderTextColor={colors.textLight}
            />

            <View style={[styles.modalFeeNote, { backgroundColor: colors.primary + '15' }]}>
              <Ionicons name="information-circle" size={14} color={colors.primary} />
              <DynamicText style={[styles.modalFeeNoteText, { color: colors.textSecondary }]}>
                Note: Final payment will include transport costs and platform charges (paid by
                buyer).
              </DynamicText>
            </View>

            <TouchableOpacity
              style={[styles.submitCounterBtn, { backgroundColor: colors.primary }]}
              onPress={submitCounter}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color={Colors.white} />
              ) : (
                <>
                  <DynamicText style={[styles.submitCounterText, { color: Colors.white }]}>
                    Send Proposal
                  </DynamicText>
                  <Ionicons name="send" size={18} color={Colors.white} />
                </>
              )}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: Spacing.md,
    paddingBottom: 25,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
  },
  headerContent: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: { fontSize: 20, fontWeight: '800', color: Colors.white },
  policyNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.primary + '10',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: Colors.primary + '20',
  },
  policyText: { fontSize: 11, color: Colors.primary, fontWeight: '700' },

  tabsContainer: { backgroundColor: Colors.white, paddingVertical: 12, ...Shadows.sm },
  tab: {
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 10,
    backgroundColor: '#F1F3F5',
  },
  tabActive: { backgroundColor: Colors.primary },
  tabText: { fontSize: 13, fontWeight: '700', color: Colors.textSecondary },
  tabTextActive: { color: Colors.white },

  offerContainer: { marginBottom: 16 },
  payNowFloating: {
    backgroundColor: '#1B5E20',
    marginHorizontal: 10,
    marginTop: -10,
    borderRadius: 12,
    padding: 12,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    ...Shadows.sm,
  },
  payNowText: { color: 'white', fontWeight: '800', fontSize: 13 },

  emptyState: { flex: 1, alignItems: 'center', justifyContent: 'center', marginTop: 100 },
  emptyIconCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: Colors.primary + '10',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  emptyTitle: { fontSize: 20, fontWeight: '800', color: Colors.text },
  emptySubtitle: {
    fontSize: 14,
    color: Colors.textLight,
    textAlign: 'center',
    marginTop: 10,
    paddingHorizontal: 40,
  },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  counterModal: {
    backgroundColor: Colors.white,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    padding: 25,
  },
  dragHandle: {
    width: 40,
    height: 5,
    backgroundColor: '#EEE',
    borderRadius: 10,
    alignSelf: 'center',
    marginBottom: 20,
  },
  modalHeading: {
    fontSize: 20,
    fontWeight: '900',
    color: Colors.text,
    marginBottom: 20,
    textAlign: 'center',
  },
  summaryCard: {
    backgroundColor: '#F8F9FA',
    borderRadius: 20,
    padding: 16,
    marginBottom: 20,
    alignItems: 'center',
  },
  summaryValue: { fontSize: 18, fontWeight: '800', color: Colors.text },
  originalBid: { fontSize: 13, color: Colors.primary, fontWeight: '700', marginTop: 5 },
  priceInput: {
    backgroundColor: '#F1F3F5',
    borderRadius: 20,
    padding: 20,
    fontSize: 32,
    fontWeight: '900',
    color: Colors.primary,
    textAlign: 'center',
    marginBottom: 20,
  },
  modalFeeNote: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: Colors.primary + '10',
    padding: 12,
    borderRadius: 12,
    marginBottom: 20,
    alignItems: 'center',
  },
  modalFeeNoteText: { fontSize: 11, color: Colors.textSecondary, fontWeight: '600', flex: 1 },
  submitCounterBtn: {
    backgroundColor: Colors.primary,
    borderRadius: 20,
    padding: 20,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
    ...Shadows.md,
  },
  submitCounterText: { color: '#FFF', fontSize: 16, fontWeight: '800' },
});
