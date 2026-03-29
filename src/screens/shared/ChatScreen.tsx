import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  RefreshControl,
  Dimensions,
  Alert,
  Animated,
  Modal,
  StatusBar,
  Image,
  Linking,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { io, Socket } from 'socket.io-client';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as ImagePicker from 'expo-image-picker';
import { Colors, FontSize, Spacing, BorderRadius, Shadows } from '../../constants/theme';
import { useApp } from '../../store/AppContext';
import api, { getToken, TOKEN_KEY } from '../../services/api';
import { encryptMessage, decryptMessage } from '../../utils/security';
import Constants from 'expo-constants';
import { DynamicText } from '../../components/shared/DynamicText';
import { ScreenWrapper } from '../../components/shared/ScreenWrapper';
import { PaginationControls } from '../../components/shared/PaginationControls';

const { width } = Dimensions.get('window');

// Socket URL logic
const API_URL =
  Constants.expoConfig?.extra?.apiUrl ||
  process.env.EXPO_PUBLIC_API_URL ||
  'https://krushimitra-5ohn.onrender.com';
const SOCKET_URL = API_URL.replace('/api/v1', '');
const AGORA_APP_ID =
  Constants.expoConfig?.extra?.agoraAppId ||
  process.env.EXPO_PUBLIC_AGORA_APP_ID ||
  'e8dc879b26144ef7b472f679afb6a917';

interface Message {
  _id: string;
  conversationId: string;
  sender: { _id: string; name: string; avatar?: string };
  recipient: string;
  content: string;
  messageType: string;
  createdAt: string;
  isRead: boolean;
  isDelivered: boolean;
  isDeleted?: boolean;
  edited?: boolean;
  editedAt?: number;
  offer?: any;
  mediaUrl?: string;
  reactions?: { user: string; emoji: string }[];
}

interface Conversation {
  _id: string;
  participants: { _id: string; name: string; avatar?: string; phone?: string }[];
  lastMessage?: { content: string };
  lastMessageAt?: string;
  isOnline?: boolean;
  unreadCount?: number;
}

