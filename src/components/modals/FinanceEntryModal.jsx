// src/components/modals/FinanceEntryModal.jsx
import { useState } from 'react';
import { DollarSign, Smartphone } from 'lucide-react';
import CenterModal from '../common/CenterModal';
import { getCachedChurchSettings } from '../../utils/settingsSyncEngine';

const INCOME_CATEGORIES = [
  'Tithe',
  'General Offering',
  'Building Fund',
  'Mission & Evangelism',
  'Thanksgiving / Firstfruit',
  'Medical / Welfare Fund',
  'Special Seed'
];

const EXPENSE_CATEGORIES = [
  'Utility & Electricity',
  'Building Maintenance',
  'Building / Hall Rent',
  'Staff & Pastoral Salaries',
  'Ministry & Outreach',
  'Postal & Admin',
  'Medical / Charity Aid',
  'Extra / Other Expense'
];

function launchUpiApp(appId, upiVpa, churchName, amount) {
  const pa = encodeURIComponent(upiVpa || 'gracecathedral@sbi');
  const pn = encodeURIComponent(churchName || 'Grace Central Cathedral');
  const am = Number(amount) > 0 ? `&am=${Number(amount).toFixed(2)}` : '';
  const query = `pa=${pa}&pn=${pn}${am}&cu=INR`;
  const genericUpi = `upi://pay?${query}`;
  const deepLinks = {
    phonepe: `phonepe://pay?${query}`,
    gpay: `tez://upi/pay?${query}`,
    paytm: `paytmmp://pay?${query}`
  };
  const target = deepLinks[appId] || genericUpi;
  const opened = window.open(target, '_system');
  if (!opened) {
    window.location.href = genericUpi;
  }
}

