// src/components/mobile/MobileAttendanceCheckIn.jsx
import { useEffect, useState, useRef } from 'react';
import { 
  MapPin, CheckCircle2, AlertTriangle, ShieldCheck, 
  RotateCw, Users, Search, Sparkles, Navigation,
  Check, UserCheck
} from 'lucide-react';
import { Geolocation } from '@capacitor/geolocation';
import confetti from 'canvas-confetti';
import GlassCard from '../common/GlassCard';
import { 
  getCachedChurchSettings, 
  subscribeToChurchSettings, 
  calculateHaversineDistanceMeters 
} from '../../utils/settingsSyncEngine';
import { fetchAllMembers } from '../../services/memberService';
import { getSupabase } from '../../utils/supabaseClient';
import { hasPermission, ROLES } from '../../utils/accessControl';

const ATTENDANCE_STORAGE_KEY = 'graceos_vault_attendance';
const SERVICES = [
  'Sunday 1st Morning Service (08:30 AM)',
  'Sunday 2nd English Service (10:30 AM)',
  'Evening Youth Service (06:00 PM)',
  'Wednesday Midweek Bible Study (07:00 PM)'
];

function generateAttendanceId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function getStoredAttendees() {
  try {
    const stored = JSON.parse(localStorage.getItem(ATTENDANCE_STORAGE_KEY) || '[]');
    const todayIso = new Date().toISOString().slice(0, 10);
    return Array.isArray(stored) ? stored.filter(item => item.attendance_date === todayIso) : [];
  } catch (err) {
    void err;
    return [];
  }
}

function getMyStoredCheckIn(userId) {
  try {
    const stored = JSON.parse(localStorage.getItem(ATTENDANCE_STORAGE_KEY) || '[]');
    const todayIso = new Date().toISOString().slice(0, 10);
    const myId = String(userId || '');
    return stored.find(item => item.member_id === myId && item.attendance_date === todayIso) || null;
  } catch (err) {
    void err;
    return null;
  }
}

