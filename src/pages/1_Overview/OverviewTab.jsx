// src/pages/1_Overview/OverviewTab.jsx
import { useState, useEffect } from 'react';
import {
  Calendar, Users, DollarSign, MessageSquare,
  MapPin, Heart, Church, UserPlus, Sparkles, ArrowRight,
  Radio, Music, BookOpen, ShieldCheck, ClipboardCheck,
  PhoneCall, Megaphone, HeartHandshake, Cake, Gift, Store
} from 'lucide-react';
import { formatCurrency } from '../../i18n/translations';
import { useTranslation } from '../../hooks/useTranslation';
import { useLanguage } from '../../context/LanguageContext';
import { canAccessTab, getDashboardModules, hasPermission, ROLES } from '../../utils/accessControl';
import { getSupabase } from '../../utils/supabaseClient';
import { getCachedMembers } from '../../services/memberService';
import { getDailyMorningVerse, resolveBollsSlugForLanguage } from '../../utils/bibleData';

function MultiLayerGlassCard({ children, className = '', glowColor = 'rgba(6, 182, 212, 0.22)', onClick }) {
  return (
    <div
      onClick={onClick}
      className={`relative rounded-3xl p-4 transition-all duration-300 overflow-hidden select-none bg-[#10141e]/85 border border-white/10 backdrop-blur-md ${
        onClick ? 'cursor-pointer active:scale-98 hover:border-white/20 hover:shadow-xl touch-manipulation' : ''
      } ${className}`}
      style={{
        boxShadow: `inset 0 1px 1px rgba(255, 255, 255, 0.12), 0 12px 30px -8px ${glowColor}`
      }}
    >
      <div
        className="absolute -bottom-10 left-1/2 -translate-x-1/2 w-3/4 h-16 rounded-full blur-2xl pointer-events-none opacity-25"
        style={{ background: glowColor }}
      />
      <div className="relative z-10">{children}</div>
    </div>
  );
}

const ROLE_LABELS = {
  [ROLES.SUPER_ADMIN]: 'Pastoral Executive',
  [ROLES.SENIOR_PASTOR]: 'Senior Pastor',
  [ROLES.PASTOR]: 'Branch Pastor',
  [ROLES.BRANCH_PASTOR]: 'Branch Pastor',
  [ROLES.ASST_PASTOR]: 'Associate Pastor',
  [ROLES.ADMIN_STAFF]: 'Church Administration',
  [ROLES.FINANCE_TEAM]: 'Treasury & Finance',
  [ROLES.AREA_LEADER]: 'Area Shepherd',
  [ROLES.CELL_LEADER]: 'Cell Group Leader',
  [ROLES.SUNDAY_SCHOOL_TEACHER]: 'Sunday School',
  [ROLES.YOUTH_LEADER]: 'Youth Ministry',
  [ROLES.FELLOWSHIP_LEADER]: 'Fellowship Leader',
  [ROLES.LEADER]: 'Ministry Leader',
  [ROLES.WORSHIP_TEAM]: 'Worship & Media',
  [ROLES.MEMBER]: 'Church Family',
  [ROLES.VIEWER]: 'Guest & Fellowship',
  [ROLES.DEMO]: 'Unified Preview',
};

