// src/utils/bibleData.js

export const BIBLE_BOOKS = [
  // Old Testament (1-39)
  { id: 1, name: 'Genesis', tamil: 'ஆதியாகமம்', chapters: 50, testament: 'OT' },
  { id: 2, name: 'Exodus', tamil: 'யாத்திராகமம்', chapters: 40, testament: 'OT' },
  { id: 3, name: 'Leviticus', tamil: 'லேவியராகமம்', chapters: 27, testament: 'OT' },
  { id: 4, name: 'Numbers', tamil: 'எண்ணாகமம்', chapters: 36, testament: 'OT' },
  { id: 5, name: 'Deuteronomy', tamil: 'உபாகமம்', chapters: 34, testament: 'OT' },
  { id: 6, name: 'Joshua', tamil: 'யோசுவா', chapters: 24, testament: 'OT' },
  { id: 7, name: 'Judges', tamil: 'நியாயாதிபதிகள்', chapters: 21, testament: 'OT' },
  { id: 8, name: 'Ruth', tamil: 'ரூத்', chapters: 4, testament: 'OT' },
  { id: 9, name: '1 Samuel', tamil: '1 சாமுவேல்', chapters: 31, testament: 'OT' },
  { id: 10, name: '2 Samuel', tamil: '2 சாமுவேல்', chapters: 24, testament: 'OT' },
  { id: 11, name: '1 Kings', tamil: '1 இராஜாக்கள்', chapters: 22, testament: 'OT' },
  { id: 12, name: '2 Kings', tamil: '2 இராஜாக்கள்', chapters: 25, testament: 'OT' },
  { id: 13, name: '1 Chronicles', tamil: '1 நாளாகமம்', chapters: 29, testament: 'OT' },
  { id: 14, name: '2 Chronicles', tamil: '2 நாளாகமம்', chapters: 36, testament: 'OT' },
  { id: 15, name: 'Ezra', tamil: 'எஸ்றா', chapters: 10, testament: 'OT' },
  { id: 16, name: 'Nehemiah', tamil: 'நெகேமியா', chapters: 13, testament: 'OT' },
  { id: 17, name: 'Esther', tamil: 'எஸ்தர்', chapters: 10, testament: 'OT' },
  { id: 18, name: 'Job', tamil: 'யோபு', chapters: 42, testament: 'OT' },
  { id: 19, name: 'Psalms', tamil: 'சங்கீதம்', chapters: 150, testament: 'OT' },
  { id: 20, name: 'Proverbs', tamil: 'நீதிமொழிகள்', chapters: 31, testament: 'OT' },
  { id: 21, name: 'Ecclesiastes', tamil: 'பிரசங்கி', chapters: 12, testament: 'OT' },
  { id: 22, name: 'Song of Solomon', tamil: 'உன்னதப்பாட்டு', chapters: 8, testament: 'OT' },
  { id: 23, name: 'Isaiah', tamil: 'ஏசாயா', chapters: 66, testament: 'OT' },
  { id: 24, name: 'Jeremiah', tamil: 'எரேமியா', chapters: 52, testament: 'OT' },
  { id: 25, name: 'Lamentations', tamil: 'புலம்பல்', chapters: 5, testament: 'OT' },
  { id: 26, name: 'Ezekiel', tamil: 'எசேக்கியேல்', chapters: 48, testament: 'OT' },
  { id: 27, name: 'Daniel', tamil: 'தானியேல்', chapters: 12, testament: 'OT' },
  { id: 28, name: 'Hosea', tamil: 'ஓசியா', chapters: 14, testament: 'OT' },
  { id: 29, name: 'Joel', tamil: 'யோவேல்', chapters: 3, testament: 'OT' },
  { id: 30, name: 'Amos', tamil: 'ஆமோஸ்', chapters: 9, testament: 'OT' },
  { id: 31, name: 'Obadiah', tamil: 'ஒபதியா', chapters: 1, testament: 'OT' },
  { id: 32, name: 'Jonah', tamil: 'யோனா', chapters: 4, testament: 'OT' },
  { id: 33, name: 'Micah', tamil: 'மீகா', chapters: 7, testament: 'OT' },
  { id: 34, name: 'Nahum', tamil: 'நாகூம்', chapters: 3, testament: 'OT' },
  { id: 35, name: 'Habakkuk', tamil: 'ஆபகூக்', chapters: 3, testament: 'OT' },
  { id: 36, name: 'Zephaniah', tamil: 'செப்பனியா', chapters: 3, testament: 'OT' },
  { id: 37, name: 'Haggai', tamil: 'ஆகாய்', chapters: 2, testament: 'OT' },
  { id: 38, name: 'Zechariah', tamil: 'சகரியா', chapters: 14, testament: 'OT' },
  { id: 39, name: 'Malachi', tamil: 'மல்கியா', chapters: 4, testament: 'OT' },

  // New Testament (40-66)
  { id: 40, name: 'Matthew', tamil: 'மத்தேயு', chapters: 28, testament: 'NT' },
  { id: 41, name: 'Mark', tamil: 'மாற்கு', chapters: 16, testament: 'NT' },
  { id: 42, name: 'Luke', tamil: 'லூக்கா', chapters: 24, testament: 'NT' },
  { id: 43, name: 'John', tamil: 'யோவான்', chapters: 21, testament: 'NT' },
  { id: 44, name: 'Acts', tamil: 'அப்போஸ்தலர்', chapters: 28, testament: 'NT' },
  { id: 45, name: 'Romans', tamil: 'ரோமர்', chapters: 16, testament: 'NT' },
  { id: 46, name: '1 Corinthians', tamil: '1 கொரிந்தியர்', chapters: 16, testament: 'NT' },
  { id: 47, name: '2 Corinthians', tamil: '2 கொரிந்தியர்', chapters: 13, testament: 'NT' },
  { id: 48, name: 'Galatians', tamil: 'கலாத்தியர்', chapters: 6, testament: 'NT' },
  { id: 49, name: 'Ephesians', tamil: 'எபேசியர்', chapters: 6, testament: 'NT' },
  { id: 50, name: 'Philippians', tamil: 'பிலிப்பியர்', chapters: 4, testament: 'NT' },
  { id: 51, name: 'Colossians', tamil: 'கொலோசெயர்', chapters: 4, testament: 'NT' },
  { id: 52, name: '1 Thessalonians', tamil: '1 தெசலோனிக்கேயர்', chapters: 5, testament: 'NT' },
  { id: 53, name: '2 Thessalonians', tamil: '2 தெசலோனிக்கேயர்', chapters: 3, testament: 'NT' },
  { id: 54, name: '1 Timothy', tamil: '1 தீமோத்தேயு', chapters: 6, testament: 'NT' },
  { id: 55, name: '2 Timothy', tamil: '2 தீமோத்தேயு', chapters: 4, testament: 'NT' },
  { id: 56, name: 'Titus', tamil: 'தீத்து', chapters: 3, testament: 'NT' },
  { id: 57, name: 'Philemon', tamil: 'பிலேமோன்', chapters: 1, testament: 'NT' },
  { id: 58, name: 'Hebrews', tamil: 'எபிரெயர்', chapters: 13, testament: 'NT' },
  { id: 59, name: 'James', tamil: 'யாக்கோபு', chapters: 5, testament: 'NT' },
  { id: 60, name: '1 Peter', tamil: '1 பேதுரு', chapters: 5, testament: 'NT' },
  { id: 61, name: '2 Peter', tamil: '2 பேதுரு', chapters: 3, testament: 'NT' },
  { id: 62, name: '1 John', tamil: '1 யோவான்', chapters: 5, testament: 'NT' },
  { id: 63, name: '2 John', tamil: '2 யோவான்', chapters: 1, testament: 'NT' },
  { id: 64, name: '3 John', tamil: '3 யோவான்', chapters: 1, testament: 'NT' },
  { id: 65, name: 'Jude', tamil: 'யூதா', chapters: 1, testament: 'NT' },
  { id: 66, name: 'Revelation', tamil: 'வெளிப்படுத்தின விசேஷம்', chapters: 22, testament: 'NT' }
];

