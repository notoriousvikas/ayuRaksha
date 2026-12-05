import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeMapView } from '../../components/emergency/SafeMapView';
import { Ionicons } from '@expo/vector-icons';
import { BookingStatus, RootStackParamList } from '../../types';
import { useEmergency } from '../../context/EmergencyContext';
import { APP_CONFIG } from '../../constants/config';
import { getBookingStatusLabel } from '../../constants/emergency';
import { ScreenHeader } from '../../components/navigation/ScreenHeader';
import { AppCard } from '../../components/common/AppCard';
import { AppButton } from '../../components/common/AppButton';
import { StatusBadge } from '../../components/common/StatusBadge';
import { COLORS, RADIUS, SPACING, TYPOGRAPHY } from '../../theme/tokens';
import { callEmergencyHelpline, dialPhoneNumber } from '../../utils/phone';

type Props = NativeStackScreenProps<RootStackParamList, 'LiveTracking'>;

const NEXT_MOCK_STATUS: Partial<Record<BookingStatus, BookingStatus>> = {
  ACCEPTED: 'DISPATCHED',
  DISPATCHED: 'ON_THE_WAY',
  ON_THE_WAY: 'ARRIVED',
  ARRIVED: 'PICKED_UP',
  PICKED_UP: 'COMPLETED',
};

