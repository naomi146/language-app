// 語言學習 App（新版介面）
// 功能沿用原版：三語 × 單字/文法/聽力/閱讀/影片/小說、測驗、待複習、重點標記、統計、備份。
// 版面：左側固定導覽（手機改為底部分頁＋「更多」面板）、篩選移到列表上方、
// 統計分成分頁；新增寵物：完成學習單元累積點數兌換服裝。
import { generateQuiz, quizPoolCount, QUIZ_LEVELS } from './quiz-gen.js';
import * as api from './api.js';
import { backupFileName, parseBackup } from './backup.js';
import { completeEventId, dateKey, quizEventId, summarizeDaily } from './daily.js';
import { wrongListFrom } from './review.js';
import { BOOKMARK_SECTIONS, bookmarkCount, bookmarkedRefs, groupBookmarks, isBookmarked } from './bookmarks.js';
import { LANGS, QUIZ_CATEGORIES } from './types.js';
import { initCloud, onSyncState } from './cloud.js';
import { speak, speakLines, stopSpeaking } from './speech.js';
import { ChapterJump, ChipRow, Icon, LETTERS, PageJump, Pagination, Practice, Segmented } from './ui.js';
import { BACKGROUNDS, OUTFIT_COST, OUTFITS, OutfitThumb, PETS, PetArt, PetBackground } from './pets.js';
import { SecIcon } from './icons.js';
const { useCallback, useEffect, useMemo, useRef, useState } = React;
// ---------- 資料載入（分語分區 lazy fetch + 快取 + 下載進度） ----------
const dataCache = new Map();
const byteListeners = new Set();
function fetchSection(lang, section) {
    const cacheKey = `${lang}-${section}`;
    let p = dataCache.get(cacheKey);
    if (!p) {
        p = (async () => {
            const res = await fetch(`data/${lang}-${section}.json`);
            if (!res.ok)
                throw new Error(`HTTP ${res.status}`);
            if (!res.body || !('getReader' in res.body))
                return (await res.json());
            const reader = res.body.getReader();
            const chunks = [];
            let received = 0;
            for (;;) {
                const { done, value } = await reader.read();
                if (done)
                    break;
                chunks.push(value);
                received += value.length;
                byteListeners.forEach((fn) => fn(cacheKey, received));
            }
            const all = new Uint8Array(received);
            let off = 0;
            for (const c of chunks) {
                all.set(c, off);
                off += c.length;
            }
            return JSON.parse(new TextDecoder().decode(all));
        })();
        p.catch(() => dataCache.delete(cacheKey)); // 失敗不快取，允許重試
        dataCache.set(cacheKey, p);
    }
    return p;
}
function readJson(key, fallback) {
    try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
    }
    catch {
        return fallback;
    }
}
function writeJson(key, v) {
    try {
        localStorage.setItem(key, JSON.stringify(v));
    }
    catch {
        /* ignore */
    }
}
const PAGE_SIZE = 20;
// ---------- 導覽設定 ----------
const SEC = {
    words: { label: '單字', glyph: '字', hint: '查單字、聽發音、標記已學會' },
    grammar: { label: '文法', glyph: '文', hint: '句型說明、例句與小練習' },
    listening: { label: '聽力', glyph: '聽', hint: '對話朗讀與理解練習' },
    reading: { label: '閱讀', glyph: '讀', hint: '短文、生詞與理解練習' },
    videos: { label: '影片', glyph: '影', hint: '精選 YouTube 學習影片' },
    novels: { label: '小說', glyph: '說', hint: '分級讀本，一章一章讀' },
    quiz: { label: '測驗', glyph: '測', hint: '每份 10 題四選一，自動存成績' },
    review: { label: '待複習', glyph: '複', hint: '測驗答錯的單字' },
    bookmarks: { label: '重點標記', glyph: '標', hint: '你加星號的項目' },
    stats: { label: '統計與備份', glyph: '計', hint: '每日進度、成績、單字統計、備份' },
    pets: { label: '我的寵物', glyph: '寵', hint: '完成單元得點數，兌換服裝' },
};
const NAV_GROUPS = [
    { title: '學習', items: ['words', 'grammar', 'listening', 'reading', 'videos', 'novels'] },
    { title: '練習', items: ['quiz', 'review', 'bookmarks'] },
    { title: '我的', items: ['pets', 'stats'] },
];
const THEME_COLORS = [
    { id: 'vermilion', name: '朱紅', hex: '#e0533a' },
    { id: 'sky', name: '天空藍', hex: '#2f62e6' },
    { id: 'rose', name: '玫瑰粉', hex: '#c2337a' },
    { id: 'forest', name: '森林綠', hex: '#2f8f5b' },
    { id: 'lavender', name: '薰衣草', hex: '#7b5bd6' },
    { id: 'tangerine', name: '蜜柑橘', hex: '#e07a1f' },
    { id: 'celadon', name: '青瓷', hex: '#138a8a' },
    { id: 'ink', name: '墨灰', hex: '#4a4f5c' },
];
const SHOP_PANES = {
    head: '帽子與頭飾',
    face: '眼鏡與臉部裝飾',
    neck: '圍巾、領結與項鍊',
    hold: '手上道具',
    body: '衣服與外套',
    bg: '寵物頁背景',
};
const MOBILE_TABS = ['words', 'grammar', 'quiz', 'pets'];
const ALL_SECTIONS = Object.keys(SEC);
const DATA_SECTIONS = ['words', 'grammar', 'listening', 'reading', 'videos', 'novels'];
const SECTION_LABELS = {
    words: '單字',
    grammar: '文法',
    listening: '聽力',
    reading: '閱讀',
    videos: '影片',
    novels: '小說',
};
function wordTypeLabel(type, langName) {
    switch (type) {
        case 'wordToMeaning':
            return `${langName}→中文意思`;
        case 'meaningToWord':
            return `中文→${langName}單字`;
        case 'listen':
            return '聽讀音→辨認單字';
        default:
            return '綜合測驗';
    }
}
const EMPTY_FILTERS = { status: 'all', level: 'all', category: 'all', pos: 'all', letter: 'all', search: '' };
function parseHash() {
    const h = decodeURIComponent(location.hash.replace(/^#/, ''));
    const m = h.match(/^(ja|en|es)-([a-z]+)$/);
    if (!m)
        return {};
    const section = ALL_SECTIONS.includes(m[2]) ? m[2] : undefined;
    return { lang: m[1], section };
}
const fmtBytes = (n) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.round(n / 1024)} KB`);
// ---------- 主程式 ----------
export default function App() {
    const savedUi = useMemo(() => readJson('la-ui', {}), []);
    const fromHash = useMemo(parseHash, []);
    const [lang, setLang] = useState(fromHash.lang ?? savedUi.lang ?? 'ja');
    const [section, setSection] = useState(fromHash.section ?? savedUi.section ?? 'words');
    const [moreOpen, setMoreOpen] = useState(false);
    const [filtersOpen, setFiltersOpen] = useState(false);
    const [progress, setProgressState] = useState({});
    const [loaded, setLoaded] = useState({});
    const [loadError, setLoadError] = useState({});
    const [loadingBytes, setLoadingBytes] = useState({});
    const [metas, setMetas] = useState({});
    const [totals, setTotals] = useState(() => readJson('la-totals', {}));
    const [filters, setFilters] = useState(EMPTY_FILTERS);
    const [page, setPage] = useState(1);
    const [expandedKey, setExpandedKey] = useState(null);
    const [statsTab, setStatsTab] = useState('daily');
    const [statsCategory, setStatsCategory] = useState('all');
    const [quizResults, setQuizResults] = useState([]);
    const [wordStats, setWordStats] = useState({});
    const [bookmarks, setBookmarks] = useState(() => api.loadBookmarks());
    const [bookmarkFilter, setBookmarkFilter] = useState('all');
    const pendingJump = useRef(null);
    const [activity, setActivity] = useState([]);
    const [dailyRange, setDailyRange] = useState(7);
    const [dailyScope, setDailyScope] = useState('current');
    const [pendingBackup, setPendingBackup] = useState(null);
    const [backupMsg, setBackupMsg] = useState('');
    const [backupText, setBackupText] = useState('');
    const backupFileRef = useRef(null);
    const [bookIdx, setBookIdx] = useState(0);
    const [chapterIdx, setChapterIdx] = useState(0);
    const [quiz, setQuiz] = useState(null);
    const [quizLoading, setQuizLoading] = useState(false);
    const [quizLevel, setQuizLevel] = useState('all');
    const [quizWordType, setQuizWordType] = useState('mixed');
    const [playingKey, setPlayingKey] = useState(null);
    const [sync, setSync] = useState({ state: 'connecting', err: '' });
    const [pets, setPets] = useState(() => api.loadPets());
    const [petBounce, setPetBounce] = useState(0);
    const [buying, setBuying] = useState(null);
    const [petPickOpen, setPetPickOpen] = useState(false);
    const [shopTab, setShopTab] = useState('all');
    const [toasts, setToasts] = useState([]);
    const [theme, setTheme] = useState(() => {
        const t = readJson('la-theme', {});
        return {
            color: typeof t.color === 'string' && (t.color === 'auto' || /^#[0-9a-f]{6}$/i.test(t.color)) ? t.color : 'auto',
            mode: t.mode === 'light' || t.mode === 'dark' ? t.mode : 'system',
        };
    });
    const [themeOpen, setThemeOpen] = useState(false);
    const toastId = useRef(0);
    const mainRef = useRef(null);
    const toast = useCallback((text, pet = false) => {
        const id = ++toastId.current;
        setToasts((t) => [...t.slice(-2), { id, text, pet }]);
        setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 2800);
    }, []);
    // UI 狀態持久化 + 網址 #語言-學習區
    useEffect(() => {
        writeJson('la-ui', { lang, section });
        const h = `#${lang}-${section}`;
        if (location.hash !== h) {
            try {
                history.replaceState(null, '', h);
            }
            catch {
                /* ignore */
            }
        }
    }, [lang, section]);
    useEffect(() => {
        const onHash = () => {
            const p = parseHash();
            if (p.lang)
                setLang(p.lang);
            if (p.section)
                setSection(p.section);
        };
        window.addEventListener('hashchange', onHash);
        return () => window.removeEventListener('hashchange', onHash);
    }, []);
    useEffect(() => writeJson('la-totals', totals), [totals]);
    // 外觀：主題顏色與淺色／深色
    useEffect(() => {
        writeJson('la-theme', theme);
        const root = document.documentElement;
        if (theme.mode === 'system')
            root.style.removeProperty('color-scheme');
        else
            root.style.setProperty('color-scheme', theme.mode);
    }, [theme]);
    // 初始載入 + 雲端同步
    const applyLocal = useCallback((d) => {
        setProgressState(d.progress);
        setQuizResults([...d.quizResults].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)));
        setWordStats(d.wordStats);
        setActivity(d.activity);
        setBookmarks(d.bookmarks);
        setPets(api.loadPets());
    }, []);
    useEffect(() => {
        void Promise.all([api.loadProgress(), api.loadQuizResults()]).then(([prog, results]) => {
            setProgressState(prog);
            setQuizResults(results);
            setActivity(api.backfillActivity(prog, results));
        });
        void api.loadWordStats().then(setWordStats);
        const off = onSyncState((state, err) => setSync({ state, err }));
        void initCloud(applyLocal);
        const onBytes = (key, bytes) => setLoadingBytes((b) => ({ ...b, [key]: bytes }));
        byteListeners.add(onBytes);
        return () => {
            off();
            byteListeners.delete(onBytes);
        };
    }, [applyLocal]);
    const ensureLoaded = useCallback((l, s) => {
        const key = `${l}-${s}`;
        fetchSection(l, s)
            .then((data) => {
            setLoaded((prev) => (prev[key] ? prev : { ...prev, [key]: data }));
            setLoadError((prev) => {
                if (!prev[key])
                    return prev;
                const next = { ...prev };
                delete next[key];
                return next;
            });
            if (data.languageMeta)
                setMetas((prev) => (prev[l] ? prev : { ...prev, [l]: data.languageMeta }));
            const total = s === 'novels'
                ? data.items.reduce((n, b) => n + b.chapters.length, 0)
                : data.items.length;
            setTotals((prev) => (prev[key] === total ? prev : { ...prev, [key]: total }));
        })
            .catch((e) => {
            setLoadError((prev) => ({ ...prev, [key]: e instanceof Error ? e.message : '載入失敗' }));
        });
    }, []);
    // 目前區需要的資料
    useEffect(() => {
        if (section === 'stats' || section === 'review')
            ensureLoaded(lang, 'words');
        else if (section === 'bookmarks')
            BOOKMARK_SECTIONS.forEach((s) => ensureLoaded(lang, s));
        else if (section === 'quiz')
            ['words', 'grammar', 'reading', 'listening'].forEach((s) => ensureLoaded(lang, s));
        else if (section === 'pets') {
            /* 不需教材 */
        }
        else
            ensureLoaded(lang, section);
    }, [lang, section, ensureLoaded]);
    // 背景載入其他語言的小檔，讓語言卡片顯示總數（大檔只在需要時載入）
    useEffect(() => {
        const t = setTimeout(() => {
            for (const l of LANGS)
                for (const s of ['grammar', 'listening', 'reading', 'videos', 'novels']) {
                    if (l.id === 'ja' && s === 'grammar')
                        continue;
                    ensureLoaded(l.id, s);
                }
        }, 2500);
        return () => clearTimeout(t);
    }, [ensureLoaded]);
    useEffect(() => setQuizLevel('all'), [lang]);
    // 切語言/學習區：重置篩選、分頁、展開、測驗、小說位置，停止朗讀
    useEffect(() => {
        setFilters(EMPTY_FILTERS);
        setPage(1);
        setExpandedKey(null);
        setBookIdx(0);
        setChapterIdx(0);
        setQuiz(null);
        setFiltersOpen(false);
        setPlayingKey(null);
        stopSpeaking();
        mainRef.current?.scrollTo?.({ top: 0 });
        window.scrollTo({ top: 0 });
    }, [lang, section]);
    // 重點標記「前往原項目」
    useEffect(() => {
        const jump = pendingJump.current;
        if (!jump || section !== jump.section)
            return;
        const data = loaded[`${lang}-${jump.section}`];
        if (!data)
            return;
        const items = data.items;
        const idx = items.findIndex((it) => it.key === jump.itemKey);
        pendingJump.current = null;
        if (idx >= 0) {
            setPage(Math.floor(idx / PAGE_SIZE) + 1);
            setExpandedKey(jump.itemKey);
            setTimeout(() => document.getElementById(`item-${jump.itemKey}`)?.scrollIntoView({ block: 'center' }), 60);
        }
    }, [section, lang, loaded]);
    // Esc 關閉面板
    useEffect(() => {
        const onKey = (e) => {
            if (e.key === 'Escape') {
                setMoreOpen(false);
                setFiltersOpen(false);
                setThemeOpen(false);
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);
    const langMeta = LANGS.find((l) => l.id === lang) ?? LANGS[0];
    const meta = metas[lang];
    const ttsLocale = meta?.ttsLocale ?? langMeta.ttsLocale;
    const levelLabel = meta?.levelLabel ?? langMeta.levelLabel;
    // 測驗首頁各分類題庫題數
    const quizCounts = useMemo(() => {
        const words = loaded[`${lang}-words`];
        const grammar = loaded[`${lang}-grammar`];
        const reading = loaded[`${lang}-reading`];
        const listening = loaded[`${lang}-listening`];
        if (!words || !grammar || !reading || !listening)
            return null;
        const data = {
            words: words.items,
            grammar: grammar.items,
            reading: reading.items,
            listening: listening.items,
        };
        return Object.fromEntries(QUIZ_CATEGORIES.map((c) => [c.id, quizPoolCount(lang, c.id, data, quizLevel)]));
    }, [lang, quizLevel, loaded]);
    // 聽讀音題進題自動播放一次
    const quizSession = quiz?.session;
    const quizIndex = quiz?.index;
    const quizFinished = quiz?.finished;
    const currentAudio = quiz && !quiz.finished ? quiz.questions[quiz.index]?.audioText : undefined;
    useEffect(() => {
        if (currentAudio)
            speak(currentAudio, ttsLocale);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [quizSession, quizIndex, quizFinished]);
    const isDone = useCallback((l, s, itemKey) => progress[`${l}:${s}:${itemKey}`]?.done === true, [progress]);
    // ---------- 寵物點數 ----------
    const QUIZ_POINTS = 10;
    const unitsDone = useMemo(() => Object.values(progress).filter((v) => v.done).length, [progress]);
    const earned = unitsDone + quizResults.length * QUIZ_POINTS;
    const points = Math.max(0, earned - pets.spent);
    const activePet = PETS.find((p) => p.id === pets.active) ?? PETS[0];
    const activeEquip = pets.equipped[activePet.id] ?? {};
    const toggleDone = useCallback((l, s, itemKey, done) => {
        const key = `${l}:${s}:${itemKey}`;
        const wasDone = progress[key]?.done === true;
        const updatedAt = new Date().toISOString();
        setProgressState((prev) => ({ ...prev, [key]: { done, updatedAt } }));
        api.setProgress(key, done, updatedAt);
        if (done && !wasDone) {
            setActivity(api.recordActivity({
                id: completeEventId(key, updatedAt),
                date: dateKey(new Date(updatedAt)),
                ts: updatedAt,
                lang: l,
                kind: 'complete',
                section: s,
                itemKey,
            }));
            const nextPoints = points + 1;
            setPetBounce((n) => n + 1);
            if (nextPoints > 0 && nextPoints % OUTFIT_COST === 0)
                toast(`${activePet.name}：點數 ${nextPoints}，可以兌換新服裝了！`, true);
            else
                toast(`+1 點　${activePet.name}好開心（共 ${nextPoints} 點）`, true);
        }
    }, [progress, points, activePet, toast]);
    const updatePets = (fn) => setPets((prev) => api.savePets(fn(prev)));
    // 待複習數量、重點標記數量（目前語言）
    const reviewCount = wrongListFrom(wordStats, progress, lang).length;
    const bookmarkTotal = bookmarkCount(bookmarks, lang);
    const toggleBookmark = (s, itemKey) => {
        const next = !isBookmarked(bookmarks, lang, s, itemKey);
        const updatedAt = new Date().toISOString();
        setBookmarks((prev) => ({ ...prev, [`${lang}:${s}:${itemKey}`]: { bookmarked: next, updatedAt } }));
        api.setBookmark(lang, s, itemKey, next, updatedAt);
    };
    const starButton = (s, itemKey, withLabel = false) => {
        const marked = isBookmarked(bookmarks, lang, s, itemKey);
        return (React.createElement("button", { type: "button", className: marked ? (withLabel ? 'btn star on' : 'icon-btn star on') : withLabel ? 'btn star' : 'icon-btn star', "aria-pressed": marked, "aria-label": marked ? '取消重點標記' : '標記為重點', title: marked ? '已標記重點（點按取消）' : '標記為重點', onClick: (e) => {
                e.stopPropagation();
                toggleBookmark(s, itemKey);
            } },
            React.createElement(Icon, { name: "star", fill: marked }),
            withLabel && React.createElement("span", null, marked ? '已標記重點' : '標記重點')));
    };
    const jumpToBookmark = (s, itemKey) => {
        pendingJump.current = { section: s, itemKey };
        selectSection(s);
    };
    const markWordLearned = (wordKey, wrongCount) => {
        toggleDone(lang, 'words', wordKey, true);
        api.setWordLearned(lang, wordKey, true);
        setWordStats((prev) => ({
            ...prev,
            [`${lang}:${wordKey}`]: { wrongCount: prev[`${lang}:${wordKey}`]?.wrongCount ?? wrongCount, learned: true },
        }));
    };
    const doneCountFor = (l, s) => Object.entries(progress).filter(([k, v]) => v.done && k.startsWith(s ? `${l}:${s}:` : `${l}:`)).length;
    const totalFor = (l) => {
        const vals = DATA_SECTIONS.map((s) => totals[`${l}-${s}`]).filter((n) => typeof n === 'number');
        return vals.length === DATA_SECTIONS.length ? vals.reduce((a, b) => a + b, 0) : null;
    };
    const selectLang = (l) => {
        setLang(l);
        setMoreOpen(false);
    };
    const selectSection = (s) => {
        setSection(s);
        setMoreOpen(false);
    };
    const updateFilter = (patch) => {
        setFilters((f) => ({ ...f, ...patch }));
        setPage(1);
    };
    const clearFilters = () => {
        setFilters(EMPTY_FILTERS);
        setPage(1);
    };
    // 目前區 items（列表型四區）
    const listSection = section === 'words' || section === 'grammar' || section === 'reading' || section === 'listening' ? section : null;
    const currentData = listSection ? loaded[`${lang}-${listSection}`] : undefined;
    const currentItems = useMemo(() => (currentData?.items ?? []), [currentData]);
    const countBy = (field) => {
        const map = new Map();
        for (const it of currentItems) {
            const v = it[field];
            if (typeof v === 'string' && v)
                map.set(v, (map.get(v) ?? 0) + 1);
        }
        return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
    };
    const filteredItems = useMemo(() => {
        if (!listSection)
            return [];
        const q = filters.search.trim().toLowerCase();
        return currentItems.filter((it) => {
            const key = String(it.key ?? '');
            if (filters.status === 'done' && !isDone(lang, listSection, key))
                return false;
            if (filters.status === 'undone' && isDone(lang, listSection, key))
                return false;
            if (filters.level !== 'all' && it.level !== filters.level)
                return false;
            if (filters.category !== 'all' && it.category !== filters.category)
                return false;
            if (listSection === 'words') {
                if (filters.pos !== 'all' && it.pos !== filters.pos)
                    return false;
                if (filters.letter !== 'all') {
                    const first = String(it.word ?? '').charAt(0).toUpperCase();
                    if (first !== filters.letter)
                        return false;
                }
            }
            if (q) {
                const hay = [it.word, it.reading, it.meaning, it.title, it.pattern, it.explanation, it.intro]
                    .filter((v) => typeof v === 'string')
                    .join(' ')
                    .toLowerCase();
                if (!hay.includes(q))
                    return false;
            }
            return true;
        });
    }, [currentItems, filters, isDone, lang, listSection]);
    // 匯出成 Markdown 時交出目前篩選後的全部項目（畫面一次只顯示 20 筆）
    useEffect(() => {
        if (!listSection)
            return;
        const onExport = (e) => {
            const rows = filteredItems.map((it) => {
                const row = {};
                for (const [k, v] of [
                    ['項目', it.word ?? it.title],
                    ['讀音', it.reading],
                    ['詞性', it.pos],
                    ['意思', it.meaning],
                    ['等級', it.level],
                    ['分類', it.category],
                    ['例句', it.example],
                    ['例句意思', it.exampleMeaning],
                ]) {
                    if (typeof v === 'string' && v)
                        row[k] = v;
                }
                row['完成'] = isDone(lang, listSection, String(it.key ?? '')) ? '是' : '否';
                return row;
            });
            e.detail?.setRows?.('.cards', rows);
        };
        window.addEventListener('claude:export', onExport);
        return () => window.removeEventListener('claude:export', onExport);
    }, [filteredItems, listSection, lang, isDone]);
    const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));
    const safePage = Math.min(page, totalPages);
    const pageItems = filteredItems.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
    const goPage = (p) => {
        setPage(p);
        setExpandedKey(null);
        document.getElementById('list-top')?.scrollIntoView({ block: 'start' });
    };
    // ---------- 載入狀態 ----------
    const loadingView = (key, retry) => {
        const err = loadError[key];
        if (err) {
            return (React.createElement("div", { className: "empty" },
                React.createElement("p", null,
                    "\u8CC7\u6599\u8F09\u5165\u5931\u6557\uFF08",
                    err,
                    "\uFF09\u3002"),
                React.createElement("button", { type: "button", className: "btn", onClick: retry }, "\u91CD\u8A66")));
        }
        const b = loadingBytes[key];
        return (React.createElement("div", { className: "loading" },
            React.createElement("span", { className: "spinner", "aria-hidden": "true" }),
            React.createElement("span", null,
                "\u8F09\u5165\u6559\u6750\u4E2D",
                b ? `… 已下載 ${fmtBytes(b)}` : '…')));
    };
    // ---------- 篩選列 ----------
    const renderToolbar = () => {
        if (!listSection || !currentData)
            return null;
        const levels = countBy('level');
        const categories = countBy('category');
        const poses = listSection === 'words' ? countBy('pos') : [];
        const letters = listSection === 'words'
            ? [...new Set(currentItems.map((it) => String(it.word ?? '').charAt(0).toUpperCase()).filter(Boolean))].sort()
            : [];
        const active = [];
        if (filters.category !== 'all')
            active.push({ label: filters.category, clear: () => updateFilter({ category: 'all' }) });
        if (filters.pos !== 'all')
            active.push({ label: filters.pos, clear: () => updateFilter({ pos: 'all' }) });
        if (filters.letter !== 'all')
            active.push({ label: `首字 ${filters.letter}`, clear: () => updateFilter({ letter: 'all' }) });
        const anyFilter = filters.status !== 'all' || filters.level !== 'all' || active.length > 0 || filters.search.trim() !== '';
        const doneLabel = listSection === 'words' ? '已學會' : listSection === 'reading' ? '已讀完' : listSection === 'listening' ? '已聽完' : '已完成';
        return (React.createElement("div", { className: "toolbar" },
            React.createElement("div", { className: "tb-row" },
                React.createElement("label", { className: "search" },
                    React.createElement(Icon, { name: "search" }),
                    React.createElement("input", { type: "search", placeholder: listSection === 'words' ? '搜尋單字、讀音或中文意思' : '搜尋標題或內容', value: filters.search, onChange: (e) => updateFilter({ search: e.target.value }), "aria-label": "\u641C\u5C0B" })),
                React.createElement("button", { type: "button", className: filtersOpen || active.length ? 'btn filter-btn on' : 'btn filter-btn', "aria-expanded": filtersOpen, onClick: () => setFiltersOpen((o) => !o) },
                    React.createElement(Icon, { name: "filter" }),
                    React.createElement("span", null, "\u7BE9\u9078"),
                    active.length > 0 && React.createElement("span", { className: "badge-n" }, active.length)),
                React.createElement(Segmented, { label: "\u5B8C\u6210\u72C0\u614B", value: filters.status, onChange: (v) => updateFilter({ status: v }), options: [
                        { value: 'all', label: '全部' },
                        { value: 'undone', label: '未完成' },
                        { value: 'done', label: doneLabel },
                    ] })),
            React.createElement(ChipRow, { scroll: true, label: "\u7B49\u7D1A", value: filters.level, onChange: (v) => updateFilter({ level: v }), options: [{ value: 'all', label: '全部等級', count: currentItems.length }, ...levels.map(([v, n]) => ({ value: v, label: v, count: n }))] }),
            filtersOpen && (React.createElement("div", { className: "filter-panel" },
                React.createElement("div", { className: "fp-group" },
                    React.createElement("h4", null, listSection === 'grammar' ? '文法分類' : '主題'),
                    React.createElement(ChipRow, { value: filters.category, onChange: (v) => updateFilter({ category: v }), options: [{ value: 'all', label: '全部' }, ...categories.map(([v, n]) => ({ value: v, label: v, count: n }))] })),
                listSection === 'words' && (React.createElement(React.Fragment, null,
                    React.createElement("div", { className: "fp-group" },
                        React.createElement("h4", null, "\u8A5E\u6027"),
                        React.createElement(ChipRow, { value: filters.pos, onChange: (v) => updateFilter({ pos: v }), options: [{ value: 'all', label: '全部' }, ...poses.map(([v, n]) => ({ value: v, label: v, count: n }))] })),
                    React.createElement("div", { className: "fp-group" },
                        React.createElement("h4", null, "\u5B57\u6BCD\uFF08\u9996\u5B57\uFF09"),
                        React.createElement(ChipRow, { value: filters.letter, onChange: (v) => updateFilter({ letter: v }), options: [{ value: 'all', label: '全部' }, ...letters.map((v) => ({ value: v, label: v }))] })))),
                React.createElement("div", { className: "fp-foot" },
                    React.createElement("button", { type: "button", className: "btn ghost", onClick: clearFilters }, "\u6E05\u9664\u7BE9\u9078"),
                    React.createElement("button", { type: "button", className: "btn primary", onClick: () => setFiltersOpen(false) }, "\u5B8C\u6210\uFF0C\u67E5\u770B\u7D50\u679C")))),
            React.createElement("div", { className: "tb-meta", id: "list-top" },
                React.createElement("span", { className: "count" },
                    "\u5171 ",
                    React.createElement("strong", null, filteredItems.length),
                    " ",
                    listSection === 'words' ? '個單字' : listSection === 'grammar' ? '課' : listSection === 'reading' ? '篇' : '則',
                    filteredItems.length !== currentItems.length && React.createElement("span", { className: "muted" },
                        "\uFF08\u5168\u90E8 ",
                        currentItems.length,
                        "\uFF09")),
                active.map((a) => (React.createElement("button", { key: a.label, type: "button", className: "pill", onClick: a.clear, "aria-label": `移除篩選 ${a.label}` },
                    a.label,
                    React.createElement(Icon, { name: "x", size: 14 })))),
                anyFilter && (React.createElement("button", { type: "button", className: "link-btn", onClick: clearFilters }, "\u6E05\u9664\u7BE9\u9078")),
                React.createElement("span", { className: "tb-spacer" }),
                React.createElement(PageJump, { compact: true, page: safePage, totalPages: totalPages, onPage: goPage }))));
    };
    // ---------- 列表卡片 ----------
    const doneButton = (s, itemKey, label, doneLabel) => {
        const done = isDone(lang, s, itemKey);
        return (React.createElement("button", { type: "button", className: done ? 'btn done-btn on' : 'btn done-btn', "aria-pressed": done, onClick: (e) => {
                e.stopPropagation();
                toggleDone(lang, s, itemKey, !done);
            } },
            React.createElement(Icon, { name: "check" }),
            React.createElement("span", null, done ? doneLabel : label)));
    };
    const cardShell = (itemKey, head, detail, done, lead, trail) => {
        const expanded = expandedKey === itemKey;
        const toggle = () => setExpandedKey(expanded ? null : itemKey);
        return (React.createElement("article", { key: itemKey, id: `item-${itemKey}`, className: `card${done ? ' is-done' : ''}${expanded ? ' open' : ''}` },
            React.createElement("div", { className: "card-head" },
                lead,
                React.createElement("div", { className: "card-main", role: "button", tabIndex: 0, "aria-expanded": expanded, onClick: toggle, onKeyDown: (e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            toggle();
                        }
                    } }, head),
                React.createElement("div", { className: "trail" },
                    trail,
                    React.createElement("button", { type: "button", className: "icon-btn chev", "aria-label": expanded ? '收合' : '展開', "aria-expanded": expanded, onClick: toggle },
                        React.createElement(Icon, { name: "chevron" })))),
            expanded && React.createElement("div", { className: "card-body" }, detail)));
    };
    const badges = (level, category) => (React.createElement("span", { className: "tags" },
        level && React.createElement("span", { className: "tag lv" }, level),
        category && React.createElement("span", { className: "tag" }, category)));
    const renderWordCard = (raw) => {
        const w = raw;
        const done = isDone(lang, 'words', w.key);
        return cardShell(w.key, React.createElement("div", { className: "word-row" },
            React.createElement("div", { className: "wr-word" },
                React.createElement("span", { className: "w-text", lang: lang }, w.word),
                w.reading && React.createElement("span", { className: "w-read" }, w.reading)),
            React.createElement("div", { className: "wr-mean" },
                w.pos && React.createElement("span", { className: "w-pos" }, w.pos),
                React.createElement("span", { className: "w-mean" }, w.meaning)),
            badges(w.level, w.category)), React.createElement(React.Fragment, null,
            w.example && (React.createElement("div", { className: "example" },
                React.createElement("div", { className: "ex-line" },
                    React.createElement("p", { className: "ex-text", lang: lang }, w.example),
                    React.createElement("button", { type: "button", className: "icon-btn", "aria-label": "\u5538\u4F8B\u53E5", onClick: () => speak(w.example, ttsLocale) },
                        React.createElement(Icon, { name: "speaker" }))),
                w.exampleMeaning && React.createElement("p", { className: "ex-mean" }, w.exampleMeaning))),
            React.createElement("div", { className: "actions" },
                React.createElement("button", { type: "button", className: "btn", onClick: () => speak(w.word, ttsLocale) },
                    React.createElement(Icon, { name: "speaker" }),
                    React.createElement("span", null, "\u5538\u55AE\u5B57")),
                w.example && (React.createElement("button", { type: "button", className: "btn", onClick: () => speak(w.example, ttsLocale) },
                    React.createElement(Icon, { name: "speaker" }),
                    React.createElement("span", null, "\u5538\u4F8B\u53E5"))),
                starButton('words', w.key, true),
                doneButton('words', w.key, '標記為已學會', '已學會'))), done, React.createElement("div", { className: "lead" },
            React.createElement("button", { type: "button", className: done ? 'learned on' : 'learned', "aria-label": done ? '取消已學會' : '標記為已學會', "aria-pressed": done, title: done ? '已學會（點按取消）' : '標記為已學會', onClick: () => toggleDone(lang, 'words', w.key, !done) },
                React.createElement(Icon, { name: "check", size: 16 }))), React.createElement(React.Fragment, null,
            React.createElement("button", { type: "button", className: "icon-btn", "aria-label": `唸 ${w.word}`, onClick: () => speak(w.word, ttsLocale) },
                React.createElement(Icon, { name: "speaker" })),
            starButton('words', w.key)));
    };
    const titleHead = (title, level, category, extra) => (React.createElement("div", { className: "title-row" },
        React.createElement("span", { className: "t-title" }, title),
        extra,
        badges(level, category)));
    const renderGrammarCard = (raw) => {
        const g = raw;
        const done = isDone(lang, 'grammar', g.key);
        return cardShell(g.key, titleHead(g.title, g.level, g.category), React.createElement(React.Fragment, null,
            g.pattern && React.createElement("p", { className: "pattern", lang: lang }, g.pattern),
            g.explanation && React.createElement("p", { className: "prose" }, g.explanation),
            g.examples?.length > 0 && (React.createElement("div", { className: "example" }, g.examples.map((ex, i) => (React.createElement("div", { key: i, className: "ex-item" },
                React.createElement("div", { className: "ex-line" },
                    React.createElement("p", { className: "ex-text", lang: lang }, ex.text),
                    React.createElement("button", { type: "button", className: "icon-btn", "aria-label": "\u6717\u8B80\u4F8B\u53E5", onClick: () => speak(ex.text, ttsLocale) },
                        React.createElement(Icon, { name: "speaker" }))),
                ex.meaning && React.createElement("p", { className: "ex-mean" }, ex.meaning)))))),
            React.createElement(Practice, { questions: g.quiz ?? [] }),
            React.createElement("div", { className: "actions" },
                starButton('grammar', g.key, true),
                doneButton('grammar', g.key, '標記為已完成', '已完成'))), done, React.createElement("div", { className: "lead" },
            React.createElement("span", { className: done ? 'status-dot on' : 'status-dot', title: done ? '已完成' : '未完成' },
                React.createElement(Icon, { name: "check", size: 14 }))), starButton('grammar', g.key));
    };
    const vocabList = (vocab) => vocab && vocab.length > 0 ? (React.createElement("section", { className: "vocab" },
        React.createElement("h4", null, "\u751F\u8A5E"),
        React.createElement("ul", null, vocab.map((v, i) => (React.createElement("li", { key: i },
            React.createElement("button", { type: "button", className: "icon-btn sm", "aria-label": `朗讀 ${v.word}`, onClick: () => speak(v.word, ttsLocale) },
                React.createElement(Icon, { name: "speaker", size: 16 })),
            React.createElement("span", { className: "v-word", lang: lang }, v.word),
            v.reading && React.createElement("span", { className: "v-read" }, v.reading),
            React.createElement("span", { className: "v-mean" }, v.meaning))))))) : null;
    const renderReadingCard = (raw) => {
        const r = raw;
        const done = isDone(lang, 'reading', r.key);
        const playing = playingKey === `r:${r.key}`;
        return cardShell(r.key, titleHead(r.title, r.level, r.category), React.createElement(React.Fragment, null,
            React.createElement("div", { className: "actions top" },
                React.createElement("button", { type: "button", className: "btn primary", onClick: () => playText(`r:${r.key}`, r.body ?? []) },
                    React.createElement(Icon, { name: playing ? 'stop' : 'speaker' }),
                    React.createElement("span", null, playing ? '停止朗讀' : '朗讀全文'))),
            React.createElement("div", { className: "reading", lang: lang }, (r.body ?? []).map((p, i) => (React.createElement("p", { key: i }, p)))),
            vocabList(r.vocab),
            React.createElement(Practice, { questions: r.questions ?? [], title: "\u7406\u89E3\u7DF4\u7FD2" }),
            React.createElement("div", { className: "actions" },
                starButton('reading', r.key, true),
                doneButton('reading', r.key, '標記為已讀完', '已讀完'))), done, React.createElement("div", { className: "lead" },
            React.createElement("span", { className: done ? 'status-dot on' : 'status-dot', title: done ? '已讀完' : '未讀' },
                React.createElement(Icon, { name: "check", size: 14 }))), starButton('reading', r.key));
    };
    const playText = (key, lines) => {
        if (playingKey === key) {
            setPlayingKey(null);
            stopSpeaking();
            return;
        }
        setPlayingKey(key);
        speakLines(lines, ttsLocale, () => setPlayingKey((k) => (k === key ? null : k)));
    };
    const renderListeningCard = (raw) => {
        const item = raw;
        const done = isDone(lang, 'listening', item.key);
        const playing = playingKey === `l:${item.key}`;
        return cardShell(item.key, titleHead(item.title, item.level, item.category), React.createElement(React.Fragment, null,
            item.intro && React.createElement("p", { className: "intro" }, item.intro),
            React.createElement("div", { className: "actions top" },
                React.createElement("button", { type: "button", className: "btn primary", onClick: () => playText(`l:${item.key}`, (item.script ?? []).map((l) => l.text)) },
                    React.createElement(Icon, { name: playing ? 'stop' : 'play', fill: !playing }),
                    React.createElement("span", null, playing ? '停止播放' : '播放全部'))),
            React.createElement("div", { className: "script", lang: lang }, (item.script ?? []).map((line, i) => (React.createElement("div", { key: i, className: "line" },
                line.speaker && React.createElement("span", { className: "speaker" }, line.speaker),
                React.createElement("p", null, line.text),
                React.createElement("button", { type: "button", className: "icon-btn sm", "aria-label": "\u6717\u8B80\u9019\u4E00\u884C", onClick: () => speak(line.text, ttsLocale) },
                    React.createElement(Icon, { name: "speaker", size: 16 })))))),
            React.createElement(Practice, { questions: item.questions ?? [], title: "\u7406\u89E3\u7DF4\u7FD2" }),
            React.createElement("div", { className: "actions" },
                starButton('listening', item.key, true),
                doneButton('listening', item.key, '標記為已聽完', '已聽完'))), done, React.createElement("div", { className: "lead" },
            React.createElement("span", { className: done ? 'status-dot on' : 'status-dot', title: done ? '已聽完' : '未聽' },
                React.createElement(Icon, { name: "check", size: 14 }))), starButton('listening', item.key));
    };
    const renderListSection = () => {
        if (!listSection)
            return null;
        const key = `${lang}-${listSection}`;
        if (!currentData)
            return loadingView(key, () => ensureLoaded(lang, listSection));
        const renderCard = listSection === 'words'
            ? renderWordCard
            : listSection === 'grammar'
                ? renderGrammarCard
                : listSection === 'reading'
                    ? renderReadingCard
                    : renderListeningCard;
        return (React.createElement(React.Fragment, null,
            renderToolbar(),
            pageItems.length === 0 ? (React.createElement("div", { className: "empty" },
                React.createElement("p", null, "\u6C92\u6709\u7B26\u5408\u7BE9\u9078\u689D\u4EF6\u7684\u5167\u5BB9\u3002"),
                React.createElement("button", { type: "button", className: "btn", onClick: clearFilters }, "\u6E05\u9664\u7BE9\u9078"))) : (React.createElement("div", { className: listSection === 'words' ? 'cards words' : 'cards' }, pageItems.map(renderCard))),
            React.createElement(Pagination, { page: safePage, totalPages: totalPages, onPage: goPage })));
    };
    // ---------- 影片 ----------
    const renderVideos = () => {
        const data = loaded[`${lang}-videos`];
        if (!data)
            return loadingView(`${lang}-videos`, () => ensureLoaded(lang, 'videos'));
        const videos = data.items;
        return (React.createElement(React.Fragment, null,
            React.createElement("p", { className: "count" },
                "\u5171 ",
                React.createElement("strong", null, videos.length),
                " \u652F\u5F71\u7247\uFF0C\u9EDE\u5361\u7247\u5728 YouTube \u958B\u555F"),
            React.createElement("div", { className: "video-grid" }, videos.map((v, i) => {
                const done = isDone(lang, 'videos', v.key);
                const safeUrl = typeof v.url === 'string' && v.url.startsWith('https://') ? v.url : undefined;
                return (React.createElement("article", { key: v.key, className: done ? 'video is-done' : 'video' },
                    React.createElement("a", { href: safeUrl, target: "_blank", rel: "noreferrer", className: `poster p${i % 4}` },
                        React.createElement("span", { className: "poster-glyph", "aria-hidden": "true" }, langMeta.icon),
                        React.createElement("span", { className: "poster-play", "aria-hidden": "true" },
                            React.createElement(Icon, { name: "play", size: 22, fill: true })),
                        v.level && React.createElement("span", { className: "tag lv on-poster" }, v.level),
                        done && (React.createElement("span", { className: "poster-done" },
                            React.createElement(Icon, { name: "check", size: 14 }),
                            " \u5DF2\u770B\u5B8C"))),
                    React.createElement("div", { className: "video-info" },
                        v.focus && React.createElement("p", { className: "video-focus" }, v.focus),
                        React.createElement("h3", { className: "video-title" },
                            React.createElement("a", { href: safeUrl, target: "_blank", rel: "noreferrer" }, v.title)),
                        v.channel && React.createElement("p", { className: "muted" }, v.channel),
                        React.createElement("div", { className: "actions" },
                            React.createElement("a", { className: "btn", href: safeUrl, target: "_blank", rel: "noreferrer" },
                                React.createElement(Icon, { name: "external" }),
                                React.createElement("span", null, "\u5728 YouTube \u89C0\u770B")),
                            doneButton('videos', v.key, '標記為已看完', '已看完')))));
            }))));
    };
    // ---------- 小說 ----------
    const renderNovels = () => {
        const data = loaded[`${lang}-novels`];
        if (!data)
            return loadingView(`${lang}-novels`, () => ensureLoaded(lang, 'novels'));
        const books = data.items;
        if (books.length === 0)
            return React.createElement("p", { className: "empty" }, "\u5C1A\u7121\u5C0F\u8AAA\u3002");
        const book = books[Math.min(bookIdx, books.length - 1)];
        const chapters = book.chapters ?? [];
        const chIdx = Math.max(0, Math.min(chapterIdx, chapters.length - 1));
        const chapter = chapters[chIdx];
        const readCount = chapters.filter((c) => isDone(lang, 'novels', c.key)).length;
        const pct = chapters.length ? Math.round((readCount / chapters.length) * 100) : 0;
        const goChapter = (i) => {
            setChapterIdx(i);
            document.getElementById('chapter-top')?.scrollIntoView({ block: 'start' });
        };
        return (React.createElement("div", { className: "novel" },
            React.createElement("div", { className: "book-tabs", role: "tablist", "aria-label": "\u9078\u64C7\u5C0F\u8AAA" }, books.map((b, i) => (React.createElement("button", { key: b.key ?? b.title, type: "button", role: "tab", "aria-selected": i === bookIdx, className: i === bookIdx ? 'book-tab on' : 'book-tab', onClick: () => {
                    setBookIdx(i);
                    setChapterIdx(0);
                } },
                React.createElement(Icon, { name: "book" }),
                React.createElement("span", null, b.title))))),
            React.createElement("div", { className: "novel-layout" },
                React.createElement("aside", { className: "novel-side" },
                    React.createElement("div", { className: "book-card" },
                        React.createElement("h3", { lang: lang }, book.title),
                        React.createElement("p", { className: "muted" },
                            book.author,
                            book.level && React.createElement("span", { className: "tag lv" }, book.level)),
                        book.blurb && React.createElement("p", { className: "blurb" }, book.blurb),
                        React.createElement("div", { className: "bar", role: "progressbar", "aria-valuenow": pct, "aria-valuemin": 0, "aria-valuemax": 100 },
                            React.createElement("div", { className: "bar-fill", style: { width: `${pct}%` } })),
                        React.createElement("p", { className: "muted small" },
                            "\u5DF2\u8B80 ",
                            readCount,
                            " / ",
                            chapters.length,
                            " \u7AE0\uFF08",
                            pct,
                            "%\uFF09")),
                    React.createElement("ol", { className: "ch-list", role: "tablist", "aria-label": "\u9078\u64C7\u7AE0\u7BC0" }, chapters.map((c, i) => (React.createElement("li", { key: c.key },
                        React.createElement("button", { type: "button", role: "tab", "aria-selected": i === chIdx, className: i === chIdx ? 'ch on' : 'ch', onClick: () => goChapter(i) },
                            React.createElement("span", { className: isDone(lang, 'novels', c.key) ? 'status-dot on' : 'status-dot' },
                                React.createElement(Icon, { name: "check", size: 12 })),
                            React.createElement("span", { lang: lang }, c.title)))))),
                    React.createElement(ChapterJump, { total: chapters.length, current: chIdx + 1, onJump: (n) => goChapter(n - 1) })),
                chapter && (React.createElement("article", { className: "chapter", id: "chapter-top" },
                    React.createElement("p", { className: "muted small" },
                        "\u7B2C ",
                        chIdx + 1,
                        " \u7AE0\uFF0C\u5171 ",
                        chapters.length,
                        " \u7AE0"),
                    React.createElement("h3", { lang: lang }, chapter.title),
                    React.createElement("div", { className: "chapter-text", lang: lang }, (chapter.paragraphs ?? []).map((p, i) => (React.createElement("p", { key: i }, p)))),
                    vocabList(chapter.vocab),
                    React.createElement("div", { className: "chapter-nav" },
                        React.createElement("button", { type: "button", className: "btn", disabled: chIdx <= 0, onClick: () => goChapter(chIdx - 1) },
                            React.createElement(Icon, { name: "left" }),
                            React.createElement("span", null, "\u4E0A\u4E00\u7AE0")),
                        doneButton('novels', chapter.key, '標記本章已讀', '本章已讀'),
                        React.createElement("button", { type: "button", className: "btn", disabled: chIdx >= chapters.length - 1, onClick: () => goChapter(chIdx + 1) },
                            React.createElement("span", null, "\u4E0B\u4E00\u7AE0"),
                            React.createElement(Icon, { name: "right" }))))))));
    };
    // ---------- 測驗 ----------
    const startQuiz = async (category, level = quizLevel, wordType = quizWordType) => {
        setQuizLoading(true);
        try {
            const [words, grammar, reading, listening] = await Promise.all([
                fetchSection(lang, 'words'),
                fetchSection(lang, 'grammar'),
                fetchSection(lang, 'reading'),
                fetchSection(lang, 'listening'),
            ]);
            ['words', 'grammar', 'reading', 'listening'].forEach((s) => ensureLoaded(lang, s));
            const questions = generateQuiz(lang, category, {
                words: words.items,
                grammar: grammar.items,
                reading: reading.items,
                listening: listening.items,
            }, { level, wordType });
            if (questions.length === 0) {
                setQuiz(null);
                toast('此難度沒有題目，請換一個難度。');
                return;
            }
            setQuiz({ category, questions, index: 0, picked: questions.map(() => null), finished: false, saved: false, level, wordType, session: Date.now() });
        }
        catch {
            setQuiz(null);
            toast('測驗資料載入失敗，請稍後再試。');
        }
        finally {
            setQuizLoading(false);
        }
    };
    const finishQuiz = (q) => {
        const score = q.questions.reduce((n, question, i) => n + (q.picked[i] === question.answer ? 1 : 0), 0);
        stopSpeaking();
        const result = {
            language: lang,
            category: q.category,
            score,
            total: q.questions.length,
            createdAt: new Date().toISOString(),
            level: q.level,
        };
        const wordAnswers = q.questions
            .map((question, i) => (question.wordKey ? { wordKey: question.wordKey, correct: q.picked[i] === question.answer } : null))
            .filter((v) => v !== null);
        api.saveQuiz(result, wordAnswers);
        setActivity(api.recordActivity({
            id: quizEventId(result),
            date: dateKey(new Date(result.createdAt)),
            ts: result.createdAt,
            lang,
            kind: 'quiz',
            category: q.category,
            score,
            total: q.questions.length,
        }));
        setQuiz({ ...q, finished: true, saved: true });
        setPetBounce((n) => n + 1);
        toast(`完成測驗 +${QUIZ_POINTS} 點　${activePet.name}好開心（共 ${points + QUIZ_POINTS} 點）`, true);
        void api.loadQuizResults().then(setQuizResults);
        void api.loadWordStats().then(setWordStats);
    };
    const pick = (oi) => setQuiz((prev) => {
        if (!prev || prev.finished || prev.picked[prev.index] !== null)
            return prev;
        const picked = [...prev.picked];
        picked[prev.index] = oi;
        return { ...prev, picked };
    });
    const nextQuestion = () => {
        if (!quiz)
            return;
        if (quiz.index === quiz.questions.length - 1)
            finishQuiz(quiz);
        else
            setQuiz({ ...quiz, index: quiz.index + 1 });
    };
    // 鍵盤：1–4 選答案、Enter 下一題
    useEffect(() => {
        if (section !== 'quiz' || !quiz || quiz.finished)
            return;
        const onKey = (e) => {
            const t = e.target;
            if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA'))
                return;
            const q = quiz.questions[quiz.index];
            if (!q)
                return;
            const n = parseInt(e.key, 10);
            if (n >= 1 && n <= q.options.length && quiz.picked[quiz.index] === null) {
                e.preventDefault();
                pick(n - 1);
            }
            else if (e.key === 'Enter' && quiz.picked[quiz.index] !== null) {
                e.preventDefault();
                nextQuestion();
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    });
    const renderQuiz = () => {
        if (quizLoading)
            return (React.createElement("div", { className: "loading" },
                React.createElement("span", { className: "spinner", "aria-hidden": "true" }),
                React.createElement("span", null, "\u51FA\u984C\u4E2D\u2026")));
        if (!quiz) {
            const quizLoadError = ['words', 'grammar', 'reading', 'listening'].map((s) => loadError[`${lang}-${s}`]).find(Boolean);
            return (React.createElement("div", { className: "quiz-menu" },
                React.createElement("div", { className: "step" },
                    React.createElement("h3", null,
                        React.createElement("span", { className: "step-n" }, "1"),
                        "\u9078\u64C7\u96E3\u5EA6"),
                    React.createElement(ChipRow, { options: [{ value: 'all', label: '全部等級' }, ...QUIZ_LEVELS[lang].map((l) => ({ value: l, label: l }))], value: quizLevel, onChange: setQuizLevel })),
                React.createElement("div", { className: "step" },
                    React.createElement("h3", null,
                        React.createElement("span", { className: "step-n" }, "2"),
                        "\u55AE\u5B57\u6E2C\u9A57\u984C\u578B"),
                    React.createElement(ChipRow, { options: ['mixed', 'wordToMeaning', 'meaningToWord', 'listen'].map((t) => ({ value: t, label: wordTypeLabel(t, langMeta.name) })), value: quizWordType, onChange: (v) => setQuizWordType(v) }),
                    React.createElement("p", { className: "muted small" }, "\u984C\u578B\u53EA\u5957\u7528\u65BC\u55AE\u5B57\u6E2C\u9A57\u3002")),
                React.createElement("div", { className: "step" },
                    React.createElement("h3", null,
                        React.createElement("span", { className: "step-n" }, "3"),
                        "\u9078\u64C7\u5206\u985E\u958B\u59CB"),
                    quizLoadError && !quizCounts && React.createElement("p", { className: "note warn" },
                        "\u984C\u5EAB\u8CC7\u6599\u8F09\u5165\u5931\u6557\uFF08",
                        quizLoadError,
                        "\uFF09\uFF0C\u8ACB\u7A0D\u5F8C\u518D\u8A66\u3002"),
                    React.createElement("div", { className: "quiz-cats" }, QUIZ_CATEGORIES.map((c) => {
                        const count = quizCounts?.[c.id];
                        const disabled = count === undefined || count === 0;
                        return (React.createElement("button", { key: c.id, type: "button", className: "quiz-cat", disabled: disabled, onClick: () => void startQuiz(c.id) },
                            React.createElement("span", { className: "qc-glyph", "aria-hidden": "true" },
                                React.createElement(SecIcon, { id: c.id, size: 28 })),
                            React.createElement("span", { className: "qc-title" },
                                c.label,
                                "\u6E2C\u9A57"),
                            React.createElement("span", { className: "qc-count" }, count === undefined
                                ? `題庫載入中${loadingBytes[`${lang}-words`] && !loaded[`${lang}-words`] ? `（${fmtBytes(loadingBytes[`${lang}-words`])}）` : '…'}`
                                : count === 0
                                    ? '此難度無題'
                                    : `題庫 ${count} 題${count < 10 ? ` · 將出 ${count} 題` : ''}`)));
                    })),
                    React.createElement("p", { className: "muted small" }, "\u6BCF\u4EFD 10 \u984C\u56DB\u9078\u4E00\uFF08\u984C\u5EAB\u4E0D\u8DB3 10 \u984C\u6642\u51FA\u5168\u90E8\u984C\u6578\uFF09\uFF0C\u7B54\u5B8C\u81EA\u52D5\u5132\u5B58\u6210\u7E3E\uFF0C\u6BCF\u505A\u5B8C\u4E00\u4EFD\u5BF5\u7269\u5F97 10 \u9EDE\u3002\u4F5C\u7B54\u6642\u53EF\u7528\u9375\u76E4 1\u20134 \u9078\u7B54\u3001Enter \u4E0B\u4E00\u984C\u3002"))));
        }
        const levelText = quiz.level === 'all' ? '全部等級' : quiz.level;
        const typeText = quiz.category === 'words' ? ` · ${wordTypeLabel(quiz.wordType, langMeta.name)}` : '';
        const catLabel = QUIZ_CATEGORIES.find((c) => c.id === quiz.category)?.label ?? '';
        if (quiz.finished) {
            const score = quiz.questions.reduce((n, question, i) => n + (quiz.picked[i] === question.answer ? 1 : 0), 0);
            const pct = quiz.questions.length ? Math.round((score / quiz.questions.length) * 100) : 0;
            return (React.createElement("div", { className: "quiz-result" },
                React.createElement("div", { className: "result-hero" },
                    React.createElement("div", { className: "ring", style: { '--p': `${pct}` } },
                        React.createElement("span", { className: "ring-num" },
                            pct,
                            "%")),
                    React.createElement("div", null,
                        React.createElement("p", { className: "muted" },
                            langMeta.name,
                            catLabel,
                            "\u6E2C\u9A57\u7D50\u679C\uFF08\u96E3\u5EA6\uFF1A",
                            levelText,
                            typeText,
                            "\uFF09"),
                        React.createElement("h3", { className: "result-score" },
                            score,
                            " / ",
                            quiz.questions.length),
                        React.createElement("p", { className: "muted small" }, quiz.saved ? `成績已自動儲存，可到「統計與備份」查看。這份測驗讓${activePet.name}得到 ${QUIZ_POINTS} 點。` : ''),
                        React.createElement("div", { className: "actions" },
                            React.createElement("button", { type: "button", className: "btn primary", onClick: () => void startQuiz(quiz.category, quiz.level, quiz.wordType) }, "\u91CD\u65B0\u6E2C\u9A57"),
                            React.createElement("button", { type: "button", className: "btn", onClick: () => setQuiz(null) }, "\u56DE\u6E2C\u9A57\u9078\u55AE"))),
                    React.createElement(PetArt, { pet: activePet.id, equipped: activeEquip, size: 110, bounce: pct >= 60, label: `${activePet.name}陪你測驗` })),
                React.createElement("ol", { className: "review-list" }, quiz.questions.map((question, i) => {
                    const ok = quiz.picked[i] === question.answer;
                    return (React.createElement("li", { key: i, className: ok ? 'rv ok' : 'rv ng' },
                        React.createElement("span", { className: "rv-mark", "aria-label": ok ? '答對' : '答錯' },
                            React.createElement(Icon, { name: ok ? 'check' : 'x', size: 16 })),
                        React.createElement("div", null,
                            React.createElement("p", { className: "rv-q" },
                                i + 1,
                                ". ",
                                question.q),
                            React.createElement("p", null,
                                "\u4F60\u7684\u7B54\u6848\uFF1A",
                                quiz.picked[i] !== null ? question.options[quiz.picked[i]] : '（未作答）',
                                !ok && React.createElement(React.Fragment, null,
                                    "\uFF1B\u6B63\u78BA\u7B54\u6848\uFF1A",
                                    React.createElement("strong", null, question.options[question.answer]))),
                            question.explain && React.createElement("p", { className: "muted" }, question.explain),
                            question.source && React.createElement("p", { className: "muted small" },
                                "\u51FA\u8655\uFF1A",
                                question.source))));
                }))));
        }
        const question = quiz.questions[quiz.index];
        if (!question)
            return React.createElement("p", { className: "empty" }, "\u6C92\u6709\u984C\u76EE\u3002");
        const sel = quiz.picked[quiz.index];
        const isLast = quiz.index === quiz.questions.length - 1;
        return (React.createElement("div", { className: "quiz-play" },
            React.createElement("div", { className: "qp-top" },
                React.createElement("button", { type: "button", className: "link-btn", onClick: () => setQuiz(null) },
                    React.createElement(Icon, { name: "left", size: 16 }),
                    " \u96E2\u958B"),
                React.createElement("span", { className: "muted small" },
                    langMeta.name,
                    catLabel,
                    "\u6E2C\u9A57 \u00B7 \u96E3\u5EA6\uFF1A",
                    levelText,
                    typeText),
                React.createElement("span", { className: "qp-count" },
                    quiz.index + 1,
                    " / ",
                    quiz.questions.length)),
            React.createElement("div", { className: "bar" },
                React.createElement("div", { className: "bar-fill", style: { width: `${((quiz.index + (sel !== null ? 1 : 0)) / quiz.questions.length) * 100}%` } })),
            React.createElement("div", { className: "qp-card" },
                React.createElement("p", { className: "qp-stem", lang: lang }, question.q),
                question.kind === 'listen' && question.audioText && (React.createElement("button", { type: "button", className: "btn primary listen-btn", onClick: () => speak(question.audioText, ttsLocale) },
                    React.createElement(Icon, { name: "speaker" }),
                    React.createElement("span", null, "\u64AD\u653E\u8B80\u97F3"))),
                React.createElement("div", { className: "opts quiz-opts" }, question.options.map((opt, oi) => {
                    let cls = 'opt';
                    if (sel !== null) {
                        if (oi === question.answer)
                            cls += ' ok';
                        else if (oi === sel)
                            cls += ' ng';
                        else
                            cls += ' dim';
                    }
                    return (React.createElement("button", { key: oi, type: "button", className: cls, disabled: sel !== null, onClick: () => pick(oi) },
                        React.createElement("span", { className: "opt-l" }, LETTERS[oi]),
                        React.createElement("span", { className: "opt-t", lang: lang }, opt)));
                })),
                sel !== null && (React.createElement("div", { className: "qp-foot" },
                    React.createElement("p", { className: sel === question.answer ? 'fb ok' : 'fb ng' },
                        React.createElement("strong", null, sel === question.answer ? '答對了！' : `答錯了，正確答案：${question.options[question.answer]}`),
                        question.explain ? React.createElement("span", null,
                            " ",
                            question.explain) : null),
                    React.createElement("button", { type: "button", className: "btn primary", onClick: nextQuestion },
                        isLast ? '看結果' : '下一題',
                        React.createElement(Icon, { name: "right" })))))));
    };
    // ---------- 待複習 ----------
    const renderWrongItems = (wrongList, wordByKey) => (React.createElement("ul", { className: "rows" }, wrongList.map(({ wordKey, wrongCount }) => {
        const w = wordByKey.get(wordKey);
        return (React.createElement("li", { key: wordKey, className: "row" },
            React.createElement("div", { className: "row-main" },
                React.createElement("p", null,
                    React.createElement("span", { className: "w-text sm", lang: lang }, w?.word ?? wordKey),
                    w?.reading && React.createElement("span", { className: "w-read" }, w.reading),
                    w?.meaning && React.createElement("span", { className: "w-mean" }, w.meaning),
                    w?.level && React.createElement("span", { className: "tag lv" }, w.level),
                    React.createElement("span", { className: "tag warn" },
                        "\u7B54\u932F ",
                        wrongCount,
                        " \u6B21")),
                w?.example && (React.createElement("p", { className: "muted small", lang: lang },
                    w.example,
                    w.exampleMeaning && `（${w.exampleMeaning}）`))),
            React.createElement("div", { className: "row-actions" },
                React.createElement("button", { type: "button", className: "btn", onClick: () => speak(w?.reading || w?.word || wordKey, ttsLocale) },
                    React.createElement(Icon, { name: "speaker" }),
                    React.createElement("span", null, "\u64AD\u653E\u8B80\u97F3")),
                React.createElement("button", { type: "button", className: "btn done-btn", onClick: () => markWordLearned(wordKey, wrongCount) },
                    React.createElement(Icon, { name: "check" }),
                    React.createElement("span", null, "\u6A19\u8A18\u70BA\u5DF2\u5B78\u6703")))));
    })));
    const renderReview = () => {
        const wordsData = loaded[`${lang}-words`];
        const words = (wordsData?.items ?? []);
        const wordByKey = new Map(words.map((w) => [w.key, w]));
        const wrongList = wrongListFrom(wordStats, progress, lang);
        return (React.createElement("div", { className: "panel" },
            React.createElement("div", { className: "panel-head" },
                React.createElement("div", null,
                    React.createElement("h3", null,
                        wrongList.length,
                        " \u500B\u55AE\u5B57\u5F85\u8907\u7FD2"),
                    React.createElement("p", { className: "muted small" }, "\u6E2C\u9A57\u7B54\u932F\u7684\u55AE\u5B57\u6703\u51FA\u73FE\u5728\u9019\u88E1\uFF1B\u6A19\u8A18\u70BA\u5DF2\u5B78\u6703\u6216\u5728\u6E2C\u9A57\u4E2D\u7B54\u5C0D\u5F8C\u81EA\u52D5\u79FB\u51FA\u3002")),
                React.createElement("button", { type: "button", className: "btn primary", onClick: () => selectSection('quiz') }, "\u524D\u5F80\u6E2C\u9A57\u8907\u7FD2")),
            !wordsData ? (loadingView(`${lang}-words`, () => ensureLoaded(lang, 'words'))) : wrongList.length === 0 ? (React.createElement("div", { className: "empty happy" },
                React.createElement(PetArt, { pet: activePet.id, equipped: activeEquip, size: 100 }),
                React.createElement("p", null, "\u76EE\u524D\u6C92\u6709\u7B54\u932F\u5F85\u8907\u7FD2\u7684\u55AE\u5B57\uFF0C\u505A\u5F97\u5F88\u597D\uFF01"))) : (renderWrongItems(wrongList, wordByKey))));
    };
    // ---------- 重點標記 ----------
    const renderBookmarks = () => {
        const refs = bookmarkedRefs(bookmarks, lang);
        const groups = groupBookmarks(refs).filter((g) => bookmarkFilter === 'all' || g.section === bookmarkFilter);
        const itemBySectionKey = (sec, itemKey) => {
            const data = loaded[`${lang}-${sec}`];
            const items = (data?.items ?? []);
            return items.find((it) => it.key === itemKey);
        };
        const allLoaded = BOOKMARK_SECTIONS.every((sec) => loaded[`${lang}-${sec}`]);
        return (React.createElement("div", { className: "panel" },
            React.createElement("div", { className: "panel-head" },
                React.createElement("div", null,
                    React.createElement("h3", null,
                        refs.length,
                        " \u500B\u91CD\u9EDE\u9805\u76EE"),
                    React.createElement("p", { className: "muted small" }, "\u5728\u55AE\u5B57\u3001\u6587\u6CD5\u3001\u807D\u529B\u3001\u95B1\u8B80\u9EDE\u661F\u865F\u5373\u53EF\u6A19\u8A18\u91CD\u9EDE\uFF1B\u518D\u9EDE\u4E00\u6B21\u661F\u865F\u6216\u6309\u300C\u53D6\u6D88\u6A19\u8A18\u300D\u79FB\u9664\u3002"))),
            React.createElement(ChipRow, { value: bookmarkFilter, onChange: setBookmarkFilter, options: [
                    { value: 'all', label: '全部', count: refs.length },
                    ...BOOKMARK_SECTIONS.map((sec) => ({ value: sec, label: SECTION_LABELS[sec], count: refs.filter((r) => r.section === sec).length })),
                ] }),
            !allLoaded ? (loadingView(`${lang}-words`, () => BOOKMARK_SECTIONS.forEach((s) => ensureLoaded(lang, s)))) : refs.length === 0 ? (React.createElement("p", { className: "empty" }, "\u5C1A\u672A\u6A19\u8A18\u4EFB\u4F55\u91CD\u9EDE\u9805\u76EE\uFF0C\u53BB\u55AE\u5B57\u6216\u6587\u6CD5\u5217\u8868\u9EDE\u661F\u865F\u8A66\u8A66\u3002")) : groups.length === 0 ? (React.createElement("p", { className: "empty" }, "\u9019\u500B\u5206\u985E\u76EE\u524D\u6C92\u6709\u91CD\u9EDE\u6A19\u8A18\u3002")) : (groups.map((g) => (React.createElement("section", { key: g.section, className: "bm-group" },
                React.createElement("h4", null,
                    SECTION_LABELS[g.section],
                    "\uFF08",
                    g.refs.length,
                    "\uFF09"),
                React.createElement("ul", { className: "rows" }, g.refs.map((ref) => {
                    const it = itemBySectionKey(ref.section, ref.itemKey);
                    const w = ref.section === 'words' ? it : undefined;
                    const title = w ? w.word : typeof it?.title === 'string' ? it.title : ref.itemKey;
                    const level = typeof it?.level === 'string' ? it.level : undefined;
                    return (React.createElement("li", { key: ref.key, className: "row" },
                        React.createElement("div", { className: "row-main" },
                            React.createElement("p", null,
                                React.createElement("span", { className: "w-text sm", lang: lang }, title),
                                w?.reading && React.createElement("span", { className: "w-read" }, w.reading),
                                w?.meaning && React.createElement("span", { className: "w-mean" }, w.meaning),
                                level && React.createElement("span", { className: "tag lv" }, level)),
                            w?.example && (React.createElement("p", { className: "muted small", lang: lang },
                                w.example,
                                w.exampleMeaning && `（${w.exampleMeaning}）`))),
                        React.createElement("div", { className: "row-actions" },
                            w && (React.createElement("button", { type: "button", className: "btn", onClick: () => speak(w.reading || w.word, ttsLocale) },
                                React.createElement(Icon, { name: "speaker" }),
                                React.createElement("span", null, "\u64AD\u653E\u8B80\u97F3"))),
                            React.createElement("button", { type: "button", className: "btn", onClick: () => jumpToBookmark(ref.section, ref.itemKey) },
                                React.createElement("span", null, "\u524D\u5F80\u539F\u9805\u76EE"),
                                React.createElement(Icon, { name: "right" })),
                            React.createElement("button", { type: "button", className: "btn ghost", onClick: () => toggleBookmark(ref.section, ref.itemKey) }, "\u53D6\u6D88\u6A19\u8A18"))));
                }))))))));
    };
    // ---------- 統計：每日進度 ----------
    const pctText = (score, total) => (total ? `${Math.round((score / total) * 100)}%` : '—');
    const renderDaily = () => {
        const scopeLang = dailyScope === 'all' ? 'all' : lang;
        const summary = summarizeDaily(activity, { lang: scopeLang, days: dailyRange, today: dateKey(new Date()) });
        const maxBar = Math.max(1, ...summary.days.map((d) => Math.max(d.completed, d.quizCount)));
        return (React.createElement("div", { className: "panel" },
            React.createElement("div", { className: "panel-head wrap" },
                React.createElement("h3", null,
                    "\u6BCF\u65E5\u5B78\u7FD2\u9032\u5EA6\uFF08",
                    dailyScope === 'all' ? '三語合計' : langMeta.name,
                    "\uFF09"),
                React.createElement("div", { className: "controls" },
                    React.createElement(Segmented, { value: dailyScope, onChange: setDailyScope, options: [
                            { value: 'current', label: `目前語言（${langMeta.name}）` },
                            { value: 'all', label: '三語合計' },
                        ] }),
                    React.createElement(Segmented, { value: String(dailyRange), onChange: (v) => setDailyRange(Number(v)), options: [
                            { value: '7', label: '近 7 天' },
                            { value: '14', label: '近 14 天' },
                            { value: '30', label: '近 30 天' },
                        ] }))),
            React.createElement("div", { className: "stat-grid" },
                React.createElement("div", { className: "stat hero-stat" },
                    React.createElement("span", { className: "stat-num" }, summary.streak),
                    React.createElement("span", null, "\u9023\u7E8C\u5B78\u7FD2\u5929\u6578")),
                React.createElement("div", { className: "stat" },
                    React.createElement("span", { className: "stat-num" }, summary.today.completed),
                    React.createElement("span", null, "\u4ECA\u65E5\u5B8C\u6210\u9805\u76EE")),
                React.createElement("div", { className: "stat" },
                    React.createElement("span", { className: "stat-num" }, summary.today.quizCount),
                    React.createElement("span", null,
                        "\u4ECA\u65E5\u6E2C\u9A57\uFF08\u7B54\u5C0D ",
                        summary.today.quizScore,
                        "/",
                        summary.today.quizTotal,
                        "\uFF09")),
                React.createElement("div", { className: "stat" },
                    React.createElement("span", { className: "stat-num" }, summary.rangeCompleted),
                    React.createElement("span", null,
                        "\u8FD1 ",
                        dailyRange,
                        " \u5929\u5B8C\u6210")),
                React.createElement("div", { className: "stat" },
                    React.createElement("span", { className: "stat-num" }, summary.rangeQuizCount),
                    React.createElement("span", null,
                        "\u8FD1 ",
                        dailyRange,
                        " \u5929\u6E2C\u9A57\uFF08\u7B54\u5C0D\u7387 ",
                        pctText(summary.rangeQuizScore, summary.rangeQuizTotal),
                        "\uFF09"))),
            React.createElement("div", { className: `chart days-${dailyRange}`, role: "img", "aria-label": `近 ${dailyRange} 天每日完成項目與測驗份數長條圖` }, summary.days.map((d) => (React.createElement("div", { key: d.date, className: "col", title: `${d.date}：完成 ${d.completed} 項、測驗 ${d.quizCount} 份` },
                React.createElement("div", { className: "col-bars" },
                    React.createElement("div", { className: "cb complete", style: { height: `${Math.max(d.completed ? 6 : 0, (d.completed / maxBar) * 100)}%` } }),
                    React.createElement("div", { className: "cb quiz", style: { height: `${Math.max(d.quizCount ? 6 : 0, (d.quizCount / maxBar) * 100)}%` } })),
                React.createElement("span", { className: "col-date" }, d.date.slice(5).replace('-', '/')))))),
            React.createElement("p", { className: "legend" },
                React.createElement("span", { className: "sw complete" }),
                " \u5B8C\u6210\u9805\u76EE\u3000",
                React.createElement("span", { className: "sw quiz" }),
                " \u6E2C\u9A57\u4EFD\u6578"),
            React.createElement("div", { className: "scroll" },
                React.createElement("table", { className: "table stack" },
                    React.createElement("thead", null,
                        React.createElement("tr", null,
                            React.createElement("th", null, "\u65E5\u671F"),
                            React.createElement("th", null, "\u5B8C\u6210\u9805\u76EE"),
                            React.createElement("th", null, "\u5206\u985E\u660E\u7D30"),
                            React.createElement("th", null, "\u6E2C\u9A57"),
                            React.createElement("th", null, "\u7B54\u5C0D\u7387"))),
                    React.createElement("tbody", null, [...summary.days].reverse().map((d) => (React.createElement("tr", { key: d.date },
                        React.createElement("td", null, d.date),
                        React.createElement("td", null, d.completed),
                        React.createElement("td", null, Object.entries(d.bySection).length === 0
                            ? '—'
                            : Object.entries(d.bySection)
                                .map(([sec, n]) => `${SECTION_LABELS[sec] ?? sec} ${n}`)
                                .join('・')),
                        React.createElement("td", null,
                            d.quizCount,
                            " \u4EFD"),
                        React.createElement("td", null, pctText(d.quizScore, d.quizTotal)))))))),
            activity.length === 0 && React.createElement("p", { className: "note" }, "\u5C1A\u7121\u6BCF\u65E5\u7D00\u9304\uFF1A\u6A19\u8A18\u5B8C\u6210\u6216\u505A\u5B8C\u6E2C\u9A57\u5F8C\u6703\u81EA\u52D5\u8A08\u5165\u7576\u5929\uFF1B\u65E2\u6709\u9032\u5EA6\u8207\u6210\u7E3E\u82E5\u6709\u65E5\u671F\u6703\u81EA\u52D5\u56DE\u586B\u3002")));
    };
    // ---------- 統計：備份 ----------
    const handleExportBackup = async () => {
        const backup = api.exportBackup();
        const json = JSON.stringify(backup, null, 2);
        const summary = `完成進度 ${backup.progress.length} 筆、測驗成績 ${backup.quizResults.length} 筆、` +
            `答錯待複習 ${backup.wordStats.length} 筆、每日活動 ${backup.activity.length} 筆、` +
            `重點標記 ${backup.bookmarks.filter((b) => b.bookmarked).length} 個`;
        try {
            const dl = await window.claude?.use?.('downloads');
            if (dl) {
                await dl.save({ filename: backupFileName(new Date()), data: json });
                setBackupMsg(`已匯出備份：${summary}。`);
                setBackupText('');
                return;
            }
        }
        catch {
            /* 改用複製 */
        }
        setBackupText(json);
        setBackupMsg(`這個檢視無法直接下載，備份內容在下方（${summary}），可以按「複製」另存。`);
    };
    const copyBackup = async () => {
        try {
            await navigator.clipboard.writeText(backupText);
            setBackupMsg('已複製備份內容，貼到記事本存成 .json 檔即可。');
        }
        catch {
            setBackupMsg('無法自動複製，請手動選取下方文字複製。');
        }
    };
    const handleBackupFile = async (file) => {
        setPendingBackup(null);
        try {
            const text = await file.text();
            const backup = parseBackup(text); // 格式錯誤在此 throw，不更動任何資料
            let pets;
            try {
                pets = JSON.parse(text).pets;
            }
            catch {
                pets = undefined;
            }
            setPendingBackup({ ...backup, pets });
            setBackupMsg('');
        }
        catch (err) {
            setBackupMsg(err instanceof Error ? err.message : '備份檔格式錯誤，未匯入任何資料。');
        }
    };
    const handleConfirmImport = () => {
        if (!pendingBackup)
            return;
        const { data, report } = api.importBackup(pendingBackup, pendingBackup.pets);
        applyLocal(data);
        setPendingBackup(null);
        setBackupMsg(`匯入完成：進度新增 ${report.progressAdded}、更新 ${report.progressUpdated}、略過 ${report.progressSkipped}；` +
            `成績新增 ${report.quizAdded}、略過 ${report.quizSkipped}；` +
            `待複習新增 ${report.wordStatsAdded}、更新 ${report.wordStatsUpdated}；` +
            `每日活動新增 ${report.activityAdded}、略過 ${report.activitySkipped}；` +
            `重點標記新增 ${report.bookmarksAdded}、更新 ${report.bookmarksUpdated}、略過 ${report.bookmarksSkipped}。`);
    };
    const fmtDate = (iso) => {
        const d = new Date(iso);
        return Number.isNaN(d.getTime()) ? iso : d.toLocaleString('zh-TW');
    };
    const renderBackup = () => (React.createElement("div", { className: "panel" },
        React.createElement("div", { className: "panel-head" },
            React.createElement("div", null,
                React.createElement("h3", null, "\u532F\u51FA\uFF0F\u532F\u5165\u9032\u5EA6"),
                React.createElement("p", { className: "muted small" }, "\u628A\u4E09\u8A9E\u5B8C\u6210\u9032\u5EA6\u3001\u6E2C\u9A57\u6210\u7E3E\u3001\u7B54\u932F\u5F85\u8907\u7FD2\u3001\u6BCF\u65E5\u5B78\u7FD2\u6D3B\u52D5\u3001\u91CD\u9EDE\u6A19\u8A18\u8207\u5BF5\u7269\u6253\u5305\u6210\u5099\u4EFD\u6A94\u3002\u532F\u5165\u6642\u4EE5\u8F03\u65B0\u7D00\u9304\u70BA\u6E96\u5408\u4F75\uFF0C\u4E0D\u6703\u91CD\u8907\u8A08\u5165\u3002"))),
        React.createElement("div", { className: "sync-card" },
            React.createElement(Icon, { name: sync.state === 'synced' || sync.state === 'saving' ? 'cloud' : 'device', size: 22 }),
            React.createElement("p", null, syncLong())),
        React.createElement("div", { className: "actions" },
            React.createElement("button", { type: "button", className: "btn primary", onClick: () => void handleExportBackup() },
                React.createElement(Icon, { name: "download" }),
                React.createElement("span", null, "\u532F\u51FA\u9032\u5EA6\u5099\u4EFD")),
            React.createElement("button", { type: "button", className: "btn", onClick: () => backupFileRef.current?.click() },
                React.createElement(Icon, { name: "upload" }),
                React.createElement("span", null, "\u532F\u5165\u9032\u5EA6\u5099\u4EFD")),
            React.createElement("input", { ref: backupFileRef, type: "file", accept: "application/json,.json", className: "hidden-input", "aria-label": "\u9078\u64C7\u9032\u5EA6\u5099\u4EFD\u6A94", onChange: (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (file)
                        void handleBackupFile(file);
                } })),
        pendingBackup && (React.createElement("div", { className: "confirm" },
            React.createElement("p", null,
                "\u5099\u4EFD\u6A94\u532F\u51FA\u6642\u9593\uFF1A",
                fmtDate(pendingBackup.exportedAt),
                React.createElement("br", null),
                "\u5B8C\u6210\u9032\u5EA6 ",
                pendingBackup.progress.length,
                " \u7B46\u3001\u6E2C\u9A57\u6210\u7E3E ",
                pendingBackup.quizResults.length,
                " \u7B46\u3001\u7B54\u932F\u5F85\u8907\u7FD2",
                ' ',
                pendingBackup.wordStats.length,
                " \u7B46\u3001\u6BCF\u65E5\u6D3B\u52D5 ",
                pendingBackup.activity.length,
                " \u7B46\u3001\u91CD\u9EDE\u6A19\u8A18",
                ' ',
                pendingBackup.bookmarks.filter((b) => b.bookmarked).length,
                " \u500B\u3002\u78BA\u8A8D\u532F\u5165\u4E26\u8207\u76EE\u524D\u8CC7\u6599\u5408\u4F75\uFF1F"),
            React.createElement("div", { className: "actions" },
                React.createElement("button", { type: "button", className: "btn primary", onClick: handleConfirmImport }, "\u78BA\u8A8D\u532F\u5165"),
                React.createElement("button", { type: "button", className: "btn", onClick: () => {
                        setPendingBackup(null);
                        setBackupMsg('已取消匯入，未更動任何資料。');
                    } }, "\u53D6\u6D88")))),
        backupMsg && React.createElement("p", { className: "note" }, backupMsg),
        backupText && (React.createElement("div", { className: "backup-text" },
            React.createElement("button", { type: "button", className: "btn", onClick: () => void copyBackup() },
                React.createElement(Icon, { name: "copy" }),
                React.createElement("span", null, "\u8907\u88FD")),
            React.createElement("textarea", { readOnly: true, value: backupText, "aria-label": "\u5099\u4EFD\u5167\u5BB9", rows: 8 })))));
    // ---------- 統計：成績與單字 ----------
    const renderQuizStats = () => {
        const results = quizResults.filter((r) => r.language === lang && (statsCategory === 'all' || r.category === statsCategory));
        return (React.createElement("div", { className: "panel" },
            React.createElement("div", { className: "panel-head wrap" },
                React.createElement("h3", null,
                    "\u6E2C\u9A57\u6210\u7E3E\uFF08",
                    langMeta.name,
                    statsCategory !== 'all' && ` · ${QUIZ_CATEGORIES.find((c) => c.id === statsCategory)?.label}`,
                    "\uFF09"),
                React.createElement(ChipRow, { label: "\u6E2C\u9A57\u5206\u985E", value: statsCategory, onChange: setStatsCategory, options: [{ value: 'all', label: '全部' }, ...QUIZ_CATEGORIES.map((c) => ({ value: c.id, label: c.label }))] })),
            results.length === 0 ? (React.createElement("p", { className: "empty" }, "\u5C1A\u7121\u6210\u7E3E\u7D00\u9304\uFF0C\u5148\u53BB\u300C\u6E2C\u9A57\u300D\u505A\u4E00\u4EFD\u5427\u3002")) : (React.createElement("div", { className: "scroll" },
                React.createElement("table", { className: "table stack" },
                    React.createElement("thead", null,
                        React.createElement("tr", null,
                            React.createElement("th", null, "\u65E5\u671F"),
                            React.createElement("th", null, "\u5206\u985E"),
                            React.createElement("th", null, "\u96E3\u5EA6"),
                            React.createElement("th", null, "\u5F97\u5206"),
                            React.createElement("th", null, "\u5F97\u5206\u7387"))),
                    React.createElement("tbody", null, results.map((r, i) => {
                        const p = r.total ? Math.round((r.score / r.total) * 100) : 0;
                        return (React.createElement("tr", { key: `${r.createdAt}-${i}` },
                            React.createElement("td", null, fmtDate(r.createdAt)),
                            React.createElement("td", null, QUIZ_CATEGORIES.find((c) => c.id === r.category)?.label ?? r.category),
                            React.createElement("td", null,
                                React.createElement("span", { className: "tag lv" }, r.level && r.level !== 'all' ? r.level : '全部等級')),
                            React.createElement("td", null,
                                r.score,
                                " / ",
                                r.total),
                            React.createElement("td", null,
                                React.createElement("span", { className: "mini-bar" },
                                    React.createElement("span", { style: { width: `${p}%` } })),
                                p,
                                "%")));
                    })))))));
    };
    const renderWordStats = () => {
        const wordsData = loaded[`${lang}-words`];
        const words = (wordsData?.items ?? []);
        const wordByKey = new Map(words.map((w) => [w.key, w]));
        const learnedKeys = new Set();
        for (const w of words)
            if (isDone(lang, 'words', w.key) || wordStats[`${lang}:${w.key}`]?.learned)
                learnedKeys.add(w.key);
        const wrongList = wrongListFrom(wordStats, progress, lang);
        const learnedList = [...learnedKeys].map((k) => wordByKey.get(k)).filter((w) => !!w);
        const pendingCount = words.length - learnedKeys.size;
        return (React.createElement("div", { className: "panel" },
            React.createElement("div", { className: "panel-head" },
                React.createElement("h3", null,
                    "\u55AE\u5B57\u7D71\u8A08\uFF08",
                    langMeta.name,
                    "\uFF09")),
            !wordsData ? (loadingView(`${lang}-words`, () => ensureLoaded(lang, 'words'))) : (React.createElement(React.Fragment, null,
                React.createElement("div", { className: "stat-grid four" },
                    React.createElement("div", { className: "stat hero-stat" },
                        React.createElement("span", { className: "stat-num" }, learnedKeys.size),
                        React.createElement("span", null, "\u5DF2\u5B78\u6703")),
                    React.createElement("div", { className: "stat" },
                        React.createElement("span", { className: "stat-num" }, wrongList.length),
                        React.createElement("span", null, "\u7B54\u932F\u5F85\u8907\u7FD2")),
                    React.createElement("div", { className: "stat" },
                        React.createElement("span", { className: "stat-num" }, pendingCount),
                        React.createElement("span", null, "\u5F85\u5B78\u7FD2")),
                    React.createElement("div", { className: "stat" },
                        React.createElement("span", { className: "stat-num" }, words.length),
                        React.createElement("span", null, "\u55AE\u5B57\u7E3D\u6578"))),
                React.createElement("div", { className: "bar big", "aria-label": "\u5DF2\u5B78\u6703\u6BD4\u4F8B" },
                    React.createElement("div", { className: "bar-fill", style: { width: `${words.length ? (learnedKeys.size / words.length) * 100 : 0}%` } })),
                React.createElement("h4", { className: "sub" },
                    "\u7B54\u932F\u5F85\u8907\u7FD2\uFF08",
                    wrongList.length,
                    "\uFF09"),
                wrongList.length === 0 ? React.createElement("p", { className: "note" }, "\u76EE\u524D\u6C92\u6709\u7B54\u932F\u5F85\u8907\u7FD2\u7684\u55AE\u5B57\u3002") : renderWrongItems(wrongList, wordByKey),
                React.createElement("h4", { className: "sub" },
                    "\u5DF2\u5B78\u6703\u55AE\u5B57\uFF08",
                    learnedList.length,
                    "\uFF09"),
                learnedList.length === 0 ? (React.createElement("p", { className: "note" }, "\u5C1A\u672A\u6A19\u8A18\u4EFB\u4F55\u5DF2\u5B78\u6703\u55AE\u5B57\u3002")) : (React.createElement(React.Fragment, null,
                    React.createElement("ul", { className: "learned-grid" }, learnedList.slice(0, 200).map((w) => (React.createElement("li", { key: w.key },
                        React.createElement("span", { className: "w-text sm", lang: lang }, w.word),
                        w.reading && React.createElement("span", { className: "w-read" }, w.reading),
                        React.createElement("span", { className: "w-mean" }, w.meaning),
                        w.level && React.createElement("span", { className: "tag lv" }, w.level))))),
                    learnedList.length > 200 && React.createElement("p", { className: "note" },
                        "\u50C5\u986F\u793A\u524D 200 \u500B\uFF0C\u5171 ",
                        learnedList.length,
                        " \u500B\u3002")))))));
    };
    const renderStats = () => (React.createElement("div", { className: "stats" },
        React.createElement(Segmented, { label: "\u7D71\u8A08\u5206\u9801", value: statsTab, onChange: setStatsTab, options: [
                { value: 'daily', label: '每日進度' },
                { value: 'quiz', label: '測驗成績' },
                { value: 'words', label: '單字統計' },
                { value: 'backup', label: '備份與同步' },
            ] }),
        statsTab === 'daily' && renderDaily(),
        statsTab === 'quiz' && renderQuizStats(),
        statsTab === 'words' && renderWordStats(),
        statsTab === 'backup' && renderBackup()));
    // ---------- 寵物 ----------
    const renderPets = () => {
        const owned = new Set(pets.owned[activePet.id] ?? []);
        const bgOwned = new Set(['default', ...pets.bgOwned]);
        const toNext = OUTFIT_COST - (points % OUTFIT_COST);
        const canBuy = points >= OUTFIT_COST;
        const buyOutfit = (id) => {
            if (points < OUTFIT_COST)
                return;
            const o = OUTFITS.find((x) => x.id === id);
            updatePets((p) => ({
                ...p,
                spent: p.spent + OUTFIT_COST,
                owned: { ...p.owned, [activePet.id]: [...(p.owned[activePet.id] ?? []), id] },
                equipped: { ...p.equipped, [activePet.id]: { ...(p.equipped[activePet.id] ?? {}), [o?.slot ?? 'head']: id } },
            }));
            setBuying(null);
            setPetBounce((n) => n + 1);
            toast(`${activePet.name}換上了「${o?.name ?? ''}」！`, true);
        };
        const buyBg = (id) => {
            if (points < OUTFIT_COST)
                return;
            const b = BACKGROUNDS.find((x) => x.id === id);
            updatePets((p) => ({ ...p, spent: p.spent + OUTFIT_COST, bgOwned: [...p.bgOwned, id], bg: id }));
            setBuying(null);
            setPetBounce((n) => n + 1);
            toast(`換上新背景「${b?.name ?? ''}」！`, true);
        };
        const toggleWear = (id, slot) => updatePets((p) => {
            const cur = { ...(p.equipped[activePet.id] ?? {}) };
            if (cur[slot] === id)
                delete cur[slot];
            else
                cur[slot] = id;
            return { ...p, equipped: { ...p.equipped, [activePet.id]: cur } };
        });
        const buyButtons = (key, onBuy) => buying === key ? (React.createElement("span", { className: "buy-confirm" },
            React.createElement("button", { type: "button", className: "btn sm primary", onClick: onBuy }, "\u78BA\u5B9A\u514C\u63DB"),
            React.createElement("button", { type: "button", className: "btn sm ghost", onClick: () => setBuying(null) }, "\u53D6\u6D88"))) : (React.createElement("button", { type: "button", className: "btn sm", disabled: !canBuy, onClick: () => setBuying(key) },
            React.createElement(Icon, { name: "gift", size: 16 }),
            React.createElement("span", null,
                OUTFIT_COST,
                " \u9EDE\u514C\u63DB")));
        const tabCount = (slot) => slot === 'all'
            ? `${OUTFITS.filter((o) => owned.has(o.id)).length + bgOwned.size}/${OUTFITS.length + BACKGROUNDS.length}`
            : slot === 'bg' ? `${bgOwned.size}/${BACKGROUNDS.length}` : `${OUTFITS.filter((o) => o.slot === slot && owned.has(o.id)).length}/${OUTFITS.filter((o) => o.slot === slot).length}`;
        const bgGrid = () => (React.createElement("div", { className: "bg-shop" }, BACKGROUNDS.map((b) => {
            const has = bgOwned.has(b.id);
            const using = pets.bg === b.id;
            return (React.createElement("div", { key: b.id, className: `bg-item${has ? ' has' : ''}${using ? ' wearing' : ''}` },
                React.createElement("div", { className: "bg-thumb" },
                    React.createElement(PetBackground, { id: b.id, className: "pet-bg-thumb" }),
                    React.createElement(PetArt, { pet: activePet.id, equipped: activeEquip, size: 54 })),
                React.createElement("div", { className: "bg-meta" },
                    React.createElement("p", { className: "outfit-name" }, b.name),
                    has ? (React.createElement("button", { type: "button", className: using ? 'btn sm on' : 'btn sm', "aria-pressed": using, disabled: using, onClick: () => updatePets((p) => ({ ...p, bg: b.id })) }, using ? '使用中' : '換上')) : (buyButtons(`bg:${b.id}`, () => buyBg(b.id))))));
        })));
        const outfitGrid = (slot) => (React.createElement("div", { className: "wardrobe" }, OUTFITS.filter((o) => o.slot === slot).map((o) => {
            const has = owned.has(o.id);
            const wearing = activeEquip[o.slot] === o.id;
            return (React.createElement("div", { key: o.id, className: `outfit${has ? ' has' : ''}${wearing ? ' wearing' : ''}` },
                React.createElement("div", { className: "outfit-art" },
                    React.createElement(OutfitThumb, { id: o.id, size: 60 })),
                React.createElement("p", { className: "outfit-name" }, o.name),
                has ? (React.createElement("button", { type: "button", className: wearing ? 'btn sm on' : 'btn sm', "aria-pressed": wearing, onClick: () => toggleWear(o.id, o.slot) }, wearing ? (o.slot === 'hold' ? '拿著中' : '穿戴中') : o.slot === 'hold' ? '拿著' : '穿上')) : (buyButtons(o.id, () => buyOutfit(o.id)))));
        })));
        return (React.createElement("div", { className: "pets" },
            React.createElement("section", { className: "pet-stage" },
                React.createElement(PetBackground, { id: pets.bg }),
                React.createElement("div", { className: "stage-art" },
                    React.createElement(PetArt, { key: petBounce, pet: activePet.id, equipped: activeEquip, size: 230, bounce: true, label: activePet.name })),
                React.createElement("div", { className: "stage-info" },
                    React.createElement("p", { className: "muted small" }, "\u966A\u4F60\u5B78\u7FD2\u7684\u5925\u4F34"),
                    React.createElement("h3", { className: "pet-name" }, activePet.name),
                    React.createElement("div", { className: "points" },
                        React.createElement("span", { className: "points-num" }, points),
                        React.createElement("span", null, "\u9EDE\u53EF\u7528")),
                    React.createElement("div", { className: "bar big" },
                        React.createElement("div", { className: "bar-fill gold", style: { width: `${canBuy ? 100 : ((points % OUTFIT_COST) / OUTFIT_COST) * 100}%` } })),
                    React.createElement("p", { className: "small" }, canBuy ? `可以兌換 ${Math.floor(points / OUTFIT_COST)} 樣東西！` : `還差 ${toNext} 點就能兌換下一樣（做一份測驗得 ${QUIZ_POINTS} 點）。`),
                    React.createElement("p", { className: "muted small" },
                        "\u5B8C\u6210\u4E00\u500B\u5B78\u7FD2\u55AE\u5143\uFF08\u55AE\u5B57\u6A19\u8A18\u5DF2\u5B78\u6703\uFF0C\u6216\u6587\u6CD5\u3001\u807D\u529B\u3001\u95B1\u8B80\u3001\u5F71\u7247\u3001\u5C0F\u8AAA\u7AE0\u7BC0\u5B8C\u6210\uFF09\u5F97 1 \u9EDE\uFF0C\u6BCF\u505A\u5B8C\u4E00\u4EFD\u6E2C\u9A57\u5F97 ",
                        QUIZ_POINTS,
                        " \u9EDE\uFF1B\u670D\u88DD\u3001\u9053\u5177\u3001\u80CC\u666F\u6BCF\u6A23 ",
                        OUTFIT_COST,
                        " \u9EDE\u3002\u76EE\u524D\u5B8C\u6210 ",
                        unitsDone,
                        " \u500B\u55AE\u5143\u3001",
                        quizResults.length,
                        " \u4EFD\u6E2C\u9A57\uFF0C\u5171\u5F97 ",
                        earned,
                        " \u9EDE\uFF0C\u5DF2\u82B1\u6389 ",
                        pets.spent,
                        " \u9EDE\u3002"))),
            React.createElement("section", { className: "panel pet-picker" },
                React.createElement("button", { type: "button", className: "picker-head", "aria-expanded": petPickOpen, onClick: () => setPetPickOpen((o) => !o) },
                    React.createElement(PetArt, { pet: activePet.id, equipped: activeEquip, size: 46 }),
                    React.createElement("span", { className: "picker-text" },
                        React.createElement("strong", null,
                            "\u76EE\u524D\u7684\u5BF5\u7269\uFF1A",
                            activePet.name),
                        React.createElement("span", { className: "muted small" }, "\u5171 9 \u96BB\u53EF\u4EE5\u9078\uFF0C\u6BCF\u96BB\u6709\u81EA\u5DF1\u7684\u8863\u6AC3")),
                    React.createElement("span", { className: "picker-toggle" },
                        petPickOpen ? '收起' : '更換寵物',
                        React.createElement("span", { className: petPickOpen ? 'chev-ico open' : 'chev-ico' },
                            React.createElement(Icon, { name: "chevron", size: 16 })))),
                petPickOpen && (React.createElement("div", { className: "pet-pick" }, PETS.map((p) => (React.createElement("button", { key: p.id, type: "button", className: p.id === activePet.id ? 'pet-card on' : 'pet-card', "aria-pressed": p.id === activePet.id, onClick: () => {
                        updatePets((st) => ({ ...st, active: p.id }));
                        setPetPickOpen(false);
                    } },
                    React.createElement(PetArt, { pet: p.id, equipped: pets.equipped[p.id], size: 84 }),
                    React.createElement("span", { className: "pet-card-label" },
                        React.createElement("span", null, p.name),
                        (pets.owned[p.id]?.length ?? 0) > 0 && React.createElement("span", { className: "muted small" },
                            pets.owned[p.id].length,
                            " \u6A23\u6536\u85CF")))))))),
            React.createElement("section", { className: "panel" },
                React.createElement("div", { className: "panel-head wrap" },
                    React.createElement("div", null,
                        React.createElement("h3", null, "\u514C\u63DB\u5546\u5E97"),
                        React.createElement("p", { className: "muted small" },
                            "\u670D\u88DD\u548C\u9053\u5177\u5C6C\u65BC",
                            activePet.name,
                            "\uFF1B\u80CC\u666F\u662F\u5BF5\u7269\u9801\u5171\u7528\u7684\u3002\u5DF2\u64C1\u6709\u7684\u9EDE\u4E00\u4E0B\u5C31\u80FD\u7A7F\u4E0A\u3001\u63DB\u4E0A\u6216\u812B\u4E0B\u3002"))),
                React.createElement("div", { className: "shop-tabs", role: "tablist", "aria-label": "\u5546\u5E97\u5206\u985E" }, [
                    ['all', '全部'],
                    ['head', '頭上'],
                    ['face', '臉上'],
                    ['neck', '脖子'],
                    ['body', '衣服'],
                    ['hold', '手上道具'],
                    ['bg', '背景'],
                ].map(([id, label]) => (React.createElement("button", { key: id, type: "button", role: "tab", "aria-selected": shopTab === id, className: shopTab === id ? 'shop-tab on' : 'shop-tab', onClick: () => {
                        setShopTab(id);
                        setBuying(null);
                    } },
                    label,
                    React.createElement("span", { className: "chip-n" }, tabCount(id)))))),
                shopTab === 'all' ? (React.createElement("div", { className: "shop-panes" },
                    ['body', 'head', 'face', 'neck', 'hold'].map((slot) => (React.createElement("section", { key: slot, className: "shop-pane" },
                        React.createElement("h4", null,
                            SHOP_PANES[slot],
                            React.createElement("span", { className: "chip-n" }, tabCount(slot))),
                        outfitGrid(slot)))),
                    React.createElement("section", { className: "shop-pane" },
                        React.createElement("h4", null,
                            SHOP_PANES.bg,
                            React.createElement("span", { className: "chip-n" }, tabCount('bg'))),
                        bgGrid()))) : shopTab === 'bg' ? (bgGrid()) : (outfitGrid(shopTab)))));
    };
    // ---------- 頁首資訊 ----------
    const syncShort = () => sync.state === 'synced'
        ? '已同步'
        : sync.state === 'saving'
            ? '儲存中…'
            : sync.state === 'connecting'
                ? '連線中…'
                : sync.state === 'error'
                    ? '同步暫停'
                    : '只存在本機';
    function syncLong() {
        if (sync.state === 'synced' || sync.state === 'saving')
            return '進度已自動同步到你的 Claude 帳號，換裝置打開這個頁面也能接續。資料只有你自己看得到。';
        if (sync.state === 'connecting')
            return '正在連上雲端…';
        return `${sync.err || '目前進度只存在這台裝置的瀏覽器'}。建議定期匯出備份。`;
    }
    const sectionProgress = () => {
        if (!DATA_SECTIONS.includes(section))
            return null;
        const s = section;
        const total = totals[`${lang}-${s}`];
        if (!total)
            return null;
        const done = doneCountFor(lang, s);
        const pct = Math.round((done / total) * 100);
        const unit = s === 'words' ? '已學會' : s === 'novels' ? '已讀章節' : '已完成';
        return (React.createElement("div", { className: "sec-progress" },
            React.createElement("span", null,
                unit,
                " ",
                React.createElement("strong", null, done),
                " / ",
                total),
            React.createElement("div", { className: "bar" },
                React.createElement("div", { className: "bar-fill", style: { width: `${Math.max(done ? 1.5 : 0, pct)}%` } })),
            React.createElement("span", { className: "muted" },
                pct,
                "%")));
    };
    const themePanel = () => (React.createElement("div", { className: "theme-panel" },
        React.createElement("div", { className: "tp-group" },
            React.createElement("h4", null, "\u4E3B\u984C\u984F\u8272"),
            React.createElement("div", { className: "swatches" },
                React.createElement("button", { type: "button", className: theme.color === 'auto' ? 'swatch on' : 'swatch', "aria-pressed": theme.color === 'auto', onClick: () => setTheme((t) => ({ ...t, color: 'auto' })) },
                    React.createElement("span", { className: "sw-dot auto", "aria-hidden": "true" }),
                    React.createElement("span", null, "\u8DDF\u8457\u8A9E\u8A00")),
                THEME_COLORS.map((c) => (React.createElement("button", { key: c.id, type: "button", className: theme.color.toLowerCase() === c.hex ? 'swatch on' : 'swatch', "aria-pressed": theme.color.toLowerCase() === c.hex, onClick: () => setTheme((t) => ({ ...t, color: c.hex })) },
                    React.createElement("span", { className: "sw-dot", style: { background: c.hex }, "aria-hidden": "true" }),
                    React.createElement("span", null, c.name)))),
                React.createElement("label", { className: theme.color !== 'auto' && !THEME_COLORS.some((c) => c.hex === theme.color.toLowerCase()) ? 'swatch on' : 'swatch' },
                    React.createElement("input", { type: "color", value: theme.color === 'auto' ? '#e0533a' : theme.color, onChange: (e) => setTheme((t) => ({ ...t, color: String(e.target.value).toLowerCase() })), "aria-label": "\u81EA\u8A02\u984F\u8272" }),
                    React.createElement("span", null, "\u81EA\u8A02\u984F\u8272"))),
            React.createElement("p", { className: "muted small" }, "\u300C\u8DDF\u8457\u8A9E\u8A00\u300D\u6703\u8B93\u65E5\u6587\u3001\u82F1\u6587\u3001\u897F\u73ED\u7259\u8A9E\u5404\u7528\u81EA\u5DF1\u7684\u984F\u8272\u3002")),
        React.createElement("div", { className: "tp-group" },
            React.createElement("h4", null, "\u6DFA\u8272\uFF0F\u6DF1\u8272"),
            React.createElement(Segmented, { label: "\u6DFA\u8272\u6216\u6DF1\u8272", value: theme.mode, onChange: (v) => setTheme((t) => ({ ...t, mode: v })), options: [
                    { value: 'system', label: '跟隨系統' },
                    { value: 'light', label: '淺色' },
                    { value: 'dark', label: '深色' },
                ] }))));
    const navButton = (s, compact = false) => {
        const badge = s === 'review' ? reviewCount : s === 'bookmarks' ? bookmarkTotal : s === 'pets' && points >= OUTFIT_COST ? -1 : 0;
        return (React.createElement("button", { key: s, type: "button", className: section === s ? 'nav-item on' : 'nav-item', "aria-current": section === s ? 'page' : undefined, onClick: () => selectSection(s), title: SEC[s].label },
            React.createElement("span", { className: "nav-glyph", "aria-hidden": "true" },
                React.createElement(SecIcon, { id: s, size: 20 })),
            !compact && React.createElement("span", { className: "nav-label" }, SEC[s].label),
            badge > 0 && React.createElement("span", { className: "badge-n" }, badge),
            badge < 0 && React.createElement("span", { className: "badge-dot", "aria-label": "\u53EF\u4EE5\u514C\u63DB\u670D\u88DD" })));
    };
    const langSwitch = (mobile = false) => (React.createElement("div", { className: mobile ? 'lang-switch sheet-langs' : 'lang-switch', role: "group", "aria-label": "\u8A9E\u8A00\u9078\u64C7" }, LANGS.map((l) => {
        const total = totalFor(l.id);
        const done = doneCountFor(l.id);
        const m = metas[l.id];
        return (React.createElement("button", { key: l.id, type: "button", className: lang === l.id ? `lang-card on l-${l.id}` : `lang-card l-${l.id}`, "aria-pressed": lang === l.id, onClick: () => selectLang(l.id) },
            React.createElement("span", { className: "lang-mark", "aria-hidden": "true" }, l.icon),
            React.createElement("span", { className: "lang-text" },
                React.createElement("span", { className: "lang-name" },
                    l.name,
                    " ",
                    React.createElement("span", { className: "lang-native" }, m?.nativeName ?? l.nativeName)),
                React.createElement("span", { className: "lang-meta" },
                    m?.levelLabel ?? l.levelLabel,
                    " \u00B7 \u5B8C\u6210 ",
                    done,
                    "/",
                    total ?? '—'))));
    })));
    const petWidget = (React.createElement("button", { type: "button", className: "pet-widget", onClick: () => selectSection('pets'), "aria-label": `${activePet.name}，${points} 點，前往我的寵物` },
        React.createElement(PetArt, { key: `w${petBounce}`, pet: activePet.id, equipped: activeEquip, size: 52, bounce: petBounce > 0 }),
        React.createElement("span", { className: "pw-text" },
            React.createElement("span", { className: "pw-name" }, activePet.name),
            React.createElement("span", { className: "pw-points" },
                React.createElement(Icon, { name: "sparkle", size: 14, fill: true }),
                " ",
                points,
                " \u9EDE"))));
    return (React.createElement("div", { className: `shell l-${lang}${theme.color !== 'auto' ? ' custom-ac' : ''}`, style: theme.color !== 'auto' ? { '--ac-pick': theme.color } : undefined },
        React.createElement("aside", { className: "nav" },
            React.createElement("div", { className: "brand" },
                React.createElement("span", { className: "brand-mark", "aria-hidden": "true" }, "\u8A00"),
                React.createElement("span", { className: "brand-name" }, "\u8A9E\u8A00\u5B78\u7FD2")),
            langSwitch(),
            React.createElement("nav", { className: "nav-groups", "aria-label": "\u5B78\u7FD2\u5340" }, NAV_GROUPS.map((g) => (React.createElement("div", { key: g.title, className: "nav-group" },
                React.createElement("p", { className: "nav-title" }, g.title),
                g.items.map((s) => navButton(s)))))),
            React.createElement("div", { className: "nav-foot" },
                petWidget,
                React.createElement("p", { className: `sync-chip s-${sync.state}`, title: syncLong() },
                    React.createElement(Icon, { name: sync.state === 'synced' || sync.state === 'saving' ? 'cloud' : 'device', size: 14 }),
                    syncShort()))),
        React.createElement("main", { className: "main", ref: mainRef },
            React.createElement("header", { className: "top" },
                React.createElement("div", { className: "top-bar" },
                    React.createElement("button", { type: "button", className: "lang-pill", onClick: () => setMoreOpen(true), "aria-label": "\u5207\u63DB\u8A9E\u8A00\u8207\u5B78\u7FD2\u5340" },
                        React.createElement("span", { className: "lang-mark sm", "aria-hidden": "true" }, langMeta.icon),
                        langMeta.name,
                        React.createElement(Icon, { name: "chevron", size: 14 })),
                    React.createElement("div", { className: "top-actions" },
                        React.createElement("button", { type: "button", className: section === 'review' ? 'btn on' : 'btn', onClick: () => selectSection('review') },
                            React.createElement("span", null, "\u5F85\u8907\u7FD2"),
                            reviewCount > 0 && React.createElement("span", { className: "badge-n" }, reviewCount)),
                        React.createElement("div", { className: "theme-wrap" },
                            React.createElement("button", { type: "button", className: themeOpen ? 'btn on' : 'btn', "aria-expanded": themeOpen, onClick: () => setThemeOpen((o) => !o), "aria-label": "\u5916\u89C0\u8207\u4E3B\u984C\u984F\u8272" },
                                React.createElement(Icon, { name: "palette" }),
                                React.createElement("span", { className: "hide-sm" }, "\u5916\u89C0")),
                            themeOpen && (React.createElement(React.Fragment, null,
                                React.createElement("div", { className: "pop-backdrop", onClick: () => setThemeOpen(false) }),
                                React.createElement("div", { className: "theme-pop", role: "dialog", "aria-label": "\u5916\u89C0\u8207\u4E3B\u984C\u984F\u8272" }, themePanel())))),
                        React.createElement("claude-share", null))),
                React.createElement("div", { className: "top-title" },
                    React.createElement("h1", null,
                        React.createElement("span", { className: "top-icon", "aria-hidden": "true" },
                            React.createElement(SecIcon, { id: section, size: 30 })),
                        SEC[section].label),
                    React.createElement("p", { className: "top-sub" },
                        meta?.nativeName ?? langMeta.nativeName,
                        " \u00B7 ",
                        levelLabel,
                        React.createElement("span", { className: "top-hint" },
                            " \u00B7 ",
                            SEC[section].hint)))),
            sectionProgress(),
            React.createElement("div", { className: "content" },
                listSection && renderListSection(),
                section === 'videos' && renderVideos(),
                section === 'novels' && renderNovels(),
                section === 'quiz' && renderQuiz(),
                section === 'review' && renderReview(),
                section === 'bookmarks' && renderBookmarks(),
                section === 'stats' && renderStats(),
                section === 'pets' && renderPets())),
        React.createElement("nav", { className: "tabbar", "aria-label": "\u4E3B\u8981\u5B78\u7FD2\u5340" },
            MOBILE_TABS.map((s) => navButton(s, false)),
            React.createElement("button", { type: "button", className: moreOpen ? 'nav-item on' : 'nav-item', onClick: () => setMoreOpen(true) },
                React.createElement("span", { className: "nav-glyph", "aria-hidden": "true" },
                    React.createElement(Icon, { name: "menu", size: 16 })),
                React.createElement("span", { className: "nav-label" }, "\u66F4\u591A"),
                reviewCount > 0 && React.createElement("span", { className: "badge-dot" }))),
        moreOpen && (React.createElement("div", { className: "sheet-wrap", onClick: () => setMoreOpen(false) },
            React.createElement("div", { className: "sheet", role: "dialog", "aria-modal": "true", "aria-label": "\u8A9E\u8A00\u8207\u5B78\u7FD2\u5340", onClick: (e) => e.stopPropagation() },
                React.createElement("div", { className: "sheet-head" },
                    React.createElement("h2", null, "\u8A9E\u8A00\u8207\u5B78\u7FD2\u5340"),
                    React.createElement("button", { type: "button", className: "icon-btn", "aria-label": "\u95DC\u9589", onClick: () => setMoreOpen(false) },
                        React.createElement(Icon, { name: "x" }))),
                langSwitch(true),
                NAV_GROUPS.map((g) => (React.createElement("div", { key: g.title, className: "sheet-group" },
                    React.createElement("p", { className: "nav-title" }, g.title),
                    React.createElement("div", { className: "sheet-grid" }, g.items.map((s) => navButton(s)))))),
                React.createElement("div", { className: "sheet-group" },
                    React.createElement("p", { className: "nav-title" }, "\u5916\u89C0"),
                    React.createElement("div", { className: "sheet-theme" }, themePanel())),
                React.createElement("div", { className: "sheet-foot" },
                    petWidget,
                    React.createElement("p", { className: `sync-chip s-${sync.state}` },
                        React.createElement(Icon, { name: sync.state === 'synced' || sync.state === 'saving' ? 'cloud' : 'device', size: 14 }),
                        syncShort()))))),
        React.createElement("div", { className: "toasts", "aria-live": "polite" }, toasts.map((t) => (React.createElement("div", { key: t.id, className: "toast" },
            t.pet && React.createElement(PetArt, { pet: activePet.id, equipped: activeEquip, size: 34 }),
            React.createElement("span", null, t.text)))))));
}
