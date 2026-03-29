import React, { useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Dimensions,
  Platform,
  ActivityIndicator,
  NativeModules,
  PermissionsAndroid,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Constants from 'expo-constants';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors, Spacing, Shadows, BorderRadius } from '../../constants/theme';
import api from '../../services/api';
import { useApp } from '../../store/AppContext';

let Audio: any = null;
try {
  // Use optional require to avoid hard crash
  const AV = require('expo-av');
  Audio = AV.Audio;
} catch (e) {
  // Only warn if not in Expo Go, as we handle Go users with a specific Alert later
  if (Constants.appOwnership !== 'expo' && __DEV__) {
    console.warn('expo-av native module not found. Audio features may be disabled.');
  }
}

// Safely import Agora only if not in Expo Go
let Agora: any = {};
if (Constants.appOwnership !== 'expo') {
  try {
    Agora = require('react-native-agora');
  } catch (e) {
    console.warn('Agora native module not found');
  }
}

const {
  createAgoraRtcEngine,
  ChannelProfileType,
  ClientRoleType,
  RtcSurfaceView,
  VideoViewSetupMode,
} = Agora;

// Define dummy types for TS if Agora is not loaded
type IRtcEngine = any;
type RtcConnection = any;
type IRtcEngineEventHandler = any;

const { width, height } = Dimensions.get('window');

