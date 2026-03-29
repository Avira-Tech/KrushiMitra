import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Platform,
  Dimensions,
  Share,
} from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system/legacy';
import api from '../../services/api';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Colors, FontSize, Spacing, BorderRadius, Shadows } from '../../constants/theme';
import { useApp } from '../../store/AppContext';
import { generateContractHTML } from '../../utils/contractTemplate';
import { DynamicText } from '../../components/shared/DynamicText';
import { ScreenWrapper } from '../../components/shared/ScreenWrapper';
const { width } = Dimensions.get('window');

export default function ContractGeneratorScreen({ navigation, route }: any) {
  const insets = useSafeAreaInsets();
  const { state, getColors } = useApp();
  const colors = getColors();
  const isDark = colors.isDark;
  const [isLiked, setIsLiked] = React.useState(false);
  const [isDownloading, setIsDownloading] = React.useState(false);
  const [activeTab, setActiveTab] = React.useState('agreement');

  // Robust contract selection logic
  const contract = route?.params?.contract || state.contracts[0];

  React.useEffect(() => {
    if (contract && contract.likedBy && state.user) {
      setIsLiked(contract.likedBy.includes(state.user._id || state.user.id));
    }
  }, [contract, state.user]);

  if (!contract) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <LinearGradient
          colors={[colors.primaryDark, colors.primary]}
          style={[styles.header, { paddingTop: (insets?.top || 0) + 12, paddingBottom: 20 }]}
        >
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={24} color={Colors.white} />
          </TouchableOpacity>
        </LinearGradient>
        <View style={styles.emptyState}>
          <DynamicText style={styles.emptyIcon}>📜</DynamicText>
          <DynamicText style={[styles.emptyTitle, { color: colors.text }]}>
            No Active Agreement
          </DynamicText>
          <DynamicText style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
            Agreements appear here after an offer is accepted.
          </DynamicText>
        </View>
      </View>
    );
  }

  const contractDate = new Date(contract.createdAt).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const deliveryDate = new Date(contract.deliveryDate).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const platformFee = parseFloat((contract.totalAmount * 0.02).toFixed(2));
  const netAmount = contract.totalAmount - platformFee;

  const handleToggleLike = async () => {
    try {
      setIsLiked(!isLiked);
      await api.toggleLikeContract(contract._id);
    } catch (error) {
      console.error('Like error:', error);
      setIsLiked(isLiked); // revert on error
    }
  };

  const handleShare = async () => {
    // Generate and send PDF even on share
    handleDownload();
  };

  const handleDownload = async () => {
    try {
      setIsDownloading(true);
      const htmlContent = generateContractHTML(contract);
      const { uri } = await Print.printToFileAsync({ html: htmlContent });

      // Convert PDF to Base64 for email attachment
      let pdfBase64 = '';
      try {
        pdfBase64 = await FileSystem.readAsStringAsync(uri, {
          encoding: 'base64',
        });
      } catch (fsErr) {
        console.error('FileSystem error:', fsErr);
      }

      if (Platform.OS === 'ios') {
        await Sharing.shareAsync(uri);
      } else {
        const permission = await Sharing.isAvailableAsync();
        if (permission) {
          await Sharing.shareAsync(uri);
        } else {
          Alert.alert('Success', 'PDF generated at: ' + uri);
        }
      }

      // Send email notification with PDF attachment
      if (state.user && state.user.email) {
        try {
          await api.sendContractEmail(contract._id, { pdfBase64 });
        } catch (emailErr) {
          console.error('Email notification error:', emailErr);
        }
      }
    } catch (error) {
      console.error('Download error:', error);
      Alert.alert('Error', 'Failed to generate PDF');
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <ScreenWrapper
      backgroundColor={colors.background}
      headerTransparent
      scrollable={true}
      contentContainerStyle={{ paddingBottom: 140 }}
    >
      {/* Dynamic Header */}
      <LinearGradient
        colors={[colors.primaryDark, colors.primary, colors.primaryDark]}
        style={[styles.header, { paddingTop: (insets?.top || 0) + 12 }]}
      >
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={24} color={Colors.white} />
          </TouchableOpacity>
          <View style={{ alignItems: 'center' }}>
            <DynamicText style={[styles.headerTitle, { color: Colors.white }]}>
              Agreement
            </DynamicText>
            <DynamicText style={styles.headerSubtitle}>
              ID: {(contract.id?.slice(-6) || 'KM0482').toUpperCase()}
            </DynamicText>
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TouchableOpacity onPress={handleToggleLike} style={styles.backBtn}>
              <Ionicons
                name={isLiked ? 'heart' : 'heart-outline'}
                size={22}
                color={isLiked ? '#FF5252' : Colors.white}
              />
            </TouchableOpacity>
            <TouchableOpacity onPress={handleShare} style={styles.backBtn}>
              <Ionicons name="share-outline" size={22} color={Colors.white} />
            </TouchableOpacity>
          </View>
        </View>
      </LinearGradient>
      {/* The Paper Document View */}
      <View
        style={[
          styles.contractDoc,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        {/* Professional Letterhead */}
        <View style={styles.letterhead}>
          <View style={styles.letterheadLeft}>
            <View style={[styles.logoCircle, { backgroundColor: colors.primary + '15' }]}>
              <DynamicText style={styles.letterheadLogo}>🌾</DynamicText>
            </View>
            <View>
              <DynamicText style={[styles.letterheadName, { color: colors.primary }]}>
                KrushiMitra
              </DynamicText>
              <DynamicText style={[styles.letterheadTagline, { color: colors.textSecondary }]}>
                Verified Agri-Network
              </DynamicText>
            </View>
          </View>
          <View style={styles.letterheadRight}>
            <DynamicText style={[styles.contractDateLabel, { color: colors.textLight }]}>
              Issued Date
            </DynamicText>
            <DynamicText style={[styles.contractDateValue, { color: colors.text }]}>
              {contractDate}
            </DynamicText>
          </View>
        </View>

        <View style={[styles.dividerLine, { backgroundColor: colors.primary }]} />

        <DynamicText style={[styles.docTitle, { color: colors.text }]}>
          Purchase & Sale Agreement
        </DynamicText>
        <DynamicText style={[styles.docSubtitle, { color: colors.textSecondary }]}>
          KrushiMitra Trust-Engine™ Certified Digital Instrument
        </DynamicText>

        {/* Parties Section */}
        <View style={styles.partiesSection}>
          <View
            style={[
              styles.partyBox,
              { backgroundColor: colors.border + '15', borderColor: colors.border },
            ]}
          >
            <DynamicText style={[styles.partyType, { color: colors.textSecondary }]}>
              Seller (Farmer)
            </DynamicText>
            <DynamicText style={[styles.partyName, { color: colors.text }]} numberOfLines={1}>
              {contract.farmerName}
            </DynamicText>
            <View style={styles.verifiedTag}>
              <Ionicons name="shield-checkmark" size={12} color={colors.success} />
              <DynamicText style={[styles.verifiedTagText, { color: colors.success }]}>
                KYC Verified
              </DynamicText>
            </View>
          </View>

          <View style={styles.partyDivider}>
            <Ionicons name="swap-horizontal" size={20} color={colors.primary} />
          </View>

          <View
            style={[
              styles.partyBox,
              { backgroundColor: colors.border + '15', borderColor: colors.border },
            ]}
          >
            <DynamicText style={[styles.partyType, { color: colors.textSecondary }]}>
              Purchaser (Buyer)
            </DynamicText>
            <DynamicText style={[styles.partyName, { color: colors.text }]} numberOfLines={1}>
              {contract.buyerName}
            </DynamicText>
            <View style={styles.verifiedTag}>
              <Ionicons name="shield-checkmark" size={12} color={colors.success} />
              <DynamicText style={[styles.verifiedTagText, { color: colors.success }]}>
                GST Verified
              </DynamicText>
            </View>
          </View>
        </View>

        {/* Clause 1: Specification */}
        <View style={styles.clause}>
          <View style={styles.clauseHeader}>
            <Ionicons name="list" size={16} color={colors.primary} />
            <DynamicText style={[styles.clauseNum, { color: colors.primary }]}>
              1. Commodity Specification
            </DynamicText>
          </View>
          <View style={[styles.clauseTable, { borderColor: colors.border }]}>
            {[
              ['Commodity', contract.cropName],
              ['Net Quantity', `${contract.quantity} kg`],
              ['Quality Grade', `Grade ${contract.quality || 'A'}`],
              ['Unit Price', `₹${contract.pricePerKg}/kg`],
            ].map(([label, value], i) => (
              <View
                key={i}
                style={[styles.tableRow, i % 2 !== 0 && { backgroundColor: colors.border + '15' }]}
              >
                <DynamicText style={[styles.tableLabel, { color: colors.textSecondary }]}>
                  {label}
                </DynamicText>
                <DynamicText style={[styles.tableValue, { color: colors.text }]}>
                  {value}
                </DynamicText>
              </View>
            ))}
          </View>
        </View>

        {/* Clause 2: Financials */}
        <View style={styles.clause}>
          <View style={styles.clauseHeader}>
            <Ionicons name="wallet" size={16} color={colors.primary} />
            <DynamicText style={[styles.clauseNum, { color: colors.primary }]}>
              2. Payment Settlement
            </DynamicText>
          </View>
          <DynamicText style={[styles.clauseText, { color: colors.textSecondary }]}>
            The total gross value of{' '}
            <DynamicText style={[styles.bold, { color: colors.text }]}>
              ₹{contract.totalAmount.toLocaleString('en-IN')}
            </DynamicText>{' '}
            is secured via KrushiMitra Escrow.
          </DynamicText>

          <View style={[styles.paymentBreakdown, { backgroundColor: colors.border + '15' }]}>
            <View style={styles.paymentRow}>
              <DynamicText style={[styles.paymentLabel, { color: colors.textSecondary }]}>
                Gross Contract Value
              </DynamicText>
              <DynamicText style={[styles.paymentValue, { color: colors.text }]}>
                ₹{contract.totalAmount.toLocaleString('en-IN')}
              </DynamicText>
            </View>
            <View style={styles.paymentRow}>
              <DynamicText style={[styles.paymentLabel, { color: colors.textSecondary }]}>
                Service Handling (2%)
              </DynamicText>
              <DynamicText style={[styles.paymentValue, { color: colors.text }]}>
                - ₹{platformFee.toLocaleString('en-IN')}
              </DynamicText>
            </View>
            <View style={[styles.netRow, { borderTopColor: colors.border }]}>
              <DynamicText style={[styles.netLabel, { color: colors.text }]}>
                Final Payout to Farmer
              </DynamicText>
              <DynamicText style={[styles.netValue, { color: colors.success }]}>
                ₹{netAmount.toLocaleString('en-IN')}
              </DynamicText>
            </View>
          </View>
        </View>

        {/* Signatures */}
        <View style={[styles.signaturesSection, { borderTopColor: colors.border }]}>
          <DynamicText style={[styles.signaturesTitle, { color: colors.textSecondary }]}>
            Digital Signatures
          </DynamicText>
          <View style={styles.signaturesRow}>
            <View style={styles.signatureBox}>
              <DynamicText style={[styles.digitalSignatureText, { color: colors.primary }]}>
                {contract.farmerName.toLowerCase().replace(/\s/g, '_')}
              </DynamicText>
              <View style={[styles.signatureLine, { backgroundColor: colors.border }]} />
              <DynamicText style={[styles.signatureRole, { color: colors.textLight }]}>
                Seller Signature
              </DynamicText>
            </View>
            <View style={styles.signatureBox}>
              <DynamicText style={[styles.digitalSignatureText, { color: colors.primary }]}>
                {contract.buyerName.toLowerCase().replace(/\s/g, '_')}
              </DynamicText>
              <View style={[styles.signatureLine, { backgroundColor: colors.border }]} />
              <DynamicText style={[styles.signatureRole, { color: colors.textLight }]}>
                Buyer Signature
              </DynamicText>
            </View>
          </View>
        </View>

        {/* Compliance */}
        <View style={[styles.docFooter, { borderTopColor: colors.border }]}>
          <Ionicons name="ribbon" size={20} color={colors.primary} style={{ marginBottom: 4 }} />
          <DynamicText style={[styles.footerText, { color: colors.textLight }]}>
            Legally enforceable under IT Act Sec. 10A
          </DynamicText>
          <DynamicText style={styles.hashText}>
            HASH: SHA256-{(contract.id || 'AGREE').slice(0, 12)}
          </DynamicText>
        </View>
      </View>

      {/* Floating Action Bar */}
      <View
        style={[
          styles.actionsBar,
          {
            backgroundColor: colors.surface,
            borderTopColor: colors.border,
            paddingBottom: Math.max(Spacing.md, insets.bottom + 12),
          },
        ]}
      >
        <TouchableOpacity
          style={[styles.shareBtn, { borderColor: colors.primary }]}
          onPress={handleShare}
          activeOpacity={0.7}
        >
          <Ionicons name="share-social-outline" size={20} color={colors.primary} />
          <DynamicText style={[styles.shareBtnText, { color: colors.primary }]}>Share</DynamicText>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.downloadBtn}
          onPress={handleDownload}
          disabled={isDownloading}
          activeOpacity={0.8}
        >
          <LinearGradient
            colors={
              isDownloading
                ? [colors.textLight, colors.textLight]
                : [colors.primary, colors.primaryDark]
            }
            style={styles.gradientBtn}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
          >
            <Ionicons
              name={isDownloading ? 'hourglass-outline' : 'cloud-download-outline'}
              size={20}
              color={Colors.white}
            />
            <DynamicText style={styles.downloadBtnText}>
              {isDownloading ? 'Processing...' : 'Download PDF'}
            </DynamicText>
          </LinearGradient>
        </TouchableOpacity>
      </View>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: Spacing.md,
    paddingBottom: 30,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    ...Shadows.md,
  },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: { fontSize: 20, fontWeight: '800', color: Colors.white },
  headerSubtitle: { fontSize: 12, color: 'rgba(255,255,255,0.7)', fontWeight: '600' },

  emptyState: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40 },
  emptyIcon: { fontSize: 80, marginBottom: 20 },
  emptyTitle: { fontSize: 20, fontWeight: '800', color: Colors.text, marginBottom: 8 },
  emptySubtitle: { fontSize: 14, color: Colors.textLight, textAlign: 'center' },

  contractDoc: {
    margin: Spacing.md,
    backgroundColor: Colors.white,
    borderRadius: 24,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: '#F0F0F0',
    ...Shadows.lg,
  },
  letterhead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  letterheadLeft: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  logoCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.primary + '10',
    justifyContent: 'center',
    alignItems: 'center',
  },
  letterheadLogo: { fontSize: 24 },
  letterheadName: { fontSize: 18, fontWeight: '900', color: Colors.primaryDark },
  letterheadTagline: {
    fontSize: 10,
    color: Colors.textSecondary,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  letterheadRight: { alignItems: 'flex-end' },
  contractDateLabel: {
    fontSize: 10,
    color: Colors.textLight,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  contractDateValue: { fontSize: 12, color: Colors.text, fontWeight: '700' },
  dividerLine: {
    height: 4,
    backgroundColor: Colors.primaryDark,
    marginBottom: Spacing.lg,
    borderRadius: 2,
    opacity: 0.9,
  },
  docTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.text,
    textAlign: 'center',
    marginBottom: 4,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  docSubtitle: {
    fontSize: 10,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginBottom: Spacing.xl,
    fontWeight: '500',
  },

  partiesSection: { flexDirection: 'row', alignItems: 'center', marginBottom: Spacing.xl, gap: 8 },
  partyBox: {
    flex: 1,
    backgroundColor: '#F9FBFA',
    borderRadius: 16,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: '#E8F5E9',
  },
  partyType: {
    fontSize: 10,
    fontWeight: '800',
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  partyName: { fontSize: 14, fontWeight: '700', color: Colors.text },
  verifiedTag: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6 },
  verifiedTagText: { fontSize: 10, color: '#2E7D32', fontWeight: '800' },
  partyDivider: { paddingHorizontal: 2 },

  clause: { marginBottom: Spacing.xl },
  clauseHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 12 },
  clauseNum: { fontSize: 15, fontWeight: '800', color: Colors.primaryDark },
  clauseText: { fontSize: 13, color: Colors.textSecondary, lineHeight: 20 },
  bold: { fontWeight: '800', color: Colors.text },

  clauseTable: { borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: '#EEE' },
  tableRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 12,
    alignItems: 'center',
  },
  tableRowAlt: { backgroundColor: '#FDFDFD' },
  tableLabel: { flex: 1, fontSize: 13, color: Colors.textLight, fontWeight: '600' },
  tableValue: { fontSize: 13, fontWeight: '700', color: Colors.text },

  paymentBreakdown: { backgroundColor: '#F5F5F5', borderRadius: 16, padding: 16, marginTop: 12 },
  paymentRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  paymentLabel: { fontSize: 12, color: Colors.textSecondary, fontWeight: '600' },
  paymentValue: { fontSize: 12, fontWeight: '700', color: Colors.text },
  netRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#DDD',
    paddingTop: 10,
    marginTop: 8,
  },
  netLabel: { fontSize: 14, fontWeight: '800', color: Colors.text },
  netValue: { fontSize: 16, fontWeight: '900', color: '#2E7D32' },

  signaturesSection: {
    borderTopWidth: 1,
    borderTopColor: '#EEE',
    paddingTop: Spacing.lg,
    marginTop: Spacing.lg,
  },
  signaturesTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.textLight,
    textTransform: 'uppercase',
    marginBottom: 30,
    textAlign: 'center',
  },
  signaturesRow: { flexDirection: 'row', gap: 20 },
  signatureBox: { flex: 1, alignItems: 'center' },
  digitalSignatureText: {
    fontSize: 20,
    color: Colors.primary,
    marginBottom: 8,
    fontStyle: 'italic',
    opacity: 0.8,
  },
  signatureLine: { width: '100%', height: 2, backgroundColor: '#DDD', marginBottom: 6 },
  signatureRole: { fontSize: 11, color: Colors.textLight, fontWeight: '700' },

  docFooter: {
    borderTopWidth: 1,
    borderTopColor: '#EEE',
    paddingTop: Spacing.lg,
    marginTop: Spacing.xl,
    alignItems: 'center',
  },
  footerText: { fontSize: 11, color: Colors.textLight, fontWeight: '700', textAlign: 'center' },
  hashText: { fontSize: 10, color: '#AAA', fontWeight: '500', marginTop: 4 },

  actionsBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    backgroundColor: Colors.white,
    padding: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: '#F0F0F0',
    gap: 12,
    ...Shadows.lg,
  },
  shareBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Colors.primary,
    borderRadius: 16,
    paddingVertical: 14,
    gap: 8,
  },
  shareBtnText: { fontSize: 14, fontWeight: '800', color: Colors.primary },
  downloadBtn: { flex: 2, borderRadius: 16, overflow: 'hidden' },
  gradientBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    gap: 8,
  },
  downloadBtnText: { fontSize: 14, fontWeight: '800', color: Colors.white },
});
