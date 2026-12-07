// src/pages/4_Connect/BroadcastPage.jsx
import { useState, useEffect, useMemo } from 'react';
import {
  Megaphone, MessageSquare, Send, Sparkles, Gift, Store, Cake,
  Heart, CheckCircle2, Radio, Search, Edit3, Play, SkipForward, ShieldAlert
} from 'lucide-react';
import GlassCard from '../../components/common/GlassCard';
import { getCachedMembers, fetchAllMembers } from '../../services/memberService';
import { getCachedChurchSettings } from '../../utils/settingsSyncEngine';
import { ROLES } from '../../utils/accessControl';
import { useLanguage } from '../../context/LanguageContext';

const BROADCAST_ALLOWED_ROLES = [
  ROLES.SUPER_ADMIN,
  ROLES.SENIOR_PASTOR,
  ROLES.PASTOR,
  ROLES.BRANCH_PASTOR,
  ROLES.ASST_PASTOR,
  ROLES.ADMIN_STAFF,
  ROLES.AREA_LEADER,
  ROLES.FELLOWSHIP_LEADER,
  ROLES.DEMO
];

const TEMPLATES_STORAGE_KEY = 'grace_wish_templates_v1';

const DEFAULT_OCCASION_TEMPLATES = {
  BIRTHDAY: {
    id: 'BIRTHDAY',
    label: 'Birthday',
    title: 'Birthday Blessing / பிறந்தநாள் வாழ்த்து',
    icon: Cake,
    body: '🎂 *இனிய பிறந்தநாள் நல்வாழ்த்துக்கள் {name}!*\n\n"கர்த்தர் உன்னை ஆசீர்வதித்து, உன்னைக் காக்கக்கடவர்... நீடித்த நாட்களால் உன்னைத் திருப்தியாக்கி, என் இரட்சிப்பை உனக்குக் காண்பிப்பேன்." (எண் 6:24-26, சங் 91:16)\n\nWarm Birthday Blessings from *{church_name}*! May the Lord crown your new year with His goodness, health, and favor.'
  },
  ANNIVERSARY: {
    id: 'ANNIVERSARY',
    label: 'Wedding Anniversary',
    title: 'Wedding Anniversary / திருமண நாள் வாழ்த்து',
    icon: Heart,
    body: '💍 *இனிய திருமண நாள் நல்வாழ்த்துக்கள் {name}!*\n\n"தேவன் இணைத்ததை மனுஷன் பிரிக்காதிருக்கக்கடவன்." உங்கள் இல்லத்தில் கர்த்தருடைய அன்பும் சமாதானமும் ஆசீர்வாதமும் என்றும் நிலைத்திருக்க ஜெபிக்கிறோம்.\n\nHappy Wedding Anniversary from *{church_name}*! Praying God’s abiding joy and covenant grace over your home.'
  },
  SHOP_OPENING: {
    id: 'SHOP_OPENING',
    label: 'Shop / Business',
    title: 'Shop / Business Anniversary / தொழில் ஆசீர்வாத வாழ்த்து',
    icon: Store,
    body: '🏪 *தொழில் & வியாபார ஆசீர்வாத வாழ்த்துக்கள் {name}!*\n\n"உன் களஞ்சியங்களிலும் நீ கையிடும் எல்லா வேலையிலும் கர்த்தர் உனக்கு ஆசீர்வாதம் கட்டளையிடுவார்." (உபா 28:8, நீதி 3:9-10)\n\nHearty Congratulations & Blessings from *{church_name}*! May the Lord establish the work of your hands and prosper your business.'
  },
  SPECIAL_DAY: {
    id: 'SPECIAL_DAY',
    label: 'Special Day',
    title: 'Special Occasion / சிறப்பு நாள் வாழ்த்து',
    icon: Gift,
    body: '✨ *சிறப்பு நாள் நல்வாழ்த்துக்கள் {name}!*\n\nஇந்த இனிய நாளில் கர்த்தருடைய கிருபையும் வழிநடத்துதலும் உங்கள் வாழ்வில் பெருகுவதாக! நன்றியோடு தேவனைத் துதிக்கிறோம்.\n\nWarm Congratulations & Prayers from *{church_name}* on this special milestone! May His grace shine brightly upon you.'
  }
};

