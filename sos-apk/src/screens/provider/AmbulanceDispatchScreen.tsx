import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import {
  FleetAmbulance,
  MedicalHandoffSummary,
  ProviderAssignedEmergency,
  ProviderOrganization,
  ProviderPendingOffer,
  providerService,
} from '../../services/provider.service';
import { socketService } from '../../services/socket.service';
import { locationService } from '../../services/location.service';
import { getBookingStatusLabel, getEmergencyTypeLabel } from '../../constants/emergency';
import { BookingStatus, Coordinates } from '../../types';
import { AppCard } from '../../components/common/AppCard';
import { AppButton } from '../../components/common/AppButton';
import { StatusBadge } from '../../components/common/StatusBadge';
import { OfflineBanner } from '../../components/common/OfflineBanner';
import { COLORS, RADIUS, SPACING, TYPOGRAPHY } from '../../theme/tokens';
import { formatDateTime, sanitizeErrorMessage } from '../../utils/formatters';

const NEXT_STATUS_ACTION: Partial<Record<BookingStatus, { next: BookingStatus; label: string }>> = {
  ACCEPTED: { next: 'DISPATCHED', label: 'Mark Dispatched' },
  DISPATCHED: { next: 'ON_THE_WAY', label: 'Mark On The Way' },
  ON_THE_WAY: { next: 'ARRIVED', label: 'Mark Arrived' },
  ARRIVED: { next: 'PICKED_UP', label: 'Mark Picked Up' },
  PICKED_UP: { next: 'COMPLETED', label: 'Mark Completed' },
};

