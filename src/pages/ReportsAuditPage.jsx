// src/pages/ReportsAuditPage.jsx
import { useEffect, useState } from 'react';
import {
  ArrowDownLeft, ArrowLeft, ArrowUpRight, FileText,
  Users, ShieldCheck, Activity, HeartHandshake, Download
} from 'lucide-react';
import GlassCard from '../components/common/GlassCard';
import { FINANCE_TRANSACTIONS } from '../data/financeTransactions';
import { formatCurrency } from '../i18n/translations';
import { getCachedMembers } from '../services/memberService';
import { ROLES } from '../utils/accessControl';
import { getSupabase } from '../utils/supabaseClient';
import { useLanguage } from '../context/LanguageContext';

export default function ReportsAuditPage({
  theme,
  onBack,
  onOpenFinance,
  onOpenMembers,
  userProfile = {},
  role = ROLES.MEMBER,
  selectedBranch
}) {
  const { translateLabel } = useLanguage();
  const isExecutive = [ROLES.SUPER_ADMIN, ROLES.SENIOR_PASTOR, ROLES.PASTOR].includes(role);
  const [auditScope, setAuditScope] = useState(isExecutive ? 'church' : 'personal');
  const [cloudDonations, setCloudDonations] = useState([]);

  const memberIdentity = userProfile?.id || userProfile?.email || 'guest';
  const personalGiving = (() => {
    try {
      const saved = JSON.parse(localStorage.getItem(`grace_personal_giving_${memberIdentity}`) || '[]');
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  })();

  const attendanceLogs = (() => {
    try {
      const saved = JSON.parse(localStorage.getItem('graceos_vault_attendance') || '[]');
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  })();

  useEffect(() => {
    const client = getSupabase();
    if (!client) return undefined;
    let active = true;
    client
      .from('finance_donations')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(50)
      .then(({ data }) => {
        if (active && Array.isArray(data)) setCloudDonations(data);
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const members = getCachedMembers();
  const income = FINANCE_TRANSACTIONS
    .filter(transaction => transaction.type === 'income')
    .reduce((total, transaction) => total + transaction.rawAmount, 0);
  const expenses = FINANCE_TRANSACTIONS
    .filter(transaction => transaction.type === 'expense')
    .reduce((total, transaction) => total + transaction.rawAmount, 0);

  const myFilteredLogs = attendanceLogs.filter(
    log => String(log.member_id) === String(userProfile?.id) || log.member_name === userProfile?.name
  );

  const combinedDonations = cloudDonations.length > 0 ? cloudDonations : personalGiving;
  const myOfferings = combinedDonations.filter(
    d => String(d.member_id) === String(memberIdentity) || d.member_name === userProfile?.name || personalGiving.some(p => p.id === d.id)
  );

  const handleExportCsv = () => {
    const rows = [
      ['ID', 'Type', 'Member / Description', 'Category', 'Amount', 'Date', 'Receipt / Ref'],
      ...FINANCE_TRANSACTIONS.map((tx) => [
        tx.id,
        tx.type,
        `"${String(tx.title || '').replace(/"/g, '""')}"`,
        tx.fund,
        tx.rawAmount,
        tx.date,
        tx.receiptNo
      ]),
      ...myOfferings.map((d) => [
        d.id,
        'offering',
        `"${String(d.member_name || userProfile?.name || 'Member').replace(/"/g, '""')}"`,
        d.category_id || 'Tithe',
        d.amount || 0,
        (d.created_at || '').slice(0, 10),
        d.receipt_number || d.transaction_ref || ''
      ])
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `graceos-audit-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-3 animate-in fade-in duration-300">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to home"
            className="rounded-xl border border-white/10 bg-white/5 p-2 text-white/80 transition hover:bg-white/10 cursor-pointer"
          >
            <ArrowLeft size={16} />
          </button>
          <div>
            <h2 className="flex items-center gap-1.5 text-base font-extrabold tracking-tight text-white">
              <FileText size={17} className="text-blue-400" />
              <span>{translateLabel('Reports & Audit')}</span>
            </h2>
            <p className="text-[11px] text-slate-400">
              {selectedBranch?.name || 'Grace Central Cathedral'} &bull; {role}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          className="px-2.5 py-1.5 rounded-xl border border-cyan-500/30 bg-cyan-500/15 text-cyan-300 text-[11px] font-bold flex items-center gap-1.5 active:scale-95 transition cursor-pointer"
        >
          <Download size={13} /> Export CSV
        </button>
      </div>

      {/* Role-Adaptive Scope Toggle for Super Admin & Senior Pastor */}
      {isExecutive && (
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#10141e]/90 border border-white/10">
          <button
            type="button"
            onClick={() => setAuditScope('personal')}
            className={`py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              auditScope === 'personal' ? 'bg-cyan-400 text-slate-950 font-black' : 'text-slate-300'
            }`}
          >
            My Personal Offerings &amp; Audit
          </button>
          <button
            type="button"
            onClick={() => setAuditScope('church')}
            className={`py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              auditScope === 'church' ? 'bg-emerald-400 text-slate-950 font-black' : 'text-slate-300'
            }`}
          >
            Full Church Audit &amp; Ledger
          </button>
        </div>
      )}

      {/* ================================================================= */}
      {/* PERSONAL OFFERINGS & ACTIVITY AUDIT VIEW                          */}
      {/* ================================================================= */}
      {auditScope === 'personal' && (
        <div className="space-y-3">
          <GlassCard theme={theme} className="space-y-2.5 p-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-black text-white flex items-center gap-1.5">
                <HeartHandshake size={14} className="text-emerald-400" />
                Personal Giving &amp; 80G Offerings
              </h3>
              <button
                type="button"
                onClick={onOpenFinance}
                className="text-[10px] font-bold text-cyan-400 cursor-pointer"
              >
                Give / Receipts →
              </button>
            </div>

            <div className="space-y-2">
              {myOfferings.map(tx => (
                <div key={tx.id} className="p-2.5 rounded-xl bg-white/[0.04] border border-white/10 flex items-center justify-between text-xs">
                  <div>
                    <span className="font-bold text-white block">{tx.category_label || tx.category_id || tx.category || 'Tithe / Offering'}</span>
                    <span className="text-[10px] text-slate-400">
                      {tx.created_at ? new Date(tx.created_at).toLocaleDateString() : 'Recent'} &bull; {tx.payment_mode || 'UPI'}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="font-mono font-black text-emerald-400 block">
                      {formatCurrency(Number(tx.amount || 0), 'INR')}
                    </span>
                    <span className="text-[9px] font-bold text-cyan-300">{tx.verification_status || tx.status || 'VERIFIED'} • 80G</span>
                  </div>
                </div>
              ))}
              {myOfferings.length === 0 && (
                <p className="text-[11px] text-slate-400 py-2">
                  No personal giving transactions logged on this account yet.
                </p>
              )}
            </div>
          </GlassCard>

          <GlassCard theme={theme} className="space-y-2.5 p-4">
            <h3 className="text-xs font-black text-white flex items-center gap-1.5">
              <Activity size={14} className="text-cyan-400" />
              Personal Activity Audit Log
            </h3>
            <div className="space-y-1.5">
              {myFilteredLogs.slice(0, 6).map(log => (
                <div key={log.id} className="p-2 rounded-xl bg-white/[0.03] border border-white/10 flex items-center justify-between text-[11px]">
                  <span className="text-slate-200 font-semibold truncate">{log.service || 'Sanctuary Check-In'}</span>
                  <span className="text-slate-400 font-mono shrink-0">{log.attendance_date}</span>
                </div>
              ))}
              {myFilteredLogs.length === 0 && (
                <p className="text-[11px] text-slate-400">
                  Recent check-ins, profile updates, and prayer submissions appear here.
                </p>
              )}
            </div>
          </GlassCard>
        </div>
      )}

      {/* ================================================================= */}
      {/* FULL CHURCH AUDIT & OFFERINGS LEDGER (Executive Only)             */}
      {/* ================================================================= */}
      {isExecutive && auditScope === 'church' && (
        <div className="space-y-3">
          <GlassCard theme={theme} className="space-y-3 p-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-black text-white flex items-center gap-1.5">
                <ShieldCheck size={14} className="text-emerald-400" />
                Full Sanctuary Offerings Ledger
              </h3>
              <span className="text-[10px] font-mono text-emerald-300">Audited View</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3">
                <p className="flex items-center gap-1 text-[10px] font-semibold text-emerald-300">
                  <ArrowDownLeft size={12} /> Total Offerings
                </p>
                <p className="mt-1 text-sm font-black text-emerald-400">{formatCurrency(income, 'INR')}</p>
              </div>
              <div className="rounded-xl border border-rose-500/20 bg-rose-500/10 p-3">
                <p className="flex items-center gap-1 text-[10px] font-semibold text-rose-300">
                  <ArrowUpRight size={12} /> Ministry Expenses
                </p>
                <p className="mt-1 text-sm font-black text-rose-400">{formatCurrency(expenses, 'INR')}</p>
              </div>
            </div>
            <div className="flex items-center justify-between text-xs pt-1 border-t border-white/10">
              <span className="text-slate-300">Net Campus Balance</span>
              <strong className="text-white font-mono">{formatCurrency(income - expenses, 'INR')}</strong>
            </div>
            <button
              type="button"
              onClick={onOpenFinance}
              className="w-full rounded-xl bg-white/10 hover:bg-white/15 px-3 py-2 text-center text-xs font-bold text-white cursor-pointer"
            >
              Open Full Treasury Desk →
            </button>
          </GlassCard>

          <GlassCard theme={theme} className="space-y-2.5 p-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="flex items-center gap-1.5 text-xs font-black text-white">
                  <Users size={14} className="text-cyan-300" />
                  Congregation &amp; Audit Trail
                </h3>
                <p className="text-[10px] text-slate-400">{members.length} cached member records</p>
              </div>
              <button
                type="button"
                onClick={onOpenMembers}
                className="px-2.5 py-1 rounded-xl bg-cyan-500/20 text-cyan-300 text-[10px] font-bold cursor-pointer"
              >
                Directory
              </button>
            </div>

            <div className="space-y-1.5">
              {[
                { actor: userProfile?.name || 'Pastor Raja S', action: 'Executive Session Verified', time: 'Active' },
                ...attendanceLogs.slice(0, 4).map(a => ({
                  actor: a.member_name || 'Believer',
                  action: `${a.service || 'Service Check-In'}`,
                  time: a.attendance_date
                }))
              ].map((ev, idx) => (
                <div key={idx} className="p-2 rounded-xl bg-white/[0.03] border border-white/10 flex items-center justify-between text-[11px]">
                  <span className="text-white font-semibold truncate">{ev.actor} &bull; <span className="text-slate-400 font-normal">{ev.action}</span></span>
                  <span className="text-[10px] font-mono text-cyan-300 shrink-0">{ev.time}</span>
                </div>
              ))}
            </div>
          </GlassCard>
        </div>
      )}
    </div>
  );
}
