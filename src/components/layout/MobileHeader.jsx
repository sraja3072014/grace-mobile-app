// src/components/layout/MobileHeader.jsx
import { useState, useRef, useEffect } from 'react';
import {
  Bell, ChevronDown, User, FileText, Settings, HelpCircle, LogOut, LogIn,
  Flame, Check, Building2, Users, HeartHandshake, BookOpen, Sparkles, X, ShieldCheck
} from 'lucide-react';
import { getActiveSession, clearSession } from '../../utils/authSession';
import { hasPermission, ROLES } from '../../utils/accessControl';
import { DEFAULT_CAMPUSES } from '../../constants/churchDefaults';
import { getMobileLicenseState, getLicenseStatusLabel } from '../../utils/mobileLicenseManager';
import { useLanguage } from '../../context/LanguageContext';

function getInitials(name) {
  if (!name) return 'RD';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

const INITIAL_NOTIFICATIONS = [
  {
    id: 'n-1',
    title: 'This Week Birthdays & Anniversaries',
    detail: '4 believers celebrating milestones this week. Send a WhatsApp wish!',
    time: '10m ago',
    type: 'wish',
    unread: true
  },
  {
    id: 'n-2',
    title: 'Urgent Prayer Alert',
    detail: '24/7 Watchers raised an intercession alert for Sister Sarah’s family.',
    time: '1h ago',
    type: 'prayer',
    unread: true
  },
  {
    id: 'n-3',
    title: 'Cloud Sync Ready',
    detail: 'Offline vault & bidirectional delta engine synchronized cleanly.',
    time: 'Today',
    type: 'sync',
    unread: false
  }
];

export default function MobileHeader({
  onOpenProfile,
  onOpenReports,
  onOpenSettings,
  onOpenHelp,
  onSignOut,
  onNavigate,
  onOpenCampusModal,
  branches = DEFAULT_CAMPUSES,
  selectedBranch,
  onSelectBranch,
  userProfile,
  realRole,
  previewRole,
  onChangePreviewRole,
}) {
  const { translateLabel } = useLanguage();
  const [churchMenuOpen, setChurchMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState(INITIAL_NOTIFICATIONS);

  const leftMenuRef = useRef(null);
  const rightMenuRef = useRef(null);

  const user = userProfile || getActiveSession() || { name: 'Raja D', role: ROLES.SUPER_ADMIN, email: 'pastor.lead@graceos.org' };
  const role = user?.role || ROLES.MEMBER;
  const isGuestOrDemo = role === ROLES.DEMO || role === ROLES.VIEWER || user?.isDemoMode;
  const canViewReports = hasPermission(role, 'VIEW_REPORTS');

  const campusList = branches?.length ? branches : DEFAULT_CAMPUSES;
  const activeBranch = selectedBranch || campusList.find(b => b.isHQ) || campusList[0];
  const orderedCampuses = [
    activeBranch,
    ...campusList.filter(b => b.id !== activeBranch?.id)
  ].filter(Boolean);

  const badgeCode = activeBranch?.code?.slice(0, 2) || 'GC';
  const campusName = activeBranch?.name || 'Grace Central Cathedral';
  const campusLoc = activeBranch
    ? `${activeBranch.city || 'Campus'} \u2022 ${activeBranch.isHQ ? 'HQ' : 'Branch'}`
    : 'Koduvai \u2022 HQ';

  const DEFAULT_NOTICE = 'Annual General Body Meeting scheduled next week \u2022 Fasting prayer on Friday 10 AM \u2022 1st Service begins at 08:30 AM \u2022 Youth Fellowship Saturday 05:30 PM';
  const [noticeText, setNoticeText] = useState(() => {
    try {
      return localStorage.getItem('graceos_custom_notice') || DEFAULT_NOTICE;
    } catch {
      return DEFAULT_NOTICE;
    }
  });

  useEffect(() => {
    const refreshNotice = () => {
      try {
        setNoticeText(localStorage.getItem('graceos_custom_notice') || DEFAULT_NOTICE);
      } catch {
        setNoticeText(DEFAULT_NOTICE);
      }
    };
    window.addEventListener('grace_notice_updated', refreshNotice);
    return () => window.removeEventListener('grace_notice_updated', refreshNotice);
  }, []);

  const [licenseState, setLicenseState] = useState(getMobileLicenseState);

  useEffect(() => {
    const refreshLicense = () => setLicenseState(getMobileLicenseState());
    window.addEventListener('grace_license_updated', refreshLicense);
    return () => window.removeEventListener('grace_license_updated', refreshLicense);
  }, []);

  const unreadCount = notifications.filter(n => n.unread).length;

  useEffect(() => {
    function handleClickOutside(e) {
      if (leftMenuRef.current && !leftMenuRef.current.contains(e.target)) {
        setChurchMenuOpen(false);
      }
      if (rightMenuRef.current && !rightMenuRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const ministryLinks = [
    { id: 'info', label: 'Church Information', icon: Building2, action: () => onOpenCampusModal?.('info') },
    { id: 'access', label: 'User Access', icon: ShieldCheck, action: () => onOpenCampusModal?.('users') },
    { id: 'care', label: 'Care Team', icon: HeartHandshake, action: () => onNavigate?.('visitors') },
    { id: 'sunday_school', label: 'Sunday School', icon: BookOpen, action: () => onNavigate?.('ministries') },
    { id: 'youth', label: 'Youth Fellowship', icon: Sparkles, action: () => onNavigate?.('ministries') },
    { id: 'womens', label: "Women's Fellowship", icon: Users, action: () => onNavigate?.('ministries') },
    { id: 'mens', label: "Men's Fellowship", icon: Users, action: () => onNavigate?.('ministries') }
  ];

  const markAllRead = () => {
    setNotifications(prev => prev.map(n => ({ ...n, unread: false })));
  };

  return (
    <header className="sticky top-0 z-40 w-full select-none">
      <div className="max-w-lg mx-auto w-full px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-1.5 space-y-2">

        {/* ── Row 1: Left Church Pill + Right Bell & Avatar ──────────────── */}
        <div className="flex items-center justify-between gap-2.5 w-full">

          {/* Left Compact Church Switcher Pill + Popover */}
          <div className="relative w-auto max-w-[205px] sm:max-w-[245px] shrink-0" ref={leftMenuRef}>
            <button
              type="button"
              onClick={() => {
                setChurchMenuOpen(!churchMenuOpen);
                setProfileOpen(false);
              }}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-full bg-[#10141e]/90 backdrop-blur-xl border border-white/10 shadow-md active:scale-95 transition text-left cursor-pointer touch-manipulation"
            >
              <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-cyan-500 to-teal-400 text-slate-950 flex items-center justify-center font-black text-xs shadow-sm shrink-0">
                {badgeCode}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1">
                  <span className="text-xs font-bold text-white leading-tight truncate">
                    {campusName}
                  </span>
                  <ChevronDown size={14} className="text-slate-400 shrink-0" />
                </div>
                <p className="text-[10px] text-slate-400 font-medium truncate">{campusLoc}</p>
              </div>
            </button>

            {churchMenuOpen && (
              <div className="absolute left-0 mt-2.5 w-72 max-w-[88vw] rounded-3xl bg-[#0f1420]/98 backdrop-blur-2xl border border-white/15 shadow-2xl p-3 z-50 text-slate-200 max-h-[72vh] overflow-y-auto no-scrollbar">
                {/* Section 1: CHURCH & MINISTRIES */}
                <div className="mb-3">
                  <span className="px-2 text-[9px] font-black uppercase tracking-widest text-slate-400 block mb-1.5">
                    CHURCH &amp; MINISTRIES
                  </span>
                  <div className="space-y-0.5">
                    {ministryLinks.map(item => {
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setChurchMenuOpen(false);
                            item.action?.();
                          }}
                          className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-white/5 text-xs font-semibold text-slate-200 hover:text-white transition text-left cursor-pointer"
                        >
                          <Icon size={14} className="text-cyan-400 shrink-0" />
                          <span className="truncate">{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Section 2: MY CHURCH & BRANCHES */}
                <div className="pt-2.5 border-t border-white/10">
                  <div className="flex items-center justify-between px-2 mb-1.5">
                    <span className="text-[9px] font-black uppercase tracking-widest text-slate-400">
                      MY CHURCH &amp; BRANCHES
                    </span>
                    {onOpenCampusModal && (
                      <button
                        type="button"
                        onClick={() => {
                          setChurchMenuOpen(false);
                          onOpenCampusModal();
                        }}
                        className="text-[10px] font-bold text-cyan-400 hover:text-cyan-300 cursor-pointer"
                      >
                        Manage
                      </button>
                    )}
                  </div>
                  <div className="space-y-1">
                    {orderedCampuses.map(branch => {
                      const isActive = branch.id === activeBranch?.id;
                      return (
                        <button
                          key={branch.id}
                          type="button"
                          onClick={() => {
                            onSelectBranch?.(branch);
                            setChurchMenuOpen(false);
                          }}
                          className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl border text-left transition cursor-pointer ${
                            isActive
                              ? 'bg-emerald-500/15 border-emerald-500/35 text-white'
                              : 'bg-white/[0.02] border-transparent hover:bg-white/5 text-slate-300'
                          }`}
                        >
                          <div className="min-w-0">
                            <span className="text-xs font-bold block truncate">{branch.name}</span>
                            <span className="text-[10px] text-slate-400 block truncate">
                              {branch.isHQ ? 'Main Sanctuary' : 'Branch Campus'} &bull; {branch.city}
                            </span>
                          </div>
                          {isActive && (
                            <span className="w-5 h-5 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-emerald-400 flex items-center justify-center shrink-0 shadow-[0_0_12px_rgba(16,185,129,0.5)]">
                              <Check size={12} strokeWidth={3} />
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Right Notification Bell + Profile Avatar */}
          <div className="flex items-center gap-2 shrink-0" ref={rightMenuRef}>
            <button
              type="button"
              onClick={() => {
                setNotificationsOpen(true);
                setProfileOpen(false);
                setChurchMenuOpen(false);
              }}
              className="relative w-10 h-10 rounded-full bg-[#10141e]/90 backdrop-blur-xl border border-white/10 flex items-center justify-center text-slate-300 shadow-sm hover:text-white active:scale-95 transition cursor-pointer"
              aria-label="Notifications"
            >
              <Bell size={17} />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[9px] font-black flex items-center justify-center border border-[#0a0d14]">
                  {unreadCount}
                </span>
              )}
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(!profileOpen);
                  setChurchMenuOpen(false);
                }}
                className="w-10 h-10 rounded-full bg-emerald-500/10 border-2 border-emerald-500/60 text-emerald-400 flex items-center justify-center shadow-md hover:bg-emerald-500/20 active:scale-95 transition font-bold text-xs cursor-pointer"
                aria-label="User Profile"
              >
                {getInitials(user?.name)}
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2.5 w-64 rounded-3xl bg-[#0f1420]/98 backdrop-blur-2xl border border-white/15 shadow-2xl p-2.5 z-50 text-slate-200">
                  <div className="p-3 rounded-2xl bg-white/5 border border-white/10 mb-1.5 space-y-0.5">
                    <span className="text-[10px] uppercase font-bold tracking-wider text-emerald-400 block">
                      {role}
                    </span>
                    <h4 className="text-sm font-bold text-white truncate">{user.name}</h4>
                    <p className="text-[10px] text-cyan-300 truncate">{campusName}</p>
                    <button
                      type="button"
                      onClick={() => { setProfileOpen(false); onOpenSettings?.('license'); }}
                      className={`mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black cursor-pointer ${
                        licenseState?.isActivated
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/35'
                          : 'bg-amber-500/20 text-amber-300 border border-amber-500/35'
                      }`}
                    >
                      <ShieldCheck size={10} />
                      <span>{getLicenseStatusLabel(licenseState)}</span>
                    </button>
                  </div>

                  <div className="space-y-0.5 text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => { setProfileOpen(false); onOpenProfile?.(); }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-white/5 text-slate-200 hover:text-white transition cursor-pointer"
                    >
                      <User size={15} /> <span>{translateLabel('View Profile')}</span>
                    </button>

                    {canViewReports && (
                      <button
                        type="button"
                        onClick={() => { setProfileOpen(false); onOpenReports?.(); }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-white/5 text-slate-200 hover:text-white transition cursor-pointer"
                      >
                        <FileText size={15} /> <span>{translateLabel('Reports & Audit')}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => { setProfileOpen(false); onOpenSettings?.('profile'); }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-white/5 text-slate-200 hover:text-white transition cursor-pointer"
                    >
                      <Settings size={15} /> <span>{translateLabel('Settings')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => { setProfileOpen(false); onOpenHelp?.(); }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-white/5 text-slate-200 hover:text-white transition cursor-pointer"
                    >
                      <HelpCircle size={15} /> <span>{translateLabel('Help & Support')}</span>
                    </button>

                    <div className="border-t border-white/10 my-1" />

                    {(realRole || role) === ROLES.SUPER_ADMIN && onChangePreviewRole && (
                      <div className="px-2 py-1.5 space-y-1">
                        <span className="text-[9px] font-black uppercase tracking-wider text-amber-300 block">
                          QA Role Preview
                        </span>
                        <select
                          value={previewRole || ''}
                          onChange={(e) => {
                            onChangePreviewRole(e.target.value || null);
                            setProfileOpen(false);
                          }}
                          className="w-full px-2 py-1.5 rounded-xl bg-slate-900 border border-amber-400/30 text-[11px] font-bold text-white cursor-pointer"
                        >
                          <option value="">Super Admin (Default)</option>
                          <option value={ROLES.SENIOR_PASTOR}>Senior Pastor</option>
                          <option value={ROLES.FINANCE_TEAM}>Finance Staff</option>
                          <option value={ROLES.AREA_LEADER}>Area Leader</option>
                          <option value={ROLES.WORSHIP_TEAM}>Worship Team</option>
                          <option value={ROLES.MEMBER}>Church Member</option>
                        </select>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => { setProfileOpen(false); onSignOut ? onSignOut() : clearSession(); }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-rose-500/10 text-rose-400 transition cursor-pointer"
                    >
                      {isGuestOrDemo ? <LogIn size={15} /> : <LogOut size={15} />}
                      <span>{translateLabel(isGuestOrDemo ? 'Sign In' : 'Sign Out')}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ── Row 2: Scrolling NOTICE Marquee (100% flush with Row 1 edges) ── */}
        <div className="w-full flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#0d111a]/90 backdrop-blur-xl border border-white/10 shadow-sm overflow-hidden text-xs">
          <div className="flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-cyan-400 text-slate-950 font-black text-[10px] uppercase tracking-wider shrink-0">
            <Flame size={12} />
            <span>NOTICE</span>
          </div>
          <div className="flex-1 min-w-0 overflow-hidden">
            <div className="animate-marquee text-slate-300 font-medium text-[11px]">
              <span className="pr-8">
                {noticeText}
              </span>
              <span className="pr-8" aria-hidden="true">
                {noticeText}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ── Slide-Over Notification Center ──────────────────────────────── */}
      {notificationsOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-sm">
          <button
            type="button"
            aria-label="Close notifications"
            className="flex-1 cursor-default"
            onClick={() => setNotificationsOpen(false)}
          />
          <aside className="w-full max-w-sm h-full bg-[#10141e]/98 border-l border-white/15 p-5 flex flex-col shadow-2xl animate-in slide-in-from-right duration-200">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div>
                <h3 className="text-sm font-black text-white flex items-center gap-2">
                  <Bell size={16} className="text-cyan-400" />
                  <span>Notification Center</span>
                </h3>
                <p className="text-[10px] text-slate-400 mt-0.5">
                  {unreadCount} unread alerts &bull; {campusName}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllRead}
                    className="text-[10px] font-bold text-cyan-400 hover:text-cyan-300 cursor-pointer"
                  >
                    Mark read
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setNotificationsOpen(false)}
                  className="p-1.5 rounded-full bg-white/10 text-slate-300 hover:text-white cursor-pointer"
                >
                  <X size={15} />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto no-scrollbar py-4 space-y-2.5">
              {notifications.map(item => (
                <div
                  key={item.id}
                  className={`p-3.5 rounded-2xl border transition ${
                    item.unread
                      ? 'bg-cyan-500/10 border-cyan-400/30'
                      : 'bg-white/[0.03] border-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-white">{item.title}</span>
                    <span className="text-[10px] font-mono text-slate-400 shrink-0">{item.time}</span>
                  </div>
                  <p className="text-[11px] text-slate-300 mt-1 leading-relaxed">{item.detail}</p>
                </div>
              ))}
            </div>
          </aside>
        </div>
      )}
    </header>
  );
}
