import React, { useEffect } from 'react';
import {
  ActivityIndicator,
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
import { Ionicons } from '@expo/vector-icons';
import { BookingStatus, RootStackParamList } from '../../types';
import { useEmergency } from '../../context/EmergencyContext';
import {
  getBookingStatusLabel,
  getEmergencyTypeLabel,
  isTerminalBookingStatus,
} from '../../constants/emergency';
import { AppCard } from '../../components/common/AppCard';
import { AppButton } from '../../components/common/AppButton';
import { BadgeTone, StatusBadge } from '../../components/common/StatusBadge';
import { OfflineBanner } from '../../components/common/OfflineBanner';
import { HelplineBar } from '../../components/emergency/HelplineBar';
import { COLORS, RADIUS, SPACING, TYPOGRAPHY } from '../../theme/tokens';
import { formatDateTime } from '../../utils/formatters';

function getStatusTone(status: BookingStatus): BadgeTone {
  if (status === 'COMPLETED') return 'success';
  if (status === 'CANCELLED' || status === 'EXPIRED' || status === 'NO_PROVIDER_AVAILABLE') {
    return 'neutral';
  }
  return 'danger';
}

export function EmergencyHistoryScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const {
    activeBooking,
    history,
    historyLoading,
    historyEndpointAvailable,
    refreshHistory,
  } = useEmergency();

  useEffect(() => {
    refreshHistory();
  }, [refreshHistory]);

  const hasActive =
    Boolean(activeBooking) && !isTerminalBookingStatus(activeBooking!.status);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <OfflineBanner />
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={historyLoading}
            onRefresh={refreshHistory}
            colors={[COLORS.primary]}
          />
        }
      >
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.title}>Emergencies</Text>
            <Text style={styles.subtitle}>Active requests & SOS history</Text>
          </View>
          <Pressable
            onPress={() => navigation.navigate('SosActivation')}
            style={styles.sosChip}
          >
            <Ionicons name="alert-circle" size={16} color={COLORS.textInverse} />
            <Text style={styles.sosChipText}>New SOS</Text>
          </Pressable>
        </View>

        {hasActive && activeBooking ? (
          <AppCard style={styles.activeCard}>
            <View style={styles.rowBetween}>
              <StatusBadge label="ACTIVE EMERGENCY" tone="danger" dot />
              <Text style={styles.activeTime}>{formatDateTime(activeBooking.createdAt)}</Text>
            </View>
            <Text style={styles.activeTitle}>
              {getEmergencyTypeLabel(activeBooking.emergencyType)}
            </Text>
            <Text style={styles.activeStatus}>
              Status: {getBookingStatusLabel(activeBooking.status)}
            </Text>
            <AppButton
              title={activeBooking.provider ? 'Open Live Tracking' : 'View Search Status'}
              onPress={() =>
                activeBooking.provider
                  ? navigation.navigate('LiveTracking', { bookingId: activeBooking.id })
                  : navigation.navigate('SearchingAmbulance', {
                      bookingId: activeBooking.id,
                      emergencyType: activeBooking.emergencyType,
                    })
              }
              variant="primary"
              style={styles.activeBtn}
            />
          </AppCard>
        ) : null}

        {!historyEndpointAvailable ? (
          <AppCard style={styles.noticeCard}>
            <Ionicons name="information-circle" size={20} color={COLORS.infoText} />
            <Text style={styles.noticeText}>
              Emergency history API (/api/emergency/history) is not yet deployed on this backend. Requests made in this session appear below when available.
            </Text>
          </AppCard>
        ) : null}

        {historyLoading && history.length === 0 ? (
          <View style={styles.loader}>
            <ActivityIndicator size="large" color={COLORS.primary} />
          </View>
        ) : history.length === 0 ? (
          <AppCard style={styles.emptyCard}>
            <Ionicons name="time-outline" size={38} color={COLORS.textMuted} />
            <Text style={styles.emptyTitle}>No Previous Emergencies</Text>
            <Text style={styles.emptyDesc}>
              Your past SOS requests, ambulance providers, and response timelines will appear here.
            </Text>
          </AppCard>
        ) : (
          history.map((booking) => (
            <Pressable
              key={booking.id}
              onPress={() => navigation.navigate('EmergencyDetail', { bookingId: booking.id })}
            >
              <AppCard style={styles.historyCard}>
                <View style={styles.rowBetween}>
                  <Text style={styles.itemTitle}>
                    {getEmergencyTypeLabel(booking.emergencyType)}
                  </Text>
                  <StatusBadge
                    label={getBookingStatusLabel(booking.status)}
                    tone={getStatusTone(booking.status)}
                  />
                </View>

                <Text style={styles.itemDate}>{formatDateTime(booking.createdAt)}</Text>

                {booking.provider ? (
                  <View style={styles.providerRow}>
                    <Ionicons name="car-sport" size={16} color={COLORS.secondary} />
                    <Text style={styles.providerText}>
                      {booking.provider.name} • {booking.provider.vehicleNumber}
                    </Text>
                  </View>
                ) : null}

                <View style={styles.detailLinkRow}>
                  <Text style={styles.detailLink}>View Booking Details</Text>
                  <Ionicons name="chevron-forward" size={16} color={COLORS.primary} />
                </View>
              </AppCard>
            </Pressable>
          ))
        )}

        <View style={styles.helplineWrap}>
          <HelplineBar compact />
        </View>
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
  title: { ...TYPOGRAPHY.h1, color: COLORS.secondary },
  subtitle: { ...TYPOGRAPHY.caption, color: COLORS.textSecondary, marginTop: 2 },
  sosChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.full,
  },
  sosChipText: {
    ...TYPOGRAPHY.captionSemibold,
    color: COLORS.textInverse,
    marginLeft: 6,
  },
  activeCard: {
    marginBottom: SPACING.lg,
    borderColor: COLORS.primaryLight,
    backgroundColor: COLORS.primarySoft,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  activeTime: { ...TYPOGRAPHY.caption, color: COLORS.textSecondary },
  activeTitle: { ...TYPOGRAPHY.h2, color: COLORS.secondary, marginTop: SPACING.sm },
  activeStatus: { ...TYPOGRAPHY.bodyMedium, color: COLORS.primaryDark, marginTop: 2 },
  activeBtn: { marginTop: SPACING.md },
  noticeCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: COLORS.infoLight,
    borderColor: '#BFDBFE',
    marginBottom: SPACING.lg,
  },
  noticeText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.infoText,
    marginLeft: SPACING.sm,
    flex: 1,
  },
  loader: { paddingVertical: SPACING.xxxl, alignItems: 'center' },
  emptyCard: {
    alignItems: 'center',
    paddingVertical: SPACING.xxl,
    marginBottom: SPACING.lg,
  },
  emptyTitle: { ...TYPOGRAPHY.h3, color: COLORS.secondary, marginTop: SPACING.md },
  emptyDesc: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: SPACING.xs,
    maxWidth: 270,
  },
  historyCard: { marginBottom: SPACING.md },
  itemTitle: { ...TYPOGRAPHY.h3, color: COLORS.secondary, flex: 1, marginRight: SPACING.sm },
  itemDate: { ...TYPOGRAPHY.caption, color: COLORS.textMuted, marginTop: 4 },
  providerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: SPACING.sm,
  },
  providerText: {
    ...TYPOGRAPHY.captionSemibold,
    color: COLORS.textSecondary,
    marginLeft: 6,
  },
  detailLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: SPACING.md,
    paddingTop: SPACING.sm,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  detailLink: { ...TYPOGRAPHY.captionSemibold, color: COLORS.primary, marginRight: 4 },
  helplineWrap: { marginTop: SPACING.sm },
});
