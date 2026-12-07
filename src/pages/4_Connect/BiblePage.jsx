// src/pages/4_Connect/BiblePage.jsx
import { useState, useEffect } from 'react';
import {
  BookOpen, Search, CalendarCheck, ChevronLeft, ChevronRight,
  Sparkles, MessageSquare, CheckCircle2, Globe
} from 'lucide-react';
import GlassCard from '../../components/common/GlassCard';
import {
  BIBLE_BOOKS,
  getDailyMorningVerse,
  getDayOfYear,
  getReadingPlanDay,
  resolveBollsSlugForLanguage
} from '../../utils/bibleData';
import { useLanguage } from '../../context/LanguageContext';

const BIBLE_MODES = [
  { id: 'SELECTED', label: 'Selected Language' },
  { id: 'KJV', label: 'English (KJV)' },
  { id: 'BOTH', label: 'Bilingual + KJV' }
];

const PLAN_STORAGE_KEY = 'graceos_bible_plan_done';

const WLDEH_FALLBACK_SLUGS = {
  KJV: 'en-kjv',
  RV1960: 'es-rvr1960'
};

function cleanVerseText(raw = '') {
  return String(raw)
    // Remove Strong's concordance tags and enclosed digits (e.g., <S>7225</S>, <sup>...</sup>)
    .replace(/<S>\s*\d+\s*<\/S>/gi, '')
    .replace(/<sup>.*?<\/sup>/gi, '')
    // Remove any remaining HTML tags
    .replace(/<[^>]+>/g, ' ')
    // Decode common HTML entities
    .replace(/&nbsp;/gi, ' ')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&amp;/gi, '&')
    // Clean up extra spaces before punctuation and collapse whitespace
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

async function fetchFromBolls(translation, bookId, chapter) {
  const res = await fetch(`https://bolls.life/get-text/${translation}/${bookId}/${chapter}/`);
  if (!res.ok) throw new Error(`Bolls HTTP ${res.status}`);
  const data = await res.json();
  return Array.isArray(data) && data.length > 0 ? data : [];
}

async function fetchFromWldeh(translation, bookId, chapter) {
  const wldehSlug = WLDEH_FALLBACK_SLUGS[translation];
  const bookObj = BIBLE_BOOKS.find((b) => b.id === Number(bookId));
  if (!wldehSlug || !bookObj) return [];
  const bookSlug = bookObj.name.toLowerCase().replace(/\s+/g, '');
  const res = await fetch(
    `https://cdn.jsdelivr.net/gh/wldeh/bible-api/bibles/${wldehSlug}/books/${bookSlug}/chapters/${chapter}.json`
  );
  if (!res.ok) return [];
  const json = await res.json();
  const rows = Array.isArray(json?.data) ? json.data : [];
  return rows.map((r) => ({ verse: Number(r.verse), text: r.text }));
}

