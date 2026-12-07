// src/components/modals/QuickAttendanceModal.jsx
import { useState, useEffect, useMemo } from 'react';
import {
  CalendarCheck, Users, UserPlus, ClipboardList, Search, CheckCircle2, Clock, Sparkles
} from 'lucide-react';
import CenterModal from '../common/CenterModal';
import HomeGpsPicker from '../common/HomeGpsPicker';
import { fetchAllMembers, getCachedMembers } from '../../services/memberService';
import { batchUpsertVisitors, cacheVisitors, getCachedVisitors } from '../../services/syncEngine';
import { getSupabase } from '../../utils/supabaseClient';
import { hasPermission, ROLES } from '../../utils/accessControl';

const ATTENDANCE_STORAGE_KEY = 'graceos_vault_attendance';
const SERVICES = [
  'Sunday 1st Morning Service (08:30 AM)',
  'Sunday 2nd English Service (10:30 AM)',
  'Evening Youth Service (06:00 PM)',
  'Wednesday Midweek Bible Study (07:00 PM)'
];

function generateUuid() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function readTodayAttendance() {
  try {
    const stored = JSON.parse(localStorage.getItem(ATTENDANCE_STORAGE_KEY) || '[]');
    const todayIso = new Date().toISOString().slice(0, 10);
    return Array.isArray(stored)
      ? stored.filter((r) => (r.attendance_date || r.record_date || r.timestamp || '').slice(0, 10) === todayIso)
      : [];
  } catch {
    return [];
  }
}

