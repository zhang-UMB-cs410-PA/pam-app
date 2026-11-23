import { Image } from 'expo-image';
import { Stack } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

export default function Index() {
  const [text, setText] = useState('');
  const [isDarkMode, setIsDarkMode] = useState(true);
  const [showBanner, setShowBanner] = useState(true);
  const [firstName, setFirstName] = useState('user');
  const [isListening, setIsListening] = useState(false);
  const [hasStartedListening, setHasStartedListening] = useState(false);
  const [isMicHovered, setIsMicHovered] = useState(false);

  // Animation values for pulsing and floating
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const floatAnim = useRef(new Animated.Value(0)).current;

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

  const handleToggleListening = () => {
    if (!isListening) {
      setHasStartedListening(true);
    }
    setIsListening(!isListening);
  };

  const handleSubmit = () => {
    if (text.trim() === '') return;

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

    Alert.alert('Saved to Memory', `You submitted: "${text}"`);
    setText('');
    setIsListening(false);
  };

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

      {/* Transparent Magenta/Purple App Banner */}
      {showBanner && (
        <TouchableOpacity
          style={[
            styles.reminderBanner,
            { backgroundColor: isDarkMode ? 'rgba(161, 77, 255, 0.15)' : '#F2E6FF' },
          ]}
          onPress={() => setShowBanner(false)}
          activeOpacity={0.9}
        >
          <View style={styles.bannerContent}>
            <Text style={styles.bannerEmoji}>⏰</Text>
            <View style={styles.bannerTextContainer}>
              <Text style={[styles.bannerTitle, { color: isDarkMode ? '#C599FF' : '#A14DFF' }]}>
                UPCOMING REMINDER
              </Text>
              <Text style={[styles.bannerDescription, { color: currentTextColor }]}>
                Call your daughter Amy at 5:00 PM.
              </Text>
            </View>
            <Text style={[styles.dismissText, { color: isDarkMode ? '#C599FF' : '#A14DFF' }]}>
              ✕
            </Text>
          </View>
        </TouchableOpacity>
      )}

      {/* Theme Toggle Button */}
      <View style={styles.toggleRow}>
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
                  <Text numberOfLines={1}style={styles.tooltipText}>Voice Mode</Text>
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
                  style={[
                    styles.micIcon,
                    {
                      tintColor:
                        isListening || isMicHovered
                          ? '#00F0FF'
                          : isDarkMode
                            ? '#E0C3FF'
                            : '#4D61FC',
                    },
                  ]}
                  contentFit="contain"
                />
              </Pressable>
            </View>

            <TouchableOpacity
              style={[styles.button, { backgroundColor: currentButtonBg }]}
              onPress={handleSubmit}
            >
              <Text style={styles.buttonText}>Submit</Text>
            </TouchableOpacity>
          </View>
        </View>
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
    top: Platform.OS === 'ios' ? 160 : 140,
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
height: 50,
paddingHorizontal: 16,
fontSize: 16,
borderWidth: 1.5,
borderRadius: 25,
marginRight: 8,
},
micWrapper: {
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
});