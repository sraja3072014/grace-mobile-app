// src/components/auth/ChurchConnectModal.jsx
import { useState } from 'react';
import {
  X, QrCode, Building2, KeyRound, CheckCircle2, AlertCircle, Smartphone, MonitorSmartphone, Copy, Check
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import {
  configureChurchSupabase,
  parseChurchJoinToken,
  buildChurchJoinToken,
  generateChurchCode
} from '../../lib/supabase';
import {
  activateMobileLicense,
  formatLicenseKeyInput,
  stripLicenseKey
} from '../../utils/mobileLicenseManager';
import { ROLES } from '../../utils/accessControl';

export default function ChurchConnectModal({
  isOpen,
  onClose,
  initialTab = 'join', // 'join' | 'setup'
  onConnected,
  onFounderActivated
}) {
  const [tab, setTab] = useState(initialTab === 'setup' ? 'setup' : 'join');

  // Tab 1: Join Existing Church
  const [joinTokenInput, setJoinTokenInput] = useState('');
  const [manualCode, setManualCode] = useState('');
  const [manualUrl, setManualUrl] = useState('');
  const [manualKey, setManualKey] = useState('');
  const [showManualJoin, setShowManualJoin] = useState(false);

  // Tab 2: Setup New Church (Senior Pastor)
  const [edition, setEdition] = useState('MOBILE_ONLY'); // 'MOBILE_ONLY' | 'DESKTOP_AND_MOBILE'
  const [licenseKey, setLicenseKey] = useState('');
  const [churchName, setChurchName] = useState('');
  const [city, setCity] = useState('');
  const [setupUrl, setSetupUrl] = useState('');
  const [setupKey, setSetupKey] = useState('');
  const [provisionedInfo, setProvisionedInfo] = useState(null);
  const [copiedToken, setCopiedToken] = useState(false);

  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);

  if (!isOpen) return null;

  const handleJoinChurch = async (e) => {
    e.preventDefault();
    setFeedback(null);
    setBusy(true);
    try {
      let parsed = parseChurchJoinToken(joinTokenInput);
      if (!parsed && showManualJoin) {
        parsed = {
          url: manualUrl.trim(),
          anonKey: manualKey.trim(),
          churchCode: manualCode.trim().toUpperCase() || generateChurchCode(),
          churchName: 'Connected Church',
          licenseTier: 'MOBILE_ONLY'
        };
      }

      if (!parsed?.url || !parsed?.anonKey) {
        setFeedback({
          ok: false,
          msg: 'Paste a valid GRACE-LINK token, Pairing QR payload, or enter your Church Supabase URL & Key.'
        });
        setBusy(false);
        return;
      }

      const res = await configureChurchSupabase({
        url: parsed.url,
        anonKey: parsed.anonKey,
        churchCode: parsed.churchCode,
        churchName: parsed.churchName,
        edition: parsed.licenseTier || 'MOBILE_ONLY'
      });

      if (!res.ok) {
        setFeedback({ ok: false, msg: res.error });
        setBusy(false);
        return;
      }

      setFeedback({
        ok: true,
        msg: `Linked to ${res.connection.churchName} (${res.connection.churchCode})!`
      });
      onConnected?.(res.connection);
      setTimeout(() => onClose?.(), 700);
    } catch (err) {
      setFeedback({ ok: false, msg: err.message || 'Unable to link church.' });
    } finally {
      setBusy(false);
    }
  };

  const handleSetupNewChurch = async (e) => {
    e.preventDefault();
    setFeedback(null);

    const clean24 = stripLicenseKey(licenseKey);
    if (clean24.length !== 24) {
      setFeedback({
        ok: false,
        msg: 'Enter a valid 24-character license key (XXXX-XXXX-XXXX-XXXX-XXXX-XXXX).'
      });
      return;
    }

    if (edition === 'DESKTOP_AND_MOBILE' && clean24.startsWith('DESK')) {
      setFeedback({
        ok: false,
        msg: 'This license key does not include Mobile App access. Contact Super Admin to enable Mobile on your key.'
      });
      return;
    }

    setBusy(true);
    try {
      const generatedCode = generateChurchCode();
      const res = await configureChurchSupabase({
        url: setupUrl,
        anonKey: setupKey,
        churchCode: generatedCode,
        churchName: churchName.trim() || 'Grace Central Cathedral',
        licenseKey: formatLicenseKeyInput(clean24),
        edition
      });

      if (!res.ok) {
        setFeedback({ ok: false, msg: res.error });
        setBusy(false);
        return;
      }

      const licenseRes = await activateMobileLicense(clean24, res.client);
      if (!licenseRes.success) {
        setFeedback({ ok: false, msg: licenseRes.error });
        setBusy(false);
        return;
      }

      // Verify core tables & upsert HQ branch
      const client = res.client;
      if (client) {
        await Promise.allSettled([
          client.from('members').select('id').limit(1),
          client.from('branches').select('id').limit(1),
          client.from('staff').select('id').limit(1),
          client.from('visitors').select('id').limit(1),
          client.from('attendance').select('id').limit(1),
          client.from('church_settings').select('id').limit(1)
        ]);

        await client
          .from('branches')
          .upsert({
            id: 'HQ',
            code: generatedCode,
            name: churchName.trim() || 'Grace Central Cathedral',
            location: city.trim() || 'Headquarters',
            raw_payload: {
              is_hq: true,
              city: city.trim() || 'Headquarters',
              licenseTier: edition
            },
            updated_at: new Date().toISOString()
          })
          .catch(() => {});
      }

      const joinToken = buildChurchJoinToken({
        url: res.connection.url,
        anonKey: res.connection.anonKey,
        churchCode: generatedCode,
        churchName: res.connection.churchName,
        branchId: 'HQ',
        licenseTier: edition
      });

      setProvisionedInfo({
        churchCode: generatedCode,
        churchName: res.connection.churchName,
        edition,
        joinToken
      });

      setFeedback({
        ok: true,
        msg: `Church HQ provisioned & ${edition === 'MOBILE_ONLY' ? 'Mobile Standalone' : 'Desktop + Mobile Bundle'} activated!`
      });

      onConnected?.(res.connection);
      onFounderActivated?.({
        churchCode: generatedCode,
        churchName: res.connection.churchName,
        role: ROLES.SENIOR_PASTOR
      });
    } catch (err) {
      setFeedback({ ok: false, msg: err.message || 'Provisioning failed.' });
    } finally {
      setBusy(false);
    }
  };

  const handleCopyToken = () => {
    if (!provisionedInfo?.joinToken) return;
    navigator.clipboard?.writeText(provisionedInfo.joinToken).catch(() => {});
    setCopiedToken(true);
    setTimeout(() => setCopiedToken(false), 2000);
  };

  const inputClass =
    'w-full px-3 py-2 rounded-xl bg-black/40 border border-white/15 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md select-none">
      <button
        type="button"
        aria-label="Close church connect modal"
        className="fixed inset-0 cursor-default"
        onClick={onClose}
      />

      <section
        role="dialog"
        aria-modal="true"
        className="relative z-10 w-full max-w-md max-h-[85vh] overflow-y-auto no-scrollbar rounded-3xl border border-white/15 bg-[#10141e]/98 p-5 text-white shadow-2xl"
      >
        <header className="flex items-center justify-between pb-3 mb-3 border-b border-white/10">
          <div className="flex items-center gap-2">
            <QrCode size={18} className="text-cyan-400" />
            <h3 className="text-sm font-black">Church Connection Bridge</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full bg-white/10 text-slate-300 hover:text-white cursor-pointer"
          >
            <X size={15} />
          </button>
        </header>

        {/* Tab Switcher */}
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-black/40 border border-white/10 mb-4">
          <button
            type="button"
            onClick={() => { setTab('join'); setFeedback(null); }}
            className={`py-2 rounded-xl text-[11px] font-extrabold transition cursor-pointer ${
              tab === 'join' ? 'bg-cyan-400 text-slate-950' : 'text-slate-300 hover:text-white'
            }`}
          >
            Join Existing Church
          </button>
          <button
            type="button"
            onClick={() => { setTab('setup'); setFeedback(null); }}
            className={`py-2 rounded-xl text-[11px] font-extrabold transition cursor-pointer ${
              tab === 'setup' ? 'bg-emerald-400 text-slate-950' : 'text-slate-300 hover:text-white'
            }`}
          >
            Setup New Church
          </button>
        </div>

        {feedback && (
          <div className={`mb-3 p-3 rounded-xl border text-[11px] font-semibold flex items-center gap-2 ${
            feedback.ok
              ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
              : 'bg-rose-500/15 border-rose-500/30 text-rose-300'
          }`}>
            {feedback.ok ? <CheckCircle2 size={14} className="shrink-0" /> : <AlertCircle size={14} className="shrink-0" />}
            <span>{feedback.msg}</span>
          </div>
        )}

        {tab === 'join' ? (
          <form onSubmit={handleJoinChurch} className="space-y-3">
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Paste the <strong className="text-cyan-300">GRACE-LINK</strong> invite payload or Desktop Pairing QR shared by your Senior Pastor.
            </p>

            <div>
              <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                Church Join Token / QR Payload
              </label>
              <textarea
                rows={3}
                value={joinTokenInput}
                onChange={(e) => setJoinTokenInput(e.target.value)}
                placeholder="GRACE-LINK:... or graceos://pair/..."
                className={`${inputClass} font-mono resize-none`}
              />
            </div>

            <button
              type="button"
              onClick={() => setShowManualJoin((v) => !v)}
              className="text-[11px] font-bold text-cyan-400 hover:text-cyan-300 cursor-pointer"
            >
              {showManualJoin ? 'Hide Manual Church Code & URL' : '+ Enter 6-Digit Church Code & URL Manually'}
            </button>

            {showManualJoin && (
              <div className="space-y-2 p-3 rounded-2xl bg-white/[0.03] border border-white/10">
                <input
                  type="text"
                  value={manualCode}
                  onChange={(e) => setManualCode(e.target.value)}
                  placeholder="Church Code (e.g. GRACE-7429)"
                  className={`${inputClass} font-mono uppercase`}
                />
                <input
                  type="url"
                  value={manualUrl}
                  onChange={(e) => setManualUrl(e.target.value)}
                  placeholder="https://your-project.supabase.co"
                  className={inputClass}
                />
                <input
                  type="password"
                  value={manualKey}
                  onChange={(e) => setManualKey(e.target.value)}
                  placeholder="Supabase Anon Key"
                  className={inputClass}
                />
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 rounded-2xl bg-cyan-400 hover:brightness-105 text-slate-950 font-black text-xs cursor-pointer active:scale-95 transition disabled:opacity-60"
            >
              {busy ? 'Connecting Church...' : 'Link Church & Continue'}
            </button>
          </form>
        ) : provisionedInfo ? (
          <div className="space-y-3 text-center">
            <div className="p-3 rounded-2xl bg-emerald-500/15 border border-emerald-500/30">
              <span className="text-[10px] font-black uppercase text-emerald-300 block">
                HQ Church Code
              </span>
              <span className="text-xl font-black font-mono text-white tracking-wider">
                {provisionedInfo.churchCode}
              </span>
              <p className="text-[11px] text-slate-300 mt-0.5">{provisionedInfo.churchName}</p>
            </div>

            <div className="flex justify-center p-3 rounded-2xl bg-white">
              <QRCodeSVG value={provisionedInfo.joinToken} size={144} />
            </div>

            <button
              type="button"
              onClick={handleCopyToken}
              className="w-full py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {copiedToken ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
              <span>{copiedToken ? 'Copied Join Token!' : 'Copy Church Join Token'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="w-full py-2.5 rounded-2xl bg-emerald-400 text-slate-950 font-black text-xs cursor-pointer"
            >
              Proceed to Sign In / Sign Up
            </button>
          </div>
        ) : (
          <form onSubmit={handleSetupNewChurch} className="space-y-3">
            {/* Edition Selector Cards */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setEdition('MOBILE_ONLY')}
                className={`p-2.5 rounded-2xl border text-left transition cursor-pointer ${
                  edition === 'MOBILE_ONLY'
                    ? 'bg-emerald-500/15 border-emerald-400/50 text-white'
                    : 'bg-white/[0.03] border-white/10 text-slate-300'
                }`}
              >
                <Smartphone size={15} className="text-emerald-400 mb-1" />
                <span className="text-[11px] font-black block leading-tight">Mobile Only</span>
                <span className="text-[9px] text-slate-400 block mt-0.5">GRACE-MOB-...</span>
              </button>

              <button
                type="button"
                onClick={() => setEdition('DESKTOP_AND_MOBILE')}
                className={`p-2.5 rounded-2xl border text-left transition cursor-pointer ${
                  edition === 'DESKTOP_AND_MOBILE'
                    ? 'bg-cyan-500/15 border-cyan-400/50 text-white'
                    : 'bg-white/[0.03] border-white/10 text-slate-300'
                }`}
              >
                <MonitorSmartphone size={15} className="text-cyan-400 mb-1" />
                <span className="text-[11px] font-black block leading-tight">Desktop + Mobile</span>
                <span className="text-[9px] text-slate-400 block mt-0.5">GRACE-BND-...</span>
              </button>
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                <KeyRound size={10} className="inline mr-1" /> 24-Character License Key *
              </label>
              <input
                type="text"
                required
                maxLength={29}
                value={licenseKey}
                onChange={(e) => setLicenseKey(formatLicenseKeyInput(e.target.value))}
                placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX"
                className={`${inputClass} font-mono tracking-wider uppercase`}
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                  <Building2 size={10} className="inline mr-1" /> Church Name *
                </label>
                <input
                  type="text"
                  required
                  value={churchName}
                  onChange={(e) => setChurchName(e.target.value)}
                  placeholder="Grace Cathedral"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                  City / Location
                </label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Coimbatore"
                  className={inputClass}
                />
              </div>
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                Supabase Project URL *
              </label>
              <input
                type="url"
                required
                value={setupUrl}
                onChange={(e) => setSetupUrl(e.target.value)}
                placeholder="https://xyz.supabase.co"
                className={inputClass}
              />
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                Supabase Anon Key *
              </label>
              <input
                type="password"
                required
                value={setupKey}
                onChange={(e) => setSetupKey(e.target.value)}
                placeholder="eyJhbGciOi..."
                className={inputClass}
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 rounded-2xl bg-emerald-400 hover:brightness-105 text-slate-950 font-black text-xs cursor-pointer active:scale-95 transition disabled:opacity-60"
            >
              {busy ? 'Provisioning Church HQ...' : 'Provision & Activate Church'}
            </button>
          </form>
        )}
      </section>
    </div>
  );
}
