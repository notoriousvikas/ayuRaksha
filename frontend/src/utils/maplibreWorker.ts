import * as maplibregl from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';

let workerConfigured = false;

/**
 * Ensures MapLibre GL resolves its Web Worker asset in both Vite dev and
 * bundled production builds (where import.meta.url points to dist/assets/).
 */
export function ensureMaplibreWorker(): void {
  if (workerConfigured) return;
  try {
    const resolvedUrl =
      typeof window !== 'undefined'
        ? new URL(maplibreWorkerUrl, window.location.origin).href
        : maplibreWorkerUrl;
    maplibregl.setWorkerUrl(resolvedUrl);
    workerConfigured = true;
  } catch (err) {
    console.warn('Could not configure MapLibre worker URL:', err);
  }
}