export const MORNING_VERSES = [
  {
    ref: 'Psalm 23:1',
    bookId: 19,
    chapter: 23,
    verse: 1,
    en: 'The LORD is my shepherd; I shall not want.',
    ta: 'கர்த்தர் என் மேய்ப்பராயிருக்கிறார்; நான் தாழ்ச்சியடையேன்.'
  },
  {
    ref: 'Isaiah 41:10',
    bookId: 23,
    chapter: 41,
    verse: 10,
    en: 'Fear thou not; for I am with thee: be not dismayed; for I am thy God.',
    ta: 'நீ பயப்படாதே, நான் உன்னுடனே இருக்கிறேன்; திகையாதே, நான் உன் தேவன்.'
  },
  {
    ref: 'Philippians 4:13',
    bookId: 50,
    chapter: 4,
    verse: 13,
    en: 'I can do all things through Christ which strengtheneth me.',
    ta: 'என்னைப் பெலப்படுத்துகிற கிறிஸ்துவினாலே எல்லாவற்றையுஞ்செய்ய எனக்குப் பெலனுண்டு.'
  },
  {
    ref: 'Jeremiah 29:11',
    bookId: 24,
    chapter: 29,
    verse: 11,
    en: 'For I know the thoughts that I think toward you, saith the LORD, thoughts of peace.',
    ta: 'நீங்கள் எதிர்பார்த்திருக்கும் முடிவை உங்களுக்குக் கொடுக்கும்படிக்கு நான் உங்கள்பேரில் நினைத்திருக்கிற நினைவுகளை அறிவேன்.'
  },
  {
    ref: 'Psalm 91:1-2',
    bookId: 19,
    chapter: 91,
    verse: 1,
    en: 'He that dwelleth in the secret place of the most High shall abide under the shadow of the Almighty.',
    ta: 'உன்னதமானவரின் மறைவிலிருக்கிறவன் சர்வவல்லவருடைய நிழலில் தங்குவான்.'
  },
  {
    ref: 'Proverbs 3:5-6',
    bookId: 20,
    chapter: 3,
    verse: 5,
    en: 'Trust in the LORD with all thine heart; and lean not unto thine own understanding.',
    ta: 'உன் சுயபுத்தியின்மேல் சாயாமல், உன் முழு இருதயத்தோடும் கர்த்தரில் நம்பிக்கையாயிரு.'
  },
  {
    ref: 'Joshua 1:9',
    bookId: 6,
    chapter: 1,
    verse: 9,
    en: 'Be strong and of a good courage; be not afraid, neither be thou dismayed.',
    ta: 'பலங்கொண்டு திடமனதாயிரு; திகையாதே, கலங்காதே; நீ போகும் இடமெல்லாம் உன் தேவனாகிய கர்த்தர் உன்னோடே இருக்கிறார்.'
  }
];

