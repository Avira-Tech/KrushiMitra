import React, { useState, useRef, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  TextInput, FlatList, Animated, KeyboardAvoidingView, Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors, Shadows } from '../../constants/theme';
import { sendDisputeBotMessage } from '../../services/api';

interface Message {
  id: string;
  text: string;
  isBot: boolean;
  options?: string[];
  timestamp: Date;
}

export default function DisputeChatbotScreen({ navigation, route }: any) {
  const insets = useSafeAreaInsets();
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      text: '👋 Hello! I\'m the KrushiMitra Dispute Assistant.\n\nI\'m here to help you resolve issues with your orders or contracts. What problem are you facing?',
      isBot: true,
      options: ['Quality Problem', 'Payment Issue', 'Delivery Delay', 'Wrong Quantity', 'Other Issue'],
      timestamp: new Date(),
    },
  ]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);
  const [context, setContext] = useState<any>({ step: 'start' });
  const flatListRef = useRef<FlatList>(null);

  const sendMessage = useCallback(async (text: string) => {
    if (!text.trim()) return;

    const userMsg: Message = {
      id: Date.now().toString(),
      text,
      isBot: false,
      timestamp: new Date(),
    };
    setMessages((p) => [...p, userMsg]);
    setInputText('');
    setLoading(true);

    try {
      const res = await sendDisputeBotMessage({ message: text, context });
      if (res.success) {
        const botMsg: Message = {
          id: (Date.now() + 1).toString(),
          text: res.data.message,
          isBot: true,
          options: res.data.options || [],
          timestamp: new Date(),
        };
        setMessages((p) => [...p, botMsg]);
        setContext({ step: res.data.step });
      }
    } catch {
      setMessages((p) => [...p, {
        id: (Date.now() + 1).toString(),
        text: 'Sorry, I\'m having trouble connecting. Please try again or contact support directly.',
        isBot: true,
        timestamp: new Date(),
      }]);
    } finally {
      setLoading(false);
    }

    setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 200);
  }, [context]);

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <View style={{ flex: 1, backgroundColor: Colors.background }}>
      <LinearGradient
        colors={['#4527A0', '#7B1FA2']}
        style={[styles.header, { paddingTop: insets.top + 10 }]}
      >
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color="#FFF" />
        </TouchableOpacity>
        <View style={styles.botInfo}>
          <View style={styles.botAvatar}>
            <Text style={{ fontSize: 22 }}>🤖</Text>
          </View>
          <View>
            <Text style={styles.botName}>Dispute Assistant</Text>
            <View style={styles.onlineRow}>
              <View style={styles.onlineDot} />
              <Text style={styles.onlineText}>Online · Instant replies</Text>
            </View>
          </View>
        </View>
        <TouchableOpacity
          style={styles.helpBtn}
          onPress={() => navigation.navigate('HelpCenter')}
        >
          <Ionicons name="headset-outline" size={22} color="#FFF" />
        </TouchableOpacity>
      </LinearGradient>

      {/* Context Banner */}
      {route?.params?.contractId && (
        <View style={styles.contextBanner}>
          <Ionicons name="document-text-outline" size={16} color={Colors.info} />
          <Text style={styles.contextText}>
            Dispute for Contract #{route.params.contractId?.slice(-6)?.toUpperCase()}
          </Text>
        </View>
      )}

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
      >
        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 16, paddingBottom: 20 }}
          onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
          renderItem={({ item }) => (
            <View style={[styles.msgWrapper, item.isBot ? styles.botWrapper : styles.userWrapper]}>
              {item.isBot && (
                <View style={styles.botBubbleAvatar}>
                  <Text style={{ fontSize: 14 }}>🤖</Text>
                </View>
              )}
              <View style={[
                styles.bubble,
                item.isBot ? styles.botBubble : styles.userBubble,
              ]}>
                <Text style={[styles.bubbleText, item.isBot ? styles.botBubbleText : styles.userBubbleText]}>
                  {item.text}
                </Text>
                <Text style={[styles.timeText, { color: item.isBot ? Colors.textLight : 'rgba(255,255,255,0.6)' }]}>
                  {formatTime(item.timestamp)}
                </Text>

                {/* Option Buttons */}
                {item.isBot && item.options && item.options.length > 0 && (
                  <View style={styles.optionsContainer}>
                    {item.options.map((opt, i) => (
                      <TouchableOpacity
                        key={i}
                        style={styles.optionBtn}
                        onPress={() => sendMessage(opt)}
                        activeOpacity={0.7}
                      >
                        <Text style={styles.optionText}>{opt}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
              </View>
            </View>
          )}
          ListFooterComponent={loading ? (
            <View style={styles.typingIndicator}>
              <View style={styles.botBubbleAvatar}>
                <Text style={{ fontSize: 14 }}>🤖</Text>
              </View>
              <View style={styles.typingDots}>
                <Text style={styles.dot}>●</Text>
                <Text style={styles.dot}>●</Text>
                <Text style={styles.dot}>●</Text>
              </View>
            </View>
          ) : null}
        />

        {/* Input Bar */}
        <View style={[styles.inputBar, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          <View style={styles.inputContainer}>
            <TextInput
              style={styles.input}
              placeholder="Type your message..."
              value={inputText}
              onChangeText={setInputText}
              onSubmitEditing={() => sendMessage(inputText)}
              returnKeyType="send"
              multiline
              maxLength={300}
            />
          </View>
          <TouchableOpacity
            style={[styles.sendBtn, !inputText.trim() && { opacity: 0.5 }]}
            onPress={() => sendMessage(inputText)}
            disabled={!inputText.trim() || loading}
          >
            <Ionicons name="send" size={20} color="#FFF" />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingBottom: 20, gap: 12,
  },
  backBtn: { width: 40, height: 40, justifyContent: 'center' },
  botInfo: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  botAvatar: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center', alignItems: 'center',
  },
  botName: { fontSize: 16, fontWeight: '800', color: '#FFF' },
  onlineRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  onlineDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#69F0AE' },
  onlineText: { fontSize: 11, color: 'rgba(255,255,255,0.8)', fontWeight: '500' },
  helpBtn: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
  contextBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: Colors.infoLight, padding: 10, paddingHorizontal: 16,
    borderBottomWidth: 1, borderBottomColor: '#B3E5FC',
  },
  contextText: { fontSize: 12, color: Colors.info, fontWeight: '600' },
  msgWrapper: { marginBottom: 14, maxWidth: '85%' },
  botWrapper: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  userWrapper: { alignSelf: 'flex-end' },
  botBubbleAvatar: {
    width: 32, height: 32, borderRadius: 16,
    backgroundColor: '#EDE7F6', justifyContent: 'center', alignItems: 'center',
    marginBottom: 2,
  },
  bubble: { borderRadius: 20, padding: 14, maxWidth: '100%' },
  botBubble: {
    backgroundColor: '#FFF', borderTopLeftRadius: 4,
    ...Shadows.sm,
  },
  userBubble: {
    backgroundColor: '#4527A0', borderTopRightRadius: 4,
  },
  bubbleText: { fontSize: 14, lineHeight: 22 },
  botBubbleText: { color: Colors.text },
  userBubbleText: { color: '#FFF' },
  timeText: { fontSize: 10, marginTop: 4, textAlign: 'right' },
  optionsContainer: { marginTop: 12, gap: 8 },
  optionBtn: {
    backgroundColor: '#EDE7F6', borderRadius: 14,
    paddingHorizontal: 14, paddingVertical: 10,
    borderWidth: 1, borderColor: '#D1C4E9',
  },
  optionText: { fontSize: 13, fontWeight: '700', color: '#4527A0' },
  typingIndicator: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  typingDots: {
    flexDirection: 'row', gap: 4, backgroundColor: '#FFF',
    padding: 12, borderRadius: 16, ...Shadows.sm,
  },
  dot: { fontSize: 14, color: '#4527A0' },
  inputBar: {
    flexDirection: 'row', alignItems: 'flex-end', gap: 10,
    padding: 12, paddingTop: 10,
    backgroundColor: '#FFF', borderTopWidth: 1, borderTopColor: Colors.border,
  },
  inputContainer: { flex: 1 },
  input: {
    backgroundColor: '#F8F9FA', borderRadius: 22,
    paddingHorizontal: 16, paddingVertical: 10,
    fontSize: 14, maxHeight: 100, borderWidth: 1, borderColor: Colors.border,
  },
  sendBtn: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: '#4527A0', justifyContent: 'center', alignItems: 'center',
  },
});
