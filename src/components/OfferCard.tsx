import React from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { DynamicText } from './shared/DynamicText';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Colors, FontSize, Spacing, BorderRadius, Shadows } from '../constants/theme';
import { Offer, useApp } from '../store/AppContext';

interface Props {
  offer: Offer;
  isFarmer?: boolean;
  onAccept?: () => void;
  onReject?: () => void;
  onCounter?: () => void;
  onChatWithDriver?: () => void;
}

export default function OfferCard({
  offer,
  isFarmer,
  onAccept,
  onReject,
  onCounter,
  onChatWithDriver,
}: Props) {
  const { state, getColors } = useApp();
  const colors = getColors();
  const createdAt = new Date(offer.createdAt).getTime();
  const isExpired = Date.now() - createdAt > 7 * 24 * 60 * 60 * 1000;

  const statusColors: Record<string, string> = {
    pending: colors.warning,
    accepted: colors.success,
    rejected: colors.error,
    countered: colors.info,
    cancelled: colors.textLight,
    expired: colors.error,
  };

  const statusIcons: Record<string, string> = {
    pending: 'time',
    accepted: 'checkmark-circle',
    rejected: 'close-circle',
    countered: 'swap-horizontal',
    cancelled: 'ban',
    expired: 'hourglass-outline',
  };

  const displayStatus =
    isExpired && (offer.status === 'pending' || offer.status === 'countered')
      ? 'expired'
      : offer.status;

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1 },
      ]}
    >
      <View style={styles.header}>
        <View style={styles.cropInfo}>
          <DynamicText style={[styles.cropName, { color: colors.text }]}>
            {offer.cropName}
          </DynamicText>
          <View style={styles.partnerRow}>
            <DynamicText style={[styles.buyerName, { color: colors.textSecondary }]}>
              {isFarmer ? offer.buyerName : offer.farmerName || "Farmer's Offer"}
            </DynamicText>
            <View style={[styles.ratingBadge, { backgroundColor: colors.warning + '18' }]}>
              <Ionicons name="star" size={10} color={colors.warning} />
              <DynamicText style={[styles.ratingText, { color: colors.warning }]}>
                {isFarmer
                  ? typeof offer.buyerRating === 'object'
                    ? offer.buyerRating?.average
                    : offer.buyerRating || '0.0'
                  : typeof offer.farmerRating === 'object'
                    ? offer.farmerRating?.average
                    : offer.farmerRating || '0.0'}
              </DynamicText>
            </View>
          </View>
        </View>
        <View style={[styles.statusBadge, { backgroundColor: statusColors[displayStatus] + '18' }]}>
          <Ionicons
            name={statusIcons[displayStatus] as any}
            size={14}
            color={statusColors[displayStatus]}
          />
          <DynamicText style={[styles.statusText, { color: statusColors[displayStatus] }]}>
            {(displayStatus?.charAt(0)?.toUpperCase() || 'U') + (displayStatus?.slice(1) || '')}
          </DynamicText>
        </View>
      </View>

      <View style={[styles.details, { backgroundColor: colors.surfaceVariant }]}>
        {/* Expiry Warning Message */}
        {!isExpired && (offer.status === 'pending' || offer.status === 'countered') && (
          <View
            style={[
              styles.expiryWarning,
              { backgroundColor: colors.warning + '15', borderColor: colors.warning + '35' },
            ]}
          >
            <Ionicons name="timer-outline" size={14} color={colors.warning} />
            <DynamicText style={[styles.expiryWarningText, { color: colors.warning }]}>
              VALID FOR 7 DAYS • Expires:{' '}
              {new Date(offer.expiresAt || createdAt + 7 * 24 * 60 * 60 * 1000).toLocaleDateString(
                'en-IN',
              )}
            </DynamicText>
          </View>
        )}

        {/* Fee Responsibility Disclosure */}
        {(offer.status === 'pending' || offer.status === 'countered') && (
          <View
            style={[
              styles.feeDisclosure,
              { backgroundColor: colors.primary + '0C', borderLeftColor: colors.primary },
            ]}
          >
            <Ionicons name="information-circle" size={14} color={colors.primary} />
            <DynamicText style={[styles.feeDisclosureText, { color: colors.textSecondary }]}>
              Note: Buyer pays all transport and platform service charges at final payment.
            </DynamicText>
          </View>
        )}

        <View style={[styles.detailRow, { borderBottomColor: colors.border }]}>
          <DynamicText style={[styles.detailLabel, { color: colors.textSecondary }]}>
            Quantity
          </DynamicText>
          <DynamicText style={[styles.detailValue, { color: colors.text }]}>
            {offer.quantity} kg
          </DynamicText>
        </View>
        <View style={styles.detailRow}>
          <DynamicText style={[styles.detailLabel, { color: colors.textSecondary }]}>
            Original Bid
          </DynamicText>
          <DynamicText style={[styles.detailValue, { color: colors.text }]}>
            ₹{offer.pricePerKg}/kg
          </DynamicText>
        </View>

        {/* Backend 2026: counterOffer object logic */}
        {offer.counterOffer?.price && (
          <View style={styles.detailRow}>
            <DynamicText style={[styles.detailLabel, { color: colors.textSecondary }]}>
              Counter Price (By {offer.counterOffer.by})
            </DynamicText>
            <DynamicText style={[styles.detailValue, { color: colors.info }]}>
              ₹{offer.counterOffer.price}/kg
            </DynamicText>
          </View>
        )}

        <View style={[styles.detailRow, styles.totalRow, { borderTopColor: colors.border }]}>
          <DynamicText style={[styles.totalLabel, { color: colors.text }]}>
            Total Amount
          </DynamicText>
          <DynamicText style={[styles.totalValue, { color: colors.primary }]}>
            ₹
            {(offer.counterOffer?.price
              ? offer.counterOffer.price * offer.quantity
              : offer.totalAmount
            ).toLocaleString('en-IN')}
          </DynamicText>
        </View>
      </View>

      {offer.message && (
        <View
          style={[
            styles.messageBox,
            { backgroundColor: colors.border + '20', borderRadius: BorderRadius.sm, padding: Spacing.sm },
          ]}
        >
          <Ionicons name="chatbubble-outline" size={14} color={colors.textSecondary} />
          <DynamicText style={[styles.message, { color: colors.textSecondary }]}>
            {offer.message}
          </DynamicText>
        </View>
      )}

      {/* Action Logic for Pending Offers (Farmer) */}
      {offer.status === 'pending' && isFarmer && !isExpired && (
        <View style={styles.actions}>
          <TouchableOpacity
            style={[styles.actionBtn, { borderColor: colors.error, borderWidth: 1 }]}
            onPress={onReject}
            activeOpacity={0.8}
          >
            <Ionicons name="close" size={16} color={colors.error} />
            <DynamicText style={[styles.actionText, { color: colors.error }]}>Reject</DynamicText>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.actionBtn, { borderColor: colors.info, borderWidth: 1 }]}
            onPress={onCounter}
            activeOpacity={0.8}
          >
            <Ionicons name="swap-horizontal" size={16} color={colors.info} />
            <DynamicText style={[styles.actionText, { color: colors.info }]}>Counter</DynamicText>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.actionBtn, { backgroundColor: colors.primary }]}
            onPress={onAccept}
            activeOpacity={0.8}
          >
            <Ionicons name="checkmark" size={16} color={Colors.white} />
            <DynamicText style={[styles.actionText, { color: Colors.white }]}>Accept</DynamicText>
          </TouchableOpacity>
        </View>
      )}

      {/* Action Logic for Countered Offers */}
      {offer.status === 'countered' && !isExpired && (
        <View style={styles.actions}>
          {((!isFarmer && offer.counterOffer?.by === 'farmer') ||
            (isFarmer && offer.counterOffer?.by === 'buyer')) && (
            <>
              <TouchableOpacity
                style={[styles.actionBtn, { borderColor: colors.error, borderWidth: 1 }]}
                onPress={onReject}
                activeOpacity={0.8}
              >
                <DynamicText style={[styles.actionText, { color: colors.error }]}>
                  Decline
                </DynamicText>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.actionBtn, { backgroundColor: colors.primary }]}
                onPress={onAccept}
                activeOpacity={0.8}
              >
                <DynamicText style={[styles.actionText, { color: Colors.white }]}>
                  Accept Proposal
                </DynamicText>
              </TouchableOpacity>
            </>
          )}
        </View>
      )}

      {/* Chat with Logistic Partner */}
      {offer.selectedTruck && (
        <TouchableOpacity
          style={[styles.actionBtn, { backgroundColor: colors.info, marginBottom: 12 }]}
          onPress={onChatWithDriver}
          activeOpacity={0.8}
        >
          <Ionicons name="bus-outline" size={16} color={Colors.white} />
          <DynamicText style={[styles.actionText, { color: Colors.white }]}>
            Chat with Driver
          </DynamicText>
        </TouchableOpacity>
      )}

      <View style={styles.footerRow}>
        {isExpired && (offer.status === 'pending' || offer.status === 'countered') && (
          <DynamicText style={[styles.expiredLabel, { color: colors.error }]}>
            This offer has expired
          </DynamicText>
        )}
        <DynamicText style={[styles.date, { color: colors.textLight }]}>
          Sent on: {new Date(offer.createdAt).toLocaleDateString('en-IN')}
        </DynamicText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
    ...Shadows.sm,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: Spacing.sm,
  },
  cropInfo: { flex: 1, marginRight: Spacing.xs },
  cropName: { fontSize: FontSize.lg, fontWeight: '800', letterSpacing: -0.3 },
  partnerRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  buyerName: { fontSize: FontSize.sm, fontWeight: '500' },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: BorderRadius.xs,
  },
  ratingText: { fontSize: 10, fontWeight: '800' },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: BorderRadius.full,
    gap: 4,
  },
  statusText: { fontSize: FontSize.xs, fontWeight: '800' },
  details: { borderRadius: BorderRadius.md, padding: Spacing.md, marginBottom: Spacing.sm },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  detailLabel: { fontSize: FontSize.sm, fontWeight: '500' },
  detailValue: { fontSize: FontSize.sm, fontWeight: '700' },
  totalRow: { borderTopWidth: 1, paddingTop: 8, marginTop: 4 },
  totalLabel: { fontSize: FontSize.md, fontWeight: '800' },
  totalValue: { fontSize: FontSize.md, fontWeight: '900' },
  messageBox: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, marginBottom: Spacing.sm },
  message: { fontSize: FontSize.xs, flex: 1, fontStyle: 'italic' },
  actions: { flexDirection: 'row', gap: Spacing.sm, marginBottom: Spacing.sm },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: BorderRadius.md,
    gap: 4,
    ...Shadows.sm,
  },
  actionText: { fontSize: FontSize.sm, fontWeight: '800' },
  expiryWarning: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    padding: 8,
    borderRadius: BorderRadius.sm,
    marginBottom: 8,
    borderWidth: 1,
  },
  expiryWarningText: {
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  feeDisclosure: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    padding: 10,
    borderRadius: BorderRadius.sm,
    marginBottom: 12,
    borderLeftWidth: 3,
  },
  feeDisclosureText: { fontSize: 11, fontWeight: '600', flex: 1, lineHeight: 15 },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  expiredLabel: { fontSize: 12, fontWeight: '800', fontStyle: 'italic' },
  date: { fontSize: FontSize.xs, fontWeight: '500' },
});