const DEFAULT_LANGUAGE_SLUGS = {
  en: 'KJV',
  ta: 'TBSI',
  hi: 'HIOV',
  es: 'RV1960'
};

const LANGUAGE_NAME_HINTS = {
  en: 'English',
  ta: 'Tamil',
  hi: 'Hindi',
  ml: 'Malayalam',
  te: 'Telugu',
  kn: 'Kannada',
  mr: 'Marathi',
  gu: 'Gujarati',
  bn: 'Bengali',
  pa: 'Punjabi',
  si: 'Sinhala',
  ur: 'Urdu',
  ne: 'Nepali',
  ms: 'Malay',
  zh: 'Chinese',
  ar: 'Arabic',
  es: 'Spanish',
  fr: 'French',
  pt: 'Portuguese',
  de: 'German'
};

export async function resolveBollsSlugForLanguage(langCode = 'en') {
  if (DEFAULT_LANGUAGE_SLUGS[langCode]) return DEFAULT_LANGUAGE_SLUGS[langCode];
  const hint = LANGUAGE_NAME_HINTS[langCode] || 'English';

  let catalog = null;
  try {
    const cached = localStorage.getItem('graceos_bolls_languages_v1');
    if (cached) catalog = JSON.parse(cached);
  } catch {
    // ignore
  }

  if (!Array.isArray(catalog)) {
    try {
      const res = await fetch('https://bolls.life/static/bolls/app/views/languages.json');
      if (res.ok) {
        catalog = await res.json();
        localStorage.setItem('graceos_bolls_languages_v1', JSON.stringify(catalog));
      }
    } catch {
      return 'KJV';
    }
  }

  if (Array.isArray(catalog)) {
    const entry = catalog.find((item) =>
      String(item.language || '').toLowerCase().includes(hint.toLowerCase())
    );
    const firstSlug = entry?.translations?.[0]?.short_name;
    if (firstSlug) return firstSlug;
  }

  return 'KJV';
}

export function getDayOfYear(date = new Date()) {
  const start = new Date(date.getFullYear(), 0, 0);
  const diff = date - start;
  return Math.max(1, Math.min(365, Math.floor(diff / 86400000)));
}

export function getDailyMorningVerse(date = new Date()) {
  const day = getDayOfYear(date);
  return MORNING_VERSES[(day - 1) % MORNING_VERSES.length];
}

export function getReadingPlanDay(dayNumber = getDayOfYear()) {
  const otBooks = BIBLE_BOOKS.filter((b) => b.testament === 'OT' && b.id !== 19 && b.id !== 20);
  const ntBooks = BIBLE_BOOKS.filter((b) => b.testament === 'NT');

  const otChapters = [];
  otBooks.forEach((b) => {
    for (let c = 1; c <= b.chapters; c++) otChapters.push({ bookId: b.id, bookName: b.name, tamil: b.tamil, chapter: c });
  });

  const ntChapters = [];
  ntBooks.forEach((b) => {
    for (let c = 1; c <= b.chapters; c++) ntChapters.push({ bookId: b.id, bookName: b.name, tamil: b.tamil, chapter: c });
  });

  const idx = Math.max(0, dayNumber - 1);
  const otItem = otChapters[(idx * 2) % otChapters.length];
  const ntItem = ntChapters[idx % ntChapters.length];
  const psalmChapter = (idx % 150) + 1;
  const proverbChapter = (idx % 31) + 1;

  return {
    day: dayNumber,
    ot: otItem,
    nt: ntItem,
    psalm: { bookId: 19, bookName: 'Psalms', tamil: 'சங்கீதம்', chapter: psalmChapter },
    proverb: { bookId: 20, bookName: 'Proverbs', tamil: 'நீதிமொழிகள்', chapter: proverbChapter }
  };
}