async function fetchChapterWithCache(translation, bookId, chapter) {
  const cacheKey = `graceos_bible_cache_${translation}_${bookId}_${chapter}`;
  try {
    const cached = localStorage.getItem(cacheKey);
    if (cached) {
      const parsed = JSON.parse(cached);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore cache read errors
  }

  let data;
  try {
    data = await fetchFromBolls(translation, bookId, chapter);
  } catch {
    data = [];
  }

  // Secondary Tamil fallback on Bolls (TAMOVR) or wldeh/bible-api for English/Spanish
  if (data.length === 0 && translation === 'TBSI') {
    try {
      data = await fetchFromBolls('TAMOVR', bookId, chapter);
    } catch {
      data = [];
    }
  }

  if (data.length === 0) {
    try {
      data = await fetchFromWldeh(translation, bookId, chapter);
    } catch {
      data = [];
    }
  }

  if (data.length > 0) {
    try {
      localStorage.setItem(cacheKey, JSON.stringify(data));
    } catch {
      // ignore storage quota errors
    }
    return data;
  }

  throw new Error('Unable to load chapter offline. Connect once to cache.');
}

export default function BiblePage({ theme = {} }) {
  const { currentLang, translateLabel, allLanguages } = useLanguage();
  const [activeTab, setActiveTab] = useState('reader'); // 'reader' | 'plan' | 'concordance'
  const [bibleMode, setBibleMode] = useState('SELECTED'); // 'SELECTED' | 'KJV' | 'BOTH'
  const [resolvedSlug, setResolvedSlug] = useState(currentLang === 'ta' ? 'TBSI' : 'KJV');
  const [bookId, setBookId] = useState(43); // John
  const [chapter, setChapter] = useState(3);
  const [versesPrimary, setVersesPrimary] = useState([]);
  const [versesSecondary, setVersesSecondary] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');

  // Reading Plan state
  const [planDay, setPlanDay] = useState(getDayOfYear);
  const [completedPortions, setCompletedPortions] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(PLAN_STORAGE_KEY) || '{}');
    } catch {
      return {};
    }
  });

  // Concordance Search state
  const [searchTerm, setSearchTerm] = useState('');
  const [searchLang, setSearchLang] = useState('TBSI');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);

  const selectedBook = BIBLE_BOOKS.find((b) => b.id === Number(bookId)) || BIBLE_BOOKS[0];
  const morningVerse = getDailyMorningVerse();
  const planToday = getReadingPlanDay(planDay);
  const activeLangMeta = allLanguages?.find((l) => l.code === currentLang);

  useEffect(() => {
    let active = true;
    resolveBollsSlugForLanguage(currentLang)
      .then((slug) => {
        if (active && slug) {
          setResolvedSlug(slug);
          setSearchLang(slug);
        }
      })
      .catch(() => {});
    return () => { active = false; };
  }, [currentLang]);

  useEffect(() => {
    if (activeTab !== 'reader') return undefined;
    let active = true;

    const load = async () => {
      setLoading(true);
      setLoadError('');
      try {
        if (bibleMode === 'BOTH') {
          const [pri, en] = await Promise.all([
            fetchChapterWithCache(resolvedSlug, bookId, chapter),
            fetchChapterWithCache('KJV', bookId, chapter)
          ]);
          if (!active) return;
          setVersesPrimary(pri);
          setVersesSecondary(resolvedSlug === 'KJV' ? [] : en);
        } else {
          const targetSlug = bibleMode === 'KJV' ? 'KJV' : resolvedSlug;
          const rows = await fetchChapterWithCache(targetSlug, bookId, chapter);
          if (!active) return;
          setVersesPrimary(rows);
          setVersesSecondary([]);
        }
      } catch (err) {
        if (active) {
          setLoadError(err.message || 'Connect to internet once to cache this chapter offline.');
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    Promise.resolve().then(load);
    return () => { active = false; };
  }, [activeTab, bibleMode, resolvedSlug, bookId, chapter]);

  const handleTogglePortion = (key) => {
    const next = { ...completedPortions, [key]: !completedPortions[key] };
    setCompletedPortions(next);
    try {
      localStorage.setItem(PLAN_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handleJumpTo = (bId, chap) => {
    setBookId(Number(bId));
    setChapter(Number(chap));
    setActiveTab('reader');
  };

  const handleSearchConcordance = async (e) => {
    e.preventDefault();
    const q = searchTerm.trim();
    if (!q) return;
    setSearching(true);
    try {
      const res = await fetch(`https://bolls.life/v2/find/${searchLang}?search=${encodeURIComponent(q)}&limit=30`);
      if (res.ok) {
        const json = await res.json();
        const rows = Array.isArray(json?.results) ? json.results : Array.isArray(json) ? json : [];
        setSearchResults(rows);
        setSearching(false);
        return;
      }
    } catch {
      // fallback to local cached chapters search
    }

    // Local offline fallback across cached chapters
    const localHits = [];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(`graceos_bible_cache_${searchLang}_`)) {
          const parts = k.split('_');
          const bId = Number(parts[4]);
          const ch = Number(parts[5]);
          const rows = JSON.parse(localStorage.getItem(k) || '[]');
          rows.forEach((v) => {
            if (cleanVerseText(v.text).toLowerCase().includes(q.toLowerCase())) {
              localHits.push({ book: bId, chapter: ch, verse: v.verse, text: v.text });
            }
          });
        }
      }
    } catch {
      // ignore
    }
    setSearchResults(localHits.slice(0, 30));
    setSearching(false);
  };

  return (
    <div className="space-y-3 animate-in fade-in duration-300">
      {/* Header */}
      <div className="px-1 flex items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-extrabold tracking-tight flex items-center gap-1.5 text-white">
            <BookOpen size={18} style={{ color: theme?.accent || '#06b6d4' }} />
            <span>{translateLabel('Holy Bible Study (66 Books)')}</span>
          </h2>
          <span className="text-[11px] text-slate-400 font-semibold">
            {activeLangMeta?.nativeName || 'English'} ({resolvedSlug}) &bull; Offline Vault Cached
          </span>
        </div>
      </div>

      {/* Daily Morning Promise Verse Card */}
      <GlassCard className="p-3.5 space-y-2 border-amber-500/25" theme={theme}>
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-black uppercase tracking-wider text-amber-300 flex items-center gap-1">
            <Sparkles size={11} /> Daily Morning Promise ({morningVerse.ref})
          </span>
          <button
            type="button"
            onClick={() => {
              const msg = `🌅 *Daily Morning Promise (${morningVerse.ref})*\n\n"${morningVerse.ta}"\n\n"${morningVerse.en}"\n\n— Grace Central Cathedral`;
              window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
            }}
            className="px-2 py-1 rounded-xl bg-emerald-500/20 border border-emerald-400/35 text-emerald-300 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
          >
            <MessageSquare size={10} /> Share
          </button>
        </div>
        <p className="text-xs font-bold text-amber-100 leading-relaxed">{morningVerse.ta}</p>
        <p className="text-[11px] text-slate-300 italic">{morningVerse.en}</p>
      </GlassCard>

      {/* 3 Study Tabs: Reader | Reading Plan | Concordance */}
      <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-[#10141e]/90 border border-white/10">
        <button
          type="button"
          onClick={() => setActiveTab('reader')}
          className={`py-2 rounded-xl text-[11px] font-extrabold flex items-center justify-center gap-1 cursor-pointer ${
            activeTab === 'reader' ? 'bg-cyan-400 text-slate-950' : 'text-slate-300'
          }`}
        >
          <BookOpen size={12} /> {translateLabel('Reader')}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('plan')}
          className={`py-2 rounded-xl text-[11px] font-extrabold flex items-center justify-center gap-1 cursor-pointer ${
            activeTab === 'plan' ? 'bg-emerald-400 text-slate-950' : 'text-slate-300'
          }`}
        >
          <CalendarCheck size={12} /> {translateLabel('Reading Plan')}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('concordance')}
          className={`py-2 rounded-xl text-[11px] font-extrabold flex items-center justify-center gap-1 cursor-pointer ${
            activeTab === 'concordance' ? 'bg-amber-400 text-slate-950' : 'text-slate-300'
          }`}
        >
          <Search size={12} /> {translateLabel('Concordance')}
        </button>
      </div>

      {/* TAB 1: 66-BOOK READER */}
      {activeTab === 'reader' && (
        <div className="space-y-3">
          {/* Translation Mode Pills */}
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {BIBLE_MODES.map((tr) => (
              <button
                key={tr.id}
                type="button"
                onClick={() => setBibleMode(tr.id)}
                className={`shrink-0 px-2.5 py-1 rounded-full text-[10px] font-bold border flex items-center gap-1 cursor-pointer ${
                  bibleMode === tr.id
                    ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                    : 'bg-white/5 text-slate-300 border-white/10'
                }`}
              >
                <Globe size={10} /> {tr.id === 'SELECTED' ? (activeLangMeta?.nativeName || 'Selected') : tr.label}
              </button>
            ))}
          </div>

          {/* Book + Chapter Controls */}
          <div className="grid grid-cols-12 gap-2">
            <select
              value={bookId}
              onChange={(e) => {
                setBookId(Number(e.target.value));
                setChapter(1);
              }}
              className="col-span-7 px-3 py-2 rounded-xl bg-slate-900 border border-white/15 text-xs font-bold text-white"
            >
              <optgroup label={`${translateLabel('Old Testament')} (OT)`}>
                {BIBLE_BOOKS.filter((b) => b.testament === 'OT').map((b) => (
                  <option key={b.id} value={b.id}>{b.tamil} ({b.name})</option>
                ))}
              </optgroup>
              <optgroup label={`${translateLabel('New Testament')} (NT)`}>
                {BIBLE_BOOKS.filter((b) => b.testament === 'NT').map((b) => (
                  <option key={b.id} value={b.id}>{b.tamil} ({b.name})</option>
                ))}
              </optgroup>
            </select>

            <div className="col-span-5 flex items-center gap-1">
              <button
                type="button"
                disabled={chapter <= 1}
                onClick={() => setChapter((c) => Math.max(1, c - 1))}
                className="p-2 rounded-xl bg-white/10 text-white disabled:opacity-35 cursor-pointer"
                aria-label="Previous chapter"
              >
                <ChevronLeft size={14} />
              </button>
              <select
                value={chapter}
                onChange={(e) => setChapter(Number(e.target.value))}
                className="flex-1 px-2 py-2 rounded-xl bg-slate-900 border border-white/15 text-xs font-mono font-bold text-white text-center"
              >
                {Array.from({ length: selectedBook.chapters }, (_, i) => i + 1).map((c) => (
                  <option key={c} value={c}>Ch {c}</option>
                ))}
              </select>
              <button
                type="button"
                disabled={chapter >= selectedBook.chapters}
                onClick={() => setChapter((c) => Math.min(selectedBook.chapters, c + 1))}
                className="p-2 rounded-xl bg-white/10 text-white disabled:opacity-35 cursor-pointer"
                aria-label="Next chapter"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          </div>

          <GlassCard className="p-4 space-y-3" theme={theme}>
            <div className="border-b border-white/10 pb-2 flex items-center justify-between">
              <span className="text-xs font-black text-cyan-300">
                {selectedBook.tamil} {chapter} &bull; {selectedBook.name} {chapter}
              </span>
              <span className="text-[10px] font-mono text-slate-400">
                {versesPrimary.length} verses
              </span>
            </div>

            {loading ? (
              <p className="text-xs text-slate-400 py-6 text-center">Loading scripture...</p>
            ) : loadError ? (
              <p className="text-xs text-amber-300 py-4 text-center">{loadError}</p>
            ) : (
              <div className="space-y-3 max-h-[52vh] overflow-y-auto no-scrollbar pr-1">
                {versesPrimary.map((v, idx) => {
                  const sec = versesSecondary[idx];
                  return (
                    <div key={v.verse || idx} className="space-y-1 border-b border-white/5 pb-2.5 last:border-0">
                      <p className="text-[13px] leading-relaxed text-white">
                        <span className="text-[10px] font-mono font-black text-amber-400 mr-1.5">{v.verse}</span>
                        {cleanVerseText(v.text)}
                      </p>
                      {sec && (
                        <p className="text-[11px] leading-relaxed text-slate-300 pl-4 italic">
                          {cleanVerseText(sec.text)}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </GlassCard>
        </div>
      )}

      {/* TAB 2: 365-DAY READING PLAN */}
      {activeTab === 'plan' && (
        <GlassCard className="p-4 space-y-3" theme={theme}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-black text-emerald-300">
              365-Day Reading Schedule (அட்டவணை)
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setPlanDay((d) => Math.max(1, d - 1))}
                className="p-1 rounded-lg bg-white/10 cursor-pointer"
              >
                <ChevronLeft size={13} />
              </button>
              <span className="text-xs font-mono font-bold px-2">Day {planDay}/365</span>
              <button
                type="button"
                onClick={() => setPlanDay((d) => Math.min(365, d + 1))}
                className="p-1 rounded-lg bg-white/10 cursor-pointer"
              >
                <ChevronRight size={13} />
              </button>
            </div>
          </div>

          <div className="space-y-2">
            {[
              { id: 'ot', label: 'Old Testament', item: planToday.ot },
              { id: 'nt', label: 'New Testament', item: planToday.nt },
              { id: 'ps', label: 'Psalms', item: planToday.psalm },
              { id: 'pr', label: 'Proverbs', item: planToday.proverb }
            ].map((p) => {
              const key = `d${planDay}_${p.id}`;
              const done = Boolean(completedPortions[key]);
              return (
                <div
                  key={key}
                  className="p-3 rounded-2xl bg-white/[0.04] border border-white/10 flex items-center justify-between gap-2"
                >
                  <button
                    type="button"
                    onClick={() => handleJumpTo(p.item.bookId, p.item.chapter)}
                    className="text-left min-w-0 flex-1 cursor-pointer"
                  >
                    <span className="text-[9px] uppercase font-bold text-cyan-400 block">{p.label}</span>
                    <span className={`text-xs font-extrabold block truncate ${done ? 'line-through opacity-50' : 'text-white'}`}>
                      {p.item.tamil} {p.item.chapter} ({p.item.bookName} {p.item.chapter})
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTogglePortion(key)}
                    className={`p-2 rounded-xl border cursor-pointer ${
                      done
                        ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
                        : 'bg-white/5 border-white/10 text-slate-400'
                    }`}
                  >
                    <CheckCircle2 size={15} />
                  </button>
                </div>
              );
            })}
          </div>
        </GlassCard>
      )}

      {/* TAB 3: FREE WORD CONCORDANCE */}
      {activeTab === 'concordance' && (
        <div className="space-y-3">
          <GlassCard className="p-3.5" theme={theme}>
            <form onSubmit={handleSearchConcordance} className="space-y-2">
              <div className="flex gap-1.5">
                <select
                  value={searchLang}
                  onChange={(e) => setSearchLang(e.target.value)}
                  className="px-2.5 py-2 rounded-xl bg-slate-900 border border-white/15 text-xs font-bold text-white"
                >
                  <option value="TBSI">தமிழ்</option>
                  <option value="KJV">English (KJV)</option>
                  <option value="HIOV">हिन्दी</option>
                  <option value="RV1960">Español</option>
                </select>
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search word (e.g. Faith, Grace, அன்பு)..."
                  className="flex-1 px-3 py-2 rounded-xl bg-black/30 border border-white/15 text-xs text-white focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={searching}
                  className="px-3 py-2 rounded-xl bg-amber-400 text-slate-950 font-black text-xs cursor-pointer"
                >
                  {searching ? '...' : 'Find'}
                </button>
              </div>
            </form>
          </GlassCard>

          <div className="space-y-2">
            {searchResults.map((hit, idx) => {
              const bk = BIBLE_BOOKS.find((b) => b.id === Number(hit.book));
              return (
                <GlassCard
                  key={`${hit.book}-${hit.chapter}-${hit.verse}-${idx}`}
                  className="p-3 cursor-pointer"
                  theme={theme}
                >
                  <button
                    type="button"
                    onClick={() => handleJumpTo(hit.book, hit.chapter)}
                    className="w-full text-left space-y-1 cursor-pointer"
                  >
                    <span className="text-[10px] font-mono font-black text-cyan-300 block">
                      {bk ? `${bk.tamil} (${bk.name})` : `Book ${hit.book}`} {hit.chapter}:{hit.verse}
                    </span>
                    <p className="text-xs text-slate-200 leading-relaxed">
                      {cleanVerseText(hit.text)}
                    </p>
                  </button>
                </GlassCard>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
