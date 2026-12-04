import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
} from 'expo-audio';
import { Image } from 'expo-image';
import { Stack } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  ScrollViewInstance,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

import { ackReminder, Reminder, sendMessage, sendVoice, takeDueReminders } from '@/services/pam';

const REMINDER_POLL_MS = 30_000;

type Message = { from: 'you' | 'pam'; text: string };

export default function Index() {
  const [text, setText] = useState('');
  const [isDarkMode, setIsDarkMode] = useState(true);
  const [firstName, setFirstName] = useState('user');
  const [messages, setMessages] = useState<Message[]>([]);
  const [sending, setSending] = useState(false);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [hasStartedListening, setHasStartedListening] = useState(false);
  const [isMicHovered, setIsMicHovered] = useState(false);

  const messageList = useRef<ScrollViewInstance>(null);

  // Mono speech: the HIGH_QUALITY preset is AAC/.m4a on iOS and Android and WebM on web,
  // all formats the agent's transcription accepts.
  const recorder = useAudioRecorder({ ...RecordingPresets.HIGH_QUALITY, numberOfChannels: 1, bitRate: 64000 });

  // Animation values for pulsing and floating
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const floatAnim = useRef(new Animated.Value(0)).current;

  // Ask for the microphone as soon as the screen opens, so the first mic tap starts recording.
  useEffect(() => {
    requestRecordingPermissionsAsync().catch(() => {});
  }, []);

  // Poll backend for due reminders
  useEffect(() => {
    const check = async () => {
      try {
        const due = await takeDueReminders();
        setReminders((current) => [
          ...current,
          ...due.filter((r) => !current.some((c) => c.id === r.id)),
        ]);
      } catch {}
    };
    check();
    const timer = setInterval(check, REMINDER_POLL_MS);
    return () => clearInterval(timer);
  }, []);

  // Logo idle and listening animations
  useEffect(() => {
    scaleAnim.stopAnimation();
    floatAnim.stopAnimation();

    if (isListening) {
      Animated.loop(
        Animated.parallel([
          Animated.sequence([
            Animated.timing(scaleAnim, {
              toValue: 1.08,
              duration: 500,
              useNativeDriver: true,
            }),
            Animated.timing(scaleAnim, {
              toValue: 0.98,
              duration: 500,
              useNativeDriver: true,
            }),
          ]),
          Animated.sequence([
            Animated.timing(floatAnim, {
              toValue: -6,
              duration: 500,
              useNativeDriver: true,
            }),
            Animated.timing(floatAnim, {
              toValue: 0,
              duration: 500,
              useNativeDriver: true,
            }),
          ]),
        ])
      ).start();
    } else {
      Animated.loop(
        Animated.parallel([
          Animated.sequence([
            Animated.timing(scaleAnim, {
              toValue: 1.02,
              duration: 1800,
              useNativeDriver: true,
            }),
            Animated.timing(scaleAnim, {
              toValue: 1,
              duration: 1800,
              useNativeDriver: true,
            }),
          ]),
          Animated.sequence([
            Animated.timing(floatAnim, {
              toValue: -3,
              duration: 1800,
              useNativeDriver: true,
            }),
            Animated.timing(floatAnim, {
              toValue: 0,
              duration: 1800,
              useNativeDriver: true,
            }),
          ]),
        ])
      ).start();
    }
  }, [isListening, scaleAnim, floatAnim]);

  const dismissReminder = (id: number) => {
    setReminders((current) => current.filter((r) => r.id !== id));
    ackReminder(id).catch(() => {});
  };

  // A system notice, shown as a banner rather than a chat message from PAM. Hides after a few seconds.
  const showNotice = (message: string) => {
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    setNotice(message);
    noticeTimer.current = setTimeout(() => setNotice(null), 6000);
  };
  useEffect(() => () => {
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
  }, []);

  const addPamMessage = (reply: string) =>
    setMessages((current) => [...current, { from: 'pam', text: reply }]);

  const startListening = async () => {
    const permission = await requestRecordingPermissionsAsync();
    if (!permission.granted) {
      showNotice('Microphone access is off. Allow it in your settings to talk to PAM, or type instead.');
      return;
    }

    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    await recorder.prepareToRecordAsync();
    recorder.record();
    setHasStartedListening(true);
    setIsListening(true);
  };

  // Stops the recorder and returns the recording's URI.
  const stopRecording = async () => {
    setIsListening(false);
    await recorder.stop();
    // Leave recording mode so iOS routes other sound back to the speaker, not the earpiece.
    await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
    return recorder.uri;
  };

  const finishListening = async () => {
    const uri = await stopRecording();
    if (!uri) return;

    setSending(true);
    try {
      const { transcript, reply } = await sendVoice(uri);
      setMessages((current) => [
        ...current,
        ...(transcript ? [{ from: 'you' as const, text: transcript }] : []),
        { from: 'pam', text: reply },
      ]);
    } catch (error) {
      console.error('[PAM Voice Error]', error);
      addPamMessage("Sorry, I can't reach PAM right now. Please try again.");
    } finally {
      setSending(false);
    }
  };

  const handleToggleListening = async () => {
    if (sending) return;
    try {
      await (isListening ? finishListening() : startListening());
    } catch {
      setIsListening(false);
      showNotice("The microphone couldn't start. You can type instead.");
    }
  };

  const handleSubmit = async () => {
    const message = text.trim();
    if (message === '' || sending) return;

    Animated.sequence([
      Animated.timing(scaleAnim, {
        toValue: 1.18,
        duration: 150,
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 4,
        useNativeDriver: true,
      }),
    ]).start();

    setText('');
    // Typing while the mic is on sends the typed text and throws the recording away.
    if (isListening) await stopRecording().catch(() => {});
    setSending(true);
    setMessages((current) => [...current, { from: 'you', text: message }]);

    try {
      const reply = await sendMessage(message);
      setMessages((current) => [...current, { from: 'pam', text: reply }]);
    } catch {
      setMessages((current) => [
        ...current,
        { from: 'pam', text: "Sorry, I can't reach PAM right now. Please try again." },
      ]);
    } finally {
      setSending(false);
    }
  };

  const reminder = reminders[0];

  const currentBgColor = isDarkMode ? '#060B26' : '#F0F3FA';
  const currentTextColor = isDarkMode ? '#ffffff' : '#0B132B';
  const currentCardBg = isDarkMode ? 'rgba(255, 255, 255, 0.05)' : '#ffffff';
  const currentInputBorder = isDarkMode ? '#4D61FC' : '#B2C0FF';
  const currentButtonBg = isDarkMode ? '#A14DFF' : '#4D61FC';

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={[styles.container, { backgroundColor: currentBgColor }]}
    >
      <Stack.Screen
        options={{
          title: 'Flourishing Memories',
          headerStyle: { backgroundColor: isDarkMode ? '#060B26' : '#FFFFFF' },
          headerTintColor: currentTextColor,
          headerTitleStyle: {
            fontWeight: 'bold',
            fontSize: 20,
          },
        }}
      />

      {/* Transparent Magenta/Purple App Banner Pulled Directly From Backend Reminders */}
      {reminder && (
        <TouchableOpacity
          style={[
            styles.reminderBanner,
            { backgroundColor: isDarkMode ? 'rgba(161, 77, 255, 0.15)' : '#F2E6FF' },
          ]}
          onPress={() => dismissReminder(reminder.id)}
          activeOpacity={0.9}
        >
          <View style={styles.bannerContent}>
            <Text style={styles.bannerEmoji}>⏰</Text>
            <View style={styles.bannerTextContainer}>
              <Text style={[styles.bannerTitle, { color: isDarkMode ? '#C599FF' : '#A14DFF' }]}>
                UPCOMING REMINDER
              </Text>
              <Text style={[styles.bannerDescription, { color: currentTextColor }]}>
                {reminder.message}
              </Text>
            </View>
            <Text style={[styles.dismissText, { color: isDarkMode ? '#C599FF' : '#A14DFF' }]}>
              ✕
            </Text>
          </View>
        </TouchableOpacity>
      )}

      {/* System notice (e.g. microphone problems): not a message from PAM */}
      {notice && (
        <TouchableOpacity
          style={[
            styles.noticeBanner,
            { backgroundColor: isDarkMode ? '#1A2352' : '#0B132B' },
          ]}
          onPress={() => setNotice(null)}
          activeOpacity={0.9}
          accessibilityRole="alert"
        >
          <Text style={styles.noticeText}>{notice}</Text>
          <Text style={styles.noticeDismiss}>✕</Text>
        </TouchableOpacity>
      )}

      {/* Theme Toggle Button */}
      <View style={[styles.toggleRow,
        {
          top: reminder ? (Platform.OS === 'ios' ? 160 : 140) : (Platform.OS === 'ios' ? 60 : 40),
        },
      ]}>
        <TouchableOpacity
          style={[
            styles.toggleButton,
            { backgroundColor: isDarkMode ? 'rgba(255,255,255,0.1)' : '#ffffff' },
          ]}
          onPress={() => setIsDarkMode(!isDarkMode)}
        >
          <Text style={{ color: isDarkMode ? '#ffffff' : '#4D61FC', fontWeight: '600', fontSize: 13 }}>
            {isDarkMode ? '☀️ Light Mode' : '🌙 Dark Mode'}
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.innerContainer}>
        {/* Animated Interactive Logo */}
        <Animated.View
          style={[
            styles.logoContainer,
            {
              transform: [{ scale: scaleAnim }, { translateY: floatAnim }],
              borderColor: isListening ? '#00F0FF' : 'rgba(77, 97, 252, 0.4)',
              shadowColor: isListening ? '#00F0FF' : '#A14DFF',
            },
          ]}
        >
          <Image
            source={require('../../assets/images/logo.webp')}
            style={styles.appLogo}
            contentFit="contain"
          />
        </Animated.View>

        {/* Active Listening Status Indicator */}
        {isListening && (
          <Text style={styles.listeningLabel}>● Listening... (Tap mic to stop)</Text>
        )}

        {/* Greeting — Hidden permanently once listening begins */}
        {!hasStartedListening && (
          <Text style={[styles.greeting, { color: currentTextColor }]}>
            Hello <Text style={styles.boldHighlight}>{firstName}</Text>, welcome to your personal memory companion.
          </Text>
        )}

        {/* Styled Interactive Input Card */}
        <View style={[styles.inputCard, { backgroundColor: currentCardBg }]}>
          <View style={styles.formRow}>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: isDarkMode ? '#0B1133' : '#ffffff',
                  color: currentTextColor,
                  borderColor: isListening ? '#00F0FF' : currentInputBorder,
                },
              ]}
              placeholder="Type something to remember..."
              placeholderTextColor={isDarkMode ? '#5F6C95' : '#999'}
              value={text}
              onChangeText={setText}
              onSubmitEditing={handleSubmit}
              editable={!sending}
            />

            {/* Microphone Button with Hover */}
            <View style={styles.micWrapper}>
              {isMicHovered && (
                <View
                  style={[
                    styles.tooltipBadge,
                    {
                      backgroundColor: isDarkMode ? '#1A2352' : '#0B132B',
                      borderColor: isListening ? '#00F0FF' : '#A14DFF',
                    },
                  ]}
                >
                  <Text numberOfLines={1} style={styles.tooltipText}>
                    Voice Mode
                  </Text>
                </View>
              )}

              <Pressable
                onPress={handleToggleListening}
                onHoverIn={() => setIsMicHovered(true)}
                onHoverOut={() => setIsMicHovered(false)}
                style={({ pressed }) => [
                  styles.micButton,
                  {
                    opacity: pressed ? 0.8 : 1,
                    transform: [{ scale: isMicHovered ? 1.06 : 1 }],
                    backgroundColor: isListening
                      ? 'rgba(0, 240, 255, 0.18)'
                      : isDarkMode
                        ? 'rgba(161, 77, 255, 0.2)'
                        : '#E6ECFF',
                    borderColor: isListening || isMicHovered ? '#00F0FF' : '#A14DFF',
                  },
                ]}
              >
                <Image
                  source={require('../../assets/images/mic.png')}
                  style={styles.micIcon}
                  contentFit="contain"
                />
              </Pressable>
            </View>

            <TouchableOpacity
              style={[styles.button, { backgroundColor: currentButtonBg, opacity: sending ? 0.6 : 1 }]}
              onPress={handleSubmit}
              disabled={sending}
            >
              <Text style={styles.buttonText}>{sending ? '...' : 'Submit'}</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Live Chat History with PAM */}
        {messages.length > 0 && (
          <ScrollView
            ref={messageList}
            style={styles.messageList}
            contentContainerStyle={styles.messageListContent}
            onContentSizeChange={() => messageList.current?.scrollToEnd({ animated: true })}
          >
            {messages.map((m, i) => (
              <View
                key={i}
                style={[
                  styles.message,
                  m.from === 'you'
                    ? [styles.messageYou, { backgroundColor: currentButtonBg }]
                    : [styles.messagePam, { backgroundColor: currentCardBg }],
                ]}
              >
                <Text style={[styles.messageText, { color: m.from === 'you' ? '#ffffff' : currentTextColor }]}>
                  {m.text}
                </Text>
              </View>
            ))}
          </ScrollView>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  toggleRow: {
    position: 'absolute',
    right: 20,
    zIndex: 10,
  },
  toggleButton: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  noticeBanner: {
    position: 'absolute',
    bottom: Platform.OS === 'ios' ? 48 : 32,
    left: '4%',
    right: '4%',
    maxWidth: 480,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 16,
    zIndex: 100,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  noticeText: {
    flex: 1,
    color: '#ffffff',
    fontSize: 14,
    lineHeight: 20,
  },
  noticeDismiss: {
    color: '#ffffff',
    opacity: 0.7,
    fontSize: 16,
    fontWeight: '900',
    paddingLeft: 12,
  },
  reminderBanner: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 60 : 40,
    left: '4%',
    right: '4%',
    borderWidth: 1.5,
    borderColor: 'rgba(161, 77, 255, 0.3)',
    borderRadius: 16,
    padding: 16,
    zIndex: 100,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 3.84,
    elevation: 4,
  },
  bannerContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  bannerEmoji: {
    fontSize: 24,
    marginRight: 12,
  },
  bannerTextContainer: {
    flex: 1,
  },
  bannerTitle: {
    fontSize: 12,
    fontWeight: '900',
    marginBottom: 2,
    letterSpacing: 0.7,
  },
  bannerDescription: {
    fontSize: 16,
    fontWeight: 'bold',
    lineHeight: 22,
  },
  dismissText: {
    fontSize: 18,
    fontWeight: '900',
    paddingLeft: 12,
  },
  innerContainer: {
    width: '90%',
    maxWidth: 480,
    alignItems: 'center',
    paddingHorizontal: 20,
    marginTop: 60,
  },
  logoContainer: {
    width: 130,
    height: 130,
    marginBottom: 18,
    borderRadius: 28,
    borderWidth: 2,
    overflow: 'hidden',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 14,
    elevation: 8,
  },
  appLogo: {
    width: '100%',
    height: '100%',
  },
  listeningLabel: {
    color: '#00F0FF',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginBottom: 16,
    textTransform: 'uppercase',
  },
  greeting: {
    fontSize: 21,
    textAlign: 'center',
    marginBottom: 28,
    lineHeight: 28,
    fontWeight: '400',
    fontFamily: Platform.select({
      ios: 'System',
      android: 'sans-serif-light',
      web: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
    }),
    letterSpacing: -0.2,
  },
  boldHighlight: {
    fontWeight: '700',
  },
  inputCard: {
    width: '100%',
    padding: 18,
    borderRadius: 24,
    alignItems: 'center',
    overflow: 'visible',
  },
  formRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
  },
  input: {
    flex: 1,
    minWidth:0,
    height: 50,
    paddingHorizontal: 16,
    fontSize: 16,
    borderWidth: 1.5,
    borderRadius: 25,
    marginRight: 8,
  },
  micWrapper: {
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
    position: 'relative',
  },
  tooltipBadge: {
    position: 'absolute',
    top: -38,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: 1,
    zIndex: 20,
    minWidth: 105,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  tooltipText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  micButton: {
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  micIcon: {
    width: 22,
    height: 22,
  },
  button: {
    height: 50,
    paddingHorizontal: 20,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 25,
  },
  buttonText: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  messageList: {
    width: '100%',
    maxHeight: 280,
    marginTop: 16,
  },
  messageListContent: {
    gap: 8,
  },
  message: {
    maxWidth: '85%',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 18,
  },
  messageYou: {
    alignSelf: 'flex-end',
  },
  messagePam: {
    alignSelf: 'flex-start',
  },
  messageText: {
    fontSize: 16,
    lineHeight: 22,
  },
});
