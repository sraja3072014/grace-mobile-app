// src/lib/supabase.js
import { Preferences } from '@capacitor/preferences';
import {
  getSupabase,
  getVaultCredentials,
  saveVaultCredentials,
  testSupabaseConnection,
  isVaultConfigured,
  PAIRING_PAYLOAD_PREFIX
} from '../utils/supabaseClient';

const KEY_URL = 'grace_supabase_url';
const KEY_ANON = 'grace_supabase_anon_key';
const KEY_CHURCH_CODE = 'grace_church_code';
const KEY_CHURCH_NAME = 'grace_church_name';
const KEY_LICENSE_TIER = 'grace_license_tier';
const STAFF_INVITES_KEY = 'graceos_staff_invite_codes';

export function getSupabaseClient() {
  return getSupabase();
}

export function getActiveChurchConnection() {
  try {
    const creds = getVaultCredentials();
    const url = localStorage.getItem(KEY_URL) || creds.supabaseUrl || '';
    const anonKey = localStorage.getItem(KEY_ANON) || creds.supabaseAnonKey || '';
    const churchCode = localStorage.getItem(KEY_CHURCH_CODE) || '';
    const churchName = localStorage.getItem(KEY_CHURCH_NAME) || '';
    const licenseTier = localStorage.getItem(KEY_LICENSE_TIER) || '';
    return {
      url,
      anonKey,
      churchCode,
      churchName,
      licenseTier,
      isConnected: isVaultConfigured() || Boolean(url && anonKey && url.startsWith('https://'))
    };
  } catch {
    return { url: '', anonKey: '', churchCode: '', churchName: '', licenseTier: '', isConnected: false };
  }
}

export function generateChurchCode() {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `GRACE-${num}`;
}

export function buildChurchJoinToken({
  url,
  anonKey,
  churchCode,
  churchName,
  branchId = 'HQ',
  licenseTier = 'MOBILE_ONLY'
}) {
  const payload = {
    url: (url || '').trim(),
    anonKey: (anonKey || '').trim(),
    churchCode: churchCode || generateChurchCode(),
    churchName: churchName || 'Grace Central Cathedral',
    branchId,
    licenseTier
  };
  try {
    const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
    return `GRACE-LINK:${encoded}`;
  } catch {
    return JSON.stringify(payload);
  }
}

export function parseChurchJoinToken(rawInput = '') {
  const trimmed = String(rawInput || '').trim();
  if (!trimmed) return null;

  try {
    if (trimmed.startsWith('GRACE-LINK:')) {
      const b64 = trimmed.slice('GRACE-LINK:'.length).trim();
      const jsonStr = decodeURIComponent(escape(atob(b64)));
      const parsed = JSON.parse(jsonStr);
      if (parsed?.url && parsed?.anonKey) return parsed;
    }

    if (trimmed.startsWith(PAIRING_PAYLOAD_PREFIX)) {
      const b64 = trimmed.slice(PAIRING_PAYLOAD_PREFIX.length).trim();
      const parsed = JSON.parse(atob(b64));
      if (parsed?.url || parsed?.supabaseUrl) {
        return {
          url: parsed.url || parsed.supabaseUrl,
          anonKey: parsed.anonKey || parsed.supabaseAnonKey,
          churchCode: parsed.churchCode || 'GRACE-7429',
          churchName: parsed.churchName || 'Grace Central Cathedral',
          branchId: parsed.branchId || 'HQ',
          licenseTier: parsed.licenseTier || 'DESKTOP_AND_MOBILE'
        };
      }
    }

    if (trimmed.startsWith('{')) {
      const parsed = JSON.parse(trimmed);
      if (parsed?.url || parsed?.supabaseUrl) {
        return {
          url: parsed.url || parsed.supabaseUrl,
          anonKey: parsed.anonKey || parsed.supabaseAnonKey,
          churchCode: parsed.churchCode || 'GRACE-7429',
          churchName: parsed.churchName || 'Grace Central Cathedral',
          branchId: parsed.branchId || 'HQ',
          licenseTier: parsed.licenseTier || 'MOBILE_ONLY'
        };
      }
    }
  } catch {
    return null;
  }

  return null;
}

