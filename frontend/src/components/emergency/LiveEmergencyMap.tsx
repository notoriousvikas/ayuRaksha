import React, { useEffect, useRef } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { ensureMaplibreWorker } from '../../utils/maplibreWorker';
import { MapPin, Clock } from 'lucide-react';

interface LiveEmergencyMapProps {
  patientCoords?: [number, number] | null; // [lng, lat]
  ambulanceCoords?: [number, number] | null; // [lng, lat]
  patientUpdatedAt?: string | null;
  ambulanceUpdatedAt?: string | null;
  etaText?: string | null; // Only displayed if returned by a real routing service
}

export default function LiveEmergencyMap({
  patientCoords,
  ambulanceCoords,
  patientUpdatedAt,
  ambulanceUpdatedAt,
  etaText = null,
}: LiveEmergencyMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const patientMarkerRef = useRef<maplibregl.Marker | null>(null);
  const ambulanceMarkerRef = useRef<maplibregl.Marker | null>(null);

  const centerCoords: [number, number] | null =
    patientCoords || ambulanceCoords || null;

  useEffect(() => {
    if (!containerRef.current || !centerCoords) return;

    if (!mapRef.current) {
      ensureMaplibreWorker();
      mapRef.current = new maplibregl.Map({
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
        center: centerCoords,
        zoom: 14,
      });
    }

    const map = mapRef.current;

    if (patientCoords) {
      if (!patientMarkerRef.current) {
        patientMarkerRef.current = new maplibregl.Marker({ color: '#dc2626' })
          .setLngLat(patientCoords)
          .setPopup(new maplibregl.Popup().setText('Patient Pickup Location'))
          .addTo(map);
      } else {
        patientMarkerRef.current.setLngLat(patientCoords);
      }
    }

    if (ambulanceCoords) {
      if (!ambulanceMarkerRef.current) {
        ambulanceMarkerRef.current = new maplibregl.Marker({ color: '#0284c7' })
          .setLngLat(ambulanceCoords)
          .setPopup(new maplibregl.Popup().setText('Assigned Ambulance'))
          .addTo(map);
      } else {
        ambulanceMarkerRef.current.setLngLat(ambulanceCoords);
      }
    }

    if (patientCoords && ambulanceCoords) {
      const bounds = new maplibregl.LngLatBounds();
      bounds.extend(patientCoords);
      bounds.extend(ambulanceCoords);
      map.fitBounds(bounds, { padding: 60, maxZoom: 15 });
    } else if (centerCoords) {
      map.setCenter(centerCoords);
    }
  }, [patientCoords, ambulanceCoords, centerCoords]);

  useEffect(() => {
    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        patientMarkerRef.current = null;
        ambulanceMarkerRef.current = null;
      }
    };
  }, []);

  if (!centerCoords) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center space-y-2">
        <MapPin className="w-8 h-8 text-slate-400 mx-auto" />
        <p className="text-sm font-semibold text-slate-700">No GPS coordinates available</p>
        <p className="text-xs text-slate-500">
          This SOS was submitted using a manual address. Live map tracking activates once GPS coordinates are shared.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div
        ref={containerRef}
        className="w-full h-72 rounded-2xl overflow-hidden border border-slate-200 shadow-inner"
      />
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 px-1">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <span className="w-2.5 h-2.5 rounded-full bg-red-600" />
            Patient
            {patientUpdatedAt && (
              <span className="text-slate-400 font-normal">
                ({new Date(patientUpdatedAt).toLocaleTimeString()})
              </span>
            )}
          </span>
          {ambulanceCoords && (
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <span className="w-2.5 h-2.5 rounded-full bg-sky-600" />
              Ambulance
              {ambulanceUpdatedAt && (
                <span className="text-slate-400 font-normal">
                  ({new Date(ambulanceUpdatedAt).toLocaleTimeString()})
                </span>
              )}
            </span>
          )}
        </div>
        <div className="inline-flex items-center gap-1 text-slate-500">
          <Clock className="w-3.5 h-3.5" />
          <span>{etaText ? `ETA: ${etaText}` : 'ETA unavailable (routing service not configured)'}</span>
        </div>
      </div>
    </div>
  );
}