export function LiveTrackingScreen({ navigation, route }: Props) {
  const { bookingId } = route.params;
  const {
    activeBooking,
    history,
    isSocketConnected,
    isSharingLiveLocation,
    devAdvanceMockStatus,
  } = useEmergency();

  const booking =
    (activeBooking?.id === bookingId ? activeBooking : null) ||
    history.find((b) => b.id === bookingId) ||
    activeBooking;

  if (!booking) {
    return (
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="Live Tracking" onBack={() => navigation.goBack()} />
        <View style={styles.emptyWrap}>
          <Text style={styles.emptyText}>No active tracking session found.</Text>
          <AppButton title="Go Back" onPress={() => navigation.goBack()} />
        </View>
      </SafeAreaView>
    );
  }

  const provider = booking.provider;
  const pickup = booking.pickupLocation;
  const ambLoc = provider?.currentLocation;
  const mapFocus = pickup || ambLoc;
  const nextMock = NEXT_MOCK_STATUS[booking.status];

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScreenHeader
        title="Live Ambulance Tracking"
        subtitle={getBookingStatusLabel(booking.status)}
        onBack={() => navigation.goBack()}
        rightElement={
          <StatusBadge
            label={isSocketConnected ? 'Live' : 'Reconnecting'}
            tone={isSocketConnected ? 'success' : 'warning'}
            dot
          />
        }
      />

      {/* Full-width Live Map */}
      <View style={styles.mapContainer}>
        {mapFocus ? (
          <SafeMapView
            pickup={mapFocus}
            pickupTitle={pickup ? 'Your Pickup Location' : provider?.name || 'Ambulance'}
            pickupDescription={pickup?.formattedAddress || booking.manualAddress}
            ambulance={pickup ? ambLoc : undefined}
            ambulanceTitle={provider?.name || 'Ambulance'}
            ambulanceDescription={provider?.vehicleNumber}
            routeCoordinates={booking.routeCoordinates}
            interactive
          />
        ) : (
          <View style={styles.emptyWrap}>
            <Ionicons name="location-outline" size={32} color={COLORS.textMuted} />
            <Text style={styles.emptyText}>
              {booking.manualAddress || 'Manual pickup address — awaiting GPS telemetry.'}
            </Text>
          </View>
        )}

        {/* Floating ETA & Status Pill */}
        <View style={styles.floatingBar}>
          <View style={styles.etaBox}>
            <Text style={styles.etaLabel}>DISPATCH STATUS</Text>
            <Text style={styles.etaValue}>
              {typeof booking.etaMinutes === 'number'
                ? booking.etaMinutes === 0
                  ? 'Arriving now'
                  : `${booking.etaMinutes} mins`
                : booking.arrivalVerification?.isVerified
                ? 'Verified on scene'
                : ambLoc
                ? 'Live GPS active'
                : getBookingStatusLabel(booking.status)}
            </Text>
          </View>
          <StatusBadge
            label={getBookingStatusLabel(booking.status)}
            tone={booking.status === 'COMPLETED' ? 'success' : 'danger'}
          />
        </View>
      </View>

      {/* Bottom Live Panel */}
      <ScrollView style={styles.panel} contentContainerStyle={styles.panelContent}>
        <AppCard style={styles.card}>
          <View style={styles.rowBetween}>
            <View style={styles.flex1}>
              <Text style={styles.providerTitle}>{provider?.name || 'Assigned Ambulance'}</Text>
              <Text style={styles.providerSub}>
                {provider ? `${provider.category} • ${provider.vehicleNumber}` : 'Awaiting details'}
              </Text>
            </View>
            {provider?.contactAuthorized && provider?.driverPhone ? (
              <Pressable
                onPress={() => dialPhoneNumber(provider.driverPhone!, provider.name)}
                style={styles.callCircle}
                accessibilityLabel="Call ambulance driver"
              >
                <Ionicons name="call" size={20} color={COLORS.textInverse} />
              </Pressable>
            ) : null}
          </View>

          <View style={styles.statusPills}>
            <StatusBadge
              label={
                isSharingLiveLocation
                  ? 'Live GPS Sharing Active'
                  : 'GPS Sharing Paused'
              }
              tone={isSharingLiveLocation ? 'success' : 'neutral'}
              dot
            />
            <StatusBadge
              label={
                booking.contactsNotified
                  ? `Emergency Contacts Notified (${booking.notifiedContactCount || 1})`
                  : 'Contacts Not Yet Notified'
              }
              tone={booking.contactsNotified ? 'info' : 'neutral'}
            />
          </View>
        </AppCard>

        {APP_CONFIG.useDevMocks && booking.isMock && nextMock ? (
          <AppCard style={styles.devCard}>
            <Text style={styles.devLabel}>DEV MOCK TIMELINE STEPPER</Text>
            <AppButton
              title={`Advance to ${getBookingStatusLabel(nextMock)}`}
              onPress={() => devAdvanceMockStatus(nextMock)}
              variant="secondary"
            />
          </AppCard>
        ) : null}

        <View style={styles.footerBtns}>
          <AppButton
            title="View Full Timeline"
            onPress={() => navigation.navigate('AmbulanceConfirmed', { bookingId: booking.id })}
            variant="outline"
            style={styles.halfBtn}
          />
          <AppButton
            title="Call 112"
            onPress={callEmergencyHelpline}
            variant="primary"
            icon="call"
            style={styles.halfBtn}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  emptyWrap: {
    flex: 1,
    padding: SPACING.xxl,
    justifyContent: 'center',
    alignItems: 'center',
    gap: SPACING.lg,
  },
  emptyText: { ...TYPOGRAPHY.body, color: COLORS.textSecondary },
  mapContainer: {
    flex: 1.15,
    position: 'relative',
  },
  map: { flex: 1 },
  floatingBar: {
    position: 'absolute',
    top: SPACING.md,
    left: SPACING.lg,
    right: SPACING.lg,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  etaBox: {},
  etaLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.textMuted,
    letterSpacing: 0.6,
  },
  etaValue: {
    ...TYPOGRAPHY.h3,
    color: COLORS.secondary,
  },
  panel: {
    flex: 0.9,
    backgroundColor: COLORS.background,
  },
  panelContent: {
    padding: SPACING.lg,
    paddingBottom: SPACING.xxl,
  },
  card: { marginBottom: SPACING.md },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  flex1: { flex: 1, marginRight: SPACING.md },
  providerTitle: {
    ...TYPOGRAPHY.h3,
    color: COLORS.secondary,
  },
  providerSub: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  callCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusPills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
    marginTop: SPACING.md,
    paddingTop: SPACING.md,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  devCard: {
    marginBottom: SPACING.md,
    backgroundColor: COLORS.infoLight,
    borderColor: '#93C5FD',
  },
  devLabel: {
    ...TYPOGRAPHY.label,
    color: COLORS.infoText,
    marginBottom: SPACING.sm,
  },
  footerBtns: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  halfBtn: {
    flex: 1,
    paddingHorizontal: SPACING.md,
  },
});
