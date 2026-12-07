// src/pages/3_ChurchLife/FinancePage.jsx
import { useState, useEffect, useCallback } from 'react';
import { 
  DollarSign, ArrowDownLeft, ArrowUpRight, RefreshCw, MessageSquare
} from 'lucide-react';
import GlassCard from '../../components/common/GlassCard';
import { formatCurrency } from '../../i18n/translations';
import { useTranslation } from '../../hooks/useTranslation';
import { hasPermission, ROLES } from '../../utils/accessControl';
import MemberGivingPortal from '../../components/auth/MemberGivingPortal';
import { FINANCE_TRANSACTIONS } from '../../data/financeTransactions';
import { getSupabase } from '../../utils/supabaseClient';

const FINANCE_CACHE_KEY = 'graceos_finance_ledger';
const EXPENSES_CACHE_KEY = 'graceos_expenses_ledger';

const mapFinanceRow = (r) => ({
  id: r.id,
  type: 'income',
  title: r.donor_name || r.raw_payload?.donor_name || r.raw_payload?.title || 'Church Offering',
  fund: r.category || r.raw_payload?.category || 'Tithe & Offerings',
  rawAmount: Number(r.amount ?? r.rawAmount ?? 0),
  date: r.record_date || r.date || (r.updated_at ? r.updated_at.slice(0, 10) : ''),
  receiptNo: r.receipt_no || r.receiptNo || r.id,
  paymentMode: r.payment_mode || r.raw_payload?.payment_mode || 'UPI',
  sortKey: r.updated_at || r.record_date || ''
});

const mapExpenseRow = (r) => ({
  id: r.id,
  type: 'expense',
  title: r.raw_payload?.title || r.title || r.category || 'Church Expense',
  fund: r.category || r.fund || 'Operations',
  rawAmount: Number(r.amount ?? r.rawAmount ?? 0),
  date: r.record_date || r.date || (r.updated_at ? r.updated_at.slice(0, 10) : ''),
  receiptNo: r.raw_payload?.receipt_no || r.receiptNo || r.id,
  paymentMode: r.raw_payload?.payment_mode || 'CASH',
  sortKey: r.updated_at || r.record_date || ''
});

const readCachedLedger = () => {
  try {
    const fin = JSON.parse(localStorage.getItem(FINANCE_CACHE_KEY) || '[]');
    const exp = JSON.parse(localStorage.getItem(EXPENSES_CACHE_KEY) || '[]');
    const merged = [
      ...(Array.isArray(fin) ? fin.map(mapFinanceRow) : []),
      ...(Array.isArray(exp) ? exp.map(mapExpenseRow) : [])
    ];
    if (merged.length > 0) {
      return merged.sort((a, b) => String(b.sortKey).localeCompare(String(a.sortKey)));
    }
  } catch {
    // ignore storage errors
  }
  return FINANCE_TRANSACTIONS;
};

