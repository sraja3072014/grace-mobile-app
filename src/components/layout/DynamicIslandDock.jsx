import React from 'react';
import { 
  Home, Users, Church, Radio, Plus, CheckSquare, DollarSign, UserPlus
} from 'lucide-react';

export default function DynamicIslandDock({
  activeTab = 'home',
  setActiveTab,
  onTabChange,
  activeSubMenu,
  setActiveSubMenu,
  isIslandExpanded,
  setIsIslandExpanded,
  onTriggerAction
}) {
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
        { id: 'members', label: 'Members Directory', desc: 'Church members' },
        { id: 'visitors', label: 'Visitors Registry', desc: 'New visitors' },
        { id: 'ministries', label: 'Ministries & Teams', desc: 'Ministry teams' },
      ]
    },
    { 
      id: 'church', 
      label: 'Church', 
      icon: Church, 
      hasSubMenu: true,
      title: 'CHURCH OPERATIONS',
      items: [
        { id: 'finance', label: 'Finance & 80G', desc: 'Giving & accounts' },
        { id: 'events', label: 'Events Calendar', desc: 'Meetings & events' },
        { id: 'services', label: 'Service Plans', desc: 'Worship schedules' },
      ]
    },
    { 
      id: 'connect', 
      label: 'Connect', 
      icon: Radio, 
      hasSubMenu: true,
      title: 'CONNECT & FELLOWSHIP',
      items: [
        { id: 'livestream', label: 'Live Stream Desk', desc: 'Stage livestream' },
        { id: 'broadcast', label: 'Broadcast Hub', desc: 'SMS / WhatsApp notices' },
        { id: 'prayer', label: 'Prayer Wall', desc: 'Prayer requests' },
        { id: 'bible', label: 'Holy Bible', desc: 'Scripture (Tamil / KJV)' },
      ]
    },
  ];

  const currentOpenMenu = tabs.find(t => t.id === activeSubMenu);

  return (
    <div className="fixed bottom-5 inset-x-0 z-50 flex flex-col items-center justify-center px-4 pointer-events-none">
      
      {/* 🌟 1. Sub Menu Popover (வீடியோவில் தோன்றும் கருமை நிற கிளாஸ் சப்-மெனு) */}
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

          <div className="space-y-1">
            {currentOpenMenu.items.map((item) => (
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
                  <p className="text-xs font-bold">{item.label}</p>
                  <p className="text-[10px] text-slate-400">{item.desc}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 🌟 2. Quick Action Pills (வீடியோவில் ப்ளஸ் (+) பட்டன் அழுத்தினால் மேலே வருவது) */}
      {isIslandExpanded && (
        <div className="mb-3 p-2 rounded-3xl bg-[#0f1420]/95 backdrop-blur-2xl border border-white/15 shadow-[0_20px_50px_rgba(0,0,0,0.85)] flex items-center gap-2 pointer-events-auto animate-in zoom-in-95 duration-200">
          <button
            type="button"
            onClick={() => {
              onTriggerAction?.('action_checkin');
              setIsIslandExpanded?.(false);
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/10 text-xs font-bold text-white cursor-pointer active:scale-95 transition"
          >
            <CheckSquare size={14} className="text-emerald-400" />
            <span>Check-In</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onTriggerAction?.('action_tithe');
              setIsIslandExpanded?.(false);
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/10 text-xs font-bold text-white cursor-pointer active:scale-95 transition"
          >
            <DollarSign size={14} className="text-cyan-400" />
            <span>Tithe</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onTriggerAction?.('action_add_member');
              setIsIslandExpanded?.(false);
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/10 text-xs font-bold text-white cursor-pointer active:scale-95 transition"
          >
            <UserPlus size={14} className="text-amber-400" />
            <span>Member</span>
          </button>
        </div>
      )}

      {/* 🌟 3. Main Dark Glass Dynamic Island Capsule (வீடியோவில் உள்ள அசல் நிறம்) */}
      <nav 
        className="h-14 px-3 rounded-full bg-[#10141e]/90 backdrop-blur-2xl border border-white/15 shadow-[0_20px_45px_rgba(0,0,0,0.8)] flex items-center gap-1.5 pointer-events-auto select-none"
        aria-label="Bottom Navigation"
      >
        {tabs.map((tab) => {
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
                if (tab.hasSubMenu) {
                  if (typeof setActiveSubMenu === 'function') {
                    setActiveSubMenu(isSubOpen ? null : tab.id);
                  }
                } else {
                  handleTabSwitch(tab.id);
                  if (typeof setActiveSubMenu === 'function') setActiveSubMenu(null);
                }
              }}
              className={`flex items-center gap-1.5 transition-all duration-200 cursor-pointer active:scale-95 ${
                isTabActive || isSubOpen
                  ? 'px-4 py-2 rounded-full bg-white/15 border border-white/20 text-white font-bold text-xs shadow-md'
                  : 'w-10 h-10 rounded-full text-slate-400 hover:text-white hover:bg-white/5 justify-center'
              }`}
            >
              <Icon size={17} className={isTabActive || isSubOpen ? 'text-white' : 'text-slate-400'} />
              {(isTabActive || isSubOpen) && <span className="text-xs tracking-tight">{tab.label}</span>}
            </button>
          );
        })}

        {/* Floating Cyan Plus (+) Trigger */}
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (typeof setIsIslandExpanded === 'function') {
              setIsIslandExpanded(!isIslandExpanded);
            } else if (typeof onTriggerAction === 'function') {
              onTriggerAction('quick_action');
            }
          }}
          className={`w-9 h-9 rounded-full bg-cyan-400 text-slate-950 font-bold flex items-center justify-center shadow-lg shadow-cyan-400/30 cursor-pointer transition-transform duration-300 active:scale-90 ml-1 ${
            isIslandExpanded ? 'rotate-45' : ''
          }`}
          aria-label="Quick Actions"
        >
          <Plus size={19} strokeWidth={2.8} />
        </button>
      </nav>

    </div>
  );
}