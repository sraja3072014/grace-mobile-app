// src/pages/3_ChurchLife/ServicePlansPage.jsx
import { useState, useEffect } from 'react';
import {
  ClipboardList, Music, Mic, Calendar, Plus, Edit3, Users
} from 'lucide-react';
import GlassCard from '../../components/common/GlassCard';
import ServicePlanModal from '../../components/modals/ServicePlanModal';
import { getSupabase } from '../../utils/supabaseClient';
import { ROLES } from '../../utils/accessControl';

const SERVICE_PLANS_CACHE_KEY = 'graceos_service_plans_cache';

const DEFAULT_PLANS = [
  {
    id: 'PLN-01',
    service_date: '2026-10-25',
    title: '1st Morning Divine Service (08:30 AM)',
    worship_leader: 'Bro. David Paulraj & Choir',
    musicians_choir: 'Keys: Samuel • Drums: Caleb • Sanctuary Choir',
    song_setlist: '1. Praise the Lord (Opening)\n2. Way Maker (Adoration)\n3. Ennai Marava Yesu (Tamil)',
    sermon_speaker: 'Lead Pastor Raja S',
    notes: 'Communion preparation and altar call at 10:15 AM.'
  }
];

export default function ServicePlansPage({ theme = {}, role = ROLES.MEMBER }) {
  const [plans, setPlans] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(SERVICE_PLANS_CACHE_KEY) || 'null');
      return Array.isArray(saved) && saved.length ? saved : DEFAULT_PLANS;
    } catch {
      return DEFAULT_PLANS;
    }
  });
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState(null);

  const canManagePlans = [
    ROLES.SUPER_ADMIN,
    ROLES.SENIOR_PASTOR,
    ROLES.PASTOR,
    ROLES.WORSHIP_TEAM,
    ROLES.ADMIN_STAFF,
    ROLES.DEMO
  ].includes(role);

  useEffect(() => {
    const client = getSupabase();
    if (!client) return undefined;
    let active = true;
    client
      .from('service_plans')
      .select('*')
      .order('service_date', { ascending: false })
      .limit(20)
      .then(({ data, error }) => {
        if (!active || error || !Array.isArray(data) || data.length === 0) return;
        setPlans(data);
        localStorage.setItem(SERVICE_PLANS_CACHE_KEY, JSON.stringify(data));
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const handleSavePlan = (savedPlan) => {
    const exists = plans.some((p) => p.id === savedPlan.id);
    const nextPlans = exists
      ? plans.map((p) => (p.id === savedPlan.id ? savedPlan : p))
      : [savedPlan, ...plans];
    setPlans(nextPlans);
    localStorage.setItem(SERVICE_PLANS_CACHE_KEY, JSON.stringify(nextPlans));

    const client = getSupabase();
    if (client) {
      client
        .from('service_plans')
        .upsert({
          id: savedPlan.id,
          service_date: savedPlan.service_date,
          title: savedPlan.title,
          worship_leader: savedPlan.worship_leader,
          musicians_choir: savedPlan.musicians_choir,
          song_setlist: savedPlan.song_setlist,
          sermon_speaker: savedPlan.sermon_speaker,
          notes: savedPlan.notes,
          updated_at: savedPlan.updated_at || new Date().toISOString()
        })
        .catch(() => {});
    }
  };

  return (
    <div className="space-y-4 animate-in fade-in duration-300">
      <div className="flex items-center justify-between px-1">
        <div>
          <h2 className="text-base font-extrabold tracking-tight flex items-center gap-1.5">
            <ClipboardList size={18} style={{ color: theme?.accent || '#06b6d4' }} />
            <span>Sunday Service Order &amp; Rosters</span>
          </h2>
          <span className="text-[11px] opacity-60 font-semibold">
            Live Worship Setlists, Choir &amp; Pulpit Assignments
          </span>
        </div>

        {canManagePlans && (
          <button
            type="button"
            onClick={() => {
              setEditingPlan(null);
              setIsModalOpen(true);
            }}
            className="px-3 py-1.5 rounded-2xl text-slate-950 font-black text-xs flex items-center gap-1 shadow-md active:scale-95 transition cursor-pointer"
            style={{ background: theme?.accent || '#06b6d4' }}
          >
            <Plus size={14} /> New Plan
          </button>
        )}
      </div>

      <div className="space-y-3">
        {plans.map((plan) => (
          <GlassCard key={plan.id} theme={theme} className="p-4 space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-[10px] font-mono font-bold text-cyan-400 flex items-center gap-1">
                  <Calendar size={11} /> {plan.service_date}
                </span>
                <h3 className="text-sm font-black mt-0.5">{plan.title}</h3>
              </div>

              {canManagePlans && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingPlan(plan);
                    setIsModalOpen(true);
                  }}
                  className="p-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 cursor-pointer active:scale-95"
                  aria-label="Edit service plan"
                >
                  <Edit3 size={13} />
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div className="p-2 rounded-xl bg-black/20 border border-white/10">
                <span className="text-[9px] uppercase opacity-60 flex items-center gap-1">
                  <Music size={10} className="text-amber-400" /> Worship Lead
                </span>
                <strong className="block truncate mt-0.5">{plan.worship_leader || '—'}</strong>
              </div>
              <div className="p-2 rounded-xl bg-black/20 border border-white/10">
                <span className="text-[9px] uppercase opacity-60 flex items-center gap-1">
                  <Mic size={10} className="text-emerald-400" /> Speaker
                </span>
                <strong className="block truncate mt-0.5">{plan.sermon_speaker || '—'}</strong>
              </div>
            </div>

            {plan.musicians_choir && (
              <p className="text-[11px] opacity-80 flex items-center gap-1.5">
                <Users size={12} className="text-cyan-400 shrink-0" />
                <span>{plan.musicians_choir}</span>
              </p>
            )}

            {plan.song_setlist && (
              <div className="p-2.5 rounded-xl bg-white/[0.04] border border-white/10">
                <span className="text-[9px] font-bold uppercase tracking-wider text-cyan-300 block mb-1">
                  Song Setlist
                </span>
                <pre className="text-[11px] whitespace-pre-wrap font-sans opacity-85 leading-relaxed">
                  {plan.song_setlist}
                </pre>
              </div>
            )}

            {plan.notes && (
              <p className="text-[10px] opacity-65 italic border-t border-white/10 pt-2">
                {plan.notes}
              </p>
            )}
          </GlassCard>
        ))}
      </div>

      <ServicePlanModal
        key={editingPlan?.id || (isModalOpen ? 'new' : 'closed')}
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        initialData={editingPlan}
        onSave={handleSavePlan}
        theme={theme}
      />
    </div>
  );
}
