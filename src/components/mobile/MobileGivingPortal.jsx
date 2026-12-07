// src/components/mobile/MobileGivingPortal.jsx
import { useEffect, useState, useMemo } from 'react';
import {
  HeartHandshake, QrCode, Building, Banknote, Copy,
  Share2, Sparkles, ExternalLink, ShieldCheck,
  FileText, Clock, CheckCircle2, X, Printer
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { Share } from '@capacitor/share';
import confetti from 'canvas-confetti';
import GlassCard from '../common/GlassCard';
import {
  getCachedChurchSettings,
  subscribeToChurchSettings
} from '../../utils/settingsSyncEngine';
import { getSupabase } from '../../utils/supabaseClient';

const PRESET_AMOUNTS = [500, 1000, 2000, 5000, 10000];

function generateUuidV4() {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function generateReceiptCode() {
  const year = new Date().getFullYear();
  const suffix = Math.floor(1000 + Math.random() * 9000);
  return `REC-${year}-${suffix}`;
}

function numberToWords(num) {
  if (!num || isNaN(num)) return '';
  const a = ['', 'One ', 'Two ', 'Three ', 'Four ', 'Five ', 'Six ', 'Seven ', 'Eight ', 'Nine ', 'Ten ', 'Eleven ', 'Twelve ', 'Thirteen ', 'Fourteen ', 'Fifteen ', 'Sixteen ', 'Seventeen ', 'Eighteen ', 'Nineteen '];
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  function inWords(n) {
    if (n < 20) return a[n];
    const digit = n % 10;
    return b[Math.floor(n / 10)] + (digit ? ' ' + a[digit] : '');
  }

  const n = Math.floor(num);
  if (n === 0) return 'Zero';
  let str = '';
  if (Math.floor(n / 10000000) > 0) str += inWords(Math.floor(n / 10000000)) + ' Crore ';
  if (Math.floor((n % 10000000) / 100000) > 0) str += inWords(Math.floor((n % 10000000) / 100000)) + ' Lakh ';
  if (Math.floor((n % 100000) / 1000) > 0) str += inWords(Math.floor((n % 100000) / 1000)) + ' Thousand ';
  if (Math.floor((n % 1000) / 100) > 0) str += inWords(Math.floor((n % 1000) / 100)) + ' Hundred ';
  if (n % 100 > 0) str += (str !== '' ? 'and ' : '') + inWords(n % 100);
  return str.trim() + ' Rupees Only';
}

function normalizeDonationRecord(rec = {}) {
  return {
    ...rec,
    id: String(rec.id || generateUuidV4()),
    member_id: String(rec.member_id || ''),
    member_name: rec.member_name || rec.donor_name || 'Grace Believer',
    member_phone: rec.member_phone || rec.donor_phone || '',
    amount: Number(rec.amount || 0),
    category_id: rec.category_id || rec.category || 'tithe',
    category_label: rec.category_label || rec.category_name || rec.category_id || rec.category || 'Tithe',
    payment_mode: rec.payment_mode || 'UPI',
    transaction_ref: rec.transaction_ref || rec.reference_number || '',
    verification_status: rec.verification_status || rec.status || 'PENDING',
    receipt_number: rec.receipt_number || (String(rec.id || '').startsWith('TXN-') ? rec.id : generateReceiptCode()),
    created_at: rec.created_at || new Date().toISOString()
  };
}

function getStoredGivingHistory(storageKey) {
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey) || '[]');
    return Array.isArray(stored) ? stored.map(normalizeDonationRecord) : [];
  } catch (err) {
    void err;
    return [];
  }
}

