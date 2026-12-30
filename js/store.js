/* js/store.js — طبقة البيانات والحفظ المحلي (LocalStorage) والنسخ الاحتياطي */
(function () {
  const STORAGE_KEY = 'myEnglishHub.v2';
  const LEGACY_KEY = 'myEnglishHub.v1';
  const SNAPSHOT_KEY = 'myEnglishHub.snapshot';

  const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
  const TYPES = ['website', 'youtube', 'app', 'podcast', 'book', 'other'];
  const STATUSES = ['saved', 'active', 'completed'];
  const POS_LIST = ['noun', 'verb', 'adj', 'adv', 'phrase', 'other'];

  const PALETTES = [
    { id: 'ocean', accent: '#0EA5E9', accent2: '#14B8A6' },
    { id: 'cobalt', accent: '#3B82F6', accent2: '#06B6D4' },
    { id: 'emerald', accent: '#10B981', accent2: '#0D9488' },
    { id: 'amber', accent: '#F59E0B', accent2: '#EA580C' },
    { id: 'rose', accent: '#F43F5E', accent2: '#FB7185' },
    { id: 'slate', accent: '#64748B', accent2: '#0EA5E9' }
  ];

  const CAT_COLORS = [
    '#0EA5E9', '#14B8A6', '#10B981', '#F59E0B', '#F97316',
    '#F43F5E', '#3B82F6', '#06B6D4', '#84CC16', '#64748B'
  ];

  function uid(prefix = 'id') {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function todayKey(date = new Date()) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function defaultData() {
    return {
      version: 2,
      settings: {
        lang: 'ar',
        theme: 'dark',
        accent: '#0EA5E9',
        accent2: '#14B8A6',
        level: 'B1',
        dailyGoal: 30,
        viewMode: 'grid',
        confirmDelete: true,
        showUrl: true,
        openNewTab: true
      },
      categories: [
        { id: 'cat_listening', name: 'الاستماع', nameEn: 'Listening', icon: 'headphones', color: '#0EA5E9' },
        { id: 'cat_speaking', name: 'المحادثة والنطق', nameEn: 'Speaking', icon: 'mic', color: '#14B8A6' },
        { id: 'cat_reading', name: 'القراءة', nameEn: 'Reading', icon: 'book', color: '#10B981' },
        { id: 'cat_writing', name: 'الكتابة', nameEn: 'Writing', icon: 'pen', color: '#F59E0B' },
        { id: 'cat_grammar', name: 'القواعد', nameEn: 'Grammar', icon: 'layers', color: '#3B82F6' },
        { id: 'cat_vocab', name: 'المفردات والقواميس', nameEn: 'Vocabulary', icon: 'bookmark', color: '#F43F5E' },
        { id: 'cat_youtube', name: 'قنوات يوتيوب', nameEn: 'YouTube', icon: 'youtube', color: '#EF4444' },
        { id: 'cat_apps', name: 'التطبيقات', nameEn: 'Apps', icon: 'smartphone', color: '#06B6D4' },
        { id: 'cat_exams', name: 'الاختبارات', nameEn: 'Exams', icon: 'award', color: '#F97316' }
      ],
      resources: [
        {
          id: 'res_bbc', name: 'BBC Learning English', url: 'https://www.bbc.co.uk/learningenglish',
          catId: 'cat_listening', type: 'website', level: 'B1', status: 'active', favorite: true,
          desc: 'دروس استماع وأخبار مبسّطة وبودكاست يومي من BBC.', icon: 'radio', image: '', visits: 0, lastVisited: null
        },
        {
          id: 'res_elllo', name: 'ELLLO Listening Library', url: 'https://elllo.org',
          catId: 'cat_listening', type: 'website', level: 'A2', status: 'saved', favorite: false,
          desc: 'آلاف المقاطع الصوتية القصيرة مع نصوص وأسئلة فهم بلهجات مختلفة.', icon: 'headphones', image: '', visits: 0, lastVisited: null
        },
        {
          id: 'res_youglish', name: 'YouGlish', url: 'https://youglish.com',
          catId: 'cat_speaking', type: 'website', level: 'B1', status: 'active', favorite: true,
          desc: 'ابحث عن أي كلمة واسمع نطقها الحقيقي في آلاف مقاطع يوتيوب.', icon: 'mic', image: '', visits: 0, lastVisited: null
        },
        {
          id: 'res_ted', name: 'TED Talks', url: 'https://www.ted.com/talks',
          catId: 'cat_listening', type: 'video', level: 'B2', status: 'saved', favorite: false,
          desc: 'محاضرات ملهمة مع ترجمة تفاعلية باللغتين الإنجليزية والعربية.', icon: 'video', image: '', visits: 0, lastVisited: null
        },
        {
          id: 'res_bc', name: 'British Council LearnEnglish', url: 'https://learnenglish.britishcouncil.org',
          catId: 'cat_grammar', type: 'website', level: 'B1', status: 'active', favorite: true,
          desc: 'تمارين منظّمة للقواعد والقراءة والكتابة والاستماع حسب المستوى.', icon: 'graduation', image: '', visits: 0, lastVisited: null
        },
        {
          id: 'res_cambridge', name: 'Cambridge Dictionary', url: 'https://dictionary.cambridge.org',
          catId: 'cat_vocab', type: 'website', level: 'B1', status: 'active', favorite: true,
          desc: 'قاموس إنجليزي–إنجليزي واضح مع نطق بريطاني وأمريكي وأمثلة دقيقة.', icon: 'book', image: '', visits: 0, lastVisited: null
        },
        {
          id: 'res_oxford', name: 'Oxford Learner\'s Dictionaries', url: 'https://www.oxfordlearnersdictionaries.com',
          catId: 'cat_vocab', type: 'website', level: 'B2', status: 'saved', favorite: false,
          desc: 'تعريفات مخصّصة للمتعلّمين مع قوائم Oxford 3000 و5000.', icon: 'bookmark', image: '', visits: 0, lastVisited: null
        },
        {
          id: 'res_writeimprove', name: 'Write & Improve (Cambridge)', url: 'https://writeandimprove.com',
          catId: 'cat_writing', type: 'website', level: 'B1', status: 'saved', favorite: false,
          desc: 'تدرّب على كتابة الفقرات والمقالات واحصل على تقييم فوري لمستواك.', icon: 'pen', image: '', visits: 0, lastVisited: null
        },
        {
          id: 'res_newslevels', name: 'News in Levels', url: 'https://www.newsinlevels.com',
          catId: 'cat_reading', type: 'website', level: 'A2', status: 'saved', favorite: false,
          desc: 'أخبار العالم مكتوبة بثلاثة مستويات صعوبة متدرّجة.', icon: 'fileText', image: '', visits: 0, lastVisited: null
        },
        {
          id: 'res_yt_bbc', name: 'BBC Learning English (YouTube)', url: 'https://www.youtube.com/@bbclearningenglish',
          catId: 'cat_youtube', type: 'youtube', level: 'B1', status: 'active', favorite: false,
          desc: 'سلاسل قصيرة ممتازة لتعلّم النطق والتعبيرات اليومية.', icon: 'youtube', image: '', visits: 0, lastVisited: null
        },
        {
          id: 'res_yt_rachel', name: 'Rachel\'s English', url: 'https://www.youtube.com/@rachelsenglish',
          catId: 'cat_youtube', type: 'youtube', level: 'B2', status: 'saved', favorite: false,
          desc: 'قناة متخصّصة في إتقان النطق الأمريكي والربط الصوتي.', icon: 'youtube', image: '', visits: 0, lastVisited: null
        },
        {
          id: 'res_anki', name: 'AnkiWeb Flashcards', url: 'https://apps.ankiweb.net',
          catId: 'cat_apps', type: 'app', level: 'A2', status: 'saved', favorite: false,
          desc: 'أقوى تطبيق للتكرار المتباعد وحفظ المفردات على المدى الطويل.', icon: 'layers', image: '', visits: 0, lastVisited: null
        },
        {
          id: 'res_ielts_org', name: 'IELTS Official Prep', url: 'https://ielts.org/take-a-test/preparation-resources',
          catId: 'cat_exams', type: 'website', level: 'B2', status: 'saved', favorite: false,
          desc: 'نماذج ومواد تحضير رسمية لاختبار IELTS بجميع أقسامه.', icon: 'award', image: '', visits: 0, lastVisited: null
        },
        {
          id: 'res_custom_playlist', name: 'قائمتي المفضلة على يوتيوب', url: '',
          catId: 'cat_youtube', type: 'youtube', level: 'B1', status: 'saved', favorite: false,
          desc: 'بطاقة جاهزة: اضغط لإضافة رابط قائمة التشغيل الخاصة بك.', icon: 'link', image: '', visits: 0, lastVisited: null
        }
      ].map(r => r.type === 'video' ? { ...r, type: 'youtube' } : r),
      vocab: [
        {
          id: 'v_1', word: 'consistent', meaning: 'ثابت / مستمر بانتظام',
          example: 'Consistent daily practice leads to real fluency.', pos: 'adj', mastered: false, createdAt: Date.now()
        },
        {
          id: 'v_2', word: 'fluency', meaning: 'الطلاقة في اللغة',
          example: 'Speaking every day improves your fluency quickly.', pos: 'noun', mastered: false, createdAt: Date.now() - 1000
        },
        {
          id: 'v_3', word: 'break the ice', meaning: 'كسر الجليد / بدء حديث ودي',
          example: 'A quick smile is a great way to break the ice.', pos: 'phrase', mastered: false, createdAt: Date.now() - 2000
        },
        {
          id: 'v_4', word: 'acquire', meaning: 'يكتسب (مهارة أو لغة)',
          example: 'Children acquire languages naturally through listening.', pos: 'verb', mastered: false, createdAt: Date.now() - 3000
        }
      ],
      activity: {}
    };
  }

  function sanitizeData(raw) {
    const base = defaultData();
    if (!raw || typeof raw !== 'object') return base;
    const settings = { ...base.settings, ...(raw.settings || {}) };
    if (!LEVELS.includes(settings.level)) settings.level = 'B1';
    settings.dailyGoal = Math.min(240, Math.max(5, Number(settings.dailyGoal) || 30));
    if (!['dark', 'light', 'auto'].includes(settings.theme)) settings.theme = 'dark';
    if (!['grid', 'list'].includes(settings.viewMode)) settings.viewMode = 'grid';

    const categories = Array.isArray(raw.categories) && raw.categories.length
      ? raw.categories.map(c => ({
          id: String(c.id || uid('cat')),
          name: String(c.name || c.nameEn || 'تصنيف'),
          nameEn: String(c.nameEn || ''),
          icon: String(c.icon || 'folder'),
          color: /^#[0-9a-fA-F]{3,8}$/.test(c.color || '') ? c.color : '#0EA5E9'
        }))
      : base.categories;

    const firstCatId = categories[0].id;
    const catIds = new Set(categories.map(c => c.id));

    const resources = Array.isArray(raw.resources)
      ? raw.resources.map(r => ({
          id: String(r.id || uid('res')),
          name: String(r.name || 'Untitled'),
          url: normalizeUrl(r.url || ''),
          catId: catIds.has(r.catId) ? r.catId : firstCatId,
          type: TYPES.includes(r.type) ? r.type : 'website',
          level: LEVELS.includes(r.level) || r.level === 'all' ? r.level : 'all',
          status: STATUSES.includes(r.status) ? r.status : 'saved',
          favorite: Boolean(r.favorite),
          desc: String(r.desc || ''),
          icon: String(r.icon || 'globe'),
          image: typeof r.image === 'string' && r.image.startsWith('data:image/') ? r.image : '',
          visits: Math.max(0, Number(r.visits) || 0),
          lastVisited: r.lastVisited || null
        }))
      : base.resources;

    const vocab = Array.isArray(raw.vocab)
      ? raw.vocab.map(v => ({
          id: String(v.id || uid('v')),
          word: String(v.word || '').trim(),
          meaning: String(v.meaning || '').trim(),
          example: String(v.example || '').trim(),
          pos: POS_LIST.includes(v.pos) ? v.pos : 'other',
          mastered: Boolean(v.mastered),
          createdAt: Number(v.createdAt) || Date.now()
        })).filter(v => v.word && v.meaning)
      : base.vocab;

    const activity = (raw.activity && typeof raw.activity === 'object') ? { ...raw.activity } : {};

    return { version: 2, settings, categories, resources, vocab, activity };
  }

  function normalizeUrl(raw) {
    const val = String(raw || '').trim();
    if (!val) return '';
    if (/^https?:\/\//i.test(val)) return val;
    if (/^[a-z0-9.-]+\.[a-z]{2,}(\/|$)/i.test(val)) return 'https://' + val;
    return val;
  }

  function isValidUrl(raw) {
    if (!raw) return true;
    try {
      const u = new URL(normalizeUrl(raw));
      return u.protocol === 'https:' || u.protocol === 'http:';
    } catch {
      return false;
    }
  }

  function detectTypeFromUrl(raw) {
    const u = String(raw || '').toLowerCase();
    if (!u) return null;
    if (u.includes('youtube.com') || u.includes('youtu.be')) return 'youtube';
    if (u.includes('play.google.com') || u.includes('apps.apple.com') || u.includes('ankiweb.net')) return 'app';
    if (u.includes('spotify.com') || u.includes('podcasts.apple.com') || u.includes('podcast')) return 'podcast';
    if (u.endsWith('.pdf') || u.includes('archive.org') || u.includes('gutenberg.org')) return 'book';
    return 'website';
  }

  function shortDomain(url) {
    try {
      const u = new URL(url);
      return u.hostname.replace(/^www\./, '');
    } catch {
      return url;
    }
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_KEY);
      if (!raw) return defaultData();
      return sanitizeData(JSON.parse(raw));
    } catch {
      return defaultData();
    }
  }

  let state = load();

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch {
      return false;
    }
  }

  function getState() {
    return state;
  }

  function saveSnapshot() {
    try {
      const payload = { savedAt: Date.now(), data: state };
      localStorage.setItem(SNAPSHOT_KEY, JSON.stringify(payload));
      return payload.savedAt;
    } catch {
      return null;
    }
  }

  function getSnapshotInfo() {
    try {
      const raw = localStorage.getItem(SNAPSHOT_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && parsed.savedAt ? parsed : null;
    } catch {
      return null;
    }
  }

  function restoreSnapshot() {
    const snap = getSnapshotInfo();
    if (!snap || !snap.data) return false;
    saveSnapshot();
    state = sanitizeData(snap.data);
    save();
    return true;
  }

  function resetAll() {
    saveSnapshot();
    state = defaultData();
    save();
    return state;
  }

  function importData(rawObj, mode = 'merge') {
    const incoming = sanitizeData(rawObj);
    saveSnapshot();
    if (mode === 'replace') {
      state = incoming;
    } else {
      // دمج ذكي مع تفادي التكرار حسب المعرف أو الاسم/الرابط
      const catIds = new Set(state.categories.map(c => c.id));
      incoming.categories.forEach(c => {
        if (!catIds.has(c.id)) {
          state.categories.push(c);
          catIds.add(c.id);
        }
      });
      const resKeys = new Set(state.resources.map(r => (r.url || r.name).toLowerCase()));
      incoming.resources.forEach(r => {
        const key = (r.url || r.name).toLowerCase();
        if (!resKeys.has(key)) {
          state.resources.push({ ...r, id: uid('res') });
          resKeys.add(key);
        }
      });
      const wordKeys = new Set(state.vocab.map(v => v.word.toLowerCase()));
      incoming.vocab.forEach(v => {
        if (!wordKeys.has(v.word.toLowerCase())) {
          state.vocab.push({ ...v, id: uid('v') });
          wordKeys.add(v.word.toLowerCase());
        }
      });
      Object.entries(incoming.activity || {}).forEach(([day, mins]) => {
        state.activity[day] = Math.max(Number(state.activity[day]) || 0, Number(mins) || 0);
      });
    }
    save();
    return state;
  }

  function addStudyMinutes(mins) {
    const add = Math.max(1, Math.round(Number(mins) || 0));
    const key = todayKey();
    state.activity[key] = (Number(state.activity[key]) || 0) + add;
    save();
    return state.activity[key];
  }

  function getTodayMinutes() {
    return Number(state.activity[todayKey()]) || 0;
  }

  function getStreak() {
    let streak = 0;
    const d = new Date();
    // إذا لم يُسجّل اليوم بعد، ابدأ الفحص من أمس حتى لا تنكسر السلسلة صباحًا
    if ((Number(state.activity[todayKey(d)]) || 0) === 0) {
      d.setDate(d.getDate() - 1);
    }
    for (let i = 0; i < 365; i++) {
      const k = todayKey(d);
      if ((Number(state.activity[k]) || 0) > 0) {
        streak++;
        d.setDate(d.getDate() - 1);
      } else {
        break;
      }
    }
    return streak;
  }

  function getStorageKB() {
    try {
      const bytes = (localStorage.getItem(STORAGE_KEY) || '').length * 2;
      return (bytes / 1024).toFixed(1);
    } catch {
      return '0.0';
    }
  }

  window.Store = {
    STORAGE_KEY,
    LEVELS,
    TYPES,
    STATUSES,
    POS_LIST,
    PALETTES,
    CAT_COLORS,
    uid,
    todayKey,
    defaultData,
    normalizeUrl,
    isValidUrl,
    detectTypeFromUrl,
    shortDomain,
    getState,
    save,
    saveSnapshot,
    getSnapshotInfo,
    restoreSnapshot,
    resetAll,
    importData,
    addStudyMinutes,
    getTodayMinutes,
    getStreak,
    getStorageKB
  };
})();