export default function VoiceVideoCallScreen({ navigation, route }: any) {
  const { channelName, otherUser, type, token, appId, isIncoming } = route.params;
  const { state } = useApp();
  const userId = state.user?._id || state.user?.id;

  const [joined, setJoined] = useState(false);
  const [remoteUid, setRemoteUid] = useState<number | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoEnabled, setIsVideoEnabled] = useState(type === 'video');
  const [isSpeakerOn, setIsSpeakerOn] = useState(true);
  const [loading, setLoading] = useState(true);

  const engineRef = useRef<IRtcEngine | null>(null);
  const ringtoneRef = useRef<any>(null);

  useEffect(() => {
    checkPermissions().then(async (granted) => {
      if (granted) {
        // Configure audio mode to allow recording and playback alongside other apps/modules
        try {
          if (Audio) {
            await Audio.setAudioModeAsync({
              allowsRecordingIOS: true,
              playsInSilentModeIOS: true,
              staysActiveInBackground: true,
              shouldDuckAndroid: true,
              playThroughEarpieceAndroid: false,
              interruptionModeIOS: Audio.INTERRUPTION_MODE_IOS_DO_NOT_MIX,
              interruptionModeAndroid: Audio.INTERRUPTION_MODE_ANDROID_DO_NOT_MIX,
            });
          }
        } catch (e) {
          console.log('Error setting audio mode', e);
        }

        initAgora();
        if (isIncoming) {
          playRingtone();
        } else {
          playCallingTone();
        }
      } else {
        Alert.alert(
          'Permission Denied',
          'Camera and Microphone permissions are required for calls.',
        );
        navigation.goBack();
      }
    });

    return () => {
      stopSounds();
      engineRef.current?.leaveChannel();
      engineRef.current?.release();
    };
  }, []);

  const checkPermissions = async () => {
    if (Platform.OS === 'android') {
      const permissions = [PermissionsAndroid.PERMISSIONS.RECORD_AUDIO];
      if (type === 'video') {
        permissions.push(PermissionsAndroid.PERMISSIONS.CAMERA);
      }
      const granted = await PermissionsAndroid.requestMultiple(permissions);
      return Object.values(granted).every((res) => res === PermissionsAndroid.RESULTS.GRANTED);
    }
    return true;
  };

  const playRingtone = async () => {
    try {
      if (!Audio || !Audio.Sound) return;
      const { sound } = await Audio.Sound.createAsync(
        { uri: 'https://www.soundjay.com/phone/phone-calling-1.mp3' },
        { shouldPlay: true, isLooping: true },
      );
      ringtoneRef.current = sound;
    } catch (e) {
      console.log('Error playing ringtone', e);
    }
  };

  const playCallingTone = async () => {
    try {
      if (!Audio || !Audio.Sound) return;
      const { sound } = await Audio.Sound.createAsync(
        { uri: 'https://www.soundjay.com/phone/phone-calling-1.mp3' },
        { shouldPlay: true, isLooping: true },
      );
      ringtoneRef.current = sound;
    } catch (e) {
      console.log('Error playing calling tone', e);
    }
  };

  const stopSounds = async () => {
    try {
      if (ringtoneRef.current) {
        await ringtoneRef.current.stopAsync();
        await ringtoneRef.current.unloadAsync();
        ringtoneRef.current = null;
      }
    } catch (e) {
      console.log('Error stopping sounds', e);
    }
  };

  const initAgora = async () => {
    try {
      // Check if running in Expo Go
      if (Constants.appOwnership === 'expo') {
        setLoading(false);
        Alert.alert(
          'Native Module Missing',
          'Voice and Video calling requires a development build and cannot be tested in Expo Go. Please use a native build or development client.',
          [{ text: 'OK', onPress: () => navigation.goBack() }],
        );
        return;
      }

      if (!appId || appId === 'your_agora_app_id') {
        Alert.alert('Error', 'Agora App ID not configured.');
        navigation.goBack();
        return;
      }

      // Check if Agora module is available
      if (!createAgoraRtcEngine) {
        throw new Error(
          'Agora RTC Engine not available. Ensure the package is correctly linked and you are not using Expo Go.',
        );
      }

      engineRef.current = createAgoraRtcEngine();
      const engine = engineRef.current;

      engine.initialize({
        appId: appId,
        channelProfile: ChannelProfileType?.ChannelProfileCommunication ?? 0,
      });

      // Always enable audio for both voice and video calls
      engine.enableAudio();

      if (type === 'video') {
        engine.enableVideo();
        engine.startPreview();
      } else {
        engine.disableVideo();
      }

      // Set default audio route to speakerphone for better visibility during calls
      engine.setDefaultAudioRouteToSpeakerphone(true);

      engine.registerEventHandler({
        onJoinChannelSuccess: (connection: RtcConnection, elapsed: number) => {
          console.log('[Agora] Join success:', connection.channelId);
          setJoined(true);
          setLoading(false);
          if (!isIncoming) stopSounds(); // Stop calling tone when joined

          // Ensure speakerphone is set correctly after joining
          engine.setEnableSpeakerphone(isSpeakerOn);
        },
        onUserJoined: (connection: RtcConnection, remoteUid: number, elapsed: number) => {
          console.log('[Agora] User joined:', remoteUid);
          setRemoteUid(remoteUid);
          stopSounds(); // Stop ringtone/calling tone when other user joins
        },
        onUserOffline: (connection: RtcConnection, remoteUid: number, reason: number) => {
          console.log('[Agora] User offline:', remoteUid);
          setRemoteUid(null);
          handleHangup();
        },
        onError: (err: number, msg: string) => {
          console.error('[Agora] Error:', err, msg);
        },
      });

      // Explicitly configure media options to ensure audio/video tracks are published and subscribed
      engine.joinChannel(token, channelName, 0, {
        clientRoleType: ClientRoleType.ClientRoleBroadcaster,
        publishMicrophoneTrack: true,
        publishCameraTrack: type === 'video',
        autoSubscribeAudio: true,
        autoSubscribeVideo: type === 'video',
      });
    } catch (e: any) {
      console.error('[Agora] Init error:', e);
      Alert.alert('Call Error', 'This feature requires a native build. ' + (e.message || ''), [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    }
  };

  const toggleMute = () => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    engineRef.current?.muteLocalAudioStream(nextMuted);
  };

  const toggleVideo = () => {
    const nextVideo = !isVideoEnabled;
    setIsVideoEnabled(nextVideo);
    if (nextVideo) {
      engineRef.current?.enableVideo();
    } else {
      engineRef.current?.disableVideo();
    }
  };

  const toggleSpeaker = () => {
    const nextSpeaker = !isSpeakerOn;
    setIsSpeakerOn(nextSpeaker);
    engineRef.current?.setEnableSpeakerphone(nextSpeaker);
  };

  const switchCamera = () => {
    engineRef.current?.switchCamera();
  };

  const handleHangup = () => {
    engineRef.current?.leaveChannel();
    navigation.goBack();
  };

  const renderRemoteVideo = () => {
    if (type === 'video' && remoteUid) {
      return RtcSurfaceView ? (
        <RtcSurfaceView canvas={{ uid: remoteUid }} style={styles.remoteVideo} />
      ) : (
        <View
          style={[
            styles.remoteVideo,
            { backgroundColor: '#000', justifyContent: 'center', alignItems: 'center' },
          ]}
        >
          <Text style={{ color: '#fff' }}>Video View Not Available</Text>
        </View>
      );
    }
    return (
      <View style={styles.placeholderContainer}>
        <View style={styles.avatarLarge}>
          <Text style={styles.avatarTextLarge}>{otherUser?.name?.charAt(0).toUpperCase()}</Text>
        </View>
        <Text style={styles.callerName}>{otherUser?.name || 'User'}</Text>
        <Text style={styles.callStatus}>{remoteUid ? 'Connected' : 'Calling...'}</Text>
      </View>
    );
  };

  const renderLocalVideo = () => {
    if (type === 'video' && joined && isVideoEnabled) {
      return RtcSurfaceView ? (
        <View style={styles.localVideoContainer}>
          <RtcSurfaceView canvas={{ uid: 0 }} style={styles.localVideo} zOrderMediaOverlay={true} />
        </View>
      ) : null;
    }
    return null;
  };

  return (
    <View style={styles.container}>
      {renderRemoteVideo()}
      {renderLocalVideo()}

      <LinearGradient colors={['transparent', 'rgba(0,0,0,0.8)']} style={styles.controlsGradient}>
        <SafeAreaView style={styles.controlsContainer}>
          <View style={styles.topActions}>
            {type === 'video' && (
              <TouchableOpacity style={styles.iconButtonSmall} onPress={switchCamera}>
                <Ionicons name="camera-reverse-outline" size={24} color={Colors.white} />
              </TouchableOpacity>
            )}
            <TouchableOpacity style={styles.iconButtonSmall} onPress={toggleSpeaker}>
              <Ionicons
                name={isSpeakerOn ? 'volume-high-outline' : 'volume-mute-outline'}
                size={24}
                color={Colors.white}
              />
            </TouchableOpacity>
          </View>

          <View style={styles.bottomActions}>
            <TouchableOpacity
              style={[styles.iconButton, isMuted && styles.activeButton]}
              onPress={toggleMute}
            >
              <Ionicons
                name={isMuted ? 'mic-off-outline' : 'mic-outline'}
                size={28}
                color={isMuted ? Colors.primary : Colors.white}
              />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.iconButton, styles.hangupButton]}
              onPress={handleHangup}
            >
              <Ionicons name="call" size={32} color={Colors.white} />
            </TouchableOpacity>

            {type === 'video' && (
              <TouchableOpacity
                style={[styles.iconButton, !isVideoEnabled && styles.activeButton]}
                onPress={toggleVideo}
              >
                <Ionicons
                  name={isVideoEnabled ? 'videocam-outline' : 'videocam-off-outline'}
                  size={28}
                  color={!isVideoEnabled ? Colors.primary : Colors.white}
                />
              </TouchableOpacity>
            )}
          </View>
        </SafeAreaView>
      </LinearGradient>

      {loading && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="large" color={Colors.white} />
          <Text style={styles.loadingText}>Joining Call...</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1A1A1A',
  },
  remoteVideo: {
    flex: 1,
  },
  placeholderContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarLarge: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: Colors.primary + '30',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: Colors.primary,
  },
  avatarTextLarge: {
    fontSize: 48,
    fontWeight: '800',
    color: Colors.primary,
  },
  callerName: {
    fontSize: 24,
    fontWeight: '700',
    color: Colors.white,
    marginTop: 20,
  },
  callStatus: {
    fontSize: 16,
    color: 'rgba(255,255,255,0.6)',
    marginTop: 8,
  },
  localVideoContainer: {
    position: 'absolute',
    top: 60,
    right: 20,
    width: 120,
    height: 180,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#000',
    ...Shadows.md,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  localVideo: {
    flex: 1,
  },
  controlsGradient: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 300,
  },
  controlsContainer: {
    flex: 1,
    justifyContent: 'flex-end',
    paddingBottom: 40,
  },
  topActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: 30,
    marginBottom: 40,
    gap: 15,
  },
  bottomActions: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 30,
  },
  iconButton: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(255,255,255,0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconButtonSmall: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  activeButton: {
    backgroundColor: Colors.white,
  },
  hangupButton: {
    backgroundColor: '#FF5252',
    transform: [{ rotate: '135deg' }],
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: Colors.white,
    marginTop: 15,
    fontSize: 16,
    fontWeight: '600',
  },
});