export function AmbulanceDispatchScreen() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [provider, setProvider] = useState<ProviderOrganization | null>(null);
  const [ambulances, setAmbulances] = useState<FleetAmbulance[]>([]);
  const [pendingOffers, setPendingOffers] = useState<ProviderPendingOffer[]>([]);
  const [assignedEmergencies, setAssignedEmergencies] = useState<ProviderAssignedEmergency[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [trackingAmbulanceId, setTrackingAmbulanceId] = useState<string | null>(null);
  const [handoffData, setHandoffData] = useState<MedicalHandoffSummary | null>(null);

  const stopGpsWatchRef = useRef<(() => void) | null>(null);

  const loadData = useCallback(async () => {
    try {
      const me = await providerService.getMyProvider();
      setProvider(me.provider);
      setAmbulances(me.ambulances);

      if (me.provider?.verificationStatus === 'VERIFIED') {
        const reqs = await providerService.getEmergencyRequests();
        setPendingOffers(reqs.pendingOffers);
        setAssignedEmergencies(reqs.assignedEmergencies);
      } else {
        setPendingOffers([]);
        setAssignedEmergencies([]);
      }
    } catch {
      setProvider(null);
      setAmbulances([]);
      setPendingOffers([]);
      setAssignedEmergencies([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!provider?._id || provider.verificationStatus !== 'VERIFIED') return;
    let disconnectFn: (() => void) | undefined;
    let active = true;

    socketService
      .connectProviderRoom(provider._id, () => {
        loadData();
      })
      .then((cleanup) => {
        if (active) {
          disconnectFn = cleanup;
        } else {
          cleanup();
        }
      })
      .catch(() => {});

    return () => {
      active = false;
      disconnectFn?.();
    };
  }, [provider?._id, provider?.verificationStatus, loadData]);

  useEffect(() => {
    return () => {
      if (stopGpsWatchRef.current) {
        stopGpsWatchRef.current();
        stopGpsWatchRef.current = null;
      }
    };
  }, []);

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const handleToggleProviderLive = async (value: boolean) => {
    try {
      const updated = await providerService.updateAvailability(value);
      setProvider(updated);
    } catch (err) {
      Alert.alert('Update Failed', sanitizeErrorMessage(err));
    }
  };

  const handleToggleAmbulanceStatus = async (amb: FleetAmbulance) => {
    const next = amb.availability === 'AVAILABLE' ? 'OFFLINE' : 'AVAILABLE';
    setBusyId(amb._id);
    try {
      await providerService.updateAmbulanceAvailability(amb._id, next);
      await loadData();
    } catch (err) {
      Alert.alert('Update Failed', sanitizeErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleAmbulanceGps = async (amb: FleetAmbulance) => {
    if (trackingAmbulanceId === amb._id) {
      stopGpsWatchRef.current?.();
      stopGpsWatchRef.current = null;
      setTrackingAmbulanceId(null);
      return;
    }

    const perm = await locationService.requestForegroundPermission();
    if (perm !== 'granted') {
      Alert.alert('GPS Permission Needed', 'Allow location access to broadcast live ambulance GPS.');
      return;
    }

    stopGpsWatchRef.current?.();
    stopGpsWatchRef.current = null;

    try {
      const initial = await locationService.getCurrentLocation();
      await providerService.updateAmbulanceLocation(amb._id, initial);

      const stopWatch = await locationService.startEmergencyForegroundTracking(
        (coords: Coordinates) => {
          providerService.updateAmbulanceLocation(amb._id, coords).catch(() => {});
        }
      );
      stopGpsWatchRef.current = stopWatch;
      setTrackingAmbulanceId(amb._id);
      await loadData();
    } catch (err) {
      Alert.alert('GPS Broadcast Failed', sanitizeErrorMessage(err));
    }
  };

  const handleAcceptOffer = async (offer: ProviderPendingOffer) => {
    setBusyId(offer.emergencyId);
    try {
      await providerService.acceptEmergencyRequest(offer.emergencyId, {
        ambulanceId: offer.suggestedAmbulanceId || undefined,
      });
      await loadData();
    } catch (err) {
      Alert.alert('Accept Failed', sanitizeErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleRejectOffer = async (offer: ProviderPendingOffer) => {
    setBusyId(offer.emergencyId);
    try {
      await providerService.rejectEmergencyRequest(offer.emergencyId, 'Rejected from mobile app');
      await loadData();
    } catch (err) {
      Alert.alert('Reject Failed', sanitizeErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleAdvanceStatus = async (emergencyId: string, nextStatus: BookingStatus) => {
    setBusyId(emergencyId);
    try {
      await providerService.updateEmergencyStatus(emergencyId, nextStatus);
      await loadData();
    } catch (err) {
      Alert.alert('Status Update Failed', sanitizeErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleVerifyArrival = async (emergencyId: string) => {
    setBusyId(emergencyId);
    try {
      const perm = await locationService.requestForegroundPermission();
      const coords = perm === 'granted' ? await locationService.getCurrentLocation() : null;
      await providerService.verifyArrival(emergencyId, coords);
      Alert.alert('Arrival Verified', 'On-scene arrival verified. Medical handoff is now unlocked.');
      await loadData();
    } catch (err) {
      Alert.alert('Arrival Verification Failed', sanitizeErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleOpenHandoff = async (emergencyId: string) => {
    setBusyId(emergencyId);
    try {
      const summary = await providerService.getMedicalHandoff(emergencyId);
      setHandoffData(summary);
    } catch (err) {
      Alert.alert('Medical Handoff Locked', sanitizeErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <OfflineBanner />
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} colors={[COLORS.primary]} />
        }
      >
        <Text style={styles.screenTitle}>Ambulance Dispatch</Text>
        <Text style={styles.screenSub}>
          Signed in as {user?.name} ({user?.role})
        </Text>

        {loading ? (
          <View style={styles.loader}>
            <ActivityIndicator size="large" color={COLORS.primary} />
          </View>
        ) : !provider ? (
          <AppCard style={styles.card}>
            <Ionicons name="business-outline" size={32} color={COLORS.secondary} />
            <Text style={styles.emptyTitle}>No Provider Organization Linked</Text>
            <Text style={styles.emptyDesc}>
              Register and verify your ambulance provider organization on the AyuRaksha Provider Portal to receive live SOS dispatch offers on mobile.
            </Text>
          </AppCard>
        ) : (
          <>
            {/* Organization Status */}
            <AppCard style={styles.card}>
              <View style={styles.rowBetween}>
                <View style={styles.flex1}>
                  <Text style={styles.orgName}>{provider.organizationName}</Text>
                  <Text style={styles.orgId}>{provider.providerId}</Text>
                </View>
                <StatusBadge
                  label={provider.verificationStatus}
                  tone={provider.verificationStatus === 'VERIFIED' ? 'success' : 'warning'}
                  dot
                />
              </View>

              <View style={styles.liveRow}>
                <View style={styles.flex1}>
                  <Text style={styles.liveTitle}>Accepting Emergency SOS</Text>
                  <Text style={styles.liveSub}>
                    {provider.verificationStatus === 'VERIFIED'
                      ? 'Toggle live dispatch availability'
                      : 'Admin verification required before going live'}
                  </Text>
                </View>
                <Switch
                  value={provider.isAvailable}
                  disabled={provider.verificationStatus !== 'VERIFIED'}
                  onValueChange={handleToggleProviderLive}
                  trackColor={{ false: COLORS.borderStrong, true: '#86EFAC' }}
                  thumbColor={provider.isAvailable ? COLORS.success : COLORS.surface}
                />
              </View>
            </AppCard>

            {/* Incoming Pending SOS Offers */}
            <Text style={styles.sectionTitle}>
              Incoming SOS Offers ({pendingOffers.length})
            </Text>
            {pendingOffers.length === 0 ? (
              <AppCard style={styles.card}>
                <Text style={styles.emptyDesc}>No pending emergency offers right now.</Text>
              </AppCard>
            ) : (
              pendingOffers.map((offer) => (
                <AppCard key={offer.emergencyId} style={styles.offerCard}>
                  <View style={styles.rowBetween}>
                    <StatusBadge label={offer.priority} tone="danger" dot />
                    <Text style={styles.metaText}>{formatDateTime(offer.requestedAt)}</Text>
                  </View>
                  <Text style={styles.offerTitle}>
                    {getEmergencyTypeLabel(offer.emergencyType)}
                  </Text>
                  <Text style={styles.metaText}>
                    ID: {offer.emergencyId} • Required: {offer.requiredAmbulanceType}
                    {typeof offer.distanceMeters === 'number'
                      ? ` • ${(offer.distanceMeters / 1000).toFixed(1)} km away`
                      : ''}
                  </Text>
                  {offer.manualAddress ? (
                    <Text style={styles.addressText}>{offer.manualAddress}</Text>
                  ) : null}

                  <View style={styles.btnRow}>
                    <AppButton
                      title="Accept SOS"
                      onPress={() => handleAcceptOffer(offer)}
                      loading={busyId === offer.emergencyId}
                      variant="primary"
                      style={styles.halfBtn}
                    />
                    <AppButton
                      title="Reject"
                      onPress={() => handleRejectOffer(offer)}
                      loading={busyId === offer.emergencyId}
                      variant="outline"
                      style={styles.halfBtn}
                    />
                  </View>
                </AppCard>
              ))
            )}

            {/* Assigned Active Trips */}
            <Text style={styles.sectionTitle}>
              Active Assigned Trips ({assignedEmergencies.length})
            </Text>
            {assignedEmergencies.length === 0 ? (
              <AppCard style={styles.card}>
                <Text style={styles.emptyDesc}>No active ambulance trips assigned.</Text>
              </AppCard>
            ) : (
              assignedEmergencies.map((emg) => {
                const nextAction = NEXT_STATUS_ACTION[emg.status];
                return (
                  <AppCard key={emg.emergencyId} style={styles.card}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.offerTitle}>
                        {getEmergencyTypeLabel(emg.emergencyType)}
                      </Text>
                      <StatusBadge label={getBookingStatusLabel(emg.status)} tone="info" dot />
                    </View>
                    <Text style={styles.metaText}>
                      {emg.emergencyId}
                      {emg.assignedAmbulanceId
                        ? ` • ${emg.assignedAmbulanceId.vehicleNumber}`
                        : ''}
                    </Text>
                    {emg.manualAddress ? (
                      <Text style={styles.addressText}>{emg.manualAddress}</Text>
                    ) : null}

                    <View style={styles.btnCol}>
                      {nextAction ? (
                        <AppButton
                          title={nextAction.label}
                          onPress={() => handleAdvanceStatus(emg.emergencyId, nextAction.next)}
                          loading={busyId === emg.emergencyId}
                          variant="primary"
                        />
                      ) : null}

                      {!emg.arrivalVerification?.isVerified &&
                      ['DISPATCHED', 'ON_THE_WAY', 'ARRIVED'].includes(emg.status) ? (
                        <AppButton
                          title="Verify Arrival (GPS + Staff)"
                          onPress={() => handleVerifyArrival(emg.emergencyId)}
                          loading={busyId === emg.emergencyId}
                          variant="secondary"
                        />
                      ) : null}

                      {emg.arrivalVerification?.isVerified ? (
                        <AppButton
                          title="View Patient Medical Handoff"
                          onPress={() => handleOpenHandoff(emg.emergencyId)}
                          loading={busyId === emg.emergencyId}
                          variant="outline"
                        />
                      ) : null}
                    </View>
                  </AppCard>
                );
              })
            )}

            {/* Fleet Ambulances & Live GPS Broadcast */}
            <Text style={styles.sectionTitle}>
              Fleet Ambulances ({ambulances.length})
            </Text>
            {ambulances.map((amb) => {
              const isTracking = trackingAmbulanceId === amb._id;
              return (
                <AppCard key={amb._id} style={styles.card}>
                  <View style={styles.rowBetween}>
                    <View style={styles.flex1}>
                      <Text style={styles.orgName}>{amb.vehicleNumber}</Text>
                      <Text style={styles.metaText}>
                        {amb.ambulanceType} • {amb.verificationStatus}
                      </Text>
                    </View>
                    <StatusBadge
                      label={amb.availability}
                      tone={
                        amb.availability === 'AVAILABLE'
                          ? 'success'
                          : amb.availability === 'BUSY'
                          ? 'danger'
                          : 'neutral'
                      }
                      dot
                    />
                  </View>

                  <View style={styles.btnRow}>
                    {amb.availability !== 'BUSY' ? (
                      <AppButton
                        title={amb.availability === 'AVAILABLE' ? 'Go Offline' : 'Set Available'}
                        onPress={() => handleToggleAmbulanceStatus(amb)}
                        loading={busyId === amb._id}
                        variant="outline"
                        style={styles.halfBtn}
                      />
                    ) : null}
                    <AppButton
                      title={isTracking ? 'Stop Live GPS' : 'Broadcast GPS'}
                      onPress={() => handleToggleAmbulanceGps(amb)}
                      variant={isTracking ? 'primary' : 'secondary'}
                      icon="navigate"
                      style={styles.halfBtn}
                    />
                  </View>
                </AppCard>
              );
            })}
          </>
        )}
      </ScrollView>

      {/* Medical Handoff Modal */}
      <Modal
        visible={Boolean(handoffData)}
        transparent
        animationType="slide"
        onRequestClose={() => setHandoffData(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.modalTitle}>Patient Medical Handoff</Text>
              <Pressable onPress={() => setHandoffData(null)}>
                <Ionicons name="close" size={24} color={COLORS.secondary} />
              </Pressable>
            </View>
            {handoffData ? (
              <ScrollView style={styles.modalScroll}>
                <Text style={styles.handoffRow}>
                  Patient: {handoffData.patientIdentity?.name || 'Unavailable'}
                </Text>
                <Text style={styles.handoffRow}>
                  Blood Group: {handoffData.patientIdentity?.bloodGroup || 'Unavailable'}
                </Text>
                <Text style={styles.handoffRow}>
                  Allergies:{' '}
                  {handoffData.knownAllergies?.items?.length
                    ? handoffData.knownAllergies.items.join(', ')
                    : 'Unavailable'}
                </Text>
                <Text style={styles.handoffRow}>
                  Conditions:{' '}
                  {handoffData.existingConditions?.items?.length
                    ? handoffData.existingConditions.items.join(', ')
                    : 'Unavailable'}
                </Text>
                {handoffData.existingConditions?.notes ? (
                  <Text style={styles.handoffRow}>
                    Notes: {handoffData.existingConditions.notes}
                  </Text>
                ) : null}
                {handoffData.accessMetadata?.clinicalDisclaimer ? (
                  <Text style={styles.disclaimer}>
                    {handoffData.accessMetadata.clinicalDisclaimer}
                  </Text>
                ) : null}
              </ScrollView>
            ) : null}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  scroll: { padding: SPACING.lg, paddingBottom: SPACING.xxxl },
  screenTitle: { ...TYPOGRAPHY.h1, color: COLORS.secondary },
  screenSub: { ...TYPOGRAPHY.caption, color: COLORS.textSecondary, marginBottom: SPACING.lg },
  loader: { paddingVertical: SPACING.xxxl, alignItems: 'center' },
  card: { marginBottom: SPACING.md },
  offerCard: {
    marginBottom: SPACING.md,
    borderColor: COLORS.primaryLight,
    backgroundColor: COLORS.primarySoft,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  flex1: { flex: 1 },
  orgName: { ...TYPOGRAPHY.h3, color: COLORS.secondary },
  orgId: { ...TYPOGRAPHY.caption, color: COLORS.textMuted },
  liveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: SPACING.md,
    paddingTop: SPACING.md,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  liveTitle: { ...TYPOGRAPHY.bodySemibold, color: COLORS.textPrimary },
  liveSub: { ...TYPOGRAPHY.caption, color: COLORS.textSecondary, marginTop: 2 },
  sectionTitle: {
    ...TYPOGRAPHY.h3,
    color: COLORS.secondary,
    marginTop: SPACING.md,
    marginBottom: SPACING.sm,
  },
  emptyTitle: { ...TYPOGRAPHY.h3, color: COLORS.secondary, marginTop: SPACING.sm },
  emptyDesc: { ...TYPOGRAPHY.caption, color: COLORS.textSecondary, marginTop: 4 },
  offerTitle: { ...TYPOGRAPHY.h3, color: COLORS.secondary, marginTop: SPACING.sm },
  metaText: { ...TYPOGRAPHY.caption, color: COLORS.textSecondary, marginTop: 2 },
  addressText: { ...TYPOGRAPHY.bodyMedium, color: COLORS.textPrimary, marginTop: SPACING.xs },
  btnRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginTop: SPACING.md,
  },
  btnCol: {
    gap: SPACING.sm,
    marginTop: SPACING.md,
  },
  halfBtn: { flex: 1, paddingHorizontal: SPACING.sm },
  modalBackdrop: {
    flex: 1,
    backgroundColor: COLORS.overlay,
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: RADIUS.xxl,
    borderTopRightRadius: RADIUS.xxl,
    padding: SPACING.xxl,
    maxHeight: '75%',
  },
  modalTitle: { ...TYPOGRAPHY.h2, color: COLORS.secondary },
  modalScroll: { marginTop: SPACING.md },
  handoffRow: {
    ...TYPOGRAPHY.body,
    color: COLORS.textPrimary,
    paddingVertical: SPACING.xs + 2,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  disclaimer: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textMuted,
    marginTop: SPACING.md,
  },
});
