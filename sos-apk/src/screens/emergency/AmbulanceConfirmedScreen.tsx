import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeMapView } from '../../components/emergency/SafeMapView';
import { Ionicons } from '@expo/vector-icons';
import { RootStackParamList } from '../../types';
import { useEmergency } from '../../context/EmergencyContext';
import { getBookingStatusLabel, getEmergencyTypeLabel, isTerminalBookingStatus } from '../../constants/emergency';
import { ScreenHeader } from '../../components/navigation/ScreenHeader';
import { AppCard } from '../../components/common/AppCard';
import { AppButton } from '../../components/common/AppButton';
import { StatusBadge } from '../../components/common/StatusBadge';
import { BookingTimeline } from '../../components/emergency/BookingTimeline';
import { COLORS, RADIUS, SPACING, TYPOGRAPHY } from '../../theme/tokens';
import { dialPhoneNumber } from '../../utils/phone';

type Props = NativeStackScreenProps<RootStackParamList, 'AmbulanceConfirmed'>;

export function AmbulanceConfirmedScreen({ navigation, route }: Props) {
  const { bookingId } = route.params;
  const { activeBooking, history, cancelActiveEmergency } = useEmergency();
  const [cancelling, setCancelling] = useState(false);

  const booking =
    (activeBooking?.id === bookingId ? activeBooking : null) ||
    history.find((b) => b.id === bookingId) ||
    activeBooking;

  if (!booking || !booking.provider) {
    return (
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="Ambulance Status" onBack={() => navigation.navigate('MainTabs')} />
        <View style={styles.emptyWrap}>
          <Text style={styles.emptyText}>
            No confirmed ambulance provider data is available for this booking yet.
          </Text>
          <AppButton
            title="Return to Home"
            onPress={() => navigation.navigate('MainTabs')}
            variant="primary"
          />
        </View>
      </SafeAreaView>
    );
  }

  const { provider } = booking;
  const isTerminal = isTerminalBookingStatus(booking.status);
  const mapTarget = booking.pickupLocation || provider.currentLocation;

  const handleCancel = () => {
    Alert.alert(
      'Cancel Confirmed Ambulance?',
      'An ambulance has already been assigned to your request. Only cancel if emergency help is no longer required.',
      [
        { text: 'Keep Ambulance', style: 'cancel' },
        {
          text: 'Cancel Request',
          style: 'destructive',
          onPress: async () => {
            setCancelling(true);
            try {
              await cancelActiveEmergency('Cancelled after confirmation');
              navigation.navigate('MainTabs');
            } finally {
              setCancelling(false);
            }
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScreenHeader
        title="Ambulance Confirmed"
        subtitle={getEmergencyTypeLabel(booking.emergencyType)}
        onBack={() => navigation.navigate('MainTabs')}
        rightElement={
          booking.isMock ? <StatusBadge label="DEV MOCK" tone="info" /> : undefined
        }
      />

      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Status & ETA Header */}
        <AppCard style={styles.confirmedBanner}>
          <View style={styles.bannerTop}>
            <StatusBadge
              label={getBookingStatusLabel(booking.status)}
              tone={booking.status === 'COMPLETED' ? 'success' : 'danger'}
              dot
            />
            {typeof booking.etaMinutes === 'number' && !isTerminal ? (
              <Text style={styles.etaBadge}>ETA: ~{booking.etaMinutes} min</Text>
            ) : null}
          </View>

          <Text style={styles.providerName}>{provider.name}</Text>
          <View style={styles.metaRow}>
            <StatusBadge label={provider.category} tone="info" />
            <Text style={styles.vehicleNum}>{provider.vehicleNumber}</Text>
          </View>

          {provider.driverName ? (
            <View style={styles.driverRow}>
              <Ionicons name="person-circle" size={20} color={COLORS.secondary} />
              <Text style={styles.driverText}>
                Driver: {provider.driverName}
                {provider.contactAuthorized && provider.driverPhone
                  ? ` • ${provider.driverPhone}`
                  : ''}
              </Text>
            </View>
          ) : null}

          <View style={styles.actionRow}>
            {provider.contactAuthorized && provider.driverPhone ? (
              <AppButton
                title="Call Provider"
                onPress={() => dialPhoneNumber(provider.driverPhone!, provider.name)}
                variant="primary"
                icon="call"
                style={styles.actionBtn}
              />
            ) : null}
            <AppButton
              title="Live Tracking"
              onPress={() => navigation.navigate('LiveTracking', { bookingId: booking.id })}
              variant="secondary"
              icon="navigate"
              style={styles.actionBtn}
            />
          </View>
        </AppCard>

        {/* Live Map Preview */}
        {mapTarget ? (
          <AppCard style={styles.card} padded={false}>
            <View style={styles.mapWrap}>
              <SafeMapView
                pickup={mapTarget}
                pickupTitle={booking.pickupLocation ? 'Pickup Location' : 'Ambulance Location'}
                ambulance={booking.pickupLocation ? provider.currentLocation : undefined}
                ambulanceTitle={provider.name}
                ambulanceDescription={provider.vehicleNumber}
              />
            </View>
          </AppCard>
        ) : booking.manualAddress ? (
          <AppCard style={styles.card}>
            <Text style={styles.sectionTitle}>Pickup Address</Text>
            <Text style={styles.driverText}>{booking.manualAddress}</Text>
          </AppCard>
        ) : null}

        {booking.arrivalVerification?.isVerified ? (
          <AppCard style={styles.card}>
            <StatusBadge label="Arrival Verified on Scene" tone="success" dot />
          </AppCard>
        ) : null}

        {/* Booking Status Timeline */}
        <AppCard style={styles.card}>
          <Text style={styles.sectionTitle}>Response Timeline</Text>
          <BookingTimeline
            currentStatus={booking.status}
            statusTimestamps={booking.statusTimestamps}
          />
        </AppCard>

        {!isTerminal ? (
          <AppButton
            title="Cancel Request"
            onPress={handleCancel}
            loading={cancelling}
            variant="outline"
          />
        ) : (
          <AppButton
            title="Done"
            onPress={() => navigation.navigate('MainTabs')}
            variant="primary"
          />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  scroll: { padding: SPACING.lg, paddingBottom: SPACING.xxxl },
  emptyWrap: {
    flex: 1,
    padding: SPACING.xxl,
    justifyContent: 'center',
    alignItems: 'center',
    gap: SPACING.lg,
  },
  emptyText: {
    ...TYPOGRAPHY.body,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  confirmedBanner: { marginBottom: SPACING.lg },
  bannerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  etaBadge: {
    ...TYPOGRAPHY.h3,
    color: COLORS.primary,
  },
  providerName: {
    ...TYPOGRAPHY.h2,
    color: COLORS.secondary,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    marginTop: SPACING.sm,
  },
  vehicleNum: {
    ...TYPOGRAPHY.bodySemibold,
    color: COLORS.textPrimary,
  },
  driverRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: SPACING.md,
    paddingTop: SPACING.md,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  driverText: {
    ...TYPOGRAPHY.captionSemibold,
    color: COLORS.textSecondary,
    marginLeft: SPACING.sm,
    flex: 1,
  },
  actionRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginTop: SPACING.lg,
  },
  actionBtn: {
    flex: 1,
    paddingHorizontal: SPACING.md,
  },
  card: { marginBottom: SPACING.lg },
  mapWrap: {
    height: 180,
    borderRadius: RADIUS.lg,
    overflow: 'hidden',
  },
  map: { flex: 1 },
  sectionTitle: {
    ...TYPOGRAPHY.h3,
    color: COLORS.secondary,
    marginBottom: SPACING.md,
  },
});
