// src/utils/settingsSyncEngine.js
/**
 * ⚡ GraceOS Real-Time Bidirectional Settings Sync Engine
 *
 * Aligned 1:1 with Desktop SQL migration `20261116_realtime_church_config.sql`:
 * - Primary Row ID: 'default_church_config'
 * - Columns: id, church_name, upi_vpa, bank_details, giving_categories,
 *            geofence_config, locale_settings, updated_at, updated_by
 */

import { Preferences } from '@capacitor/preferences';
import { getSupabase } from './supabaseClient';
import { LANGUAGE_STORAGE_KEY } from './translations';

export const CHURCH_SETTINGS_STORAGE_KEY = 'graceos_church_settings';
export const CHURCH_SETTINGS_META_KEY = 'graceos_church_settings_meta';
export const DEFAULT_CHURCH_CONFIG_ID = 'default_church_config';

export const DEFAULT_CHURCH_SETTINGS = {
  id: DEFAULT_CHURCH_CONFIG_ID,
  church_name: 'Grace Central Cathedral',
  upi_vpa: 'gracecathedral@upi',
  bank_details: {
    accountName: 'Grace Central Cathedral Trust',
    accountNumber: '924010048291045',
    ifsc: 'SBIN0001234',
    bankName: 'State Bank of India',
    branch: 'Koduvai Branch'
  },
  giving_categories: [
    { id: 'tithe', label: 'Tithe (10%)', active: true, taxDeductible: true },
    { id: 'offering', label: 'General Offering', active: true, taxDeductible: false },
    { id: 'mission', label: 'Missions & Outreach', active: true, taxDeductible: true },
    { id: 'building', label: 'Sanctuary Building Fund', active: true, taxDeductible: true },
    { id: 'thanksgiving', label: 'Thanksgiving Offering', active: true, taxDeductible: false },
    { id: 'needy', label: 'Benevolence / Poor Fund', active: true, taxDeductible: true }
  ],
  geofence_config: {
    enabled: true,
    radiusMeters: 150,
    campuses: [
      {
        id: 'HQ',
        name: 'Grace Central Cathedral (HQ)',
        lat: 10.9982,
        lng: 77.4526
      }
    ]
  },
  locale_settings: {
    countryCode: 'IN',
    languageCode: 'en',
    currency: 'INR'
  },
  updated_at: new Date().toISOString(),
  updated_by: 'MOBILE_APP'
};

let _cachedSettings = null;
let _subscribers = new Set();
let _realtimeChannel = null;
let _activeClient = null;

function emit(eventName, detail = {}) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(eventName, { detail }));
  }
}

export function normalizeSettings(raw = {}) {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_CHURCH_SETTINGS };

  const rawBank = raw.bank_details || {};
  const rawGeo = raw.geofence_config || {};
  const rawLocale = raw.locale_settings || {};
  const rawCampuses = Array.isArray(rawGeo.campuses) && rawGeo.campuses.length > 0
    ? rawGeo.campuses.map((c, idx) => ({
        id: c.id || (idx === 0 ? 'HQ' : `BR-${idx}`),
        name: c.name || rawGeo.campus_name || raw.church_name || DEFAULT_CHURCH_SETTINGS.geofence_config.campuses[0].name,
        lat: Number.isFinite(Number(c.lat ?? c.latitude)) ? Number(c.lat ?? c.latitude) : 10.9982,
        lng: Number.isFinite(Number(c.lng ?? c.longitude)) ? Number(c.lng ?? c.longitude) : 77.4526
      }))
    : [
        {
          id: 'HQ',
          name: rawGeo.campus_name || raw.church_name || DEFAULT_CHURCH_SETTINGS.geofence_config.campuses[0].name,
          lat: Number.isFinite(Number(rawGeo.latitude)) ? Number(rawGeo.latitude) : 10.9982,
          lng: Number.isFinite(Number(rawGeo.longitude)) ? Number(rawGeo.longitude) : 77.4526
        }
      ];

  const normalizedCategories = Array.isArray(raw.giving_categories) && raw.giving_categories.length > 0
    ? raw.giving_categories.map(cat => ({
        id: cat.id || String(cat.label || cat.name || 'offering').toLowerCase().replace(/[^a-z0-9]+/g, '_'),
        label: cat.label || cat.name || 'Offering',
        active: cat.active !== undefined ? Boolean(cat.active) : cat.is_active !== false,
        taxDeductible: Boolean(cat.taxDeductible ?? cat.tax_deductible)
      }))
    : DEFAULT_CHURCH_SETTINGS.giving_categories;

  return {
    id: DEFAULT_CHURCH_CONFIG_ID,
    church_name: raw.church_name || DEFAULT_CHURCH_SETTINGS.church_name,
    upi_vpa: raw.upi_vpa || raw.upi_id || raw.upi_config?.vpa || DEFAULT_CHURCH_SETTINGS.upi_vpa,
    bank_details: {
      accountName: rawBank.accountName || rawBank.account_name || DEFAULT_CHURCH_SETTINGS.bank_details.accountName,
      accountNumber: rawBank.accountNumber || rawBank.account_number || DEFAULT_CHURCH_SETTINGS.bank_details.accountNumber,
      ifsc: rawBank.ifsc || rawBank.ifsc_code || DEFAULT_CHURCH_SETTINGS.bank_details.ifsc,
      bankName: rawBank.bankName || rawBank.bank_name || DEFAULT_CHURCH_SETTINGS.bank_details.bankName,
      branch: rawBank.branch || DEFAULT_CHURCH_SETTINGS.bank_details.branch
    },
    giving_categories: normalizedCategories,
    geofence_config: {
      enabled: rawGeo.enabled !== undefined ? Boolean(rawGeo.enabled) : true,
      radiusMeters: Number.isFinite(Number(rawGeo.radiusMeters ?? rawGeo.radius_meters))
        ? Number(rawGeo.radiusMeters ?? rawGeo.radius_meters)
        : 150,
      campuses: rawCampuses
    },
    locale_settings: {
      countryCode: rawLocale.countryCode || 'IN',
      languageCode: rawLocale.languageCode || rawLocale.default_language || raw.locale || 'en',
      currency: rawLocale.currency || 'INR'
    },
    updated_at: raw.updated_at || new Date().toISOString(),
    updated_by: raw.updated_by || 'MOBILE_APP'
  };
}

