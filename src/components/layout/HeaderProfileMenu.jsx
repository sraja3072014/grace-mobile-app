import { useEffect, useRef, useState } from 'react';
import {
  ChevronRight,
  FileText,
  HelpCircle,
  LogOut,
  Settings,
  ShieldCheck,
  User
} from 'lucide-react';
import { useTranslation } from '../../context/LanguageContext';
import { clearSession, getActiveSession } from '../../utils/authSession';

export default function HeaderProfileMenu({
  userProfile = {},
  onOpenProfile,
  onOpenReports,
  onOpenSettings,
  onOpenHelp,
  onSignOut
}) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef(null);
  const session = getActiveSession();
  const user = {
    name: userProfile.name || session?.name || 'GraceOS User',
    role: userProfile.role || session?.role || 'MEMBER',
    email: userProfile.email || session?.email || ''
  };

  useEffect(() => {
    if (!isOpen) return undefined;
    const handlePointerDown = event => {
      if (!menuRef.current?.contains(event.target)) setIsOpen(false);
    };
    const handleKeyDown = event => {
      if (event.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleAction = callback => {
    setIsOpen(false);
    callback?.();
  };

  const handleSignOut = () => {
    setIsOpen(false);
    if (onSignOut) {
      onSignOut();
    } else {
      clearSession();
      window.location.reload();
    }
  };

  return (
    <div ref={menuRef} className="relative inline-block text-left">
      <button
        type="button"
        aria-label="User Menu"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(open => !open)}
        className="relative flex h-10 w-10 items-center justify-center rounded-full border-2 border-emerald-500 bg-emerald-500/20 text-emerald-400 shadow-lg shadow-emerald-500/10 transition hover:bg-emerald-500/30 active:scale-95"
      >
        <span className="select-none text-sm font-bold">
          {user.name.charAt(0).toUpperCase() || 'U'}
        </span>
        <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-slate-900 bg-emerald-400" />
      </button>

      {isOpen && (
        <div
          role="menu"
          className="absolute right-0 z-50 mt-2.5 w-72 rounded-2xl border border-white/10 bg-slate-900/95 p-2 text-slate-200 shadow-2xl backdrop-blur-xl animate-in fade-in zoom-in-95 duration-150"
        >
          <div className="mb-1.5 rounded-xl border border-white/5 bg-white/5 p-3">
            <div className="mb-1 flex items-center gap-1.5">
              <ShieldCheck size={14} className="text-emerald-400" />
              <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                {user.role}
              </span>
            </div>
            <h4 className="truncate text-sm font-bold text-white">{user.name}</h4>
            <p className="truncate text-xs text-slate-400">{user.email || t('no_email_available')}</p>
          </div>

          <div className="space-y-1">
            <button
              type="button"
              role="menuitem"
              onClick={() => handleAction(onOpenProfile)}
              className="group flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-slate-200 transition hover:bg-white/5 hover:text-white"
            >
              <div className="flex items-center gap-3">
                <div className="rounded-lg bg-emerald-500/10 p-2 text-emerald-400 group-hover:bg-emerald-500/20">
                  <User size={16} />
                </div>
                <div className="text-left">
                  <p className="text-xs font-semibold leading-tight">{t('user_profile')}</p>
                  <p className="text-[10px] text-slate-400">Personal &amp; Family Details</p>
                </div>
              </div>
              <ChevronRight size={14} className="text-slate-500 group-hover:text-white" />
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => handleAction(onOpenReports)}
              className="group flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-slate-200 transition hover:bg-white/5 hover:text-white"
            >
              <div className="flex items-center gap-3">
                <div className="rounded-lg bg-blue-500/10 p-2 text-blue-400 group-hover:bg-blue-500/20">
                  <FileText size={16} />
                </div>
                <div className="text-left">
                  <p className="text-xs font-semibold leading-tight">Reports &amp; Audits</p>
                  <p className="text-[10px] text-slate-400">Finance &amp; membership summaries</p>
                </div>
              </div>
              <ChevronRight size={14} className="text-slate-500 group-hover:text-white" />
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => handleAction(onOpenSettings)}
              className="group flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-slate-200 transition hover:bg-white/5 hover:text-white"
            >
              <div className="flex items-center gap-3">
                <div className="rounded-lg bg-cyan-500/10 p-2 text-cyan-400 group-hover:bg-cyan-500/20">
                  <Settings size={16} />
                </div>
                <div className="text-left">
                  <p className="text-xs font-semibold leading-tight">{t('settings')}</p>
                  <p className="text-[10px] text-slate-400">Vault, Sync, Ministry &amp; Language</p>
                </div>
              </div>
              <ChevronRight size={14} className="text-slate-500 group-hover:text-white" />
            </button>

            {onOpenHelp && (
              <button
                type="button"
                role="menuitem"
                onClick={() => handleAction(onOpenHelp)}
                className="group flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-slate-200 transition hover:bg-white/5 hover:text-white"
              >
                <div className="flex items-center gap-3">
                  <div className="rounded-lg bg-amber-500/10 p-2 text-amber-400 group-hover:bg-amber-500/20">
                    <HelpCircle size={16} />
                  </div>
                  <div className="text-left">
                    <p className="text-xs font-semibold leading-tight">Help &amp; Support</p>
                    <p className="text-[10px] text-slate-400">User Guides &amp; App Manual</p>
                  </div>
                </div>
                <ChevronRight size={14} className="text-slate-500 group-hover:text-white" />
              </button>
            )}
          </div>

          <div className="my-1.5 border-t border-white/5" />

          <button
            type="button"
            role="menuitem"
            onClick={handleSignOut}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-xs font-semibold text-rose-400 transition hover:bg-rose-500/10"
          >
            <div className="rounded-lg bg-rose-500/10 p-1.5 text-rose-400">
              <LogOut size={15} />
            </div>
            <span>{t('sign_out')}</span>
          </button>
        </div>
      )}
    </div>
  );
}