export default function QuickAttendanceModal({
  isOpen,
  onClose,
  onMarkAttendance,
  onRegisterMember,
  theme = {},
  userProfile = {},
  role = ROLES.MEMBER
}) {
  const [activeTab, setActiveTab] = useState('members'); // 'members' | 'visitor' | 'roster'
  const [selectedService, setSelectedService] = useState(SERVICES[0]);
  const [searchQuery, setSearchQuery] = useState('');
  const [members, setMembers] = useState(() => getCachedMembers() || []);
  const [todayLogs, setTodayLogs] = useState(readTodayAttendance);

  // Tab 2: New Believer / New Visitor Quick-Entry
  const [visitorForm, setVisitorForm] = useState({
    name: '',
    phone: '',
    service: SERVICES[0],
    notes: '',
    latitude: null,
    longitude: null,
    gps_coordinates: '',
    maps_url: ''
  });
  const [submittingVisitor, setSubmittingVisitor] = useState(false);

  const canMarkOthers =
    hasPermission(role, 'MARK_ATTENDANCE') || hasPermission(role, 'MANAGE_ATTENDANCE');

  useEffect(() => {
    if (!isOpen) return undefined;
    let active = true;
    fetchAllMembers()
      .then((list) => {
        if (active && Array.isArray(list) && list.length > 0) {
          setMembers(list);
        }
      })
      .catch(() => {});
    return () => { active = false; };
  }, [isOpen]);

  const flatMembers = useMemo(() => {
    const list = [];
    members.forEach((item) => {
      if (item && item.headMember) {
        list.push({
          id: String(item.headMember.memberId || item.familyId),
          name: item.headMember.name || item.familyName || 'Member',
          phone: item.headMember.phone || '',
          area: item.area || ''
        });
        (item.members || []).forEach((sub) => {
          list.push({
            id: String(sub.memberId || sub.id),
            name: sub.name || 'Family Member',
            phone: sub.phone || item.headMember.phone || '',
            area: item.area || ''
          });
        });
      } else if (item) {
        list.push({
          id: String(item.id || item.memberId || ''),
          name: item.name || item.full_name || 'Member',
          phone: item.phone || '',
          area: item.area || ''
        });
      }
    });
    return list.filter((m) => m.id);
  }, [members]);

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return flatMembers;
    return flatMembers.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        String(m.phone || '').includes(q) ||
        m.id.toLowerCase().includes(q)
    );
  }, [flatMembers, searchQuery]);

  const persistAttendanceRecord = async (record) => {
    const current = readTodayAttendance();
    const updated = [
      record,
      ...current.filter((r) => String(r.member_id) !== String(record.member_id))
    ];
    try {
      const allStored = JSON.parse(localStorage.getItem(ATTENDANCE_STORAGE_KEY) || '[]');
      const todayIso = new Date().toISOString().slice(0, 10);
      const older = (Array.isArray(allStored) ? allStored : []).filter(
        (r) => (r.attendance_date || r.record_date || r.timestamp || '').slice(0, 10) !== todayIso
      );
      localStorage.setItem(ATTENDANCE_STORAGE_KEY, JSON.stringify([...updated, ...older].slice(0, 5000)));
    } catch {
      // ignore storage errors
    }
    setTodayLogs(updated);
    onMarkAttendance?.(record);

    const client = getSupabase();
    if (client) {
      client
        .from('attendance')
        .upsert({
          id: record.id,
          member_id: record.member_id,
          member_name: record.member_name,
          campus_id: 'HQ',
          verified_method: record.is_visitor ? 'visitor_intake' : 'roster_checkin',
          distance_meters: 0,
          override_logged: false,
          override_reason: null,
          timestamp: record.timestamp
        })
        .catch(() => {});
    }
  };

  const handleCheckInMember = (member) => {
    const nowIso = new Date().toISOString();
    const todayIso = nowIso.slice(0, 10);
    const already = todayLogs.some((l) => String(l.member_id) === String(member.id));
    if (already) return;

    persistAttendanceRecord({
      id: generateUuid(),
      member_id: String(member.id),
      member_name: member.name,
      service: selectedService,
      attendance_date: todayIso,
      timestamp: nowIso,
      is_visitor: false
    });
  };

  const handleSelfCheckIn = () => {
    const selfId = String(userProfile?.id || userProfile?.email || 'SELF-MEMBER');
    const selfName = userProfile?.name || userProfile?.email || 'Church Member';
    handleCheckInMember({ id: selfId, name: selfName });
  };

  const handleCreateVisitorCheckIn = async (e) => {
    e.preventDefault();
    if (!visitorForm.name.trim() || !visitorForm.phone.trim()) return;
    setSubmittingVisitor(true);

    const nowIso = new Date().toISOString();
    const todayIso = nowIso.slice(0, 10);
    const visitorId = `VIS-${Date.now().toString().slice(-6)}`;

    const newVisitor = {
      id: visitorId,
      name: visitorForm.name.trim(),
      phone: visitorForm.phone.trim(),
      area: '',
      latitude: visitorForm.latitude,
      longitude: visitorForm.longitude,
      gps_coordinates: visitorForm.gps_coordinates || '',
      maps_url: visitorForm.maps_url || '',
      pipeline_stage: '1ST_VISIT',
      call_notes: visitorForm.notes.trim(),
      is_converted: false,
      first_visit_date: todayIso,
      created_at: nowIso,
      updated_at: nowIso
    };

    try {
      const cached = getCachedVisitors();
      cacheVisitors([newVisitor, ...cached]);
      await batchUpsertVisitors([newVisitor]).catch(() => {});

      await persistAttendanceRecord({
        id: generateUuid(),
        member_id: visitorId,
        member_name: newVisitor.name,
        service: visitorForm.service,
        attendance_date: todayIso,
        timestamp: nowIso,
        is_visitor: true
      });

      setVisitorForm({
        name: '',
        phone: '',
        service: selectedService,
        notes: '',
        latitude: null,
        longitude: null,
        gps_coordinates: '',
        maps_url: ''
      });
      setActiveTab('roster');
    } finally {
      setSubmittingVisitor(false);
    }
  };

  const checkedIds = new Set(todayLogs.map((l) => String(l.member_id)));
  const selfId = String(userProfile?.id || userProfile?.email || 'SELF-MEMBER');
  const isSelfChecked = checkedIds.has(selfId);
  const memberCount = todayLogs.filter((l) => !l.is_visitor).length;
  const visitorCount = todayLogs.filter((l) => l.is_visitor).length;

  return (
    <CenterModal
      isOpen={isOpen}
      onClose={onClose}
      title="Service Check-In & Roster"
      icon={CalendarCheck}
      theme={theme}
      maxWidth="max-w-md"
    >
      <div className="space-y-3 pt-1">
        {/* Service Selector */}
        <select
          value={selectedService}
          onChange={(e) => setSelectedService(e.target.value)}
          className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/15 text-xs font-bold text-white focus:outline-none"
        >
          {SERVICES.map((svc) => (
            <option key={svc} value={svc}>{svc}</option>
          ))}
        </select>

        {/* 3 Clear Tabs */}
        <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-black/40 border border-white/10">
          <button
            type="button"
            onClick={() => setActiveTab('members')}
            className={`py-1.5 rounded-xl text-[11px] font-extrabold flex items-center justify-center gap-1 cursor-pointer ${
              activeTab === 'members' ? 'bg-cyan-400 text-slate-950' : 'text-slate-300'
            }`}
          >
            <Users size={12} /> Members
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('visitor')}
            className={`py-1.5 rounded-xl text-[11px] font-extrabold flex items-center justify-center gap-1 cursor-pointer ${
              activeTab === 'visitor' ? 'bg-emerald-400 text-slate-950' : 'text-slate-300'
            }`}
          >
            <UserPlus size={12} /> New Visitor
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('roster')}
            className={`py-1.5 rounded-xl text-[11px] font-extrabold flex items-center justify-center gap-1 cursor-pointer ${
              activeTab === 'roster' ? 'bg-amber-400 text-slate-950' : 'text-slate-300'
            }`}
          >
            <ClipboardList size={12} /> Roster ({todayLogs.length})
          </button>
        </div>

        {/* TAB 1: MEMBERS LIST + SELF CHECK-IN */}
        {activeTab === 'members' && (
          <div className="space-y-2.5">
            {/* Prominent My Self Check-In Banner */}
            <div className="p-3 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="text-[10px] font-black uppercase text-emerald-300 flex items-center gap-1">
                  <Sparkles size={11} /> My Self Check-In
                </span>
                <p className="text-xs font-bold text-white truncate">
                  {userProfile?.name || 'Believer'}
                </p>
              </div>
              <button
                type="button"
                disabled={isSelfChecked}
                onClick={handleSelfCheckIn}
                className={`shrink-0 px-3 py-1.5 rounded-xl text-[11px] font-black cursor-pointer active:scale-95 transition ${
                  isSelfChecked
                    ? 'bg-emerald-500/30 text-emerald-200 border border-emerald-400/40'
                    : 'bg-emerald-400 text-slate-950'
                }`}
              >
                {isSelfChecked ? 'Checked In ✓' : 'Check In Now'}
              </button>
            </div>

            {canMarkOthers && (
              <>
                <div className="relative">
                  <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search member name, phone, or ID..."
                    className="w-full pl-8 pr-3 py-2 rounded-xl bg-black/30 border border-white/15 text-xs text-white focus:outline-none"
                  />
                </div>

                <div className="max-h-56 overflow-y-auto no-scrollbar space-y-1.5">
                  {filteredMembers.slice(0, 40).map((m) => {
                    const isChecked = checkedIds.has(m.id);
                    return (
                      <div
                        key={m.id}
                        className="p-2.5 rounded-xl bg-white/[0.04] border border-white/10 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <span className="text-xs font-bold text-white block truncate">{m.name}</span>
                          <span className="text-[10px] font-mono text-slate-400">{m.phone || m.id}</span>
                        </div>
                        <button
                          type="button"
                          disabled={isChecked}
                          onClick={() => handleCheckInMember(m)}
                          className={`shrink-0 px-2.5 py-1 rounded-xl text-[10px] font-black cursor-pointer transition ${
                            isChecked
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                              : 'bg-cyan-400 text-slate-950 active:scale-95'
                          }`}
                        >
                          {isChecked ? 'Present ✓' : 'Mark Present'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {onRegisterMember && (
              <div className="pt-2 border-t border-white/10 flex items-center justify-between text-xs">
                <span className="text-[10px] text-slate-400">Need full family registration?</span>
                <button
                  type="button"
                  onClick={() => {
                    onClose?.();
                    onRegisterMember?.();
                  }}
                  className="text-cyan-400 hover:text-cyan-300 font-bold text-xs cursor-pointer"
                >
                  + Register Member
                </button>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: NEW BELIEVER / NEW VISITOR */}
        {activeTab === 'visitor' && (
          <form onSubmit={handleCreateVisitorCheckIn} className="space-y-2.5">
            <input
              type="text"
              required
              placeholder="New Believer / Visitor Full Name *"
              value={visitorForm.name}
              onChange={(e) => setVisitorForm({ ...visitorForm, name: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-black/30 border border-white/15 text-xs text-white focus:outline-none"
            />
            <input
              type="tel"
              required
              placeholder="Mobile Number *"
              value={visitorForm.phone}
              onChange={(e) => setVisitorForm({ ...visitorForm, phone: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-black/30 border border-white/15 text-xs font-mono text-white focus:outline-none"
            />
            <textarea
              rows={2}
              placeholder="Prayer / pastoral care notes (optional)"
              value={visitorForm.notes}
              onChange={(e) => setVisitorForm({ ...visitorForm, notes: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-black/30 border border-white/15 text-xs text-white resize-none focus:outline-none"
            />
            <HomeGpsPicker
              required={false}
              label="Optional Home GPS Pin"
              value={visitorForm.gps_coordinates}
              mapsUrl={visitorForm.maps_url}
              onChange={(loc) => setVisitorForm((prev) => ({ ...prev, ...loc }))}
            />
            <button
              type="submit"
              disabled={submittingVisitor}
              className="w-full py-2.5 rounded-2xl bg-emerald-400 text-slate-950 font-black text-xs cursor-pointer active:scale-95 transition"
            >
              {submittingVisitor ? 'Saving...' : 'Check In & Add 1st Visit'}
            </button>
          </form>
        )}

        {/* TAB 3: LIVE ROSTER BREAKDOWN */}
        {activeTab === 'roster' && (
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              <div className="p-2.5 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-center">
                <span className="text-[10px] font-bold text-cyan-300 block">Members</span>
                <strong className="text-lg font-black text-white">{memberCount}</strong>
              </div>
              <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-center">
                <span className="text-[10px] font-bold text-emerald-300 block">New Visitors</span>
                <strong className="text-lg font-black text-white">{visitorCount}</strong>
              </div>
            </div>

            <div className="max-h-56 overflow-y-auto no-scrollbar space-y-1.5">
              {todayLogs.length === 0 ? (
                <p className="text-center text-xs text-slate-400 py-6">No check-ins recorded today yet.</p>
              ) : (
                todayLogs.map((log) => (
                  <div
                    key={log.id}
                    className="p-2.5 rounded-xl bg-white/[0.04] border border-white/10 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <span className="text-xs font-bold text-white block truncate">{log.member_name}</span>
                      <span className="text-[10px] text-slate-400 flex items-center gap-1">
                        <Clock size={10} />
                        {log.timestamp ? new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Today'}
                        {log.is_visitor && ' • 1st Visit'}
                      </span>
                    </div>
                    <CheckCircle2 size={14} className="text-emerald-400 shrink-0" />
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </CenterModal>
  );
}