export async function configureChurchSupabase({
  url,
  anonKey,
  churchCode,
  churchName,
  licenseKey = '',
  edition = 'MOBILE_ONLY'
}) {
  const cleanUrl = (url || '').trim();
  const cleanKey = (anonKey || '').trim();

  if (!cleanUrl.startsWith('https://') || cleanKey.length < 20) {
    return {
      ok: false,
      error: 'Please provide a valid Supabase Project URL (https://...) and Anon Key.'
    };
  }

  const testRes = await testSupabaseConnection(cleanUrl, cleanKey);
  if (!testRes.ok) {
    return { ok: false, error: testRes.error || 'Unable to connect to Supabase project.' };
  }

  saveVaultCredentials(cleanUrl, cleanKey);

  const resolvedCode = (churchCode || '').trim() || generateChurchCode();
  const resolvedName = (churchName || '').trim() || 'Grace Central Cathedral';
  const resolvedTier = edition || 'MOBILE_ONLY';

  try {
    localStorage.setItem(KEY_URL, cleanUrl);
    localStorage.setItem(KEY_ANON, cleanKey);
    localStorage.setItem(KEY_CHURCH_CODE, resolvedCode);
    localStorage.setItem(KEY_CHURCH_NAME, resolvedName);
    localStorage.setItem(KEY_LICENSE_TIER, resolvedTier);
    if (licenseKey) {
      localStorage.setItem('grace_active_license_key', licenseKey);
    }
    window.dispatchEvent(new Event('grace_church_connection_updated'));
  } catch {
    // ignore storage errors
  }

  // Persist to Capacitor Preferences asynchronously for native restarts
  Promise.all([
    Preferences.set({ key: KEY_URL, value: cleanUrl }),
    Preferences.set({ key: KEY_ANON, value: cleanKey }),
    Preferences.set({ key: KEY_CHURCH_CODE, value: resolvedCode }),
    Preferences.set({ key: KEY_CHURCH_NAME, value: resolvedName }),
    Preferences.set({ key: KEY_LICENSE_TIER, value: resolvedTier })
  ]).catch(() => {});

  return {
    ok: true,
    client: getSupabase(),
    connection: {
      url: cleanUrl,
      anonKey: cleanKey,
      churchCode: resolvedCode,
      churchName: resolvedName,
      licenseTier: resolvedTier
    }
  };
}

export function saveStaffInviteCode({ code, role, branchId = 'HQ', branchName = 'Grace Central Cathedral' }) {
  try {
    const existing = JSON.parse(localStorage.getItem(STAFF_INVITES_KEY) || '[]');
    const filtered = (Array.isArray(existing) ? existing : []).filter((item) => item.code !== code);
    const entry = {
      code: String(code).trim().toUpperCase(),
      role,
      branchId,
      branchName,
      createdAt: new Date().toISOString()
    };
    const next = [entry, ...filtered].slice(0, 50);
    localStorage.setItem(STAFF_INVITES_KEY, JSON.stringify(next));
    return entry;
  } catch {
    return null;
  }
}

export function getStaffInviteCodes() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STAFF_INVITES_KEY) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function resolveStaffInviteCode(rawCode) {
  const clean = String(rawCode || '').trim().toUpperCase();
  if (!clean) return null;

  const localMatch = getStaffInviteCodes().find((item) => item.code === clean);
  if (localMatch) return localMatch;

  const client = getSupabase();
  if (client) {
    try {
      const { data } = await client
        .from('staff')
        .select('role, campus, raw_payload')
        .eq('username', clean)
        .maybeSingle();
      if (data?.role) {
        return {
          code: clean,
          role: data.role,
          branchName: data.campus || 'Grace Central Cathedral',
          branchId: data.raw_payload?.branchId || 'HQ'
        };
      }
    } catch {
      // ignore lookup error
    }
  }

  return null;
}
