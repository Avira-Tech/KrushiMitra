import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Image,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as ImagePicker from 'expo-image-picker';
import { Colors, Shadows, BorderRadius, Spacing, FontSize } from '../../constants/theme';
import { client } from '../../services/api';

export default function ReportIssueScreen({ route, navigation }: any) {
  const { contractId, orderId } = route.params;
  const insets = useSafeAreaInsets();

  const [reason, setReason] = useState('quality_issue');
  const [description, setDescription] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  const reasons = [
    { id: 'quality_issue', label: 'Quality Issue' },
    { id: 'quantity_mismatch', label: 'Quantity Mismatch' },
    { id: 'delivery_delay', label: 'Delivery Delay' },
    { id: 'payment_issue', label: 'Payment Issue' },
    { id: 'other', label: 'Other' },
  ];

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: 'images' as any,
      allowsMultipleSelection: true,
      quality: 0.7,
    });

    if (!result.canceled) {
      const newUris = result.assets.map((a) => a.uri);
      setImages([...images, ...newUris]);
    }
  };

  const handleSubmit = async () => {
    if (!description.trim()) {
      Alert.alert('Error', 'Please provide a detailed description of the issue.');
      return;
    }

    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('contract', contractId);
      formData.append('reason', reason);
      formData.append('description', description);

      images.forEach((uri, i) => {
        formData.append('evidence', {
          uri,
          name: `evidence_${i}.jpg`,
          type: 'image/jpeg',
        } as any);
      });

      const res = await client.post('/api/v1/disputes', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      if (res.data.success) {
        Alert.alert(
          'Issue Reported',
          'Our team will review your report and get back to you within 24-48 hours.',
          [{ text: 'OK', onPress: () => navigation.goBack() }],
        );
      }
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.message || 'Failed to submit report');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: Colors.background }}>
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Report an Issue</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.label}>Select Reason</Text>
        <View style={styles.reasonGrid}>
          {reasons.map((r) => (
            <TouchableOpacity
              key={r.id}
              style={[styles.reasonChip, reason === r.id && styles.activeChip]}
              onPress={() => setReason(r.id)}
            >
              <Text style={[styles.chipText, reason === r.id && styles.activeChipText]}>
                {r.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.label}>Description</Text>
        <TextInput
          style={styles.input}
          placeholder="Tell us what went wrong..."
          multiline
          numberOfLines={6}
          value={description}
          onChangeText={setDescription}
          textAlignVertical="top"
        />

        <Text style={styles.label}>Evidence (Optional)</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.imageScroll}>
          {images.map((uri, index) => (
            <View key={index} style={styles.imageWrap}>
              <Image source={{ uri }} style={styles.evidenceImage} />
              <TouchableOpacity
                style={styles.removeBtn}
                onPress={() => setImages(images.filter((_, i) => i !== index))}
              >
                <Ionicons name="close-circle" size={20} color={Colors.error} />
              </TouchableOpacity>
            </View>
          ))}
          <TouchableOpacity style={styles.addBtn} onPress={pickImage}>
            <Ionicons name="camera-outline" size={30} color={Colors.primary} />
            <Text style={styles.addBtnText}>Add Photo</Text>
          </TouchableOpacity>
        </ScrollView>

        <TouchableOpacity
          style={[styles.submitBtn, loading && { opacity: 0.7 }]}
          onPress={handleSubmit}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#FFF" />
          ) : (
            <Text style={styles.submitBtnText}>Submit Report</Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 15,
    backgroundColor: '#FFF',
    ...Shadows.sm,
  },
  backBtn: { width: 40, height: 40, justifyContent: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '800', color: Colors.text },
  content: { padding: 20 },
  label: { fontSize: 16, fontWeight: '700', color: Colors.text, marginBottom: 12, marginTop: 10 },
  reasonGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 20 },
  reasonChip: {
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: '#F0F2F5',
    borderWidth: 1,
    borderColor: '#E1E4E8',
  },
  activeChip: { backgroundColor: Colors.primary + '15', borderColor: Colors.primary },
  chipText: { fontSize: 14, color: Colors.textSecondary, fontWeight: '600' },
  activeChipText: { color: Colors.primary, fontWeight: '700' },
  input: {
    backgroundColor: '#F8F9FA',
    borderRadius: 16,
    padding: 15,
    fontSize: 15,
    borderWidth: 1,
    borderColor: '#E1E4E8',
    marginBottom: 20,
    minHeight: 120,
  },
  imageScroll: { marginBottom: 30 },
  imageWrap: { marginRight: 15, position: 'relative' },
  evidenceImage: { width: 100, height: 100, borderRadius: 12 },
  removeBtn: {
    position: 'absolute',
    top: -5,
    right: -5,
    backgroundColor: '#FFF',
    borderRadius: 10,
  },
  addBtn: {
    width: 100,
    height: 100,
    borderRadius: 12,
    backgroundColor: Colors.primary + '08',
    borderStyle: 'dashed',
    borderWidth: 1,
    borderColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  addBtnText: { fontSize: 12, color: Colors.primary, fontWeight: '700', marginTop: 5 },
  submitBtn: {
    backgroundColor: Colors.primary,
    height: 56,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    ...Shadows.md,
  },
  submitBtnText: { color: '#FFF', fontSize: 16, fontWeight: '800' },
});
