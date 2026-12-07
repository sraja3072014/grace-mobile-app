// src/pages/4_Connect/PrayerWallPage.jsx
import { useEffect, useState } from 'react';
import {
  HeartHandshake, Heart, Plus, ShieldCheck, CheckCircle2,
  X, Clock, UserCheck
} from 'lucide-react';
import GlassCard from '../../components/common/GlassCard';
import { getSupabase } from '../../utils/supabaseClient';
import { useLanguage } from '../../context/LanguageContext';

const PRAYERS_CACHE_KEY = 'graceos_prayers_cache';
const SLOTS_CACHE_KEY = 'graceos_prayer_slots_cache';
const VALID_CATEGORIES = ['HEALING', 'FAMILY', 'JOB', 'SPIRITUAL', 'DELIVERANCE', 'NATION', 'GENERAL'];

const DEFAULT_PRAYERS = [
  {
    id: 'pray-1',
    author_name: 'Bro. David Paulraj',
    category: 'FAMILY',
    description: 'Prayer for daughter’s higher education admissions and visa approval.',
    prayer_count: 38,
    visibility: 'PUBLIC',
    is_answered: false,
    created_at: new Date().toISOString()
  },
  {
    id: 'pray-2',
    author_name: 'Sister Sarah Jenkins',
    category: 'HEALING',
    description: 'Urgent prayer for mother admitted in hospital for cardiac treatment.',
    prayer_count: 72,
    visibility: 'PUBLIC',
    is_answered: false,
    created_at: new Date().toISOString()
  },
  {
    id: 'pray-3',
    author_name: '24/7 Watchers Desk',
    category: 'NATION',
    description: 'Peace, righteous leadership, and timely monsoon rains across Tamil Nadu & our nation.',
    prayer_count: 114,
    visibility: 'PUBLIC',
    is_answered: false,
    created_at: new Date().toISOString()
  },
  {
    id: 'pray-5',
    author_name: 'Bro. Samuel & Family',
    category: 'FAMILY',
    description: 'Praise report: Surgery went smoothly and recovery is ahead of schedule!',
    prayer_count: 94,
    visibility: 'PUBLIC',
    is_answered: true,
    created_at: new Date().toISOString()
  }
];

function formatHourLabel(startMinute) {
  const startHour = Math.floor(startMinute / 60);
  const endHour = (startHour + 1) % 24;
  const fmt = (h) => {
    const period = h >= 12 ? 'PM' : 'AM';
    const hour12 = h % 12 === 0 ? 12 : h % 12;
    return `${String(hour12).padStart(2, '0')}:00 ${period}`;
  };
  return `${fmt(startHour)} – ${fmt(endHour)}`;
}

function normalizePrayer(row = {}) {
  const cat = String(row.category || 'GENERAL').toUpperCase();
  return {
    id: String(row.id || `PR-${Date.now()}`),
    user_id: row.user_id || null,
    author_name: row.author_name || row.requester_name || row.name || 'Anonymous Believer',
    category: VALID_CATEGORIES.includes(cat) ? cat : 'GENERAL',
    description: row.description || row.request || row.request_text || '',
    visibility: ['PUBLIC', 'PASTORAL', 'ANONYMOUS'].includes(row.visibility) ? row.visibility : 'PUBLIC',
    prayer_count: Math.max(0, Number(row.prayer_count ?? row.prayed_count ?? row.prayedCount ?? 0)),
    is_answered: Boolean(row.is_answered ?? row.isAnswered),
    created_at: row.created_at || new Date().toISOString(),
    updated_at: row.updated_at || new Date().toISOString()
  };
}

function normalizeSlot(row = {}) {
  return {
    id: String(row.id || ''),
    user_id: String(row.user_id || ''),
    author_name: row.author_name || 'Prayer Warrior',
    slot_date: row.slot_date || new Date().toISOString().slice(0, 10),
    start_minute: Number(row.start_minute ?? 0),
    duration_minutes: 60,
    status: row.status === 'CANCELLED' ? 'CANCELLED' : 'ACTIVE',
    focus: row.raw_payload?.focus || row.focus || 'Sanctuary & Nation Intercession',
    phone: row.raw_payload?.phone || row.phone || '',
    updated_at: row.updated_at || new Date().toISOString()
  };
}