/**
 * Build a strict PostgREST-safe payload containing ONLY valid `public.church_settings` columns.
 */
export function buildSupabaseChurchSettingsPayload(settings) {
  const normalized = normalizeSettings(settings);
  return {
    id: DEFAULT_CHURCH_CONFIG_ID,
    church_name: normalized.church_name,
    upi_vpa: normalized.upi_vpa,
    bank_details: normalized.bank_details,
    giving_categories: normalized.giving_categories,
    geofence_config: normalized.geofence_config,
    locale_settings: normalized.locale_settings,
    updated_at: normalized.updated_at,
    updated_by: normalized.updated_by
  };
}

export async function persistSettingsLocally(settings) {
  if (!settings) return;
  const normalized = normalizeSettings(settings);
  _cachedSettings = normalized;
  const jsonStr = JSON.stringify(normalized);

  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(CHURCH_SETTINGS_STORAGE_KEY, jsonStr);
    }
  } catch (err) {
    console.warn('[SettingsSync] localStorage write failed:', err);
  }

  try {
    await Preferences.set({ key: CHURCH_SETTINGS_STORAGE_KEY, value: jsonStr });
  } catch {
    // Non-fatal if native preferences plugin not yet ready
  }
}

export async function readSettingsLocally() {
  try {
    if (typeof localStorage !== 'undefined') {
      const stored = localStorage.getItem(CHURCH_SETTINGS_STORAGE_KEY);
      if (stored) {
        _cachedSettings = normalizeSettings(JSON.parse(stored));
        return _cachedSettings;
      }
    }
  } catch (err) {
    console.warn('[SettingsSync] Error reading settings from localStorage:', err);
  }

  try {
    const { value } = await Preferences.get({ key: CHURCH_SETTINGS_STORAGE_KEY });
    if (value) {
      _cachedSettings = normalizeSettings(JSON.parse(value));
      return _cachedSettings;
    }
  } catch {
    // Non-fatal
  }

  _cachedSettings = { ...DEFAULT_CHURCH_SETTINGS };
  return _cachedSettings;
}

export function getCachedChurchSettings() {
  if (_cachedSettings) return _cachedSettings;
  try {
    if (typeof localStorage !== 'undefined') {
      const stored = localStorage.getItem(CHURCH_SETTINGS_STORAGE_KEY);
      if (stored) {
        _cachedSettings = normalizeSettings(JSON.parse(stored));
        return _cachedSettings;
      }
    }
  } catch {
    // Fall back to default
  }
  return { ...DEFAULT_CHURCH_SETTINGS };
}

