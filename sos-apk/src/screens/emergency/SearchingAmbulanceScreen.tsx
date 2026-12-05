import React, { useEffect, useState } from 'react';
import { Alert, BackHandler, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { RootStackParamList, SearchPhase } from '../../types';
import { useEmergency } from '../../context/EmergencyContext';
import { APP_CONFIG } from '../../constants/config';
import { getEmergencyTypeLabel } from '../../constants/emergency';
import { ScreenHeader } from '../../components/navigation/ScreenHeader';
import { AppCard } from '../../components/common/AppCard';
import { AppButton } from '../../components/common/AppButton';
import { StatusBadge } from '../../components/common/StatusBadge';
import { HelplineBar } from '../../components/emergency/HelplineBar';
import { COLORS, RADIUS, SPACING, TYPOGRAPHY } from '../../theme/tokens';
import { formatCoordinates } from '../../utils/formatters';
import { callEmergencyHelpline } from '../../utils/phone';

type Props = NativeStackScreenProps<RootStackParamList, 'SearchingAmbulance'>;

export function SearchingAmbulanceScreen({ navigation, route }: Props) {
  const { bookingId, emergencyType } = route.params;
  const {
    activeBooking,
    isSocketConnected,
    cancelActiveEmergency,
    devAdvanceMockStatus,
  } = useEmergency();

  const [phase, setPhase] = useState<SearchPhase>(
    bookingId ? 'SEARCHING' : 'SERVICE_UNAVAILABLE'
  );
  const [cancelling, setCancelling] = useState(false);

  const ringScale = useSharedValue(1);
  const ringOpacity = useSharedValue(0.45);

  useEffect(() => {
    ringScale.value = withRepeat(
      withSequence(
        withTiming(1.5, { duration: 1500, easing: Easing.out(Easing.ease) }),
        withTiming(1, { duration: 0 })
      ),
      -1,
      false
    );
    ringOpacity.value = withRepeat(
      withSequence(
        withTiming(0, { duration: 1500, easing: Easing.out(Easing.ease) }),
        withTiming(0.45, { duration: 0 })
      ),
      -1,
      false
    );
  }, [ringOpacity, ringScale]);

  // Transition cleanly when backend actually confirms provider acceptance
  useEffect(() => {
    if (!activeBooking) return;

    if (
      activeBooking.provider &&
      ['ACCEPTED', 'DISPATCHED', 'ON_THE_WAY', 'ARRIVED', 'PICKED_UP'].includes(
        activeBooking.status
      )
    ) {
      setPhase('CONFIRMED');
      navigation.replace('AmbulanceConfirmed', { bookingId: activeBooking.id });
    } else if (
      activeBooking.status === 'NO_PROVIDER_AVAILABLE' ||
      activeBooking.status === 'EXPIRED'
    ) {
      setPhase('NO_PROVIDER');
    } else if (activeBooking.status === 'PROVIDER_NOTIFIED') {
      setPhase('WAITING_PROVIDER');
    } else if (activeBooking.status === 'SEARCHING') {
      setPhase('REQUEST_SENT');
    } else if (activeBooking.status === 'REQUESTED') {
      const t1 = setTimeout(() => setPhase('REQUEST_SENT'), 1500);
      const t2 = setTimeout(() => setPhase('WAITING_PROVIDER'), 3200);
      return () => {
        clearTimeout(t1);
        clearTimeout(t2);
      };
    }
  }, [activeBooking, navigation]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      handleCancelPrompt();
      return true;
    });
    return () => sub.remove();
  }, [activeBooking]);

  const pulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: ringScale.value }],
    opacity: ringOpacity.value,
  }));

  const handleCancelPrompt = () => {
    if (!activeBooking || phase === 'SERVICE_UNAVAILABLE' || phase === 'NO_PROVIDER') {
      navigation.navigate('MainTabs');
      return;
    }

    Alert.alert(
      'Cancel Emergency Search?',
      'Cancelling will withdraw your active ambulance request. Are you sure?',
      [
        { text: 'Keep Searching', style: 'cancel' },
        {
          text: 'Cancel Request',
          style: 'destructive',
          onPress: async () => {
            setCancelling(true);
            try {
              await cancelActiveEmergency('Cancelled by user while searching');
            } finally {
              setCancelling(false);
              navigation.navigate('MainTabs');
            }
          },
        },
      ]
    );
  };

  const phaseCopy: Record<SearchPhase, { title: string; subtitle: string }> = {
    SEARCHING: {
      title: 'Finding nearby ambulance services...',
      subtitle: 'Scanning verified ambulance partners within your area.',
    },
    REQUEST_SENT: {
      title: 'Emergency request sent',
      subtitle: 'Alerting nearby ambulance providers with your pickup coordinates.',
    },
    WAITING_PROVIDER: {
      title: 'Waiting for provider response...',
      subtitle: activeBooking?.matchedProvidersCount
        ? `${activeBooking.matchedProvidersCount} verified ambulance provider(s) notified. Confirmation appears as soon as one accepts.`
        : 'An ambulance will be confirmed only after a provider accepts your request.',
    },
    NO_PROVIDER: {
      title: 'No ambulance provider available',
      subtitle:
        'No partner ambulance accepted within the current radius. Please call 112 immediately.',
    },
    CONFIRMED: {
      title: 'Ambulance confirmed',
      subtitle: 'Opening dispatch details...',
    },
    SERVICE_UNAVAILABLE: {
      title: 'Dispatch service unavailable',
      subtitle:
        'Live ambulance dispatch (/api/emergency/sos) is not enabled on this server yet. Please call 112 directly for immediate emergency help.',
    },
  };

  const current = phaseCopy[phase];
  const isWaiting = ['SEARCHING', 'REQUEST_SENT', 'WAITING_PROVIDER'].includes(phase);

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScreenHeader
        title="Ambulance Dispatch"
        subtitle={getEmergencyTypeLabel(emergencyType)}
        onBack={handleCancelPrompt}
      />

      <ScrollView contentContainerStyle={styles.scroll}>
        <AppCard style={styles.heroCard}>
          <View style={styles.radarBox}>
            {isWaiting ? <Animated.View style={[styles.radarRing, pulseStyle]} /> : null}
            <View
              style={[
                styles.radarCore,
                phase === 'SERVICE_UNAVAILABLE' || phase === 'NO_PROVIDER'
                  ? styles.radarCoreWarning
                  : null,
              ]}
            >
              <Ionicons
                name={
                  phase === 'SERVICE_UNAVAILABLE' || phase === 'NO_PROVIDER'
                    ? 'alert-circle'
                    : 'radio'
                }
                size={36}
                color={COLORS.textInverse}
              />
            </View>
          </View>

          <Text style={styles.heroTitle}>{current.title}</Text>
          <Text style={styles.heroSub}>{current.subtitle}</Text>

          <View style={styles.badgeRow}>
            <StatusBadge
              label={
                phase === 'SERVICE_UNAVAILABLE'
                  ? 'Dispatch API Offline'
                  : isSocketConnected
                  ? 'Live Updates Active'
                  : 'Connecting Realtime...'
              }
              tone={
                phase === 'SERVICE_UNAVAILABLE'
                  ? 'warning'
                  : isSocketConnected
                  ? 'success'
                  : 'neutral'
              }
              dot
            />
            {activeBooking?.isMock ? (
              <StatusBadge label="DEV MOCK" tone="info" style={styles.mockBadge} />
            ) : null}
          </View>
        </AppCard>

        {/* Pickup & Radius Summary */}
        {activeBooking ? (
          <AppCard style={styles.infoCard}>
            <View style={styles.infoRow}>
              <Ionicons name="location" size={18} color={COLORS.primary} />
              <View style={styles.infoTextCol}>
                <Text style={styles.infoLabel}>Pickup Location</Text>
                <Text style={styles.infoValue}>
                  {activeBooking.pickupLocation?.formattedAddress ||
                    activeBooking.manualAddress ||
                    (activeBooking.pickupLocation
                      ? formatCoordinates(activeBooking.pickupLocation)
                      : 'Manual address pending')}
                </Text>
              </View>
            </View>

            <View style={[styles.infoRow, styles.infoRowBorder]}>
              <Ionicons name="compass" size={18} color={COLORS.secondary} />
              <View style={styles.infoTextCol}>
                <Text style={styles.infoLabel}>Search Radius</Text>
                <Text style={styles.infoValue}>
                  {activeBooking.searchRadiusKm > 0
                    ? `${activeBooking.searchRadiusKm} km around you`
                    : 'Manual address dispatch'}
                </Text>
              </View>
            </View>
          </AppCard>
        ) : null}

        {/* Isolated Dev Mock Simulator Controls (NEVER shown in production) */}
        {APP_CONFIG.useDevMocks && activeBooking?.isMock && isWaiting ? (
          <AppCard style={styles.devCard}>
            <Text style={styles.devTitle}>Development Mock Controls</Text>
            <Text style={styles.devDesc}>
              Only visible because EXPO_PUBLIC_USE_DEV_MOCKS=true. Simulate a provider response:
            </Text>
            <View style={styles.devActions}>
              <AppButton
                title="Simulate Provider Accept"
                onPress={() => devAdvanceMockStatus('ACCEPTED')}
                variant="secondary"
              />
              <AppButton
                title="Simulate No Provider"
                onPress={() => devAdvanceMockStatus('NO_PROVIDER_AVAILABLE')}
                variant="outline"
                style={styles.devSecondaryBtn}
              />
            </View>
          </AppCard>
        ) : null}

        {/* Direct 112 Call CTA */}
        <AppButton
          title={`Call ${APP_CONFIG.emergencyHelpline} Emergency Helpline`}
          onPress={callEmergencyHelpline}
          variant="primary"
          icon="call"
          style={styles.call112Btn}
        />

        <AppButton
          title={
            phase === 'SERVICE_UNAVAILABLE' || phase === 'NO_PROVIDER'
              ? 'Return to Home'
              : 'Cancel Search'
          }
          onPress={handleCancelPrompt}
          loading={cancelling}
          variant="outline"
        />

        <View style={styles.helplineSpacer}>
          <HelplineBar compact />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  scroll: { padding: SPACING.lg, paddingBottom: SPACING.xxxl },
  heroCard: {
    alignItems: 'center',
    paddingVertical: SPACING.xxl,
    marginBottom: SPACING.lg,
  },
  radarBox: {
    width: 120,
    height: 120,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.lg,
  },
  radarRing: {
    position: 'absolute',
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: COLORS.primary,
  },
  radarCore: {
    width: 78,
    height: 78,
    borderRadius: 39,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radarCoreWarning: {
    backgroundColor: COLORS.warning,
  },
  heroTitle: {
    ...TYPOGRAPHY.h2,
    color: COLORS.secondary,
    textAlign: 'center',
    marginBottom: SPACING.xs,
  },
  heroSub: {
    ...TYPOGRAPHY.body,
    color: COLORS.textSecondary,
    textAlign: 'center',
    paddingHorizontal: SPACING.sm,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: SPACING.lg,
  },
  mockBadge: {
    marginLeft: SPACING.sm,
  },
  infoCard: {
    marginBottom: SPACING.lg,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: SPACING.sm,
  },
  infoRowBorder: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    marginTop: SPACING.xs,
    paddingTop: SPACING.md,
  },
  infoTextCol: {
    marginLeft: SPACING.md,
    flex: 1,
  },
  infoLabel: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textMuted,
  },
  infoValue: {
    ...TYPOGRAPHY.bodySemibold,
    color: COLORS.textPrimary,
    marginTop: 2,
  },
  devCard: {
    marginBottom: SPACING.lg,
    backgroundColor: COLORS.infoLight,
    borderColor: '#93C5FD',
  },
  devTitle: {
    ...TYPOGRAPHY.bodySemibold,
    color: COLORS.infoText,
  },
  devDesc: {
    ...TYPOGRAPHY.caption,
    color: COLORS.infoText,
    marginTop: 2,
    marginBottom: SPACING.md,
  },
  devActions: {},
  devSecondaryBtn: { marginTop: SPACING.sm },
  call112Btn: { marginBottom: SPACING.md },
  helplineSpacer: { marginTop: SPACING.lg },
});
