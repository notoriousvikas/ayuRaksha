import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeMapView } from '../../components/emergency/SafeMapView';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { EmergencyType, RootStackParamList } from '../../types';
import { EMERGENCY_TYPES } from '../../constants/emergency';
import { useLocation } from '../../hooks/useLocation';
import { useAuth } from '../../context/AuthContext';
import { useEmergency } from '../../context/EmergencyContext';
import { EmergencyServiceUnavailableError } from '../../services/emergency.service';
import { ScreenHeader } from '../../components/navigation/ScreenHeader';
import { AppButton } from '../../components/common/AppButton';
import { AppCard } from '../../components/common/AppCard';
import { PermissionModal } from '../../components/common/PermissionModal';
import { HelplineBar } from '../../components/emergency/HelplineBar';
import { COLORS, RADIUS, SPACING, TYPOGRAPHY } from '../../theme/tokens';
import { formatCoordinates, sanitizeErrorMessage } from '../../utils/formatters';
import { callEmergencyHelpline } from '../../utils/phone';

type Props = NativeStackScreenProps<RootStackParamList, 'SosActivation'>;

export function SosActivationScreen({ navigation, route }: Props) {
  const { user, isGuest, logout } = useAuth();
  const { createSosRequest } = useEmergency();
  const {
    permissionStatus,
    location,
    loading: locLoading,
    error: locError,
    fetchLocation,
    requestPermissionAndFetch,
  } = useLocation();

  const [selectedType, setSelectedType] = useState<EmergencyType>(
    route.params?.initialType || 'ROAD_ACCIDENT'
  );
  const [manualAddress, setManualAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showPermissionModal, setShowPermissionModal] = useState(false);
  const idempotencyKeyRef = useRef<string>(
    `apk-sos-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
  );

  const pulse = useSharedValue(1);

  useEffect(() => {
    pulse.value = withRepeat(
      withSequence(withTiming(1.08, { duration: 700 }), withTiming(1, { duration: 700 })),
      -1,
      false
    );
  }, [pulse]);

  useEffect(() => {
    if (permissionStatus === 'undetermined') {
      setShowPermissionModal(true);
    }
  }, [permissionStatus]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      confirmCancel();
      return true;
    });
    return () => sub.remove();
  }, []);

  const badgeAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }],
  }));

  const confirmCancel = () => {
    Alert.alert(
      'Cancel SOS Request?',
      'No ambulance has been dispatched yet. Are you sure you want to leave SOS activation?',
      [
        { text: 'Stay Here', style: 'cancel' },
        { text: 'Leave', style: 'destructive', onPress: () => navigation.goBack() },
      ]
    );
  };

  const handleDispatchSos = async () => {
    if (isGuest || !user) {
      Alert.alert(
        'MediVault Sign-In Required',
        'Live ambulance dispatch requires an authenticated MediVault account so providers and family contacts can verify your request. Sign in now or call 112 immediately.',
        [
          { text: 'Call 112 Now', onPress: callEmergencyHelpline },
          {
            text: 'Sign In',
            onPress: () => {
              logout().catch(() => {});
            },
          },
          { text: 'Cancel', style: 'cancel' },
        ]
      );
      return;
    }

    const trimmedManual = manualAddress.trim();
    if (!location && trimmedManual.length < 5) {
      if (permissionStatus !== 'granted') {
        Alert.alert(
          'Location or Address Needed',
          'Please enable GPS location or enter your exact pickup address / landmark (at least 5 characters) before requesting an ambulance.'
        );
      } else {
        Alert.alert(
          'Waiting for GPS',
          'Please wait for GPS lock, tap Refresh GPS, or enter a manual pickup address / landmark.'
        );
      }
      return;
    }

    setSubmitting(true);
    try {
      const booking = await createSosRequest({
        emergencyType: selectedType,
        pickupLocation: location,
        manualAddress: trimmedManual || undefined,
        notes: notes.trim() || undefined,
        idempotencyKey: idempotencyKeyRef.current,
      });
      navigation.replace('SearchingAmbulance', {
        bookingId: booking.id,
        emergencyType: booking.emergencyType,
        notes: booking.notes,
      });
    } catch (err) {
      if (err instanceof EmergencyServiceUnavailableError) {
        navigation.replace('SearchingAmbulance', {
          emergencyType: selectedType,
          notes: notes.trim() || undefined,
        });
      } else {
        Alert.alert(
          'Request Could Not Be Sent',
          sanitizeErrorMessage(err, 'Unable to send SOS request. Please call 112 immediately.')
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScreenHeader
        title="Activate SOS"
        subtitle="Confirm location & emergency type"
        onBack={confirmCancel}
      />

      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        {/* Activation Alert Banner */}
        <View style={styles.activationBanner}>
          <Animated.View style={[styles.activationIcon, badgeAnimStyle]}>
            <Ionicons name="alert-circle" size={26} color={COLORS.textInverse} />
          </Animated.View>
          <View style={styles.activationTextCol}>
            <Text style={styles.activationTitle}>Emergency Mode Ready</Text>
            <Text style={styles.activationSub}>
              An ambulance is only dispatched after you confirm below and a provider accepts.
            </Text>
          </View>
        </View>

        {/* GPS Location + Map Preview */}
        <AppCard style={styles.card}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Pickup Location</Text>
            <Pressable
              onPress={() =>
                permissionStatus === 'granted' ? fetchLocation() : setShowPermissionModal(true)
              }
            >
              <Text style={styles.refreshLink}>
                {permissionStatus === 'granted' ? 'Refresh GPS' : 'Allow GPS'}
              </Text>
            </Pressable>
          </View>

          {locLoading ? (
            <View style={styles.mapPlaceholder}>
              <ActivityIndicator color={COLORS.primary} />
              <Text style={styles.placeholderText}>Acquiring accurate GPS lock...</Text>
            </View>
          ) : location ? (
            <>
              <View style={styles.mapWrap}>
                <SafeMapView pickup={location} pickupTitle="Pickup Location" />
              </View>
              <Text style={styles.addressText}>
                {location.formattedAddress || 'Current GPS coordinates'}
              </Text>
              <Text style={styles.coordsText}>
                Coordinates: {formatCoordinates(location)}
              </Text>
            </>
          ) : (
            <View style={styles.mapPlaceholder}>
              <Ionicons name="location-outline" size={28} color={COLORS.textMuted} />
              <Text style={styles.placeholderText}>
                {locError || 'Location permission is required to preview your pickup map.'}
              </Text>
              <AppButton
                title="Enable GPS Location"
                onPress={() => setShowPermissionModal(true)}
                variant="outline"
                fullWidth={false}
                style={styles.enableBtn}
              />
            </View>
          )}

          <Text style={styles.manualLabel}>
            {location
              ? 'Landmark / Floor / Apartment (Optional)'
              : 'Pickup Street Address / Landmark (Required without GPS)'}
          </Text>
          <TextInput
            value={manualAddress}
            onChangeText={setManualAddress}
            placeholder="e.g., Gate 2, Sector 18 Metro, Noida"
            placeholderTextColor={COLORS.textMuted}
            style={styles.manualInput}
          />
        </AppCard>

        {/* Emergency Type Selection */}
        <AppCard style={styles.card}>
          <Text style={styles.sectionTitle}>Select Emergency Type</Text>
          <View style={styles.typeList}>
            {EMERGENCY_TYPES.map((item) => {
              const selected = selectedType === item.id;
              return (
                <Pressable
                  key={item.id}
                  onPress={() => setSelectedType(item.id)}
                  style={[styles.typeRow, selected && styles.typeRowSelected]}
                >
                  <View
                    style={[
                      styles.typeIcon,
                      selected ? styles.typeIconSelected : styles.typeIconIdle,
                    ]}
                  >
                    <Ionicons
                      name={item.icon as keyof typeof Ionicons.glyphMap}
                      size={20}
                      color={selected ? COLORS.textInverse : COLORS.secondary}
                    />
                  </View>
                  <View style={styles.typeInfo}>
                    <Text style={[styles.typeLabel, selected && styles.typeLabelSelected]}>
                      {item.label}
                    </Text>
                    <Text style={styles.typeDesc}>{item.description}</Text>
                  </View>
                  <Ionicons
                    name={selected ? 'radio-button-on' : 'radio-button-off'}
                    size={22}
                    color={selected ? COLORS.primary : COLORS.borderStrong}
                  />
                </Pressable>
              );
            })}
          </View>
        </AppCard>

        {/* Optional Responder Note */}
        <AppCard style={styles.card}>
          <Text style={styles.sectionTitle}>Notes for Responders (Optional)</Text>
          <TextInput
            value={notes}
            onChangeText={setNotes}
            placeholder="e.g., Floor number, landmark, patient conscious..."
            placeholderTextColor={COLORS.textMuted}
            multiline
            numberOfLines={3}
            style={styles.notesInput}
          />
        </AppCard>

        {/* Actions */}
        <AppButton
          title="Confirm & Request Ambulance"
          onPress={handleDispatchSos}
          loading={submitting}
          variant="primary"
          icon="send"
        />

        <AppButton
          title="Cancel SOS"
          onPress={confirmCancel}
          variant="outline"
          style={styles.cancelBtn}
        />

        <View style={styles.helplineWrap}>
          <HelplineBar compact />
        </View>
      </ScrollView>

      <PermissionModal
        visible={showPermissionModal}
        title="Location Needed for SOS"
        explanation="To dispatch an ambulance to your exact location, AyuRaksha SOS needs access to your device GPS."
        privacyNote="Location is transmitted only for this emergency request and stops automatically when completed or cancelled."
        onAllow={async () => {
          setShowPermissionModal(false);
          await requestPermissionAndFetch();
        }}
        onCancel={() => setShowPermissionModal(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  scroll: { padding: SPACING.lg, paddingBottom: SPACING.xxxl },
  activationBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    marginBottom: SPACING.lg,
  },
  activationIcon: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: COLORS.primaryDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activationTextCol: {
    flex: 1,
    marginLeft: SPACING.md,
  },
  activationTitle: {
    ...TYPOGRAPHY.h3,
    color: COLORS.textInverse,
  },
  activationSub: {
    ...TYPOGRAPHY.caption,
    color: '#FEE2E2',
    marginTop: 2,
  },
  card: { marginBottom: SPACING.lg },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  sectionTitle: {
    ...TYPOGRAPHY.h3,
    color: COLORS.secondary,
    marginBottom: SPACING.sm,
  },
  refreshLink: {
    ...TYPOGRAPHY.captionSemibold,
    color: COLORS.primary,
  },
  mapWrap: {
    height: 165,
    borderRadius: RADIUS.md,
    overflow: 'hidden',
    marginBottom: SPACING.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  map: { flex: 1 },
  mapPlaceholder: {
    height: 150,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.lg,
  },
  placeholderText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: SPACING.sm,
  },
  enableBtn: { marginTop: SPACING.md, minHeight: 42 },
  addressText: {
    ...TYPOGRAPHY.bodySemibold,
    color: COLORS.textPrimary,
  },
  coordsText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  typeList: {
    gap: SPACING.sm,
  },
  typeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  typeRowSelected: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primarySoft,
  },
  typeIcon: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  typeIconIdle: { backgroundColor: COLORS.surfaceSubtle },
  typeIconSelected: { backgroundColor: COLORS.primary },
  typeInfo: {
    flex: 1,
    marginHorizontal: SPACING.md,
  },
  typeLabel: {
    ...TYPOGRAPHY.bodySemibold,
    color: COLORS.textPrimary,
  },
  typeLabelSelected: {
    color: COLORS.primaryDark,
  },
  typeDesc: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  notesInput: {
    minHeight: 76,
    textAlignVertical: 'top',
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    ...TYPOGRAPHY.body,
    color: COLORS.textPrimary,
  },
  manualLabel: {
    ...TYPOGRAPHY.captionSemibold,
    color: COLORS.textSecondary,
    marginTop: SPACING.md,
    marginBottom: SPACING.xs,
  },
  manualInput: {
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm + 2,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...TYPOGRAPHY.body,
    color: COLORS.textPrimary,
  },
  cancelBtn: { marginTop: SPACING.md },
  helplineWrap: { marginTop: SPACING.lg },
});
