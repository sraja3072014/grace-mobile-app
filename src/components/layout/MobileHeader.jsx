import React, { useState, useRef, useEffect } from 'react';
import { Bell, ChevronDown, Flame, User, FileText, Settings, HelpCircle, LogOut } from 'lucide-react';
import { getActiveSession, clearSession } from '../../utils/authSession';

export default function MobileHeader({ 
  onOpenProfile, 
  onOpenReports, 
  onOpenSettings, 
  onOpenHelp, 
  onSignOut,
  onOpenNotifications,
  onOpenCampusModal
}) {
  const [profileOpen, setProfileOpen] = useState(false);
  const menuRef = useRef(null);
  const user = getActiveSession() || { name: 'Raja S', role: 'SUPER_ADMIN', email: 'pastor.lead@graceos.org' };

  useEffect(() => {
    function handleClickOutside(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <header className="sticky top-0 z-40 w-full px-4 pt-3 pb-2 space-y-2">
      <div className="flex items-center justify-between gap-3">
        
        {/* இடதுபுறம்: சபை & கேம்பஸ் பில் (வீடியோவில் உள்ளது போன்றே GC சியான் பேட்ஜ் & டார்க் கிளாஸ்) */}
        <button 
          type="button"
          onClick={() => onOpenCampusModal ? onOpenCampusModal() : onOpenSettings?.()}
          className="flex items-center gap-2.5 px-3 py-1.5 rounded-full bg-[#10141e]/90 backdrop-blur-xl border border-white/10 shadow-md active:scale-95 transition text-left"
        >
          <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-cyan-500 to-teal-400 text-slate-950 flex items-center justify-center font-black text-xs shadow-sm">
            GC
          </div>
          <div>
            <div className="flex items-center gap-1">
              <span className="text-xs font-bold text-white leading-tight">Grace Central Cath...</span>
              <ChevronDown size={14} className="text-slate-400" />
            </div>
            <p className="text-[10px] text-slate-400 font-medium">Koduvai • HQ</p>
          </div>
        </button>

        {/* வலதுபுறம்: பெல் ஐகான் + அவதார் (Local Vault முழுமையாக நீக்கப்பட்டுள்ளது) */}
        <div className="flex items-center gap-2" ref={menuRef}>
          {/* நோட்டிபிகேஷன் மணி */}
          <button
            type="button"
            onClick={onOpenNotifications}
            className="w-10 h-10 rounded-full bg-[#10141e]/90 backdrop-blur-xl border border-white/10 flex items-center justify-center text-slate-300 shadow-sm hover:text-white active:scale-95 transition"
            aria-label="Notifications"
          >
            <Bell size={17} />
          </button>

          {/* பயனர் அவதார் (பச்சை நிற வட்ட அவுட்லைன்) */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setProfileOpen(!profileOpen)}
              className="w-10 h-10 rounded-full bg-emerald-500/10 border-2 border-emerald-500/50 text-emerald-400 flex items-center justify-center shadow-md hover:bg-emerald-500/20 active:scale-95 transition"
              aria-label="User Profile"
            >
              <User size={18} />
            </button>

            {/* அவதார் பாப்-அப் மெனு */}
            {profileOpen && (
              <div className="absolute right-0 mt-2.5 w-64 rounded-3xl bg-[#0f1420]/98 backdrop-blur-2xl border border-white/15 shadow-2xl p-2.5 z-50 text-slate-200">
                <div className="p-3 rounded-2xl bg-white/5 border border-white/10 mb-1.5">
                  <span className="text-[10px] uppercase font-bold tracking-wider text-emerald-400">
                    {user.role || 'Super Admin'}
                  </span>
                  <h4 className="text-sm font-bold text-white truncate">{user.name}</h4>
                  <p className="text-xs text-slate-400 truncate">{user.email}</p>
                </div>

                <div className="space-y-0.5 text-xs font-semibold">
                  <button 
                    type="button" 
                    onClick={() => { setProfileOpen(false); onOpenProfile?.(); }} 
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-white/5 text-slate-200 hover:text-white transition"
                  >
                    <User size={15} /> <span>View Profile</span>
                  </button>
                  <button 
                    type="button" 
                    onClick={() => { setProfileOpen(false); onOpenReports?.(); }} 
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-white/5 text-slate-200 hover:text-white transition"
                  >
                    <FileText size={15} /> <span>Reports & Audits</span>
                  </button>
                  <button 
                    type="button" 
                    onClick={() => { setProfileOpen(false); onOpenSettings?.(); }} 
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-white/5 text-slate-200 hover:text-white transition"
                  >
                    <Settings size={15} /> <span>Settings</span>
                  </button>
                  <button 
                    type="button" 
                    onClick={() => { setProfileOpen(false); onOpenHelp?.(); }} 
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-white/5 text-slate-200 hover:text-white transition"
                  >
                    <HelpCircle size={15} /> <span>Help & Support</span>
                  </button>
                  <div className="border-t border-white/10 my-1" />
                  <button 
                    type="button" 
                    onClick={() => { setProfileOpen(false); onSignOut ? onSignOut() : clearSession(); }} 
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-rose-500/10 text-rose-400 transition"
                  >
                    <LogOut size={15} /> <span>Sign Out</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

    </header>
  );
}