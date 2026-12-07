// src/pages/3_ChurchLife/EventsPage.jsx
import { useState, useEffect } from 'react';
import { Calendar, Clock, MapPin, Plus, Users, CheckCircle2, X } from 'lucide-react';
import GlassCard from '../../components/common/GlassCard';
import { getSupabase } from '../../utils/supabaseClient';
import { getActiveSession } from '../../utils/authSession';
import { ROLES } from '../../utils/accessControl';
import { useLanguage } from '../../context/LanguageContext';

const EVENTS_CACHE_KEY = 'graceos_events_cache';

const DEFAULT_EVENTS = [
  {
    id: 'EVT-01',
    month: 'OCT',
    day: '25',
    record_date: '2026-10-25',
    title: 'Global Youth Revival Night',
    time: '06:00 PM - 09:00 PM',
    location: 'Main Cathedral Sanctuary',
    speaker: 'Rev. Raja S & Youth Team',
    category: 'Revival',
    banner: 'bg-linear-to-r from-violet-500 to-fuchsia-600',
    rsvp_ids: []
  },
  {
    id: 'EVT-02',
    month: 'NOV',
    day: '01',
    record_date: '2026-11-01',
    title: 'Monthly Fasting & Intercession',
    time: '10:00 AM - 02:00 PM',
    location: 'Prayer Tower Hall',
    speaker: 'Senior Elders',
    category: 'Prayer',
    banner: 'bg-linear-to-r from-amber-500 to-orange-600',
    rsvp_ids: []
  },
  {
    id: 'EVT-03',
    month: 'NOV',
    day: '08',
    record_date: '2026-11-08',
    title: 'Annual Outreach & Medical Camp',
    time: '08:00 AM - 04:00 PM',
    location: 'Coimbatore North Zone',
    speaker: 'Outreach Wing',
    category: 'Missions',
    banner: 'bg-linear-to-r from-emerald-500 to-teal-600',
    rsvp_ids: []
  }
];

const CATEGORY_BANNERS = {
  Revival: 'bg-linear-to-r from-violet-500 to-fuchsia-600',
  Prayer: 'bg-linear-to-r from-amber-500 to-orange-600',
  Missions: 'bg-linear-to-r from-emerald-500 to-teal-600',
  Worship: 'bg-linear-to-r from-cyan-500 to-blue-600',
  Fellowship: 'bg-linear-to-r from-rose-500 to-pink-600'
};

function formatMonthDay(dateStr) {
  if (!dateStr) return { month: 'TBD', day: '--' };
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return { month: 'TBD', day: '--' };
  return {
    month: parsed.toLocaleString('en-US', { month: 'short' }).toUpperCase(),
    day: String(parsed.getDate()).padStart(2, '0')
  };
}

function mapSupabaseEvent(row) {
  const payload = row.raw_payload || {};
  const { month, day } = formatMonthDay(row.record_date);
  return {
    id: row.id,
    title: row.title || 'Church Event',
    category: row.category || 'Fellowship',
    record_date: row.record_date || '',
    month: payload.month || month,
    day: payload.day || day,
    time: payload.time || '09:00 AM',
    location: row.venue || payload.location || 'Main Sanctuary',
    speaker: payload.speaker || 'Pastoral Team',
    banner: payload.banner || CATEGORY_BANNERS[row.category] || CATEGORY_BANNERS.Worship,
    rsvp_ids: Array.isArray(payload.rsvp_ids) ? payload.rsvp_ids : []
  };
}