export default function FinanceEntryModal({
  isOpen,
  onClose,
  initialType = 'income',
  onAddTransaction,
  theme
}) {
  const [entryType, setEntryType] = useState(initialType);
  const [entryTitle, setEntryTitle] = useState('');
  const [entryAmount, setEntryAmount] = useState('');
  const [fundCategory, setFundCategory] = useState(
    initialType === 'expense' ? EXPENSE_CATEGORIES[0] : INCOME_CATEGORIES[0]
  );
  const [paymentMode, setPaymentMode] = useState('UPI');
  const [referenceNo, setReferenceNo] = useState('');
  const [campus, setCampus] = useState('Grace Central Cathedral');

  const churchSettings = getCachedChurchSettings();
  const upiVpa = churchSettings?.upi_vpa || 'gracecathedral@sbi';
  const churchName = churchSettings?.church_name || 'Grace Central Cathedral';

  const activeCategories = entryType === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;

  const handleSwitchType = (nextType) => {
    setEntryType(nextType);
    setFundCategory(nextType === 'expense' ? EXPENSE_CATEGORIES[0] : INCOME_CATEGORIES[0]);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const numericAmount = parseFloat(entryAmount);
    if (!entryTitle.trim() || !numericAmount || numericAmount <= 0) return;

    onAddTransaction?.({
      id: `${entryType === 'expense' ? 'EXP' : 'FIN'}-${Date.now()}`,
      title: entryTitle.trim(),
      donor_name: entryTitle.trim(),
      amount: numericAmount,
      rawAmount: numericAmount,
      type: entryType,
      category: fundCategory,
      payment_mode: paymentMode,
      transaction_reference: referenceNo.trim(),
      campus,
      record_date: new Date().toISOString().slice(0, 10),
      updated_at: new Date().toISOString()
    });

    setEntryTitle('');
    setEntryAmount('');
    setReferenceNo('');
    onClose();
  };

  return (
    <CenterModal
      isOpen={isOpen}
      onClose={onClose}
      title={`Record ${entryType === 'income' ? '80G Income / Tithe' : 'Expense Voucher'}`}
      icon={DollarSign}
      theme={theme}
    >
      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-black/20 border border-white/15">
          <button
            type="button"
            onClick={() => handleSwitchType('income')}
            className={`py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              entryType === 'income' ? 'bg-emerald-500 text-slate-950 font-black' : 'text-slate-300'
            }`}
          >
            Income (வரவு)
          </button>
          <button
            type="button"
            onClick={() => handleSwitchType('expense')}
            className={`py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              entryType === 'expense' ? 'bg-rose-500 text-white font-black' : 'text-slate-300'
            }`}
          >
            Expense Voucher (செலவு)
          </button>
        </div>

        <div>
          <label className="text-[10px] font-bold block mb-1 text-slate-300">
            {entryType === 'income' ? 'Donor / Description *' : 'Voucher Purpose / Payee *'}
          </label>
          <input
            type="text"
            placeholder={entryType === 'income' ? 'e.g. Bro. Daniel — Sunday Tithe' : 'e.g. Sanctuary EB Bill & Sound'}
            value={entryTitle}
            onChange={(e) => setEntryTitle(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-white/15 bg-black/30 text-xs text-white focus:outline-none"
            required
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-[10px] font-bold block mb-1 text-slate-300">Category</label>
            <select
              value={fundCategory}
              onChange={(e) => setFundCategory(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-white/15 bg-slate-900 text-xs text-white focus:outline-none cursor-pointer"
            >
              {activeCategories.map((cat) => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-[10px] font-bold block mb-1 text-slate-300">Payment Mode</label>
            <select
              value={paymentMode}
              onChange={(e) => setPaymentMode(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-white/15 bg-slate-900 text-xs text-white focus:outline-none cursor-pointer"
            >
              <option value="UPI">UPI</option>
              <option value="CASH">Cash</option>
              <option value="BANK_TRANSFER">Bank / NEFT</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-[10px] font-bold block mb-1 text-slate-300">Amount (₹) *</label>
            <input
              type="number"
              min="1"
              step="1"
              placeholder="0"
              value={entryAmount}
              onChange={(e) => setEntryAmount(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-white/15 bg-black/30 text-xs text-white focus:outline-none font-mono font-bold"
              required
            />
          </div>
          <div>
            <label className="text-[10px] font-bold block mb-1 text-slate-300">Ref / UTR / Bill No.</label>
            <input
              type="text"
              placeholder="Optional ref"
              value={referenceNo}
              onChange={(e) => setReferenceNo(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-white/15 bg-black/30 text-xs text-white font-mono focus:outline-none"
            />
          </div>
        </div>

        {paymentMode === 'UPI' && entryType === 'income' && (
          <div className="p-2.5 rounded-2xl bg-cyan-500/10 border border-cyan-500/25 space-y-1.5">
            <span className="text-[10px] font-black uppercase text-cyan-300 flex items-center gap-1">
              <Smartphone size={11} /> Launch UPI App ({upiVpa})
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {[
                { id: 'phonepe', label: 'PhonePe', cls: 'bg-violet-500/20 border-violet-400/35 text-violet-200' },
                { id: 'gpay', label: 'GPay', cls: 'bg-sky-500/20 border-sky-400/35 text-sky-200' },
                { id: 'paytm', label: 'Paytm', cls: 'bg-cyan-500/20 border-cyan-400/35 text-cyan-200' }
              ].map((app) => (
                <button
                  key={app.id}
                  type="button"
                  onClick={() => launchUpiApp(app.id, upiVpa, churchName, entryAmount)}
                  className={`py-2 rounded-xl border text-[11px] font-black cursor-pointer active:scale-95 transition ${app.cls}`}
                >
                  {app.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <div>
          <label className="text-[10px] font-bold block mb-1 text-slate-300">Campus</label>
          <select
            value={campus}
            onChange={(e) => setCampus(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-white/15 bg-slate-900 text-xs text-white focus:outline-none"
          >
            <option value="Grace Central Cathedral">Grace Central Cathedral (HQ)</option>
            <option value="North Campus Sanctuary">North Campus Sanctuary</option>
            <option value="Grace Fellowship Center">Grace Fellowship Center</option>
          </select>
        </div>

        <button
          type="submit"
          className={`w-full py-2.5 rounded-xl text-white font-black text-xs shadow-md cursor-pointer transition active:scale-95 ${
            entryType === 'income' ? 'bg-emerald-500' : 'bg-rose-500'
          }`}
        >
          Confirm {entryType === 'income' ? 'Income Entry' : 'Expense Voucher'}
        </button>
      </form>
    </CenterModal>
  );
}