export async function fetchAndCacheChurchSettings() {
  const localSettings = await readSettingsLocally();

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return localSettings;
  }

  const client = getSupabase();
  if (!client) {
    return localSettings;
  }

  try {
    const { data, error } = await client
      .from('church_settings')
      .select('*')
      .eq('id', DEFAULT_CHURCH_CONFIG_ID)
      .maybeSingle();

    if (error && error.code !== 'PGRST116') {
      console.warn('[SettingsSync] Supabase church_settings query returned note:', error.message);
      return localSettings;
    }

    if (data) {
      const merged = normalizeSettings(data);
      await persistSettingsLocally(merged);

      const previousLang = localSettings?.locale_settings?.languageCode;
      const nextLang = merged.locale_settings?.languageCode;
      if (nextLang && nextLang !== previousLang) {
        try {
          localStorage.setItem(LANGUAGE_STORAGE_KEY, nextLang);
        } catch (err) {
          console.warn('[SettingsSync] Failed to persist sync language:', err);
        }
        emit('grace_language_changed', { language: nextLang });
      }

      emit('grace_church_settings_loaded', { settings: merged });
      return merged;
    }

    return localSettings;
  } catch (err) {
    console.warn('[SettingsSync] Unable to fetch church_settings from cloud, using cache:', err.message);
    return localSettings;
  }
}

export function subscribeToChurchSettings(onUpdateCallback) {
  if (typeof onUpdateCallback === 'function') {
    _subscribers.add(onUpdateCallback);
  }

  const client = getSupabase();
  if (!client) {
    return () => {
      if (typeof onUpdateCallback === 'function') _subscribers.delete(onUpdateCallback);
    };
  }

  if (!_realtimeChannel || _activeClient !== client) {
    _activeClient = client;
    try {
      if (_realtimeChannel) {
        _realtimeChannel.unsubscribe();
      }

      _realtimeChannel = client
        .channel('grace_church_settings_realtime')
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'church_settings' },
          async (payload) => {
            if (payload.eventType === 'DELETE') return;
            const updatedRow = payload.new;
            if (!updatedRow) return;

            const previousSettings = getCachedChurchSettings();
            const normalized = normalizeSettings(updatedRow);
            await persistSettingsLocally(normalized);

            const prevLang = previousSettings?.locale_settings?.languageCode;
            const nextLang = normalized?.locale_settings?.languageCode;
            if (nextLang && nextLang !== prevLang) {
              try {
                localStorage.setItem(LANGUAGE_STORAGE_KEY, nextLang);
              } catch (err) {
                console.warn('[SettingsSync] Failed to persist sync language:', err);
              }
              emit('grace_language_changed', { language: nextLang });
            }

            emit('grace_church_settings_updated', {
              settings: normalized,
              previousSettings,
              payload
            });

            _subscribers.forEach((cb) => {
              try {
                cb(normalized, payload);
              } catch (cbErr) {
                console.error('[SettingsSync] Subscriber callback error:', cbErr);
              }
            });
          }
        )
        .subscribe((status) => {
          if (status === 'SUBSCRIBED') {
            emit('grace_settings_realtime_connected');
          }
        });
    } catch (err) {
      console.warn('[SettingsSync] Could not initialize settings realtime channel:', err);
    }
  }

  return () => {
    if (typeof onUpdateCallback === 'function') {
      _subscribers.delete(onUpdateCallback);
    }
    if (_subscribers.size === 0 && _realtimeChannel) {
      _realtimeChannel.unsubscribe();
      _realtimeChannel = null;
    }
  };
}

export async function saveChurchSettings(settingsUpdate) {
  const current = getCachedChurchSettings();
  const nextSettings = normalizeSettings({
    ...current,
    ...settingsUpdate,
    id: DEFAULT_CHURCH_CONFIG_ID,
    updated_at: new Date().toISOString()
  });

  await persistSettingsLocally(nextSettings);
  emit('grace_church_settings_updated', { settings: nextSettings });

  const client = getSupabase();
  if (client) {
    try {
      const payload = buildSupabaseChurchSettingsPayload(nextSettings);
      const { error } = await client
        .from('church_settings')
        .upsert(payload, { onConflict: 'id' });

      if (error) {
        console.warn('[SettingsSync] Supabase save returned note:', error.message);
      }
    } catch (err) {
      console.warn('[SettingsSync] Remote save failed, persisted locally:', err.message);
    }
  }

  return nextSettings;
}

export function calculateHaversineDistanceMeters(lat1, lon1, lat2, lon2) {
  if (lat1 == null || lon1 == null || lat2 == null || lon2 == null) return null;
  const numLat1 = Number(lat1);
  const numLon1 = Number(lon1);
  const numLat2 = Number(lat2);
  const numLon2 = Number(lon2);
  if (isNaN(numLat1) || isNaN(numLon1) || isNaN(numLat2) || isNaN(numLon2)) return null;

  const R = 6371e3;
  const phi1 = (numLat1 * Math.PI) / 180;
  const phi2 = (numLat2 * Math.PI) / 180;
  const deltaPhi = ((numLat2 - numLat1) * Math.PI) / 180;
  const deltaLambda = ((numLon2 - numLon1) * Math.PI) / 180;

  const a =
    Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return Math.round(R * c);
}
