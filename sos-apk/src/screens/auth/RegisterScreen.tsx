import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { AuthStackParamList } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { AppButton } from '../../components/common/AppButton';
import { AppInput } from '../../components/common/AppInput';
import { AppCard } from '../../components/common/AppCard';
import { ScreenHeader } from '../../components/navigation/ScreenHeader';
import { COLORS, RADIUS, SPACING, TYPOGRAPHY } from '../../theme/tokens';
import { sanitizeErrorMessage } from '../../utils/formatters';

type Props = NativeStackScreenProps<AuthStackParamList, 'Register'>;

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

export function RegisterScreen({ navigation }: Props) {
  const { register } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [age, setAge] = useState('');
  const [bloodGroup, setBloodGroup] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleRegister = async () => {
    if (!name.trim() || !email.trim() || !password) {
      setError('Full name, email, and password are required.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    const parsedAge = age.trim() ? Number(age.trim()) : undefined;
    if (parsedAge !== undefined && (Number.isNaN(parsedAge) || parsedAge < 1 || parsedAge > 120)) {
      setError('Please enter a valid age.');
      return;
    }

    setError(null);
    setLoading(true);
    try {
      await register({
        name,
        email,
        password,
        age: parsedAge,
        bloodGroup: bloodGroup || undefined,
      });
    } catch (err) {
      setError(sanitizeErrorMessage(err, 'Unable to create MediVault account.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScreenHeader
        title="Create MediVault Account"
        subtitle="Unified identity for MediVault & AyuRaksha SOS"
        onBack={() => navigation.goBack()}
      />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <AppCard>
            {error ? (
              <View style={styles.errorBox}>
                <Ionicons name="alert-circle" size={18} color={COLORS.primaryDark} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            <AppInput
              label="Full Name *"
              value={name}
              onChangeText={setName}
              placeholder="e.g., Aarav Sharma"
              autoCapitalize="words"
            />

            <AppInput
              label="Email Address *"
              value={email}
              onChangeText={setEmail}
              placeholder="patient@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />

            <AppInput
              label="Password *"
              value={password}
              onChangeText={setPassword}
              placeholder="Minimum 8 characters"
              secureTextEntry
            />

            <AppInput
              label="Age (Optional)"
              value={age}
              onChangeText={setAge}
              placeholder="e.g., 28"
              keyboardType="number-pad"
            />

            <Text style={styles.fieldLabel}>Blood Group (Optional, Patient-Reported)</Text>
            <View style={styles.bloodGrid}>
              {BLOOD_GROUPS.map((bg) => {
                const selected = bloodGroup === bg;
                return (
                  <Pressable
                    key={bg}
                    onPress={() => setBloodGroup(selected ? '' : bg)}
                    style={[styles.bloodChip, selected && styles.bloodChipSelected]}
                  >
                    <Text style={[styles.bloodText, selected && styles.bloodTextSelected]}>
                      {bg}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <AppButton
              title="Create Account"
              onPress={handleRegister}
              loading={loading}
              variant="primary"
              style={styles.submitBtn}
            />
          </AppCard>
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
  fieldLabel: {
    ...TYPOGRAPHY.captionSemibold,
    color: COLORS.textPrimary,
    marginBottom: SPACING.sm,
  },
  bloodGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
    marginBottom: SPACING.xl,
  },
  bloodChip: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.md,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    minWidth: 56,
    alignItems: 'center',
  },
  bloodChipSelected: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primarySoft,
  },
  bloodText: {
    ...TYPOGRAPHY.captionSemibold,
    color: COLORS.textSecondary,
  },
  bloodTextSelected: {
    color: COLORS.primary,
  },
  submitBtn: {
    marginTop: SPACING.xs,
  },
});
