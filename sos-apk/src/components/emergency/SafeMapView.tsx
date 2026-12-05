import React from 'react';
import { Linking, Pressable, StyleSheet, Text, View, ViewStyle } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';
import { Coordinates } from '../../types';
import { COLORS, RADIUS, SPACING, TYPOGRAPHY } from '../../theme/tokens';
import { formatCoordinates } from '../../utils/formatters';

interface SafeMapViewProps {
  pickup: Coordinates;
  pickupTitle?: string;
  pickupDescription?: string;
  ambulance?: Coordinates;
  ambulanceTitle?: string;
  ambulanceDescription?: string;
  routeCoordinates?: Coordinates[];
  interactive?: boolean;
  style?: ViewStyle;
}

class MapErrorBoundary extends React.Component<
  { children: React.ReactNode; fallback: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode; fallback: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

export function SafeMapView({
  pickup,
  pickupTitle = 'Pickup Location',
  pickupDescription,
  ambulance,
  ambulanceTitle = 'Ambulance',
  ambulanceDescription,
  routeCoordinates,
  interactive = false,
  style,
}: SafeMapViewProps) {
  const openExternalMaps = () => {
    const url = `https://www.google.com/maps/search/?api=1&query=${pickup.latitude},${pickup.longitude}`;
    Linking.openURL(url).catch(() => {});
  };

  const fallback = (
    <View style={[styles.fallback, style]}>
      <Ionicons name="map" size={28} color={COLORS.secondary} />
      <Text style={styles.fallbackTitle}>{pickupTitle}</Text>
      <Text style={styles.fallbackCoords}>{formatCoordinates(pickup)}</Text>
      <Pressable onPress={openExternalMaps} style={styles.openBtn}>
        <Ionicons name="open-outline" size={15} color={COLORS.primary} />
        <Text style={styles.openText}>Open in Google Maps</Text>
      </Pressable>
    </View>
  );

  return (
    <MapErrorBoundary fallback={fallback}>
      <MapView
        style={[styles.map, style]}
        initialRegion={{
          latitude: pickup.latitude,
          longitude: pickup.longitude,
          latitudeDelta: ambulance ? 0.03 : 0.008,
          longitudeDelta: ambulance ? 0.03 : 0.008,
        }}
        scrollEnabled={interactive}
        zoomEnabled={interactive}
      >
        <Marker
          coordinate={{ latitude: pickup.latitude, longitude: pickup.longitude }}
          title={pickupTitle}
          description={pickupDescription}
          pinColor={COLORS.primary}
        />

        {ambulance ? (
          <Marker
            coordinate={{ latitude: ambulance.latitude, longitude: ambulance.longitude }}
            title={ambulanceTitle}
            description={ambulanceDescription}
            pinColor={COLORS.secondary}
          />
        ) : null}

        {routeCoordinates && routeCoordinates.length >= 2 ? (
          <Polyline
            coordinates={routeCoordinates.map((c) => ({
              latitude: c.latitude,
              longitude: c.longitude,
            }))}
            strokeColor={COLORS.primary}
            strokeWidth={4}
          />
        ) : null}
      </MapView>
    </MapErrorBoundary>
  );
}

const styles = StyleSheet.create({
  map: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  fallback: {
    flex: 1,
    backgroundColor: COLORS.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.md,
    borderRadius: RADIUS.md,
  },
  fallbackTitle: {
    ...TYPOGRAPHY.captionSemibold,
    color: COLORS.secondary,
    marginTop: SPACING.xs,
  },
  fallbackCoords: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  openBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: SPACING.sm,
    paddingHorizontal: SPACING.md,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  openText: {
    ...TYPOGRAPHY.captionSemibold,
    color: COLORS.primary,
    marginLeft: 5,
  },
});
