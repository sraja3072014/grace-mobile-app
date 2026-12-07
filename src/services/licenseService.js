// src/services/licenseService.js
import { getSupabase } from '../utils/supabaseClient';

const LICENSE_CACHE_KEY = 'grace_license_state';

export function evaluateLicenseExpiry(state) {
  if (!state || (!state.license_key && !state.expires_at && !state.status)) {
    return {
      isConfigured: false,
      isExpired: false,
      status: 'UNCONFIGURED',
      plan_type: 'UNCONFIGURED',
      expires_at: null,
      license_key: ''
    };
  }

  const normalizedStatus = String(state.status || 'ACTIVE').toUpperCase();
  const expiresMs = state.expires_at ? new Date(state.expires_at).getTime() : null;
  const pastExpiry = Number.isFinite(expiresMs) && expiresMs <= Date.now();
  const isExpired = normalizedStatus === 'EXPIRED' || normalizedStatus === 'SUSPENDED' || pastExpiry;

  return {
    isConfigured: true,
    isExpired,
    status: isExpired && normalizedStatus === 'ACTIVE' ? 'EXPIRED' : normalizedStatus,
    plan_type: state.plan_type || state.planTier || 'TRIAL',
    expires_at: state.expires_at || null,
    license_key: state.license_key || state.licenseKey || '',
    church_name: state.church_name || state.churchName || ''
  };
}

export function getCachedLicenseState() {
  try {
    const raw = localStorage.getItem(LICENSE_CACHE_KEY);
    if (!raw) return evaluateLicenseExpiry(null);
    return evaluateLicenseExpiry(JSON.parse(raw));
  } catch {
    return evaluateLicenseExpiry(null);
  }
}

export function saveCachedLicenseState(nextState) {
  const evaluated = evaluateLicenseExpiry(nextState);
  try {
    localStorage.setItem(LICENSE_CACHE_KEY, JSON.stringify(evaluated));
    window.dispatchEvent(new Event('grace_license_updated'));
  } catch {
    // ignore storage errors
  }
  return evaluated;
}

export async function fetchAndEvaluateServerLicense() {
  const client = getSupabase();
  if (!client || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    return getCachedLicenseState();
  }

  try {
    // 1. Check `licenses` table (if provisioned by Super Admin Console)
    const { data: licRow, error: licErr } = await client
      .from('licenses')
      .select('license_key, plan_type, status, expires_at, church_name')
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!licErr && licRow && (licRow.license_key || licRow.expires_at || licRow.status)) {
      return saveCachedLicenseState(licRow);
    }

    // 2. Fallback to `church_settings` (locale_settings / raw license metadata if stored)
    const { data: settingsRow, error: setErr } = await client
      .from('church_settings')
      .select('church_name, locale_settings')
      .eq('id', 'default_church_config')
      .maybeSingle();

    const settingsLicense = settingsRow?.locale_settings?.license;
    if (!setErr && settingsLicense && (settingsLicense.license_key || settingsLicense.expires_at || settingsLicense.status)) {
      return saveCachedLicenseState({
        ...settingsLicense,
        church_name: settingsLicense.church_name || settingsRow?.church_name || ''
      });
    }

    // 3. Fallback to `church_config` (`id = 'graceos_license'`)
    const { data: cfgRow, error: cfgErr } = await client
      .from('church_config')
      .select('church_name, raw_payload')
      .eq('id', 'graceos_license')
      .maybeSingle();

    const cfgLicense = cfgRow?.raw_payload?.license;
    if (!cfgErr && cfgLicense && (cfgLicense.licenseKey || cfgLicense.expiresAt || cfgLicense.status)) {
      return saveCachedLicenseState({
        license_key: cfgLicense.licenseKey || '',
        plan_type: cfgLicense.planTier || 'TRIAL',
        status: cfgLicense.status || 'ACTIVE',
        expires_at: cfgLicense.expiresAt || null,
        church_name: cfgLicense.churchName || cfgRow?.church_name || ''
      });
    }
  } catch {
    // Keep cached state offline
  }

  return getCachedLicenseState();
}
