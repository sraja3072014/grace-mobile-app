// src/components/modals/ServicePlanModal.jsx
import { useState } from 'react';
import { ClipboardList, X, Music, Mic, Calendar } from 'lucide-react';

export default function ServicePlanModal({
  isOpen,
  onClose,
  onSave,
  initialData = null,
  theme = {}
}) {
  const [form, setForm] = useState(() => ({
    service_date: initialData?.service_date || new Date().toISOString().slice(0, 10),
    title: initialData?.title || '1st Morning Divine Service',
    worship_leader: initialData?.worship_leader || '',
    musicians_choir: initialData?.musicians_choir || '',
    song_setlist: initialData?.song_setlist || '',
    sermon_speaker: initialData?.sermon_speaker || '',
    notes: initialData?.notes || ''
  }));

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    onSave?.({
      ...initialData,
      id: initialData?.id || `PLN-${Date.now().toString().slice(-6)}`,
      service_date: form.service_date,
      title: form.title.trim(),
      worship_leader: form.worship_leader.trim() || 'Worship Team',
      musicians_choir: form.musicians_choir.trim(),
      song_setlist: form.song_setlist.trim(),
      sermon_speaker: form.sermon_speaker.trim() || 'Senior Pastor',
      notes: form.notes.trim(),
      updated_at: new Date().toISOString()
    });
    onClose?.();
  };

  const inputClass =
    'w-full px-3 py-2 rounded-xl border border-white/15 bg-black/35 text-xs text-white focus:outline-none focus:border-cyan-400';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 select-none">
      <button
        type="button"
        aria-label="Close service plan modal"
        className="fixed inset-0 bg-black/75 backdrop-blur-md cursor-default"
        onClick={onClose}
      />

      <section
        role="dialog"
        aria-modal="true"
        className="relative z-10 w-full max-w-md max-h-[85vh] overflow-y-auto no-scrollbar rounded-3xl border border-white/15 bg-[#10141e]/95 p-5 text-white shadow-2xl backdrop-blur-2xl"
      >
        <header className="flex items-center justify-between pb-3 mb-3 border-b border-white/10">
          <div className="flex items-center gap-2">
            <ClipboardList size={18} style={{ color: theme?.accent || '#06b6d4' }} />
            <h3 className="text-sm font-black">
              {initialData ? 'Edit Service Plan' : 'New Sunday Service Plan'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full bg-white/10 text-slate-300 hover:text-white cursor-pointer"
          >
            <X size={14} />
          </button>
        </header>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">
                <Calendar size={10} className="inline mr-1" /> Service Date
              </label>
              <input
                type="date"
                required
                value={form.service_date}
                onChange={(e) => setForm({ ...form, service_date: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">
                Service Title *
              </label>
              <input
                type="text"
                required
                placeholder="1st Morning Service"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className={inputClass}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">
                <Music size={10} className="inline mr-1" /> Worship Leader
              </label>
              <input
                type="text"
                placeholder="Bro. David Paulraj"
                value={form.worship_leader}
                onChange={(e) => setForm({ ...form, worship_leader: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">
                <Mic size={10} className="inline mr-1" /> Sermon Speaker
              </label>
              <input
                type="text"
                placeholder="Ps. Raja S"
                value={form.sermon_speaker}
                onChange={(e) => setForm({ ...form, sermon_speaker: e.target.value })}
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">
              Musicians &amp; Choir Roster
            </label>
            <input
              type="text"
              placeholder="Keys: Sam • Drums: Caleb • Choir Team A"
              value={form.musicians_choir}
              onChange={(e) => setForm({ ...form, musicians_choir: e.target.value })}
              className={inputClass}
            />
          </div>

          <div>
            <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">
              Song Setlist (Praise &amp; Worship)
            </label>
            <textarea
              rows={3}
              placeholder="1. Way Maker (Key E)&#10;2. Goodness of God (Key G)&#10;3. Ennai Marava Yesu"
              value={form.song_setlist}
              onChange={(e) => setForm({ ...form, song_setlist: e.target.value })}
              className={`${inputClass} resize-none`}
            />
          </div>

          <div>
            <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">
              Liturgy / Stage Notes
            </label>
            <textarea
              rows={2}
              placeholder="Communion table ready by 09:15 AM..."
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className={`${inputClass} resize-none`}
            />
          </div>

          <button
            type="submit"
            className="w-full py-2.5 rounded-2xl text-slate-950 font-black text-xs active:scale-95 transition cursor-pointer"
            style={{ background: theme?.accent || '#06b6d4' }}
          >
            {initialData ? 'Update Service Plan' : 'Publish Service Plan'}
          </button>
        </form>
      </section>
    </div>
  );
}
