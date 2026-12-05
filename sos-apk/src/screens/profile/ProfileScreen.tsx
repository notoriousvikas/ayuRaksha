import React, { useEffect, useState } from 'react';
import {
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { NotificationSettings, RootStackParamList } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { useEmergency } from '../../context/EmergencyContext';
import { useLocation } from '../../hooks/useLocation';
import { storageService } from '../../services/storage.service';
import { APP_CONFIG, getActiveApiBaseUrl, getActiveSocketUrl } from '../../constants/config';
import { AppCard } from '../../components/common/AppCard';
import { AppButton } from '../../components/common/AppButton';
import { StatusBadge } from '../../components/common/StatusBadge';
import { OfflineBanner } from '../../components/common/OfflineBanner';
import { COLORS, RADIUS, SPACING, TYPOGRAPHY } from '../../theme/tokens';
import { getInitials } from '../../utils/formatters';

export function ProfileScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { user, isGuest, logout } = useAuth();
  const { clearActiveBooking } = useEmergency();
  const { permissionStatus, requestPermissionAndFetch } = useLocation();

  const [prefs, setPrefs] = useState<NotificationSettings>({
    emergencyUpdates: true,
    ambulanceArrivalAlerts: true,
    emergencyContactAlerts: true,
    hideMedicalDetailsOnLockScreen: true,
  });

  useEffect(() => {
    storageService.getNotificationPrefs().then(setPrefs);
  }, []);

  const updatePref = async (key: keyof NotificationSettings, value: boolean) => {
    const next = { ...prefs, [key]: value };
    setPrefs(next);
    await storageService.saveNotificationPrefs(next);
  };

  const handleLogout = () => {
    Alert.alert(
      isGuest ? 'Exit Guest Mode?' : 'Sign Out?',
      'All sensitive session tokens and cached profile data on this device will be cleared.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: isGuest ? 'Exit Guest Mode' : 'Sign Out',
          style: 'destructive',
          onPress: async () => {
            clearActiveBooking();
            await logout();
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <OfflineBanner />
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.screenTitle}>Profile & Settings</Text>

        {/* User Identity Card */}
        <AppCard style={styles.card}>
          <View style={styles.userRow}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{getInitials(user?.name || 'Guest')}</Text>
            </View>
            <View style={styles.userInfo}>
              <Text style={styles.userName}>{user?.name || 'Guest User'}</Text>
              <Text style={styles.userEmail}>
                {user?.email || 'Not connected to a MediVault account'}
              </Text>
              <View style={styles.badgeWrap}>
                <StatusBadge
                  label={user ? 'MediVault Connected' : 'Guest Session'}
                  tone={user ? 'success' : 'warning'}
                  dot
                />
              </View>
            </View>
          </View>
        </AppCard>

        {/* Quick Navigation */}
        <AppCard style={styles.card}>
          <Text style={styles.sectionTitle}>Emergency Setup</Text>
          {user?.role && ['provider', 'driver', 'paramedic', 'admin'].includes(user.role) ? (
            <SettingLinkRow
              icon="car-sport"
              title="Ambulance Dispatch Console"
              subtitle="Accept SOS requests, update trip status & share ambulance GPS"
              onPress={() => navigation.navigate('MainTabs', { screen: 'Dispatch' })}
            />
          ) : null}
          <SettingLinkRow
            icon="people"
            title="Emergency Contacts"
            subtitle="Add, edit, or set your primary emergency contact"
            onPress={() => navigation.navigate('EmergencyContacts')}
          />
          <SettingLinkRow
            icon="location"
            title="Location Permission"
            subtitle={
              permissionStatus === 'granted'
                ? 'Foreground GPS granted for active SOS'
                : 'Not granted — tap to allow or open settings'
            }
            rightBadge={
              <StatusBadge
                label={permissionStatus === 'granted' ? 'Allowed' : 'Off'}
                tone={permissionStatus === 'granted' ? 'success' : 'warning'}
              />
            }
            onPress={() => {
              if (permissionStatus === 'granted') {
                Linking.openSettings().catch(() => {});
              } else {
                requestPermissionAndFetch();
              }
            }}
          />
          <SettingLinkRow
            icon="settings"
            title="Android App Permissions"
            subtitle="Manage GPS, notifications, and phone access in Android Settings"
            onPress={() => Linking.openSettings().catch(() => {})}
            isLast
          />
        </AppCard>

        {/* Notification Settings */}
        <AppCard style={styles.card}>
          <Text style={styles.sectionTitle}>Notification Settings</Text>
          <ToggleRow
            title="Emergency Status Updates"
            subtitle="Receive dispatch & ambulance arrival alerts"
            value={prefs.emergencyUpdates}
            onValueChange={(v) => updatePref('emergencyUpdates', v)}
          />
          <ToggleRow
            title="Ambulance Arrival Alerts"
            subtitle="High-priority alert when ambulance is nearby"
            value={prefs.ambulanceArrivalAlerts}
            onValueChange={(v) => updatePref('ambulanceArrivalAlerts', v)}
          />
          <ToggleRow
            title="Emergency Contact Alerts"
            subtitle="Notify primary contacts when SOS is confirmed"
            value={prefs.emergencyContactAlerts}
            onValueChange={(v) => updatePref('emergencyContactAlerts', v)}
          />
          <ToggleRow
            title="Hide Medical Data in Notifications"
            subtitle="Never expose allergies or conditions in push alerts"
            value={prefs.hideMedicalDetailsOnLockScreen}
            onValueChange={(v) => updatePref('hideMedicalDetailsOnLockScreen', v)}
            isLast
          />
        </AppCard>

        {/* Privacy & Security */}
        <AppCard style={styles.card}>
          <Text style={styles.sectionTitle}>Privacy & Security</Text>
          <View style={styles.privacyItem}>
            <Ionicons name="lock-closed" size={18} color={COLORS.secondary} />
            <Text style={styles.privacyText}>
              Session tokens are encrypted in Android Keystore via Expo SecureStore. Passwords are never stored on device.
            </Text>
          </View>
          <View style={styles.privacyItem}>
            <Ionicons name="navigate-circle" size={18} color={COLORS.secondary} />
            <Text style={styles.privacyText}>
              Live GPS is only transmitted during an active, consented SOS session and stops automatically upon completion.
            </Text>
          </View>
          <Text style={styles.serverInfo}>
            Backend API: {getActiveApiBaseUrl()}
          </Text>
          <Text style={styles.serverInfo}>
            Realtime Socket: {getActiveSocketUrl()}
          </Text>
        </AppCard>

        <AppButton
          title={isGuest ? 'Sign In to MediVault Account' : 'Logout'}
          onPress={handleLogout}
          variant={isGuest ? 'primary' : 'outline'}
          icon={isGuest ? 'log-in' : 'log-out'}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

function SettingLinkRow({
  icon,
  title,
  subtitle,
  rightBadge,
  onPress,
  isLast = false,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle: string;
  rightBadge?: React.ReactNode;
  onPress: () => void;
  isLast?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.linkRow, !isLast && styles.rowBorder]}
    >
      <View style={styles.linkIcon}>
        <Ionicons name={icon} size={20} color={COLORS.secondary} />
      </View>
      <View style={styles.linkTextCol}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={styles.rowSub}>{subtitle}</Text>
      </View>
      {rightBadge || <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />}
    </Pressable>
  );
}

function ToggleRow({
  title,
  subtitle,
  value,
  onValueChange,
  isLast = false,
}: {
  title: string;
  subtitle: string;
  value: boolean;
  onValueChange: (val: boolean) => void;
  isLast?: boolean;
}) {
  return (
    <View style={[styles.toggleRow, !isLast && styles.rowBorder]}>
      <View style={styles.linkTextCol}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={styles.rowSub}>{subtitle}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: COLORS.borderStrong, true: '#FCA5A5' }}
        thumbColor={value ? COLORS.primary : COLORS.surface}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  scroll: { padding: SPACING.lg, paddingBottom: SPACING.xxxl },
  screenTitle: {
    ...TYPOGRAPHY.h1,
    color: COLORS.secondary,
    marginBottom: SPACING.lg,
  },
  card: { marginBottom: SPACING.lg },
  userRow: { flexDirection: 'row', alignItems: 'center' },
  avatar: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: COLORS.secondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { ...TYPOGRAPHY.h2, color: COLORS.textInverse },
  userInfo: { flex: 1, marginLeft: SPACING.md },
  userName: { ...TYPOGRAPHY.h3, color: COLORS.secondary },
  userEmail: { ...TYPOGRAPHY.caption, color: COLORS.textSecondary, marginTop: 2 },
  badgeWrap: { marginTop: SPACING.xs + 2 },
  sectionTitle: {
    ...TYPOGRAPHY.h3,
    color: COLORS.secondary,
    marginBottom: SPACING.sm,
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: SPACING.md,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: SPACING.md,
  },
  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  linkIcon: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.md,
  },
  linkTextCol: { flex: 1, marginRight: SPACING.sm },
  rowTitle: { ...TYPOGRAPHY.bodySemibold, color: COLORS.textPrimary },
  rowSub: { ...TYPOGRAPHY.caption, color: COLORS.textSecondary, marginTop: 2 },
  privacyItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: SPACING.md,
  },
  privacyText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    marginLeft: SPACING.sm,
    flex: 1,
  },
  serverInfo: {
    ...TYPOGRAPHY.label,
    color: COLORS.textMuted,
    marginTop: SPACING.xs,
  },
});