function buildRpcPayload(prayer) {
  return {
    id: prayer.id,
    user_id: prayer.user_id || null,
    author_name: prayer.author_name,
    category: prayer.category,
    description: prayer.description,
    visibility: prayer.visibility,
    prayer_count: prayer.prayer_count,
    is_answered: prayer.is_answered,
    created_at: prayer.created_at,
    updated_at: new Date().toISOString(),
    raw_payload: prayer
  };
}

const FILTER_TABS = ['All Visible', 'NATION', 'HEALING', 'FAMILY', 'GENERAL', 'Answered'];
const CAN_RAISE_NATIONAL_PRAYER = [
  'SUPER_ADMIN',
  'SENIOR_PASTOR',
  'PASTOR',
  'BRANCH_PASTOR',
  'ASST_PASTOR',
  'ADMIN_STAFF',
  'AREA_LEADER'
];

export default function PrayerWallPage({ theme = {}, userProfile = {}, role, autoOpenRaisePrayer = 0 }) {
  const { translateLabel } = useLanguage();
  const effectiveRole = role || userProfile?.role || 'MEMBER';
  const canRaiseNational = CAN_RAISE_NATIONAL_PRAYER.includes(effectiveRole);
  const allowedComposerCategories = canRaiseNational
    ? VALID_CATEGORIES
    : VALID_CATEGORIES.filter((c) => c !== 'NATION' && c !== 'NATIONAL');
  const [mainTab, setMainTab] = useState('wall'); // 'wall' | 'slots'
  const [prayers, setPrayers] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(PRAYERS_CACHE_KEY) || 'null');
      return Array.isArray(saved) && saved.length ? saved.map(normalizePrayer) : DEFAULT_PRAYERS;
    } catch {
      return DEFAULT_PRAYERS;
    }
  });
  const [selectedCategory, setSelectedCategory] = useState('All Visible');
  const [showAddForm, setShowAddForm] = useState(autoOpenRaisePrayer > 0);
  const [newDescription, setNewDescription] = useState('');
  const [newCategory, setNewCategory] = useState('FAMILY');
  const [isPastoralOnly, setIsPastoralOnly] = useState(false);

  // Prayer Chain Slots state
  const [slotDate, setSlotDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [slots, setSlots] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(SLOTS_CACHE_KEY) || 'null');
      return Array.isArray(saved) ? saved.map(normalizeSlot) : [];
    } catch {
      return [];
    }
  });
  const [slotFocus, setSlotFocus] = useState('Revival, Families & Healing');
  const [slotStatusMsg, setSlotStatusMsg] = useState('');

  const currentUserId = String(userProfile?.id || userProfile?.email || 'mobile-watcher');
  const currentUserName = userProfile?.name || 'Prayer Warrior';

  // Read prayers & prayer_chain_slots from Supabase
  useEffect(() => {
    const client = getSupabase();
    if (!client) return undefined;

    let active = true;
    client
      .from('prayers')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(50)
      .then(({ data, error }) => {
        if (!active || error || !Array.isArray(data) || data.length === 0) return;
        const mapped = data.map(normalizePrayer);
        setPrayers(mapped);
        localStorage.setItem(PRAYERS_CACHE_KEY, JSON.stringify(mapped));
      })
      .catch(() => {});

    client
      .from('prayer_chain_slots')
      .select('*')
      .eq('slot_date', slotDate)
      .eq('status', 'ACTIVE')
      .then(({ data, error }) => {
        if (!active || error || !Array.isArray(data)) return;
        const mapped = data.map(normalizeSlot);
        setSlots(prev => {
          const otherDates = prev.filter(s => s.slot_date !== slotDate);
          const merged = [...otherDates, ...mapped];
          localStorage.setItem(SLOTS_CACHE_KEY, JSON.stringify(merged));
          return merged;
        });
      })
      .catch(() => {});

    return () => { active = false; };
  }, [slotDate]);

  const syncViaRpc = async (prayer) => {
    const client = getSupabase();
    if (!client) return;
    try {
      const { error } = await client.rpc('sync_prayer', {
        record_payload: buildRpcPayload(prayer)
      });
      if (error) {
        console.warn('[PrayerWall] sync_prayer RPC note:', error.message);
      }
    } catch (err) {
      console.warn('[PrayerWall] sync_prayer RPC exception:', err.message);
    }
  };

  const handlePray = (id) => {
    let updatedItem = null;
    const next = prayers.map(p => {
      if (p.id !== id) return p;
      updatedItem = { ...p, prayer_count: p.prayer_count + 1, updated_at: new Date().toISOString() };
      return updatedItem;
    });
    setPrayers(next);
    localStorage.setItem(PRAYERS_CACHE_KEY, JSON.stringify(next));
    if (updatedItem) {
      void syncViaRpc(updatedItem);
    }
  };

  const handleSubmitPrayer = async (e) => {
    e.preventDefault();
    if (!newDescription.trim()) return;
    if (!canRaiseNational && (newCategory === 'NATION' || newCategory === 'NATIONAL')) {
      alert('Only Pastors, Admin Staff, and Area Leaders can publish National Prayer requests.');
      return;
    }
    const item = normalizePrayer({
      id: `PR-${Date.now()}`,
      user_id: userProfile?.id || null,
      author_name: userProfile?.name || 'Grace Believer',
      category: newCategory,
      description: newDescription.trim(),
      visibility: isPastoralOnly ? 'PASTORAL' : 'PUBLIC',
      prayer_count: 1,
      is_answered: false,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    });
    const next = [item, ...prayers];
    setPrayers(next);
    localStorage.setItem(PRAYERS_CACHE_KEY, JSON.stringify(next));
    setNewDescription('');
    setIsPastoralOnly(false);
    setShowAddForm(false);

    await syncViaRpc(item);
  };

  const handleClaimOrReleaseSlot = async (startMinute, existingSlot) => {
    setSlotStatusMsg('');
    const isMine = existingSlot && existingSlot.user_id === currentUserId && existingSlot.status === 'ACTIVE';
    const nextStatus = isMine ? 'CANCELLED' : 'ACTIVE';
    const slotRecord = normalizeSlot({
      id: existingSlot?.id || `PS-${slotDate}-${startMinute}`,
      user_id: currentUserId,
      author_name: currentUserName,
      slot_date: slotDate,
      start_minute: startMinute,
      duration_minutes: 60,
      status: nextStatus,
      focus: slotFocus,
      phone: userProfile?.mobileNumber || '',
      updated_at: new Date().toISOString()
    });

    setSlots(prev => {
      const filtered = prev.filter(s => !(s.slot_date === slotDate && s.start_minute === startMinute));
      const nextList = nextStatus === 'ACTIVE' ? [...filtered, slotRecord] : filtered;
      localStorage.setItem(SLOTS_CACHE_KEY, JSON.stringify(nextList));
      return nextList;
    });

    setSlotStatusMsg(
      nextStatus === 'ACTIVE'
        ? `Reserved ${formatHourLabel(startMinute)} watch!`
        : `Released ${formatHourLabel(startMinute)} watch.`
    );

    const client = getSupabase();
    if (client) {
      try {
        const { error } = await client.rpc('sync_prayer_slot', {
          record_payload: {
            id: slotRecord.id,
            user_id: slotRecord.user_id,
            author_name: slotRecord.author_name,
            slot_date: slotRecord.slot_date,
            start_minute: slotRecord.start_minute,
            duration_minutes: 60,
            status: slotRecord.status,
            created_at: new Date().toISOString(),
            updated_at: slotRecord.updated_at,
            raw_payload: { focus: slotRecord.focus, phone: slotRecord.phone }
          }
        });
        if (error) {
          setSlotStatusMsg(`Saved locally (Cloud note: ${error.message})`);
        }
      } catch (err) {
        setSlotStatusMsg(`Saved locally (${err.message})`);
      }
    }
  };

  const visiblePrayers = prayers.filter(p => {
    if (selectedCategory === 'All Visible') return true;
    if (selectedCategory === 'Answered') return p.is_answered;
    return p.category === selectedCategory;
  });

  const activeSlotsForDate = slots.filter(s => s.slot_date === slotDate && s.status === 'ACTIVE');
  const hourlyMinutes = Array.from({ length: 24 }, (_, h) => h * 60);

  return (
    <div className="space-y-3 animate-in fade-in duration-300">
      <div className="flex items-center justify-between px-1">
        <div>
          <h2 className="text-base font-extrabold tracking-tight flex items-center gap-1.5 text-white">
            <HeartHandshake size={18} style={{ color: theme?.accent || '#06b6d4' }} />
            <span>{translateLabel('Prayer & 24/7 Watchers')}</span>
          </h2>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[9px] font-black text-emerald-300 mt-0.5">
            <ShieldCheck size={10} /> 24/7 Watchers Active ({activeSlotsForDate.length}/24 slots filled)
          </span>
        </div>
        {mainTab === 'wall' && (
          <button
            type="button"
            onClick={() => setShowAddForm(!showAddForm)}
            className="px-3 py-2 rounded-2xl text-slate-950 font-black text-xs flex items-center gap-1 shadow-md active:scale-95 transition cursor-pointer"
            style={{ background: theme?.accent || '#06b6d4' }}
          >
            {showAddForm ? <X size={14} /> : <Plus size={14} />}
            <span>{showAddForm ? 'Close' : 'Raise'}</span>
          </button>
        )}
      </div>

      {/* Dual-Tab Switcher: Prayer Wall | Prayer Chain Slots */}
      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#10141e]/90 border border-white/10">
        <button
          type="button"
          onClick={() => setMainTab('wall')}
          className={`py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
            mainTab === 'wall' ? 'bg-cyan-400 text-slate-950 font-black' : 'text-slate-300 hover:text-white'
          }`}
        >
          Prayer Wall
        </button>
        <button
          type="button"
          onClick={() => setMainTab('slots')}
          className={`py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
            mainTab === 'slots' ? 'bg-emerald-400 text-slate-950 font-black' : 'text-slate-300 hover:text-white'
          }`}
        >
          Prayer Chain Slots
        </button>
      </div>

      {mainTab === 'wall' ? (
        <>
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {FILTER_TABS.map(cat => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`shrink-0 px-3 py-1.5 rounded-full text-[11px] font-bold border transition cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                    : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {showAddForm && (
            <GlassCard className="p-4 space-y-2.5" theme={theme}>
              <form onSubmit={handleSubmitPrayer} className="space-y-2.5">
                <div className="flex items-center gap-2">
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className="flex-1 px-3 py-2 rounded-xl bg-slate-900 border border-white/15 text-xs font-bold text-white"
                  >
                    {allowedComposerCategories.map(c => (
                      <option key={c} value={c}>{c === 'NATION' ? 'National Prayer (NATION)' : c}</option>
                    ))}
                  </select>
                  <label className="flex items-center gap-1.5 text-xs font-bold text-amber-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isPastoralOnly}
                      onChange={(e) => setIsPastoralOnly(e.target.checked)}
                    />
                    <span>Pastoral Only</span>
                  </label>
                </div>
                <textarea
                  rows={3}
                  required
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  placeholder="Share your prayer request or praise report..."
                  className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/15 text-xs text-white resize-none focus:outline-none"
                />
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-black text-xs cursor-pointer"
                >
                  Post to Prayer Wall
                </button>
              </form>
            </GlassCard>
          )}

          <div className="space-y-2.5">
            {visiblePrayers.map((p) => (
              <GlassCard className="p-3.5 space-y-2" key={p.id} theme={theme}>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <h4 className="text-xs font-extrabold text-white">{p.author_name}</h4>
                    <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-white/10 text-slate-300">
                      {p.category}
                    </span>
                    {p.visibility === 'PASTORAL' && (
                      <span className="text-[9px] font-black px-1.5 py-0.5 rounded-md bg-amber-500/20 text-amber-300 border border-amber-500/30">
                        PASTORAL
                      </span>
                    )}
                    {p.is_answered && (
                      <span className="text-[9px] font-black px-1.5 py-0.5 rounded-md bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center gap-0.5">
                        <CheckCircle2 size={9} /> ANSWERED
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] text-slate-400 font-mono shrink-0">
                    {p.created_at ? new Date(p.created_at).toLocaleDateString() : 'Recent'}
                  </span>
                </div>

                <p className="text-xs leading-relaxed text-slate-200">
                  &ldquo;{p.description}&rdquo;
                </p>

                <div className="flex items-center justify-between pt-1.5 border-t border-white/10">
                  <span className="text-[10px] text-slate-400">
                    <strong className="text-amber-400">{p.prayer_count}</strong> believers interceded
                  </span>
                  <button
                    type="button"
                    onClick={() => handlePray(p.id)}
                    className="px-3 py-1 rounded-xl border border-cyan-400/30 text-cyan-300 text-[11px] font-bold flex items-center gap-1 active:scale-95 transition cursor-pointer hover:bg-cyan-500/10"
                  >
                    <Heart className="fill-current" size={12} />
                    <span>I Prayed</span>
                  </button>
                </div>
              </GlassCard>
            ))}
          </div>
        </>
      ) : (
        /* TAB 2: PRAYER CHAIN SLOTS */
        <div className="space-y-3">
          <GlassCard className="p-3.5 space-y-2.5" theme={theme}>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  Watch Date
                </label>
                <input
                  type="date"
                  value={slotDate}
                  onChange={(e) => setSlotDate(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-xl bg-slate-900 border border-white/15 text-xs text-white"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  Prayer Focus
                </label>
                <input
                  type="text"
                  value={slotFocus}
                  onChange={(e) => setSlotFocus(e.target.value)}
                  placeholder="Focus topic..."
                  className="w-full px-2.5 py-1.5 rounded-xl bg-slate-900 border border-white/15 text-xs text-white"
                />
              </div>
            </div>
            {slotStatusMsg && (
              <p className="text-[11px] font-bold text-emerald-300">{slotStatusMsg}</p>
            )}
          </GlassCard>

          <div className="space-y-2">
            {hourlyMinutes.map(startMinute => {
              const booked = activeSlotsForDate.find(s => s.start_minute === startMinute);
              const isMine = booked && booked.user_id === currentUserId;

              return (
                <GlassCard key={startMinute} className="p-3 flex items-center justify-between gap-2" theme={theme}>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-black text-white flex items-center gap-1">
                        <Clock size={12} className="text-cyan-400" />
                        {formatHourLabel(startMinute)}
                      </span>
                      <span className={`text-[9px] font-black px-2 py-0.5 rounded-full border ${
                        booked
                          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30'
                          : 'bg-amber-500/15 text-amber-300 border-amber-400/30'
                      }`}>
                        {booked ? 'ACTIVE' : 'OPEN'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-300 mt-1 truncate">
                      {booked
                        ? `${booked.author_name} • ${booked.focus}`
                        : 'Open 1-hour intercession watch slot'}
                    </p>
                  </div>

                  {(!booked || isMine) ? (
                    <button
                      type="button"
                      onClick={() => handleClaimOrReleaseSlot(startMinute, booked)}
                      className={`shrink-0 px-3 py-1.5 rounded-xl text-[11px] font-black cursor-pointer active:scale-95 transition flex items-center gap-1 ${
                        isMine
                          ? 'bg-rose-500/20 text-rose-300 border border-rose-400/30'
                          : 'bg-cyan-400 text-slate-950'
                      }`}
                    >
                      <UserCheck size={12} />
                      <span>{isMine ? 'Release' : 'Claim Watch'}</span>
                    </button>
                  ) : (
                    <span className="shrink-0 text-[10px] font-mono text-slate-400">Reserved</span>
                  )}
                </GlassCard>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
