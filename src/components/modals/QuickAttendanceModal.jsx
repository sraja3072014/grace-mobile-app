// src/components/modals/QuickAttendanceModal.jsx
import { useEffect, useState } from 'react';
import { CalendarCheck, Search, UserPlus } from 'lucide-react';
import CenterModal from '../common/CenterModal';
import { fetchAllMembers } from '../../services/memberService';

const ATTENDANCE_CACHE_KEY = 'graceos_vault_attendance';
const createAttendanceId = () => globalThis.crypto?.randomUUID?.() || `checkin-${new Date().getTime()}`;

export default function QuickAttendanceModal({
  isOpen,
  onClose,
  onMarkAttendance,
  onRegisterMember,
  theme = {}
}) {
  const [selectedService, setSelectedService] = useState('Sunday 1st Morning Service (08:30 AM)');
  const [searchQuery, setSearchQuery] = useState('');
  const [members, setMembers] = useState([]);

  useEffect(() => {
    if (!isOpen) return undefined;
    let active = true;
    fetchAllMembers()
      .then(records => {
        if (active) setMembers(records.filter(member => member?.id && member?.name));
      })
      .catch(error => {
        console.error('[QuickAttendanceModal] Unable to load the member roster:', error);
      });
    return () => { active = false; };
  }, [isOpen]);

  const handleCheckIn = member => {
    try {
      const current = JSON.parse(localStorage.getItem(ATTENDANCE_CACHE_KEY) || '[]');
      if (!Array.isArray(current)) throw new Error('Stored attendance data is invalid.');
      const attendanceDate = new Date().toISOString().slice(0, 10);
      if (current.some(record => record.member_id === String(member.id) &&
        record.service === selectedService && record.attendance_date === attendanceDate)) {
        alert(`${member.name} is already checked in for this service today.`);
        return;
      }
      const attendance = {
        id: createAttendanceId(),
        member_id: String(member.id),
        member_name: member.name,
        service: selectedService,
        attendance_date: attendanceDate,
        checked_in_at: new Date().toISOString()
      };
      localStorage.setItem(ATTENDANCE_CACHE_KEY, JSON.stringify([attendance, ...current].slice(0, 10000)));
      onMarkAttendance?.(member);
      alert(`Checked in locally: ${member.name}`);
    } catch (error) {
      console.error('[QuickAttendanceModal] Unable to record attendance locally:', error);
      alert(`Unable to record check-in: ${error.message}`);
    }
  };

  const filteredMembers = members.filter(member =>
    member.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    String(member.phone || '').includes(searchQuery)
  );

  const handleGoToRegister = () => {
    onClose?.();
    onRegisterMember?.();
  };

  return (
    <CenterModal
      isOpen={isOpen}
      onClose={onClose}
      title="Congregation Check-in"
      icon={CalendarCheck}
      theme={theme}
    >
      <div className="space-y-3">
        {/* Service Selector */}
        <div className="p-3 rounded-2xl bg-black/20 border border-white/15 space-y-1.5">
          <label className="text-[10px] font-bold uppercase tracking-wider block opacity-70">
            Worship Service:
          </label>
          <select 
            value={selectedService}
            onChange={(e) => setSelectedService(e.target.value)}
            className="w-full bg-slate-900 border border-white/20 rounded-xl px-3 py-2 text-xs font-bold focus:outline-none cursor-pointer text-white"
          >
            <option>Sunday 1st Morning Service (08:30 AM)</option>
            <option>Sunday 2nd English Service (10:30 AM)</option>
            <option>Evening Youth Service (06:00 PM)</option>
            <option>Wednesday Midweek Bible Study (07:00 PM)</option>
          </select>
        </div>

        {/* Search Field */}
        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 opacity-50" />
          <input 
            type="text" 
            placeholder="Search believer name or phone..." 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-white/15 bg-black/30 text-xs focus:outline-none focus:border-cyan-400 text-white placeholder-slate-400"
          />
        </div>

        {/* Believers List */}
        <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
          {filteredMembers.map(member => (
              <div 
                key={member.id}
                className="flex justify-between items-center p-2.5 rounded-xl border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] transition"
              >
                <div>
                  <h4 className="font-bold text-xs">{member.name}</h4>
                  <span className="text-[10px] opacity-70 block">{member.family_name || member.familyName || member.family || 'Household'} • {member.phone || 'No phone'}</span>
                </div>
                <button 
                  type="button"
                  onClick={() => handleCheckIn(member)}
                  className="px-3 py-1.5 rounded-xl text-white font-bold text-[11px] shadow-xs active:scale-95 transition cursor-pointer"
                  style={{ background: theme.accent || '#06b6d4' }}
                >
                  Check In
                </button>
              </div>
            ))}
          {!filteredMembers.length && (
            <p className="rounded-xl border border-dashed border-white/15 p-4 text-center text-xs text-white/55">
              {members.length ? 'No members match your search.' : 'No member records are available on this device.'}
            </p>
          )}
        </div>

        {/* 🌟 Direct Registration Route Bar */}
        {onRegisterMember && <div className="pt-2 border-t border-white/10 flex items-center justify-between">
          <span className="text-[10px] text-slate-400">Believer not found?</span>
          <button
            type="button"
            onClick={handleGoToRegister}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-cyan-500/30 bg-cyan-500/10 text-cyan-300 font-bold text-xs active:scale-95 transition cursor-pointer hover:bg-cyan-500/20"
          >
            <UserPlus size={13} />
            <span>Register Member</span>
          </button>
        </div>}

      </div>
    </CenterModal>
  );
}
