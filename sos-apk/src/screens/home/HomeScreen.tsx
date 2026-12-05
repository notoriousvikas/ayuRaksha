import React, { useEffect, useState } from 'react';
import {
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
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { CompositeNavigationProp } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { MainTabParamList, RootStackParamList } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { useEmergency } from '../../context/EmergencyContext';
import { useNetwork } from '../../context/NetworkContext';
import { useLocation } from '../../hooks/useLocation';
import { APP_CONFIG } from '../../constants/config';
import {
  getBookingStatusLabel,
  getEmergencyTypeLabel,
  isTerminalBookingStatus,
} from '../../constants/emergency';
import { SosHoldButton } from '../../components/emergency/SosHoldButton';
import { HelplineBar } from '../../components/emergency/HelplineBar';
import { AppCard } from '../../components/common/AppCard';
import { StatusBadge } from '../../components/common/StatusBadge';
import { OfflineBanner } from '../../components/common/OfflineBanner';
import { PermissionModal } from '../../components/common/PermissionModal';
import { COLORS, RADIUS, SPACING, TYPOGRAPHY } from '../../theme/tokens';
import { formatCoordinates, formatDateTime, getInitials } from '../../utils/formatters';

type HomeNavProp = CompositeNavigationProp<
  BottomTabNavigationProp<MainTabParamList, 'Home'>,
  NativeStackNavigationProp<RootStackParamList>
>;

export function HomeScreen() {
  const navigation = useNavigation<HomeNavProp>();
  const { user, isGuest } = useAuth();
  const { activeBooking, history, refreshHistory } = useEmergency();
  const { isConnected, isServerReachable, checkServerHealth } = useNetwork();
  const {
    permissionStatus,
    location,
    loading: locLoading,
    fetchLocation,
    requestPermissionAndFetch,
  } = useLocation();

  const [refreshing, setRefreshing] = useState(false);
  const [showPermissionModal, setShowPermissionModal] = useState(false);

  const hasActiveEmergency =
    Boolean(activeBooking) && !isTerminalBookingStatus(activeBooking!.status);
  const isProviderUser = Boolean(
    user?.role && ['provider', 'driver', 'paramedic', 'admin'].includes(user.role)
  );

  useEffect(() => {
    refreshHistory();
  }, [refreshHistory]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.all([
      checkServerHealth(),
      refreshHistory(),
      permissionStatus === 'granted' ? fetchLocation() : Promise.resolve(),
    ]);
    setRefreshing(false);
  };

  const handleSosTriggered = () => {
    if (hasActiveEmergency && activeBooking) {
      if (activeBooking.provider) {
        navigation.navigate('LiveTracking', { bookingId: activeBooking.id });
      } else {
        navigation.navigate('SearchingAmbulance', {
          bookingId: activeBooking.id,
          emergencyType: activeBooking.emergencyType,
        });
      }
      return;
    }
    navigation.navigate('SosActivation');
  };

  const handleLocationAction = () => {
    if (permissionStatus === 'granted') {
      fetchLocation();
    } else {
      setShowPermissionModal(true);
    }
  };

  const displayName = user?.name?.split(' ')[0] || (isGuest ? 'Guest' : 'User');
  const recentBooking = history[0];

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <OfflineBanner />
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={[COLORS.primary]}
          />
        }
      >
        {/* Top Greeting & Status */}
        <View style={styles.topBar}>
          <View style={styles.greetingCol}>
            <Text style={styles.greeting}>Hello, {displayName}</Text>
            <View style={styles.statusRow}>
              <StatusBadge
                label={
                  !isConnected
                    ? 'Offline'
                    : isServerReachable
                    ? 'Connected'
                    : 'Server Offline'
                }
                tone={!isConnected ? 'warning' : isServerReachable ? 'success' : 'warning'}
                dot
              />
              <View style={styles.statusSpacer} />
              <StatusBadge
                label={permissionStatus === 'granted' ? 'GPS Ready' : 'GPS Off'}
                tone={permissionStatus === 'granted' ? 'info' : 'neutral'}
                dot
              />
            </View>
          </View>

          <Pressable
            onPress={() => navigation.navigate('Profile')}
            accessibilityLabel="Open profile"
            style={styles.avatar}
          >
            <Text style={styles.avatarText}>{getInitials(user?.name || 'Guest')}</Text>
          </Pressable>
        </View>

        {APP_CONFIG.useDevMocks ? (
          <View style={styles.devMockBanner}>
            <Ionicons name="flask" size={16} color={COLORS.infoText} />
            <Text style={styles.devMockText}>
              DEV MOCK MODE enabled for ambulance dispatch simulation
            </Text>
          </View>
        ) : null}

        {/* Active Emergency Banner if in progress */}
        {hasActiveEmergency && activeBooking ? (
          <Pressable
            onPress={() =>
              activeBooking.provider
                ? navigation.navigate('LiveTracking', { bookingId: activeBooking.id })
                : navigation.navigate('SearchingAmbulance', {
                    bookingId: activeBooking.id,
                    emergencyType: activeBooking.emergencyType,
                  })
            }
            style={styles.activeBanner}
          >
            <View style={styles.activeLeft}>
              <Ionicons name="radio" size={22} color={COLORS.textInverse} />
              <View style={styles.activeTextCol}>
                <Text style={styles.activeTitle}>Active Emergency in Progress</Text>
                <Text style={styles.activeSub}>
                  {getEmergencyTypeLabel(activeBooking.emergencyType)} •{' '}
                  {getBookingStatusLabel(activeBooking.status)}
                </Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={20} color={COLORS.textInverse} />
          </Pressable>
        ) : null}

        {/* Provider / Ambulance Dispatch Banner for provider & crew accounts */}
        {isProviderUser ? (
          <Pressable
            onPress={() => navigation.navigate('Dispatch')}
            style={styles.providerBanner}
          >
            <View style={styles.activeLeft}>
              <Ionicons name="medkit" size={22} color={COLORS.textInverse} />
              <View style={styles.activeTextCol}>
                <Text style={styles.activeTitle}>Ambulance Dispatch Console</Text>
                <Text style={styles.activeSub}>
                  View incoming SOS offers, update trip status & share live ambulance GPS
                </Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={20} color={COLORS.textInverse} />
          </Pressable>
        ) : null}

        {/* Primary Focal Point: SOS Hold Button */}
        <AppCard style={styles.sosCard}>
          <SosHoldButton
            onTrigger={handleSosTriggered}
            hasActiveEmergency={hasActiveEmergency}
          />
        </AppCard>

        {/* Quick Actions Grid */}
        <View style={styles.quickGrid}>
          <QuickActionTile
            icon="car-sport"
            label="Find an Ambulance"
            color={COLORS.primary}
            onPress={() => navigation.navigate('SosActivation')}
          />
          <QuickActionTile
            icon="people"
            label="Emergency Contacts"
            color={COLORS.secondary}
            onPress={() => navigation.navigate('EmergencyContacts')}
          />
          <QuickActionTile
            icon="medical"
            label="My Medical ID"
            color={COLORS.success}
            onPress={() => navigation.navigate('MedicalId')}
          />
          <QuickActionTile
            icon="pulse"
            label="Active Emergency"
            color={COLORS.warning}
            badge={hasActiveEmergency ? 'LIVE' : undefined}
            onPress={() => {
              if (hasActiveEmergency && activeBooking) {
                if (activeBooking.provider) {
                  navigation.navigate('AmbulanceConfirmed', { bookingId: activeBooking.id });
                } else {
                  navigation.navigate('SearchingAmbulance', {
                    bookingId: activeBooking.id,
                    emergencyType: activeBooking.emergencyType,
                  });
                }
              } else {
                navigation.navigate('Emergencies');
              }
            }}
          />
        </View>

        {/* Current Location Preview */}
        <AppCard style={styles.sectionCard}>
          <View style={styles.cardHeaderRow}>
            <View style={styles.cardHeaderLeft}>
              <Ionicons name="location" size={18} color={COLORS.primary} />
              <Text style={styles.cardTitle}>Current Location</Text>
            </View>
            <Pressable onPress={handleLocationAction} hitSlop={8}>
              <Text style={styles.actionLink}>
                {permissionStatus === 'granted' ? (locLoading ? 'Updating...' : 'Refresh') : 'Enable GPS'}
              </Text>
            </Pressable>
          </View>

          {permissionStatus === 'granted' && location ? (
            <View style={styles.locationBody}>
              <Text style={styles.locationAddress} numberOfLines={2}>
                {location.formattedAddress || 'GPS lock acquired'}
              </Text>
              <Text style={styles.locationCoords}>{formatCoordinates(location)}</Text>
            </View>
          ) : (
            <Text style={styles.locationHint}>
              {permissionStatus === 'granted'
                ? 'Fetching your current GPS coordinates...'
                : 'Enable location permission so ambulance responders can find you accurately during an SOS.'}
            </Text>
          )}
        </AppCard>

        {/* Emergency Helpline 112 */}
        <View style={styles.sectionSpacing}>
          <HelplineBar />
        </View>

        {/* Recent Emergency History */}
        <AppCard style={styles.sectionCard}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.cardTitle}>Recent Emergency</Text>
            <Pressable onPress={() => navigation.navigate('Emergencies')} hitSlop={8}>
              <Text style={styles.actionLink}>View All</Text>
            </Pressable>
          </View>

          {recentBooking ? (
            <Pressable
              onPress={() => navigation.navigate('EmergencyDetail', { bookingId: recentBooking.id })}
              style={styles.recentItem}
            >
              <View style={styles.recentLeft}>
                <Text style={styles.recentTitle}>
                  {getEmergencyTypeLabel(recentBooking.emergencyType)}
                </Text>
                <Text style={styles.recentSub}>{formatDateTime(recentBooking.createdAt)}</Text>
              </View>
              <StatusBadge
                label={getBookingStatusLabel(recentBooking.status)}
                tone={
                  recentBooking.status === 'COMPLETED'
                    ? 'success'
                    : recentBooking.status === 'CANCELLED'
                    ? 'neutral'
                    : 'danger'
                }
              />
            </Pressable>
          ) : (
            <Text style={styles.emptyRecent}>
              No previous SOS requests recorded on this account.
            </Text>
          )}
        </AppCard>
      </ScrollView>

      <PermissionModal
        visible={showPermissionModal}
        title="Enable GPS Location"
        explanation="AyuRaksha SOS needs your device location to pinpoint your pickup address and guide ambulance responders."
        privacyNote="Your live GPS is never streamed continuously in the background. It is only shared during an active, consented SOS request."
        onAllow={async () => {
          setShowPermissionModal(false);
          await requestPermissionAndFetch();
        }}
        onCancel={() => setShowPermissionModal(false)}
      />
    </SafeAreaView>
  );
}

