import { Image } from 'expo-image';
import { Stack, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  Animated,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

export default function LoginScreen() {
  const router = useRouter();
  const [isDarkMode, setIsDarkMode] = useState(true);
  const [isSignUp, setIsSignUp] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [loading, setLoading] = useState(false);

  // Subtle floating & breathing animation matching the home screen logo
  const [scaleAnim] = useState(() => new Animated.Value(1));
  const [floatAnim] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const useNative = Platform.OS !== 'web';
    const loop = Animated.loop(
      Animated.parallel([
        Animated.sequence([
          Animated.timing(scaleAnim, {
            toValue: 1.02,
            duration: 1800,
            useNativeDriver: useNative,
          }),
          Animated.timing(scaleAnim, {
            toValue: 1,
            duration: 1800,
            useNativeDriver: useNative,
          }),
        ]),
        Animated.sequence([
          Animated.timing(floatAnim, {
            toValue: -3,
            duration: 1800,
            useNativeDriver: useNative,
          }),
          Animated.timing(floatAnim, {
            toValue: 0,
            duration: 1800,
            useNativeDriver: useNative,
          }),
        ]),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [scaleAnim, floatAnim]);

  const handleAuthSubmit = async () => {
    setErrorMessage('');

    if (isSignUp && name.trim() === '') {
      setErrorMessage('Please enter your first name.');
      return;
    }
    if (!email.trim().includes('@')) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setErrorMessage('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    try {
      // TODO: Connect to Supabase Auth (supabase.auth.signInWithPassword / signUp)
      await new Promise((resolve) => setTimeout(resolve, 500));
      router.replace('/chat');
    } catch {
      setErrorMessage('Unable to sign in right now. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMessage('');
    setLoading(true);
    try {
      // TODO: Connect to Supabase Google OAuth:
      // await supabase.auth.signInWithOAuth({ provider: 'google' });
      await new Promise((resolve) => setTimeout(resolve, 500));
      router.replace('/chat');
    } catch {
      setErrorMessage('Google sign-in failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleAppleSignIn = async () => {
    setErrorMessage('');
    setLoading(true);
    try {
      // TODO: Connect to Supabase Apple OAuth:
      // await supabase.auth.signInWithOAuth({ provider: 'apple' });
      await new Promise((resolve) => setTimeout(resolve, 500));
      router.replace('/chat');
    } catch {
      setErrorMessage('Apple sign-in failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const currentBgColor = isDarkMode ? '#060B26' : '#F0F3FA';
  const currentTextColor = isDarkMode ? '#FFFFFF' : '#0B132B';
  const currentSubtextColor = isDarkMode ? '#A6B1D8' : '#4A5578';
  const currentCardBg = isDarkMode ? 'rgba(255, 255, 255, 0.05)' : '#FFFFFF';
  const currentInputBg = isDarkMode ? '#0B1133' : '#FFFFFF';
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

      {/* Theme Toggle Button */}
      <View style={styles.toggleRow}>
        <TouchableOpacity
          style={[
            styles.toggleButton,
            { backgroundColor: isDarkMode ? 'rgba(255,255,255,0.1)' : '#FFFFFF' },
          ]}
          onPress={() => setIsDarkMode(!isDarkMode)}
        >
          <Text style={{ color: isDarkMode ? '#FFFFFF' : '#4D61FC', fontWeight: '600', fontSize: 13 }}>
            {isDarkMode ? '☀️ Light Mode' : '🌙 Dark Mode'}
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.innerContainer}>
          {/* Animated Brand Logo */}
          <Animated.View
            style={[
              styles.logoContainer,
              {
                transform: [{ scale: scaleAnim }, { translateY: floatAnim }],
                borderColor: 'rgba(77, 97, 252, 0.4)',
                shadowColor: '#A14DFF',
              },
            ]}
          >
            <Image
              source={require('../../assets/images/logo.webp')}
              style={styles.appLogo}
              contentFit="contain"
            />
          </Animated.View>

          <Text style={[styles.title, { color: currentTextColor }]}>
            {isSignUp ? 'Create Your Account' : 'Welcome Back'}
          </Text>
          <Text style={[styles.subtitle, { color: currentSubtextColor }]}>
            {isSignUp
              ? 'Set up your personal memory companion.'
              : 'Sign in to view your saved memories and reminders.'}
          </Text>

          {/* Main Auth Card */}
          <View style={[styles.authCard, { backgroundColor: currentCardBg }]}>
            {errorMessage !== '' && (
              <View style={styles.errorBanner}>
                <Text style={styles.errorText}>{errorMessage}</Text>
              </View>
            )}

            {/* Social Sign-In Buttons */}
            <View style={styles.socialGroup}>
              {/* Continue with Google */}
              <TouchableOpacity
                style={[
                  styles.socialButton,
                  {
                    backgroundColor: isDarkMode ? '#FFFFFF' : '#F8FAFF',
                    borderColor: isDarkMode ? '#FFFFFF' : '#CBD5E1',
                    opacity: loading ? 0.6 : 1,
                  },
                ]}
                onPress={handleGoogleSignIn}
                disabled={loading}
                activeOpacity={0.85}
              >
                <Text style={[styles.socialIcon, { color: '#4285F4', fontSize: 18, fontWeight: '900' }]}>
                  G
                </Text>
                <Text style={[styles.socialButtonText, { color: '#0B132B' }]}>
                  Continue with Google
                </Text>
              </TouchableOpacity>

              {/* Continue with Apple */}
              <TouchableOpacity
                style={[
                  styles.socialButton,
                  {
                    backgroundColor: '#000000',
                    borderColor: isDarkMode ? 'rgba(255,255,255,0.28)' : '#000000',
                    opacity: loading ? 0.6 : 1,
                  },
                ]}
                onPress={handleAppleSignIn}
                disabled={loading}
                activeOpacity={0.85}
              >
                <Text style={[styles.socialIcon, { color: '#FFFFFF', fontSize: 18 }]}>
                  
                </Text>
                <Text style={[styles.socialButtonText, { color: '#FFFFFF' }]}>
                  Continue with Apple
                </Text>
              </TouchableOpacity>
            </View>

            {/* Divider */}
            <View style={styles.dividerRow}>
              <View
                style={[
                  styles.dividerLine,
                  { backgroundColor: isDarkMode ? 'rgba(255,255,255,0.14)' : '#DCE3F5' },
                ]}
              />
              <Text style={[styles.dividerText, { color: currentSubtextColor }]}>or with email</Text>
              <View
                style={[
                  styles.dividerLine,
                  { backgroundColor: isDarkMode ? 'rgba(255,255,255,0.14)' : '#DCE3F5' },
                ]}
              />
            </View>

            {isSignUp && (
              <View style={styles.fieldGroup}>
                <Text style={[styles.label, { color: currentTextColor }]}>First Name</Text>
                <TextInput
                  style={[
                    styles.input,
                    {
                      backgroundColor: currentInputBg,
                      color: currentTextColor,
                      borderColor: currentInputBorder,
                    },
                  ]}
                  placeholder="Enter your first name"
                  placeholderTextColor={isDarkMode ? '#5F6C95' : '#999'}
                  value={name}
                  onChangeText={setName}
                  autoCapitalize="words"
                />
              </View>
            )}

            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: currentTextColor }]}>Email Address</Text>
              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: currentInputBg,
                    color: currentTextColor,
                    borderColor: currentInputBorder,
                  },
                ]}
                placeholder="you@example.com"
                placeholderTextColor={isDarkMode ? '#5F6C95' : '#999'}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>

            <View style={styles.fieldGroup}>
              <View style={styles.labelRow}>
                <Text style={[styles.label, { color: currentTextColor, marginBottom: 0 }]}>Password</Text>
                {!isSignUp && (
                  <TouchableOpacity onPress={() => setErrorMessage('Password reset link sent if account exists.')}>
                    <Text style={[styles.linkText, { color: isDarkMode ? '#C599FF' : '#4D61FC' }]}>
                      Forgot password?
                    </Text>
                  </TouchableOpacity>
                )}
              </View>

              <View
                style={[
                  styles.passwordContainer,
                  {
                    backgroundColor: currentInputBg,
                    borderColor: currentInputBorder,
                  },
                ]}
              >
                <TextInput
                  style={[styles.passwordInput, { color: currentTextColor }]}
                  placeholder="Enter your password"
                  placeholderTextColor={isDarkMode ? '#5F6C95' : '#999'}
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  onSubmitEditing={handleAuthSubmit}
                />
                <TouchableOpacity
                  onPress={() => setShowPassword(!showPassword)}
                  style={styles.showButton}
                >
                  <Text style={{ color: isDarkMode ? '#00F0FF' : '#4D61FC', fontWeight: '700', fontSize: 13 }}>
                    {showPassword ? 'Hide' : 'Show'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            <TouchableOpacity
              style={[styles.submitButton, { backgroundColor: currentButtonBg, opacity: loading ? 0.6 : 1 }]}
              onPress={handleAuthSubmit}
              disabled={loading}
            >
              <Text style={styles.submitButtonText}>
                {loading ? 'Please wait...' : isSignUp ? 'Create Account' : 'Sign In'}
              </Text>
            </TouchableOpacity>

            {/* Toggle Between Sign In and Create Account */}
            <View style={styles.switchModeRow}>
              <Text style={{ color: currentSubtextColor, fontSize: 15 }}>
                {isSignUp ? 'Already have an account? ' : "Don't have an account? "}
              </Text>
              <TouchableOpacity
                onPress={() => {
                  setIsSignUp(!isSignUp);
                  setErrorMessage('');
                }}
              >
                <Text style={[styles.switchModeLink, { color: isDarkMode ? '#00F0FF' : '#4D61FC' }]}>
                  {isSignUp ? 'Sign In' : 'Sign Up'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  toggleRow: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 56 : 24,
    right: 20,
    zIndex: 10,
  },
  toggleButton: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },
  innerContainer: {
    width: '90%',
    maxWidth: 440,
    alignItems: 'center',
  },
  logoContainer: {
    width: 110,
    height: 110,
    marginBottom: 18,
    borderRadius: 26,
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
  title: {
    fontSize: 26,
    fontWeight: '700',
    marginBottom: 6,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 22,
  },
  authCard: {
    width: '100%',
    padding: 22,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(77, 97, 252, 0.2)',
  },
  errorBanner: {
    backgroundColor: 'rgba(255, 77, 109, 0.16)',
    borderWidth: 1,
    borderColor: '#FF4D6D',
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
  },
  errorText: {
    color: '#FF8FA3',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  socialGroup: {
    gap: 12,
  },
  socialButton: {
    height: 52,
    borderRadius: 26,
    borderWidth: 1.5,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
  socialIcon: {
    marginRight: 10,
  },
  socialButtonText: {
    fontSize: 16,
    fontWeight: '700',
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 18,
  },
  dividerLine: {
    flex: 1,
    height: 1,
  },
  dividerText: {
    marginHorizontal: 12,
    fontSize: 13,
    fontWeight: '600',
  },
  fieldGroup: {
    marginBottom: 16,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  label: {
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 8,
  },
  linkText: {
    fontSize: 14,
    fontWeight: '600',
  },
  input: {
    height: 52,
    paddingHorizontal: 16,
    fontSize: 16,
    borderWidth: 1.5,
    borderRadius: 16,
  },
  passwordContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 52,
    borderWidth: 1.5,
    borderRadius: 16,
    paddingLeft: 16,
    paddingRight: 12,
  },
  passwordInput: {
    flex: 1,
    minWidth: 0,
    fontSize: 16,
    height: '100%',
  },
  showButton: {
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  submitButton: {
    height: 54,
    borderRadius: 27,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
    shadowColor: '#A14DFF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 5,
  },
  submitButtonText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  switchModeRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 20,
    flexWrap: 'wrap',
  },
  switchModeLink: {
    fontSize: 15,
    fontWeight: '700',
  },
});
