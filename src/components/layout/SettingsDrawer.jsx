// src/components/layout/SettingsDrawer.jsx
import { useState } from 'react';
import {
  X, Database, Cloud, Palette, QrCode,
  Key, Check, AlertCircle, RefreshCw, Download,
  Building2, Users, Fingerprint, LockKeyhole,
  Languages, User, HelpCircle, LogOut, Phone, Mail,
  Eye, EyeOff, Landmark, ShieldCheck, Share2
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import {
  getVaultCredentials,
  saveVaultCredentials,
  testSupabaseConnection,
  isVaultConfigured,
  createPairingPayload,
  getSupabase
} from '../../utils/supabaseClient';
import { isRestrictedSubTab, ROLES } from '../../utils/accessControl';
import { clearSession } from '../../utils/authSession';
import { DEFAULT_CAMPUSES } from '../../constants/churchDefaults';
import { bidirectionalSyncMembers, getSyncMeta } from '../../services/syncEngine';
import { getCachedChurchSettings, saveChurchSettings } from '../../utils/settingsSyncEngine';
import {
  getMobileLicenseState,
  getLicenseStatusLabel,
  formatLicenseKeyInput,
  activateMobileLicense,
  refreshMobileEntitlements
} from '../../utils/mobileLicenseManager';
import { getActiveChurchConnection, buildChurchJoinToken } from '../../lib/supabase';
import { useTranslation } from '../../context/LanguageContext';
import HelpSupportPage from '../../pages/HelpSupportPage';

function getAllowedInitialTab(role, requestedTab) {
  const mapped =
    requestedTab === 'account' ? 'profile'
      : requestedTab === 'cloud' ? 'vault'
        : requestedTab === 'theme' ? 'language'
          : requestedTab;
  if (mapped && !isRestrictedSubTab(role, mapped)) return mapped;
  return ['profile', 'language', 'help'].find(tab => !isRestrictedSubTab(role, tab)) || 'profile';
}

function getInitials(name) {
  if (!name) return 'RD';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

function safeCount(key) {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(parsed) ? parsed.length : 0;
  } catch {
    return 0;
  }
}

export default function SettingsDrawer({
  isOpen,
  onClose,
  theme = {},
  userProfile = {},
  initialTab = 'profile',
  themeEngine = {},
  onSignOut,
  onAddStaff,
  campuses = DEFAULT_CAMPUSES,
  selectedBranch,
  onSelectBranch,
  onOpenProfile,
  onOpenPassword
}) {
  const { t, translateLabel, currentLang, changeLanguage, availableLanguages, selectedCountry, changeCountry, countries } = useTranslation();
  const role = userProfile?.role || ROLES.MEMBER;

  const [activeTab, setActiveTab] = useState(() => getAllowedInitialTab(role, initialTab));
  const [wasOpen, setWasOpen] = useState(isOpen);

  if (isOpen && !wasOpen) {
    setWasOpen(true);
    setActiveTab(getAllowedInitialTab(role, initialTab));
  } else if (!isOpen && wasOpen) {
    setWasOpen(false);
  }

  // 1. Profile & Security state
  const [biometricLock, setBiometricLock] = useState(() => localStorage.getItem('graceos_biometric_lock') === 'true');
  const [pinLock, setPinLock] = useState(() => localStorage.getItem('graceos_pin_lock') === 'true');

  // 2. Language & Display state
  const [compactDensity, setCompactDensity] = useState(() => localStorage.getItem('graceos_compact_density') === 'true');

  // 3. Church Identity, Bank & UPI Config state
  const [churchSettings, setChurchSettings] = useState(() => getCachedChurchSettings());
  const [configSavedMsg, setConfigSavedMsg] = useState('');

  // 4. Vault & Cloud Sync state
  const [initialCredentials] = useState(() => getVaultCredentials());
  const [supabaseUrl, setSupabaseUrl] = useState(initialCredentials.supabaseUrl || '');
  const [supabaseKey, setSupabaseKey] = useState(initialCredentials.supabaseAnonKey || '');
  const [showKey, setShowKey] = useState(false);
  const [testingConn, setTestingConn] = useState(false);
  const [connStatus, setConnStatus] = useState(null);
  const [syncingNow, setSyncingNow] = useState(false);
  const [syncMessage, setSyncMessage] = useState('');
  const [lastSyncedTime, setLastSyncedTime] = useState(() => localStorage.getItem('grace_last_synced_time') || '');
  const [showQR, setShowQR] = useState(false);
  const [schemaHealth, setSchemaHealth] = useState([]);
  const [checkingSchema, setCheckingSchema] = useState(false);
  const [licenseState, setLicenseState] = useState(getMobileLicenseState);
  const [licenseKeyInput, setLicenseKeyInput] = useState('');
  const [licenseBusy, setLicenseBusy] = useState(false);
  const [licenseFeedback, setLicenseFeedback] = useState(null);

  // 5. User Access & Role Permissions state
  const [staffAccounts, setStaffAccounts] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('graceos_staff_roster') || 'null');
      if (Array.isArray(saved) && saved.length) return saved;
    } catch {
      // ignore
    }
    return [
      { id: 'st-1', name: 'Pastor Raja S', role: ROLES.SUPER_ADMIN, active: true },
      { id: 'st-2', name: 'Bro. Samuel (Treasury)', role: ROLES.FINANCE_OFFICER, active: true },
      { id: 'st-3', name: 'Sis. Lydia (Admin)', role: ROLES.ADMIN_STAFF, active: true },
      { id: 'st-4', name: 'Bro. Caleb (Cell Leader)', role: ROLES.LEADER, active: true }
    ];
  });

  if (!isOpen) return null;

  const isCloudConfigured = isVaultConfigured();
  const syncMeta = getSyncMeta();
  const activeCampus = selectedBranch || campuses.find(c => c.isHQ) || campuses[0];

  const canRunSchemaCheck = [
    ROLES.SUPER_ADMIN,
    ROLES.SENIOR_PASTOR,
    ROLES.PASTOR,
    ROLES.ADMIN_STAFF
  ].includes(role);

  const handleRunSchemaScan = async () => {
    const client = getSupabase();
    const tables = [
      'members',
      'visitors',
      'finance_donations',
      'prayers',
      'prayer_chain_slots',
      'cottage_area_circuits',
      'church_settings'
    ];
    if (!client) {
      setSchemaHealth(tables.map((t) => ({ table: t, ok: false, note: 'Offline' })));
      return;
    }
    setCheckingSchema(true);
    try {
      const results = await Promise.all(
        tables.map(async (tableName) => {
          try {
            const { error } = await client.from(tableName).select('id').limit(1);
            if (error) {
              return { table: tableName, ok: false, note: error.code || 'Missing / RLS' };
            }
            return { table: tableName, ok: true, note: 'Online' };
          } catch {
            return { table: tableName, ok: false, note: 'Error' };
          }
        })
      );
      setSchemaHealth(results);
    } finally {
      setCheckingSchema(false);
    }
  };

  const sectionTabs = [
    { id: 'profile',       label: 'Profile & Security', icon: User },
    { id: 'license',       label: 'License & Plan',     icon: ShieldCheck },
    { id: 'language',      label: 'Language & Display', icon: Languages },
    { id: 'church_config', label: 'Bank & UPI Config',  icon: Landmark },
    { id: 'vault',         label: 'Cloud Sync & Vault', icon: Database },
    { id: 'staff',         label: 'User Access',        icon: Key },
    { id: 'help',          label: 'Support & Contact Us', icon: HelpCircle }
  ].filter(tab => !isRestrictedSubTab(role, tab.id));

  const handleActivateLicense = async (e) => {
    e.preventDefault();
    setLicenseBusy(true);
    setLicenseFeedback(null);
    const res = await activateMobileLicense(licenseKeyInput);
    setLicenseBusy(false);
    if (res.success) {
      setLicenseState(res.licenseState);
      setLicenseKeyInput('');
      setLicenseFeedback({ ok: true, msg: 'Mobile license activated & bound to this device!' });
    } else {
      setLicenseFeedback({ ok: false, msg: res.error });
    }
  };

  const handleRefreshEntitlements = async () => {
    setLicenseBusy(true);
    setLicenseFeedback(null);
    const res = await refreshMobileEntitlements();
    setLicenseBusy(false);
    if (res.success) {
      setLicenseState(res.licenseState);
      setLicenseFeedback({ ok: true, msg: 'Entitlements refreshed from licensing server.' });
    } else {
      setLicenseFeedback({ ok: false, msg: res.error || 'Could not refresh entitlements offline.' });
    }
  };

  const handleSaveChurchIdentity = async (e) => {
    e.preventDefault();
    const updated = await saveChurchSettings(churchSettings);
    setChurchSettings(updated);
    setConfigSavedMsg('Church Identity, Bank & UPI settings saved and synced!');
    setTimeout(() => setConfigSavedMsg(''), 3000);
  };

  const handleSaveCloud = async () => {
    saveVaultCredentials(supabaseUrl, supabaseKey);
    setTestingConn(true);
    setConnStatus(null);
    const res = await testSupabaseConnection(supabaseUrl, supabaseKey);
    setTestingConn(false);
    setConnStatus(res.ok ? { ok: true, msg: 'Connected & verified with Supabase Cloud!' } : { ok: false, msg: res.error });
  };

  const handleManualSync = async () => {
    if (!isCloudConfigured) {
      setSyncMessage('Connect Supabase Cloud credentials first to run bidirectional sync.');
      return;
    }
    setSyncingNow(true);
    setSyncMessage('Running bidirectional Supabase sync...');
    try {
      const res = await bidirectionalSyncMembers();
      const formatted = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      localStorage.setItem('grace_last_synced_time', formatted);
      setLastSyncedTime(formatted);
      setSyncMessage(`Sync complete: ${res.pushed} pushed, ${res.pulled} pulled, ${res.merged.length} merged.`);
    } catch (err) {
      setSyncMessage(`Sync failed: ${err.message}`);
    } finally {
      setSyncingNow(false);
    }
  };

  const handleExportBackup = () => {
    const backup = {
      exportedAt: new Date().toISOString(),
      churchSettings,
      membersCount: safeCount('graceos_vault_members'),
      visitorsCount: safeCount('graceos_vault_visitors'),
      attendanceCount: safeCount('graceos_vault_attendance'),
      prayersCount: safeCount('graceos_prayers_cache')
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `graceos-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleAssignRole = (staffId, nextRole) => {
    const next = staffAccounts.map(s => s.id === staffId ? { ...s, role: nextRole } : s);
    setStaffAccounts(next);
    localStorage.setItem('graceos_staff_roster', JSON.stringify(next));
  };

  const handleToggleStaffActive = (staffId) => {
    const next = staffAccounts.map(s => s.id === staffId ? { ...s, active: !s.active } : s);
    setStaffAccounts(next);
    localStorage.setItem('graceos_staff_roster', JSON.stringify(next));
  };

  const handleSignOutClick = () => {
    if (onSignOut) {
      onSignOut();
    } else {
      clearSession();
      onClose?.();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md select-none">
      <button
        type="button"
        aria-label="Close settings"
        className="fixed inset-0 cursor-default"
        onClick={onClose}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="GraceOS SettingsHub"
        className="relative z-10 w-full max-w-md max-h-[85vh] flex flex-col rounded-3xl bg-[#10141e]/95 border border-white/15 shadow-[0_25px_60px_rgba(0,0,0,0.9)] overflow-hidden text-white animate-in fade-in zoom-in-95 duration-200"
      >
        {/* ── Fixed Header ─────────────────────────────────────────────────── */}
        <div className="shrink-0 flex items-center justify-between px-5 pt-4 pb-3 border-b border-white/10">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-black tracking-tight text-white truncate">
                GraceOS SettingsHub
              </h2>
              <span className="shrink-0 px-2 py-0.5 rounded-full bg-cyan-500/15 border border-cyan-400/30 text-[9px] font-black uppercase tracking-wider text-cyan-300">
                {role}
              </span>
            </div>
            <p className="text-[10px] text-slate-400 mt-0.5 truncate">
              {activeCampus?.name || 'Grace Central Cathedral'} &bull; {activeCampus?.city || 'Koduvai'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white flex items-center justify-center transition active:scale-90 cursor-pointer"
            aria-label={t('cancel')}
          >
            <X size={16} />
          </button>
        </div>

        {/* ── Fixed Horizontal Category Pill Bar ───────────────────────────── */}
        <div className="shrink-0 px-4 py-2.5 border-b border-white/10 bg-black/20 overflow-x-auto no-scrollbar">
          <div className="flex items-center gap-1.5 w-max">
            {sectionTabs.map(tab => {
              const Icon = tab.icon;
              const isCurrent = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition cursor-pointer active:scale-95 ${
                    isCurrent
                      ? 'bg-cyan-400 text-slate-950 shadow-md shadow-cyan-400/20'
                      : 'bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white border border-white/10'
                  }`}
                >
                  <Icon size={13} />
                  <span>{translateLabel(tab.label)}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* ── Scrollable Body (Invisible Scrollbars) ───────────────────────── */}
        <div className="flex-1 overflow-y-auto no-scrollbar p-5 space-y-5 text-xs">

          {/* 1. PROFILE & SECURITY (ALL ROLES) */}
          {activeTab === 'profile' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/10 flex items-center gap-3.5">
                <div className="h-14 w-14 shrink-0 overflow-hidden rounded-full border-2 border-emerald-400/50 bg-emerald-500/15 flex items-center justify-center">
                  {userProfile?.avatar ? (
                    <img src={userProfile.avatar} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <span className="text-base font-black text-emerald-300">{getInitials(userProfile?.name)}</span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-black text-white truncate">{userProfile?.name || 'Raja D'}</h3>
                  <p className="text-[11px] text-cyan-300 font-semibold truncate">{role}</p>
                  <div className="flex items-center gap-2 text-[10px] text-slate-400 mt-0.5 truncate">
                    <Mail size={11} /> <span>{userProfile?.email || 'pastor.lead@graceos.org'}</span>
                  </div>
                  {userProfile?.mobileNumber && (
                    <div className="flex items-center gap-2 text-[10px] text-slate-400 mt-0.5">
                      <Phone size={11} /> <span>{userProfile.mobileNumber}</span>
                    </div>
                  )}
                </div>
                {onOpenProfile && (
                  <button
                    type="button"
                    onClick={onOpenProfile}
                    className="shrink-0 px-3 py-1.5 rounded-xl bg-cyan-500/20 border border-cyan-400/30 text-cyan-300 font-bold text-[11px] hover:bg-cyan-500/30 cursor-pointer"
                  >
                    Edit
                  </button>
                )}
              </div>

              <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/10 space-y-3">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                  App Lock &amp; Security
                </span>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <Fingerprint size={17} className="text-emerald-400" />
                    <div>
                      <span className="font-bold text-white block">Biometric / Fingerprint Unlock</span>
                      <span className="text-[10px] text-slate-400">Device biometric prompt on launch</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !biometricLock;
                      setBiometricLock(next);
                      localStorage.setItem('graceos_biometric_lock', String(next));
                    }}
                    className={`w-11 h-6 flex items-center rounded-full p-1 cursor-pointer transition-colors ${
                      biometricLock ? 'bg-emerald-500' : 'bg-white/20'
                    }`}
                  >
                    <div className={`bg-white w-4 h-4 rounded-full transition-transform ${
                      biometricLock ? 'translate-x-5' : 'translate-x-0'
                    }`} />
                  </button>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-white/10">
                  <div className="flex items-center gap-2.5">
                    <Key size={17} className="text-cyan-400" />
                    <div>
                      <span className="font-bold text-white block">4-Digit PIN Lock</span>
                      <span className="text-[10px] text-slate-400">Protect financial &amp; pastoral data</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !pinLock;
                      setPinLock(next);
                      localStorage.setItem('graceos_pin_lock', String(next));
                    }}
                    className={`w-11 h-6 flex items-center rounded-full p-1 cursor-pointer transition-colors ${
                      pinLock ? 'bg-cyan-500' : 'bg-white/20'
                    }`}
                  >
                    <div className={`bg-white w-4 h-4 rounded-full transition-transform ${
                      pinLock ? 'translate-x-5' : 'translate-x-0'
                    }`} />
                  </button>
                </div>

                {onOpenPassword && (
                  <button
                    type="button"
                    onClick={onOpenPassword}
                    className="w-full py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <LockKeyhole size={14} className="text-cyan-300" />
                    <span>{t('change_password')}</span>
                  </button>
                )}
              </div>

              {/* Campus Switcher */}
              <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/10 space-y-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <Building2 size={12} className="text-cyan-400" /> Active Campus Context
                </span>
                <div className="space-y-1">
                  {campuses.map(branch => {
                    const isActive = branch.id === activeCampus?.id;
                    return (
                      <button
                        key={branch.id}
                        type="button"
                        onClick={() => onSelectBranch?.(branch)}
                        className={`w-full px-3 py-2 rounded-xl border text-left flex items-center justify-between cursor-pointer ${
                          isActive
                            ? 'bg-emerald-500/15 border-emerald-400/40 text-white'
                            : 'bg-black/25 border-white/10 text-slate-300 hover:bg-white/5'
                        }`}
                      >
                        <span className="font-bold text-xs">{branch.name} ({branch.city})</span>
                        {isActive && <Check size={14} className="text-emerald-400" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* 1B. LICENSE & SUBSCRIPTION */}
          {activeTab === 'license' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/10 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                      License &amp; Subscription
                    </span>
                    <h3 className="text-sm font-black text-white mt-0.5">
                      {licenseState.churchName || 'Grace Central Cathedral'}
                    </h3>
                  </div>
                  <span className={`px-2.5 py-1 rounded-full text-[10px] font-black shrink-0 ${
                    licenseState.isActivated
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/35'
                      : 'bg-amber-500/20 text-amber-300 border border-amber-500/35'
                  }`}>
                    {getLicenseStatusLabel(licenseState)}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <div className="p-2.5 rounded-xl bg-black/30 border border-white/10">
                    <span className="text-[9px] uppercase text-slate-400 block">Validity</span>
                    <strong className="text-white font-mono">
                      {licenseState.isActivated && licenseState.expiresAt
                        ? new Date(licenseState.expiresAt).toLocaleDateString()
                        : `${licenseState.trialDaysRemaining ?? 30} days left`}
                    </strong>
                  </div>
                  <div className="p-2.5 rounded-xl bg-black/30 border border-white/10">
                    <span className="text-[9px] uppercase text-slate-400 block">Device ID</span>
                    <strong className="text-cyan-300 font-mono truncate block">
                      {licenseState.deviceId}
                    </strong>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {(licenseState.allowedProducts || ['grace_mobile']).map((slug) => (
                    <span
                      key={slug}
                      className="px-2 py-0.5 rounded-lg bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 text-[10px] font-mono font-bold"
                    >
                      {slug}
                    </span>
                  ))}
                </div>
              </div>

              {!licenseState.isActivated ? (
                <form onSubmit={handleActivateLicense} className="p-4 rounded-2xl bg-white/[0.04] border border-white/10 space-y-3">
                  <span className="font-bold text-white block">Activate 24-Character License Key</span>
                  <input
                    type="text"
                    value={licenseKeyInput}
                    onChange={(e) => setLicenseKeyInput(formatLicenseKeyInput(e.target.value))}
                    placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX"
                    maxLength={29}
                    className="w-full px-3 py-2.5 rounded-xl bg-black/40 border border-white/15 text-xs font-mono tracking-wider text-white uppercase focus:outline-none focus:border-cyan-400"
                    required
                  />
                  <button
                    type="submit"
                    disabled={licenseBusy}
                    className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition"
                  >
                    <ShieldCheck size={14} />
                    <span>{licenseBusy ? 'Verifying...' : 'Activate Mobile License'}</span>
                  </button>
                </form>
              ) : (
                <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-emerald-300 flex items-center gap-1.5">
                      <Check size={14} /> Verified License Certificate
                    </span>
                    <span className="text-[10px] font-mono text-slate-300">
                      {licenseState.licenseKey}
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-300">
                    Activated on {licenseState.activatedAt ? new Date(licenseState.activatedAt).toLocaleDateString() : 'this device'} &bull; Synced church-wide.
                  </p>
                  <button
                    type="button"
                    disabled={licenseBusy}
                    onClick={handleRefreshEntitlements}
                    className="w-full py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition"
                  >
                    <RefreshCw size={13} className={licenseBusy ? 'animate-spin' : ''} />
                    <span>{licenseBusy ? 'Refreshing...' : 'Refresh / Re-Verify Entitlements'}</span>
                  </button>
                </div>
              )}

              {licenseFeedback && (
                <div className={`p-3 rounded-xl border text-[11px] font-semibold flex items-center gap-2 ${
                  licenseFeedback.ok
                    ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                    : 'bg-rose-500/15 border-rose-500/30 text-rose-300'
                }`}>
                  {licenseFeedback.ok ? <Check size={14} /> : <AlertCircle size={14} />}
                  <span>{licenseFeedback.msg}</span>
                </div>
              )}
            </div>
          )}

          {/* 2. GLOBAL LANGUAGE & DISPLAY (ALL ROLES) */}
          {activeTab === 'language' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/10 space-y-3">
                <h4 className="text-xs font-black text-white flex items-center gap-2">
                  <Languages size={15} className="text-violet-400" />
                  <span>{translateLabel('Country & Local Language')}</span>
                </h4>

                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1.5">1. Select Country / Region</span>
                  <div className="flex flex-wrap gap-1.5">
                    {(countries || []).map((c) => (
                      <button
                        key={c.code}
                        type="button"
                        onClick={() => changeCountry?.(c.code)}
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold border cursor-pointer transition ${
                          selectedCountry === c.code
                            ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                            : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
                        }`}
                      >
                        {c.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1.5">2. Local Language</span>
                  <div className="grid grid-cols-2 gap-2">
                    {availableLanguages.map(lang => {
                      const isActive = currentLang === lang.code;
                      return (
                        <button
                          key={lang.code}
                          type="button"
                          onClick={() => changeLanguage(lang.code)}
                          className={`p-3 rounded-2xl border text-left flex items-center justify-between cursor-pointer transition ${
                            isActive
                              ? 'bg-emerald-500/20 border-emerald-400/50 text-white'
                              : 'bg-white/[0.03] border-white/10 text-slate-300 hover:bg-white/[0.07]'
                          }`}
                        >
                          <div>
                            <span className="text-xs font-bold block">{lang.nativeName}</span>
                            <span className="text-[10px] text-slate-400">{lang.name}</span>
                          </div>
                          {isActive && (
                            <span className="px-1.5 py-0.5 rounded-full bg-emerald-500/25 text-emerald-300 text-[9px] font-black flex items-center gap-0.5">
                              <Check size={11} /> Active
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white flex items-center gap-1.5">
                    <Palette size={14} className="text-cyan-400" />
                    Theme &amp; Accent
                  </span>
                  <div className="flex gap-1.5">
                    {['#06b6d4', '#10b981', '#f59e0b', '#f43f5e', '#8b5cf6'].map(color => (
                      <button
                        key={color}
                        type="button"
                        onClick={() => themeEngine.handleSelectAccent?.(color)}
                        className={`h-5 w-5 rounded-full border cursor-pointer ${
                          (themeEngine.selectedAccent || theme?.accent) === color ? 'border-white ring-2 ring-white/40' : 'border-white/20'
                        }`}
                        style={{ backgroundColor: color }}
                      />
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-white/10">
                  <div>
                    <span className="font-bold text-white block">Compact Density</span>
                    <span className="text-[10px] text-slate-400">Tighter spacing on small mobile screens</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !compactDensity;
                      setCompactDensity(next);
                      localStorage.setItem('graceos_compact_density', String(next));
                    }}
                    className={`w-11 h-6 flex items-center rounded-full p-1 cursor-pointer transition-colors ${
                      compactDensity ? 'bg-cyan-500' : 'bg-white/20'
                    }`}
                  >
                    <div className={`bg-white w-4 h-4 rounded-full transition-transform ${
                      compactDensity ? 'translate-x-5' : 'translate-x-0'
                    }`} />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 3. CHURCH IDENTITY, BANK & UPI GIVING CONFIG */}
          {activeTab === 'church_config' && (
            <form onSubmit={handleSaveChurchIdentity} className="space-y-3.5">
              <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/10 space-y-2.5">
                <span className="text-[10px] font-black uppercase tracking-wider text-cyan-300 block">
                  Church Identity &amp; 80G Trust Details
                </span>
                <input
                  type="text"
                  value={churchSettings.church_name || ''}
                  onChange={(e) => setChurchSettings({ ...churchSettings, church_name: e.target.value })}
                  placeholder="Church Name"
                  className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/15 text-xs text-white"
                />
                <input
                  type="text"
                  value={churchSettings.geofence_config?.campuses?.[0]?.name || ''}
                  onChange={(e) => {
                    const prevCampuses = Array.isArray(churchSettings.geofence_config?.campuses) && churchSettings.geofence_config.campuses.length
                      ? churchSettings.geofence_config.campuses
                      : [{ id: 'HQ', name: '', lat: 10.9982, lng: 77.4526 }];
                    const updatedCampuses = [{ ...prevCampuses[0], name: e.target.value }, ...prevCampuses.slice(1)];
                    setChurchSettings({
                      ...churchSettings,
                      geofence_config: { ...churchSettings.geofence_config, campuses: updatedCampuses }
                    });
                  }}
                  placeholder="Primary Campus Name"
                  className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/15 text-xs text-white"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={churchSettings.locale_settings?.currency || 'INR'}
                    onChange={(e) => setChurchSettings({
                      ...churchSettings,
                      locale_settings: { ...churchSettings.locale_settings, currency: e.target.value }
                    })}
                    placeholder="Currency (INR)"
                    className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/15 text-xs font-mono text-white"
                  />
                  <input
                    type="text"
                    value={churchSettings.upi_vpa || ''}
                    onChange={(e) => setChurchSettings({
                      ...churchSettings,
                      upi_vpa: e.target.value
                    })}
                    placeholder="UPI ID (e.g. church@upi)"
                    className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/15 text-xs font-mono text-cyan-300"
                  />
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/10 space-y-2.5">
                <span className="text-[10px] font-black uppercase tracking-wider text-emerald-300 block">
                  Bank Account &amp; Live UPI QR Preview
                </span>
                <input
                  type="text"
                  value={churchSettings.bank_details?.accountName || ''}
                  onChange={(e) => setChurchSettings({
                    ...churchSettings,
                    bank_details: { ...churchSettings.bank_details, accountName: e.target.value }
                  })}
                  placeholder="Account Name"
                  className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/15 text-xs text-white"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={churchSettings.bank_details?.accountNumber || ''}
                    onChange={(e) => setChurchSettings({
                      ...churchSettings,
                      bank_details: { ...churchSettings.bank_details, accountNumber: e.target.value }
                    })}
                    placeholder="Account Number"
                    className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/15 text-xs font-mono text-white"
                  />
                  <input
                    type="text"
                    value={churchSettings.bank_details?.ifsc || ''}
                    onChange={(e) => setChurchSettings({
                      ...churchSettings,
                      bank_details: { ...churchSettings.bank_details, ifsc: e.target.value }
                    })}
                    placeholder="IFSC Code"
                    className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/15 text-xs font-mono text-white"
                  />
                </div>
                <div className="flex items-center gap-3 pt-1">
                  <div className="p-1.5 rounded-xl bg-white shrink-0">
                    <QRCodeSVG
                      value={`upi://pay?pa=${encodeURIComponent(churchSettings.upi_vpa || 'grace@upi')}&pn=${encodeURIComponent(churchSettings.church_name || 'GraceOS')}&cu=INR`}
                      size={56}
                    />
                  </div>
                  <p className="text-[10px] text-slate-300 leading-relaxed">
                    Synced immediately to Member Giving Portal &amp; 80G digital receipts across mobile and desktop.
                  </p>
                </div>
              </div>

              {configSavedMsg && (
                <p className="text-[11px] font-bold text-emerald-400">{configSavedMsg}</p>
              )}

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-cyan-400 text-slate-950 font-black text-xs cursor-pointer"
              >
                Save Church Bank &amp; UPI Config
              </button>
            </form>
          )}

          {/* 4. CLOUD SYNC & OFFLINE VAULT MANAGER */}
          {activeTab === 'vault' && (
            <div className="space-y-3.5">
              <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold flex items-center gap-1.5 text-white">
                    <Cloud size={14} className="text-cyan-400" />
                    Supabase Cloud Sync Status
                  </span>
                  <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${
                    isCloudConfigured
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                      : 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                  }`}>
                    {isCloudConfigured ? 'Connected' : 'Offline Vault Mode'}
                  </span>
                </div>

                {/* Record Counts */}
                <div className="grid grid-cols-3 gap-1.5 text-[10px] font-mono">
                  <div className="p-2 rounded-xl bg-black/30 border border-white/5">
                    Members: <strong className="text-white">{safeCount('graceos_vault_members') || syncMeta?.count || 0}</strong>
                  </div>
                  <div className="p-2 rounded-xl bg-black/30 border border-white/5">
                    Visitors: <strong className="text-cyan-300">{safeCount('graceos_vault_visitors')}</strong>
                  </div>
                  <div className="p-2 rounded-xl bg-black/30 border border-white/5">
                    Attendance: <strong className="text-emerald-300">{safeCount('graceos_vault_attendance')}</strong>
                  </div>
                  <div className="p-2 rounded-xl bg-black/30 border border-white/5">
                    Prayers: <strong className="text-amber-300">{safeCount('graceos_prayers_cache') || 5}</strong>
                  </div>
                  <div className="p-2 rounded-xl bg-black/30 border border-white/5 col-span-2">
                    Last Sync: <strong className="text-white">{lastSyncedTime || 'Not synced yet'}</strong>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={syncingNow}
                    onClick={handleManualSync}
                    className="py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw size={13} className={syncingNow ? 'animate-spin' : ''} />
                    <span>{syncingNow ? 'Syncing...' : 'Sync Now'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportBackup}
                    className="py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Download size={13} />
                    <span>Export Backup</span>
                  </button>
                </div>

                {syncMessage && <p className="text-[10px] text-cyan-300">{syncMessage}</p>}
              </div>

              {/* Share Church Join QR & Code Card */}
              {(() => {
                const churchConn = getActiveChurchConnection();
                const displayCode = churchConn.churchCode || activeCampus?.code || 'GRACE-7429';
                const joinToken = buildChurchJoinToken({
                  url: churchConn.url,
                  anonKey: churchConn.anonKey,
                  churchCode: displayCode,
                  churchName: activeCampus?.name || churchConn.churchName || 'Grace Central Cathedral',
                  branchId: activeCampus?.id || 'HQ',
                  licenseTier: licenseState?.planTier || 'MOBILE_ONLY'
                });
                return (
                  <div className="p-4 rounded-2xl bg-white/[0.04] border border-cyan-500/25 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-white text-xs flex items-center gap-1.5">
                        <QrCode size={13} className="text-cyan-400" /> Share Church Join QR
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[9px] font-black text-emerald-300">
                        {getLicenseStatusLabel(licenseState)}
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="p-1.5 rounded-xl bg-white shrink-0">
                        <QRCodeSVG value={joinToken} size={76} />
                      </div>
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div>
                          <span className="text-[9px] uppercase text-slate-400 block">6-Digit Church Code</span>
                          <strong className="text-sm font-black font-mono text-white tracking-wider">{displayCode}</strong>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const shareText = `Join ${activeCampus?.name || 'our church'} on GraceOS Mobile!\nChurch Code: ${displayCode}\nToken: ${joinToken}`;
                            if (navigator.share) {
                              navigator.share({ title: 'Join Church on GraceOS', text: shareText }).catch(() => {});
                            } else {
                              navigator.clipboard?.writeText(joinToken).catch(() => {});
                            }
                          }}
                          className="w-full py-1.5 px-2.5 rounded-xl bg-cyan-500/20 border border-cyan-400/30 text-cyan-200 text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Share2 size={11} />
                          <span>Share Invite / Copy Token</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {canRunSchemaCheck && (
                <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/10 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white text-xs flex items-center gap-1.5">
                      <Database size={13} className="text-cyan-400" /> Schema Health Check
                    </span>
                    <button
                      type="button"
                      disabled={checkingSchema}
                      onClick={handleRunSchemaScan}
                      className="px-2.5 py-1 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 text-[10px] font-bold flex items-center gap-1 cursor-pointer active:scale-95"
                    >
                      <RefreshCw size={11} className={checkingSchema ? 'animate-spin' : ''} />
                      <span>{checkingSchema ? 'Scanning...' : 'Scan Tables'}</span>
                    </button>
                  </div>

                  {schemaHealth.length > 0 && (
                    <div className="grid grid-cols-2 gap-1.5 text-[10px] font-mono">
                      {schemaHealth.map((row) => (
                        <div
                          key={row.table}
                          className="px-2 py-1.5 rounded-xl bg-black/30 border border-white/10 flex items-center justify-between gap-1"
                        >
                          <span className="truncate text-slate-300">{row.table}</span>
                          <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold shrink-0 ${
                            row.ok
                              ? 'bg-emerald-500/15 text-emerald-400'
                              : 'bg-amber-500/15 text-amber-400'
                          }`}>
                            {row.ok ? 'OK' : row.note}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/10 space-y-2">
                <span className="font-bold text-white block">Supabase Credentials</span>
                <input
                  type="url"
                  value={supabaseUrl}
                  onChange={(e) => setSupabaseUrl(e.target.value)}
                  placeholder="https://xyz.supabase.co"
                  className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/15 text-xs text-white"
                />
                <div className="relative">
                  <input
                    type={showKey ? 'text' : 'password'}
                    value={supabaseKey}
                    onChange={(e) => setSupabaseKey(e.target.value)}
                    placeholder="Supabase Anon Key"
                    className="w-full pl-3 pr-9 py-2 rounded-xl bg-black/40 border border-white/15 text-xs text-white"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey(!showKey)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                  >
                    {showKey ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>
                {connStatus && (
                  <div className={`p-2 rounded-xl text-[11px] flex items-center gap-1.5 ${
                    connStatus.ok ? 'bg-emerald-500/15 text-emerald-300' : 'bg-rose-500/15 text-rose-300'
                  }`}>
                    {connStatus.ok ? <Check size={13} /> : <AlertCircle size={13} />}
                    <span>{connStatus.msg}</span>
                  </div>
                )}
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={testingConn}
                    onClick={handleSaveCloud}
                    className="flex-1 py-2 rounded-xl bg-cyan-500 text-slate-950 font-bold text-xs cursor-pointer"
                  >
                    {testingConn ? 'Testing...' : 'Save & Verify'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowQR(!showQR)}
                    className="px-3 py-2 rounded-xl bg-white/10 text-white font-bold text-xs flex items-center gap-1 cursor-pointer"
                  >
                    <QrCode size={13} /> QR
                  </button>
                </div>
                {showQR && (
                  <div className="pt-2 flex justify-center">
                    <div className="p-2 rounded-xl bg-white">
                      <QRCodeSVG value={createPairingPayload({ campus: activeCampus?.name })} size={110} />
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 5. USER ACCESS & ROLE PERMISSIONS (SUPER_ADMIN ONLY) */}
          {activeTab === 'staff' && (
            <div className="space-y-3">
              <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/10 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white flex items-center gap-1.5">
                    <Users size={14} className="text-cyan-400" />
                    Staff &amp; Role Assignments
                  </span>
                  {onAddStaff && (
                    <button
                      type="button"
                      onClick={onAddStaff}
                      className="px-2.5 py-1 rounded-xl bg-cyan-400 text-slate-950 font-black text-[10px] cursor-pointer"
                    >
                      + Invite Staff
                    </button>
                  )}
                </div>

                <div className="space-y-2">
                  {staffAccounts.map(staff => (
                    <div key={staff.id} className="p-2.5 rounded-xl bg-black/30 border border-white/10 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <span className="font-bold text-xs text-white block truncate">{staff.name}</span>
                        <button
                          type="button"
                          onClick={() => handleToggleStaffActive(staff.id)}
                          className={`text-[10px] font-bold cursor-pointer ${staff.active ? 'text-emerald-400' : 'text-rose-400'}`}
                        >
                          {staff.active ? 'Active Access' : 'Suspended'}
                        </button>
                      </div>
                      <select
                        value={staff.role}
                        onChange={(e) => handleAssignRole(staff.id, e.target.value)}
                        className="px-2 py-1 rounded-lg bg-slate-900 border border-white/15 text-[10px] font-bold text-cyan-300"
                      >
                        <option value={ROLES.SUPER_ADMIN}>SUPER_ADMIN</option>
                        <option value={ROLES.PASTOR}>PASTOR</option>
                        <option value={ROLES.ADMIN_STAFF}>ADMIN_STAFF</option>
                        <option value={ROLES.FINANCE_OFFICER}>FINANCE_OFFICER</option>
                        <option value={ROLES.LEADER}>LEADER</option>
                        <option value={ROLES.MEMBER}>MEMBER</option>
                      </select>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 6. IN-APP SUPPORT & A-TO-Z HELP BOOK (ALL ROLES) */}
          {activeTab === 'help' && (
            <HelpSupportPage theme={theme} />
          )}

          {/* ── Sign Out Footer ────────────────────────────────────────────── */}
          <div className="pt-3 border-t border-white/10">
            <button
              type="button"
              onClick={handleSignOutClick}
              className="w-full py-3 rounded-2xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/30 text-rose-300 font-black text-xs flex items-center justify-center gap-2 cursor-pointer active:scale-98 transition"
            >
              <LogOut size={15} />
              <span>{t('sign_out')}</span>
            </button>
          </div>

        </div>
      </div>
    </div>
  );
}