function QuickActionTile({
  icon,
  label,
  color,
  badge,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  color: string;
  badge?: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.tile, pressed && styles.tilePressed]}
    >
      <View style={styles.tileTop}>
        <View style={[styles.tileIcon, { backgroundColor: `${color}15` }]}>
          <Ionicons name={icon} size={22} color={color} />
        </View>
        {badge ? (
          <View style={styles.livePill}>
            <Text style={styles.livePillText}>{badge}</Text>
          </View>
        ) : null}
      </View>
      <Text style={styles.tileLabel}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  scroll: {
    padding: SPACING.lg,
    paddingBottom: SPACING.xxxl,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.lg,
  },
  greetingCol: { flex: 1 },
  greeting: {
    ...TYPOGRAPHY.h1,
    color: COLORS.secondary,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: SPACING.xs + 2,
  },
  statusSpacer: { width: SPACING.sm },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: COLORS.secondary,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: SPACING.md,
  },
  avatarText: {
    ...TYPOGRAPHY.bodySemibold,
    color: COLORS.textInverse,
  },
  devMockBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.infoLight,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.md,
    marginBottom: SPACING.md,
  },
  devMockText: {
    ...TYPOGRAPHY.captionSemibold,
    color: COLORS.infoText,
    marginLeft: SPACING.sm,
    flex: 1,
  },
  activeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    marginBottom: SPACING.lg,
  },
  providerBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.secondary,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    marginBottom: SPACING.lg,
  },
  activeLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  activeTextCol: {
    marginLeft: SPACING.md,
    flex: 1,
  },
  activeTitle: {
    ...TYPOGRAPHY.bodySemibold,
    color: COLORS.textInverse,
  },
  activeSub: {
    ...TYPOGRAPHY.caption,
    color: '#FEE2E2',
    marginTop: 2,
  },
  sosCard: {
    alignItems: 'center',
    marginBottom: SPACING.lg,
    paddingVertical: SPACING.xl,
  },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: SPACING.md,
    marginBottom: SPACING.lg,
  },
  tile: {
    width: '48%',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    minHeight: 108,
    justifyContent: 'space-between',
  },
  tilePressed: {
    backgroundColor: COLORS.surfaceSubtle,
  },
  tileTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  tileIcon: {
    width: 42,
    height: 42,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  livePill: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADIUS.full,
  },
  livePillText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.textInverse,
  },
  tileLabel: {
    ...TYPOGRAPHY.bodySemibold,
    color: COLORS.textPrimary,
    marginTop: SPACING.md,
  },
  sectionCard: {
    marginBottom: SPACING.lg,
  },
  sectionSpacing: {
    marginBottom: SPACING.lg,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.sm,
  },
  cardHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  cardTitle: {
    ...TYPOGRAPHY.h3,
    color: COLORS.secondary,
    marginLeft: 6,
  },
  actionLink: {
    ...TYPOGRAPHY.captionSemibold,
    color: COLORS.primary,
  },
  locationBody: {
    marginTop: SPACING.xs,
  },
  locationAddress: {
    ...TYPOGRAPHY.bodyMedium,
    color: COLORS.textPrimary,
  },
  locationCoords: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  locationHint: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    marginTop: SPACING.xs,
  },
  recentItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: SPACING.xs,
  },
  recentLeft: {
    flex: 1,
    marginRight: SPACING.sm,
  },
  recentTitle: {
    ...TYPOGRAPHY.bodySemibold,
    color: COLORS.textPrimary,
  },
  recentSub: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  emptyRecent: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textMuted,
    marginTop: SPACING.xs,
  },
});
