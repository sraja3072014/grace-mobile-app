// src/components/auth/LoginPage.jsx
import { useState, useEffect } from 'react';
import {
  Lock, User, ArrowRight, Sparkles, QrCode, Mail, Phone, Building2, Shield, X, CheckCircle2, KeyRound
} from 'lucide-react';
import { getSupabase } from '../../utils/supabaseClient';
import { saveSession } from '../../utils/authSession';
import { ROLES } from '../../utils/accessControl';
import { sanitizeMemberPayload } from '../../utils/schemaSanitizer';
import { getActiveChurchConnection, resolveStaffInviteCode } from '../../lib/supabase';
import ChurchConnectModal from './ChurchConnectModal';
import HomeGpsPicker from '../common/HomeGpsPicker';

const MASTER_USERNAMES = ['pastor.lead', 'admin'];
const MASTER_PASSWORD = 'Grace@2026';

export default function LoginPage({
  onLoginSuccess,
  onOpenPairing,
  initialMode = 'signin',
  branches = [],
  onClose
}) {
  const [mode, setMode] = useState(initialMode === 'signup' ? 'signup' : 'signin');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');

  // Active church connection state
  const [churchConn, setChurchConn] = useState(getActiveChurchConnection);
  const [connectModalOpen, setConnectModalOpen] = useState(false);
  const [connectModalTab, setConnectModalTab] = useState('join');

  // Sign-Up fields (Zero-OAuth, frictionless, security-hardened)
  const [fullName, setFullName] = useState('');
  const [signUpEmail, setSignUpEmail] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showInviteInput, setShowInviteInput] = useState(false);
  const [staffInviteCode, setStaffInviteCode] = useState('');
  const [homeGps, setHomeGps] = useState({ latitude: null, longitude: null, gps_coordinates: '', maps_url: '' });

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    const refreshConn = () => setChurchConn(getActiveChurchConnection());
    window.addEventListener('grace_church_connection_updated', refreshConn);
    return () => window.removeEventListener('grace_church_connection_updated', refreshConn);
  }, []);

  const handleLogin = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    setLoading(true);

    const cleanIdentifier = identifier.trim().toLowerCase();

    // ── 1. Offline Master Fallback ─────────────────────────────────────────
    if (MASTER_USERNAMES.includes(cleanIdentifier) && password === MASTER_PASSWORD) {
      try {
        const user = saveSession({
          id: 'MASTER-OFFLINE-PASTOR-LEAD',
          email: 'pastor.lead@graceos.org',
          name: 'Pastor Raja S',
          role: ROLES.SUPER_ADMIN,
        });
        onLoginSuccess?.(user);
      } catch (err) {
        setErrorMsg(err.message || 'Session error. Please try again.');
      } finally {
        setLoading(false);
      }
      return;
    }

    // ── 2. Supabase Cloud Authentication ───────────────────────────────────
    try {
      const client = getSupabase();
      if (!client) {
        throw new Error('Not linked to a church database yet. Tap "Link Church QR / Code" or use Demo Mode.');
      }
      const emailToUse = cleanIdentifier.includes('@')
        ? cleanIdentifier
        : `${cleanIdentifier}@graceos.org`;

      const { data, error } = await client.auth.signInWithPassword({
        email: emailToUse,
        password,
      });
      if (error) throw error;

      const user = saveSession(data.user);
      onLoginSuccess?.(user);
    } catch (err) {
      setErrorMsg(err.message || 'Invalid credentials. Please verify your email & password.');
    } finally {
      setLoading(false);
    }
  };

  // ── Self-Service Sign Up (Security-Hardened: Defaults to MEMBER unless valid Staff Invite Code) ──
  const handleSignUp = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const cleanName = fullName.trim();
    const cleanEmail = signUpEmail.trim().toLowerCase();
    const cleanPhone = mobileNumber.trim();

    if (!cleanName || !cleanEmail || !cleanPhone) {
      setErrorMsg('Please fill in Full Name, Email Address, and Mobile Number.');
      return;
    }
    if (!homeGps.gps_coordinates) {
      setErrorMsg('Please capture your Home GPS location or paste a Google Maps pin link.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      let assignedRole = ROLES.MEMBER;
      let assignedCampus = churchConn.churchName || branches?.[0]?.name || 'Grace Central Cathedral (HQ)';

      if (staffInviteCode.trim()) {
        const inviteMatch = await resolveStaffInviteCode(staffInviteCode.trim());
        if (!inviteMatch) {
          setErrorMsg('Invalid 6-digit Staff Invite Code. Leave blank to register as a Church Member.');
          setLoading(false);
          return;
        }
        assignedRole = inviteMatch.role || ROLES.LEADER;
        assignedCampus = inviteMatch.branchName || assignedCampus;
      }

      const client = getSupabase();
      const memId = `MEM-${Date.now()}`;
      const famId = `FAM-${Math.floor(1000 + Math.random() * 9000)}`;
      const sanitizedMember = sanitizeMemberPayload({
        id: memId,
        family_id: famId,
        family_name: `${cleanName} & Household`,
        head_name: cleanName,
        name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        campus: assignedCampus,
        household_role: assignedRole === ROLES.MEMBER ? 'Head of Family' : assignedRole,
        latitude: homeGps.latitude,
        longitude: homeGps.longitude,
        gps_coordinates: homeGps.gps_coordinates,
        maps_url: homeGps.maps_url,
        is_baptized: false,
        status: 'Active',
        raw_payload: {
          role: assignedRole,
          campus: assignedCampus,
          selfRegistered: true
        }
      });

      try {
        const cached = JSON.parse(localStorage.getItem('graceos_vault_members') || '[]');
        const nextList = [sanitizedMember, ...(Array.isArray(cached) ? cached : [])];
        localStorage.setItem('graceos_vault_members', JSON.stringify(nextList));
      } catch {
        // ignore storage errors
      }

      if (client) {
        const { data, error } = await client.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            data: {
              name: cleanName,
              phone: cleanPhone,
              role: assignedRole,
              campus: assignedCampus
            }
          }
        });
        if (error) throw error;

        await client.from('members').upsert(sanitizedMember, { onConflict: 'id' }).catch(() => {});

        if (data?.session && data?.user) {
          const user = saveSession({
            ...data.user,
            name: cleanName,
            role: assignedRole,
            mobileNumber: cleanPhone,
            organizationName: assignedCampus
          });
          onLoginSuccess?.(user);
          return;
        }

        setSuccessMsg('Account created! Check your email or sign in below.');
        setIdentifier(cleanEmail);
        setPassword('');
        setConfirmPassword('');
        setMode('signin');
      } else {
        const user = saveSession({
          id: memId,
          email: cleanEmail,
          name: cleanName,
          role: assignedRole,
          mobileNumber: cleanPhone,
          organizationName: assignedCampus
        });
        onLoginSuccess?.(user);
      }
    } catch (err) {
      setErrorMsg(err.message || 'Unable to create account. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // ── 3. Offline Demo Mode ─────────────────────────────────────────────────
  const handleDemoLogin = () => {
    try {
      const user = saveSession({
        id: 'DEMO-OFFLINE-PASTOR',
        name: 'GraceOS Demo',
        email: '',
        role: ROLES.DEMO,
        isDemoMode: true,
      });
      onLoginSuccess?.(user);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to start demo mode.');
    }
  };

  const inputClass =
    'w-full pl-10 pr-4 py-2.5 bg-white/5 border border-white/10 rounded-2xl text-white placeholder-slate-500 text-xs focus:outline-none focus:border-cyan-400 transition';

  return (
    <div className="min-h-screen bg-[#0a0d14] flex flex-col justify-center px-6 py-10 relative overflow-y-auto no-scrollbar select-none">
      {/* Ambient glows */}
      <div className="absolute top-1/4 -left-20 w-80 h-80 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 -right-20 w-80 h-80 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Close member login"
          className="fixed top-5 right-5 z-20 p-2.5 rounded-full bg-white/10 border border-white/15 text-slate-200 hover:text-white cursor-pointer"
        >
          <X size={18} />
        </button>
      )}

      {/* Header / Logo */}
      <div className="sm:mx-auto sm:w-full sm:max-w-md relative z-10">
        <div className="flex justify-center">
          <div className="w-14 h-14 rounded-3xl bg-gradient-to-tr from-cyan-500 to-teal-400 flex items-center justify-center text-slate-950 font-black text-xl shadow-xl shadow-cyan-500/20">
            GC
          </div>
        </div>
        <h2 className="mt-4 text-center text-2xl font-black tracking-tight text-white">
          GraceOS Mobile
        </h2>
        <p className="mt-1 text-center text-xs text-slate-400">Zero-Config Church &amp; Shepherding App</p>
      </div>

      {/* Card */}
      <div className="mt-5 sm:mx-auto sm:w-full sm:max-w-md relative z-10">
        <div className="bg-[#10141e]/90 backdrop-blur-2xl py-6 px-6 shadow-2xl rounded-3xl border border-white/10 sm:px-8">

          {/* Active Church Connection Pill */}
          <div className="mb-4 p-2.5 rounded-2xl bg-black/35 border border-white/10 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Building2 size={14} className={churchConn.isConnected ? 'text-emerald-400 shrink-0' : 'text-amber-400 shrink-0'} />
              <span className="text-[11px] font-bold truncate text-slate-200">
                {churchConn.isConnected
                  ? `Connected: ${churchConn.churchName || 'Grace Cathedral'}${churchConn.churchCode ? ` (${churchConn.churchCode})` : ''}`
                  : 'Not Linked to a Church Yet'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => { setConnectModalTab('join'); setConnectModalOpen(true); }}
              className="shrink-0 px-2.5 py-1 rounded-xl bg-cyan-500/15 border border-cyan-400/30 text-cyan-300 text-[10px] font-extrabold cursor-pointer hover:bg-cyan-500/25"
            >
              Link QR / Code
            </button>
          </div>

          {/* Sign In | Sign Up Segmented Toggle */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-black/40 border border-white/10 mb-5">
            <button
              type="button"
              onClick={() => { setMode('signin'); setErrorMsg(''); }}
              className={`py-2 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                mode === 'signin' ? 'bg-cyan-400 text-slate-950 shadow-sm' : 'text-slate-300 hover:text-white'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => { setMode('signup'); setErrorMsg(''); setSuccessMsg(''); }}
              className={`py-2 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                mode === 'signup' ? 'bg-emerald-400 text-slate-950 shadow-sm' : 'text-slate-300 hover:text-white'
              }`}
            >
              Sign Up
            </button>
          </div>

          {errorMsg && (
            <div className="mb-4 p-3 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs font-semibold">
              {errorMsg}
            </div>
          )}

          {successMsg && (
            <div className="mb-4 p-3 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 size={15} className="shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {mode === 'signin' ? (
            <form className="space-y-4" onSubmit={handleLogin}>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  Email / Username
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                    <User size={16} />
                  </div>
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="pastor.lead or email"
                    autoComplete="username"
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">Password</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                    <Lock size={16} />
                  </div>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    autoComplete="current-password"
                    className={inputClass}
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full mt-2 py-3 px-4 rounded-2xl bg-gradient-to-r from-cyan-400 to-teal-400 hover:brightness-105 active:scale-[0.98] text-slate-950 font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-cyan-400/20 transition cursor-pointer disabled:opacity-60 disabled:cursor-wait"
              >
                <span>{loading ? 'Authenticating…' : 'Sign In'}</span>
                <ArrowRight size={15} />
              </button>
            </form>
          ) : (
            <form className="space-y-3" onSubmit={handleSignUp}>
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">Full Name *</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                    <User size={15} />
                  </div>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Bro. Samuel Raj"
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">Email Address *</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                    <Mail size={15} />
                  </div>
                  <input
                    type="email"
                    required
                    value={signUpEmail}
                    onChange={(e) => setSignUpEmail(e.target.value)}
                    placeholder="samuel@church.org"
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">Mobile Number *</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                    <Phone size={15} />
                  </div>
                  <input
                    type="tel"
                    required
                    value={mobileNumber}
                    onChange={(e) => setMobileNumber(e.target.value)}
                    placeholder="+91 98765 43210"
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-300 mb-1">Password *</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                      <Lock size={14} />
                    </div>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Min 6 chars"
                      className="w-full pl-9 pr-3 py-2.5 bg-white/5 border border-white/10 rounded-2xl text-white placeholder-slate-500 text-xs focus:outline-none focus:border-cyan-400"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-300 mb-1">Confirm *</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                      <Lock size={14} />
                    </div>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Repeat"
                      className="w-full pl-9 pr-3 py-2.5 bg-white/5 border border-white/10 rounded-2xl text-white placeholder-slate-500 text-xs focus:outline-none focus:border-cyan-400"
                    />
                  </div>
                </div>
              </div>

              {/* Mandatory Home GPS / Google Map Pin */}
              <HomeGpsPicker
                required
                label="Home GPS / Google Map Pin"
                value={homeGps.gps_coordinates}
                mapsUrl={homeGps.maps_url}
                onChange={setHomeGps}
              />

              {/* Optional Collapsed Staff Invite Code */}
              <div>
                <button
                  type="button"
                  onClick={() => setShowInviteInput((v) => !v)}
                  className="text-[11px] font-bold text-cyan-400 hover:text-cyan-300 flex items-center gap-1 cursor-pointer"
                >
                  <Shield size={12} />
                  <span>{showInviteInput ? 'Hide Staff Invite Code' : 'Have a Pastor / Leader Invite Code?'}</span>
                </button>
                {showInviteInput && (
                  <input
                    type="text"
                    value={staffInviteCode}
                    onChange={(e) => setStaffInviteCode(e.target.value.toUpperCase())}
                    placeholder="Enter 6-Digit Staff Invite Code (optional)"
                    maxLength={10}
                    className="mt-1.5 w-full px-3 py-2 bg-black/40 border border-cyan-400/30 rounded-xl text-white font-mono text-xs uppercase focus:outline-none"
                  />
                )}
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full mt-2 py-3 px-4 rounded-2xl bg-gradient-to-r from-emerald-400 to-teal-400 hover:brightness-105 active:scale-[0.98] text-slate-950 font-black text-xs flex items-center justify-center gap-2 shadow-lg shadow-emerald-400/20 transition cursor-pointer disabled:opacity-60 disabled:cursor-wait"
              >
                <span>{loading ? 'Creating Account…' : 'Create GraceOS Account'}</span>
                <ArrowRight size={15} />
              </button>
            </form>
          )}

          {/* Bottom Utility Triggers */}
          <div className="mt-5 border-t border-white/5 pt-4 space-y-2">
            <button
              type="button"
              onClick={() => { setConnectModalTab('join'); setConnectModalOpen(true); }}
              className="w-full py-2 px-4 rounded-2xl bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/25 text-cyan-300 font-bold text-xs flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <QrCode size={13} />
              <span>Join Church via QR / 6-Digit Code</span>
            </button>

            <button
              type="button"
              onClick={() => { setConnectModalTab('setup'); setConnectModalOpen(true); }}
              className="w-full py-2 px-4 rounded-2xl bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/25 text-emerald-300 font-bold text-xs flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <KeyRound size={13} />
              <span>Setup New Church (Senior Pastor 24-Key)</span>
            </button>

            <button
              type="button"
              onClick={handleDemoLogin}
              className="w-full py-2.5 px-4 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 font-semibold text-xs flex items-center justify-center gap-2 transition active:scale-[0.98] cursor-pointer"
            >
              <Sparkles size={14} className="text-amber-400" />
              <span>Continue in Offline Demo Mode</span>
            </button>

            {onOpenPairing && (
              <button
                type="button"
                onClick={onOpenPairing}
                className="w-full py-1.5 px-4 rounded-2xl text-slate-400 font-semibold text-[11px] flex items-center justify-center gap-1.5 transition hover:text-cyan-300 cursor-pointer"
              >
                <QrCode size={12} />
                <span>Desktop Terminal QR Pairing</span>
              </button>
            )}
          </div>
        </div>

        <p className="mt-5 text-center text-[10px] text-slate-500 leading-relaxed">
          GraceOS Leadership Console &bull; Zero-Config Cloud Auth
        </p>
      </div>

      <ChurchConnectModal
        key={`${connectModalTab}-${connectModalOpen}`}
        isOpen={connectModalOpen}
        onClose={() => setConnectModalOpen(false)}
        initialTab={connectModalTab}
        onConnected={() => {
          setChurchConn(getActiveChurchConnection());
          setMode('signup');
        }}
        onFounderActivated={({ churchName: foundedName }) => {
          setSuccessMsg(`${foundedName} provisioned! Sign up or sign in as Senior Pastor.`);
        }}
      />
    </div>
  );
}