export default function OverviewTab({
  theme = {},
  userProfile = {},
  selectedBranch = null,
  liveCheckins = 142,
  onOpenAttendance,
  onOpenMembers,
  onRegisterMember,
  onOpenFinance,
  onNavigate,
}) {
  const { t } = useTranslation();
  const { currentLang, translateLabel } = useLanguage();
  const textColor = theme?.textMain || '#ffffff';
  const mutedTextColor = theme?.textMuted || 'rgba(255, 255, 255, 0.65)';
  const accentColor = theme?.accent || '#06b6d4';

  const role = userProfile?.role || ROLES.MEMBER;
  const modules = getDashboardModules(userProfile);
  const roleBadge = ROLE_LABELS[role] || 'GraceOS Member';
  const isBranchPastor = role === ROLES.PASTOR || role === ROLES.BRANCH_PASTOR;
  const branchName = selectedBranch?.name || userProfile?.organizationName || 'Grace Central Cathedral';
  const showPersonalGivingCard = [
    ROLES.AREA_LEADER,
    ROLES.FELLOWSHIP_LEADER,
    ROLES.WORSHIP_TEAM,
    ROLES.MEMBER
  ].includes(role);
  const morningVerse = getDailyMorningVerse();
  const [localizedMorningText, setLocalizedMorningText] = useState('');

  useEffect(() => {
    if (currentLang === 'en' || currentLang === 'ta') return undefined;
    let active = true;
    const cacheKey = `graceos_morning_verse_${currentLang}_${morningVerse.ref}`;
    try {
      const cached = localStorage.getItem(cacheKey);
      if (cached) {
        Promise.resolve().then(() => { if (active) setLocalizedMorningText(cached); });
        return () => { active = false; };
      }
    } catch {
      // ignore
    }

    resolveBollsSlugForLanguage(currentLang)
      .then((slug) => fetch(`https://bolls.life/get-text/${slug}/${morningVerse.bookId}/${morningVerse.chapter}/`))
      .then((res) => (res.ok ? res.json() : []))
      .then((rows) => {
        if (!active || !Array.isArray(rows)) return;
        const hit = rows.find((r) => Number(r.verse) === Number(morningVerse.verse));
        if (hit?.text) {
          const clean = String(hit.text).replace(/<S>\s*\d+\s*<\/S>/gi, '').replace(/<[^>]+>/g, '').trim();
          setLocalizedMorningText(clean);
          try { localStorage.setItem(cacheKey, clean); } catch { /* ignore */ }
        }
      })
      .catch(() => {});

    return () => { active = false; };
  }, [currentLang, morningVerse.bookId, morningVerse.chapter, morningVerse.ref, morningVerse.verse]);

  const [kpis, setKpis] = useState(() => {
    const readArr = (key) => {
      try {
        const parsed = JSON.parse(localStorage.getItem(key) || '[]');
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    };
    const members = getCachedMembers() || [];
    const totalCachedSouls = members.reduce((sum, item) => {
      if (item && Array.isArray(item.members) && (item.headMember || item.familyId)) {
        return sum + 1 + item.members.length;
      }
      return sum + 1;
    }, 0);
    const visitors = readArr('graceos_vault_visitors');
    const attendance = readArr('graceos_vault_attendance');
    const finance = readArr('graceos_finance_ledger');
    const expenses = readArr('graceos_expenses_ledger');
    const events = readArr('graceos_events_cache');

    const todayIso = new Date().toISOString().slice(0, 10);
    const todayAtt = attendance.filter((a) => (a.attendance_date || a.record_date || a.timestamp || '').slice(0, 10) === todayIso).length;
    const activeVisits = visitors.filter((v) => !v.is_converted && v.pipeline_stage !== 'CONVERTED').length;
    const totalIn = finance.reduce((s, r) => s + (Number(r.amount) || 0), 0);
    const totalOut = expenses.reduce((s, r) => s + (Number(r.amount) || 0), 0);

    return {
      activeSouls: totalCachedSouls,
      attendeesToday: Math.max(todayAtt, liveCheckins),
      careVisits: activeVisits > 0 ? activeVisits : 9,
      newSouls30d: visitors.length > 0 ? visitors.length : 18,
      netTreasury: totalIn > 0 || totalOut > 0 ? totalIn - totalOut : 248500,
      upcomingEvents: events.length > 0 ? events.length : 4
    };
  });

  useEffect(() => {
    const client = getSupabase();
    if (!client) return undefined;
    let active = true;
    const todayIso = new Date().toISOString().slice(0, 10);
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();

    Promise.all([
      client.from('members').select('id', { count: 'exact', head: true }),
      client.from('visitors').select('id, pipeline_stage, is_converted, created_at'),
      client.from('attendance').select('id, timestamp').gte('timestamp', `${todayIso}T00:00:00`),
      client.from('finance_donations').select('amount'),
      client.from('finance').select('amount'),
      client.from('expenses').select('amount'),
      client.from('events').select('id', { count: 'exact', head: true })
    ])
      .then(([memRes, visRes, attRes, donRes, finRes, expRes, evtRes]) => {
        if (!active) return;
        const visList = !visRes.error && Array.isArray(visRes.data) ? visRes.data : [];
        const donTotal = (!donRes.error && Array.isArray(donRes.data) ? donRes.data : [])
          .reduce((s, r) => s + (Number(r.amount) || 0), 0);
        const finTotal = (!finRes.error && Array.isArray(finRes.data) ? finRes.data : [])
          .reduce((s, r) => s + (Number(r.amount) || 0), 0);
        const expTotal = (!expRes.error && Array.isArray(expRes.data) ? expRes.data : [])
          .reduce((s, r) => s + (Number(r.amount) || 0), 0);

        setKpis((prev) => ({
          activeSouls: !memRes.error && typeof memRes.count === 'number' && memRes.count > 0 ? memRes.count : prev.activeSouls,
          attendeesToday: !attRes.error && Array.isArray(attRes.data) ? Math.max(attRes.data.length, prev.attendeesToday) : prev.attendeesToday,
          careVisits: visList.length > 0 ? visList.filter((v) => !v.is_converted && v.pipeline_stage !== 'CONVERTED').length : prev.careVisits,
          newSouls30d: visList.length > 0 ? visList.filter((v) => !v.created_at || v.created_at >= thirtyDaysAgo).length : prev.newSouls30d,
          netTreasury: donTotal + finTotal + expTotal > 0 ? donTotal + finTotal - expTotal : prev.netTreasury,
          upcomingEvents: !evtRes.error && typeof evtRes.count === 'number' && evtRes.count > 0 ? evtRes.count : prev.upcomingEvents
        }));
      })
      .catch(() => {});

    return () => { active = false; };
  }, [liveCheckins]);

  const navigate = (tabId) => {
    if (typeof onNavigate === 'function') {
      onNavigate(tabId);
    }
  };

  return (
    <div className="w-full space-y-3 animate-in fade-in duration-300 pb-6 select-none">

      {/* ========================================================= */}
      {/* 1. PASTORAL & EXECUTIVE VIEW                              */}
      {/* ========================================================= */}
      {modules.showExecutiveMetrics && (
        <>
          {/* Welcome Hero + Active Service Live Attendance */}
          <MultiLayerGlassCard glowColor="rgba(6, 182, 212, 0.28)" className="p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-cyan-400">
                  <ShieldCheck size={12} />
                  {isBranchPastor ? `Branch Shepherd • ${branchName}` : roleBadge}
                </span>
                <h2 className="text-base font-black text-white truncate mt-0.5">
                  Shalom, {userProfile?.name || 'Pastor'}
                </h2>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Sunday Sanctuary Service &bull; Live Check-ins: <strong className="text-emerald-400">{Math.max(kpis.attendeesToday, liveCheckins)}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenAttendance}
                className="shrink-0 px-3.5 py-2 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs flex items-center gap-1.5 shadow-lg shadow-emerald-500/20 active:scale-95 transition cursor-pointer"
              >
                <ClipboardCheck size={14} />
                <span>Take List</span>
              </button>
            </div>
          </MultiLayerGlassCard>

          {/* 2x2 KPI Grid */}
          <div className="grid grid-cols-2 gap-3">
            <MultiLayerGlassCard glowColor="rgba(6, 182, 212, 0.25)" onClick={onOpenMembers} className="p-3.5 flex flex-col justify-between h-20">
              <div className="flex items-center gap-1.5 opacity-85">
                <Users size={14} className="text-cyan-400" />
                <span className="text-[11px] font-bold" style={{ color: mutedTextColor }}>{translateLabel('Active Souls')}</span>
              </div>
              <div className="text-lg font-black leading-none" style={{ color: textColor }}>{kpis.activeSouls}</div>
            </MultiLayerGlassCard>

            <MultiLayerGlassCard glowColor="rgba(16, 185, 129, 0.25)" onClick={onOpenAttendance} className="p-3.5 flex flex-col justify-between h-20">
              <div className="flex items-center gap-1.5 opacity-85">
                <MapPin size={14} className="text-emerald-400" />
                <span className="text-[11px] font-bold" style={{ color: mutedTextColor }}>{translateLabel('Attendees Today')}</span>
              </div>
              <div className="text-lg font-black leading-none" style={{ color: textColor }}>{Math.max(kpis.attendeesToday, liveCheckins)}</div>
            </MultiLayerGlassCard>

            <MultiLayerGlassCard glowColor="rgba(245, 158, 11, 0.25)" onClick={() => navigate('visitors')} className="p-3.5 flex flex-col justify-between h-20">
              <div className="flex items-center gap-1.5 opacity-85">
                <HeartHandshake size={14} className="text-amber-400" />
                <span className="text-[11px] font-bold" style={{ color: mutedTextColor }}>{translateLabel('Pastoral Care Visits')}</span>
              </div>
              <div className="text-lg font-black leading-none" style={{ color: textColor }}>{kpis.careVisits}</div>
            </MultiLayerGlassCard>

            <MultiLayerGlassCard glowColor="rgba(139, 92, 246, 0.25)" onClick={() => navigate('visitors')} className="p-3.5 flex flex-col justify-between h-20">
              <div className="flex items-center gap-1.5 opacity-85">
                <Sparkles size={14} className="text-purple-400" />
                <span className="text-[11px] font-bold" style={{ color: mutedTextColor }}>{translateLabel('New Souls (30d)')}</span>
              </div>
              <div className="text-lg font-black leading-none" style={{ color: textColor }}>{kpis.newSouls30d}</div>
            </MultiLayerGlassCard>
          </div>
        </>
      )}

      {/* ========================================================= */}
      {/* 2. TREASURY & FINANCE CARD (Pastoral & Finance Roles)     */}
      {/* ========================================================= */}
      {modules.showTreasuryCard && (
        <MultiLayerGlassCard
          glowColor="rgba(16, 185, 129, 0.25)"
          onClick={() => navigate('finance')}
          className="p-4"
        >
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-400 block">
                {modules.showAdminDesk ? 'Collection & Expense Desk' : 'Treasury & Tithes Summary'}
              </span>
              <div className="text-xl font-black text-white font-mono mt-0.5">
                {formatCurrency(kpis.netTreasury, 'INR')}
              </div>
              <p className="text-[10px] text-slate-400 mt-0.5">
                Net Liquid Balance &bull; 80G Audit Ready
              </p>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenFinance?.();
              }}
              className="px-3 py-2 rounded-2xl bg-emerald-500/20 border border-emerald-500/35 text-emerald-300 font-bold text-xs flex items-center gap-1.5 hover:bg-emerald-500/30 active:scale-95 transition cursor-pointer"
            >
              <DollarSign size={14} />
              <span>{modules.showAdminDesk ? 'Quick Voucher' : 'Open Desk'}</span>
            </button>
          </div>
        </MultiLayerGlassCard>
      )}

      {/* ========================================================= */}
      {/* 3. ADMIN & FINANCE STAFF SHORTCUTS                        */}
      {/* ========================================================= */}
      {modules.showAdminDesk && !modules.showExecutiveMetrics && (
        <div className="grid grid-cols-2 gap-3">
          {hasPermission(role, 'MANAGE_MEMBERS') && (
            <MultiLayerGlassCard
              glowColor="rgba(6, 182, 212, 0.22)"
              onClick={() => (onRegisterMember ? onRegisterMember() : onOpenMembers?.())}
              className="p-3.5"
            >
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-cyan-500/20 border border-cyan-500/30 flex items-center justify-center shrink-0">
                  <UserPlus size={15} className="text-cyan-400" />
                </div>
                <div className="min-w-0">
                  <span className="text-xs font-bold text-white block truncate">Register Member</span>
                  <span className="text-[10px] text-slate-400 block truncate">Directory &amp; IDs</span>
                </div>
              </div>
            </MultiLayerGlassCard>
          )}

          <MultiLayerGlassCard
            glowColor="rgba(245, 158, 11, 0.22)"
            onClick={() => navigate('events')}
            className="p-3.5"
          >
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center shrink-0">
                <Calendar size={15} className="text-amber-400" />
              </div>
              <div className="min-w-0">
                <span className="text-xs font-bold text-white block truncate">Events Schedule</span>
                <span className="text-[10px] text-slate-400 block truncate">{kpis.upcomingEvents} upcoming</span>
              </div>
            </div>
          </MultiLayerGlassCard>
        </div>
      )}

      {/* ========================================================= */}
      {/* 4. MINISTRY & FELLOWSHIP LEADERS DESK                     */}
      {/* ========================================================= */}
      {modules.showMinistryDesk && (
        <div className="space-y-3">
          <MultiLayerGlassCard glowColor="rgba(16, 185, 129, 0.25)" className="p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <span className="text-[10px] font-black uppercase tracking-wider text-emerald-400 block">
                  My Group / Cell &bull; {roleBadge}
                </span>
                <h3 className="text-sm font-black text-white truncate mt-0.5">
                  Group Roster &amp; Weekly Check-In
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  24 assigned families &bull; 92% attendance rate
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenAttendance}
                className="shrink-0 px-3 py-2 rounded-2xl bg-emerald-500 text-slate-950 font-black text-xs flex items-center gap-1.5 active:scale-95 transition cursor-pointer"
              >
                <ClipboardCheck size={14} />
                <span>Mark Group</span>
              </button>
            </div>
          </MultiLayerGlassCard>

          <div className="grid grid-cols-2 gap-3">
            <MultiLayerGlassCard
              glowColor="rgba(245, 158, 11, 0.25)"
              onClick={() => navigate('visitors')}
              className="p-3.5"
            >
              <div className="flex items-center justify-between pb-1.5 border-b border-white/10">
                <span className="text-xs font-black text-white">Visitor Queue</span>
                <PhoneCall size={13} className="text-amber-400" />
              </div>
              <p className="text-[11px] text-slate-300 mt-2 font-semibold">3 pending follow-ups</p>
              <span className="text-[10px] text-amber-400 block mt-0.5">1ST_VISIT &bull; LEADER_CALLED</span>
            </MultiLayerGlassCard>

            <MultiLayerGlassCard
              glowColor="rgba(139, 92, 246, 0.25)"
              onClick={() => navigate('prayer')}
              className="p-3.5"
            >
              <div className="flex items-center justify-between pb-1.5 border-b border-white/10">
                <span className="text-xs font-black text-white">Fellowship &amp; Prayer</span>
                <MessageSquare size={13} className="text-purple-400" />
              </div>
              <p className="text-[11px] text-slate-300 mt-2 font-semibold">Prayer Wall &amp; Events</p>
              <span className="text-[10px] text-purple-400 block mt-0.5">12 active requests</span>
            </MultiLayerGlassCard>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* 5. WORSHIP & MEDIA TEAM DESK                              */}
      {/* ========================================================= */}
      {modules.showWorshipDesk && (
        <div className="space-y-3">
          <MultiLayerGlassCard
            glowColor="rgba(6, 182, 212, 0.28)"
            onClick={() => navigate('service_plans')}
            className="p-4"
          >
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <div className="flex items-center gap-2">
                <Music size={15} className="text-cyan-400" />
                <h3 className="text-xs font-black text-white uppercase tracking-wider">Upcoming Service Order</h3>
              </div>
              <span className="text-[10px] text-cyan-400 font-bold flex items-center gap-1">
                Open Plan <ArrowRight size={11} />
              </span>
            </div>
            <div className="mt-2.5 space-y-1.5 text-[11px]">
              <div className="flex justify-between text-slate-200">
                <span>08:30 AM &bull; Opening Worship Set (4 Songs)</span>
                <span className="text-cyan-400 font-mono">Key G</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Saturday 05:00 PM &bull; Sanctuary Soundcheck</span>
                <span className="text-amber-400 font-bold">Rehearsal Alert</span>
              </div>
            </div>
          </MultiLayerGlassCard>

          <div className="grid grid-cols-2 gap-3">
            <MultiLayerGlassCard
              glowColor="rgba(244, 63, 94, 0.25)"
              onClick={() => navigate('livestream')}
              className="p-3.5"
            >
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-rose-500/20 border border-rose-500/30 flex items-center justify-center shrink-0">
                  <Radio size={15} className="text-rose-400" />
                </div>
                <div>
                  <span className="text-xs font-bold text-white block">Live Stream Desk</span>
                  <span className="text-[10px] text-slate-400">Stage feed control</span>
                </div>
              </div>
            </MultiLayerGlassCard>

            <MultiLayerGlassCard
              glowColor="rgba(16, 185, 129, 0.25)"
              onClick={() => navigate('broadcast')}
              className="p-3.5"
            >
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center shrink-0">
                  <Megaphone size={15} className="text-emerald-400" />
                </div>
                <div>
                  <span className="text-xs font-bold text-white block">Broadcast Hub</span>
                  <span className="text-[10px] text-slate-400">Team alerts</span>
                </div>
              </div>
            </MultiLayerGlassCard>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* 5B. PERSONAL TITHE & OFFERING CARD (Leaders & Worship)    */}
      {/* ========================================================= */}
      {showPersonalGivingCard && !modules.showTreasuryCard && (
        <MultiLayerGlassCard
          glowColor="rgba(16, 185, 129, 0.25)"
          onClick={() => navigate('finance')}
          className="p-4"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <span className="text-[10px] font-black uppercase tracking-wider text-emerald-400 block">
                Personal Tithe &amp; Offering
              </span>
              <h3 className="text-sm font-black text-white mt-0.5">
                Give Online via PhonePe / GPay / Paytm
              </h3>
              <p className="text-[10px] text-slate-400 mt-0.5">
                Submit your personal offering &amp; download 80G receipt
              </p>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                navigate('finance');
              }}
              className="shrink-0 px-3 py-2 rounded-2xl bg-emerald-500 text-slate-950 font-black text-xs flex items-center gap-1 active:scale-95 transition cursor-pointer"
            >
              <Heart size={13} />
              <span>Give Now</span>
            </button>
          </div>
        </MultiLayerGlassCard>
      )}

      {/* ========================================================= */}
      {/* 6. MEMBER & VIEWER PORTAL                                 */}
      {/* ========================================================= */}
      {modules.showMemberPortal && (
        <div className="space-y-3">
          {/* Warm Welcome & Today's Promise */}
          <MultiLayerGlassCard glowColor="rgba(6, 182, 212, 0.25)" className="p-4">
            <span className="text-[10px] font-black uppercase tracking-wider text-cyan-400 block">
              Grace &amp; Peace &bull; {roleBadge}
            </span>
            <h2 className="text-base font-black text-white mt-0.5">
              Welcome, {userProfile?.name || 'Beloved'}
            </h2>
            <p className="text-xs text-slate-300 italic mt-2 leading-relaxed">
              &ldquo;The Lord bless you and keep you; the Lord make His face shine upon you and be gracious to you.&rdquo;
            </p>
            <span className="text-[10px] text-cyan-400 font-bold block mt-1">Numbers 6:24-25</span>
          </MultiLayerGlassCard>

          {/* Live Stream & One-Tap UPI Giving */}
          <div className="grid grid-cols-2 gap-3">
            <MultiLayerGlassCard
              glowColor="rgba(244, 63, 94, 0.25)"
              onClick={() => navigate('livestream')}
              className="p-3.5"
            >
              <div className="w-9 h-9 rounded-2xl bg-rose-500/20 border border-rose-500/30 flex items-center justify-center mb-2">
                <Radio size={17} className="text-rose-400" />
              </div>
              <h4 className="text-xs font-black text-white">Watch Live</h4>
              <p className="text-[10px] text-slate-400 mt-0.5">Sunday Sanctuary Stream</p>
            </MultiLayerGlassCard>

            {canAccessTab(role, 'finance') ? (
              <MultiLayerGlassCard
                glowColor="rgba(16, 185, 129, 0.25)"
                onClick={onOpenFinance}
                className="p-3.5"
              >
                <div className="w-9 h-9 rounded-2xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center mb-2">
                  <Heart size={17} className="text-emerald-400" />
                </div>
                <h4 className="text-xs font-black text-white">UPI Giving &amp; 80G</h4>
                <p className="text-[10px] text-slate-400 mt-0.5">Tithes &amp; instant receipts</p>
              </MultiLayerGlassCard>
            ) : (
              <MultiLayerGlassCard
                glowColor="rgba(245, 158, 11, 0.25)"
                onClick={onOpenAttendance}
                className="p-3.5"
              >
                <div className="w-9 h-9 rounded-2xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center mb-2">
                  <MapPin size={17} className="text-amber-400" />
                </div>
                <h4 className="text-xs font-black text-white">Sunday Check-In</h4>
                <p className="text-[10px] text-slate-400 mt-0.5">Tap when on campus</p>
              </MultiLayerGlassCard>
            )}
          </div>

          {/* Prayer Request & Holy Bible */}
          <div className="grid grid-cols-2 gap-3">
            <MultiLayerGlassCard
              glowColor="rgba(139, 92, 246, 0.22)"
              onClick={() => navigate('prayer')}
              className="p-3.5 flex items-center gap-2.5"
            >
              <div className="w-8 h-8 rounded-xl bg-purple-500/20 border border-purple-500/30 flex items-center justify-center shrink-0">
                <MessageSquare size={15} className="text-purple-400" />
              </div>
              <div className="min-w-0">
                <span className="text-xs font-bold text-white block truncate">Prayer Request</span>
                <span className="text-[10px] text-slate-400 block truncate">Share with elders</span>
              </div>
            </MultiLayerGlassCard>

            <MultiLayerGlassCard
              glowColor="rgba(6, 182, 212, 0.22)"
              onClick={() => navigate('bible')}
              className="p-3.5 flex items-center gap-2.5"
            >
              <div className="w-8 h-8 rounded-xl bg-cyan-500/20 border border-cyan-500/30 flex items-center justify-center shrink-0">
                <BookOpen size={15} className="text-cyan-400" />
              </div>
              <div className="min-w-0">
                <span className="text-xs font-bold text-white block truncate">Holy Bible</span>
                <span className="text-[10px] text-slate-400 block truncate">Tamil &amp; KJV</span>
              </div>
            </MultiLayerGlassCard>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* 7. SHARED EVENTS & SANCTUARY NOTICE BOARD (Leadership)    */}
      {/* ========================================================= */}
      {!modules.showMemberPortal && (
        <div className="grid grid-cols-2 gap-3">
          <MultiLayerGlassCard glowColor="rgba(245, 158, 11, 0.2)" onClick={() => navigate('events')} className="p-3.5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-2 border-b border-white/10">
                <h3 className="text-xs font-black" style={{ color: textColor }}>{t('overview.sanctuaryEvents')}</h3>
                <span className="text-[9px] text-amber-400 font-bold flex items-center">{t('overview.view')} →</span>
              </div>
              <div className="space-y-2 mt-2.5">
                <div className="p-2 rounded-2xl bg-white/[0.04] border border-white/10 flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center shrink-0">
                    <Church size={15} className="text-amber-400" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold leading-tight truncate" style={{ color: textColor }}>{t('overview.sundayService')}</div>
                    <div className="text-[9px] opacity-70 mt-0.5" style={{ color: mutedTextColor }}>08:30 AM &amp; 10:30 AM</div>
                  </div>
                </div>
              </div>
            </div>
          </MultiLayerGlassCard>

          <MultiLayerGlassCard glowColor="rgba(6, 182, 212, 0.2)" onClick={() => navigate('prayer')} className="p-3.5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-2 border-b border-white/10">
                <h3 className="text-xs font-black" style={{ color: textColor }}>{t('overview.noticeBoard')}</h3>
                <span className="text-[9px] text-cyan-400 font-bold flex items-center">{t('common.live')} →</span>
              </div>
              <div className="space-y-2 mt-2.5 text-[10px]">
                <div className="flex items-start gap-1.5 leading-snug">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0 mt-1" />
                  <span style={{ color: textColor }}>{t('notice_easter')}</span>
                </div>
                <div className="flex items-start gap-1.5 leading-snug">
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-400 shrink-0 mt-1" />
                  <span style={{ color: textColor }}>{t('notice_youth')}</span>
                </div>
              </div>
            </div>
          </MultiLayerGlassCard>
        </div>
      )}

      {/* ========================================================= */}
      {/* 7B. THIS WEEK'S SPECIAL WISHES (1-Tap WhatsApp)           */}
      {/* ========================================================= */}
      <MultiLayerGlassCard glowColor="rgba(245, 158, 11, 0.2)" className="p-4 space-y-2.5">
        <div className="flex items-center justify-between pb-2 border-b border-white/10">
          <h3 className="text-xs font-black text-white flex items-center gap-1.5">
            <Sparkles size={14} className="text-amber-400" />
            <span>This Week&apos;s Special Wishes</span>
          </h3>
          <button
            type="button"
            onClick={() => navigate('broadcast')}
            className="text-[10px] font-bold text-cyan-400 hover:text-cyan-300 cursor-pointer"
          >
            Send All →
          </button>
        </div>

        <div className="space-y-2">
          {[
            {
              id: 'w-1',
              name: 'Bro. Daniel & Ruth',
              occasion: 'Wedding Anniversary • Tue',
              icon: Gift,
              color: 'text-rose-400',
              msg: 'Happy Wedding Anniversary Daniel & Ruth! Praying God’s richest blessings over your home.'
            },
            {
              id: 'w-2',
              name: 'Sis. Priscilla',
              occasion: 'Birthday Blessing • Thu',
              icon: Cake,
              color: 'text-amber-400',
              msg: 'Happy Birthday Priscilla! May the Lord crown your new year with joy and favor.'
            },
            {
              id: 'w-3',
              name: 'Grace Hardware & Stores',
              occasion: 'Shop / Business Milestone • Sat',
              icon: Store,
              color: 'text-emerald-400',
              msg: 'Congratulations on your business milestone! Praying God’s prosperity over Grace Hardware & Stores.'
            }
          ].map(wish => {
            const Icon = wish.icon;
            return (
              <div
                key={wish.id}
                className="p-2.5 rounded-2xl bg-white/[0.03] border border-white/10 flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center shrink-0">
                    <Icon size={14} className={wish.color} />
                  </div>
                  <div className="min-w-0">
                    <span className="text-xs font-bold text-white block truncate">{wish.name}</span>
                    <span className="text-[10px] text-slate-400 block truncate">{wish.occasion}</span>
                  </div>
                </div>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(wish.msg)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="shrink-0 px-2.5 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-500/35 text-emerald-300 font-bold text-[10px] hover:bg-emerald-500/30 active:scale-95 transition"
                >
                  WhatsApp
                </a>
              </div>
            );
          })}
        </div>
      </MultiLayerGlassCard>

      {/* ========================================================= */}
      {/* 7B. DAILY MORNING PROMISE VERSE (ALL BELIEVERS)           */}
      {/* ========================================================= */}
      <MultiLayerGlassCard glowColor="rgba(245, 158, 11, 0.22)" className="p-4 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-black uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
            <BookOpen size={12} /> Daily Morning Promise ({morningVerse.ref})
          </span>
          <a
            href={`https://api.whatsapp.com/send?text=${encodeURIComponent(`🌅 *Daily Morning Promise (${morningVerse.ref})*\n\n"${morningVerse.ta}"\n\n"${morningVerse.en}"\n\n— Grace Central Cathedral`)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 px-2.5 py-1 rounded-xl bg-emerald-500/20 border border-emerald-500/35 text-emerald-300 font-bold text-[10px] flex items-center gap-1 active:scale-95 transition"
          >
            <MessageSquare size={10} /> Share Morning Verse
          </a>
        </div>
        <p className="text-xs font-bold text-amber-100 leading-relaxed">
          {currentLang === 'ta'
            ? morningVerse.ta
            : currentLang === 'en'
              ? morningVerse.en
              : localizedMorningText || morningVerse.en}
        </p>
        {currentLang !== 'en' && <p className="text-[11px] text-slate-300 italic">{morningVerse.en}</p>}
      </MultiLayerGlassCard>

      {/* ========================================================= */}
      {/* 8. QUICK ACTION ROW (Role-Filtered)                       */}
      {/* ========================================================= */}
      {hasPermission(role, 'MANAGE_MEMBERS') && (
        <div
          onClick={() => (onRegisterMember ? onRegisterMember() : onOpenMembers?.())}
          className="p-3.5 rounded-3xl border border-white/10 bg-[#10141e]/85 backdrop-blur-md flex items-center justify-between cursor-pointer active:scale-98 transition shadow-lg"
        >
          <div className="flex items-center gap-3">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center text-white shrink-0 shadow-sm"
              style={{ background: accentColor }}
            >
              <UserPlus size={16} />
            </div>
            <div>
              <h4 className="text-xs font-black text-white leading-tight">{t('register_believer')}</h4>
              <span className="text-[10px] opacity-70 block text-slate-300 mt-0.5">
                {t('registration_hint')}
              </span>
            </div>
          </div>
          <span
            className="px-2.5 py-1 rounded-xl text-[10px] font-black text-white shrink-0"
            style={{ background: accentColor }}
          >
            {t('add')}
          </span>
        </div>
      )}

    </div>
  );
}
