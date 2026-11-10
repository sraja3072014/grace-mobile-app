import { useState } from 'react';
import { Download, HeartHandshake, QrCode } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import GlassCard from '../common/GlassCard';

const churchUpiId = import.meta.env.VITE_CHURCH_UPI_ID || '';
const churchPayeeName = import.meta.env.VITE_CHURCH_PAYEE_NAME || 'GraceOS Mobile';

function getGivingHistory(userProfile) {
  const identity = userProfile?.id || userProfile?.email;
  if (!identity) return [];

  try {
    const records = JSON.parse(localStorage.getItem(`grace_personal_giving_${identity}`) || '[]');
    return Array.isArray(records) ? records : [];
  } catch (error) {
    console.warn('[MemberGivingPortal] Unable to read personal giving history:', error);
    return [];
  }
}

function getReceiptUrl(value) {
  if (typeof value !== 'string' || !value) return null;
  try {
    const url = new URL(value, window.location.origin);
    return url.protocol === 'https:' || url.protocol === 'blob:' ? url.href : null;
  } catch {
    return null;
  }
}

export default function MemberGivingPortal({ userProfile }) {
  const [amount, setAmount] = useState('');
  const givingHistory = getGivingHistory(userProfile);
  const numericAmount = Number(amount);
  const upiIntent = churchUpiId
    ? `upi://pay?pa=${encodeURIComponent(churchUpiId)}&pn=${encodeURIComponent(churchPayeeName)}&cu=INR${numericAmount > 0 ? `&am=${numericAmount.toFixed(2)}` : ''}`
    : '';

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 px-1">
        <HeartHandshake size={18} className="text-emerald-400" />
        <h2 className="text-base font-extrabold">Personal Giving</h2>
      </div>

      <GlassCard className="space-y-4 p-4 text-white">
        <div>
          <h3 className="text-sm font-bold">Give securely with UPI</h3>
          <p className="mt-1 text-xs leading-relaxed text-white/70">
            Scan the QR code or open your UPI app. Confirm the recipient name before completing payment.
          </p>
        </div>
        {upiIntent ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-4">
            <label className="w-full text-xs font-semibold text-white/75">
              Optional amount (INR)
              <input
                type="number"
                min="1"
                step="1"
                inputMode="decimal"
                value={amount}
                onChange={event => setAmount(event.target.value)}
                className="mt-1.5 w-full rounded-xl border border-white/10 bg-slate-950/70 px-3 py-2 text-sm text-white"
              />
            </label>
            <QRCodeSVG value={upiIntent} size={176} level="M" includeMargin className="rounded-lg bg-white p-2" />
            <p className="text-center text-[11px] text-white/65">{churchPayeeName} · {churchUpiId}</p>
            <a
              href={upiIntent}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-emerald-400"
            >
              <QrCode size={15} />
              Open UPI app
            </a>
          </div>
        ) : (
          <p className="rounded-xl border border-amber-400/20 bg-amber-400/5 p-3 text-xs text-amber-100/80">
            UPI payments are not configured. The church must set its official VITE_CHURCH_UPI_ID before payments can be accepted.
          </p>
        )}
      </GlassCard>

      <GlassCard className="space-y-3 p-4 text-white">
        <div>
          <h3 className="text-sm font-bold">Your giving history</h3>
          <p className="mt-1 text-xs text-white/65">
            Church-verified contributions and available 80G receipts appear here.
          </p>
        </div>
        {givingHistory.length ? (
          <div className="space-y-2">
            {givingHistory.map((record, index) => {
              const receiptUrl = getReceiptUrl(record.receiptUrl);
              return (
                <div
                  key={record.id || `${record.date || 'giving'}-${index}`}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 p-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold">{record.fund || 'Giving'}</p>
                    <p className="mt-1 text-[10px] text-white/55">{record.date || 'Date unavailable'}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-xs font-bold text-emerald-300">
                      {new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Number(record.amount) || 0)}
                    </p>
                    {receiptUrl && (
                      <a
                        href={receiptUrl}
                        download
                        className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-cyan-300 hover:text-cyan-200"
                      >
                        <Download size={11} /> 80G receipt
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="rounded-xl border border-white/10 bg-white/5 p-3 text-xs text-white/60">
            No personal giving records are available yet. Receipts are provided after the church verifies a contribution.
          </p>
        )}
      </GlassCard>
    </div>
  );
}
