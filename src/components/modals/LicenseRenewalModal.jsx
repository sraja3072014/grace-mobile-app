// src/components/modals/LicenseRenewalModal.jsx
import { useState } from 'react';
import { ShieldAlert, KeyRound, CheckCircle2, AlertCircle } from 'lucide-react';
import {
  activateMobileLicense,
  formatLicenseKeyInput
} from '../../utils/mobileLicenseManager';
import { saveCachedLicenseState } from '../../services/licenseService';

export default function LicenseRenewalModal({
  isOpen,
  licenseStatus,
  onRenewed
}) {
  const [licenseKey, setLicenseKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);

  if (!isOpen) return null;

  const handleRenew = async (e) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    const res = await activateMobileLicense(licenseKey);
    setBusy(false);

    if (!res.success) {
      setFeedback({ ok: false, msg: res.error });
      return;
    }

    const updated = saveCachedLicenseState({
      license_key: res.licenseState.licenseKey,
      plan_type: res.licenseState.planTier,
      status: 'ACTIVE',
      expires_at: res.licenseState.expiresAt,
      church_name: res.licenseState.churchName
    });

    setFeedback({ ok: true, msg: 'License verified and renewed! Resuming access...' });
    onRenewed?.(updated);
  };

  return (
    <div className="fixed inset-0 z-[95] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md select-none">
      <section
        role="dialog"
        aria-modal="true"
        className="relative z-10 w-full max-w-md max-h-[85vh] overflow-y-auto no-scrollbar rounded-3xl border border-amber-500/30 bg-[#10141e]/98 p-6 text-white shadow-2xl space-y-4"
      >
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
            <ShieldAlert size={22} />
          </div>
          <div>
            <h3 className="text-base font-black text-white">License / Trial Renewal Required</h3>
            <p className="text-[11px] text-slate-400">
              Status: <strong className="text-amber-300">{licenseStatus?.status || 'EXPIRED'}</strong>
              {licenseStatus?.expires_at ? ` • Expired ${new Date(licenseStatus.expires_at).toLocaleDateString()}` : ''}
            </p>
          </div>
        </div>

        <p className="text-xs text-slate-300 leading-relaxed">
          Your local church vault data is safely preserved. Enter a 24-character GraceOS Mobile (<strong className="text-emerald-300">GRACE-MOB-...</strong>) or Bundle (<strong className="text-cyan-300">GRACE-BND-...</strong>) license key to restore access.
        </p>

        {feedback && (
          <div className={`p-3 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
            feedback.ok
              ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
              : 'bg-rose-500/15 border-rose-500/30 text-rose-300'
          }`}>
            {feedback.ok ? <CheckCircle2 size={15} className="shrink-0" /> : <AlertCircle size={15} className="shrink-0" />}
            <span>{feedback.msg}</span>
          </div>
        )}

        <form onSubmit={handleRenew} className="space-y-3">
          <div>
            <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
              <KeyRound size={11} className="inline mr-1" /> 24-Character License Key
            </label>
            <input
              type="text"
              required
              maxLength={29}
              value={licenseKey}
              onChange={(e) => setLicenseKey(formatLicenseKeyInput(e.target.value))}
              placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX"
              className="w-full px-3 py-2.5 rounded-xl bg-black/40 border border-white/15 text-xs font-mono tracking-wider text-white uppercase focus:outline-none focus:border-cyan-400"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 rounded-2xl bg-emerald-400 hover:brightness-105 text-slate-950 font-black text-xs cursor-pointer active:scale-95 transition disabled:opacity-60"
          >
            {busy ? 'Verifying Key...' : 'Activate & Unlock Church App'}
          </button>
        </form>
      </section>
    </div>
  );
}
