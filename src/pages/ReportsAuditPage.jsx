import { ArrowDownLeft, ArrowLeft, ArrowUpRight, FileText, Users } from 'lucide-react';
import GlassCard from '../components/common/GlassCard';
import { FINANCE_TRANSACTIONS } from '../data/financeTransactions';
import { formatCurrency } from '../i18n/translations';
import { getCachedMembers } from '../services/memberService';

export default function ReportsAuditPage({ theme, onBack, onOpenFinance, onOpenMembers }) {
  const members = getCachedMembers();
  const income = FINANCE_TRANSACTIONS
    .filter(transaction => transaction.type === 'income')
    .reduce((total, transaction) => total + transaction.rawAmount, 0);
  const expenses = FINANCE_TRANSACTIONS
    .filter(transaction => transaction.type === 'expense')
    .reduce((total, transaction) => total + transaction.rawAmount, 0);

  return (
    <div className="space-y-4 animate-in fade-in duration-300">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to home"
          className="rounded-xl border border-white/10 bg-white/5 p-2 text-white/80 transition hover:bg-white/10"
        >
          <ArrowLeft size={16} />
        </button>
        <div>
          <h2 className="flex items-center gap-2 text-base font-extrabold tracking-tight">
            <FileText size={18} className="text-blue-400" />
            Reports &amp; Audits
          </h2>
          <p className="text-[11px] opacity-60">Current finance sample and cached membership summaries</p>
        </div>
      </div>

      <GlassCard theme={theme} className="space-y-3 p-4">
        <div>
          <h3 className="text-sm font-bold">Financial summary</h3>
          <p className="mt-1 text-[11px] text-amber-300">
            Sample data from the Finance screen; this is not an audited or live ledger.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3">
            <p className="flex items-center gap-1 text-[10px] font-semibold text-emerald-300">
              <ArrowDownLeft size={12} /> Income
            </p>
            <p className="mt-1 text-sm font-black text-emerald-400">{formatCurrency(income, 'INR')}</p>
          </div>
          <div className="rounded-xl border border-rose-500/20 bg-rose-500/10 p-3">
            <p className="flex items-center gap-1 text-[10px] font-semibold text-rose-300">
              <ArrowUpRight size={12} /> Expenses
            </p>
            <p className="mt-1 text-sm font-black text-rose-400">{formatCurrency(expenses, 'INR')}</p>
          </div>
        </div>
        <p className="text-xs opacity-70">Net sample balance: {formatCurrency(income - expenses, 'INR')}</p>
        <button
          type="button"
          onClick={onOpenFinance}
          className="w-full rounded-xl border border-white/10 px-3 py-2 text-left text-xs font-semibold transition hover:bg-white/5"
        >
          Open Finance
        </button>
      </GlassCard>

      <GlassCard theme={theme} className="space-y-3 p-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-bold">
              <Users size={15} className="text-cyan-300" />
              Membership summary
            </h3>
            <p className="mt-1 text-[11px] opacity-60">Records currently saved in this device&apos;s member cache</p>
          </div>
          <span className="text-xl font-black text-cyan-300">{members.length}</span>
        </div>
        <button
          type="button"
          onClick={onOpenMembers}
          className="w-full rounded-xl border border-white/10 px-3 py-2 text-left text-xs font-semibold transition hover:bg-white/5"
        >
          Open Members
        </button>
      </GlassCard>

      <div className="rounded-2xl border border-amber-400/20 bg-amber-400/5 p-3 text-xs text-amber-100/80">
        No audit-event history is currently available in the app.
      </div>
    </div>
  );
}
