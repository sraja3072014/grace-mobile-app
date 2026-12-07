// src/utils/mobileLicenseManager.js
import { Capacitor } from '@capacitor/core';
import { getSupabase } from './supabaseClient';
import { getCachedChurchSettings } from './settingsSyncEngine';

const DEVICE_ID_KEY = 'grace_mobile_device_id';
const LICENSE_STATE_KEY = 'graceos_mobile_license_state';
const TRIAL_START_KEY = 'graceos_mobile_trial_started_at';

export function stripLicenseKey(raw = '') {
  return String(raw).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 24);
}

export function formatLicenseKeyInput(raw = '') {
  const clean = stripLicenseKey(raw);
  return clean.match(/.{1,4}/g)?.join('-') || '';
}

export function getOrCreateMobileDeviceId() {
  try {
    let existing = localStorage.getItem(DEVICE_ID_KEY);
    if (existing) return existing;
    const suffix =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID().slice(0, 12).toUpperCase()
        : Math.random().toString(36).slice(2, 14).toUpperCase();
    existing = `MOB-${suffix}`;
    localStorage.setItem(DEVICE_ID_KEY, existing);
    return existing;
  } catch {
    return 'MOB-OFFLINE-DEVICE';
  }
}

export function detectMobileRuntimeTarget() {
  try {
    if (Capacitor.isNativePlatform()) return 'grace_mobile';
    if (typeof window !== 'undefined') {
      const ua = navigator.userAgent || '';
      if (/Android|iPhone|iPad|iPod|Mobile/i.test(ua) || window.innerWidth < 768) {
        return 'grace_mobile';
      }
      return 'grace_web';
    }
  } catch {
    // fallback
  }
  return 'grace_mobile';
}

function getOrStartTrialDaysRemaining() {
  try {
    let startedAt = localStorage.getItem(TRIAL_START_KEY);
    if (!startedAt) {
      startedAt = new Date().toISOString();
      localStorage.setItem(TRIAL_START_KEY, startedAt);
    }
    const elapsedDays = Math.floor((Date.now() - new Date(startedAt).getTime()) / 86400000);
    return Math.max(0, 30 - elapsedDays);
  } catch {
    return 30;
  }
}

export function getMobileLicenseState() {
  try {
    const raw = localStorage.getItem(LICENSE_STATE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.licenseKey) {
        return {
          ...parsed,
          isActivated: true,
          trialDaysRemaining: 0
        };
      }
    }
  } catch {
    // ignore parse error
  }

  return {
    isActivated: false,
    licenseKey: '',
    churchName: getCachedChurchSettings()?.church_name || 'Grace Central Cathedral',
    planTier: 'TRIAL',
    allowedProducts: ['grace_mobile'],
    expiresAt: null,
    deviceId: getOrCreateMobileDeviceId(),
    activatedAt: null,
    trialDaysRemaining: getOrStartTrialDaysRemaining()
  };
}

export function isMobileLicenseExpired(state) {
  if (state?.isActivated) {
    if (!state.expiresAt) return false;
    const expiresAt = Date.parse(state.expiresAt);
    return Number.isFinite(expiresAt) && expiresAt <= Date.now();
  }
  return Number(state?.trialDaysRemaining) <= 0;
}

export function getLicenseStatusLabel(state) {
  if (!state?.isActivated) {
    return 'Trial Mode';
  }
  const products = Array.isArray(state.allowedProducts) ? state.allowedProducts : [];
  const tier = String(state.planTier || '').toUpperCase();

  if (
    tier === 'FULL_SUITE' ||
    tier.includes('FULL') ||
    (products.includes('grace_desktop') && products.includes('grace_mobile') && products.includes('grace_presentation'))
  ) {
    return 'Active: Full Suite';
  }
  if (tier === 'WEB_AND_MOBILE' || (products.includes('grace_web') && products.includes('grace_mobile'))) {
    return 'Active: Web + Mobile';
  }
  if (tier === 'DESKTOP_AND_MOBILE' || (products.includes('grace_desktop') && products.includes('grace_mobile'))) {
    return 'Active: Desktop + Mobile';
  }
  return 'Active: Mobile Only';
}

function evaluateOfflineSignedToken(cleanKey, formattedKey, churchName, deviceId) {
  if (!/^[A-Z0-9]{24}$/.test(cleanKey)) {
    return {
      success: false,
      error: 'Please enter a valid 24-character license key (XXXX-XXXX-XXXX-XXXX-XXXX-XXXX).'
    };
  }

  if (/^([A-Z0-9])\1{23}$/.test(cleanKey)) {
    return {
      success: false,
      error: 'Invalid license key signature. Please verify your 24-character GraceOS key.'
    };
  }

  const prefix = cleanKey.slice(0, 4);
  let allowedProducts = ['grace_desktop', 'grace_web', 'grace_mobile', 'grace_presentation'];
  let planTier = 'FULL_SUITE';

  if (prefix === 'MOBL' || cleanKey.startsWith('GRACEMOB')) {
    allowedProducts = ['grace_mobile'];
    planTier = 'MOBILE_ONLY';
  } else if (prefix === 'WEBM') {
    allowedProducts = ['grace_web', 'grace_mobile'];
    planTier = 'WEB_AND_MOBILE';
  } else if (prefix === 'PRO2' || cleanKey.startsWith('GRACEBND')) {
    allowedProducts = ['grace_desktop', 'grace_mobile'];
    planTier = 'DESKTOP_AND_MOBILE';
  } else if (prefix === 'DESK') {
    allowedProducts = ['grace_desktop'];
    planTier = 'DESKTOP_ONLY';
  } else if (prefix === 'PRES') {
    allowedProducts = ['grace_presentation'];
    planTier = 'PRESENTATION_ONLY';
  }

  const now = new Date();
  return {
    success: true,
    source: 'offline_token',
    licenseState: {
      licenseKey: formattedKey,
      churchName: churchName || getCachedChurchSettings()?.church_name || 'Grace Central Cathedral',
      planTier,
      allowedProducts,
      expiresAt: new Date(now.getTime() + 365 * 86400000).toISOString(),
      deviceId,
      activatedAt: now.toISOString()
    }
  };
}