export default function FinancePage({ 
  theme, 
  onRecordTransaction,
  userProfile,
  role = ROLES.MEMBER
}) {
  const [filterType, setFilterType] = useState('all');
  const [adminViewMode, setAdminViewMode] = useState('desk'); // 'desk' | 'giving'
  const [transactions, setTransactions] = useState(readCachedLedger);
  const [isSyncing, setIsSyncing] = useState(false);
  const { t } = useTranslation();

  const canViewDesk = hasPermission(role, 'VIEW_FINANCE_DESK') || hasPermission(role, 'VIEW_FINANCE');
  const canManageFinance = hasPermission(role, 'MANAGE_FINANCE') || hasPermission(role, 'VIEW_FINANCE_DESK');

  const syncLedger = useCallback(async () => {
    setTransactions(readCachedLedger());
    const client = getSupabase();
    if (!client) return;
    setIsSyncing(true);
    try {
      const [finRes, expRes] = await Promise.all([
        client.from('finance').select('*').order('updated_at', { ascending: false }).limit(50),
        client.from('expenses').select('*').order('updated_at', { ascending: false }).limit(50)
      ]);
      const finRows = !finRes.error && Array.isArray(finRes.data) ? finRes.data : [];
      const expRows = !expRes.error && Array.isArray(expRes.data) ? expRes.data : [];
      if (finRows.length > 0) {
        localStorage.setItem(FINANCE_CACHE_KEY, JSON.stringify(finRows));
      }
      if (expRows.length > 0) {
        localStorage.setItem(EXPENSES_CACHE_KEY, JSON.stringify(expRows));
      }
      if (finRows.length > 0 || expRows.length > 0) {
        const combined = [...finRows.map(mapFinanceRow), ...expRows.map(mapExpenseRow)]
          .sort((a, b) => String(b.sortKey).localeCompare(String(a.sortKey)));
        setTransactions(combined);
      }
    } catch {
      // keep cached ledger offline
    } finally {
      setIsSyncing(false);
    }
  }, []);

  useEffect(() => {
    if (!canViewDesk) return undefined;
    const client = getSupabase();
    let active = true;
    if (client) {
      Promise.all([
        client.from('finance').select('*').order('updated_at', { ascending: false }).limit(50),
        client.from('expenses').select('*').order('updated_at', { ascending: false }).limit(50)
      ])
        .then(([finRes, expRes]) => {
          if (!active) return;
          const finRows = !finRes.error && Array.isArray(finRes.data) ? finRes.data : [];
          const expRows = !expRes.error && Array.isArray(expRes.data) ? expRes.data : [];
          if (finRows.length > 0) localStorage.setItem(FINANCE_CACHE_KEY, JSON.stringify(finRows));
          if (expRows.length > 0) localStorage.setItem(EXPENSES_CACHE_KEY, JSON.stringify(expRows));
          if (finRows.length > 0 || expRows.length > 0) {
            const combined = [...finRows.map(mapFinanceRow), ...expRows.map(mapExpenseRow)]
              .sort((a, b) => String(b.sortKey).localeCompare(String(a.sortKey)));
            setTransactions(combined);
          }
        })
        .catch(() => {});
    }
    window.addEventListener('grace_finance_updated', syncLedger);
    return () => {
      active = false;
      window.removeEventListener('grace_finance_updated', syncLedger);
    };
  }, [canViewDesk, syncLedger]);

  if (!canViewDesk) {
    return <MemberGivingPortal userProfile={userProfile} theme={theme} />;
  }

  if (adminViewMode === 'giving') {
    return (
      <div className="space-y-3">
        <div className="flex justify-end px-1">
          <button
            type="button"
            onClick={() => setAdminViewMode('desk')}
            className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white transition active:scale-95"
          >
            ← Back to Treasury Desk
          </button>
        </div>
        <MemberGivingPortal userProfile={userProfile} theme={theme} />
      </div>
    );
  }

  const totalIn = transactions.filter(t => t.type === 'income').reduce((acc, t) => acc + t.rawAmount, 0);
  const totalOut = transactions.filter(t => t.type === 'expense').reduce((acc, t) => acc + t.rawAmount, 0);
  const netBalance = totalIn - totalOut;

  const filtered = filterType === 'all' 
    ? transactions 
    : transactions.filter(t => t.type === filterType);

  return (
    <div className="space-y-4 animate-in fade-in duration-300">
      
      {/* Title Header */}
      <div className="flex items-center justify-between px-1">
        <div>
          <h2 className="text-base font-extrabold tracking-tight flex items-center gap-1.5">
            <DollarSign size={18} className="text-emerald-500" />
            <span>{t('finance.title')}</span>
          </h2>
          <span className="text-[11px] opacity-60 font-semibold">{t('finance.audited')}</span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={syncLedger}
            title="Sync Treasury Ledger"
            className="p-2 rounded-xl bg-white/5 border border-white/15 text-xs active:scale-95 transition cursor-pointer"
          >
            <RefreshCw size={13} className={isSyncing ? 'animate-spin text-emerald-400' : 'opacity-70'} />
          </button>
          <button
            type="button"
            onClick={() => setAdminViewMode('giving')}
            className="px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 font-bold text-xs flex items-center gap-1.5 active:scale-95 transition hover:bg-emerald-500/25"
          >
            <span>Give Online (80G)</span>
          </button>
        </div>
      </div>

      {/* Overview Balance Card */}
      <GlassCard theme={theme} className="p-4 space-y-3">
        <div className="flex justify-between items-center pb-2 border-b border-black/5 dark:border-white/10">
          <div>
            <span className="text-[10px] uppercase font-bold opacity-60 block">{t('finance.reserves')}</span>
            <h3 className="text-xl font-black text-emerald-500">{formatCurrency(netBalance, 'INR')}</h3>
          </div>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 font-bold border border-emerald-500/30">
            {t('finance.taxExempt')}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 pt-1">
          <div className="p-2.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20">
            <div className="flex items-center gap-1 text-[10px] font-bold text-emerald-400">
              <ArrowDownLeft size={12} /> {t('finance.inflow')}
            </div>
            <span className="text-sm font-black text-emerald-500 block mt-0.5">{formatCurrency(totalIn, 'INR')}</span>
          </div>
          <div className="p-2.5 rounded-2xl bg-rose-500/10 border border-rose-500/20">
            <div className="flex items-center gap-1 text-[10px] font-bold text-rose-400">
              <ArrowUpRight size={12} /> {t('finance.outflow')}
            </div>
            <span className="text-sm font-black text-rose-500 block mt-0.5">{formatCurrency(totalOut, 'INR')}</span>
          </div>
        </div>

        {/* Quick Action Buttons */}
        {canManageFinance && (
          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={() => onRecordTransaction?.('income')}
              className="py-2.5 rounded-2xl text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-md active:scale-95 transition cursor-pointer bg-emerald-500"
            >
              <ArrowDownLeft size={16} /> {t('finance.recordTithe')}
            </button>
            <button
              type="button"
              onClick={() => onRecordTransaction?.('expense')}
              className="py-2.5 rounded-2xl text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-md active:scale-95 transition cursor-pointer bg-rose-500"
            >
              <ArrowUpRight size={16} /> {t('finance.recordExpense')}
            </button>
          </div>
        )}
      </GlassCard>

      {/* Filter Tabs */}
      <div className="flex gap-2">
        {['all', 'income', 'expense'].map((filter) => (
          <button
            key={filter}
            type="button"
            onClick={() => setFilterType(filter)}
            className={`flex-1 py-1.5 rounded-xl text-xs font-bold capitalize border transition cursor-pointer active:scale-95 ${
              filterType === filter ? 'shadow-md' : 'opacity-70'
            }`}
            style={{
              background: filterType === filter ? theme.accent : theme.glassBg,
              color: filterType === filter ? '#ffffff' : theme.textMain,
              borderColor: theme.glassBorder
            }}
          >
            {filter === 'all' ? t('common.allMovements') : filter === 'income' ? t('common.income') : t('common.expense')}
          </button>
        ))}
      </div>

      {/* Transaction List */}
      <div className="space-y-2">
        {filtered.map((tx) => (
          <GlassCard key={tx.id} theme={theme} className="p-3.5 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className={`p-2 rounded-xl text-white shadow-xs ${tx.type === 'income' ? 'bg-emerald-500' : 'bg-rose-500'}`}>
                {tx.type === 'income' ? <ArrowDownLeft size={16} /> : <ArrowUpRight size={16} />}
              </div>
              <div className="overflow-hidden">
                <h4 className="text-xs font-extrabold truncate leading-tight">{tx.title}</h4>
                <div className="flex items-center gap-2 text-[10px] opacity-60 mt-0.5">
                  <span>{tx.fund}</span>
                  <span>•</span>
                  <span>{tx.date}</span>
                </div>
              </div>
            </div>

            <div className="text-right shrink-0 ml-2 flex flex-col items-end gap-1">
              <span className={`text-xs font-black block font-mono ${tx.type === 'income' ? 'text-emerald-500' : 'text-rose-500'}`}>
                {tx.type === 'income' ? '+' : '-'}{formatCurrency(tx.rawAmount, 'INR')}
              </span>
              <div className="flex items-center gap-1.5">
                <span className="text-[9px] font-mono opacity-50">{tx.receiptNo}</span>
                {tx.type === 'income' && (
                  <button
                    type="button"
                    onClick={() => {
                      const msg = `🕊️ *Grace Central Cathedral — 80G Receipt*\nReceipt No: ${tx.receiptNo}\nDonor: ${tx.title}\nCategory: ${tx.fund}\nAmount: ${formatCurrency(tx.rawAmount, 'INR')}\nDate: ${tx.date}\n\nThank you for your faithful giving!`;
                      window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
                    }}
                    className="px-1.5 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[9px] font-bold flex items-center gap-0.5 cursor-pointer"
                    title="Send WhatsApp Receipt"
                  >
                    <MessageSquare size={9} /> Receipt
                  </button>
                )}
              </div>
            </div>
          </GlassCard>
        ))}
      </div>

    </div>
  );
}