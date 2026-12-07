// src/pages/3_ChurchLife/CertificatesPage.jsx
import { useState } from 'react';
import { Award, CheckCircle2, Clock, FileCheck, Plus } from 'lucide-react';
import GlassCard from '../../components/common/GlassCard';

const INITIAL_CERTIFICATES = [
  {
    id: 'CERT-BAP-2026-014',
    type: 'Water Baptism Certificate',
    holder: 'Bro. Daniel Raj',
    date: '2026-09-14',
    status: 'ISSUED'
  },
  {
    id: 'CERT-DED-2026-008',
    type: 'Child Dedication Certificate',
    holder: 'Baby Hannah Grace',
    date: '2026-10-04',
    status: 'ISSUED'
  },
  {
    id: 'CERT-REC-2026-021',
    type: 'Pastoral Recommendation Letter',
    holder: 'Sis. Rebecca Thomas',
    date: '2026-11-22',
    status: 'PENDING'
  }
];

const CERTIFICATE_TYPES = [
  'Water Baptism Certificate',
  'Child Dedication Certificate',
  'Pastoral Recommendation Letter',
  'Event Participation Certificate'
];

export default function CertificatesPage({ theme = {}, userProfile = {} }) {
  const [certificates, setCertificates] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('graceos_certificates') || 'null');
      return Array.isArray(saved) && saved.length ? saved : INITIAL_CERTIFICATES;
    } catch {
      return INITIAL_CERTIFICATES;
    }
  });
  const [requestType, setRequestType] = useState(CERTIFICATE_TYPES[0]);
  const [holderName, setHolderName] = useState(userProfile?.name || '');
  const [showForm, setShowForm] = useState(false);

  const handleRequest = (e) => {
    e.preventDefault();
    if (!holderName.trim()) return;
    const nextItem = {
      id: `CERT-${Date.now().toString().slice(-6)}`,
      type: requestType,
      holder: holderName.trim(),
      date: new Date().toISOString().slice(0, 10),
      status: 'PENDING'
    };
    const nextList = [nextItem, ...certificates];
    setCertificates(nextList);
    localStorage.setItem('graceos_certificates', JSON.stringify(nextList));
    setShowForm(false);
  };

  return (
    <div className="space-y-3 animate-in fade-in duration-300">
      <div className="flex items-center justify-between px-1">
        <div>
          <h2 className="text-base font-extrabold tracking-tight flex items-center gap-1.5 text-white">
            <Award size={18} style={{ color: theme?.accent || '#06b6d4' }} />
            <span>Church Certificates</span>
          </h2>
          <span className="text-[11px] text-slate-400 font-semibold">
            Baptism, Dedication, Recommendation &amp; Events
          </span>
        </div>
        <button
          type="button"
          onClick={() => setShowForm(!showForm)}
          className="px-3 py-1.5 rounded-2xl bg-cyan-400 text-slate-950 font-black text-xs flex items-center gap-1 active:scale-95 transition cursor-pointer"
        >
          <Plus size={14} />
          <span>Request</span>
        </button>
      </div>

      {showForm && (
        <GlassCard className="p-4 space-y-3" theme={theme}>
          <form onSubmit={handleRequest} className="space-y-2.5">
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                Certificate Type
              </label>
              <select
                value={requestType}
                onChange={(e) => setRequestType(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/15 text-xs font-bold text-white"
              >
                {CERTIFICATE_TYPES.map(item => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                Believer / Recipient Name
              </label>
              <input
                type="text"
                required
                value={holderName}
                onChange={(e) => setHolderName(e.target.value)}
                placeholder="Full name for certificate"
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/15 text-xs text-white"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-black text-xs cursor-pointer"
            >
              Submit Certificate Request
            </button>
          </form>
        </GlassCard>
      )}

      <div className="space-y-2.5">
        {certificates.map(cert => {
          const isIssued = cert.status === 'ISSUED';
          return (
            <GlassCard key={cert.id} className="p-3.5 flex items-center justify-between gap-3" theme={theme}>
              <div className="flex items-center gap-3 min-w-0">
                <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                  isIssued
                    ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                    : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                }`}>
                  {isIssued ? <FileCheck size={18} /> : <Clock size={18} />}
                </div>
                <div className="min-w-0">
                  <h4 className="text-xs font-bold text-white truncate">{cert.type}</h4>
                  <p className="text-[11px] text-slate-300 truncate">{cert.holder}</p>
                  <span className="text-[10px] font-mono text-slate-400">{cert.id} &bull; {cert.date}</span>
                </div>
              </div>
              <span className={`shrink-0 px-2.5 py-1 rounded-full text-[10px] font-black flex items-center gap-1 ${
                isIssued
                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                  : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
              }`}>
                {isIssued && <CheckCircle2 size={11} />}
                {cert.status}
              </span>
            </GlassCard>
          );
        })}
      </div>
    </div>
  );
}