export default function MobileAttendanceCheckIn({
  userProfile = {},
  onCheckInSuccess,
  role = ROLES.MEMBER
}) {
  const [settings, setSettings] = useState(() => getCachedChurchSettings());
  const [currentGps, setCurrentGps] = useState(null);
  const [gpsLoading, setGpsLoading] = useState(true);
  const [gpsError, setGpsError] = useState(null);
  const [distanceMeters, setDistanceMeters] = useState(null);
  const [selectedService, setSelectedService] = useState(SERVICES[0]);
  const [checkingIn, setCheckingIn] = useState(false);

  const memberId = String(userProfile?.id || userProfile?.email || '');
  const [todayAttendees, setTodayAttendees] = useState(getStoredAttendees);
  const [checkInRecord, setCheckInRecord] = useState(() => getMyStoredCheckIn(memberId));
  const isCheckedInToday = Boolean(checkInRecord);

  // Leader / Pastor Controls
  const isLeader = hasPermission(role, 'MANAGE_ATTENDANCE');
  const [activeLeaderTab, setActiveLeaderTab] = useState('self'); // 'self' | 'roster'
  const [indoorOverride, setIndoorOverride] = useState(false);
  const [memberRoster, setMemberRoster] = useState([]);
  const [rosterSearch, setRosterSearch] = useState('');
  const isMountedRef = useRef(true);

  const geofence = settings?.geofence_config || {};
  const primaryCampus = Array.isArray(geofence.campuses) && geofence.campuses[0] ? geofence.campuses[0] : {};
  const campusLat = primaryCampus.lat ?? geofence.latitude ?? 10.9982;
  const campusLon = primaryCampus.lng ?? geofence.longitude ?? 77.4526;
  const radiusMeters = geofence.radiusMeters ?? geofence.radius_meters ?? 150;
  const campusName = primaryCampus.name || geofence.campus_name || settings.church_name || 'Grace Central Cathedral';

  // 1. Subscribe to real-time church settings updates
  useEffect(() => {
    isMountedRef.current = true;
    const unsub = subscribeToChurchSettings((updatedSettings) => {
      if (isMountedRef.current) {
        setSettings(updatedSettings);
      }
    });
    return () => {
      isMountedRef.current = false;
      unsub();
    };
  }, []);

  // 2. Fetch high-accuracy GPS position
  useEffect(() => {
    let canceled = false;

    async function acquireGps() {
      try {
        let lat = null;
        let lon = null;
        let acc = null;

        try {
          const pos = await Geolocation.getCurrentPosition({
            enableHighAccuracy: true,
            timeout: 10000
          });
          lat = pos.coords.latitude;
          lon = pos.coords.longitude;
          acc = pos.coords.accuracy;
        } catch (nativeErr) {
          if (typeof navigator !== 'undefined' && navigator.geolocation) {
            const webPos = await new Promise((resolve, reject) => {
              navigator.geolocation.getCurrentPosition(resolve, reject, {
                enableHighAccuracy: true,
                timeout: 10000
              });
            });
            lat = webPos.coords.latitude;
            lon = webPos.coords.longitude;
            acc = webPos.coords.accuracy;
          } else {
            throw nativeErr;
          }
        }

        if (!canceled && lat != null && lon != null) {
          setCurrentGps({ latitude: lat, longitude: lon, accuracy: acc });
          const dist = calculateHaversineDistanceMeters(lat, lon, campusLat, campusLon);
          setDistanceMeters(dist);
          setGpsError(null);
        }
      } catch (err) {
        if (!canceled) {
          console.warn('[AttendanceCheckIn] GPS acquisition note:', err.message);
          setGpsError(err.message || 'Unable to detect GPS position. Ensure location services are enabled.');
          if (userProfile?.isDemoMode) {
            setCurrentGps({ latitude: campusLat, longitude: campusLon, accuracy: 10 });
            setDistanceMeters(25);
          }
        }
      } finally {
        if (!canceled) {
          setGpsLoading(false);
        }
      }
    }

    acquireGps();

    return () => {
      canceled = true;
    };
  }, [campusLat, campusLon, userProfile?.isDemoMode]);

  const handleManualGpsRefresh = async () => {
    setGpsLoading(true);
    setGpsError(null);
    try {
      let lat = null;
      let lon = null;
      let acc = null;

      try {
        const pos = await Geolocation.getCurrentPosition({
          enableHighAccuracy: true,
          timeout: 10000
        });
        lat = pos.coords.latitude;
        lon = pos.coords.longitude;
        acc = pos.coords.accuracy;
      } catch (nativeErr) {
        if (typeof navigator !== 'undefined' && navigator.geolocation) {
          const webPos = await new Promise((resolve, reject) => {
            navigator.geolocation.getCurrentPosition(resolve, reject, {
              enableHighAccuracy: true,
              timeout: 10000
            });
          });
          lat = webPos.coords.latitude;
          lon = webPos.coords.longitude;
          acc = webPos.coords.accuracy;
        } else {
          throw nativeErr;
        }
      }

      if (lat != null && lon != null) {
        setCurrentGps({ latitude: lat, longitude: lon, accuracy: acc });
        const dist = calculateHaversineDistanceMeters(lat, lon, campusLat, campusLon);
        setDistanceMeters(dist);
        setGpsError(null);
      }
    } catch (err) {
      setGpsError(err.message || 'Unable to detect GPS position.');
    } finally {
      setGpsLoading(false);
    }
  };

  // 3. Load member roster for leaders
  useEffect(() => {
    if (isLeader) {
      fetchAllMembers()
        .then(records => {
          if (Array.isArray(records)) {
            setMemberRoster(records.filter(m => m && (m.name || m.full_name)));
          }
        })
        .catch(err => console.warn('[Attendance] Unable to load roster:', err));
    }
  }, [isLeader]);

  const isInsideGeofence = distanceMeters !== null && distanceMeters <= radiusMeters;
  const canCheckIn = isInsideGeofence || indoorOverride;

  // ── Member Self Check-In Action ──────────────────────────────────────────
  const handleMemberCheckIn = async () => {
    if (!canCheckIn) {
      alert(`You are currently ${distanceMeters}m away. Please arrive within ${radiusMeters}m of ${campusName} to check in.`);
      return;
    }

    setCheckingIn(true);
    const todayIso = new Date().toISOString().slice(0, 10);
    const checkedMemberId = String(userProfile?.id || `anon-${Date.now()}`);
    const memberName = userProfile?.name || userProfile?.email || 'Congregation Member';

    const record = {
      id: generateAttendanceId('att'),
      member_id: checkedMemberId,
      member_name: memberName,
      service: selectedService,
      campus_name: campusName,
      distance_meters: distanceMeters ?? 0,
      is_geofence_verified: isInsideGeofence,
      is_indoor_override: indoorOverride,
      attendance_date: todayIso,
      checked_in_at: new Date().toISOString()
    };

    try {
      // 1. Save locally
      const current = JSON.parse(localStorage.getItem(ATTENDANCE_STORAGE_KEY) || '[]');
      const updated = [record, ...current.filter(r => !(r.member_id === checkedMemberId && r.attendance_date === todayIso))];
      localStorage.setItem(ATTENDANCE_STORAGE_KEY, JSON.stringify(updated.slice(0, 5000)));

      // 2. Push to Supabase if connected
      const client = getSupabase();
      if (client) {
        try {
          await client.from('attendance').upsert({
            id: record.id,
            member_id: record.member_id,
            member_name: record.member_name,
            campus_id: record.campus_name || 'HQ',
            verified_method: record.is_indoor_override ? 'indoor_override' : 'gps_geofence',
            distance_meters: Math.round(record.distance_meters || 0),
            override_logged: Boolean(record.is_indoor_override),
            override_reason: record.is_indoor_override ? 'Indoor GPS shadow override' : null,
            timestamp: record.checked_in_at
          });
        } catch (cloudErr) {
          console.warn('[Attendance] Cloud check-in queued locally:', cloudErr.message);
        }
      }

      // 3. Trigger celebration confetti
      try {
        confetti({
          particleCount: 80,
          spread: 70,
          origin: { y: 0.6 }
        });
      } catch (confettiErr) {
        void confettiErr;
      }

      setCheckInRecord(record);
      setTodayAttendees(prev => [record, ...prev]);
      onCheckInSuccess?.(record);
    } catch (err) {
      alert(`Check-in failed: ${err.message}`);
    } finally {
      setCheckingIn(false);
    }
  };

  // ── Leader Batch Roster Check-In Action ──────────────────────────────────
  const handleLeaderCheckInMember = async (member) => {
    if (!canCheckIn) {
      alert(`Leader Check-In is locked. You must be within ${radiusMeters}m of ${campusName} or enable the indoor override.`);
      return;
    }

    const todayIso = new Date().toISOString().slice(0, 10);
    const mId = String(member.id);
    const mName = member.name || member.full_name || 'Member';

    const isAlready = todayAttendees.some(
      a => a.member_id === mId && a.attendance_date === todayIso
    );

    if (isAlready) {
      alert(`${mName} is already checked in for today.`);
      return;
    }

    const record = {
      id: generateAttendanceId('att-ldr'),
      member_id: mId,
      member_name: mName,
      service: selectedService,
      campus_name: campusName,
      distance_meters: distanceMeters ?? 0,
      is_geofence_verified: isInsideGeofence,
      is_indoor_override: indoorOverride,
      checked_in_by: userProfile?.name || 'Leader',
      attendance_date: todayIso,
      checked_in_at: new Date().toISOString()
    };

    const current = JSON.parse(localStorage.getItem(ATTENDANCE_STORAGE_KEY) || '[]');
    const nextList = [record, ...current];
    localStorage.setItem(ATTENDANCE_STORAGE_KEY, JSON.stringify(nextList.slice(0, 5000)));
    setTodayAttendees(prev => [record, ...prev]);

    const client = getSupabase();
    if (client) {
      client.from('attendance').upsert({
        id: record.id,
        member_id: record.member_id,
        member_name: record.member_name,
        campus_id: record.campus_name || 'HQ',
        verified_method: indoorOverride ? 'indoor_override' : 'gps_geofence',
        distance_meters: Math.round(record.distance_meters || 0),
        override_logged: Boolean(indoorOverride),
        override_reason: indoorOverride ? `Leader override by ${record.checked_in_by}` : null,
        timestamp: record.checked_in_at
      }).catch(err => console.warn('[Attendance] Background cloud push note:', err));
    }
  };

  // ── Filtered Members for Leader Roster ───────────────────────────────────
  const filteredRoster = memberRoster.filter(m => {
    const q = rosterSearch.toLowerCase();
    const name = (m.name || m.full_name || '').toLowerCase();
    const phone = String(m.phone || m.mobileNumber || '');
    return name.includes(q) || phone.includes(q);
  });

  return (
    <div className="space-y-4 max-w-lg mx-auto pb-8 select-none">
      
      {/* ── Top Header & Leader Mode Switcher ────────────────────────────── */}
      <div className="flex items-center justify-between px-1">
        <div>
          <h2 className="text-base font-black tracking-tight text-white flex items-center gap-2">
            <MapPin size={18} className="text-emerald-400" />
            <span>Sunday Sanctuary Check-In</span>
          </h2>
          <p className="text-[11px] text-slate-400 font-medium">
            {campusName} • Geofence {radiusMeters}m
          </p>
        </div>

        {isLeader && (
          <div className="flex gap-1 p-1 bg-white/5 rounded-2xl border border-white/10 text-[11px]">
            <button
              type="button"
              onClick={() => setActiveLeaderTab('self')}
              className={`px-2.5 py-1 rounded-xl font-bold transition ${
                activeLeaderTab === 'self' 
                  ? 'bg-emerald-500 text-slate-950 shadow-sm' 
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              My Check-In
            </button>
            <button
              type="button"
              onClick={() => setActiveLeaderTab('roster')}
              className={`px-2.5 py-1 rounded-xl font-bold transition flex items-center gap-1 ${
                activeLeaderTab === 'roster' 
                  ? 'bg-cyan-500 text-slate-950 shadow-sm' 
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Users size={12} />
              <span>Roster ({todayAttendees.length})</span>
            </button>
          </div>
        )}
      </div>

      {/* ── 🌟 Proximity Indicator Card (Live Haversine Distance) ────────── */}
      <GlassCard className="p-4 relative overflow-hidden border-white/15">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
              isInsideGeofence
                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
            }`}>
              <Navigation size={20} className={gpsLoading ? 'animate-spin' : ''} />
            </div>

            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-white">
                  {gpsLoading
                    ? 'Acquiring GPS Signal…'
                    : distanceMeters !== null
                      ? `${distanceMeters}m away from Campus`
                      : 'Location Pending'}
                </span>
                {isInsideGeofence && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/30 text-[9px] font-black text-emerald-400 uppercase tracking-wider">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                    Verified On-Campus
                  </span>
                )}
              </div>

              <p className="text-[10px] text-slate-400 mt-0.5">
                {isInsideGeofence
                  ? `You are inside ${campusName} (Threshold: ${radiusMeters}m)`
                  : distanceMeters !== null
                    ? `Outside geofence. Check-in activates within ${radiusMeters}m.`
                    : 'Searching for GPS satellite fix…'}
              </p>
              {currentGps && (
                <span className="text-[9px] font-mono text-slate-500 block mt-0.5">
                  GPS: {currentGps.latitude.toFixed(4)}, {currentGps.longitude.toFixed(4)}
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={handleManualGpsRefresh}
            disabled={gpsLoading}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 active:scale-95 transition"
            title="Refresh GPS location"
          >
            <RotateCw size={14} className={gpsLoading ? 'animate-spin' : ''} />
          </button>
        </div>

        {/* GPS Error Alert */}
        {gpsError && (
          <div className="mt-3 p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center gap-2 text-[11px] text-rose-300">
            <AlertTriangle size={14} className="shrink-0" />
            <span>{gpsError}</span>
          </div>
        )}

        {/* ── Leader Indoor Obstruction Override ─────────────────────────── */}
        {isLeader && (
          <div className="mt-3 pt-3 border-t border-white/10 flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <ShieldCheck size={14} className={indoorOverride ? 'text-amber-400' : 'text-slate-400'} />
              <div>
                <span className="text-[11px] font-bold text-white block leading-tight">
                  Indoor Sanctuary GPS Override
                </span>
                <span className="text-[9px] text-slate-400">
                  Allow check-ins if thick concrete walls attenuate GPS
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                if (!indoorOverride) {
                  const confirmed = window.confirm(
                    'Enable Indoor GPS Override?\nThis action will be audited under your leadership credentials.'
                  );
                  if (confirmed) setIndoorOverride(true);
                } else {
                  setIndoorOverride(false);
                }
              }}
              className={`px-3 py-1.5 rounded-xl text-[10px] font-bold transition active:scale-95 ${
                indoorOverride
                  ? 'bg-amber-400 text-slate-950 font-black shadow-md'
                  : 'bg-white/10 text-slate-300 hover:bg-white/15'
              }`}
            >
              {indoorOverride ? 'Override Active' : 'Enable Override'}
            </button>
          </div>
        )}
      </GlassCard>

      {/* =================================================================== */}
      {/* ── MEMBER VIEW: Service Selection & One-Tap Check-In ────────────── */}
      {/* =================================================================== */}
      {(!isLeader || activeLeaderTab === 'self') && (
        <div className="space-y-3">
          
          {/* Service Selector */}
          <div className="p-3.5 rounded-2xl bg-[#10141e]/90 backdrop-blur-xl border border-white/10 space-y-1.5">
            <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block">
              Select Worship Service
            </label>
            <div className="relative">
              <select
                value={selectedService}
                onChange={(e) => setSelectedService(e.target.value)}
                className="w-full pl-3 pr-8 py-2.5 rounded-xl bg-white/5 border border-white/10 text-xs font-bold text-white focus:outline-none focus:border-cyan-400 transition cursor-pointer"
              >
                {SERVICES.map(srv => (
                  <option key={srv} value={srv} className="bg-slate-900 text-white">
                    {srv}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Already Checked In Card */}
          {isCheckedInToday && checkInRecord ? (
            <div className="p-5 rounded-3xl bg-gradient-to-br from-emerald-500/20 via-teal-500/10 to-transparent border border-emerald-500/30 text-white space-y-3 shadow-xl">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500 text-slate-950 flex items-center justify-center font-black shadow-lg shadow-emerald-500/20">
                  <CheckCircle2 size={26} />
                </div>
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-emerald-400 block">
                    Attendance Recorded
                  </span>
                  <h3 className="text-sm font-black text-white">
                    {checkInRecord.member_name}
                  </h3>
                  <p className="text-[11px] text-slate-300 mt-0.5">
                    {checkInRecord.service}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/10 text-[10px]">
                <div className="p-2 rounded-xl bg-white/5">
                  <span className="text-slate-400 block">Check-In Time</span>
                  <span className="font-bold text-white">
                    {new Date(checkInRecord.checked_in_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                <div className="p-2 rounded-xl bg-white/5">
                  <span className="text-slate-400 block">Verification</span>
                  <span className="font-bold text-emerald-400">
                    {checkInRecord.is_geofence_verified ? 'GPS Geofence Match' : 'Sanctuary Override'}
                  </span>
                </div>
              </div>

              <p className="text-center text-[10px] text-emerald-300/80 font-medium pt-1">
                May the Lord bless your fellowship in His Sanctuary today!
              </p>
            </div>
          ) : (
            /* One-Tap Check-In Button */
            <button
              type="button"
              disabled={!canCheckIn || checkingIn}
              onClick={handleMemberCheckIn}
              className={`w-full py-4 px-5 rounded-2xl font-black text-sm flex items-center justify-center gap-2.5 shadow-xl transition active:scale-[0.98] ${
                canCheckIn
                  ? 'bg-gradient-to-r from-emerald-400 to-teal-400 text-slate-950 shadow-emerald-400/20 hover:brightness-105 cursor-pointer'
                  : 'bg-white/10 text-slate-500 border border-white/5 cursor-not-allowed'
              }`}
            >
              <Sparkles size={18} />
              <span>
                {checkingIn
                  ? 'Securing Sanctuary Check-In…'
                  : canCheckIn
                    ? 'Check In for Sunday Service'
                    : `Arrive within ${radiusMeters}m to Check In`}
              </span>
            </button>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* ── LEADER VIEW: Roster Check-In & Search ────────────────────────── */}
      {/* =================================================================== */}
      {isLeader && activeLeaderTab === 'roster' && (
        <div className="space-y-3">
          
          {/* Search Member Bar */}
          <div className="relative">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={rosterSearch}
              onChange={(e) => setRosterSearch(e.target.value)}
              placeholder="Search member by name or phone…"
              className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-[#10141e]/90 border border-white/10 text-white placeholder-slate-500 text-xs focus:outline-none focus:border-cyan-400 transition"
            />
          </div>

          {/* Congregation Members List */}
          <div className="space-y-2 max-h-80 overflow-y-auto scrollbar-none pr-1">
            {filteredRoster.map(member => {
              const mId = String(member.id);
              const isMarked = todayAttendees.some(a => a.member_id === mId);

              return (
                <div
                  key={member.id}
                  className="p-3 rounded-2xl bg-[#10141e]/80 border border-white/10 flex items-center justify-between transition hover:bg-white/5"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-cyan-500/20 to-teal-400/20 border border-cyan-500/30 text-cyan-400 flex items-center justify-center font-bold text-xs shrink-0">
                      {(member.name || 'M')[0].toUpperCase()}
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-white leading-tight">
                        {member.name || member.full_name}
                      </h4>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        {member.phone || member.family_id || 'Grace Believer'}
                      </p>
                    </div>
                  </div>

                  {isMarked ? (
                    <span className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 font-bold text-[10px]">
                      <Check size={12} />
                      <span>Present</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={!canCheckIn}
                      onClick={() => handleLeaderCheckInMember(member)}
                      className="px-3 py-1.5 rounded-xl bg-cyan-400 text-slate-950 font-bold text-xs flex items-center gap-1 shadow-sm hover:brightness-105 active:scale-95 transition cursor-pointer disabled:opacity-40"
                    >
                      <UserCheck size={13} />
                      <span>Check-In</span>
                    </button>
                  )}
                </div>
              );
            })}

            {filteredRoster.length === 0 && (
              <p className="text-center py-6 text-xs text-slate-500">
                No matching believers found in roster.
              </p>
            )}
          </div>
        </div>
      )}

    </div>
  );
}