const QUICK_CIRCULARS = [
  { id: 'sunday', label: 'Sunday Worship', text: 'Shalom! Join us this Sunday for Worship & Word at Grace Central Cathedral.' },
  { id: 'fasting', label: 'Fasting Prayer', text: 'Fasting & Intercession Prayer on Friday at 10:00 AM. Let us seek the Lord together!' },
  { id: 'urgent', label: 'Urgent Prayer', text: 'URGENT PRAYER ALERT: Please join our 24/7 Watchers in prayer today for immediate healing and divine intervention.' }
];

function getDaysUntilOccurrence(dateStr) {
  if (!dateStr) return null;
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return null;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let next = new Date(now.getFullYear(), parsed.getMonth(), parsed.getDate());
  if (next < today) {
    next = new Date(now.getFullYear() + 1, parsed.getMonth(), parsed.getDate());
  }
  const diffDays = Math.round((next - today) / 86400000);
  return diffDays >= 0 && diffDays <= 7 ? diffDays : null;
}

function formatWhatsAppPhone(rawPhone = '') {
  const digits = String(rawPhone || '').replace(/[^0-9]/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

function interpolateTemplate(body, name, churchName) {
  return String(body || '')
    .replace(/\{name\}/gi, name || 'Beloved')
    .replace(/\{church_name\}/gi, churchName || 'Grace Central Cathedral');
}

function flattenMembers(rawList = []) {
  const flat = [];
  rawList.forEach((item) => {
    if (item && item.headMember) {
      flat.push({
        id: String(item.headMember.memberId || item.familyId),
        family_id: item.familyId,
        name: item.headMember.name || item.familyName || 'Member',
        phone: item.headMember.phone || '',
        campus: item.campus || item.headMember.campus || '',
        household_role: item.headMember.roleInFamily || 'Head of Family',
        date_of_birth: item.headMember.dob || item.headMember.date_of_birth || '',
        wedding_anniversary: item.headMember.weddingAnniversary || item.headMember.wedding_anniversary || ''
      });
      (item.members || []).forEach((sub) => {
        flat.push({
          id: String(sub.memberId || sub.id),
          family_id: item.familyId,
          name: sub.name || 'Family Member',
          phone: sub.phone || item.headMember.phone || '',
          campus: item.campus || '',
          household_role: sub.roleInFamily || sub.household_role || '',
          date_of_birth: sub.dob || sub.date_of_birth || '',
          wedding_anniversary: sub.weddingAnniversary || sub.wedding_anniversary || ''
        });
      });
    } else if (item) {
      flat.push({
        id: String(item.id || item.memberId || ''),
        family_id: item.family_id || item.familyId || '',
        name: item.name || item.full_name || 'Member',
        phone: item.phone || item.mobile || '',
        campus: item.campus || '',
        household_role: item.household_role || item.roleInFamily || '',
        date_of_birth: item.date_of_birth || item.dob || '',
        wedding_anniversary: item.wedding_anniversary || item.weddingAnniversary || ''
      });
    }
  });
  return flat;
}

function resolveCoupleDisplayName(member, allMembers) {
  const baseName = member?.name || 'Beloved';
  if (!member?.family_id) return baseName;
  const spouse = allMembers.find(
    (m) =>
      m.family_id === member.family_id &&
      m.id !== member.id &&
      /spouse|wife|husband/i.test(m.household_role || '')
  );
  return spouse ? `${baseName} & ${spouse.name}` : baseName;
}

export default function BroadcastPage({ theme = {}, role = ROLES.MEMBER, selectedBranch = null }) {
  const { translateLabel } = useLanguage();
  const isAuthorized = BROADCAST_ALLOWED_ROLES.includes(role);
  const churchSettings = getCachedChurchSettings();
  const churchName = selectedBranch?.name || churchSettings?.church_name || 'Grace Central Cathedral';

  const [activeTab, setActiveTab] = useState('wishes'); // 'wishes' | 'circulars'
  const [targetAudience, setTargetAudience] = useState('All Congregation');
  const [broadcastMessage, setBroadcastMessage] = useState('');
  const [channel, setChannel] = useState('whatsapp');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [noticeInput, setNoticeInput] = useState(() => {
    try {
      return localStorage.getItem('graceos_custom_notice') || '';
    } catch {
      return '';
    }
  });
  const [noticeSavedToast, setNoticeSavedToast] = useState(false);

  // Special Wishes Studio state
  const [occasion, setOccasion] = useState('BIRTHDAY');
  const [templates, setTemplates] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(TEMPLATES_STORAGE_KEY) || 'null');
      return saved ? { ...DEFAULT_OCCASION_TEMPLATES, ...saved } : DEFAULT_OCCASION_TEMPLATES;
    } catch {
      return DEFAULT_OCCASION_TEMPLATES;
    }
  });
  const [editingTemplate, setEditingTemplate] = useState(false);
  const [templateDraft, setTemplateDraft] = useState('');

  const [rawMembers, setRawMembers] = useState(() => getCachedMembers() || []);
  const [memberSearch, setMemberSearch] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [wishPhone, setWishPhone] = useState('');
  const [wishMessage, setWishMessage] = useState(() =>
    interpolateTemplate(DEFAULT_OCCASION_TEMPLATES.BIRTHDAY.body, 'Beloved', churchName)
  );
  const [selectedWishKey, setSelectedWishKey] = useState('');

  // Guided Send All Queue
  const [sendQueue, setSendQueue] = useState([]);
  const [queueIndex, setQueueIndex] = useState(0);

  const currentYear = new Date().getFullYear();
  const wishesStorageKey = `grace_wishes_sent_${currentYear}`;
  const [sentWishes, setSentWishes] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(wishesStorageKey) || '{}');
    } catch {
      return {};
    }
  });

  useEffect(() => {
    let active = true;
    fetchAllMembers()
      .then((list) => {
        if (active && Array.isArray(list) && list.length > 0) {
          setRawMembers(list);
        }
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const allMembers = useMemo(() => flattenMembers(rawMembers), [rawMembers]);

  const upcomingCelebrations = useMemo(() => {
    const items = [];
    allMembers.forEach((m) => {
      if (occasion === 'BIRTHDAY') {
        const bDays = getDaysUntilOccurrence(m.date_of_birth);
        if (bDays !== null) {
          items.push({
            key: `${m.id || m.name}-BIRTHDAY`,
            member: m,
            displayName: m.name,
            occasion: 'BIRTHDAY',
            daysAway: bDays
          });
        }
      } else if (occasion === 'ANNIVERSARY') {
        const aDays = getDaysUntilOccurrence(m.wedding_anniversary);
        if (aDays !== null) {
          items.push({
            key: `${m.id || m.name}-ANNIVERSARY`,
            member: m,
            displayName: resolveCoupleDisplayName(m, allMembers),
            occasion: 'ANNIVERSARY',
            daysAway: aDays
          });
        }
      }
    });
    return items.sort((a, b) => a.daysAway - b.daysAway);
  }, [allMembers, occasion]);

  const todayCelebrations = useMemo(
    () => upcomingCelebrations.filter((item) => item.daysAway === 0),
    [upcomingCelebrations]
  );

  const searchedMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return [];
    return allMembers
      .filter((m) => m.name.toLowerCase().includes(q) || String(m.phone || '').includes(q))
      .slice(0, 8);
  }, [allMembers, memberSearch]);

  if (!isAuthorized) {
    return (
      <GlassCard className="p-6 text-center space-y-2" theme={theme}>
        <ShieldAlert size={28} className="mx-auto text-amber-400" />
        <h3 className="text-sm font-black text-white">Leadership Broadcast Access Only</h3>
        <p className="text-xs text-slate-400">
          Pastors, Admin Staff, and Area / Fellowship Leaders can send congregation broadcasts and Special Wishes.
        </p>
      </GlassCard>
    );
  }

  const activeTemplate = templates[occasion] || DEFAULT_OCCASION_TEMPLATES.BIRTHDAY;

  const handleSelectOccasion = (occId) => {
    setOccasion(occId);
    setEditingTemplate(false);
    const tpl = templates[occId] || DEFAULT_OCCASION_TEMPLATES[occId];
    const targetName = recipientName.trim() || 'Beloved';
    setWishMessage(interpolateTemplate(tpl.body, targetName, churchName));
  };

  const handleSaveTemplate = () => {
    if (!templateDraft.trim()) return;
    const updated = {
      ...templates,
      [occasion]: { ...activeTemplate, body: templateDraft.trim() }
    };
    setTemplates(updated);
    try {
      localStorage.setItem(TEMPLATES_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // ignore
    }
    setWishMessage(interpolateTemplate(templateDraft.trim(), recipientName.trim() || 'Beloved', churchName));
    setEditingTemplate(false);
  };

  const handlePickRecipient = (member, customDisplayName = '', wishKey = '') => {
    const finalName =
      customDisplayName ||
      (occasion === 'ANNIVERSARY' ? resolveCoupleDisplayName(member, allMembers) : member.name);
    setRecipientName(finalName);
    setWishPhone(member.phone || '');
    setSelectedWishKey(wishKey || `${member.id || finalName}-${occasion}`);
    setWishMessage(interpolateTemplate(activeTemplate.body, finalName, churchName));
    setMemberSearch('');
  };

  const markWishSent = (wishKey) => {
    if (!wishKey) return;
    const next = { ...sentWishes, [wishKey]: new Date().toISOString() };
    setSentWishes(next);
    try {
      localStorage.setItem(wishesStorageKey, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const dispatchWhatsAppWish = (phone, msg, wishKey) => {
    const cleanPhone = formatWhatsAppPhone(phone);
    const url = cleanPhone
      ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`
      : `https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
    if (wishKey) markWishSent(wishKey);
  };

  const handleStartSendAllQueue = () => {
    if (todayCelebrations.length === 0) return;
    setSendQueue(todayCelebrations);
    setQueueIndex(0);
    const first = todayCelebrations[0];
    const msg = interpolateTemplate(activeTemplate.body, first.displayName, churchName);
    dispatchWhatsAppWish(first.member.phone, msg, first.key);
  };

  const handleSendNextInQueue = () => {
    const nextIdx = queueIndex + 1;
    if (nextIdx >= sendQueue.length) {
      setSendQueue([]);
      setQueueIndex(0);
      return;
    }
    setQueueIndex(nextIdx);
    const item = sendQueue[nextIdx];
    const msg = interpolateTemplate(activeTemplate.body, item.displayName, churchName);
    dispatchWhatsAppWish(item.member.phone, msg, item.key);
  };

  const handleSendCircular = (e) => {
    e.preventDefault();
    if (!broadcastMessage.trim()) return;
    if (channel === 'whatsapp') {
      const cleanPhone = formatWhatsAppPhone(recipientPhone);
      const waUrl = cleanPhone
        ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(broadcastMessage)}`
        : `https://api.whatsapp.com/send?text=${encodeURIComponent(broadcastMessage)}`;
      window.open(waUrl, '_blank', 'noopener,noreferrer');
    } else {
      alert(`Priority SMS queued for ${targetAudience}!`);
    }
    setBroadcastMessage('');
  };

  const handlePublishNoticeTicker = (e) => {
    e.preventDefault();
    try {
      if (noticeInput.trim()) {
        localStorage.setItem('graceos_custom_notice', noticeInput.trim());
      } else {
        localStorage.removeItem('graceos_custom_notice');
      }
      window.dispatchEvent(new Event('grace_notice_updated'));
      setNoticeSavedToast(true);
      setTimeout(() => setNoticeSavedToast(false), 2500);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-3 animate-in fade-in duration-300">
      <div className="px-1">
        <h2 className="text-base font-extrabold tracking-tight flex items-center gap-1.5 text-white">
          <Megaphone size={18} style={{ color: theme?.accent || '#06b6d4' }} />
          <span>{translateLabel('Broadcast & Smart Special Wishes')}</span>
        </h2>
        <span className="text-[11px] text-slate-400 font-semibold">
          Bilingual WhatsApp Studio, Group Circulars &amp; Guided Celebration Queue
        </span>
      </div>

      {/* Dual-Tab Switcher */}
      <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-black/30 border border-white/10">
        <button
          type="button"
          onClick={() => setActiveTab('wishes')}
          className={`py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer ${
            activeTab === 'wishes' ? 'bg-cyan-500 text-slate-950 shadow-sm' : 'text-slate-300 hover:text-white'
          }`}
        >
          <Sparkles size={13} /> Special Wishes ({upcomingCelebrations.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('circulars')}
          className={`py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer ${
            activeTab === 'circulars' ? 'bg-cyan-500 text-slate-950 shadow-sm' : 'text-slate-300 hover:text-white'
          }`}
        >
          <Radio size={13} /> Circulars &amp; Notices
        </button>
      </div>

      {activeTab === 'wishes' && (
        <div className="space-y-3">
          {/* 1. Occasion Pill Bar */}
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {Object.values(DEFAULT_OCCASION_TEMPLATES).map((occ) => {
              const Icon = occ.icon;
              const active = occasion === occ.id;
              return (
                <button
                  key={occ.id}
                  type="button"
                  onClick={() => handleSelectOccasion(occ.id)}
                  className={`shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-[11px] font-bold cursor-pointer active:scale-95 transition ${
                    active
                      ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                      : 'bg-white/5 text-slate-200 border-white/10 hover:bg-white/10'
                  }`}
                >
                  <Icon size={12} />
                  <span>{occ.label}</span>
                </button>
              );
            })}
          </div>

          {/* 2. Guided Send All Today Queue Banner */}
          {todayCelebrations.length > 0 && (
            <GlassCard className="p-3 border-emerald-500/35 space-y-2" theme={theme}>
              {sendQueue.length === 0 ? (
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-black uppercase text-emerald-300 block">
                      Today&apos;s {activeTemplate.label} Roster ({todayCelebrations.length})
                    </span>
                    <span className="text-[11px] text-slate-300">
                      Send guided WhatsApp wishes one by one
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleStartSendAllQueue}
                    className="shrink-0 px-3 py-2 rounded-xl bg-emerald-400 text-slate-950 font-black text-xs flex items-center gap-1 cursor-pointer active:scale-95"
                  >
                    <Play size={12} /> Send All Today ({todayCelebrations.length})
                  </button>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[10px] font-black uppercase text-emerald-300 block">
                      Queue Active ({queueIndex + 1}/{sendQueue.length} Sent)
                    </span>
                    <span className="text-xs font-bold text-white truncate block">
                      {queueIndex + 1 < sendQueue.length
                        ? `Up next: ${sendQueue[queueIndex + 1].displayName}`
                        : 'All today’s wishes dispatched!'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleSendNextInQueue}
                    className="shrink-0 px-3 py-2 rounded-xl bg-cyan-400 text-slate-950 font-black text-xs flex items-center gap-1 cursor-pointer active:scale-95"
                  >
                    <SkipForward size={12} />
                    <span>
                      {queueIndex + 1 < sendQueue.length
                        ? `Send Next (#${queueIndex + 2}: ${sendQueue[queueIndex + 1].displayName.split(' ')[0]})`
                        : 'Finish Queue'}
                    </span>
                  </button>
                </div>
              )}
            </GlassCard>
          )}

          {/* 3. Auto Celebration Cards (Birthdays / Anniversaries) */}
          {upcomingCelebrations.length > 0 && (
            <div className="space-y-2">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 px-1 block">
                Upcoming 7-Day {activeTemplate.label} Roster
              </span>
              {upcomingCelebrations.map((item) => {
                const isSent = Boolean(sentWishes[item.key]);
                return (
                  <GlassCard key={item.key} className="p-3 flex items-center justify-between gap-2" theme={theme}>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h4 className="text-xs font-extrabold text-white truncate">{item.displayName}</h4>
                        {isSent && (
                          <span className="px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[9px] font-black flex items-center gap-0.5 shrink-0">
                            <CheckCircle2 size={9} /> Sent
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] text-slate-400 font-mono">
                        {item.daysAway === 0 ? 'Today!' : `In ${item.daysAway}d`} &bull; {item.member.phone || 'No phone'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handlePickRecipient(item.member, item.displayName, item.key)}
                      className="shrink-0 px-2.5 py-1.5 rounded-xl bg-cyan-500/20 border border-cyan-400/35 text-cyan-200 text-[10px] font-black cursor-pointer active:scale-95"
                    >
                      Select &amp; Wish
                    </button>
                  </GlassCard>
                );
              })}
            </div>
          )}

          {/* 4. Smart Recipient Selector + Live Wish Studio */}
          <GlassCard className="p-4 space-y-3" theme={theme}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-black text-cyan-300 uppercase tracking-wider">
                {activeTemplate.title}
              </span>
              <button
                type="button"
                onClick={() => {
                  setTemplateDraft(activeTemplate.body);
                  setEditingTemplate((v) => !v);
                }}
                className="text-[10px] font-bold text-amber-300 flex items-center gap-1 cursor-pointer"
              >
                <Edit3 size={11} /> {editingTemplate ? 'Cancel' : 'Edit Default Template'}
              </button>
            </div>

            {editingTemplate ? (
              <div className="p-3 rounded-2xl bg-black/40 border border-amber-400/30 space-y-2">
                <span className="text-[10px] text-amber-200 block">
                  Use <code>{'{name}'}</code> and <code>{'{church_name}'}</code> placeholders:
                </span>
                <textarea
                  rows={4}
                  value={templateDraft}
                  onChange={(e) => setTemplateDraft(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/15 text-xs text-white resize-none"
                />
                <button
                  type="button"
                  onClick={handleSaveTemplate}
                  className="w-full py-2 rounded-xl bg-amber-400 text-slate-950 font-black text-xs cursor-pointer"
                >
                  Save Default Template
                </button>
              </div>
            ) : (
              <>
                {/* Search Any Church Member */}
                <div className="relative">
                  <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={memberSearch}
                    onChange={(e) => setMemberSearch(e.target.value)}
                    placeholder="Search any church member to auto-fill..."
                    className="w-full pl-8 pr-3 py-2 rounded-xl border border-white/10 bg-black/30 text-xs text-white focus:outline-none focus:border-cyan-400"
                  />
                  {searchedMembers.length > 0 && (
                    <div className="mt-1 rounded-xl bg-[#0d121d] border border-white/15 max-h-40 overflow-y-auto no-scrollbar divide-y divide-white/5">
                      {searchedMembers.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => handlePickRecipient(m)}
                          className="w-full px-3 py-2 text-left hover:bg-white/10 flex items-center justify-between text-xs cursor-pointer"
                        >
                          <span className="font-bold text-white truncate">{m.name}</span>
                          <span className="text-[10px] font-mono text-slate-400">{m.phone}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Quick Manual Entry Fields */}
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={recipientName}
                    onChange={(e) => {
                      const nextName = e.target.value;
                      setRecipientName(nextName);
                      setWishMessage(interpolateTemplate(activeTemplate.body, nextName || 'Beloved', churchName));
                    }}
                    placeholder="Recipient Name"
                    className="w-full px-3 py-2 rounded-xl border border-white/10 bg-white/5 text-xs text-white focus:outline-none"
                  />
                  <input
                    type="tel"
                    value={wishPhone}
                    onChange={(e) => setWishPhone(e.target.value)}
                    placeholder="Mobile (+91 / 10-digit)"
                    className="w-full px-3 py-2 rounded-xl border border-white/10 bg-white/5 text-xs font-mono text-white focus:outline-none"
                  />
                </div>

                {/* Editable Live Preview */}
                <textarea
                  rows={5}
                  value={wishMessage}
                  onChange={(e) => setWishMessage(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-white/10 bg-black/30 text-xs text-white resize-none leading-relaxed focus:outline-none focus:border-cyan-400"
                />

                <button
                  type="button"
                  onClick={() => dispatchWhatsAppWish(wishPhone, wishMessage, selectedWishKey)}
                  className="w-full py-2.5 rounded-2xl bg-emerald-400 hover:brightness-105 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 shadow-md active:scale-95 transition cursor-pointer"
                >
                  <MessageSquare size={14} />
                  <span>Send WhatsApp Wish {recipientName ? `to ${recipientName}` : ''}</span>
                </button>
              </>
            )}
          </GlassCard>
        </div>
      )}

      {activeTab === 'circulars' && (
        <>
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {QUICK_CIRCULARS.map(tpl => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => setBroadcastMessage(tpl.text)}
                className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-bold text-slate-200 cursor-pointer active:scale-95 transition"
              >
                <Sparkles size={12} className="text-cyan-400" />
                <span>{tpl.label}</span>
              </button>
            ))}
          </div>

          <GlassCard className="p-4 space-y-3" theme={theme}>
            <form onSubmit={handleSendCircular} className="space-y-3">
              <div>
                <label className="text-[10px] font-bold block mb-1 text-slate-400 uppercase tracking-wider">Target Audience</label>
                <select
                  value={targetAudience}
                  onChange={(e) => setTargetAudience(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-white/10 bg-slate-900 text-xs font-bold text-white focus:outline-none cursor-pointer"
                >
                  <option value="All Congregation">All Congregation</option>
                  <option value="Family Heads Only">Family Heads</option>
                  <option value="Worship Choir">Worship &amp; Music Team</option>
                  <option value="Youth Fellowship">Youth Members</option>
                </select>
              </div>

              <div>
                <label className="text-[10px] font-bold block mb-1 text-slate-400 uppercase tracking-wider">Delivery Channel</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setChannel('whatsapp')}
                    className={`py-2 rounded-xl border text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                      channel === 'whatsapp' ? 'bg-emerald-500 text-slate-950 border-emerald-400 shadow-xs' : 'border-white/10 text-slate-300'
                    }`}
                  >
                    <MessageSquare size={14} /> WhatsApp
                  </button>
                  <button
                    type="button"
                    onClick={() => setChannel('sms')}
                    className={`py-2 rounded-xl border text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                      channel === 'sms' ? 'bg-sky-500 text-slate-950 border-sky-400 shadow-xs' : 'border-white/10 text-slate-300'
                    }`}
                  >
                    <Send size={14} /> Priority SMS
                  </button>
                </div>
              </div>

              {channel === 'whatsapp' && (
                <div>
                  <label className="text-[10px] font-bold block mb-1 text-slate-400 uppercase tracking-wider">
                    Direct Mobile (Optional, with country code)
                  </label>
                  <input
                    type="tel"
                    value={recipientPhone}
                    onChange={(e) => setRecipientPhone(e.target.value)}
                    placeholder="e.g. 919876543210 (leave empty to choose contact)"
                    className="w-full px-3 py-2 rounded-xl border border-white/10 bg-white/5 text-xs text-white focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label className="text-[10px] font-bold block mb-1 text-slate-400 uppercase tracking-wider">Message / Circular</label>
                <textarea
                  rows={3}
                  placeholder="Tap a template above or compose your announcement..."
                  value={broadcastMessage}
                  onChange={(e) => setBroadcastMessage(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-white/10 bg-white/5 text-xs text-white focus:outline-none resize-none font-medium"
                  required
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 rounded-2xl text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 shadow-md active:scale-95 transition cursor-pointer"
                style={{ background: theme?.accent || '#06b6d4' }}
              >
                <Send size={14} />
                <span>{channel === 'whatsapp' ? 'Send Individual WhatsApp' : 'Send Priority SMS Bulletin'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const text = broadcastMessage.trim() || `Shalom! Church announcement from ${churchName}.`;
                  window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
                }}
                className="w-full py-2.5 rounded-2xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/35 text-emerald-300 font-black text-xs flex items-center justify-center gap-1.5 active:scale-95 transition cursor-pointer"
              >
                <MessageSquare size={14} />
                <span>Send to Church WhatsApp Group</span>
              </button>
            </form>
          </GlassCard>

          {/* Top Header NOTICE Ticker Publisher */}
          <GlassCard className="p-4 space-y-2.5" theme={theme}>
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-black text-cyan-400 uppercase tracking-wider">
                Header NOTICE Ticker Sync
              </span>
              {noticeSavedToast && (
                <span className="text-[10px] font-bold text-emerald-400 flex items-center gap-1">
                  <CheckCircle2 size={11} /> Live on Header!
                </span>
              )}
            </div>
            <form onSubmit={handlePublishNoticeTicker} className="space-y-2">
              <input
                type="text"
                value={noticeInput}
                onChange={(e) => setNoticeInput(e.target.value)}
                placeholder="Enter marquee notice (leave empty to reset default)..."
                className="w-full px-3 py-2 rounded-xl border border-white/10 bg-white/5 text-xs text-white focus:outline-none"
              />
              <button
                type="submit"
                className="w-full py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold text-white cursor-pointer active:scale-95 transition"
              >
                Update Top NOTICE Bar
              </button>
            </form>
          </GlassCard>
        </>
      )}
    </div>
  );
}
