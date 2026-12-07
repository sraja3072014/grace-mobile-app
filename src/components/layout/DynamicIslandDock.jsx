// src/components/layout/DynamicIslandDock.jsx
import {
  Home, Users, Church, Radio, Plus, CheckSquare, DollarSign,
  UserPlus, HeartHandshake, WifiOff, LogIn, X
} from 'lucide-react';
import { canAccessTab, hasPermission, ROLES } from '../../utils/accessControl';
import { useLanguage } from '../../context/LanguageContext';

export default function DynamicIslandDock({
  activeTab = 'home',
  setActiveTab,
  onTabChange,
  activeSubMenu,
  setActiveSubMenu,
  isIslandExpanded,
  setIsIslandExpanded,
  onTriggerAction,
  role = ROLES.SUPER_ADMIN,
}) {
  const { translateLabel } = useLanguage();
  const handleTabSwitch = (tabId) => {
    if (typeof setActiveTab === 'function') {
      setActiveTab(tabId);
    } else if (typeof onTabChange === 'function') {
      onTabChange(tabId);
    }
  };

  const tabs = [
    { id: 'home', label: 'Home', icon: Home, hasSubMenu: false },
    {
      id: 'people',
      label: 'People',
      icon: Users,
      hasSubMenu: true,
      title: 'PEOPLE & SHEPHERDING',
      items: [
        { id: 'members',    label: 'Members Directory', desc: 'Unified family & household view' },
        { id: 'ministries', label: 'Ministries & Teams', desc: 'Fellowship & service teams' },
        { id: 'visitors',   label: 'Visitors Pipeline',  desc: '1st visit to member conversion' },
      ]
    },
    {
      id: 'church',
      label: 'Church',
      icon: Church,
      hasSubMenu: true,
      title: 'CHURCH OPERATIONS',
      items: [
        { id: 'finance',       label: 'Finance & 80G',   desc: 'Tithes, offerings & UPI receipts' },
        { id: 'events',        label: 'Event Calendar',  desc: 'Meetings & special services' },
        { id: 'service_plans', label: 'Service Plan',    desc: 'Worship & sermon order' },
        { id: 'certificates',  label: 'Certificates',    desc: 'Baptism, dedication & letters' },
      ]
    },
    {
      id: 'connect',
      label: 'Connect',
      icon: Radio,
      hasSubMenu: true,
      title: 'CONNECT & FELLOWSHIP',
      items: [
        { id: 'livestream', label: 'Live Streaming',            desc: 'Stage sanctuary broadcast' },
        { id: 'broadcast',  label: 'Broadcast & Special Wishes', desc: 'WhatsApp greetings & alerts' },
        { id: 'prayer',     label: 'Prayer Wall',               desc: '24/7 Watchers & intercession' },
        { id: 'polling',    label: 'Polling',                   desc: 'Live congregation polls' },
        { id: 'bible',      label: 'Holy Bible',                desc: 'Scripture (Tamil / KJV)' },
      ]
    },
  ];

  const visibleTabs = tabs.filter(tab => canAccessTab(role, tab.id));
  const leftTabs = visibleTabs.filter(tab => tab.id === 'home' || tab.id === 'people');
  const rightTabs = visibleTabs.filter(tab => tab.id === 'church' || tab.id === 'connect');

  const currentOpenMenu = visibleTabs.find(t => t.id === activeSubMenu);

  const quickActions = [
    {
      id: 'action_checkin',
      label: 'Service Check-In',
      desc: 'Geofenced Sunday attendance',
      icon: CheckSquare,
      color: 'text-emerald-400',
      visible: hasPermission(role, 'MARK_ATTENDANCE')
    },
    {
      id: 'action_offline_entry',
      label: 'Offline Entry',
      desc: 'Queue local attendance offline',
      icon: WifiOff,
      color: 'text-amber-400',
      visible: hasPermission(role, 'MANAGE_ATTENDANCE')
    },
    {
      id: 'action_add_member',
      label: 'Add Member / Family',
      desc: 'Register believer & household',
      icon: UserPlus,
      color: 'text-cyan-400',
      visible: hasPermission(role, 'MANAGE_MEMBERS')
    },
    {
      id: 'action_tithe',
      label: 'Record Tithe / Offering',
      desc: 'UPI QR, Bank or Cash 80G',
      icon: DollarSign,
      color: 'text-emerald-300',
      visible: canAccessTab(role, 'finance')
    },
    {
      id: 'action_prayer',
      label: 'Raise Prayer Request',
      desc: 'Post to 24/7 Prayer Wall',
      icon: HeartHandshake,
      color: 'text-rose-400',
      visible: canAccessTab(role, 'prayer')
    },
    {
      id: 'action_member_login',
      label: 'Member Login Form',
      desc: 'Switch to believer self-service',
      icon: LogIn,
      color: 'text-violet-400',
      visible: true
    }
  ].filter(item => item.visible);

  const renderTabButton = (tab) => {
    const Icon = tab.icon;
    const isTabActive = activeTab === tab.id || (tab.items && tab.items.some(i => i.id === activeTab));
    const isSubOpen = activeSubMenu === tab.id;

    return (
      <button
        key={tab.id}
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsIslandExpanded?.(false);
          if (tab.hasSubMenu) {
            if (typeof setActiveSubMenu === 'function') {
              setActiveSubMenu(isSubOpen ? null : tab.id);
            }
          } else {
            handleTabSwitch(tab.id);
            if (typeof setActiveSubMenu === 'function') setActiveSubMenu(null);
          }
        }}
        className={`flex items-center gap-1.5 transition-all duration-200 cursor-pointer active:scale-95 touch-manipulation ${
          isTabActive || isSubOpen
            ? 'px-3.5 py-2 rounded-full bg-white/15 border border-white/20 text-white font-bold text-xs shadow-md'
            : 'w-10 h-10 rounded-full text-slate-400 hover:text-white hover:bg-white/5 justify-center'
        }`}
      >
        <Icon size={17} className={isTabActive || isSubOpen ? 'text-white' : 'text-slate-400'} />
        {(isTabActive || isSubOpen) && <span className="text-xs tracking-tight">{translateLabel(tab.label)}</span>}
      </button>
    );
  };

  return (
    <>
      {/* ── Center (+) Quick-Action Bottom Sheet Modal ─────────────────────── */}
      {isIslandExpanded && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 backdrop-blur-sm p-4 pb-24">
          <button
            type="button"
            aria-label="Close quick actions"
            className="fixed inset-0 cursor-default"
            onClick={() => setIsIslandExpanded?.(false)}
          />
          <div className="relative z-10 w-full max-w-md rounded-3xl bg-[#10141e]/98 border border-white/15 p-4 shadow-2xl animate-in slide-in-from-bottom-6 duration-200">
            <div className="flex items-center justify-between pb-2.5 mb-3 border-b border-white/10">
              <div>
                <h3 className="text-xs font-black uppercase tracking-wider text-cyan-400">
                  Quick Actions Sheet
                </h3>
                <p className="text-[10px] text-slate-400">Role-aware instant tools</p>
              </div>
              <button
                type="button"
                onClick={() => setIsIslandExpanded?.(false)}
                className="p-1.5 rounded-full bg-white/10 text-slate-300 hover:text-white cursor-pointer"
              >
                <X size={14} />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {quickActions.map(action => {
                const Icon = action.icon;
                return (
                  <button
                    key={action.id}
                    type="button"
                    onClick={() => {
                      setIsIslandExpanded?.(false);
                      onTriggerAction?.(action.id);
                    }}
                    className="p-3 rounded-2xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 text-left flex items-start gap-2.5 active:scale-95 transition cursor-pointer"
                  >
                    <Icon size={17} className={`${action.color} shrink-0 mt-0.5`} />
                    <div className="min-w-0">
                      <span className="text-xs font-bold text-white block leading-tight">{translateLabel(action.label)}</span>
                      <span className="text-[10px] text-slate-400 block mt-0.5 leading-snug">{action.desc}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <div className="fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] inset-x-0 z-50 flex flex-col items-center justify-center px-4 pointer-events-none">

        {/* ── Sub Menu Popover ───────────────────────────────────────────────── */}
        {activeSubMenu && currentOpenMenu && (
          <div className="mb-3 w-80 max-w-[92vw] p-3 rounded-3xl bg-[#0f1420]/95 backdrop-blur-2xl border border-white/15 shadow-[0_20px_50px_rgba(0,0,0,0.85)] pointer-events-auto animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-white/10 px-2">
              <span className="text-[10px] font-extrabold tracking-wider text-slate-400 uppercase">
                {currentOpenMenu.title}
              </span>
              <span className="text-[9px] px-2 py-0.5 rounded-full bg-white/10 text-slate-300 font-semibold">
                Sub Menu
              </span>
            </div>

            <div className="space-y-1 max-h-64 overflow-y-auto no-scrollbar">
              {currentOpenMenu.items
                .filter(item => canAccessTab(role, item.id))
                .map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      handleTabSwitch(item.id);
                      if (typeof setActiveSubMenu === 'function') setActiveSubMenu(null);
                    }}
                    className={`w-full flex items-center justify-between p-2.5 rounded-2xl transition cursor-pointer text-left ${
                      activeTab === item.id
                        ? 'bg-cyan-500/20 border border-cyan-500/30 text-white'
                        : 'hover:bg-white/5 text-slate-200'
                    }`}
                  >
                    <div>
                      <p className="text-xs font-bold">{translateLabel(item.label)}</p>
                      <p className="text-[10px] text-slate-400">{item.desc}</p>
                    </div>
                  </button>
                ))}
            </div>
          </div>
        )}

        {/* ── Main Dark Glass Dynamic Island Capsule [ Home | People | (+) | Church | Connect ] ── */}
        <nav
          className="h-14 px-2.5 rounded-full bg-[#10141e]/95 backdrop-blur-2xl border border-white/15 shadow-[0_20px_45px_rgba(0,0,0,0.85)] flex items-center gap-1.5 pointer-events-auto select-none"
          aria-label="Bottom Navigation"
        >
          {leftTabs.map(renderTabButton)}

          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setActiveSubMenu?.(null);
              if (typeof setIsIslandExpanded === 'function') {
                setIsIslandExpanded(!isIslandExpanded);
              } else if (typeof onTriggerAction === 'function') {
                onTriggerAction('quick_action');
              }
            }}
            className={`w-10 h-10 rounded-full bg-cyan-400 text-slate-950 font-bold flex items-center justify-center shadow-lg shadow-cyan-400/30 cursor-pointer transition-transform duration-300 active:scale-90 mx-0.5 shrink-0 touch-manipulation ${
              isIslandExpanded ? 'rotate-45' : ''
            }`}
            aria-label="Quick Actions"
          >
            <Plus size={19} strokeWidth={2.8} />
          </button>

          {rightTabs.map(renderTabButton)}
        </nav>

      </div>
    </>
  );
}
