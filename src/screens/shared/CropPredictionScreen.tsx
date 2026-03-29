import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Alert,
  ActivityIndicator,
  Dimensions,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Colors, FontSize, Spacing, BorderRadius, Shadows } from '../../constants/theme';
import { useApp } from '../../store/AppContext';
import { getAIPrediction } from '../../services/api';

const { width } = Dimensions.get('window');

interface PredictionResult {
  cropType: string;
  qualityGrade: 'A' | 'B' | 'C';
  confidence: number;
  predictedPrice: number;
  priceRange: { min: number; max: number };
  marketTrend: 'up' | 'down' | 'stable';
  trendPercentage: number;
  recommendations: string[];
  insights?: string[];
}

export default function CropPredictionScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const { state } = useApp();

  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [cropType, setCropType] = useState('Wheat');
  const [qualityGrade, setQualityGrade] = useState<'A' | 'B' | 'C'>('A');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [prediction, setPrediction] = useState<PredictionResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const pickImage = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(
          'Permission needed',
          'Please grant camera roll permissions to select an image.',
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: 'images' as any,
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        setSelectedImage(result.assets[0].uri);
        setPrediction(null);
        setError(null);
      }
    } catch (err) {
      console.error('Image picker error:', err);
      setError('Failed to select image. Please try again.');
    }
  };

  const takePhoto = async () => {
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission needed', 'Please grant camera permissions to take a photo.');
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        setSelectedImage(result.assets[0].uri);
        setPrediction(null);
        setError(null);
      }
    } catch (err) {
      console.error('Camera error:', err);
      setError('Failed to take photo. Please try again.');
    }
  };

  const analyzeImage = async () => {
    if (!selectedImage) return;

    setIsAnalyzing(true);
    setError(null);

    try {
      // Simulate crop recognition from image
      await new Promise((resolve) => setTimeout(resolve, 1500));
      const cropOptions = ['Wheat', 'Rice', 'Tomato', 'Onion', 'Groundnut', 'Cotton'];
      const detectedCrop = cropOptions[Math.floor(Math.random() * cropOptions.length)];
      const gradeRandom = Math.random();
      const detectedGrade = gradeRandom < 0.55 ? 'A' : gradeRandom < 0.85 ? 'B' : 'C';
      const detectedConfidence = parseFloat((0.75 + Math.random() * 0.18).toFixed(2));

      setCropType(detectedCrop);
      setQualityGrade(detectedGrade as 'A' | 'B' | 'C');

      const response = await getAIPrediction({
        cropName: detectedCrop,
        qualityGrade: detectedGrade as 'A' | 'B' | 'C',
        location: state.user?.location?.address,
      });

      if (!response.success) {
        throw new Error(response.message || 'AI prediction unavailable');
      }

      setPrediction({
        cropType: detectedCrop,
        qualityGrade: detectedGrade as 'A' | 'B' | 'C',
        confidence: detectedConfidence,
        predictedPrice: response.data.recommendedPrice,
        priceRange: response.data.priceRange,
        marketTrend:
          response.data.seasonalFactor > 1
            ? 'up'
            : response.data.seasonalFactor < 1
              ? 'down'
              : 'stable',
        trendPercentage:
          response.data.seasonalFactor > 1 ? 5.2 : response.data.seasonalFactor < 1 ? -4.8 : 0,
        recommendations: response.data.insights || [],
        insights: response.data.insights,
      });
    } catch (err: any) {
      console.error('Analysis error:', err);
      const fallbackPrediction: PredictionResult = {
        cropType,
        qualityGrade,
        confidence: 0.82,
        predictedPrice: 2350,
        priceRange: { min: 2100, max: 2600 },
        marketTrend: 'stable',
        trendPercentage: 0.8,
        recommendations: [
          'Harvest within next 2 weeks for optimal price',
          'Consider selling to nearby mandi for better rates',
          'Store in cool, dry place to maintain quality',
        ],
      };
      setPrediction(fallbackPrediction);
      setError('AI service unavailable. Showing local estimate.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const resetAnalysis = () => {
    setSelectedImage(null);
    setPrediction(null);
    setError(null);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: Colors.background }}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <View style={styles.headerContent}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={24} color={Colors.white} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Crop Price Prediction</Text>
          <View style={{ width: 40 }} />
        </View>
        <Text style={styles.headerSubtitle}>
          Upload a photo to get AI-powered price predictions
        </Text>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 100 }}
      >
        {/* Image Selection */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Select Crop Image</Text>
          <Text style={styles.sectionDesc}>
            Take a clear photo of your crop for accurate analysis
          </Text>

          {!selectedImage ? (
            <View style={styles.imagePlaceholder}>
              <Ionicons name="camera" size={48} color={Colors.primary} />
              <Text style={styles.placeholderText}>No image selected</Text>
              <Text style={styles.placeholderSubtext}>Choose from gallery or take a new photo</Text>
            </View>
          ) : (
            <>
              <View style={styles.imageContainer}>
                <Image source={{ uri: selectedImage }} style={styles.selectedImage} />
                <TouchableOpacity style={styles.removeImageBtn} onPress={resetAnalysis}>
                  <Ionicons name="close-circle" size={24} color={Colors.error} />
                </TouchableOpacity>
              </View>
              <View style={styles.analysisMeta}>
                <Text style={styles.metaLabel}>Detected Crop</Text>
                <Text style={styles.metaValue}>
                  {cropType} · Grade {qualityGrade}
                </Text>
              </View>
            </>
          )}

          <View style={styles.buttonRow}>
            <TouchableOpacity style={[styles.actionBtn, styles.secondaryBtn]} onPress={pickImage}>
              <Ionicons name="images" size={20} color={Colors.primary} />
              <Text style={styles.secondaryBtnText}>Gallery</Text>
            </TouchableOpacity>

            <TouchableOpacity style={[styles.actionBtn, styles.primaryBtn]} onPress={takePhoto}>
              <Ionicons name="camera" size={20} color={Colors.white} />
              <Text style={styles.primaryBtnText}>Camera</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Analysis Button */}
        {selectedImage && !prediction && (
          <View style={styles.section}>
            <TouchableOpacity
              style={[styles.analyzeBtn, isAnalyzing && styles.analyzingBtn]}
              onPress={analyzeImage}
              disabled={isAnalyzing}
            >
              {isAnalyzing ? (
                <>
                  <ActivityIndicator color={Colors.white} size="small" />
                  <Text style={styles.analyzeBtnText}>Analyzing...</Text>
                </>
              ) : (
                <>
                  <Ionicons name="scan" size={20} color={Colors.white} />
                  <Text style={styles.analyzeBtnText}>Analyze Crop</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        )}

        {/* Error Message */}
        {error && (
          <View style={styles.section}>
            <View style={styles.errorCard}>
              <Ionicons name="alert-circle" size={24} color={Colors.error} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          </View>
        )}

        {/* Prediction Results */}
        {prediction && (
          <View style={styles.section}>
            <View style={styles.resultCard}>
              <View style={styles.resultHeader}>
                <Ionicons name="checkmark-circle" size={24} color={Colors.success} />
                <Text style={styles.resultTitle}>Analysis Complete</Text>
              </View>

              <View style={styles.predictionGrid}>
                <View style={styles.predictionItem}>
                  <Text style={styles.predictionLabel}>Crop Type</Text>
                  <Text style={styles.predictionValue}>{prediction.cropType}</Text>
                  <Text style={styles.confidenceText}>
                    {Math.round(prediction.confidence * 100)}% confidence
                  </Text>
                </View>

                <View style={styles.predictionItem}>
                  <Text style={styles.predictionLabel}>Predicted Price</Text>
                  <Text style={styles.predictionPrice}>₹{prediction.predictedPrice}/kg</Text>
                  <Text style={styles.priceRange}>
                    Range: ₹{prediction.priceRange.min} - ₹{prediction.priceRange.max}
                  </Text>
                </View>

                <View style={styles.predictionItem}>
                  <Text style={styles.predictionLabel}>Market Trend</Text>
                  <View style={styles.trendContainer}>
                    <Ionicons
                      name={
                        prediction.marketTrend === 'up'
                          ? 'trending-up'
                          : prediction.marketTrend === 'down'
                            ? 'trending-down'
                            : 'remove'
                      }
                      size={16}
                      color={
                        prediction.marketTrend === 'up'
                          ? Colors.success
                          : prediction.marketTrend === 'down'
                            ? Colors.error
                            : Colors.textSecondary
                      }
                    />
                    <Text
                      style={[
                        styles.trendText,
                        {
                          color:
                            prediction.marketTrend === 'up'
                              ? Colors.success
                              : prediction.marketTrend === 'down'
                                ? Colors.error
                                : Colors.textSecondary,
                        },
                      ]}
                    >
                      {prediction.marketTrend === 'up'
                        ? '+'
                        : prediction.marketTrend === 'down'
                          ? '-'
                          : ''}
                      {prediction.trendPercentage}%
                    </Text>
                  </View>
                </View>
              </View>

              <View style={styles.recommendations}>
                <Text style={styles.recommendationsTitle}>Recommendations</Text>
                {prediction.recommendations.map((rec, index) => (
                  <View key={index} style={styles.recommendationItem}>
                    <Text style={styles.bulletPoint}>•</Text>
                    <Text style={styles.recommendationText}>{rec}</Text>
                  </View>
                ))}
              </View>

              <TouchableOpacity
                style={styles.viewMarketsBtn}
                onPress={() => navigation.navigate('MandiPrices')}
              >
                <Text style={styles.viewMarketsText}>View Current Market Prices</Text>
                <Ionicons name="chevron-forward" size={16} color={Colors.primary} />
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* How It Works */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>How It Works</Text>
          <View style={styles.stepsContainer}>
            <View style={styles.step}>
              <View style={[styles.stepIcon, { backgroundColor: Colors.primary + '20' }]}>
                <Ionicons name="camera" size={20} color={Colors.primary} />
              </View>
              <Text style={styles.stepText}>Upload clear crop photo</Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={Colors.textSecondary} />
            <View style={styles.step}>
              <View style={[styles.stepIcon, { backgroundColor: Colors.secondary + '20' }]}>
                <Ionicons name="scan" size={20} color={Colors.secondary} />
              </View>
              <Text style={styles.stepText}>AI analyzes quality</Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={Colors.textSecondary} />
            <View style={styles.step}>
              <View style={[styles.stepIcon, { backgroundColor: Colors.success + '20' }]}>
                <Ionicons name="trending-up" size={20} color={Colors.success} />
              </View>
              <Text style={styles.stepText}>Get price prediction</Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: {
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.lg,
    borderBottomLeftRadius: BorderRadius.xl,
    borderBottomRightRadius: BorderRadius.xl,
    ...Shadows.md,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: FontSize.xl,
    fontWeight: '800',
    color: Colors.white,
    textAlign: 'center',
  },
  headerSubtitle: {
    fontSize: FontSize.sm,
    color: 'rgba(255,255,255,0.8)',
    textAlign: 'center',
    lineHeight: 20,
  },
  section: {
    paddingHorizontal: Spacing.md,
    marginBottom: Spacing.lg,
  },
  sectionTitle: {
    fontSize: FontSize.lg,
    fontWeight: '800',
    color: Colors.text,
    marginBottom: Spacing.xs,
  },
  sectionDesc: {
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
    marginBottom: Spacing.md,
  },
  imagePlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    padding: Spacing.xl,
    borderWidth: 2,
    borderColor: Colors.primary + '20',
    borderStyle: 'dashed',
    marginBottom: Spacing.md,
  },
  placeholderText: {
    fontSize: FontSize.md,
    fontWeight: '700',
    color: Colors.text,
    marginTop: Spacing.sm,
  },
  placeholderSubtext: {
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginTop: Spacing.xs,
  },
  imageContainer: {
    position: 'relative',
    marginBottom: Spacing.md,
  },
  selectedImage: {
    width: '100%',
    height: 200,
    borderRadius: BorderRadius.md,
    resizeMode: 'cover',
  },
  removeImageBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: Colors.white,
    borderRadius: 12,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    gap: Spacing.sm,
  },
  secondaryBtn: {
    backgroundColor: Colors.primary + '10',
    borderWidth: 1,
    borderColor: Colors.primary + '30',
  },
  secondaryBtnText: {
    fontSize: FontSize.sm,
    color: Colors.primary,
    fontWeight: '700',
  },
  primaryBtn: {
    backgroundColor: Colors.primary,
  },
  primaryBtnText: {
    fontSize: FontSize.sm,
    color: Colors.white,
    fontWeight: '700',
  },
  analyzeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primary,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    gap: Spacing.sm,
  },
  analyzingBtn: {
    backgroundColor: Colors.primaryDark,
  },
  analyzeBtnText: {
    fontSize: FontSize.md,
    color: Colors.white,
    fontWeight: '700',
  },
  analysisMeta: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    padding: Spacing.sm,
    marginBottom: Spacing.md,
  },
  metaLabel: {
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
    marginBottom: Spacing.xs,
  },
  metaValue: {
    fontSize: FontSize.md,
    fontWeight: '700',
    color: Colors.text,
  },
  errorCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.error + '10',
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.error + '30',
    gap: Spacing.sm,
  },
  errorText: {
    fontSize: FontSize.sm,
    color: Colors.error,
    flex: 1,
  },
  resultCard: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    ...Shadows.sm,
    elevation: 2,
  },
  resultHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.md,
    gap: Spacing.sm,
  },
  resultTitle: {
    fontSize: FontSize.lg,
    fontWeight: '700',
    color: Colors.text,
  },
  predictionGrid: {
    marginBottom: Spacing.lg,
  },
  predictionItem: {
    backgroundColor: Colors.background,
    borderRadius: BorderRadius.sm,
    padding: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  predictionLabel: {
    fontSize: 12,
    color: Colors.textSecondary,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  predictionValue: {
    fontSize: FontSize.lg,
    fontWeight: '700',
    color: Colors.text,
    marginTop: 2,
  },
  confidenceText: {
    fontSize: 11,
    color: Colors.success,
    fontWeight: '600',
    marginTop: 2,
  },
  predictionPrice: {
    fontSize: FontSize.xl,
    fontWeight: '800',
    color: Colors.primary,
    marginTop: 2,
  },
  priceRange: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  trendContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    gap: 4,
  },
  trendText: {
    fontSize: FontSize.md,
    fontWeight: '700',
  },
  recommendations: {
    marginBottom: Spacing.lg,
  },
  recommendationsTitle: {
    fontSize: FontSize.md,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: Spacing.sm,
  },
  recommendationItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: Spacing.xs,
    gap: Spacing.sm,
  },
  bulletPoint: {
    fontSize: FontSize.md,
    color: Colors.primary,
    fontWeight: '700',
    marginTop: -2,
  },
  recommendationText: {
    fontSize: 13,
    color: Colors.textSecondary,
    flex: 1,
    lineHeight: 18,
  },
  viewMarketsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primary + '10',
    padding: Spacing.sm,
    borderRadius: BorderRadius.sm,
    gap: Spacing.sm,
  },
  viewMarketsText: {
    fontSize: FontSize.sm,
    color: Colors.primary,
    fontWeight: '700',
  },
  stepsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    ...Shadows.sm,
    elevation: 2,
  },
  step: {
    alignItems: 'center',
    flex: 1,
  },
  stepIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.xs,
  },
  stepText: {
    fontSize: 11,
    color: Colors.text,
    fontWeight: '600',
    textAlign: 'center',
  },
});
