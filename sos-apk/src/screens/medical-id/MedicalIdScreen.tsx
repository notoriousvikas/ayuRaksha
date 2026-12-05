import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import QRCode from 'react-native-qrcode-svg';
import { Ionicons } from '@expo/vector-icons';
import { EmergencyMedicalProfile, RootStackParamList } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { emergencyService } from '../../services/emergency.service';
import { AppCard } from '../../components/common/AppCard';
import { AppButton } from '../../components/common/AppButton';
import { StatusBadge } from '../../components/common/StatusBadge';
import { MedicalFieldRow } from '../../components/medical/MedicalFieldRow';
import { OfflineBanner } from '../../components/common/OfflineBanner';
import { COLORS, RADIUS, SPACING, TYPOGRAPHY } from '../../theme/tokens';
import { dialPhoneNumber } from '../../utils/phone';

export function MedicalIdScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { user, isGuest, logout } = useAuth();
  const [profile, setProfile] = useState<EmergencyMedicalProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadProfile = useCallback(async () => {
    if (!user) {
      setProfile(null);
      setLoading(false);
      return;
    }
    try {
      const data = await emergencyService.getEmergencyMedicalProfile(user);
      setProfile(data);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadProfile();
    setRefreshing(false);
  };

  if (isGuest || !user) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <OfflineBanner />
        <View style={styles.guestWrap}>
          <View style={styles.guestIcon}>
            <Ionicons name="medical" size={38} color={COLORS.primary} />
          </View>
          <Text style={styles.guestTitle}>MediVault Emergency Medical ID</Text>
          <Text style={styles.guestDesc}>
            Sign in with your MediVault account to view your authorized blood group, allergies, medical conditions, and Emergency QR Code.
          </Text>
          <Text style={styles.guestNote}>
            AyuRaksha SOS does not create a duplicate medical-record database — it reads directly from your MediVault patient profile.
          </Text>
          <AppButton
            title="Sign In to MediVault"
            onPress={() => logout()}
            variant="primary"
            icon="log-in"
          />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <OfflineBanner />
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} />
        }
      >
        <View style={styles.headerRow}>
          <View style={styles.headerLeft}>
            <Text style={styles.screenTitle}>Emergency Medical ID</Text>
            <Text style={styles.screenSub}>Synced from your MediVault identity</Text>
          </View>
          <StatusBadge label="MediVault" tone="success" dot />
        </View>

        {loading ? (
          <View style={styles.loader}>
            <ActivityIndicator size="large" color={COLORS.primary} />
          </View>
        ) : profile ? (
          <>
            {/* Patient Summary Banner */}
            <AppCard style={styles.identityCard}>
              <View style={styles.identityRow}>
                <View style={styles.flex1}>
                  <Text style={styles.patientName}>{profile.fullName}</Text>
                  <Text style={styles.patientMeta}>
                    Age: {profile.age.value !== null ? `${profile.age.value} yrs` : 'Unavailable'}
                  </Text>
                </View>

                <View style={styles.bloodBox}>
                  <Text style={styles.bloodLabel}>BLOOD</Text>
                  <Text style={styles.bloodValue}>
                    {profile.bloodGroup.source === 'VERIFIED' && profile.bloodGroup.value
                      ? profile.bloodGroup.value
                      : '—'}
                  </Text>
                  <Text style={styles.bloodSource}>
                    {profile.bloodGroup.source === 'VERIFIED'
                      ? 'Verified'
                      : profile.bloodGroup.value
                      ? 'Unverified'
                      : 'Unavailable'}
                  </Text>
                </View>
              </View>

              <View style={styles.legendBox}>
                <Ionicons name="information-circle" size={16} color={COLORS.secondary} />
                <Text style={styles.legendText}>
                  Unavailable fields mean no data is recorded — never assume the patient has no allergies or conditions.
                </Text>
              </View>
            </AppCard>

            {/* Medical Details */}
            <AppCard style={styles.card}>
              <Text style={styles.sectionTitle}>Clinical Information</Text>

              <MedicalFieldRow
                label="Blood Group"
                valueText={
                  profile.bloodGroup.value
                    ? profile.bloodGroup.source === 'VERIFIED'
                      ? profile.bloodGroup.value
                      : `${profile.bloodGroup.value} (unverified — confirm clinically)`
                    : null
                }
                source={profile.bloodGroup.source}
              />

              <MedicalFieldRow
                label="Known Allergies"
                valueText={
                  profile.allergies.value ? profile.allergies.value.join(', ') : null
                }
                source={profile.allergies.source}
                unavailableHint="No allergy records found in MediVault — confirm with patient."
              />

              <MedicalFieldRow
                label="Existing Medical Conditions"
                valueText={
                  profile.conditions.value ? profile.conditions.value.join(', ') : null
                }
                source={profile.conditions.source}
              />

              <MedicalFieldRow
                label="Current Medications"
                valueText={
                  profile.medications.value ? profile.medications.value.join(', ') : null
                }
                source={profile.medications.source}
              />

              <MedicalFieldRow
                label="Previous Surgeries"
                valueText={
                  profile.surgeries.value ? profile.surgeries.value.join(', ') : null
                }
                source={profile.surgeries.source}
              />

              {profile.notes ? (
                <View style={styles.notesBox}>
                  <Text style={styles.notesLabel}>Critical Responder Notes</Text>
                  <Text style={styles.notesValue}>{profile.notes}</Text>
                </View>
              ) : null}
            </AppCard>

            {/* Emergency Contacts */}
            <AppCard style={styles.card}>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionTitle}>Emergency Contacts</Text>
                <Pressable onPress={() => navigation.navigate('EmergencyContacts')}>
                  <Text style={styles.manageLink}>Manage</Text>
                </Pressable>
              </View>

              {profile.emergencyContacts.length > 0 ? (
                profile.emergencyContacts.map((contact) => (
                  <View key={contact.id} style={styles.contactRow}>
                    <View style={styles.flex1}>
                      <Text style={styles.contactName}>
                        {contact.name} {contact.isPrimary ? '(Primary)' : ''}
                      </Text>
                      <Text style={styles.contactSub}>
                        {contact.relationship} • {contact.phone}
                      </Text>
                    </View>
                    <Pressable
                      onPress={() => dialPhoneNumber(contact.phone, contact.name)}
                      style={styles.callBtn}
                      accessibilityLabel={`Call ${contact.name}`}
                    >
                      <Ionicons name="call" size={18} color={COLORS.primary} />
                    </Pressable>
                  </View>
                ))
              ) : (
                <Text style={styles.emptyContacts}>
                  No emergency contacts added yet. Tap Manage to add one.
                </Text>
              )}
            </AppCard>

            {/* MediVault QR Code Entry Point */}
            <AppCard style={styles.qrCard}>
              <Text style={styles.sectionTitle}>MediVault Emergency QR Code</Text>
              <Text style={styles.qrDesc}>
                Authorized emergency responders can scan this QR code to view your MediVault emergency medical profile.
              </Text>

              {profile.qrProfileUrl ? (
                <View style={styles.qrWrap}>
                  <QRCode
                    value={profile.qrProfileUrl}
                    size={172}
                    color={COLORS.secondary}
                    backgroundColor={COLORS.surface}
                  />
                  <Pressable
                    onPress={() => Linking.openURL(profile.qrProfileUrl!).catch(() => {})}
                    style={styles.qrLinkBtn}
                  >
                    <Ionicons name="open-outline" size={16} color={COLORS.primary} />
                    <Text style={styles.qrLinkText}>Open MediVault Emergency Profile</Text>
                  </Pressable>
                </View>
              ) : (
                <Text style={styles.emptyContacts}>
                  Emergency QR token is not yet generated on this account.
                </Text>
              )}
            </AppCard>
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  scroll: { padding: SPACING.lg, paddingBottom: SPACING.xxxl },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.lg,
  },
  headerLeft: { flex: 1, marginRight: SPACING.sm },
  screenTitle: { ...TYPOGRAPHY.h1, color: COLORS.secondary },
  screenSub: { ...TYPOGRAPHY.caption, color: COLORS.textSecondary, marginTop: 2 },
  loader: { paddingVertical: SPACING.xxxl * 2, alignItems: 'center' },
  guestWrap: {
    flex: 1,
    padding: SPACING.xxl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  guestIcon: {
    width: 78,
    height: 78,
    borderRadius: 39,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.lg,
  },
  guestTitle: {
    ...TYPOGRAPHY.h2,
    color: COLORS.secondary,
    textAlign: 'center',
    marginBottom: SPACING.sm,
  },
  guestDesc: {
    ...TYPOGRAPHY.body,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: SPACING.md,
  },
  guestNote: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textMuted,
    textAlign: 'center',
    marginBottom: SPACING.xl,
  },
  identityCard: { marginBottom: SPACING.lg },
  identityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  flex1: { flex: 1, marginRight: SPACING.md },
  patientName: { ...TYPOGRAPHY.h2, color: COLORS.secondary },
  patientMeta: { ...TYPOGRAPHY.body, color: COLORS.textSecondary, marginTop: 2 },
  bloodBox: {
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryLight,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    alignItems: 'center',
    minWidth: 78,
  },
  bloodLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.primaryDark,
    letterSpacing: 0.6,
  },
  bloodValue: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.primary,
  },
  bloodSource: {
    fontSize: 10,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  legendBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: COLORS.secondarySoft,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    marginTop: SPACING.md,
  },
  legendText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.secondary,
    marginLeft: SPACING.sm,
    flex: 1,
  },
  card: { marginBottom: SPACING.lg },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  sectionTitle: {
    ...TYPOGRAPHY.h3,
    color: COLORS.secondary,
    marginBottom: SPACING.xs,
  },
  manageLink: {
    ...TYPOGRAPHY.captionSemibold,
    color: COLORS.primary,
  },
  notesBox: {
    marginTop: SPACING.md,
    backgroundColor: COLORS.warningLight,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
  },
  notesLabel: {
    ...TYPOGRAPHY.captionSemibold,
    color: COLORS.warningText,
  },
  notesValue: {
    ...TYPOGRAPHY.body,
    color: COLORS.warningText,
    marginTop: 2,
  },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  contactName: { ...TYPOGRAPHY.bodySemibold, color: COLORS.textPrimary },
  contactSub: { ...TYPOGRAPHY.caption, color: COLORS.textSecondary, marginTop: 2 },
  callBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyContacts: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textMuted,
    paddingVertical: SPACING.sm,
  },
  qrCard: { alignItems: 'center' },
  qrDesc: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: SPACING.lg,
  },
  qrWrap: {
    alignItems: 'center',
    padding: SPACING.md,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
  },
  qrLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: SPACING.lg,
  },
  qrLinkText: {
    ...TYPOGRAPHY.captionSemibold,
    color: COLORS.primary,
    marginLeft: 6,
  },
});
