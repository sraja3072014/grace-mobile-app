// src/pages/2_People/VisitorsPage.jsx
import { useState, useEffect, useCallback } from 'react';
import {
  HeartHandshake, UserPlus, PhoneCall, MessageSquare,
  MapPin, ArrowRight, UserCheck, Search, CheckCircle2, Trash2
} from 'lucide-react';
import GlassCard from '../../components/common/GlassCard';
import { batchUpsertMembers } from '../../services/memberService';
import { batchUpsertVisitors, cacheVisitors, getCachedVisitors, normalizeVisitorStage, syncVisitors } from '../../services/syncEngine';
import { sanitizeMemberPayload } from '../../utils/schemaSanitizer';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';
import { hasPermission, ROLES } from '../../utils/accessControl';

const createRecordId = prefix => `${prefix}-${globalThis.crypto?.randomUUID?.() || Date.now().toString(36)}`;

export default function VisitorsPage({ theme, role = ROLES.MEMBER }) {
  const [activeSubTab, setActiveSubTab] = useState('pipeline'); // 'pipeline' | 'register'
  const [activeStageFilter, setActiveStageFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [toastMessage, setToastMessage] = useState('');
  const showToast = useCallback((msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 3000);
  }, []);

  const [visitors, setVisitors] = useState(() => getCachedVisitors());
  const canConvertVisitor = hasPermission(role, 'CONVERT_VISITOR');

  useEffect(() => {
    cacheVisitors(visitors);
  }, [visitors]);

  useEffect(() => {
    let active = true;
    syncVisitors()
      .then(records => {
        if (active) setVisitors(records);
      })
      .catch(error => {
        console.error('[VisitorsPage] Unable to sync visitors:', error);
        if (active) showToast('Visitors loaded from local storage; cloud sync failed.');
      });
    return () => { active = false; };
  }, [showToast]);

  useRealtimeSync({
    tables: ['visitors'],
    onInsert: row => setVisitors(current => current.some(visitor => visitor.id === String(row.id))
      ? current
      : [{ ...row, stage: normalizeVisitorStage(row.stage), invitedBy: row.invited_by || row.invitedBy, visitDate: row.visit_date || row.visitDate }, ...current]),
    onUpdate: row => setVisitors(current => current.map(visitor => visitor.id === String(row.id)
      ? { ...visitor, ...row, stage: normalizeVisitorStage(row.stage), invitedBy: row.invited_by || row.invitedBy || visitor.invitedBy, visitDate: row.visit_date || row.visitDate || visitor.visitDate }
      : visitor)),
    onDelete: row => setVisitors(current => current.filter(visitor => visitor.id !== String(row.id))),
    onSync: () => {
      syncVisitors()
        .then(setVisitors)
        .catch(error => console.error('[VisitorsPage] Realtime reconciliation failed:', error));
    }
  });

  // புதிய விருந்தினர் பதிவு படிவ ஸ்டேட்
  const [regForm, setRegForm] = useState({
    name: '',
    phone: '',
    area: '',
    address: '',
    invitedBy: '',
    notes: ''
  });

  const stagesList = [
    { id: '1ST_VISIT', label: '1. First Visit', badge: 'bg-amber-500/20 text-amber-400 border-amber-500/30' },
    { id: 'LEADER_CALLED', label: '2. Leader Called', badge: 'bg-sky-500/20 text-sky-400 border-sky-500/30' },
    { id: 'HOME_VISITED', label: '3. Home Visited', badge: 'bg-indigo-500/20 text-indigo-400 border-indigo-500/30' },
    { id: 'CONVERTED', label: '4. Converted', badge: 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30' }
  ];

  // 1. WhatsApp Welcome Message அனுப்புதல்
  const handleSendWelcomeWhatsApp = (visitor) => {
    const cleanPhone = visitor.phone.replace(/[^0-9]/g, '');
    const formatted = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;

    const message = 
`🕊️ *Welcome to Grace Cathedral Church!* 🕊️\nDear ${visitor.name},\nThank you for worshipping the Lord with us! We are overjoyed to have you in our fellowship.\n\n_"The Lord bless you and keep you; the Lord make His face shine on you."_\n\nWith Love,\n*Pastoral Team & Grace Family*`;

    window.open(`https://api.whatsapp.com/send?phone=${formatted}&text=${encodeURIComponent(message)}`, '_blank');
  };

  // 2. அடுத்த கட்ட பைப்லைனுக்கு நகர்த்துதல் (Advance Stage)
  const handleAdvanceStage = (visitorId) => {
    const stageKeys = ['1ST_VISIT', 'LEADER_CALLED', 'HOME_VISITED'];
    const updatedVisitor = visitors.find(visitor => visitor.id === visitorId);
    if (!updatedVisitor) return;
    const currIdx = stageKeys.indexOf(updatedVisitor.stage);
    const nextStage = currIdx < stageKeys.length - 1 ? stageKeys[currIdx + 1] : updatedVisitor.stage;
    const changedVisitor = { ...updatedVisitor, stage: nextStage, updated_at: new Date().toISOString() };
    const updated = visitors.map(visitor => visitor.id === visitorId ? changedVisitor : visitor);
    setVisitors(updated);
    showToast('Soul Care Stage advanced successfully!');
    batchUpsertVisitors([changedVisitor]).catch(error => {
      console.error('[VisitorsPage] Unable to sync visitor stage:', error);
      showToast('Stage saved locally, but cloud sync failed.');
    });
  };

  const handleConvertToMember = async (visitor) => {
    if (!canConvertVisitor) return;
    const confirmConvert = window.confirm(`Convert ${visitor.name} to a member?`);
    if (!confirmConvert) return;
    let memberCreated = false;

    try {
      if (visitor.stage !== 'HOME_VISITED') {
        throw new Error('A visitor must complete the home-visit stage before conversion.');
      }

      const generatedMemberId = createRecordId('MEM');
      const generatedFamilyId = createRecordId('FAM');
      const memberRecord = sanitizeMemberPayload({
        id: generatedMemberId,
        family_id: generatedFamilyId,
        name: visitor.name,
        phone: visitor.phone,
        area: visitor.area || 'Koduvai',
        address: visitor.address || visitor.area || '',
        gps_coordinates: visitor.gps_coordinates || visitor.gpsCoordinates || null,
        household_role: 'Head of Family',
        status: 'Active',
        campus: 'Main Sanctuary',
        ministry_talents: ['Prayer Team']
      });

      await batchUpsertMembers([memberRecord]);
      memberCreated = true;

      const convertedVisitor = { ...visitor, stage: 'CONVERTED', updated_at: new Date().toISOString() };
      const updated = visitors.map(v => v.id === visitor.id ? convertedVisitor : v);
      setVisitors(updated);
      await batchUpsertVisitors([convertedVisitor]);
      showToast('Success! Member profile created and linked to Household Vault.');
    } catch (err) {
      console.error('Failed to convert visitor to member:', err);
      if (memberCreated) {
        showToast(`Member created, but visitor sync failed: ${err.message}`);
      } else {
        showToast(`Conversion failed: ${err.message}`);
      }
    }
  };

  const handleSaveVisitor = async (e) => {
    e.preventDefault();
    if (!regForm.name.trim() || !regForm.phone.trim()) return;

    const newEntry = {
      id: createRecordId('VIS'),
      name: regForm.name.trim(),
      phone: regForm.phone.trim(),
      area: regForm.area.trim() || 'Koduvai',
      address: regForm.address.trim(),
      invitedBy: regForm.invitedBy.trim() || 'Self Walk-in',
      stage: '1ST_VISIT',
      visitDate: new Date().toISOString().slice(0, 10),
      notes: regForm.notes.trim() || 'First time visitor.',
      updated_at: new Date().toISOString()
    };

    setVisitors(current => [newEntry, ...current]);
    setRegForm({ name: '', phone: '', area: '', address: '', invitedBy: '', notes: '' });
    setActiveSubTab('pipeline');
    try {
      await batchUpsertVisitors([newEntry]);
      showToast('Added to Care Follow-up Pipeline.');
    } catch (error) {
      console.error('[VisitorsPage] Unable to save visitor to Supabase:', error);
      showToast('Visitor saved locally, but cloud sync failed.');
    }
  };

  const handleRemoveVisitor = async (visitor) => {
    if (!window.confirm(`Are you sure you want to remove visitor ${visitor.name}?`)) return;
    try {
      await batchUpsertVisitors([], [visitor.id]);
      setVisitors(current => current.filter(item => item.id !== visitor.id));
      showToast('Visitor removed from the pipeline.');
    } catch (error) {
      console.error('[VisitorsPage] Unable to remove visitor:', error);
      cacheVisitors(visitors);
      showToast(`Unable to remove visitor: ${error.message}`);
    }
  };

  // Search & Filter
  const filteredVisitors = visitors.filter(v => {
    const q = searchQuery.toLowerCase();
    const matchesSearch = v.name.toLowerCase().includes(q) || v.phone.includes(q) || v.area.toLowerCase().includes(q);
    const matchesStage = activeStageFilter === 'ALL' || v.stage === activeStageFilter;
    return matchesSearch && matchesStage;
  });

  return (
    <div className="space-y-4 animate-in fade-in duration-300">
      
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-5 right-5 bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs px-4 py-2.5 rounded-2xl flex items-center gap-2 backdrop-blur-xl shadow-2xl z-50 animate-in fade-in">
          <CheckCircle2 size={16} />
          <span className="font-bold">{toastMessage}</span>
        </div>
      )}

      {/* Header & Mode Switcher */}
      <div className="flex items-center justify-between px-1">
        <div>
          <h2 className="text-base font-extrabold tracking-tight flex items-center gap-1.5">
            <HeartHandshake size={18} style={{ color: theme.accent }} />
            <span>Visitors & Soul Care</span>
          </h2>
          <span className="text-[11px] opacity-60 font-semibold">{visitors.length} Seekers Under Assimilation</span>
        </div>

        {/* Top Segment Toggle */}
        <div className="flex rounded-xl p-0.5 border backdrop-blur-md" style={{ background: theme.glassBg, borderColor: theme.glassBorder }}>
          <button
            type="button"
            onClick={() => setActiveSubTab('pipeline')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
              activeSubTab === 'pipeline' ? 'text-white shadow-xs' : 'opacity-60'
            }`}
            style={{ background: activeSubTab === 'pipeline' ? theme.accent : 'transparent' }}
          >
            Pipeline
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('register')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
              activeSubTab === 'register' ? 'text-white shadow-xs' : 'opacity-60'
            }`}
            style={{ background: activeSubTab === 'register' ? theme.accent : 'transparent' }}
          >
            + Register
          </button>
        </div>
      </div>

      {/* VIEW 1: REGISTER GUEST FORM */}
      {activeSubTab === 'register' ? (
        <GlassCard theme={theme} className="p-4 space-y-3">
          <div className="border-b border-black/5 dark:border-white/10 pb-2">
            <h3 className="text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5" style={{ color: theme.accent }}>
              <UserPlus size={14} /> New Seeker Intake
            </h3>
            <span className="text-[10px] opacity-60">Log first-time guests directly into Stage 1 (New Seeker)</span>
          </div>

          <form onSubmit={handleSaveVisitor} className="space-y-3">
            <div>
              <label className="text-[10px] font-bold block mb-1">Full Name *</label>
              <input
                type="text"
                placeholder="e.g. Bro. Daniel Raj"
                value={regForm.name}
                onChange={(e) => setRegForm({ ...regForm, name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-black/10 dark:border-white/10 bg-black/5 dark:bg-white/5 text-xs font-bold focus:outline-none"
                required
              />
            </div>

            <div>
              <label className="text-[10px] font-bold block mb-1">Mobile Phone *</label>
              <input
                type="text"
                placeholder="+91 98401 00000"
                value={regForm.phone}
                onChange={(e) => setRegForm({ ...regForm, phone: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-black/10 dark:border-white/10 bg-black/5 dark:bg-white/5 text-xs font-mono focus:outline-none"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] font-bold block mb-1">Area / Locality</label>
                <input
                  type="text"
                  placeholder="e.g. Koduvai"
                  value={regForm.area}
                  onChange={(e) => setRegForm({ ...regForm, area: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-black/10 dark:border-white/10 bg-black/5 dark:bg-white/5 text-xs focus:outline-none"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold block mb-1">Invited By</label>
                <input
                  type="text"
                  placeholder="e.g. Bro. David"
                  value={regForm.invitedBy}
                  onChange={(e) => setRegForm({ ...regForm, invitedBy: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-black/10 dark:border-white/10 bg-black/5 dark:bg-white/5 text-xs focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="text-[10px] font-bold block mb-1">Residential Address</label>
              <input
                type="text"
                placeholder="Street address and locality"
                value={regForm.address}
                onChange={(e) => setRegForm({ ...regForm, address: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-black/10 dark:border-white/10 bg-black/5 dark:bg-white/5 text-xs focus:outline-none"
              />
            </div>

            <div>
              <label className="text-[10px] font-bold block mb-1">Prayer Request / Care Notes</label>
              <textarea
                rows="2"
                placeholder="Family peace, healing, job search..."
                value={regForm.notes}
                onChange={(e) => setRegForm({ ...regForm, notes: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-black/10 dark:border-white/10 bg-black/5 dark:bg-white/5 text-xs focus:outline-none resize-none"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-2xl text-white font-bold text-xs shadow-md active:scale-95 transition cursor-pointer"
              style={{ background: theme.accent }}
            >
              Save Seeker Record
            </button>
          </form>
        </GlassCard>
      ) : (
        /* VIEW 2: PIPELINE TRACKER & ACTION CARDS */
        <div className="space-y-3">
          
          {/* Search Box */}
          <div 
            className="flex items-center gap-2 px-3 py-2 rounded-2xl border backdrop-blur-xl shadow-xs"
            style={{ background: theme.glassBg, borderColor: theme.glassBorder }}
          >
            <Search size={15} className="opacity-50 shrink-0" />
            <input 
              type="text" 
              placeholder="Search seeker name, phone, or area..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-transparent border-none outline-none text-xs w-full font-medium"
            />
          </div>

          {/* Stage Filters */}
          <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
            <button
              type="button"
              onClick={() => setActiveStageFilter('ALL')}
              className={`px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap border transition active:scale-95 cursor-pointer ${
                activeStageFilter === 'ALL' ? 'shadow-xs' : 'opacity-60'
              }`}
              style={{
                background: activeStageFilter === 'ALL' ? theme.accent : theme.glassBg,
                color: activeStageFilter === 'ALL' ? '#ffffff' : theme.textMain,
                borderColor: theme.glassBorder
              }}
            >
              All ({visitors.length})
            </button>
            {stagesList.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setActiveStageFilter(s.id)}
                className={`px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap border transition active:scale-95 cursor-pointer ${
                  activeStageFilter === s.id ? 'shadow-xs' : 'opacity-60'
                }`}
                style={{
                  background: activeStageFilter === s.id ? theme.accent : theme.glassBg,
                  color: activeStageFilter === s.id ? '#ffffff' : theme.textMain,
                  borderColor: theme.glassBorder
                }}
              >
                {s.label}
              </button>
            ))}
          </div>

          {/* Seeker List Cards */}
          <div className="space-y-2.5">
            {filteredVisitors.map((v) => {
              const currentStageObj = stagesList.find(s => s.id === v.stage) || stagesList[0];

              return (
                <GlassCard key={v.id} theme={theme} className="p-3.5 space-y-2.5">
                  
                  {/* Top: Name, ID, Stage Badge */}
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <h4 className="text-xs font-extrabold">{v.name}</h4>
                        <span className="text-[9px] font-mono opacity-60">({v.id})</span>
                      </div>
                      <div className="text-[10px] opacity-70 mt-0.5">
                        <MapPin size={10} className="inline mr-0.5 text-rose-500" />
                        <span>{v.area} • Brought by: <strong>{v.invitedBy}</strong></span>
                      </div>
                    </div>

                    <span className={`text-[9px] font-bold px-2 py-0.5 rounded-md border shrink-0 ${currentStageObj.badge}`}>
                      {currentStageObj.label}
                    </span>
                  </div>

                  {/* Prayer Request Notes */}
                  {v.notes && (
                    <p className="text-[11px] opacity-80 italic bg-black/5 dark:bg-white/5 p-2 rounded-xl border border-white/20">
                      "{v.notes}"
                    </p>
                  )}

                  {/* Action Controls: WhatsApp, Phone Call & Advance */}
                  <div className="flex items-center justify-between pt-1 border-t border-black/5 dark:border-white/10">
                    <div className="flex items-center gap-1.5">
                      {/* WhatsApp Welcome Button */}
                      <button
                        type="button"
                        onClick={() => handleSendWelcomeWhatsApp(v)}
                        className="px-2.5 py-1 rounded-xl bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 text-[10px] font-bold flex items-center gap-1 active:scale-95 transition cursor-pointer"
                        title="Send WhatsApp Welcome"
                      >
                        <MessageSquare size={11} />
                        <span>WA Welcome</span>
                      </button>

                      {/* Direct Phone Call Button */}
                      <a
                        href={`tel:${v.phone}`}
                        className="p-1.5 rounded-xl bg-sky-500/15 text-sky-400 border border-sky-500/30 flex items-center justify-center active:scale-95 transition cursor-pointer"
                        title="Call Seeker"
                      >
                        <PhoneCall size={12} />
                      </a>
                      <button
                        type="button"
                        onClick={() => handleRemoveVisitor(v)}
                        className="p-1.5 rounded-xl bg-rose-500/10 text-rose-300 border border-rose-500/20 active:scale-95"
                        title="Remove visitor"
                        aria-label={`Remove visitor ${v.name}`}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>

                    {/* Stage 4: Make Member or Advance Stage or Already Converted */}
                    {v.stage === 'HOME_VISITED' && canConvertVisitor ? (
                      <button
                        type="button"
                        onClick={() => handleConvertToMember(v)}
                        className="px-3 py-1 rounded-xl bg-emerald-500 text-white text-[11px] font-black flex items-center gap-1 shadow-md active:scale-95 transition cursor-pointer"
                      >
                        <UserCheck size={13} />
                        <span>Make Member</span>
                      </button>
                    ) : v.stage === 'CONVERTED' ? (
                      <span className="px-2.5 py-1 rounded-xl bg-cyan-500/15 text-cyan-400 border border-cyan-500/30 text-[10px] font-bold flex items-center gap-1">
                        <CheckCircle2 size={11} />
                        <span>Converted</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleAdvanceStage(v.id)}
                        className="px-2.5 py-1 rounded-xl border text-[10px] font-bold flex items-center gap-1 active:scale-95 transition cursor-pointer"
                        style={{ borderColor: theme.glassBorder, color: theme.accent }}
                      >
                        <span>Advance Stage</span>
                        <ArrowRight size={11} />
                      </button>
                    )}
                  </div>

                </GlassCard>
              );
            })}

            {filteredVisitors.length === 0 && (
              <div className="text-center py-10 opacity-60 text-xs">
                No seekers found in this stage.
              </div>
            )}
          </div>

        </div>
      )}

    </div>
  );
}