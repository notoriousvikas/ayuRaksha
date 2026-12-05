import React, { useEffect, useRef, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import {
  Radio,
  MapPin,
  AlertTriangle,
  ShieldCheck,
  Clock,
  ArrowRight,
  CheckCircle2,
  RefreshCw,
} from 'lucide-react';
import { HotspotItem } from '../../jagruti/HotspotDetailsCard';
import { ensureMaplibreWorker } from '../../../utils/maplibreWorker';

export interface NearbyAdvisoryItem {
  id: string;
  title?: string;
  message?: string;
  approximateAreaName?: string;
  disease?: string;
  severity?: string;
  trend?: string;
  caseCountRange?: string;
  preventiveMeasures?: string[];
  lastUpdatedAt?: string;
  isSampleData?: boolean;
}

interface JagrutiMiniAlertCardProps {
  hotspots: HotspotItem[];
  advisories: NearbyAdvisoryItem[];
  userLocation?: {
    city?: string;
    state?: string;
    address?: string;
    latitude?: number;
    longitude?: number;
  } | null;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  onReportSymptoms?: () => void;
}

const SEVERITY_META: Record<
  string,
  { label: string; badgeClass: string; dotClass: string; color: string }
> = {
  critical: {
    label: 'Critical',
    badgeClass: 'bg-rose-100 text-rose-800 border-rose-300',
    dotClass: 'bg-rose-600 animate-pulse',
    color: '#DC2626',
  },
  high: {
    label: 'High',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
    dotClass: 'bg-rose-500',
    color: '#EF4444',
  },
  moderate: {
    label: 'Moderate',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    dotClass: 'bg-amber-500',
    color: '#F97316',
  },
  low: {
    label: 'Low',
    badgeClass: 'bg-yellow-50 text-yellow-800 border-yellow-200',
    dotClass: 'bg-yellow-500',
    color: '#EAB308',
  },
};

const OSM_MINI_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: 'raster',
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      attribution: '&copy; OSM',
    },
  },
  layers: [
    {
      id: 'osm-tiles',
      type: 'raster',
      source: 'osm',
      minzoom: 0,
      maxzoom: 19,
    },
  ],
};