export default function MobileGivingPortal({ userProfile = {} }) {
  const [settings, setSettings] = useState(() => getCachedChurchSettings());
  const [activeMode, setActiveMode] = useState('upi');
  const [selectedCategoryId, setSelectedCategoryId] = useState('tithe');
  const [amount, setAmount] = useState('');
  const [utrNumber, setUtrNumber] = useState('');
  const [bankRefId, setBankRefId] = useState('');
  const [cashEnvelope, setCashEnvelope] = useState('');
  const [cashService, setCashService] = useState('Sunday 1st Service');
  const [submitting, setSubmitting] = useState(false);
  const [copiedKey, setCopiedKey] = useState(null);
  const [selectedReceipt, setSelectedReceipt] = useState(null);

  const memberId = userProfile?.id || userProfile?.email || 'guest';
  const storageKey = `grace_personal_giving_${memberId}`;

  const [givingHistory, setGivingHistory] = useState(() => getStoredGivingHistory(storageKey));

  useEffect(() => {
    const unsub = subscribeToChurchSettings((updated) => {
      setSettings(updated);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    const client = getSupabase();
    if (!client) return undefined;

    let donationChannel = null;
    try {
      donationChannel = client
        .channel(`donations_realtime_${memberId}`)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'finance_donations' },
          (payload) => {
            if (!payload?.new) return;
            const updatedTx = normalizeDonationRecord(payload.new);

            setGivingHistory(prev => {
              const matches = prev.some(item => item.id === updatedTx.id);
              let nextList;
              if (matches) {
                nextList = prev.map(item => item.id === updatedTx.id ? { ...item, ...updatedTx } : item);
              } else if (String(updatedTx.member_id) === String(memberId)) {
                nextList = [updatedTx, ...prev];
              } else {
                return prev;
              }
              try {
                localStorage.setItem(storageKey, JSON.stringify(nextList));
              } catch (storageErr) {
                void storageErr;
              }
              return nextList;
            });
          }
        )
        .subscribe();
    } catch (err) {
      console.warn('[GivingPortal] Realtime donation subscription note:', err);
    }

    return () => {
      if (donationChannel) donationChannel.unsubscribe();
    };
  }, [memberId, storageKey]);

  const categories = useMemo(() => {
    const cats = settings?.giving_categories || [];
    return cats
      .filter(c => c.active !== false && c.is_active !== false)
      .map(c => ({
        id: c.id,
        label: c.label || c.name || 'Offering',
        taxDeductible: Boolean(c.taxDeductible ?? c.tax_deductible)
      }));
  }, [settings?.giving_categories]);

  const activeCategory = categories.find(c => c.id === selectedCategoryId) || categories[0] || {
    id: 'tithe',
    label: 'Tithe',
    taxDeductible: true
  };

  const churchName = settings?.church_name || 'Grace Central Cathedral';
  const upiVpa = settings?.upi_vpa || settings?.upi_config?.vpa || 'gracecathedral@upi';
  const payeeName = churchName;
  const bank = settings?.bank_details || {};

  const numAmount = parseFloat(amount) || 0;
  const upiDeepLink = useMemo(() => {
    const pa = encodeURIComponent(upiVpa);
    const pn = encodeURIComponent(payeeName);
    const tn = encodeURIComponent(`${activeCategory.label} - ${userProfile?.name || 'Grace Believer'}`);
    const amParam = numAmount > 0 ? `&am=${numAmount.toFixed(2)}` : '';
    return `upi://pay?pa=${pa}&pn=${pn}${amParam}&tn=${tn}&cu=INR`;
  }, [upiVpa, payeeName, activeCategory.label, userProfile?.name, numAmount]);

  const copyToClipboard = (text, key) => {
    try {
      navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch (err) {
      void err;
      alert(`Copied: ${text}`);
    }
  };

  const handleSubmitDonation = async (mode) => {
    if (!numAmount || numAmount <= 0) {
      alert('Please enter a valid giving amount.');
      return;
    }

    if (mode === 'upi' && !utrNumber.trim()) {
      alert('Please enter the 12-digit UPI UTR / Transaction Reference number after completing payment.');
      return;
    }

    setSubmitting(true);
    const recordUuid = generateUuidV4();
    const receiptNo = generateReceiptCode();
    const memberName = userProfile?.name || userProfile?.email || 'Grace Believer';
    const memberPhone = userProfile?.mobileNumber || userProfile?.phone || '';
    const paymentModeValue = mode === 'bank' ? 'BANK_TRANSFER' : mode.toUpperCase();
    const txRef = mode === 'upi'
      ? utrNumber.trim()
      : mode === 'bank'
        ? bankRefId.trim()
        : (cashEnvelope.trim() || `${cashService}`);

    const newRecord = normalizeDonationRecord({
      id: recordUuid,
      member_id: String(memberId),
      member_name: memberName,
      member_phone: memberPhone,
      amount: numAmount,
      category_id: activeCategory.id,
      category_label: activeCategory.label,
      payment_mode: paymentModeValue,
      transaction_ref: txRef,
      verification_status: 'VERIFIED',
      receipt_number: receiptNo,
      verified_at: new Date().toISOString(),
      created_at: new Date().toISOString()
    });

    try {
      const nextHistory = [newRecord, ...givingHistory];
      setGivingHistory(nextHistory);
      localStorage.setItem(storageKey, JSON.stringify(nextHistory));

      const client = getSupabase();
      if (client) {
        try {
          await client.from('finance_donations').upsert({
            id: newRecord.id,
            member_id: newRecord.member_id,
            member_name: newRecord.member_name,
            member_phone: newRecord.member_phone,
            amount: newRecord.amount,
            category_id: newRecord.category_id,
            payment_mode: newRecord.payment_mode,
            transaction_ref: newRecord.transaction_ref,
            verification_status: newRecord.verification_status,
            receipt_number: newRecord.receipt_number,
            verified_at: newRecord.verified_at,
            created_at: newRecord.created_at
          });
        } catch (cloudErr) {
          console.warn('[GivingPortal] Cloud donation push note:', cloudErr.message);
        }
      }

      try {
        confetti({
          particleCount: 70,
          spread: 60,
          origin: { y: 0.7 }
        });
      } catch (confettiErr) {
        void confettiErr;
      }

      setAmount('');
      setUtrNumber('');
      setBankRefId('');
      setCashEnvelope('');
      setSelectedReceipt(newRecord);
    } catch (err) {
      alert(`Submission failed: ${err.message}`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleShareReceipt = async (record) => {
    const dateStr = record.created_at ? new Date(record.created_at).toLocaleDateString() : '';
    const receiptDisplay = record.receipt_number || record.id;
    const shareText = `Official 80G Donation Receipt #${receiptDisplay}\nChurch: ${churchName}\nDonor: ${record.member_name}\nAmount: ₹${record.amount?.toLocaleString('en-IN')}\nCategory: ${record.category_label}\nMode: ${record.payment_mode}\nStatus: ${record.verification_status}\nDate: ${dateStr}`;

    try {
      await Share.share({
        title: `80G Giving Receipt - ${receiptDisplay}`,
        text: shareText,
        dialogTitle: 'Share Official Giving Receipt'
      });
    } catch (shareErr) {
      void shareErr;
      if (typeof navigator !== 'undefined' && navigator.share) {
        try {
          await navigator.share({
            title: `80G Giving Receipt - ${receiptDisplay}`,
            text: shareText
          });
        } catch (navErr) {
          void navErr;
        }
      } else {
        copyToClipboard(shareText, 'share');
        alert('Receipt text copied to clipboard!');
      }
    }
  };

  return (
    <div className="space-y-4 max-w-lg mx-auto pb-10 select-none">
      <div className="flex items-center justify-between px-1">
        <div>
          <h2 className="text-base font-black tracking-tight text-white flex items-center gap-2">
            <HeartHandshake size={18} className="text-emerald-400" />
            <span>Member Giving &amp; Tithes</span>
          </h2>
          <p className="text-[11px] text-slate-400 font-medium">
            {churchName} • 80G Tax-Exempt
          </p>
        </div>

        <span className="text-[10px] font-mono px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-400 font-bold border border-emerald-500/30 flex items-center gap-1">
          <ShieldCheck size={12} />
          <span>80G Certified</span>
        </span>
      </div>

      <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[#10141e]/90 border border-white/10">
        <button
          type="button"
          onClick={() => setActiveMode('upi')}
          className={`py-2 px-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
            activeMode === 'upi'
              ? 'bg-gradient-to-r from-cyan-500 to-teal-400 text-slate-950 font-black shadow-md'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          <QrCode size={14} />
          <span>UPI Apps</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveMode('bank')}
          className={`py-2 px-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
            activeMode === 'bank'
              ? 'bg-gradient-to-r from-cyan-500 to-teal-400 text-slate-950 font-black shadow-md'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          <Building size={14} />
          <span>NEFT / Bank</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveMode('cash')}
          className={`py-2 px-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
            activeMode === 'cash'
              ? 'bg-gradient-to-r from-cyan-500 to-teal-400 text-slate-950 font-black shadow-md'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          <Banknote size={14} />
          <span>Cash Log</span>
        </button>
      </div>

      <div className="space-y-1.5">
        <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 px-1">
          Select Purpose / Offering Category
        </label>
        <div className="grid grid-cols-3 gap-1.5">
          {categories.map((cat) => {
            const isSel = selectedCategoryId === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategoryId(cat.id)}
                className={`p-2.5 rounded-2xl text-left border transition active:scale-95 cursor-pointer ${
                  isSel
                    ? 'bg-cyan-500/20 border-cyan-400 text-white shadow-sm'
                    : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                }`}
              >
                <div className="text-xs font-bold truncate leading-tight">{cat.label}</div>
                <div className="text-[9px] font-mono opacity-60 mt-0.5">
                  {cat.taxDeductible ? '80G Eligible' : 'General'}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <GlassCard className="p-4 space-y-3 border-white/15">
        <div>
          <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
            Contribution Amount (INR ₹)
          </label>
          <div className="relative">
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-400">₹</span>
            <input
              type="number"
              min="1"
              step="1"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="Enter amount (e.g. 2500)"
              className="w-full pl-8 pr-4 py-2.5 rounded-2xl bg-slate-950/80 border border-white/15 text-white font-bold text-sm focus:outline-none focus:border-cyan-400 transition"
            />
          </div>
        </div>

        <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {PRESET_AMOUNTS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setAmount(String(preset))}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition whitespace-nowrap active:scale-95 cursor-pointer ${
                numAmount === preset
                  ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                  : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
              }`}
            >
              ₹{preset.toLocaleString('en-IN')}
            </button>
          ))}
        </div>

        {activeMode === 'upi' && (
          <div className="space-y-3 pt-2 border-t border-white/10">
            <div className="flex flex-col items-center gap-2 p-3 rounded-2xl bg-white/5 border border-white/10">
              <QRCodeSVG
                value={upiDeepLink}
                size={160}
                level="M"
                includeMargin
                className="rounded-xl bg-white p-2 shadow-md"
              />
              <p className="text-[11px] font-mono text-slate-300 text-center">
                {payeeName} • <span className="text-cyan-400 font-bold">{upiVpa}</span>
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'phonepe', label: 'PhonePe', scheme: 'phonepe://pay?', cls: 'bg-violet-500/20 border-violet-400/40 text-violet-200' },
                { id: 'gpay', label: 'GPay', scheme: 'tez://upi/pay?', cls: 'bg-sky-500/20 border-sky-400/40 text-sky-200' },
                { id: 'paytm', label: 'Paytm', scheme: 'paytmmp://pay?', cls: 'bg-cyan-500/20 border-cyan-400/40 text-cyan-200' }
              ].map((app) => {
                const appUrl = upiDeepLink.replace('upi://pay?', app.scheme);
                return (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => {
                      const opened = window.open(appUrl, '_system');
                      if (!opened) window.location.href = upiDeepLink;
                    }}
                    className={`py-2.5 px-2 rounded-2xl border text-xs font-black flex items-center justify-center gap-1 active:scale-95 transition cursor-pointer ${app.cls}`}
                  >
                    <ExternalLink size={12} />
                    <span>{app.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="p-3 rounded-2xl bg-white/5 border border-white/10 space-y-1.5">
              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                12-Digit UPI Transaction Reference / UTR Number
              </label>
              <input
                type="text"
                maxLength={24}
                value={utrNumber}
                onChange={(e) => setUtrNumber(e.target.value)}
                placeholder="e.g. 402812345678"
                className="w-full px-3 py-2 rounded-xl bg-slate-950/80 border border-white/15 text-xs text-white font-mono focus:outline-none focus:border-cyan-400"
              />
            </div>

            <button
              type="button"
              disabled={submitting}
              onClick={() => handleSubmitDonation('upi')}
              className="w-full py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 active:scale-98 text-slate-950 font-black text-xs flex items-center justify-center gap-2 shadow-lg transition cursor-pointer"
            >
              <Sparkles size={15} />
              <span>{submitting ? 'Generating 80G Receipt…' : 'Record UPI Payment & Generate Receipt'}</span>
            </button>
          </div>
        )}

        {activeMode === 'bank' && (
          <div className="space-y-3 pt-2 border-t border-white/10">
            <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 space-y-2 text-xs">
              <div className="flex justify-between items-center pb-1.5 border-b border-white/10">
                <span className="text-slate-400 text-[11px]">Account Name</span>
                <span className="font-bold text-white text-right">{bank.accountName || 'Grace Central Cathedral Trust'}</span>
              </div>

              <div className="flex justify-between items-center pb-1.5 border-b border-white/10">
                <span className="text-slate-400 text-[11px]">Account Number</span>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-emerald-400">{bank.accountNumber || '924010048291045'}</span>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(bank.accountNumber || '924010048291045', 'acc')}
                    className="p-1 rounded-lg bg-white/10 hover:bg-white/15 text-slate-300"
                  >
                    {copiedKey === 'acc' ? <span className="text-emerald-400 text-[10px]">Copied</span> : <Copy size={12} />}
                  </button>
                </div>
              </div>

              <div className="flex justify-between items-center pb-1.5 border-b border-white/10">
                <span className="text-slate-400 text-[11px]">Bank &amp; Branch</span>
                <span className="font-semibold text-white">{bank.bankName || 'SBI'} • {bank.branch || 'Koduvai'}</span>
              </div>

              <div className="flex justify-between items-center">
                <span className="text-slate-400 text-[11px]">IFSC Code</span>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-cyan-400">{bank.ifsc || 'SBIN0001234'}</span>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(bank.ifsc || 'SBIN0001234', 'ifsc')}
                    className="p-1 rounded-lg bg-white/10 hover:bg-white/15 text-slate-300"
                  >
                    {copiedKey === 'ifsc' ? <span className="text-emerald-400 text-[10px]">Copied</span> : <Copy size={12} />}
                  </button>
                </div>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-white/5 border border-white/10 space-y-1.5">
              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                NEFT / IMPS / RTGS UTR Reference ID
              </label>
              <input
                type="text"
                value={bankRefId}
                onChange={(e) => setBankRefId(e.target.value)}
                placeholder="e.g. SBIN426189201"
                className="w-full px-3 py-2 rounded-xl bg-slate-950/80 border border-white/15 text-xs text-white font-mono focus:outline-none focus:border-cyan-400"
              />
            </div>

            <button
              type="button"
              disabled={submitting}
              onClick={() => handleSubmitDonation('bank')}
              className="w-full py-3 rounded-2xl bg-cyan-400 hover:bg-cyan-300 active:scale-98 text-slate-950 font-black text-xs flex items-center justify-center gap-2 shadow-lg transition cursor-pointer"
            >
              <CheckCircle2 size={15} />
              <span>{submitting ? 'Recording Transfer…' : 'Record Bank Transfer for 80G Receipt'}</span>
            </button>
          </div>
        )}

        {activeMode === 'cash' && (
          <div className="space-y-3 pt-2 border-t border-white/10">
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                  Service
                </label>
                <select
                  value={cashService}
                  onChange={(e) => setCashService(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950/80 border border-white/15 text-xs font-semibold text-white"
                >
                  <option>Sunday 1st Service</option>
                  <option>Sunday 2nd Service</option>
                  <option>Youth Fellowship</option>
                  <option>Midweek Bible Study</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                  Envelope / Token No.
                </label>
                <input
                  type="text"
                  value={cashEnvelope}
                  onChange={(e) => setCashEnvelope(e.target.value)}
                  placeholder="e.g. ENV-42"
                  className="w-full px-3 py-2 rounded-xl bg-slate-950/80 border border-white/15 text-xs font-mono text-white"
                />
              </div>
            </div>

            <button
              type="button"
              disabled={submitting}
              onClick={() => handleSubmitDonation('cash')}
              className="w-full py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 active:scale-98 text-slate-950 font-black text-xs flex items-center justify-center gap-2 shadow-lg transition cursor-pointer"
            >
              <Banknote size={15} />
              <span>{submitting ? 'Logging Offering…' : 'Log Cash Offering in Personal Record'}</span>
            </button>
          </div>
        )}
      </GlassCard>

      <div className="space-y-2 pt-2">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-xs font-black uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
            <Clock size={13} className="text-cyan-400" />
            <span>Giving History &amp; 80G Receipts</span>
          </h3>
          <span className="text-[10px] text-slate-400">{givingHistory.length} contributions</span>
        </div>

        <div className="space-y-2">
          {givingHistory.map((rec) => {
            const isVerified = rec.verification_status === 'VERIFIED';
            const dateDisplay = rec.created_at ? new Date(rec.created_at).toLocaleDateString() : '';
            return (
              <div
                key={rec.id}
                className="p-3.5 rounded-2xl bg-[#10141e]/90 border border-white/10 flex items-center justify-between gap-3 transition hover:bg-white/5"
              >
                <div className="flex items-center gap-2.5">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    isVerified
                      ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                      : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                  }`}>
                    {isVerified ? <CheckCircle2 size={18} /> : <Clock size={18} />}
                  </div>

                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-white">₹{rec.amount?.toLocaleString('en-IN')}</span>
                      <span className="text-[9px] px-1.5 py-0.5 rounded-md bg-white/10 text-slate-300 font-semibold">
                        {rec.category_label}
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      {dateDisplay} • {rec.payment_mode}
                      {rec.transaction_ref ? ` • Ref: ${rec.transaction_ref.slice(0, 12)}` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setSelectedReceipt(rec)}
                    className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-cyan-400 transition"
                    title="View 80G Tax Receipt"
                  >
                    <FileText size={15} />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleShareReceipt(rec)}
                    className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-emerald-400 transition"
                    title="Share Official Receipt"
                  >
                    <Share2 size={15} />
                  </button>
                </div>
              </div>
            );
          })}

          {givingHistory.length === 0 && (
            <div className="text-center py-6 text-xs text-slate-500 rounded-2xl bg-white/[0.02] border border-white/5">
              No previous giving contributions found. Use UPI or Bank Transfer above to contribute.
            </div>
          )}
        </div>
      </div>

      {selectedReceipt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
          <div className="w-full max-w-sm rounded-3xl bg-[#0f1420] border border-white/20 p-5 shadow-2xl text-white space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <div className="flex items-center gap-2">
                <ShieldCheck size={18} className="text-emerald-400" />
                <span className="text-xs font-black uppercase tracking-wider text-emerald-400">
                  Official 80G Tax Receipt
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedReceipt(null)}
                className="p-1 rounded-xl bg-white/10 text-slate-400 hover:text-white"
              >
                <X size={15} />
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-white text-slate-900 space-y-3 text-xs shadow-inner">
              <div className="text-center border-b pb-2 border-slate-200">
                <h4 className="text-sm font-black tracking-tight">{churchName}</h4>
                <p className="text-[10px] text-slate-600 font-medium">80G Tax-Exempt Religious Trust</p>
              </div>

              <div className="space-y-1.5 text-[11px]">
                <div className="flex justify-between">
                  <span className="text-slate-500">Receipt No:</span>
                  <span className="font-mono font-bold">{selectedReceipt.receipt_number || selectedReceipt.id}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Date:</span>
                  <span className="font-semibold">{selectedReceipt.created_at ? new Date(selectedReceipt.created_at).toLocaleDateString() : ''}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Donor Name:</span>
                  <span className="font-bold">{selectedReceipt.member_name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Offering Purpose:</span>
                  <span className="font-semibold">{selectedReceipt.category_label}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Payment Mode:</span>
                  <span className="font-semibold">{selectedReceipt.payment_mode}</span>
                </div>
                <div className="flex justify-between pt-1 border-t border-slate-200">
                  <span className="text-slate-700 font-bold">Total Amount:</span>
                  <span className="font-black text-sm text-emerald-600">₹{selectedReceipt.amount?.toLocaleString('en-IN')}</span>
                </div>
                <p className="text-[9px] italic text-slate-500 pt-0.5">
                  Amount in words: {numberToWords(selectedReceipt.amount)}
                </p>
              </div>

              <div className="pt-2 border-t border-dashed border-slate-300 text-center text-[9px] text-slate-500">
                This is a digitally generated 80G tax-exempt donation voucher.
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleShareReceipt(selectedReceipt)}
                className="py-2.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer"
              >
                <Share2 size={14} />
                <span>Share Receipt</span>
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                className="py-2.5 px-3 rounded-xl bg-white/10 hover:bg-white/15 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer"
              >
                <Printer size={14} />
                <span>Print PDF</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
