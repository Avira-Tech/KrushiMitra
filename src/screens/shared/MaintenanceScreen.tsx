import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  TouchableOpacity,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Colors, Shadows } from '../../constants/theme';
import { useRoute, useNavigation } from '@react-navigation/native';
import { useAuth } from '../../store/AuthContext';
import { navigate } from '../../navigation/navigationRef';

export default function MaintenanceScreen() {
  const route = useRoute<any>();
  const navigation = useNavigation<any>();
  const { message, until } = route.params || {};
  const [timeLeft, setTimeLeft] = useState('');
  const { handleLogout, dispatch } = useAuth();

  useEffect(() => {
    if (!until) return;
    const interval = setInterval(() => {
      const now = new Date().getTime();
      const end = new Date(until).getTime();
      const diff = end - now;

      if (diff <= 0) {
        setTimeLeft('Finishing up...');
        clearInterval(interval);
        return;
      }

      const h = String(Math.floor(diff / (1000 * 60 * 60))).padStart(2, '0');
      const m = String(Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60))).padStart(2, '0');
      const s = String(Math.floor((diff % (1000 * 60)) / 1000)).padStart(2, '0');

      setTimeLeft(`${h}h ${m}m ${s}s`);
    }, 1000);

    return () => clearInterval(interval);
  }, [until]);

  const onRefresh = () => {
    // Attempt to navigate back to Home. If still maintenance, interceptor will catch it
    navigation.reset({ index: 0, routes: [{ name: 'Main' }] });
  };

  const onLogout = async () => {
    await handleLogout();
    navigation.reset({ index: 0, routes: [{ name: 'Welcome' }] });
  };

  return (
    <View style={styles.container}>
      <LinearGradient colors={[Colors.primaryDark, Colors.primary]} style={styles.gradient}>
        <View style={styles.content}>
          <View style={styles.iconCircle}>
            <Ionicons name="construct" size={60} color={Colors.white} />
          </View>

          <Text style={styles.title}>Under Maintenance</Text>
          <Text style={styles.subtitle}>
            {message ||
              "We're currently updating Krushimitra to serve you better. Please check back soon!"}
          </Text>

          {until && (
            <View style={styles.timerCard}>
              <Text style={styles.timerLabel}>ESTIMATED TIME REMAINING</Text>
              <Text style={styles.timerValue}>{timeLeft || '--:--:--'}</Text>
            </View>
          )}

          <TouchableOpacity style={styles.refreshBtn} onPress={onRefresh}>
            <Ionicons name="refresh" size={20} color={Colors.primary} />
            <Text style={styles.refreshText}>Check Status</Text>
          </TouchableOpacity>
          
          <TouchableOpacity style={styles.logoutBtn} onPress={onLogout}>
            <Ionicons name="log-out" size={18} color={Colors.white} />
            <Text style={styles.logoutText}>Logout</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.footer}>© 2026 Krushimitra | Farmers First</Text>
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  gradient: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 30 },
  content: { alignItems: 'center', width: '100%' },
  iconCircle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 30,
    ...Shadows.md,
  },
  title: {
    fontSize: 32,
    fontWeight: '900',
    color: Colors.white,
    marginBottom: 15,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 16,
    color: 'rgba(255,255,255,0.8)',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 40,
  },
  timerCard: {
    backgroundColor: Colors.white,
    borderRadius: 20,
    padding: 24,
    width: '100%',
    alignItems: 'center',
    ...Shadows.lg,
    marginBottom: 40,
  },
  timerLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.textSecondary,
    letterSpacing: 1.5,
    marginBottom: 8,
  },
  timerValue: { fontSize: 36, fontWeight: '900', color: Colors.primary, letterSpacing: 1 },
  refreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.white,
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 16,
    gap: 10,
    marginBottom: 16,
    ...Shadows.md,
  },
  refreshText: { fontSize: 16, fontWeight: '800', color: Colors.primary },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'transparent',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.5)',
    gap: 8,
  },
  logoutText: { fontSize: 14, fontWeight: '700', color: Colors.white },
  footer: {
    position: 'absolute',
    bottom: 40,
    color: 'rgba(255,255,255,0.5)',
    fontSize: 12,
    fontWeight: '600',
  },
});