function formatUpdatedTime(val?: string): string {
  if (!val) return 'Recently updated';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return 'Recently updated';
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function JagrutiMiniAlertCard({
  hotspots,
  advisories,
  userLocation,
  loading = false,
  error = null,
  onRetry,
  onReportSymptoms,
}: JagrutiMiniAlertCardProps) {
  const navigate = useNavigate();
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const hotspotsRef = useRef<HotspotItem[]>(hotspots);
  hotspotsRef.current = hotspots;

  const [selectedHotspotId, setSelectedHotspotId] = useState<string | null>(null);
  const [mapFailed, setMapFailed] = useState(false);
  const [mapReady, setMapReady] = useState(false);

  const areaLabel =
    userLocation?.city ||
    userLocation?.state ||
    userLocation?.address ||
    'Your Region';

  // Pick active alert (either clicked hotspot, or top advisory, or top hotspot)
  const activeHotspot = useMemo(() => {
    if (!hotspots.length) return null;
    if (selectedHotspotId) {
      return hotspots.find((h) => h.id === selectedHotspotId) || hotspots[0];
    }
    return hotspots[0];
  }, [hotspots, selectedHotspotId]);

  const primaryAdvisory = useMemo(() => {
    if (activeHotspot) {
      return {
        id: activeHotspot.id,
        title:
          activeHotspot.severity === 'high' || activeHotspot.severity === 'critical'
            ? 'Health Hotspot Detected'
            : `${activeHotspot.disease || 'Community'} Activity Detected`,
        message: `Aggregated reports of ${(
          activeHotspot.disease || 'seasonal illness'
        ).toLowerCase()} in ${
          activeHotspot.approximateAreaName || activeHotspot.city || areaLabel
        }.`,
        approximateAreaName:
          activeHotspot.approximateAreaName || activeHotspot.city || areaLabel,
        disease: activeHotspot.disease || 'Community Health Signal',
        severity: (activeHotspot.severity || 'moderate').toLowerCase(),
        caseCountRange: activeHotspot.caseCountRange,
        preventiveMeasures: Array.isArray(activeHotspot.preventiveMeasures)
          ? activeHotspot.preventiveMeasures
          : [],
        lastUpdatedAt: activeHotspot.lastUpdatedAt,
        isSampleData: Boolean(activeHotspot.isSampleData),
      };
    }
    if (advisories.length > 0) {
      const adv = advisories[0];
      return {
        id: adv.id,
        title: adv.title || 'Health Hotspot Detected',
        message:
          adv.message ||
          `Elevated ${(adv.disease || 'health').toLowerCase()} reports in ${
            adv.approximateAreaName || areaLabel
          }.`,
        approximateAreaName: adv.approximateAreaName || areaLabel,
        disease: adv.disease || 'Health Advisory',
        severity: (adv.severity || 'moderate').toLowerCase(),
        caseCountRange: adv.caseCountRange,
        preventiveMeasures: Array.isArray(adv.preventiveMeasures)
          ? adv.preventiveMeasures
          : [],
        lastUpdatedAt: adv.lastUpdatedAt,
        isSampleData: Boolean(adv.isSampleData),
      };
    }
    return null;
  }, [activeHotspot, advisories, areaLabel]);

  const hasAlerts = Boolean(primaryAdvisory);

  const mapCenter = useMemo<[number, number]>(() => {
    if (activeHotspot?.centroid?.coordinates?.length === 2) {
      return [
        Number(activeHotspot.centroid.coordinates[0]),
        Number(activeHotspot.centroid.coordinates[1]),
      ];
    }
    if (userLocation?.longitude && userLocation?.latitude) {
      return [Number(userLocation.longitude), Number(userLocation.latitude)];
    }
    return [77.5946, 12.9716];
  }, [activeHotspot, userLocation?.longitude, userLocation?.latitude]);

  const hexGeoJson = useMemo<any>(
    () => ({
      type: 'FeatureCollection',
      features: hotspots
        .filter((h) => h.hexBoundary?.coordinates)
        .map((h) => ({
          type: 'Feature' as const,
          id: h.id,
          properties: {
            id: h.id,
            severity: (h.severity || 'moderate').toLowerCase(),
            disease: h.disease,
          },
          geometry: h.hexBoundary,
        })),
    }),
    [hotspots]
  );

  const centroidGeoJson = useMemo<any>(
    () => ({
      type: 'FeatureCollection',
      features: hotspots
        .filter((h) => h.centroid?.coordinates)
        .map((h) => ({
          type: 'Feature' as const,
          id: h.id,
          properties: {
            id: h.id,
            severity: (h.severity || 'moderate').toLowerCase(),
          },
          geometry: h.centroid,
        })),
    }),
    [hotspots]
  );

  const hexGeoJsonRef = useRef<any>(hexGeoJson);
  hexGeoJsonRef.current = hexGeoJson;
  const centroidGeoJsonRef = useRef<any>(centroidGeoJson);
  centroidGeoJsonRef.current = centroidGeoJson;

  // Initialize compact MapLibre mini-map when hotspots are present
  useEffect(() => {
    if (loading || !mapContainerRef.current || mapRef.current || !hasAlerts || mapFailed) return;

    try {
      ensureMaplibreWorker();
      const map = new maplibregl.Map({
        container: mapContainerRef.current,
        style: OSM_MINI_STYLE,
        center: mapCenter,
        zoom: hotspotsRef.current.length > 0 ? 11 : 9.5,
        attributionControl: false,
      });

      const setupLayers = () => {
        if (!mapRef.current) return;
        map.resize();
        if (!map.getSource('jagruti-mini-hexes')) {
          map.addSource('jagruti-mini-hexes', {
            type: 'geojson',
            data: hexGeoJsonRef.current,
          });
          map.addLayer({
            id: 'jagruti-mini-hex-fill',
            type: 'fill',
            source: 'jagruti-mini-hexes',
            paint: {
              'fill-color': [
                'match',
                ['get', 'severity'],
                'critical',
                '#DC2626',
                'high',
                '#EF4444',
                'moderate',
                '#F97316',
                'low',
                '#EAB308',
                '#94A3B8',
              ],
              'fill-opacity': 0.44,
            },
          });
          map.addLayer({
            id: 'jagruti-mini-hex-line',
            type: 'line',
            source: 'jagruti-mini-hexes',
            paint: {
              'line-color': [
                'match',
                ['get', 'severity'],
                'critical',
                '#991B1B',
                'high',
                '#DC2626',
                'moderate',
                '#EA580C',
                'low',
                '#CA8A04',
                '#64748B',
              ],
              'line-width': 2,
            },
          });
        }

        if (!map.getSource('jagruti-mini-centroids')) {
          map.addSource('jagruti-mini-centroids', {
            type: 'geojson',
            data: centroidGeoJsonRef.current,
          });
          map.addLayer({
            id: 'jagruti-mini-pulse',
            type: 'circle',
            source: 'jagruti-mini-centroids',
            paint: {
              'circle-radius': 18,
              'circle-color': [
                'match',
                ['get', 'severity'],
                'critical',
                '#DC2626',
                'high',
                '#EF4444',
                'moderate',
                '#F97316',
                'low',
                '#EAB308',
                '#3B82F6',
              ],
              'circle-opacity': 0.28,
              'circle-blur': 0.8,
            },
          });
          map.addLayer({
            id: 'jagruti-mini-dot',
            type: 'circle',
            source: 'jagruti-mini-centroids',
            paint: {
              'circle-radius': 6,
              'circle-color': [
                'match',
                ['get', 'severity'],
                'critical',
                '#DC2626',
                'high',
                '#EF4444',
                'moderate',
                '#F97316',
                'low',
                '#EAB308',
                '#2563EB',
              ],
              'circle-stroke-width': 2,
              'circle-stroke-color': '#FFFFFF',
            },
          });
        }

        const handlePick = (e: any) => {
          const pickedId = e?.features?.[0]?.properties?.id;
          if (pickedId) {
            setSelectedHotspotId(pickedId);
          }
        };

        map.on('click', 'jagruti-mini-hex-fill', handlePick);
        map.on('click', 'jagruti-mini-dot', handlePick);
        map.on('mouseenter', 'jagruti-mini-hex-fill', () => {
          map.getCanvas().style.cursor = 'pointer';
        });
        map.on('mouseleave', 'jagruti-mini-hex-fill', () => {
          map.getCanvas().style.cursor = '';
        });

        setMapReady(true);
      };

      mapRef.current = map;
      if (map.isStyleLoaded()) {
        setupLayers();
      } else {
        map.once('style.load', setupLayers);
      }
    } catch {
      setMapFailed(true);
    }

    return () => {
      setMapReady(false);
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, [loading, hasAlerts, mapFailed]); // eslint-disable-line react-hooks/exhaustive-deps

  // Update GeoJSON sources when hotspots update or style finishes loading
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const hexSrc = map.getSource('jagruti-mini-hexes') as maplibregl.GeoJSONSource | undefined;
    if (hexSrc) hexSrc.setData(hexGeoJson);
    const centSrc = map.getSource('jagruti-mini-centroids') as maplibregl.GeoJSONSource | undefined;
    if (centSrc) centSrc.setData(centroidGeoJson);
  }, [mapReady, hexGeoJson, centroidGeoJson]);

  // Keep map centered on active hotspot / user location when data updates
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    map.easeTo({
      center: mapCenter,
      zoom: hotspots.length > 0 ? 11 : 9.5,
      duration: 400,
    });
  }, [mapReady, mapCenter, hotspots.length]);

  const sevMeta =
    SEVERITY_META[primaryAdvisory?.severity || 'moderate'] || SEVERITY_META.moderate;

  return (
    <section className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-5 flex flex-col justify-between h-full">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-teal-50 text-teal-600 border border-teal-100 flex items-center justify-center shrink-0">
            <Radio className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-extrabold text-navy-900 truncate">
              AyuRaksha Jagruti
            </h3>
            <p className="text-[11px] text-slate-500 flex items-center gap-1 truncate">
              <MapPin className="w-3 h-3 text-trust-600 shrink-0" />
              <span className="truncate">Health Alerts &middot; {areaLabel}</span>
            </p>
          </div>
        </div>

        {hasAlerts && (
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase border shrink-0 ${sevMeta.badgeClass}`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${sevMeta.dotClass}`} />
            {sevMeta.label} Risk
          </span>
        )}
      </div>

      {/* Body */}
      {loading ? (
        <div className="flex-1 flex flex-col gap-3 animate-pulse py-2">
          <div className="h-36 rounded-2xl bg-slate-100" />
          <div className="h-4 w-3/4 bg-slate-200 rounded" />
          <div className="h-3 w-full bg-slate-100 rounded" />
        </div>
      ) : error ? (
        <div className="flex-1 rounded-2xl bg-rose-50/50 border border-rose-200 p-5 flex flex-col items-center justify-center text-center gap-2.5">
          <AlertTriangle className="w-7 h-7 text-rose-500" />
          <p className="text-xs font-bold text-navy-900">Unable to load community alerts</p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Retry</span>
            </button>
          )}
        </div>
      ) : !primaryAdvisory ? (
        <div className="flex-1 rounded-2xl bg-slate-50/70 border border-dashed border-slate-200 p-6 flex flex-col items-center justify-center text-center gap-2.5">
          <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <p className="text-sm font-extrabold text-navy-900">
            No Health Alerts Around You
          </p>
          <p className="text-xs text-slate-500 max-w-xs">
            No elevated community health reports detected in {areaLabel}.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            {onReportSymptoms && (
              <button
                type="button"
                onClick={onReportSymptoms}
                className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 transition"
              >
                Report Symptoms
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate('/jagrutiAlerts')}
              className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-trust-600 hover:bg-trust-700 text-white text-xs font-bold transition"
            >
              <span>View Jagruti Alerts</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      ) : (
        <div className="flex-1 flex flex-col justify-between gap-3.5">
          {/* Full-Width Compact Mini-Map */}
          <div className="relative w-full h-36 rounded-2xl overflow-hidden border border-slate-200/80 bg-slate-100 shrink-0">
            {!mapFailed ? (
              <div ref={mapContainerRef} className="w-full h-full" />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-sky-50 via-slate-50 to-teal-50 flex items-center justify-center relative">
                <div
                  className="w-24 h-24 rounded-full opacity-25 animate-pulse-slow"
                  style={{ backgroundColor: sevMeta.color }}
                />
                <div
                  className="absolute w-14 h-14 rounded-full opacity-40"
                  style={{ backgroundColor: sevMeta.color }}
                />
                <MapPin className="absolute w-6 h-6 text-rose-600" />
              </div>
            )}

            {primaryAdvisory.isSampleData && (
              <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-white/95 border border-indigo-200 text-[10px] font-bold text-indigo-700 shadow-xs">
                Sample Data
              </span>
            )}
          </div>

          {/* Clean Readable Summary */}
          <div className="flex-1 flex flex-col justify-between gap-3">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-extrabold text-navy-900 flex items-center gap-1.5 min-w-0">
                  <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
                  <span className="truncate">{primaryAdvisory.disease}</span>
                </h4>
                {primaryAdvisory.caseCountRange && (
                  <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-[11px] font-bold text-slate-700 shrink-0 whitespace-nowrap">
                    {primaryAdvisory.caseCountRange} cases
                  </span>
                )}
              </div>

              <p className="text-xs text-slate-600 leading-relaxed">
                {primaryAdvisory.message}
              </p>

              {primaryAdvisory.preventiveMeasures.length > 0 && (
                <ul className="pt-1 space-y-1">
                  {primaryAdvisory.preventiveMeasures.slice(0, 2).map((item, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-1.5 text-[11px] text-slate-600"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 pt-2.5 border-t border-slate-100 text-[11px]">
              <span className="inline-flex items-center gap-1.5 text-slate-400 whitespace-nowrap">
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span>{formatUpdatedTime(primaryAdvisory.lastUpdatedAt)}</span>
              </span>

              <button
                type="button"
                onClick={() => navigate('/jagrutiAlerts')}
                className="inline-flex items-center gap-1 font-extrabold text-trust-600 hover:text-trust-700 transition whitespace-nowrap shrink-0"
              >
                <span>View Jagruti Alerts</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
