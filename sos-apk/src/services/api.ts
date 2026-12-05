import axios, { AxiosError, AxiosHeaders, AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  APP_CONFIG,
  STORAGE_KEYS,
  getActiveApiBaseUrl,
  setRuntimeBackendUrl,
} from '../constants/config';
import { storageService } from './storage.service';

type UnauthorizedListener = () => void;
const unauthorizedListeners = new Set<UnauthorizedListener>();

export function onUnauthorized(listener: UnauthorizedListener): () => void {
  unauthorizedListeners.add(listener);
  return () => {
    unauthorizedListeners.delete(listener);
  };
}

// Hydrate any user-configured backend URL override on startup
AsyncStorage.getItem(STORAGE_KEYS.customApiUrl)
  .then((saved) => {
    if (saved) {
      setRuntimeBackendUrl(saved);
    }
  })
  .catch(() => {});

export const apiClient = axios.create({
  baseURL: APP_CONFIG.apiBaseUrl,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

apiClient.interceptors.request.use(
  async (config: InternalAxiosRequestConfig) => {
    // Always pick up the active backend URL (supports runtime LAN IP / tunnel overrides)
    config.baseURL = getActiveApiBaseUrl();

    const token = await storageService.getToken();
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

async function tryFetchFallback(config: InternalAxiosRequestConfig): Promise<AxiosResponse> {
  const base = (config.baseURL || getActiveApiBaseUrl()).replace(/\/+$/, '');
  const path = (config.url || '').startsWith('/') ? config.url || '' : `/${config.url || ''}`;
  let fullUrl = /^https?:\/\//i.test(config.url || '') ? (config.url as string) : `${base}${path}`;

  if (config.params && typeof config.params === 'object') {
    const qs = new URLSearchParams();
    Object.entries(config.params as Record<string, unknown>).forEach(([k, v]) => {
      if (v !== undefined && v !== null) qs.append(k, String(v));
    });
    const str = qs.toString();
    if (str) fullUrl += (fullUrl.includes('?') ? '&' : '?') + str;
  }

  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (config.headers) {
    const normalized = AxiosHeaders.from(config.headers).toJSON();
    Object.entries(normalized).forEach(([k, v]) => {
      if (v !== undefined && v !== null) headers[k] = String(v);
    });
  }

  const method = (config.method || 'GET').toUpperCase();
  const hasBody = !['GET', 'HEAD'].includes(method) && config.data !== undefined;
  const body = hasBody
    ? typeof config.data === 'string'
      ? config.data
      : JSON.stringify(config.data)
    : undefined;

  if (hasBody && !headers['Content-Type'] && !headers['content-type']) {
    headers['Content-Type'] = 'application/json';
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.timeout || 15000);

  try {
    const res = await fetch(fullUrl, {
      method,
      headers,
      body,
      signal: controller.signal,
    });
    const text = await res.text();
    let parsed: unknown = text;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      // Keep raw text if non-JSON
    }

    const axiosRes: AxiosResponse = {
      data: parsed,
      status: res.status,
      statusText: res.statusText,
      headers: Object.fromEntries(res.headers.entries()),
      config,
    };

    if (!res.ok) {
      throw new AxiosError(
        `Request failed with status code ${res.status}`,
        res.status >= 500 ? AxiosError.ERR_BAD_RESPONSE : AxiosError.ERR_BAD_REQUEST,
        config,
        null,
        axiosRes
      );
    }

    return axiosRes;
  } finally {
    clearTimeout(timer);
  }
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const isNetworkError =
      !error.response &&
      (error.code === 'ERR_NETWORK' ||
        error.message?.toLowerCase().includes('network error'));

    const cfg = error.config as (InternalAxiosRequestConfig & { _retriedFetch?: boolean }) | undefined;

    if (isNetworkError && cfg && !cfg._retriedFetch) {
      cfg._retriedFetch = true;
      try {
        return await tryFetchFallback(cfg);
      } catch (fetchErr: unknown) {
        if (fetchErr instanceof AxiosError) {
          error = fetchErr;
        } else {
          const detail = (fetchErr as Error)?.message || error.message;
          const enhanced = new AxiosError(
            `Network Error (${detail})`,
            AxiosError.ERR_NETWORK,
            cfg
          );
          return Promise.reject(enhanced);
        }
      }
    }

    const status = error.response?.status;
    const requestUrl = error.config?.url || '';
    const isAuthAttempt =
      requestUrl.includes('/login') ||
      requestUrl.includes('/register') ||
      requestUrl.includes('/forgot-password');

    if (status === 401 && !isAuthAttempt) {
      await storageService.clearSensitiveState();
      unauthorizedListeners.forEach((listener) => listener());
    }

    return Promise.reject(error);
  }
);
