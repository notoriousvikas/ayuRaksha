import React, { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { ensureMaplibreWorker } from '../../utils/maplibreWorker';
import { MapPin, Navigation, RefreshCw } from 'lucide-react';

export interface MapAmbulanceItem {
  _id: string;
  ambulanceCode?: string;
  vehicleNumber: string;
  ambulanceType: string;
  availability: string;
  isActive?: boolean;
  isLocationLive?: boolean;
  location?: {
    type?: string;
    coordinates?: [number, number]; // [lng, lat]
  };
  locationUpdatedAt?: string | null;
  locationAccuracy?: number | null;
  lastSpeed?: number | null;
  assignedDriverId?: {
    _id?: string;
    name?: string;
    phone?: string;
    dutyStatus?: string;
  } | null;
  currentTripId?: {
    tripId?: string;
    status?: string;
    emergencyType?: string;
  } | null;
}

export interface MapMarkerPoint {
  coordinates: [number, number]; // [lng, lat]
  label: string;
  sublabel?: string;
}

interface FleetLiveMapProps {
  ambulances?: MapAmbulanceItem[];
  selectedAmbulanceId?: string | null;
  onSelectAmbulance?: (ambulance: MapAmbulanceItem) => void;
  driverPosition?: [number, number] | null; // [lng, lat]
  driverAccuracy?: number | null;
  driverUpdatedAt?: string | null;
  pickupPoint?: MapMarkerPoint | null;
  hospitalPoint?: MapMarkerPoint | null;
  trailCoordinates?: Array<[number, number]>; // [lng, lat][]
  showRouteBetweenPoints?: boolean;
  heightClass?: string;
  emptyTitle?: string;
  emptyMessage?: string;
}

const STALE_THRESHOLD_MS = 5 * 60 * 1000;

function isFreshTimestamp(ts?: string | null): boolean {
  if (!ts) return false;
  const ms = new Date(ts).getTime();
  return !Number.isNaN(ms) && Date.now() - ms <= STALE_THRESHOLD_MS;
}

function getAmbulanceColor(amb: MapAmbulanceItem): {
  bg: string;
  border: string;
  label: string;
  live: boolean;
} {
  const live = amb.isLocationLive ?? isFreshTimestamp(amb.locationUpdatedAt);
  if (amb.isActive === false || amb.availability === 'OFFLINE' || amb.availability === 'MAINTENANCE') {
    return { bg: '#64748b', border: '#334155', label: 'Offline', live };
  }
  if (amb.availability === 'BUSY' || amb.currentTripId) {
    return { bg: '#ea580c', border: '#9a3412', label: 'Responding / Busy', live };
  }
  if (amb.availability === 'AVAILABLE' && live) {
    return { bg: '#16a34a', border: '#14532d', label: 'Available (Live)', live: true };
  }
  if (amb.availability === 'AVAILABLE') {
    return { bg: '#64748b', border: '#334155', label: 'Last Known (Stale GPS)', live: false };
  }
  return { bg: '#64748b', border: '#334155', label: 'Offline', live: false };
}

function createPinElement(bg: string, border: string, labelText: string, pulse = false) {
  const wrapper = document.createElement('div');
  wrapper.style.display = 'flex';
  wrapper.style.flexDirection = 'column';
  wrapper.style.alignItems = 'center';
  wrapper.style.cursor = 'pointer';

  const badge = document.createElement('div');
  badge.style.background = bg;
  badge.style.border = `2px solid ${border}`;
  badge.style.color = '#ffffff';
  badge.style.fontSize = '11px';
  badge.style.fontWeight = '700';
  badge.style.padding = '3px 8px';
  badge.style.borderRadius = '9999px';
  badge.style.boxShadow = '0 4px 10px rgba(15,23,42,0.28)';
  badge.style.whiteSpace = 'nowrap';
  badge.textContent = labelText;

  const dot = document.createElement('div');
  dot.style.width = '12px';
  dot.style.height = '12px';
  dot.style.borderRadius = '9999px';
  dot.style.background = bg;
  dot.style.border = '2px solid #ffffff';
  dot.style.marginTop = '2px';
  dot.style.boxShadow = pulse
    ? `0 0 0 6px ${bg}44`
    : '0 2px 6px rgba(15,23,42,0.35)';

  wrapper.appendChild(badge);
  wrapper.appendChild(dot);
  return wrapper;
}

export default function FleetLiveMap({
  ambulances = [],
  selectedAmbulanceId = null,
  onSelectAmbulance,
  driverPosition = null,
  driverUpdatedAt = null,
  pickupPoint = null,
  hospitalPoint = null,
  trailCoordinates = [],
  showRouteBetweenPoints = false,
  heightClass = 'h-96',
  emptyTitle = 'No GPS coordinates available yet',
  emptyMessage = 'Live locations appear here automatically once drivers start duty and share GPS.',
}: FleetLiveMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const [mapReady, setMapReady] = useState(false);
  const [routeCoords, setRouteCoords] = useState<Array<[number, number]>>([]);
  const hasFitBoundsRef = useRef(false);

  const validAmbulances = ambulances.filter(
    (a) =>
      Array.isArray(a.location?.coordinates) &&
      a.location!.coordinates!.length === 2 &&
      Number.isFinite(a.location!.coordinates![0]) &&
      Number.isFinite(a.location!.coordinates![1])
  );

  const allPoints: Array<[number, number]> = [];
  if (driverPosition) allPoints.push(driverPosition);
  if (pickupPoint) allPoints.push(pickupPoint.coordinates);
  if (hospitalPoint) allPoints.push(hospitalPoint.coordinates);
  for (const a of validAmbulances) {
    allPoints.push(a.location!.coordinates!);
  }
  for (const pt of trailCoordinates) {
    if (Array.isArray(pt) && pt.length === 2) allPoints.push(pt);
  }

  const initialCenter: [number, number] | null = allPoints[0] || null;

  // Fetch road route via public OSRM when pickup + hospital (or driver + pickup) exist
  useEffect(() => {
    if (!showRouteBetweenPoints) {
      setRouteCoords([]);
      return;
    }

    const waypoints: Array<[number, number]> = [];
    if (driverPosition) waypoints.push(driverPosition);
    if (pickupPoint) waypoints.push(pickupPoint.coordinates);
    if (hospitalPoint) waypoints.push(hospitalPoint.coordinates);

    if (waypoints.length < 2) {
      setRouteCoords([]);
      return;
    }

    let cancelled = false;
    const coordStr = waypoints.map(([lng, lat]) => `${lng},${lat}`).join(';');

    fetch(
      `https://router.project-osrm.org/route/v1/driving/${coordStr}?overview=full&geometries=geojson`
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (cancelled) return;
        const geom = json?.routes?.[0]?.geometry?.coordinates;
        if (Array.isArray(geom) && geom.length >= 2) {
          setRouteCoords(geom);
        } else {
          setRouteCoords(waypoints);
        }
      })
      .catch(() => {
        if (!cancelled) setRouteCoords(waypoints);
      });

    return () => {
      cancelled = true;
    };
  }, [
    showRouteBetweenPoints,
    driverPosition?.[0],
    driverPosition?.[1],
    pickupPoint?.coordinates?.[0],
    pickupPoint?.coordinates?.[1],
    hospitalPoint?.coordinates?.[0],
    hospitalPoint?.coordinates?.[1],
  ]);

  // Initialize MapLibre instance once we have coordinates
  useEffect(() => {
    if (!containerRef.current || !initialCenter || mapRef.current) return;

    ensureMaplibreWorker();
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: {
        version: 8,
        sources: {
          osm: {
            type: 'raster',
            tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
            tileSize: 256,
            attribution: '&copy; OpenStreetMap contributors',
          },
        },
        layers: [
          {
            id: 'osm-tiles',
            type: 'raster',
            source: 'osm',
          },
        ],
      },
      center: initialCenter,
      zoom: 13,
    });

    map.addControl(new maplibregl.NavigationControl(), 'top-right');

    map.on('load', () => {
      setMapReady(true);
    });

    mapRef.current = map;

    return () => {
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      map.remove();
      mapRef.current = null;
      setMapReady(false);
      hasFitBoundsRef.current = false;
    };
  }, [Boolean(initialCenter)]);

  // Update markers & polyline layers whenever data updates
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    // Clear existing markers
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    // Ambulance markers
    for (const amb of validAmbulances) {
      const coords = amb.location!.coordinates!;
      const style = getAmbulanceColor(amb);
      const isSelected = selectedAmbulanceId === amb._id;

      const el = createPinElement(
        style.bg,
        isSelected ? '#0f172a' : style.border,
        amb.vehicleNumber,
        style.live && (amb.availability === 'BUSY' || amb.availability === 'AVAILABLE')
      );

      if (onSelectAmbulance) {
        el.addEventListener('click', () => onSelectAmbulance(amb));
      }

      const driverName = amb.assignedDriverId?.name || 'Unassigned';
      const updatedStr = amb.locationUpdatedAt
        ? new Date(amb.locationUpdatedAt).toLocaleTimeString()
        : 'Never';
      const popupHtml = `
        <div style="font-family:system-ui,sans-serif;min-width:190px;padding:2px">
          <div style="font-weight:700;font-size:13px;color:#0f172a">${amb.vehicleNumber} (${amb.ambulanceType})</div>
          <div style="font-size:11px;color:${style.bg};font-weight:600;margin-top:2px">${style.label}</div>
          <div style="font-size:11px;color:#475569;margin-top:4px">Driver: <b>${driverName}</b></div>
          ${amb.currentTripId?.tripId ? `<div style="font-size:11px;color:#dc2626;margin-top:2px">Trip: ${amb.currentTripId.tripId} (${amb.currentTripId.status})</div>` : ''}
          <div style="font-size:10px;color:#64748b;margin-top:4px">Last GPS: ${updatedStr}</div>
        </div>
      `;

      const marker = new maplibregl.Marker({ element: el, anchor: 'bottom' })
        .setLngLat(coords)
        .setPopup(new maplibregl.Popup({ offset: 18 }).setHTML(popupHtml))
        .addTo(map);

      markersRef.current.push(marker);
    }

    // Driver live GPS marker (Driver Portal mode)
    if (driverPosition) {
      const el = createPinElement('#0284c7', '#075985', 'Your Ambulance', true);
      const marker = new maplibregl.Marker({ element: el, anchor: 'bottom' })
        .setLngLat(driverPosition)
        .setPopup(
          new maplibregl.Popup({ offset: 18 }).setHTML(
            `<div style="font-family:system-ui,sans-serif;font-size:12px">
              <b>Live GPS Position</b><br/>
              Updated: ${driverUpdatedAt ? new Date(driverUpdatedAt).toLocaleTimeString() : 'Live'}
            </div>`
          )
        )
        .addTo(map);
      markersRef.current.push(marker);
    }

    // Pickup marker
    if (pickupPoint) {
      const el = createPinElement('#dc2626', '#7f1d1d', pickupPoint.label || 'Pickup', true);
      const marker = new maplibregl.Marker({ element: el, anchor: 'bottom' })
        .setLngLat(pickupPoint.coordinates)
        .setPopup(
          new maplibregl.Popup({ offset: 18 }).setHTML(
            `<div style="font-family:system-ui,sans-serif;font-size:12px">
              <b>${pickupPoint.label || 'Emergency Pickup'}</b>
              ${pickupPoint.sublabel ? `<div style="color:#475569;margin-top:2px">${pickupPoint.sublabel}</div>` : ''}
            </div>`
          )
        )
        .addTo(map);
      markersRef.current.push(marker);
    }

    // Destination hospital marker
    if (hospitalPoint) {
      const el = createPinElement('#2563eb', '#1e3a8a', hospitalPoint.label || 'Hospital', false);
      const marker = new maplibregl.Marker({ element: el, anchor: 'bottom' })
        .setLngLat(hospitalPoint.coordinates)
        .setPopup(
          new maplibregl.Popup({ offset: 18 }).setHTML(
            `<div style="font-family:system-ui,sans-serif;font-size:12px">
              <b>${hospitalPoint.label || 'Destination Hospital'}</b>
              ${hospitalPoint.sublabel ? `<div style="color:#475569;margin-top:2px">${hospitalPoint.sublabel}</div>` : ''}
            </div>`
          )
        )
        .addTo(map);
      markersRef.current.push(marker);
    }

    // Update route & GPS trail layers once map style is loaded
    if (mapReady) {
      const updateLineLayer = (
        id: string,
        coords: Array<[number, number]>,
        color: string,
        dashed = false
      ) => {
        const geojson = {
          type: 'Feature' as const,
          properties: {},
          geometry: {
            type: 'LineString' as const,
            coordinates: coords.length >= 2 ? coords : [],
          },
        };

        const existingSource = map.getSource(id) as maplibregl.GeoJSONSource | undefined;
        if (existingSource) {
          existingSource.setData(geojson);
        } else {
          map.addSource(id, { type: 'geojson', data: geojson });
          map.addLayer({
            id,
            type: 'line',
            source: id,
            layout: { 'line-join': 'round', 'line-cap': 'round' },
            paint: {
              'line-color': color,
              'line-width': 4,
              'line-opacity': 0.85,
              ...(dashed ? { 'line-dasharray': [2, 2] } : {}),
            },
          });
        }
      };

      updateLineLayer('fleet-route-line', routeCoords, '#2563eb', false);
      updateLineLayer('fleet-trail-line', trailCoordinates, '#dc2626', true);
    }

    // Fit bounds cleanly on initial load or when selected ambulance changes
    if (selectedAmbulanceId) {
      const target = validAmbulances.find((a) => a._id === selectedAmbulanceId);
      if (target?.location?.coordinates) {
        map.flyTo({ center: target.location.coordinates, zoom: 14, duration: 700 });
      }
    } else if (!hasFitBoundsRef.current && allPoints.length > 0) {
      if (allPoints.length === 1) {
        map.setCenter(allPoints[0]);
        map.setZoom(14);
      } else {
        const bounds = new maplibregl.LngLatBounds();
        allPoints.forEach((pt) => bounds.extend(pt));
        map.fitBounds(bounds, { padding: 60, maxZoom: 15 });
      }
      hasFitBoundsRef.current = true;
    }
  }, [
    ambulances,
    selectedAmbulanceId,
    driverPosition?.[0],
    driverPosition?.[1],
    pickupPoint?.coordinates?.[0],
    pickupPoint?.coordinates?.[1],
    hospitalPoint?.coordinates?.[0],
    hospitalPoint?.coordinates?.[1],
    trailCoordinates.length,
    routeCoords.length,
    mapReady,
  ]);

  const handleRecenter = () => {
    const map = mapRef.current;
    if (!map || allPoints.length === 0) return;
    if (allPoints.length === 1) {
      map.flyTo({ center: allPoints[0], zoom: 14 });
    } else {
      const bounds = new maplibregl.LngLatBounds();
      allPoints.forEach((pt) => bounds.extend(pt));
      map.fitBounds(bounds, { padding: 60, maxZoom: 15 });
    }
  };

  if (!initialCenter) {
    return (
      <div
        className={`w-full ${heightClass} rounded-2xl border border-dashed border-slate-300 bg-slate-50 flex flex-col items-center justify-center p-6 text-center`}
      >
        <MapPin className="w-9 h-9 text-slate-400 mb-2" />
        <p className="text-sm font-bold text-slate-700">{emptyTitle}</p>
        <p className="text-xs text-slate-500 max-w-md mt-1">{emptyMessage}</p>
      </div>
    );
  }

  return (
    <div className="relative w-full">
      <div
        ref={containerRef}
        className={`w-full ${heightClass} rounded-2xl overflow-hidden border border-slate-200 shadow-sm`}
      />

      <button
        type="button"
        onClick={handleRecenter}
        title="Recenter map"
        className="absolute bottom-3 right-3 z-10 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/95 hover:bg-white text-slate-700 text-xs font-semibold shadow border border-slate-200"
      >
        <Navigation className="w-3.5 h-3.5 text-slate-600" />
        Recenter
      </button>

      {/* Legend */}
      <div className="mt-2.5 flex flex-wrap items-center gap-4 text-xs text-slate-600 px-1">
        <span className="inline-flex items-center gap-1.5 font-medium">
          <span className="w-2.5 h-2.5 rounded-full bg-green-600" />
          Available (Live)
        </span>
        <span className="inline-flex items-center gap-1.5 font-medium">
          <span className="w-2.5 h-2.5 rounded-full bg-orange-600" />
          Busy / Responding
        </span>
        <span className="inline-flex items-center gap-1.5 font-medium">
          <span className="w-2.5 h-2.5 rounded-full bg-slate-500" />
          Offline / Last Known
        </span>
        {pickupPoint && (
          <span className="inline-flex items-center gap-1.5 font-medium">
            <span className="w-2.5 h-2.5 rounded-full bg-red-600" />
            Emergency Pickup
          </span>
        )}
        {hospitalPoint && (
          <span className="inline-flex items-center gap-1.5 font-medium">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-600" />
            Destination Hospital
          </span>
        )}
      </div>
    </div>
  );
}
