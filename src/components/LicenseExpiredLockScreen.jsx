import { useState } from 'react';
import { ShieldAlert, ShieldCheck } from 'lucide-react';
import SupportContactCard from './SupportContactCard';
import {
  activateMobileLicense,
  formatLicenseKeyInput
} from '../utils/mobileLicenseManager';

export default function LicenseExpiredLockScreen({ licenseState, onActivated }) {
  const [licenseKey, setLicenseKey] = useState('');
  const [isActivating, setIsActivating] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const handleActivate = async (event) => {
    event.preventDefault();
    setIsActivating(true);
    setFeedback(null);

    try {
      const result = await activateMobileLicense(licenseKey);
      if (!result.success) {
        setFeedback({ ok: false, message: result.error });
        return;
      }
      onActivated(result.licenseState);
    } catch (error) {
      console.error('[License] Reactivation failed:', error);
      setFeedback({ ok: false, message: 'Unable to verify this license. Please try again.' });
    } finally {
      setIsActivating(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center overflow-y-auto bg-slate-950 px-4 py-8 text-white">
      <div className="w-full max-w-lg space-y-4">
        <header className="rounded-2xl border border-amber-300/20 bg-white/[0.04] p-5 text-center shadow-2xl shadow-black/30 backdrop-blur-xl">
          <ShieldAlert size={30} className="mx-auto text-amber-300" aria-hidden="true" />
          <h1 className="mt-3 text-lg font-black">License or trial expired</h1>
          <p className="mt-2 text-xs leading-relaxed text-slate-300">
            {licenseState?.isActivated
              ? 'Your Grace Mobile App license has expired. Contact support to renew, then activate your updated license key below.'
              : 'Your Grace Mobile App trial has ended. Contact support or enter a renewed license key to continue.'}
          </p>
        </header>

        <SupportContactCard softwareName="Grace Mobile App" renewalMessage />

        <form onSubmit={handleActivate} className="space-y-3 rounded-2xl border border-white/10 bg-white/[0.04] p-4 backdrop-blur-xl">
          <label htmlFor="expired-license-key" className="block text-xs font-bold text-slate-100">
            Activate a renewed license
          </label>
          <input
            id="expired-license-key"
            autoComplete="off"
            spellCheck="false"
            value={licenseKey}
            onChange={(event) => setLicenseKey(formatLicenseKeyInput(event.target.value))}
            placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX"
            maxLength={29}
            required
            className="min-h-11 w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2.5 font-mono text-xs tracking-wider text-white placeholder:text-slate-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
          />
          <button
            type="submit"
            disabled={isActivating}
            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-400 px-4 py-2 text-xs font-black text-slate-950 transition hover:bg-emerald-300 disabled:cursor-wait disabled:opacity-70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-200"
          >
            <ShieldCheck size={15} aria-hidden="true" />
            {isActivating ? 'Verifying license…' : 'Activate License'}
          </button>
          {feedback && (
            <p className={feedback.ok ? 'text-xs text-emerald-300' : 'text-xs text-rose-300'} role={feedback.ok ? 'status' : 'alert'}>
              {feedback.message}
            </p>
          )}
        </form>
      </div>
    </main>
  );
}