export default function ChatScreen({ navigation, route }: any) {
  const insets = useSafeAreaInsets();
  const { state, dispatch, getColors } = useApp();
  const userId = String(state.user?._id ?? state.user?.id ?? '');
  const colors = getColors();
  const isDark = colors.isDark;

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [currentConversation, setCurrentConv] = useState<string | null>(
    route?.params?.conversationId ?? null,
  );
  const [messageText, setMessageText] = useState('');
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [connected, setConnected] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [chatContext, setChatContext] = useState<any>(null);

  const socketRef = useRef<Socket | null>(null);
  const flatListRef = useRef<FlatList>(null);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(true);

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [total, setTotal] = useState(0);

  const loadConversations = useCallback(async (p = page, l = limit) => {
    try {
      const res = await api.getConversations({ page: p, limit: l });
      if (res.success && mountedRef.current) {
        const rawConvs = res.data ?? [];
        const processedConvs = rawConvs.map((c: Conversation) => {
          const other = c.participants.find((p) => String(p._id) !== String(userId));
          return {
            ...c,
            otherParticipant: other,
            lastMessage: c.lastMessage
              ? {
                  ...c.lastMessage,
                  content: decryptMessage(c.lastMessage.content, c._id),
                }
              : undefined,
            unreadCount: c.unreadCount || 0,
          };
        });
        setConversations(processedConvs);
        setTotal(res.pagination?.total || 0);
        setPage(p);
      }
    } catch (err) {
      console.error('[ChatScreen] Load convs error:', err);
    }
  }, [userId, limit]);

  const openConversation = useCallback(async (convId: string) => {
    setCurrentConv(convId);
    setLoading(true);
    try {
      const res = await api.getMessages(convId);
      if (res.success && mountedRef.current) {
        const decryptedMessages = (res.data ?? []).map((m: any) => ({
          ...m,
          content: decryptMessage(m.content, convId),
        }));
        setMessages(decryptedMessages);
        setTimeout(() => flatListRef.current?.scrollToEnd({ animated: false }), 200);
      }

      const contextRes = await api.getChatContext(convId);
      if (contextRes.success) setChatContext(contextRes.data);

      await api.markConversationAsRead(convId);
      setConversations((prev) =>
        prev.map((c) => (c._id === convId ? { ...c, unreadCount: 0 } : c)),
      );

      socketRef.current?.emit('chat:join', { conversationId: convId });
    } catch (err) {
      console.error('[ChatScreen] Open conv error:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    const initSocket = async () => {
      const token = await getToken(TOKEN_KEY);
      if (!token) return;

      const socket = io(SOCKET_URL, {
        auth: { token },
        transports: ['polling', 'websocket'],
      });
      socketRef.current = socket;

      socket.on('connect', () => {
        setConnected(true);
        if (currentConversation) socket.emit('chat:join', { conversationId: currentConversation });
      });

      socket.on('message:new', (data: Message) => {
        if (!mountedRef.current) return;
        if (data.conversationId === currentConversation) {
          setMessages((prev) => [
            ...prev,
            { ...data, content: decryptMessage(data.content, data.conversationId) },
          ]);
          setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
          socket.emit('message:read', { messageId: data._id, conversationId: data.conversationId });
        }
        loadConversations();
      });

      socket.on('typing:active', () => setIsTyping(true));
      socket.on('typing:inactive', () => setIsTyping(false));

      socket.on('call:incoming', (data) => {
        Alert.alert('Incoming Call', `${data.callerName} is calling you...`, [
          {
            text: 'Reject',
            onPress: () =>
              socket.emit('call:reject', {
                callerId: data.callerId,
                channelName: data.channelName,
              }),
            style: 'cancel',
          },
          {
            text: 'Accept',
            onPress: () => {
              socket.emit('call:accept', {
                callerId: data.callerId,
                channelName: data.channelName,
              });
              navigation.navigate('VoiceVideoCall', {
                channelName: data.channelName,
                otherUser: { _id: data.callerId, name: data.callerName },
                type: data.type,
                token: data.token,
                appId: AGORA_APP_ID,
                isIncoming: true,
              });
            },
          },
        ]);
      });

      socket.on('call:accepted', (data) => {
        // Transition handled by navigating user who initiated
      });

      socket.on('call:rejected', () => {
        Alert.alert('Call Rejected', 'The user declined your call.');
        setLoading(false);
      });
    };

    initSocket();
    loadConversations();

    // If we land on the screen with a conversationId, open it immediately
    if (route?.params?.conversationId) {
      const convId = route.params.conversationId;
      openConversation(convId);
      // Clear the param so it doesn't re-open when currentConversation changes to null
      navigation.setParams({ conversationId: undefined });
    }

    return () => {
      mountedRef.current = false;
      socketRef.current?.disconnect();
    };
  }, [currentConversation, loadConversations, openConversation, route?.params?.conversationId]);

  const handleSend = async (type: string = 'text', mediaUrl?: string) => {
    const content = type === 'text' ? messageText.trim() : 'Sent an attachment';
    if (!content && !mediaUrl) return;
    if (!currentConversation) return;

    const encryptedContent = encryptMessage(content, currentConversation);
    const conv = conversations.find((c) => c._id === currentConversation);
    const recip = conv?.participants.find((p) => String(p._id) !== String(userId))?._id;

    if (socketRef.current?.connected) {
      socketRef.current.emit('message:send', {
        conversationId: currentConversation,
        recipientId: recip,
        content: encryptedContent,
        messageType: type,
        mediaUrl,
      });
    }
    if (type === 'text') setMessageText('');
  };

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: 'images' as any,
      quality: 0.7,
    });

    if (!result.canceled) {
      const asset = result.assets[0];
      const file = {
        uri: asset.uri,
        name: asset.fileName || `chat_${Date.now()}.jpg`,
        type: asset.mimeType || 'image/jpeg',
      };

      setLoading(true);
      try {
        const res = await api.uploadFile(file, 'chats');
        if (res.success) {
          handleSend('image', res.data.url);
        } else {
          Alert.alert('Upload Failed', res.message);
        }
      } catch (err) {
        Alert.alert('Error', 'Failed to upload image');
      } finally {
        setLoading(false);
      }
    }
  };

  const initiateCall = async (type: 'voice' | 'video') => {
    if (!currentConversation || !otherUser) return;

    setLoading(true);
    try {
      const channelName = `call_${currentConversation}_${Date.now()}`;
      const res = await api.generateAgoraToken({
        channelName,
        uid: 0,
        role: 'publisher',
      });

      if (res.success) {
        // Notify other user via socket
        socketRef.current?.emit('call:initiate', {
          recipientId: otherUser._id,
          channelName,
          type,
          callerName: state.user?.name || 'User',
          token: res.data.token,
        });

        navigation.navigate('VoiceVideoCall', {
          channelName,
          otherUser,
          type,
          token: res.data.token,
          appId: AGORA_APP_ID,
          isIncoming: false,
        });
      } else {
        Alert.alert('Call Error', 'Failed to generate call token');
      }
    } catch (err) {
      console.error('[ChatScreen] Call error:', err);
      Alert.alert('Error', 'Could not initiate call');
    } finally {
      setLoading(false);
    }
  };

  const handleCallPress = () => {
    const options = ['In-app Voice Call'];
    if (otherUser?.phone) options.push(`Call ${otherUser.phone}`);
    options.push('Cancel');

    Alert.alert('Voice Call', 'Choose calling method', [
      { text: 'In-app Voice Call', onPress: () => initiateCall('voice') },
      ...(otherUser?.phone
        ? [
            {
              text: `Call ${otherUser.phone}`,
              onPress: () => Linking.openURL(`tel:${otherUser.phone}`),
            },
          ]
        : []),
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const handleTyping = (text: string) => {
    setMessageText(text);
    if (!currentConversation || !socketRef.current?.connected) return;
    socketRef.current.emit('typing:start', { conversationId: currentConversation });
    if (typingTimer.current) clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => {
      socketRef.current?.emit('typing:stop', { conversationId: currentConversation });
    }, 2000);
  };

  const getGroupedMessages = () => {
    const groups: any[] = [];
    let lastDate = '';
    messages.forEach((msg) => {
      const date = new Date(msg.createdAt).toLocaleDateString();
      if (date !== lastDate) {
        groups.push({ type: 'date', date, _id: `date-${date}` });
        lastDate = date;
      }
      groups.push({ ...msg, type: 'message' });
    });
    return groups;
  };

  // ─── Rendering ─────────────────────────────────────────────────────────────

  if (!currentConversation) {
    return (
      <ScreenWrapper backgroundColor={colors.background} scrollable={false} headerTransparent>
        <LinearGradient
          colors={[colors.primaryDark, colors.primary]}
          style={[styles.header, { paddingTop: insets.top + 16 }]}
        >
          <View style={styles.headerContent}>
            <TouchableOpacity onPress={() => navigation.goBack()} style={{ marginRight: 15 }}>
              <Ionicons name="arrow-back" size={24} color="#FFF" />
            </TouchableOpacity>
            <DynamicText style={[styles.headerTitle, { color: Colors.white, flex: 1 }]}>
              Messages
            </DynamicText>
            <View
              style={[
                styles.statusBadge,
                {
                  backgroundColor: connected ? 'rgba(76, 175, 80, 0.2)' : 'rgba(255, 152, 0, 0.2)',
                },
              ]}
            >
              <View
                style={[styles.statusPulse, { backgroundColor: connected ? '#4CAF50' : '#FF9800' }]}
              />
              <DynamicText style={[styles.statusText, { color: Colors.white }]}>
                {connected ? 'Live' : 'Syncing'}
              </DynamicText>
            </View>
          </View>
        </LinearGradient>

        <FlatList
          data={conversations}
          keyExtractor={(item) => item._id}
          contentContainerStyle={{ padding: 16 }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadConversations(1)}
              colors={[colors.primary]}
            />
          }
          ListFooterComponent={
            <PaginationControls
              currentPage={page}
              totalItems={total}
              limit={limit}
              onPageChange={(p) => loadConversations(p)}
              onLimitChange={(l) => setLimit(l)}
            />
          }
          renderItem={({ item }) => {
            const other = item.participants.find((p) => String(p._id) !== String(userId));
            return (
              <TouchableOpacity
                style={[
                  styles.convCard,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
                onPress={() => openConversation(item._id)}
              >
                <View style={[styles.convAvatar, { backgroundColor: colors.primary + '10' }]}>
                  <DynamicText style={[styles.avatarLabel, { color: colors.primary }]}>
                    {other?.name?.charAt(0) || '?'}
                  </DynamicText>
                </View>
                <View style={styles.convMain}>
                  <DynamicText style={[styles.convName, { color: colors.text }]}>
                    {other?.name || 'User'}
                  </DynamicText>
                  <DynamicText
                    style={[styles.convLast, { color: colors.textSecondary }]}
                    numberOfLines={1}
                  >
                    {item.lastMessage?.content || 'Tap to chat'}
                  </DynamicText>
                </View>
                {item.unreadCount! > 0 && (
                  <View style={[styles.unreadBadge, { backgroundColor: colors.primary }]}>
                    <DynamicText style={[styles.unreadBadgeText, { color: Colors.white }]}>
                      {item.unreadCount}
                    </DynamicText>
                  </View>
                )}
              </TouchableOpacity>
            );
          }}
          ListEmptyComponent={
            <View style={styles.centered}>
              <Ionicons name="chatbubble-ellipses-outline" size={64} color={colors.textLight} />
              <DynamicText style={[styles.emptyText, { color: colors.text }]}>
                No messages yet
              </DynamicText>
            </View>
          }
        />

        {/* Assistant FAB Toggle */}
        <TouchableOpacity
          style={[styles.assistantFab, { backgroundColor: colors.primary }]}
          onPress={async () => {
            setLoading(true);
            try {
              const res = await api.startChat('000000000000000000000000');
              if (res.success) {
                openConversation(res.data._id);
              }
            } catch (err) {
              Alert.alert('Error', 'Could not open KrushiMitra Assistant');
            } finally {
              setLoading(false);
            }
          }}
        >
          <Ionicons name="sparkles" size={28} color="#FFF" />
          <View style={styles.onlineDot} />
        </TouchableOpacity>
      </ScreenWrapper>
    );
  }

  const activeConv = conversations.find((c) => c._id === currentConversation);
  let otherUser = activeConv?.participants.find((p) => String(p._id) !== String(userId));

  // Fallback: Find other user from messages or chat context if conversations list is loading
  if (!otherUser && messages.length > 0) {
    const firstOtherMsg = messages.find((m) => String(m.sender?._id || m.sender) !== userId);
    if (firstOtherMsg) {
      otherUser =
        typeof firstOtherMsg.sender === 'object'
          ? firstOtherMsg.sender
          : ({ _id: firstOtherMsg.sender, name: 'User' } as any);
    }
  }

  if (!otherUser && chatContext) {
    const otherId = chatContext.farmerId === userId ? chatContext.buyerId : chatContext.farmerId;
    if (otherId) {
      otherUser = { _id: otherId, name: 'User' } as any;
    }
  }

  return (
    <ScreenWrapper
      backgroundColor={colors.background}
      scrollable={false}
      headerTransparent
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 24}
      keyboardBehavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      footer={
        <View
          style={[
            styles.inputContainer,
            { backgroundColor: colors.surface, borderTopColor: colors.border },
          ]}
        >
          <View
            style={[
              styles.inputBar,
              { backgroundColor: isDark ? colors.border + '44' : '#F8F9FA' },
            ]}
          >
            <TouchableOpacity style={styles.attachButton} onPress={pickImage}>
              <Ionicons name="add-circle" size={28} color={colors.primary} />
            </TouchableOpacity>

            <TextInput
              style={[styles.textInput, { color: colors.text }]}
              placeholder="Type message..."
              placeholderTextColor={colors.textLight}
              value={messageText}
              onChangeText={handleTyping}
              multiline
            />
            <TouchableOpacity
              style={[
                styles.sendButton,
                { backgroundColor: colors.primary },
                !messageText.trim() && { opacity: 0.5 },
              ]}
              onPress={() => handleSend('text')}
              disabled={!messageText.trim()}
            >
              <Ionicons name="send" size={18} color="#FFF" />
            </TouchableOpacity>
          </View>
        </View>
      }
    >
      <LinearGradient
        colors={[colors.primaryDark, colors.primary]}
        style={[styles.chatHeader, { paddingTop: insets.top + 12 }]}
      >
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => {
            if (
              route?.params?.conversationId &&
              !conversations.some((c) => c._id === currentConversation)
            ) {
              // If we were directly navigated here and can't find it in local list yet, just go back
              navigation.goBack();
            } else if (route?.params?.conversationId) {
              // If we were directly navigated, back should probably take us back to the source (Profile/Help)
              // But if the user wants to see other chats, they can't.
              // Let's make it so it goes to list first, then another back goes to profile.
              setCurrentConv(null);
            } else {
              setCurrentConv(null);
            }
          }}
        >
          <Ionicons name="arrow-back" size={24} color="#FFF" />
        </TouchableOpacity>
        <View style={styles.chatTitleContainer}>
          <DynamicText style={[styles.chatHeaderName, { color: Colors.white }]}>
            {otherUser?.name || 'Chat'}
          </DynamicText>
          <DynamicText style={[styles.chatHeaderStatus, { color: 'rgba(255,255,255,0.7)' }]}>
            {isTyping
              ? 'typing...'
              : otherUser?._id === '000000000000000000000000'
                ? 'AI Assistant'
                : 'Online'}
          </DynamicText>
        </View>
        <View style={styles.headerActions}>
          <TouchableOpacity
            style={styles.headerAction}
            onPress={async () => {
              if (otherUser?._id === '000000000000000000000000') {
                Alert.alert(
                  'KrushiMitra Assistant',
                  'I am your AI assistant, here to help you with anything about the platform!',
                );
              } else {
                setLoading(true);
                try {
                  const res = await api.startChat('000000000000000000000000');
                  if (res.success) {
                    openConversation(res.data._id);
                  }
                } catch (err) {
                  Alert.alert('Error', 'Could not open assistant chat');
                } finally {
                  setLoading(false);
                }
              }
            }}
          >
            <Ionicons name="sparkles" size={20} color="#FFF" />
          </TouchableOpacity>
          {(!otherUser || otherUser._id !== '000000000000000000000000') && (
            <>
              <TouchableOpacity
                style={[styles.headerAction, { marginLeft: 8 }]}
                onPress={handleCallPress}
              >
                <Ionicons name="call-outline" size={20} color="#FFF" />
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.headerAction, { marginLeft: 8 }]}
                onPress={() => initiateCall('video')}
              >
                <Ionicons name="videocam-outline" size={20} color="#FFF" />
              </TouchableOpacity>
            </>
          )}
        </View>
      </LinearGradient>

      <FlatList
        ref={flatListRef}
        data={getGroupedMessages()}
        keyExtractor={(item) => item._id}
        contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
        renderItem={({ item }) => {
          if (item.type === 'date') {
            return (
              <View style={styles.dateSeparator}>
                <DynamicText style={styles.dateText}>{item.date}</DynamicText>
              </View>
            );
          }
          const isMine = String(item.sender?._id || item.sender) === userId;
          return (
            <View style={[styles.messageRow, isMine ? styles.messageMine : styles.messageTheirs]}>
              <View
                style={[
                  styles.messageBubble,
                  isMine
                    ? { backgroundColor: colors.primary }
                    : {
                        backgroundColor: colors.surface,
                        borderWidth: 1,
                        borderColor: colors.border,
                      },
                ]}
              >
                {item.messageType === 'image' && item.mediaUrl ? (
                  <Image source={{ uri: item.mediaUrl }} style={styles.messageImage} />
                ) : (
                  <DynamicText
                    style={[styles.messageText, { color: isMine ? '#FFF' : colors.text }]}
                  >
                    {item.content}
                  </DynamicText>
                )}
                <DynamicText
                  style={[
                    styles.messageTime,
                    { color: isMine ? 'rgba(255,255,255,0.7)' : colors.textLight },
                  ]}
                >
                  {new Date(item.createdAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </DynamicText>
              </View>
            </View>
          );
        }}
        onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
      />
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  header: {
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    paddingBottom: 20,
    ...Shadows.md,
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  headerTitle: { fontSize: 22, fontWeight: '800' },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  statusPulse: { width: 8, height: 8, borderRadius: 4, marginRight: 6 },
  statusText: { fontSize: 10, fontWeight: '800', textTransform: 'uppercase' },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', marginTop: 100 },
  emptyText: { fontSize: 16, fontWeight: '600', marginTop: 12 },

  convCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 20,
    padding: 14,
    marginBottom: 12,
    ...Shadows.sm,
    borderWidth: 1,
  },
  convAvatar: {
    width: 54,
    height: 54,
    borderRadius: 27,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarLabel: { fontSize: 22, fontWeight: '800' },
  convMain: { flex: 1, marginLeft: 14 },
  convName: { fontSize: 16, fontWeight: '700' },
  convLast: { fontSize: 14, marginTop: 4 },
  unreadBadge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 6,
  },
  unreadBadgeText: { fontSize: 10, fontWeight: '900' },

  chatHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 16,
    ...Shadows.md,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  chatTitleContainer: { flex: 1, marginLeft: 12 },
  chatHeaderName: { fontSize: 18, fontWeight: '700' },
  chatHeaderStatus: { fontSize: 12, marginTop: 2 },
  headerActions: { flexDirection: 'row' },
  headerAction: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },

  messageRow: { marginBottom: 16, maxWidth: '82%' },
  messageMine: { alignSelf: 'flex-end' },
  messageTheirs: { alignSelf: 'flex-start' },
  messageBubble: { padding: 12, borderRadius: 20, ...Shadows.sm },
  messageText: { fontSize: 15, lineHeight: 22 },
  messageTime: { fontSize: 10, alignSelf: 'flex-end', marginTop: 4, fontWeight: '600' },
  messageImage: { width: 200, height: 150, borderRadius: 12, marginBottom: 4 },
  dateSeparator: { alignItems: 'center', marginVertical: 20 },
  dateText: {
    fontSize: 11,
    color: '#999',
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },

  inputContainer: { paddingHorizontal: 12, paddingVertical: 10, borderTopWidth: 1 },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 28,
    paddingHorizontal: 4,
    paddingVertical: 4,
  },
  attachButton: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
  textInput: { flex: 1, paddingHorizontal: 12, paddingVertical: 8, maxHeight: 100, fontSize: 16 },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 4,
  },

  assistantFab: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: 'center',
    alignItems: 'center',
    ...Shadows.lg,
  },
  onlineDot: {
    position: 'absolute',
    right: 5,
    top: 5,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#4CAF50',
    borderWidth: 2,
    borderColor: '#FFF',
  },
});
