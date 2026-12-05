import React, { useCallback, useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { AuthStackParamList } from '../../types';
import { useAuth } from '../../context/AuthContext';
import {
  STORAGE_KEYS,
  getActiveApiBaseUrl,
  setRuntimeBackendUrl,
} from '../../constants/config';
import { authService } from '../../services/auth.service';
import { AppButton } from '../../components/common/AppButton';
import { AppInput } from '../../components/common/AppInput';
import { AppCard } from '../../components/common/AppCard';
import { HelplineBar } from '../../components/emergency/HelplineBar';
import { COLORS, RADIUS, SPACING, TYPOGRAPHY } from '../../theme/tokens';
import { sanitizeErrorMessage } from '../../utils/formatters';

type Props = NativeStackScreenProps<AuthStackParamList, 'Login'>;

export function LoginScreen({ navigation }: Props) {
  const { login, continueAsGuest } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [serverOnline, setServerOnline] = useState<boolean | null>(null);
  const [serverDetail, setServerDetail] = useState<string>('');
  const [activeUrl, setActiveUrl] = useState<string>(getActiveApiBaseUrl());
  const [editingUrl, setEditingUrl] = useState(false);
  const [urlInput, setUrlInput] = useState<string>(getActiveApiBaseUrl());

  const runHealthCheck = useCallback(async () => {
    setServerOnline(null);
    const res = await authService.checkHealth();
    setActiveUrl(res.url);
    setUrlInput(res.url);
    setServerOnline(res.online);
    setServerDetail(res.online ? 'Server Connected' : res.error || 'Server Unreachable');
  }, []);

  useEffect(() => {
    runHealthCheck();
  }, [runHealthCheck]);

  const handleSaveServerUrl = async () => {
    const next = setRuntimeBackendUrl(urlInput);
    if (urlInput.trim()) {
      await AsyncStorage.setItem(STORAGE_KEYS.customApiUrl, next).catch(() => {});
    } else {
      await AsyncStorage.removeItem(STORAGE_KEYS.customApiUrl).catch(() => {});
    }
    setActiveUrl(next);
    setEditingUrl(false);
    setError(null);
    await runHealthCheck();
  };

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      setError('Please enter your MediVault email and password.');
      return;
    }

    setError(null);
    setLoading(true);
    try {
      await login({ email, password });
    } catch (err) {
      setError(sanitizeErrorMessage(err, 'Sign in failed. Please check your credentials.'));
      runHealthCheck();
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.header}>
            <View style={styles.badge}>
              <Ionicons name="shield-checkmark" size={24} color={COLORS.textInverse} />
            </View>
            <Text style={styles.title}>Connect MediVault</Text>
            <Text style={styles.subtitle}>
              Sign in with your MediVault – AyuRaksha account to access your verified Medical ID and emergency contacts.
            </Text>
          </View>

          <AppCard style={styles.card}>
            {/* Live Backend Connectivity Bar */}
            <View
              style={[
                styles.healthBar,
                serverOnline === true
                  ? styles.healthOnline
                  : serverOnline === false
                  ? styles.healthOffline
                  : styles.healthChecking,
              ]}
            >
              <View style={styles.healthLeft}>
                <Ionicons
                  name={
                    serverOnline === true
                      ? 'checkmark-circle'
                      : serverOnline === false
                      ? 'cloud-offline'
                      : 'sync'
                  }
                  size={16}
                  color={
                    serverOnline === true
                      ? COLORS.successText
                      : serverOnline === false
                      ? COLORS.primaryDark
                      : COLORS.secondary
                  }
                />
                <View style={styles.healthTextCol}>
                  <Text style={styles.healthTitle}>
                    {serverOnline === null
                      ? 'Checking backend...'
                      : serverOnline
                      ? 'Backend Connected'
                      : 'Backend Unreachable'}
                  </Text>
                  <Text style={styles.healthUrl} numberOfLines={2}>
                    {activeUrl}
                    {serverOnline === false && serverDetail ? `\n${serverDetail}` : ''}
                  </Text>
                </View>
              </View>
              <View style={styles.healthActions}>
                <Pressable onPress={runHealthCheck} style={styles.healthActionBtn}>
                  <Text style={styles.healthActionText}>Retry</Text>
                </Pressable>
                <Pressable
                  onPress={() => setEditingUrl((v) => !v)}
                  style={styles.healthActionBtn}
                >
                  <Text style={styles.healthActionText}>
                    {editingUrl ? 'Close' : 'Edit URL'}
                  </Text>
                </Pressable>
              </View>
            </View>

            {editingUrl ? (
              <View style={styles.urlEditor}>
                <Text style={styles.urlEditorLabel}>
                  Backend URL (Port 5000 LAN IP or HTTPS tunnel)
                </Text>
                <TextInput
                  value={urlInput}
                  onChangeText={setUrlInput}
                  placeholder="http://10.234.218.212:5000"
                  placeholderTextColor={COLORS.textMuted}
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={styles.urlInput}
                />
                <View style={styles.urlBtnRow}>
                  <AppButton
                    title="Apply & Test"
                    onPress={handleSaveServerUrl}
                    variant="secondary"
                    style={styles.urlApplyBtn}
                  />
                </View>
              </View>
            ) : null}

            {error ? (
              <View style={styles.errorBox}>
                <Ionicons name="alert-circle" size={18} color={COLORS.primaryDark} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            <AppInput
              label="Email Address"
              value={email}
              onChangeText={setEmail}
              placeholder="patient@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              textContentType="emailAddress"
            />

            <AppInput
              label="Password"
              value={password}
              onChangeText={setPassword}
              placeholder="Enter your password"
              secureTextEntry
              textContentType="password"
            />

            <Pressable
              onPress={() => navigation.navigate('ForgotPassword', { email })}
              style={styles.forgotLink}
            >
              <Text style={styles.forgotText}>Forgot password?</Text>
            </Pressable>

            <AppButton
              title="Sign In to MediVault"
              onPress={handleLogin}
              loading={loading}
              variant="primary"
            />

            <View style={styles.dividerRow}>
              <View style={styles.divider} />
              <Text style={styles.dividerText}>OR</Text>
              <View style={styles.divider} />
            </View>

            <AppButton
              title="Continue as Guest"
              onPress={continueAsGuest}
              variant="outline"
              icon="person-outline"
            />
            <Text style={styles.guestNote}>
              Guest mode allows immediate SOS access and local emergency contacts without a MediVault account.
            </Text>
          </AppCard>

          <View style={styles.registerRow}>
            <Text style={styles.registerLabel}>New to MediVault? </Text>
            <Pressable onPress={() => navigation.navigate('Register')}>
              <Text style={styles.registerLink}>Create Account</Text>
            </Pressable>
          </View>

          <View style={styles.helplineWrap}>
            <HelplineBar compact />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  flex: { flex: 1 },
  scroll: {
    padding: SPACING.xl,
    paddingBottom: SPACING.xxxl,
  },
  header: {
    marginTop: SPACING.md,
    marginBottom: SPACING.xl,
  },
  badge: {
    width: 48,
    height: 48,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.md,
  },
  title: {
    ...TYPOGRAPHY.h1,
    color: COLORS.secondary,
  },
  subtitle: {
    ...TYPOGRAPHY.body,
    color: COLORS.textSecondary,
    marginTop: SPACING.xs,
  },
  card: {
    marginBottom: SPACING.lg,
  },
  healthBar: {
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    marginBottom: SPACING.lg,
    borderWidth: 1,
  },
  healthOnline: {
    backgroundColor: COLORS.successLight,
    borderColor: '#BBF7D0',
  },
  healthOffline: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.primaryLight,
  },
  healthChecking: {
    backgroundColor: COLORS.surfaceSubtle,
    borderColor: COLORS.border,
  },
  healthLeft: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  healthTextCol: {
    flex: 1,
    marginLeft: SPACING.sm,
  },
  healthTitle: {
    ...TYPOGRAPHY.captionSemibold,
    color: COLORS.secondary,
  },
  healthUrl: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  healthActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: SPACING.md,
    marginTop: SPACING.xs,
  },
  healthActionBtn: {
    paddingVertical: 2,
  },
  healthActionText: {
    ...TYPOGRAPHY.captionSemibold,
    color: COLORS.primary,
  },
  urlEditor: {
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    marginBottom: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  urlEditorLabel: {
    ...TYPOGRAPHY.captionSemibold,
    color: COLORS.secondary,
    marginBottom: SPACING.xs,
  },
  urlInput: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    ...TYPOGRAPHY.body,
    color: COLORS.textPrimary,
  },
  urlBtnRow: {
    marginTop: SPACING.sm,
  },
  urlApplyBtn: {
    minHeight: 42,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryLight,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    marginBottom: SPACING.lg,
  },
  errorText: {
    ...TYPOGRAPHY.captionSemibold,
    color: COLORS.primaryDark,
    marginLeft: SPACING.sm,
    flex: 1,
  },
  forgotLink: {
    alignSelf: 'flex-end',
    marginTop: -SPACING.sm,
    marginBottom: SPACING.lg,
  },
  forgotText: {
    ...TYPOGRAPHY.captionSemibold,
    color: COLORS.secondary,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: SPACING.lg,
  },
  divider: {
    flex: 1,
    height: 1,
    backgroundColor: COLORS.border,
  },
  dividerText: {
    ...TYPOGRAPHY.label,
    color: COLORS.textMuted,
    marginHorizontal: SPACING.md,
  },
  guestNote: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textMuted,
    textAlign: 'center',
    marginTop: SPACING.sm,
  },
  registerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.xl,
  },
  registerLabel: {
    ...TYPOGRAPHY.body,
    color: COLORS.textSecondary,
  },
  registerLink: {
    ...TYPOGRAPHY.bodySemibold,
    color: COLORS.primary,
  },
  helplineWrap: {
    marginTop: SPACING.xs,
  },
});
