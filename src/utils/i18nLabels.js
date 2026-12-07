// src/utils/i18nLabels.js

export const COUNTRY_LANGUAGE_CATALOG = [
  { code: 'IN', label: 'India', languages: ['en', 'ta', 'hi', 'ml', 'te', 'kn', 'mr', 'gu', 'bn', 'pa'] },
  { code: 'LK', label: 'Sri Lanka', languages: ['en', 'si', 'ta'] },
  { code: 'PK', label: 'Pakistan', languages: ['en', 'ur', 'pa'] },
  { code: 'NP', label: 'Nepal', languages: ['en', 'ne', 'hi'] },
  { code: 'MY_SG', label: 'Malaysia & Singapore', languages: ['en', 'ta', 'ms', 'zh'] },
  { code: 'AE', label: 'Middle East / UAE', languages: ['en', 'ar', 'ml', 'ta'] },
  { code: 'GLOBAL', label: 'Global / Americas / Europe', languages: ['en', 'es', 'fr', 'pt', 'de'] }
];

export const ALL_SUPPORTED_LANGUAGES = [
  { code: 'en', name: 'English', nativeName: 'English', bibleName: 'English' },
  { code: 'ta', name: 'Tamil', nativeName: 'தமிழ்', bibleName: 'Tamil' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', bibleName: 'Hindi' },
  { code: 'ml', name: 'Malayalam', nativeName: 'മലയാളം', bibleName: 'Malayalam' },
  { code: 'te', name: 'Telugu', nativeName: 'తెలుగు', bibleName: 'Telugu' },
  { code: 'kn', name: 'Kannada', nativeName: 'ಕನ್ನಡ', bibleName: 'Kannada' },
  { code: 'mr', name: 'Marathi', nativeName: 'मराठी', bibleName: 'Marathi' },
  { code: 'gu', name: 'Gujarati', nativeName: 'ગુજરાતી', bibleName: 'Gujarati' },
  { code: 'bn', name: 'Bengali', nativeName: 'বাংলা', bibleName: 'Bengali' },
  { code: 'pa', name: 'Punjabi', nativeName: 'ਪੰਜਾਬੀ', bibleName: 'Punjabi' },
  { code: 'si', name: 'Sinhala', nativeName: 'සිංහල', bibleName: 'Sinhala' },
  { code: 'ur', name: 'Urdu', nativeName: 'اردو', bibleName: 'Urdu' },
  { code: 'ne', name: 'Nepali', nativeName: 'नेपाली', bibleName: 'Nepali' },
  { code: 'ms', name: 'Malay', nativeName: 'Bahasa Melayu', bibleName: 'Malay' },
  { code: 'zh', name: 'Chinese', nativeName: '中文', bibleName: 'Chinese' },
  { code: 'ar', name: 'Arabic', nativeName: 'العربية', bibleName: 'Arabic' },
  { code: 'es', name: 'Spanish', nativeName: 'Español', bibleName: 'Spanish' },
  { code: 'fr', name: 'French', nativeName: 'Français', bibleName: 'French' },
  { code: 'pt', name: 'Portuguese', nativeName: 'Português', bibleName: 'Portuguese' },
  { code: 'de', name: 'German', nativeName: 'Deutsch', bibleName: 'German' }
];

const LABEL_MAP = {
  ta: {
    Home: 'முகப்பு',
    People: 'மக்கள்',
    Church: 'சபை',
    Connect: 'இணைப்பு',
    'Members Directory': 'உறுப்பினர்கள் பட்டியல்',
    'Ministries & Teams': 'ஊழியங்கள் & குழுக்கள்',
    'Visitors Pipeline': 'வருகைப் பார்வையாளர்கள்',
    'Finance & 80G': 'நிதி & 80G',
    'Event Calendar': 'நிகழ்வுகள்',
    'Service Plan': 'ஆராதனை ஒழுங்கு',
    Certificates: 'சான்றிதழ்கள்',
    'Live Streaming': 'நேரலை ஒளிபரப்பு',
    'Broadcast & Special Wishes': 'அறிவிப்பு & வாழ்த்துக்கள்',
    'Prayer Wall': 'ஜெபச் சுவர்',
    Polling: 'வாக்கெடுப்பு',
    'Holy Bible': 'பரிசுத்த வேதாகமம்',
    'Service Check-In': 'வருகைப் பதிவு',
    'Offline Entry': 'ஆஃப்லைன் பதிவு',
    'Add Member / Family': 'உறுப்பினர் சேர்',
    'Record Tithe / Offering': 'காணிக்கை பதிவு',
    'Raise Prayer Request': 'ஜெபக் குறிப்பு',
    'Member Login Form': 'உறுப்பினர் உள்நுழைவு',
    'View Profile': 'சுயவிவரம்',
    'Reports & Audit': 'அறிக்கைகள்',
    Settings: 'அமைப்புகள்',
    'Help & Support': 'உதவி & ஆதரவு',
    'Sign Out': 'வெளியேறு',
    'Sign In': 'உள்நுழை',
    'Active Souls': 'உறுப்பினர்கள்',
    'Attendees Today': 'இன்றைய வருகை',
    'Pastoral Care Visits': 'மேய்ப்புச் சந்திப்புகள்',
    'New Souls (30d)': 'புதியவர்கள் (30நாள்)',
    'Believers & Families': 'விசுவாசிகள் & குடும்பங்கள்',
    'Upcoming Events & Gatherings': 'வரவிருக்கும் நிகழ்வுகள்',
    'Ministries & Liturgy Operations': 'ஊழியங்கள் & ஆராதனை',
    'Prayer & 24/7 Watchers': 'ஜெபம் & 24/7 காவலர்கள்',
    'Broadcast & Smart Special Wishes': 'அறிவிப்பு & சிறப்பு வாழ்த்துக்கள்',
    'Holy Bible Study (66 Books)': 'பரிசுத்த வேதாகமம் (66 நூல்கள்)',
    'Old Testament': 'பழைய ஏற்பாடு',
    'New Testament': 'புதிய ஏற்பாடு',
    Reader: 'வாசிப்பு',
    'Reading Plan': 'அட்டவணை',
    Concordance: 'சொல் தேடல்',
    'Country & Local Language': 'நாடு & உள்ளூர் மொழி',
    'Profile & Security': 'சுயவிவரம் & பாதுகாப்பு',
    'License & Plan': 'உரிமம் & திட்டம்',
    'Language & Display': 'மொழி & தோற்றம்',
    'Bank & UPI Config': 'வங்கி & UPI அமைப்பு',
    'Cloud Sync & Vault': 'மேக ஒத்திசைவு',
    'User Access': 'பயனர் அணுகல்',
    'Help Book': 'உதவிப் புத்தகம்'
  },
  hi: {
    Home: 'होम',
    People: 'लोग',
    Church: 'चर्च',
    Connect: 'जुड़ें',
    'Members Directory': 'सदस्य निर्देशिका',
    'Ministries & Teams': 'सेवकाई और दल',
    'Visitors Pipeline': 'आगंतुक देखभाल',
    'Finance & 80G': 'वित्त और 80G',
    'Event Calendar': 'कार्यक्रम कैलेंडर',
    'Service Plan': 'आराधना क्रम',
    Certificates: 'प्रमाणपत्र',
    'Live Streaming': 'लाइव प्रसारण',
    'Broadcast & Special Wishes': 'प्रसारण और शुभकामनाएँ',
    'Prayer Wall': 'प्रार्थना दीवार',
    Polling: 'मतदान',
    'Holy Bible': 'पवित्र बाइबल',
    'Service Check-In': 'उपस्थिति दर्ज',
    'Offline Entry': 'ऑफ़लाइन प्रविष्टि',
    'Add Member / Family': 'सदस्य जोड़ें',
    'Record Tithe / Offering': 'दशमांश / भेंट',
    'Raise Prayer Request': 'प्रार्थना निवेदन',
    'Member Login Form': 'सदस्य लॉगिन',
    'View Profile': 'प्रोफ़ाइल देखें',
    'Reports & Audit': 'रिपोर्ट और ऑडिट',
    Settings: 'सेटिंग्स',
    'Help & Support': 'सहायता और समर्थन',
    'Sign Out': 'लॉग आउट',
    'Sign In': 'लॉग इन',
    'Active Souls': 'सक्रिय सदस्य',
    'Attendees Today': 'आज की उपस्थिति',
    'Pastoral Care Visits': 'देखभाल भेंट',
    'New Souls (30d)': 'नए लोग (30 दिन)',
    'Believers & Families': 'विश्वासी और परिवार',
    'Upcoming Events & Gatherings': 'आगामी कार्यक्रम',
    'Ministries & Liturgy Operations': 'सेवकाई और आराधना',
    'Prayer & 24/7 Watchers': 'प्रार्थना और 24/7 प्रहरी',
    'Broadcast & Smart Special Wishes': 'प्रसारण और विशेष शुभकामनाएँ',
    'Holy Bible Study (66 Books)': 'पवित्र बाइबल अध्ययन (66 पुस्तकें)',
    'Old Testament': 'पुराना नियम',
    'New Testament': 'नया नियम',
    Reader: 'पठन',
    'Reading Plan': 'पठन योजना',
    Concordance: 'शब्द खोज',
    'Country & Local Language': 'देश और स्थानीय भाषा',
    'Profile & Security': 'प्रोफ़ाइल और सुरक्षा',
    'License & Plan': 'लाइसेंस और प्लान',
    'Language & Display': 'भाषा और डिस्प्ले',
    'Bank & UPI Config': 'बैंक और UPI सेटिंग',
    'Cloud Sync & Vault': 'क्लाउड सिंक',
    'User Access': 'उपयोगकर्ता पहुँच',
    'Help Book': 'सहायता पुस्तिका'
  },
  ml: {
    Home: 'ഹോം', People: 'ആളുകൾ', Church: 'സഭ', Connect: 'ബന്ധപ്പെടുക',
    'Holy Bible': 'വിശുദ്ധ ബൈബിൾ', Settings: 'ക്രമീകരണങ്ങൾ', 'Prayer Wall': 'പ്രാർത്ഥനാ മതിൽ',
    'Service Check-In': 'ഹാജർ രേഖപ്പെടുത്തുക', 'Sign Out': 'ലോഗ് ഔട്ട്', 'Sign In': 'ലോഗിൻ',
    'Active Souls': 'സജീവ അംഗങ്ങൾ', 'Attendees Today': 'ഇന്നത്തെ ഹാജർ',
    'Country & Local Language': 'രാജ്യവും പ്രാദേശിക ഭാഷയും', Reader: 'വായന', 'Reading Plan': 'വായനാ പദ്ധതി'
  },
  te: {
    Home: 'హోమ్', People: 'ప్రజలు', Church: 'సంఘం', Connect: 'కనెక్ట్',
    'Holy Bible': 'పరిశుద్ధ బైబిల్', Settings: 'సెట్టింగ్‌లు', 'Prayer Wall': 'ప్రార్థన గోడ',
    'Service Check-In': 'హాజరు నమోదు', 'Sign Out': 'సైన్ అవుట్', 'Sign In': 'సైన్ ఇన్',
    'Active Souls': 'సక్రియ సభ్యులు', 'Attendees Today': 'నేటి హాజరు',
    'Country & Local Language': 'దేశం మరియు స్థానిక భాష', Reader: 'చదువు', 'Reading Plan': 'పఠన ప్రణాళిక'
  },
  kn: {
    Home: 'ಮುಖಪುಟ', People: 'ಜನರು', Church: 'ಸಭೆ', Connect: 'ಸಂಪರ್ಕ',
    'Holy Bible': 'ಪವಿತ್ರ ಬೈಬಲ್', Settings: 'ಸೆಟ್ಟಿಂಗ್‌ಗಳು', 'Prayer Wall': 'ಪ್ರಾರ್ಥನಾ ಗೋಡೆ',
    'Service Check-In': 'ಹಾಜರಾತಿ ದಾಖಲಿಸಿ', 'Sign Out': 'ಸೈನ್ ಔಟ್', 'Sign In': 'ಸೈನ್ ಇನ್',
    'Country & Local Language': 'ದೇಶ ಮತ್ತು ಸ್ಥಳೀಯ ಭಾಷೆ', Reader: 'ಓದು', 'Reading Plan': 'ಓದುವ ಯೋಜನೆ'
  },
  mr: {
    Home: 'मुख्यपृष्ठ', People: 'लोक', Church: 'चर्च', Connect: 'जोडा',
    'Holy Bible': 'पवित्र बायबल', Settings: 'सेटिंग्ज', 'Prayer Wall': 'प्रार्थना भिंत',
    'Country & Local Language': 'देश आणि स्थानिक भाषा'
  },
  gu: {
    Home: 'હોમ', People: 'લોકો', Church: 'ચર્ચ', Connect: 'જોડાઓ',
    'Holy Bible': 'પવિત્ર બાઇબલ', Settings: 'સેટિંગ્સ', 'Prayer Wall': 'પ્રાર્થના દીવાલ',
    'Country & Local Language': 'દેશ અને સ્થાનિક ભાષા'
  },
  bn: {
    Home: 'হোম', People: 'মানুষ', Church: 'চার্চ', Connect: 'সংযোগ',
    'Holy Bible': 'পবিত্র বাইবেল', Settings: 'সেটিংস', 'Prayer Wall': 'প্রার্থনা দেয়াল',
    'Country & Local Language': 'দেশ ও স্থানীয় ভাষা'
  },
  pa: {
    Home: 'ਹੋਮ', People: 'ਲੋਕ', Church: 'ਚਰਚ', Connect: 'ਜੁੜੋ',
    'Holy Bible': 'ਪਵਿੱਤਰ ਬਾਈਬਲ', Settings: 'ਸੈਟਿੰਗਾਂ', 'Prayer Wall': 'ਪ੍ਰਾਰਥਨਾ ਕੰਧ',
    'Country & Local Language': 'ਦੇਸ਼ ਅਤੇ ਸਥਾਨਕ ਭਾਸ਼ਾ'
  },
  si: {
    Home: 'මුල් පිටුව', People: 'පුද්ගලයන්', Church: 'සභාව', Connect: 'සම්බන්ධ වන්න',
    'Holy Bible': 'ශුද්ධ බයිබලය', Settings: 'සැකසුම්', 'Prayer Wall': 'යාච්ඤා පවුර',
    'Country & Local Language': 'රට සහ ප්‍රාදේශීය භාෂාව'
  },
  ur: {
    Home: 'ہوم', People: 'لوگ', Church: 'چرچ', Connect: 'جڑیں',
    'Holy Bible': 'مقدس بائبل', Settings: 'ترتیبات', 'Prayer Wall': 'دعا کی دیوار',
    'Sign Out': 'لاگ آؤٹ', 'Sign In': 'لاگ ان',
    'Country & Local Language': 'ملک اور مقامی زبان'
  },
  ne: {
    Home: 'गृहपृष्ठ', People: 'मानिसहरू', Church: 'मण्डली', Connect: 'जोडिनुहोस्',
    'Holy Bible': 'पवित्र बाइबल', Settings: 'सेटिङहरू', 'Prayer Wall': 'प्रार्थना पर्खाल',
    'Country & Local Language': 'देश र स्थानीय भाषा'
  },
  ms: {
    Home: 'Utama', People: 'Ahli', Church: 'Gereja', Connect: 'Hubung',
    'Holy Bible': 'Alkitab', Settings: 'Tetapan', 'Prayer Wall': 'Dinding Doa',
    'Sign Out': 'Log Keluar', 'Sign In': 'Log Masuk',
    'Country & Local Language': 'Negara & Bahasa Tempatan'
  },
  zh: {
    Home: '首页', People: '会众', Church: '教会', Connect: '连接',
    'Holy Bible': '圣经', Settings: '设置', 'Prayer Wall': '祷告墙',
    'Sign Out': '退出', 'Sign In': '登录',
    'Country & Local Language': '国家与本地语言'
  },
  ar: {
    Home: 'الرئيسية', People: 'الأعضاء', Church: 'الكنيسة', Connect: 'تواصل',
    'Holy Bible': 'الكتاب المقدس', Settings: 'الإعدادات', 'Prayer Wall': 'حائط الصلاة',
    'Sign Out': 'تسجيل الخروج', 'Sign In': 'تسجيل الدخول',
    'Country & Local Language': 'الدولة واللغة المحلية'
  },
  es: {
    Home: 'Inicio', People: 'Personas', Church: 'Iglesia', Connect: 'Conectar',
    'Members Directory': 'Directorio de miembros', 'Ministries & Teams': 'Ministerios',
    'Visitors Pipeline': 'Visitantes', 'Finance & 80G': 'Finanzas', 'Event Calendar': 'Eventos',
    'Service Plan': 'Plan de servicio', Certificates: 'Certificados', 'Live Streaming': 'En vivo',
    'Broadcast & Special Wishes': 'Difusión y saludos', 'Prayer Wall': 'Muro de oración',
    Polling: 'Encuestas', 'Holy Bible': 'Santa Biblia', 'Service Check-In': 'Asistencia',
    Settings: 'Ajustes', 'View Profile': 'Ver perfil', 'Reports & Audit': 'Informes',
    'Help & Support': 'Ayuda', 'Sign Out': 'Cerrar sesión', 'Sign In': 'Iniciar sesión',
    'Active Souls': 'Miembros activos', 'Attendees Today': 'Asistentes hoy',
    'Country & Local Language': 'País e idioma local', Reader: 'Lector', 'Reading Plan': 'Plan de lectura',
    Concordance: 'Concordancia'
  },
  fr: {
    Home: 'Accueil', People: 'Membres', Church: 'Église', Connect: 'Connecter',
    'Holy Bible': 'Sainte Bible', Settings: 'Paramètres', 'Prayer Wall': 'Mur de prière',
    'Sign Out': 'Déconnexion', 'Sign In': 'Connexion',
    'Country & Local Language': 'Pays et langue locale'
  },
  pt: {
    Home: 'Início', People: 'Pessoas', Church: 'Igreja', Connect: 'Conectar',
    'Holy Bible': 'Bíblia Sagrada', Settings: 'Configurações', 'Prayer Wall': 'Mural de oração',
    'Sign Out': 'Sair', 'Sign In': 'Entrar',
    'Country & Local Language': 'País e idioma local'
  },
  de: {
    Home: 'Start', People: 'Personen', Church: 'Kirche', Connect: 'Verbinden',
    'Holy Bible': 'Heilige Bibel', Settings: 'Einstellungen', 'Prayer Wall': 'Gebetswand',
    'Sign Out': 'Abmelden', 'Sign In': 'Anmelden',
    'Country & Local Language': 'Land und lokale Sprache'
  }
};

export function translateUiLabel(language, englishText) {
  if (!englishText) return '';
  if (!language || language === 'en') return englishText;
  return LABEL_MAP[language]?.[englishText] || englishText;
}
