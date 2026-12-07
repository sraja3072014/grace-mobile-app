// src/pages/HelpSupportPage.jsx
import { useState } from 'react';
import {
  ArrowLeft, BookOpen, CircleHelp, Settings, ShieldCheck,
  Search, HeartHandshake, Award, Cloud, Languages
} from 'lucide-react';
import GlassCard from '../components/common/GlassCard';
import SupportContactCard from '../components/SupportContactCard';

const GUIDES = [
  {
    icon: BookOpen,
    title: 'Navigation & Dynamic Island Dock',
    description: 'Use the 5-slot Dynamic Island at the bottom to switch between Home, People, (+) Quick Actions, Church, and Connect.'
  },
  {
    icon: ShieldCheck,
    title: 'Profile, PIN & Biometric Security',
    description: 'Open your Avatar menu -> Settings -> Profile & Security to update your name, mobile number, password, or enable 4-digit PIN / Biometric unlock.'
  },
  {
    icon: Languages,
    title: 'Global Language (English / தமிழ்)',
    description: 'Switch between English and Tamil instantly inside Settings -> Language & Display without reloading the app.'
  },
  {
    icon: HeartHandshake,
    title: 'UPI Giving, Bank Transfer & 80G Receipts',
    description: 'Go to Church -> Finance to pay via UPI deep-link, copy NEFT bank details, or download and share official 80G tax-exempt receipts.'
  },
  {
    icon: Cloud,
    title: 'Cloud Sync & Offline Vault (Admin/Pastor)',
    description: 'Authorized roles can view cached record counts, run bidirectional Supabase sync, and export local JSON backups under Settings -> Cloud Sync & Vault.'
  },
  {
    icon: Award,
    title: 'Certificates, Prayer Wall & Polls',
    description: 'Request Baptism or Dedication certificates under Church -> Certificates, and join 24/7 Prayer Wall or live Congregation Polls under Connect.'
  },
  {
    icon: Settings,
    title: 'Campus & Branch Switcher',
    description: 'Tap the top-left Church badge to switch between Grace Central Cathedral (HQ) and branch campuses or jump directly to ministry groups.'
  }
];

export default function HelpSupportPage({ theme, onBack }) {
  const [query, setQuery] = useState('');

  const filtered = GUIDES.filter(item =>
    item.title.toLowerCase().includes(query.toLowerCase()) ||
    item.description.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div className="space-y-3 animate-in fade-in duration-300">
      <div className="flex items-center gap-3">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to home"
            className="rounded-xl border border-white/10 bg-white/5 p-2 text-white/80 transition hover:bg-white/10 cursor-pointer"
          >
            <ArrowLeft size={16} />
          </button>
        )}
        <div>
          <h2 className="flex items-center gap-2 text-base font-extrabold tracking-tight text-white">
            <CircleHelp size={18} className="text-amber-300" />
            A-to-Z Help &amp; Support Book
          </h2>
          <p className="text-[11px] text-slate-400">Searchable mobile guide for GraceOS</p>
        </div>
      </div>

      <SupportContactCard softwareName="Grace Mobile App" />

      <div className="relative">
        <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search help topics (e.g. UPI, Tamil, Sync, Prayer)..."
          className="w-full pl-9 pr-3 py-2.5 rounded-2xl bg-[#10141e]/90 border border-white/10 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400"
        />
      </div>

      <div className="space-y-2.5">
        {filtered.map(({ icon: Icon, title, description }) => (
          <GlassCard key={title} theme={theme} className="flex items-start gap-3 p-3.5">
            <span className="rounded-xl bg-white/5 p-2 text-cyan-300 shrink-0">
              <Icon size={16} />
            </span>
            <div>
              <h3 className="text-xs font-bold text-white">{title}</h3>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-300">{description}</p>
            </div>
          </GlassCard>
        ))}

        {filtered.length === 0 && (
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4 text-center text-xs text-slate-400">
            No matching help topics found for &ldquo;{query}&rdquo;.
          </div>
        )}
      </div>

    </div>
  );
}
