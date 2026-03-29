import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  Dimensions,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useApp } from '../../store/AppContext';
import { DynamicText } from './DynamicText';
import { Shadows } from '../../constants/theme';
import api from '../../services/api';

const { width } = Dimensions.get('window');

export const SecuritySetupModal = () => {
  const { state, dispatch, getColors } = useApp();
  const colors = getColors();

  const [visible, setVisible] = useState(false);
  const [step, setStep] = useState<
    | 'intro'
    | 'security_pin'
    | 'confirm_security'
    | 'transaction_pin'
    | 'confirm_transaction'
    | 'success'
  >('intro');

  const [securityPin, setSecurityPin] = useState('');
  const [confirmSecurityPin, setConfirmSecurityPin] = useState('');
  const [transactionPin, setTransactionPin] = useState('');
  const [confirmTransactionPin, setConfirmTransactionPin] = useState('');

  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (state.isAuthenticated && state.user) {
      // PIN security is ONLY for Farmers and Logistics partners (to protect earnings)
      const needsSecurity = state.user.role === 'farmer' || state.user.role === 'logistics';

      if (needsSecurity && (!state.user.hasSecurityPin || !state.user.hasTransactionPin)) {
        setVisible(true);
      } else {
        setVisible(false);
      }
    }
  }, [
    state.isAuthenticated,
    state.user?.role,
    state.user?.securityPin,
    state.user?.transactionPin,
  ]);

  const handleNext = () => {
    if (step === 'intro') setStep('security_pin');
    else if (step === 'security_pin') {
      if (securityPin.length < 4) return Alert.alert('Invalid', 'PIN must be 4 digits.');
      setStep('confirm_security');
    } else if (step === 'confirm_security') {
      if (securityPin !== confirmSecurityPin) {
        Alert.alert('Mismatch', 'PINs do not match.');
        setConfirmSecurityPin('');
        return;
      }
      setStep('transaction_pin');
    } else if (step === 'transaction_pin') {
      if (transactionPin.length < 4) return Alert.alert('Invalid', 'PIN must be 4 digits.');
      if (transactionPin === securityPin) {
        Alert.alert('Security Rule', 'Transaction PIN must be different from Security PIN.');
        setTransactionPin('');
        return;
      }
      setStep('confirm_transaction');
    } else if (step === 'confirm_transaction') {
      if (transactionPin !== confirmTransactionPin) {
        Alert.alert('Mismatch', 'PINs do not match.');
        setConfirmTransactionPin('');
        return;
      }
      savePins();
    }
  };

  const savePins = async () => {
    setLoading(true);
    try {
      const updateData = {
        securityPin,
        pinUpdatedAt: new Date().toISOString(),
        pinHistory: [securityPin],
        transactionPin,
        transactionPinUpdatedAt: new Date().toISOString(),
        transactionPinHistory: [transactionPin],
      };

      const res = await api.updateProfile(updateData);
      if (res.success) {
        dispatch({
          type: 'SET_USER',
          payload: {
            ...state.user,
            hasSecurityPin: true,
            hasTransactionPin: true,
          },
        });
        setStep('success');
      } else {
        Alert.alert('Error', 'Failed to save security settings.');
      }
    } catch (err) {
      Alert.alert('Error', 'An unexpected error occurred.');
    } finally {
      setLoading(false);
    }
  };

  const renderContent = () => {
    switch (step) {
      case 'intro':
        return (
          <View style={styles.stepContainer}>
            <View style={[styles.iconCircle, { backgroundColor: colors.primary + '15' }]}>
              <Ionicons name="shield-checkmark" size={48} color={colors.primary} />
            </View>
            <DynamicText style={[styles.title, { color: colors.text }]}>
              Secure Your Account
            </DynamicText>
            <DynamicText style={[styles.desc, { color: colors.textSecondary }]}>
              To protect your bank details and withdrawals, you need to set up two separate security
              PINs.
            </DynamicText>
            <TouchableOpacity
              style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
              onPress={handleNext}
            >
              <DynamicText style={styles.primaryBtnText}>Get Started</DynamicText>
            </TouchableOpacity>
          </View>
        );

      case 'security_pin':
      case 'confirm_security':
        const isConfirm = step === 'confirm_security';
        return (
          <View style={styles.stepContainer}>
            <View style={[styles.iconCircle, { backgroundColor: colors.primary + '15' }]}>
              <Ionicons
                name={isConfirm ? 'checkmark-circle' : 'lock-closed'}
                size={40}
                color={colors.primary}
              />
            </View>
            <DynamicText style={[styles.title, { color: colors.text }]}>
              {isConfirm ? 'Confirm Security PIN' : 'Set Security PIN'}
            </DynamicText>
            <DynamicText style={[styles.desc, { color: colors.textSecondary }]}>
              {isConfirm
                ? 'Re-enter your 4-digit security PIN.'
                : 'This PIN is used to access your bank details.'}
            </DynamicText>
            <View style={[styles.pinBox, { borderColor: colors.border }]}>
              <TextInput
                style={[styles.pinInput, { color: colors.text }]}
                value={isConfirm ? confirmSecurityPin : securityPin}
                onChangeText={isConfirm ? setConfirmSecurityPin : setSecurityPin}
                keyboardType="numeric"
                maxLength={4}
                secureTextEntry
                autoFocus
                placeholder="• • • •"
                placeholderTextColor={colors.textLight}
              />
            </View>
            <TouchableOpacity
              style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
              onPress={handleNext}
            >
              <DynamicText style={styles.primaryBtnText}>
                {isConfirm ? 'Confirm' : 'Continue'}
              </DynamicText>
            </TouchableOpacity>
          </View>
        );

      case 'transaction_pin':
      case 'confirm_transaction':
        const isConfirmTx = step === 'confirm_transaction';
        return (
          <View style={styles.stepContainer}>
            <View style={[styles.iconCircle, { backgroundColor: colors.success + '15' }]}>
              <Ionicons
                name={isConfirmTx ? 'checkmark-circle' : 'card'}
                size={40}
                color={colors.success}
              />
            </View>
            <DynamicText style={[styles.title, { color: colors.text }]}>
              {isConfirmTx ? 'Confirm Transaction PIN' : 'Set Transaction PIN'}
            </DynamicText>
            <DynamicText style={[styles.desc, { color: colors.textSecondary }]}>
              {isConfirmTx
                ? 'Re-enter your 4-digit transaction PIN.'
                : 'This PIN is required for all withdrawals.'}
            </DynamicText>
            <View style={[styles.pinBox, { borderColor: colors.border }]}>
              <TextInput
                style={[styles.pinInput, { color: colors.text }]}
                value={isConfirmTx ? confirmTransactionPin : transactionPin}
                onChangeText={isConfirmTx ? setConfirmTransactionPin : setTransactionPin}
                keyboardType="numeric"
                maxLength={4}
                secureTextEntry
                autoFocus
                placeholder="• • • •"
                placeholderTextColor={colors.textLight}
              />
            </View>
            <TouchableOpacity
              style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
              onPress={handleNext}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <DynamicText style={styles.primaryBtnText}>
                  {isConfirmTx ? 'Finish Setup' : 'Continue'}
                </DynamicText>
              )}
            </TouchableOpacity>
          </View>
        );

      case 'success':
        return (
          <View style={styles.stepContainer}>
            <View style={[styles.iconCircle, { backgroundColor: colors.success + '15' }]}>
              <Ionicons name="trophy" size={48} color={colors.success} />
            </View>
            <DynamicText style={[styles.title, { color: colors.text }]}>
              Security Configured!
            </DynamicText>
            <DynamicText style={[styles.desc, { color: colors.textSecondary }]}>
              Your account is now protected with two-tier PIN security. Remember to keep these PINs
              safe.
            </DynamicText>
            <TouchableOpacity
              style={[styles.primaryBtn, { backgroundColor: colors.success }]}
              onPress={() => setVisible(false)}
            >
              <DynamicText style={styles.primaryBtnText}>Start Using App</DynamicText>
            </TouchableOpacity>
          </View>
        );
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.overlay}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.container}
        >
          <View style={[styles.card, { backgroundColor: colors.surface }]}>
            <LinearGradient
              colors={[colors.primary, colors.primaryDark]}
              style={styles.topBar}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
            />
            {renderContent()}
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  container: {
    width: '100%',
    alignItems: 'center',
  },
  card: {
    width: width * 0.9,
    borderRadius: 28,
    overflow: 'hidden',
    ...Shadows.lg,
  },
  topBar: {
    height: 8,
    width: '100%',
  },
  stepContainer: {
    padding: 30,
    alignItems: 'center',
  },
  iconCircle: {
    width: 90,
    height: 90,
    borderRadius: 45,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  title: {
    fontSize: 22,
    fontWeight: '900',
    textAlign: 'center',
    marginBottom: 10,
  },
  desc: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 30,
    paddingHorizontal: 10,
  },
  pinBox: {
    width: '100%',
    height: 60,
    borderWidth: 1.5,
    borderRadius: 16,
    marginBottom: 30,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.02)',
  },
  pinInput: {
    width: '100%',
    fontSize: 28,
    fontWeight: 'bold',
    textAlign: 'center',
    letterSpacing: 15,
  },
  primaryBtn: {
    width: '100%',
    height: 56,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    ...Shadows.md,
  },
  primaryBtnText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '800',
  },
});