export default function EventsPage({ theme, role = ROLES.MEMBER }) {
  const { translateLabel } = useLanguage();
  const [events, setEvents] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(EVENTS_CACHE_KEY) || 'null');
      return Array.isArray(saved) && saved.length ? saved : DEFAULT_EVENTS;
    } catch {
      return DEFAULT_EVENTS;
    }
  });
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [form, setForm] = useState({
    title: '',
    category: 'Worship',
    record_date: new Date().toISOString().slice(0, 10),
    time: '06:00 PM',
    location: 'Main Cathedral Sanctuary',
    speaker: 'Rev. Raja S'
  });

  const canManageEvents = [
    ROLES.SUPER_ADMIN,
    ROLES.SENIOR_PASTOR,
    ROLES.PASTOR,
    ROLES.ADMIN_STAFF,
    ROLES.DEPT_LEADER,
    ROLES.DEMO
  ].includes(role);

  const session = getActiveSession();
  const viewerId = session?.id || session?.email || session?.name || 'local-member';

  useEffect(() => {
    const client = getSupabase();
    if (!client) return undefined;
    let active = true;
    client
      .from('events')
      .select('*')
      .order('record_date', { ascending: true })
      .then(({ data, error }) => {
        if (!active || error || !Array.isArray(data) || data.length === 0) return;
        const mapped = data.map(mapSupabaseEvent);
        setEvents(mapped);
        localStorage.setItem(EVENTS_CACHE_KEY, JSON.stringify(mapped));
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const persistEventToCloud = (evt) => {
    const client = getSupabase();
    if (!client) return;
    client
      .from('events')
      .upsert({
        id: evt.id,
        title: evt.title,
        category: evt.category,
        record_date: evt.record_date,
        venue: evt.location,
        raw_payload: {
          time: evt.time,
          speaker: evt.speaker,
          banner: evt.banner,
          month: evt.month,
          day: evt.day,
          rsvp_ids: evt.rsvp_ids || []
        },
        updated_at: new Date().toISOString()
      })
      .catch(() => {});
  };

  const handleCreateEvent = (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    const { month, day } = formatMonthDay(form.record_date);
    const newEvt = {
      id: `EVT-${Date.now().toString().slice(-6)}`,
      title: form.title.trim(),
      category: form.category,
      record_date: form.record_date,
      month,
      day,
      time: form.time.trim() || '06:00 PM',
      location: form.location.trim() || 'Main Sanctuary',
      speaker: form.speaker.trim() || 'Pastoral Team',
      banner: CATEGORY_BANNERS[form.category] || CATEGORY_BANNERS.Worship,
      rsvp_ids: []
    };
    const next = [newEvt, ...events];
    setEvents(next);
    localStorage.setItem(EVENTS_CACHE_KEY, JSON.stringify(next));
    persistEventToCloud(newEvt);
    setForm({
      title: '',
      category: 'Worship',
      record_date: new Date().toISOString().slice(0, 10),
      time: '06:00 PM',
      location: 'Main Cathedral Sanctuary',
      speaker: 'Rev. Raja S'
    });
    setShowCreateForm(false);
  };

  const handleToggleRsvp = (evtId) => {
    const updated = events.map((evt) => {
      if (evt.id !== evtId) return evt;
      const list = Array.isArray(evt.rsvp_ids) ? evt.rsvp_ids : [];
      const hasRsvp = list.includes(viewerId);
      const nextRsvps = hasRsvp ? list.filter((id) => id !== viewerId) : [...list, viewerId];
      const nextEvt = { ...evt, rsvp_ids: nextRsvps };
      persistEventToCloud(nextEvt);
      return nextEvt;
    });
    setEvents(updated);
    localStorage.setItem(EVENTS_CACHE_KEY, JSON.stringify(updated));
  };

  return (
    <div className="space-y-4 animate-in fade-in duration-300">
      {/* Title Header */}
      <div className="flex items-center justify-between px-1">
        <div>
          <h2 className="text-base font-extrabold tracking-tight flex items-center gap-1.5">
            <Calendar size={18} style={{ color: theme.accent }} />
            <span>{translateLabel('Upcoming Events & Gatherings')}</span>
          </h2>
          <span className="text-[11px] opacity-60 font-semibold">Live Church Calendar &amp; Member RSVP</span>
        </div>

        {canManageEvents && (
          <button
            type="button"
            onClick={() => setShowCreateForm((prev) => !prev)}
            className="p-2 rounded-2xl text-white shadow-md active:scale-95 transition cursor-pointer"
            style={{ background: theme.accent }}
            title={showCreateForm ? 'Close Form' : 'Create Event'}
          >
            {showCreateForm ? <X size={16} /> : <Plus size={16} />}
          </button>
        )}
      </div>

      {/* Create Event Form (Role-Gated) */}
      {showCreateForm && canManageEvents && (
        <GlassCard theme={theme} className="p-3.5">
          <form onSubmit={handleCreateEvent} className="space-y-2.5">
            <input
              type="text"
              required
              placeholder="Event Title (e.g. Easter Dawn Service)"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-black/20 border border-white/15 text-xs focus:outline-none"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/15 text-xs focus:outline-none"
              >
                <option value="Worship">Worship</option>
                <option value="Revival">Revival</option>
                <option value="Prayer">Prayer</option>
                <option value="Missions">Missions</option>
                <option value="Fellowship">Fellowship</option>
              </select>
              <input
                type="date"
                required
                value={form.record_date}
                onChange={(e) => setForm({ ...form, record_date: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-black/20 border border-white/15 text-xs focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="Time (e.g. 06:00 PM)"
                value={form.time}
                onChange={(e) => setForm({ ...form, time: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-black/20 border border-white/15 text-xs focus:outline-none"
              />
              <input
                type="text"
                placeholder="Speaker / Host"
                value={form.speaker}
                onChange={(e) => setForm({ ...form, speaker: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-black/20 border border-white/15 text-xs focus:outline-none"
              />
            </div>
            <input
              type="text"
              placeholder="Venue / Location"
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-black/20 border border-white/15 text-xs focus:outline-none"
            />
            <button
              type="submit"
              className="w-full py-2 rounded-xl text-white text-xs font-bold active:scale-95 transition cursor-pointer"
              style={{ background: theme.accent }}
            >
              Publish Event to Calendar
            </button>
          </form>
        </GlassCard>
      )}

      {/* Event Cards */}
      <div className="space-y-3">
        {events.map((evt) => {
          const rsvps = Array.isArray(evt.rsvp_ids) ? evt.rsvp_ids : [];
          const isAttending = rsvps.includes(viewerId);
          return (
            <GlassCard key={evt.id} theme={theme} className="overflow-hidden p-0 border-white/30">
              <div className={`h-2 w-full ${evt.banner}`} />
              <div className="p-3.5 space-y-2.5">
                <div className="flex gap-3">
                  <div className="w-12 h-14 rounded-2xl bg-black/5 dark:bg-white/10 border border-white/20 flex flex-col items-center justify-center shrink-0">
                    <span className="text-[10px] font-black uppercase text-rose-500">{evt.month}</span>
                    <span className="text-lg font-black leading-none">{evt.day}</span>
                  </div>

                  <div className="flex-1 min-w-0">
                    <span className="text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/10 text-amber-500 border border-white/10 inline-block mb-1">
                      {evt.category}
                    </span>
                    <h3 className="font-extrabold text-sm leading-tight truncate">{evt.title}</h3>
                    <div className="space-y-0.5 text-[11px] opacity-70 mt-1">
                      <div className="flex items-center gap-1.5">
                        <Clock size={11} className="shrink-0" />
                        <span>{evt.time}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <MapPin size={11} className="shrink-0" />
                        <span className="truncate">{evt.location}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Live RSVP Footer */}
                <div className="flex items-center justify-between pt-2 border-t border-black/5 dark:border-white/10">
                  <span className="text-[10px] font-bold opacity-70 flex items-center gap-1">
                    <Users size={11} className="text-cyan-400" />
                    {rsvps.length} Attending &bull; {evt.speaker}
                  </span>

                  <button
                    type="button"
                    onClick={() => handleToggleRsvp(evt.id)}
                    className={`px-3 py-1 rounded-xl text-[10px] font-extrabold flex items-center gap-1 active:scale-95 transition cursor-pointer ${
                      isAttending
                        ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                        : 'bg-white/10 text-white border border-white/15'
                    }`}
                  >
                    <CheckCircle2 size={11} />
                    <span>{isAttending ? 'Attending' : 'RSVP'}</span>
                  </button>
                </div>
              </div>
            </GlassCard>
          );
        })}
      </div>
    </div>
  );
}
