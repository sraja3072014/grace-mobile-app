import { ArrowLeft, BookOpen, CircleHelp, Settings, ShieldCheck } from 'lucide-react';
import GlassCard from '../components/common/GlassCard';

const guides = [
  {
    icon: BookOpen,
    title: 'Find your way around',
    description: 'Use the bottom navigation to move between Home, People, Church, and Connect. Choose a section to see its available pages.'
  },
  {
    icon: ShieldCheck,
    title: 'Manage your profile',
    description: 'Open the avatar menu to view your profile, access settings, find reports available to your role, or sign out.'
  },
  {
    icon: Settings,
    title: 'Work with your vault',
    description: 'Open Settings to manage sync and vault options. When offline, some information may be limited to data saved on this device.'
  }
];

export default function HelpSupportPage({ theme, onBack }) {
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
            <CircleHelp size={18} className="text-amber-300" />
            Help &amp; Support
          </h2>
          <p className="text-[11px] opacity-60">Quick guidance for using GraceOS</p>
        </div>
      </div>

      {guides.map(({ icon: Icon, title, description }) => (
        <GlassCard key={title} theme={theme} className="flex items-start gap-3 p-4">
          <span className="rounded-xl bg-white/5 p-2 text-cyan-300">
            <Icon size={16} />
          </span>
          <div>
            <h3 className="text-sm font-bold">{title}</h3>
            <p className="mt-1 text-xs leading-relaxed opacity-70">{description}</p>
          </div>
        </GlassCard>
      ))}

      <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
        <h3 className="text-sm font-bold">Contact support</h3>
        <p className="mt-1 text-xs leading-relaxed opacity-70">
          Support contact details have not been configured. Please contact your church administrator for assistance.
        </p>
      </div>
    </div>
  );
}