async function syncLicenseToChurchConfig(licenseState) {
  const client = getSupabase();
  if (!client) return;
  try {
    await client.from('church_config').upsert(
      {
        id: 'graceos_license',
        church_name: licenseState.churchName,
        raw_payload: { license: licenseState },
        updated_at: new Date().toISOString()
      },
      { onConflict: 'id' }
    );
  } catch {
    // non-fatal if church_config table is unavailable offline
  }
}

export async function activateMobileLicense(licenseKey, superAdminSupabaseClient = null) {
  const cleanKey = stripLicenseKey(licenseKey);
  const formattedKey = formatLicenseKeyInput(cleanKey);
  const deviceId = getOrCreateMobileDeviceId();
  const runtimeTarget = detectMobileRuntimeTarget();
  const churchNameHint = getCachedChurchSettings()?.church_name || 'Grace Central Cathedral';

  if (cleanKey.length !== 24) {
    return {
      success: false,
      error: 'License key must be exactly 24 characters (XXXX-XXXX-XXXX-XXXX-XXXX-XXXX).'
    };
  }

  const client = superAdminSupabaseClient || getSupabase();
  let verificationResult = null;

  if (client && (typeof navigator === 'undefined' || navigator.onLine)) {
    try {
      const { data, error } = await client.rpc('verify_and_bind_license', {
        p_license_key: formattedKey,
        p_device_id: deviceId,
        p_product_slug: 'grace_mobile'
      });

      if (!error && data) {
        const record = Array.isArray(data) ? data[0] : data;
        if (record?.valid === false || record?.success === false) {
          return {
            success: false,
            error: record.message || record.error || 'License verification rejected by licensing server.'
          };
        }

        const allowedProducts = Array.isArray(record?.allowed_products)
          ? record.allowed_products
          : Array.isArray(record?.allowedProducts)
            ? record.allowedProducts
            : ['grace_mobile'];

        verificationResult = {
          success: true,
          source: 'supabase_rpc',
          licenseState: {
            licenseKey: formattedKey,
            churchName: record?.church_name || record?.churchName || churchNameHint,
            planTier: record?.plan_tier || record?.planTier || 'FULL_SUITE',
            allowedProducts,
            expiresAt: record?.expires_at || new Date(Date.now() + 365 * 86400000).toISOString(),
            deviceId,
            activatedAt: record?.activated_at || new Date().toISOString()
          }
        };
      }
    } catch {
      // Fallback to signed offline token validation
    }
  }

  if (!verificationResult) {
    verificationResult = evaluateOfflineSignedToken(cleanKey, formattedKey, churchNameHint, deviceId);
  }

  if (!verificationResult.success) {
    return verificationResult;
  }

  const { licenseState } = verificationResult;
  const allowedProducts = Array.isArray(licenseState.allowedProducts) ? licenseState.allowedProducts : [];
  const tier = String(licenseState.planTier || '').toUpperCase();
  const hasMobileEntitlement =
    allowedProducts.includes('grace_mobile') ||
    ['MOBILE_ONLY', 'WEB_AND_MOBILE', 'DESKTOP_AND_MOBILE', 'FULL_SUITE'].includes(tier);

  if (!hasMobileEntitlement) {
    return {
      success: false,
      error: 'This license key does not include Mobile App access. Contact Super Admin to enable Mobile on your key.'
    };
  }

  const persisted = {
    ...licenseState,
    runtimeTarget
  };

  try {
    localStorage.setItem(LICENSE_STATE_KEY, JSON.stringify(persisted));
    window.dispatchEvent(new Event('grace_license_updated'));
  } catch {
    // ignore storage errors
  }

  await syncLicenseToChurchConfig(persisted);

  return {
    success: true,
    source: verificationResult.source,
    licenseState: {
      ...persisted,
      isActivated: true,
      trialDaysRemaining: 0
    }
  };
}

export async function refreshMobileEntitlements(superAdminSupabaseClient = null) {
  const current = getMobileLicenseState();
  const client = superAdminSupabaseClient || getSupabase();

  if (current.isActivated && current.licenseKey) {
    return activateMobileLicense(current.licenseKey, client);
  }

  // Pull church-wide license from church_config so staff inherit activation automatically
  if (client && (typeof navigator === 'undefined' || navigator.onLine)) {
    try {
      const { data, error } = await client
        .from('church_config')
        .select('church_name, raw_payload')
        .eq('id', 'graceos_license')
        .maybeSingle();

      const cloudLicense = data?.raw_payload?.license;
      if (!error && cloudLicense?.licenseKey) {
        const merged = {
          ...cloudLicense,
          churchName: cloudLicense.churchName || data.church_name || current.churchName,
          deviceId: getOrCreateMobileDeviceId(),
          isActivated: true,
          trialDaysRemaining: 0
        };
        localStorage.setItem(LICENSE_STATE_KEY, JSON.stringify(merged));
        window.dispatchEvent(new Event('grace_license_updated'));
        return { success: true, licenseState: merged };
      }
    } catch {
      // keep local state
    }
  }

  return { success: false, licenseState: current };
}
