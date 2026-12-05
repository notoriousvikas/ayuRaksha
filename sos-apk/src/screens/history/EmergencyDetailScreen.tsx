import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../types';
import { useEmergency } from '../../context/EmergencyContext';
import {
  getBookingStatusLabel,
  getEmergencyTypeLabel,
  isTerminalBookingStatus,
} from '../../constants/emergency';
import { ScreenHeader } from '../../components/navigation/ScreenHeader';
import { AppCard } from '../../components/common/AppCard';
import { AppButton } from '../../components/common/AppButton';
import { StatusBadge } from '../../components/common/StatusBadge';
import { BookingTimeline } from '../../components/emergency/BookingTimeline';
import { COLORS, SPACING, TYPOGRAPHY } from '../../theme/tokens';
import { formatCoordinates, formatDateTime } from '../../utils/formatters';

type Props = NativeStackScreenProps<RootStackParamList, 'EmergencyDetail'>;

export function EmergencyDetailScreen({ navigation, route }: Props) {
  const { bookingId } = route.params;
  const { activeBooking, history } = useEmergency();

  const booking =
    history.find((item) => item.id === bookingId) ||
    (activeBooking?.id === bookingId ? activeBooking : null);

  if (!booking) {
    return (
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="Booking Details" onBack={() => navigation.goBack()} />
        <View style={styles.emptyWrap}>
          <Text style={styles.emptyText}>Emergency record could not be found.</Text>
          <AppButton title="Go Back" onPress={() => navigation.goBack()} />
        </View>
      </SafeAreaView>
    );
  }

  const isLive = !isTerminalBookingStatus(booking.status);

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScreenHeader
        title="Emergency Details"
        subtitle={formatDateTime(booking.createdAt)}
        onBack={() => navigation.goBack()}
      />

      <ScrollView contentContainerStyle={styles.scroll}>
        <AppCard style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.category}>{getEmergencyTypeLabel(booking.emergencyType)}</Text>
            <StatusBadge
              label={getBookingStatusLabel(booking.status)}
              tone={
                booking.status === 'COMPLETED'
                  ? 'success'
                  : booking.status === 'CANCELLED' ||
                    booking.status === 'EXPIRED' ||
                    booking.status === 'NO_PROVIDER_AVAILABLE'
                  ? 'neutral'
                  : 'danger'
              }
            />
          </View>

          <DetailRow label="Request ID" value={booking.id} />
          <DetailRow label="Requested At" value={formatDateTime(booking.createdAt)} />
          <DetailRow
            label="Pickup Location"
            value={
              booking.pickupLocation?.formattedAddress ||
              booking.manualAddress ||
              formatCoordinates(booking.pickupLocation)
            }
          />
          {booking.notes ? <DetailRow label="Responder Notes" value={booking.notes} /> : null}
        </AppCard>

        {booking.provider ? (
          <AppCard style={styles.card}>
            <Text style={styles.sectionTitle}>Ambulance Provider</Text>
            <DetailRow label="Provider" value={booking.provider.name} />
            <DetailRow label="Category" value={booking.provider.category} />
            <DetailRow label="Vehicle Number" value={booking.provider.vehicleNumber} />
            {booking.provider.driverName ? (
              <DetailRow label="Driver" value={booking.provider.driverName} />
            ) : null}
          </AppCard>
        ) : null}

        <AppCard style={styles.card}>
          <Text style={styles.sectionTitle}>Status Timeline</Text>
          <BookingTimeline
            currentStatus={booking.status}
            statusTimestamps={booking.statusTimestamps}
          />
        </AppCard>

        {isLive ? (
          <AppButton
            title={booking.provider ? 'Open Live Tracking' : 'View Search Progress'}
            onPress={() =>
              booking.provider
                ? navigation.navigate('LiveTracking', { bookingId: booking.id })
                : navigation.navigate('SearchingAmbulance', {
                    bookingId: booking.id,
                    emergencyType: booking.emergencyType,
                  })
            }
            variant="primary"
          />
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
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
  emptyText: { ...TYPOGRAPHY.body, color: COLORS.textSecondary },
  card: { marginBottom: SPACING.lg },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  category: { ...TYPOGRAPHY.h2, color: COLORS.secondary, flex: 1, marginRight: SPACING.sm },
  sectionTitle: { ...TYPOGRAPHY.h3, color: COLORS.secondary, marginBottom: SPACING.md },
  detailRow: {
    paddingVertical: SPACING.sm,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  detailLabel: { ...TYPOGRAPHY.caption, color: COLORS.textMuted },
  detailValue: { ...TYPOGRAPHY.bodySemibold, color: COLORS.textPrimary, marginTop: 2 },
});
