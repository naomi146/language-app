// 語言學習 App（新版介面）
// 功能沿用原版：三語 × 單字/文法/聽力/閱讀/影片/小說、測驗、待複習、重點標記、統計、備份。
// 版面：左側固定導覽（手機改為底部分頁＋「更多」面板）、篩選移到列表上方、
// 統計分成分頁；新增寵物：完成學習單元累積點數兌換服裝。

import { generateQuiz, quizPoolCount, QUIZ_LEVELS } from './quiz-gen.js';
import type { QuizQuestion, WordQuizType } from './quiz-gen.js';
import * as api from './api.js';
import type { ActivityEvent, BookmarkMap, LocalData, PetState, ProgressBackup, ProgressMap, QuizResult, WordStatsMap } from './api.js';
import { backupFileName, parseBackup } from './backup.js';
import { completeEventId, dateKey, quizEventId, summarizeDaily } from './daily.js';
import { wrongListFrom } from './review.js';
import { BOOKMARK_SECTIONS, bookmarkCount, bookmarkedRefs, groupBookmarks, isBookmarked } from './bookmarks.js';
import type { BookmarkSection } from './bookmarks.js';
import { LANGS, QUIZ_CATEGORIES } from './types.js';
import type {
  DataFile,
  DataSection,
  GrammarItem,
  Lang,
  LanguageMeta,
  ListeningItem,
  NovelItem,
  QuizCategory,
  ReadingItem,
  Section,
  VideoItem,
  WordItem,
} from './types.js';
import { initCloud, onSyncState } from './cloud.js';
import type { SyncState } from './cloud.js';
import { speak, speakLines, stopSpeaking } from './speech.js';
import { ChapterJump, ChipRow, Icon, LETTERS, PageJump, Pagination, Practice, Segmented } from './ui.js';
import { BACKGROUNDS, OUTFIT_COST, OUTFITS, OutfitThumb, PETS, PetArt, PetBackground, SLOT_LABEL } from './pets.js';
import type { Slot } from './pets.js';
import { SecIcon } from './icons.js';

const { useCallback, useEffect, useMemo, useRef, useState } = React;

// ---------- 資料載入（分語分區 lazy fetch + 快取 + 下載進度） ----------

const dataCache = new Map<string, Promise<DataFile<never>>>();
const byteListeners = new Set<(key: string, bytes: number) => void>();

function fetchSection(lang: Lang, section: DataSection): Promise<DataFile<never>> {
  const cacheKey = `${lang}-${section}`;
  let p = dataCache.get(cacheKey);
  if (!p) {
    p = (async () => {
      const res = await fetch(`data/${lang}-${section}.json`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      if (!res.body || !('getReader' in res.body)) return (await res.json()) as DataFile<never>;
      const reader = res.body.getReader();
      const chunks: Uint8Array[] = [];
      let received = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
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
      return JSON.parse(new TextDecoder().decode(all)) as DataFile<never>;
    })();
    p.catch(() => dataCache.delete(cacheKey)); // 失敗不快取，允許重試
    dataCache.set(cacheKey, p);
  }
  return p;
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function writeJson(key: string, v: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch {
    /* ignore */
  }
}

const PAGE_SIZE = 20;

// ---------- 導覽設定 ----------

const SEC: Record<Section, { label: string; glyph: string; hint: string }> = {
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

const NAV_GROUPS: { title: string; items: Section[] }[] = [
  { title: '學習', items: ['words', 'grammar', 'listening', 'reading', 'videos', 'novels'] },
  { title: '練習', items: ['quiz', 'review', 'bookmarks'] },
  { title: '我的', items: ['pets', 'stats'] },
];

const THEME_COLORS: { id: string; name: string; hex: string }[] = [
  { id: 'vermilion', name: '朱紅', hex: '#e0533a' },
  { id: 'sky', name: '天空藍', hex: '#2f62e6' },
  { id: 'rose', name: '玫瑰粉', hex: '#c2337a' },
  { id: 'forest', name: '森林綠', hex: '#2f8f5b' },
  { id: 'lavender', name: '薰衣草', hex: '#7b5bd6' },
  { id: 'tangerine', name: '蜜柑橘', hex: '#e07a1f' },
  { id: 'celadon', name: '青瓷', hex: '#138a8a' },
  { id: 'ink', name: '墨灰', hex: '#4a4f5c' },
];

interface ThemePref {
  /** 'auto' 跟著語言，或 #rrggbb */
  color: string;
  mode: 'system' | 'light' | 'dark';
}

const SHOP_PANES: Record<string, string> = {
  head: '帽子與頭飾',
  face: '眼鏡與臉部裝飾',
  neck: '圍巾、領結與項鍊',
  hold: '手上道具',
  body: '衣服與外套',
  bg: '寵物頁背景',
};

const MOBILE_TABS: Section[] = ['words', 'grammar', 'quiz', 'pets'];

const ALL_SECTIONS = Object.keys(SEC) as Section[];

const DATA_SECTIONS: DataSection[] = ['words', 'grammar', 'listening', 'reading', 'videos', 'novels'];

const SECTION_LABELS: Record<string, string> = {
  words: '單字',
  grammar: '文法',
  listening: '聽力',
  reading: '閱讀',
  videos: '影片',
  novels: '小說',
};

function wordTypeLabel(type: WordQuizType, langName: string): string {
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

interface Filters {
  status: string; // all | done | undone
  level: string;
  category: string;
  pos: string;
  letter: string;
  search: string;
}
const EMPTY_FILTERS: Filters = { status: 'all', level: 'all', category: 'all', pos: 'all', letter: 'all', search: '' };

interface QuizState {
  category: QuizCategory;
  questions: QuizQuestion[];
  index: number;
  picked: (number | null)[];
  finished: boolean;
  saved: boolean;
  level: string;
  wordType: WordQuizType;
  session: number;
}

interface Toast {
  id: number;
  text: string;
  pet?: boolean;
}

function parseHash(): { lang?: Lang; section?: Section } {
  const h = decodeURIComponent(location.hash.replace(/^#/, ''));
  const m = h.match(/^(ja|en|es)-([a-z]+)$/);
  if (!m) return {};
  const section = ALL_SECTIONS.includes(m[2] as Section) ? (m[2] as Section) : undefined;
  return { lang: m[1] as Lang, section };
}

const fmtBytes = (n: number) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.round(n / 1024)} KB`);

// ---------- 主程式 ----------

export default function App() {
  const savedUi = useMemo(() => readJson<{ lang?: Lang; section?: Section }>('la-ui', {}), []);
  const fromHash = useMemo(parseHash, []);
  const [lang, setLang] = useState<Lang>(fromHash.lang ?? savedUi.lang ?? 'ja');
  const [section, setSection] = useState<Section>(fromHash.section ?? savedUi.section ?? 'words');
  const [moreOpen, setMoreOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [progress, setProgressState] = useState<ProgressMap>({});
  const [loaded, setLoaded] = useState<Record<string, DataFile<never>>>({});
  const [loadError, setLoadError] = useState<Record<string, string>>({});
  const [loadingBytes, setLoadingBytes] = useState<Record<string, number>>({});
  const [metas, setMetas] = useState<Record<string, LanguageMeta>>({});
  const [totals, setTotals] = useState<Record<string, number>>(() => readJson('la-totals', {}));

  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [page, setPage] = useState(1);
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const [statsTab, setStatsTab] = useState<string>('daily');
  const [statsCategory, setStatsCategory] = useState<string>('all');
  const [quizResults, setQuizResults] = useState<QuizResult[]>([]);
  const [wordStats, setWordStats] = useState<WordStatsMap>({});
  const [bookmarks, setBookmarks] = useState<BookmarkMap>(() => api.loadBookmarks());
  const [bookmarkFilter, setBookmarkFilter] = useState<string>('all');
  const pendingJump = useRef<{ section: BookmarkSection; itemKey: string } | null>(null);
  const [activity, setActivity] = useState<ActivityEvent[]>([]);
  const [dailyRange, setDailyRange] = useState<number>(7);
  const [dailyScope, setDailyScope] = useState<string>('current');
  const [pendingBackup, setPendingBackup] = useState<(ProgressBackup & { pets?: unknown }) | null>(null);
  const [backupMsg, setBackupMsg] = useState<string>('');
  const [backupText, setBackupText] = useState<string>('');
  const backupFileRef = useRef<HTMLInputElement | null>(null);
  const [bookIdx, setBookIdx] = useState(0);
  const [chapterIdx, setChapterIdx] = useState(0);
  const [quiz, setQuiz] = useState<QuizState | null>(null);
  const [quizLoading, setQuizLoading] = useState(false);
  const [quizLevel, setQuizLevel] = useState<string>('all');
  const [quizWordType, setQuizWordType] = useState<WordQuizType>('mixed');
  const [playingKey, setPlayingKey] = useState<string | null>(null);
  const [sync, setSync] = useState<{ state: SyncState; err: string }>({ state: 'connecting', err: '' });
  const [pets, setPets] = useState<PetState>(() => api.loadPets());
  const [petBounce, setPetBounce] = useState(0);
  const [buying, setBuying] = useState<string | null>(null);
  const [petPickOpen, setPetPickOpen] = useState(false);
  const [shopTab, setShopTab] = useState<string>('all');
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [theme, setTheme] = useState<ThemePref>(() => {
    const t = readJson<Partial<ThemePref>>('la-theme', {});
    return {
      color: typeof t.color === 'string' && (t.color === 'auto' || /^#[0-9a-f]{6}$/i.test(t.color)) ? t.color : 'auto',
      mode: t.mode === 'light' || t.mode === 'dark' ? t.mode : 'system',
    };
  });
  const [themeOpen, setThemeOpen] = useState(false);
  const toastId = useRef(0);
  const mainRef = useRef<HTMLElement | null>(null);

  const toast = useCallback((text: string, pet = false) => {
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
      } catch {
        /* ignore */
      }
    }
  }, [lang, section]);

  useEffect(() => {
    const onHash = () => {
      const p = parseHash();
      if (p.lang) setLang(p.lang);
      if (p.section) setSection(p.section);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => writeJson('la-totals', totals), [totals]);

  // 外觀：主題顏色與淺色／深色
  useEffect(() => {
    writeJson('la-theme', theme);
    const root = document.documentElement;
    if (theme.mode === 'system') root.style.removeProperty('color-scheme');
    else root.style.setProperty('color-scheme', theme.mode);
  }, [theme]);

  // 初始載入 + 雲端同步
  const applyLocal = useCallback((d: LocalData) => {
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
    const onBytes = (key: string, bytes: number) => setLoadingBytes((b) => ({ ...b, [key]: bytes }));
    byteListeners.add(onBytes);
    return () => {
      off();
      byteListeners.delete(onBytes);
    };
  }, [applyLocal]);

  const ensureLoaded = useCallback((l: Lang, s: DataSection) => {
    const key = `${l}-${s}`;
    fetchSection(l, s)
      .then((data) => {
        setLoaded((prev) => (prev[key] ? prev : { ...prev, [key]: data }));
        setLoadError((prev) => {
          if (!prev[key]) return prev;
          const next = { ...prev };
          delete next[key];
          return next;
        });
        if (data.languageMeta) setMetas((prev) => (prev[l] ? prev : { ...prev, [l]: data.languageMeta }));
        const total =
          s === 'novels'
            ? (data.items as unknown as NovelItem[]).reduce((n, b) => n + b.chapters.length, 0)
            : data.items.length;
        setTotals((prev) => (prev[key] === total ? prev : { ...prev, [key]: total }));
      })
      .catch((e: unknown) => {
        setLoadError((prev) => ({ ...prev, [key]: e instanceof Error ? e.message : '載入失敗' }));
      });
  }, []);

  // 目前區需要的資料
  useEffect(() => {
    if (section === 'stats' || section === 'review') ensureLoaded(lang, 'words');
    else if (section === 'bookmarks') BOOKMARK_SECTIONS.forEach((s) => ensureLoaded(lang, s));
    else if (section === 'quiz') (['words', 'grammar', 'reading', 'listening'] as DataSection[]).forEach((s) => ensureLoaded(lang, s));
    else if (section === 'pets') {
      /* 不需教材 */
    } else ensureLoaded(lang, section as DataSection);
  }, [lang, section, ensureLoaded]);

  // 背景載入其他語言的小檔，讓語言卡片顯示總數（大檔只在需要時載入）
  useEffect(() => {
    const t = setTimeout(() => {
      for (const l of LANGS) for (const s of ['grammar', 'listening', 'reading', 'videos', 'novels'] as DataSection[]) {
        if (l.id === 'ja' && s === 'grammar') continue;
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
    if (!jump || section !== jump.section) return;
    const data = loaded[`${lang}-${jump.section}`];
    if (!data) return;
    const items = data.items as unknown as { key: string }[];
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
    const onKey = (e: KeyboardEvent) => {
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
  const quizCounts = useMemo<Record<QuizCategory, number> | null>(() => {
    const words = loaded[`${lang}-words`];
    const grammar = loaded[`${lang}-grammar`];
    const reading = loaded[`${lang}-reading`];
    const listening = loaded[`${lang}-listening`];
    if (!words || !grammar || !reading || !listening) return null;
    const data = {
      words: words.items as unknown[],
      grammar: grammar.items as unknown[],
      reading: reading.items as unknown[],
      listening: listening.items as unknown[],
    };
    return Object.fromEntries(QUIZ_CATEGORIES.map((c) => [c.id, quizPoolCount(lang, c.id, data, quizLevel)])) as Record<QuizCategory, number>;
  }, [lang, quizLevel, loaded]);

  // 聽讀音題進題自動播放一次
  const quizSession = quiz?.session;
  const quizIndex = quiz?.index;
  const quizFinished = quiz?.finished;
  const currentAudio = quiz && !quiz.finished ? quiz.questions[quiz.index]?.audioText : undefined;
  useEffect(() => {
    if (currentAudio) speak(currentAudio, ttsLocale);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quizSession, quizIndex, quizFinished]);

  const isDone = useCallback(
    (l: Lang, s: DataSection, itemKey: string) => progress[`${l}:${s}:${itemKey}`]?.done === true,
    [progress],
  );

  // ---------- 寵物點數 ----------

  const QUIZ_POINTS = 10;
  const unitsDone = useMemo(() => Object.values(progress).filter((v) => v.done).length, [progress]);
  const earned = unitsDone + quizResults.length * QUIZ_POINTS;
  const points = Math.max(0, earned - pets.spent);
  const activePet = PETS.find((p) => p.id === pets.active) ?? PETS[0];
  const activeEquip = pets.equipped[activePet.id] ?? {};

  const toggleDone = useCallback(
    (l: Lang, s: DataSection, itemKey: string, done: boolean) => {
      const key = `${l}:${s}:${itemKey}`;
      const wasDone = progress[key]?.done === true;
      const updatedAt = new Date().toISOString();
      setProgressState((prev) => ({ ...prev, [key]: { done, updatedAt } }));
      api.setProgress(key, done, updatedAt);
      if (done && !wasDone) {
        setActivity(
          api.recordActivity({
            id: completeEventId(key, updatedAt),
            date: dateKey(new Date(updatedAt)),
            ts: updatedAt,
            lang: l,
            kind: 'complete',
            section: s,
            itemKey,
          }),
        );
        const nextPoints = points + 1;
        setPetBounce((n) => n + 1);
        if (nextPoints > 0 && nextPoints % OUTFIT_COST === 0) toast(`${activePet.name}：點數 ${nextPoints}，可以兌換新服裝了！`, true);
        else toast(`+1 點　${activePet.name}好開心（共 ${nextPoints} 點）`, true);
      }
    },
    [progress, points, activePet, toast],
  );

  const updatePets = (fn: (p: PetState) => PetState) => setPets((prev) => api.savePets(fn(prev)));

  // 待複習數量、重點標記數量（目前語言）
  const reviewCount = wrongListFrom(wordStats, progress, lang).length;
  const bookmarkTotal = bookmarkCount(bookmarks, lang);

  const toggleBookmark = (s: BookmarkSection, itemKey: string) => {
    const next = !isBookmarked(bookmarks, lang, s, itemKey);
    const updatedAt = new Date().toISOString();
    setBookmarks((prev) => ({ ...prev, [`${lang}:${s}:${itemKey}`]: { bookmarked: next, updatedAt } }));
    api.setBookmark(lang, s, itemKey, next, updatedAt);
  };

  const starButton = (s: BookmarkSection, itemKey: string, withLabel = false) => {
    const marked = isBookmarked(bookmarks, lang, s, itemKey);
    return (
      <button
        type="button"
        className={marked ? (withLabel ? 'btn star on' : 'icon-btn star on') : withLabel ? 'btn star' : 'icon-btn star'}
        aria-pressed={marked}
        aria-label={marked ? '取消重點標記' : '標記為重點'}
        title={marked ? '已標記重點（點按取消）' : '標記為重點'}
        onClick={(e: React.MouseEvent) => {
          e.stopPropagation();
          toggleBookmark(s, itemKey);
        }}
      >
        <Icon name="star" fill={marked} />
        {withLabel && <span>{marked ? '已標記重點' : '標記重點'}</span>}
      </button>
    );
  };

  const jumpToBookmark = (s: BookmarkSection, itemKey: string) => {
    pendingJump.current = { section: s, itemKey };
    selectSection(s);
  };

  const markWordLearned = (wordKey: string, wrongCount: number) => {
    toggleDone(lang, 'words', wordKey, true);
    api.setWordLearned(lang, wordKey, true);
    setWordStats((prev) => ({
      ...prev,
      [`${lang}:${wordKey}`]: { wrongCount: prev[`${lang}:${wordKey}`]?.wrongCount ?? wrongCount, learned: true },
    }));
  };

  const doneCountFor = (l: Lang, s?: DataSection) =>
    Object.entries(progress).filter(([k, v]) => v.done && k.startsWith(s ? `${l}:${s}:` : `${l}:`)).length;
  const totalFor = (l: Lang) => {
    const vals = DATA_SECTIONS.map((s) => totals[`${l}-${s}`]).filter((n): n is number => typeof n === 'number');
    return vals.length === DATA_SECTIONS.length ? vals.reduce((a, b) => a + b, 0) : null;
  };

  const selectLang = (l: Lang) => {
    setLang(l);
    setMoreOpen(false);
  };
  const selectSection = (s: Section) => {
    setSection(s);
    setMoreOpen(false);
  };

  const updateFilter = (patch: Partial<Filters>) => {
    setFilters((f) => ({ ...f, ...patch }));
    setPage(1);
  };
  const clearFilters = () => {
    setFilters(EMPTY_FILTERS);
    setPage(1);
  };

  // 目前區 items（列表型四區）
  const listSection: DataSection | null =
    section === 'words' || section === 'grammar' || section === 'reading' || section === 'listening' ? section : null;
  const currentData = listSection ? loaded[`${lang}-${listSection}`] : undefined;
  const currentItems = useMemo(() => (currentData?.items ?? []) as unknown as Record<string, unknown>[], [currentData]);

  const countBy = (field: string) => {
    const map = new Map<string, number>();
    for (const it of currentItems) {
      const v = it[field];
      if (typeof v === 'string' && v) map.set(v, (map.get(v) ?? 0) + 1);
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  };

  const filteredItems = useMemo(() => {
    if (!listSection) return [];
    const q = filters.search.trim().toLowerCase();
    return currentItems.filter((it) => {
      const key = String(it.key ?? '');
      if (filters.status === 'done' && !isDone(lang, listSection, key)) return false;
      if (filters.status === 'undone' && isDone(lang, listSection, key)) return false;
      if (filters.level !== 'all' && it.level !== filters.level) return false;
      if (filters.category !== 'all' && it.category !== filters.category) return false;
      if (listSection === 'words') {
        if (filters.pos !== 'all' && it.pos !== filters.pos) return false;
        if (filters.letter !== 'all') {
          const first = String(it.word ?? '').charAt(0).toUpperCase();
          if (first !== filters.letter) return false;
        }
      }
      if (q) {
        const hay = [it.word, it.reading, it.meaning, it.title, it.pattern, it.explanation, it.intro]
          .filter((v): v is string => typeof v === 'string')
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [currentItems, filters, isDone, lang, listSection]);

  // 匯出成 Markdown 時交出目前篩選後的全部項目（畫面一次只顯示 20 筆）
  useEffect(() => {
    if (!listSection) return;
    const onExport = (e: Event) => {
      const rows = filteredItems.map((it) => {
        const row: Record<string, string> = {};
        for (const [k, v] of [
          ['項目', it.word ?? it.title],
          ['讀音', it.reading],
          ['詞性', it.pos],
          ['意思', it.meaning],
          ['等級', it.level],
          ['分類', it.category],
          ['例句', it.example],
          ['例句意思', it.exampleMeaning],
        ] as [string, unknown][]) {
          if (typeof v === 'string' && v) row[k] = v;
        }
        row['完成'] = isDone(lang, listSection, String(it.key ?? '')) ? '是' : '否';
        return row;
      });
      (e as CustomEvent).detail?.setRows?.('.cards', rows);
    };
    window.addEventListener('claude:export', onExport);
    return () => window.removeEventListener('claude:export', onExport);
  }, [filteredItems, listSection, lang, isDone]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filteredItems.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const goPage = (p: number) => {
    setPage(p);
    setExpandedKey(null);
    document.getElementById('list-top')?.scrollIntoView({ block: 'start' });
  };

  // ---------- 載入狀態 ----------

  const loadingView = (key: string, retry: () => void) => {
    const err = loadError[key];
    if (err) {
      return (
        <div className="empty">
          <p>資料載入失敗（{err}）。</p>
          <button type="button" className="btn" onClick={retry}>
            重試
          </button>
        </div>
      );
    }
    const b = loadingBytes[key];
    return (
      <div className="loading">
        <span className="spinner" aria-hidden="true" />
        <span>載入教材中{b ? `… 已下載 ${fmtBytes(b)}` : '…'}</span>
      </div>
    );
  };

  // ---------- 篩選列 ----------

  const renderToolbar = () => {
    if (!listSection || !currentData) return null;
    const levels = countBy('level');
    const categories = countBy('category');
    const poses = listSection === 'words' ? countBy('pos') : [];
    const letters =
      listSection === 'words'
        ? [...new Set(currentItems.map((it) => String(it.word ?? '').charAt(0).toUpperCase()).filter(Boolean))].sort()
        : [];
    const active: { label: string; clear: () => void }[] = [];
    if (filters.category !== 'all') active.push({ label: filters.category, clear: () => updateFilter({ category: 'all' }) });
    if (filters.pos !== 'all') active.push({ label: filters.pos, clear: () => updateFilter({ pos: 'all' }) });
    if (filters.letter !== 'all') active.push({ label: `首字 ${filters.letter}`, clear: () => updateFilter({ letter: 'all' }) });
    const anyFilter =
      filters.status !== 'all' || filters.level !== 'all' || active.length > 0 || filters.search.trim() !== '';
    const doneLabel = listSection === 'words' ? '已學會' : listSection === 'reading' ? '已讀完' : listSection === 'listening' ? '已聽完' : '已完成';
    return (
      <div className="toolbar">
        <div className="tb-row">
          <label className="search">
            <Icon name="search" />
            <input
              type="search"
              placeholder={listSection === 'words' ? '搜尋單字、讀音或中文意思' : '搜尋標題或內容'}
              value={filters.search}
              onChange={(e: React.ChangeEvent) => updateFilter({ search: e.target.value })}
              aria-label="搜尋"
            />
          </label>
          <button
            type="button"
            className={filtersOpen || active.length ? 'btn filter-btn on' : 'btn filter-btn'}
            aria-expanded={filtersOpen}
            onClick={() => setFiltersOpen((o) => !o)}
          >
            <Icon name="filter" />
            <span>篩選</span>
            {active.length > 0 && <span className="badge-n">{active.length}</span>}
          </button>
          <Segmented
            label="完成狀態"
            value={filters.status}
            onChange={(v) => updateFilter({ status: v })}
            options={[
              { value: 'all', label: '全部' },
              { value: 'undone', label: '未完成' },
              { value: 'done', label: doneLabel },
            ]}
          />
        </div>
        <ChipRow
          scroll
          label="等級"
          value={filters.level}
          onChange={(v) => updateFilter({ level: v })}
          options={[{ value: 'all', label: '全部等級', count: currentItems.length }, ...levels.map(([v, n]) => ({ value: v, label: v, count: n }))]}
        />
        {filtersOpen && (
          <div className="filter-panel">
            <div className="fp-group">
              <h4>{listSection === 'grammar' ? '文法分類' : '主題'}</h4>
              <ChipRow
                value={filters.category}
                onChange={(v) => updateFilter({ category: v })}
                options={[{ value: 'all', label: '全部' }, ...categories.map(([v, n]) => ({ value: v, label: v, count: n }))]}
              />
            </div>
            {listSection === 'words' && (
              <>
                <div className="fp-group">
                  <h4>詞性</h4>
                  <ChipRow
                    value={filters.pos}
                    onChange={(v) => updateFilter({ pos: v })}
                    options={[{ value: 'all', label: '全部' }, ...poses.map(([v, n]) => ({ value: v, label: v, count: n }))]}
                  />
                </div>
                <div className="fp-group">
                  <h4>字母（首字）</h4>
                  <ChipRow
                    value={filters.letter}
                    onChange={(v) => updateFilter({ letter: v })}
                    options={[{ value: 'all', label: '全部' }, ...letters.map((v) => ({ value: v, label: v }))]}
                  />
                </div>
              </>
            )}
            <div className="fp-foot">
              <button type="button" className="btn ghost" onClick={clearFilters}>
                清除篩選
              </button>
              <button type="button" className="btn primary" onClick={() => setFiltersOpen(false)}>
                完成，查看結果
              </button>
            </div>
          </div>
        )}
        <div className="tb-meta" id="list-top">
          <span className="count">
            共 <strong>{filteredItems.length}</strong> {listSection === 'words' ? '個單字' : listSection === 'grammar' ? '課' : listSection === 'reading' ? '篇' : '則'}
            {filteredItems.length !== currentItems.length && <span className="muted">（全部 {currentItems.length}）</span>}
          </span>
          {active.map((a) => (
            <button key={a.label} type="button" className="pill" onClick={a.clear} aria-label={`移除篩選 ${a.label}`}>
              {a.label}
              <Icon name="x" size={14} />
            </button>
          ))}
          {anyFilter && (
            <button type="button" className="link-btn" onClick={clearFilters}>
              清除篩選
            </button>
          )}
          <span className="tb-spacer" />
          <PageJump compact page={safePage} totalPages={totalPages} onPage={goPage} />
        </div>
      </div>
    );
  };

  // ---------- 列表卡片 ----------

  const doneButton = (s: DataSection, itemKey: string, label: string, doneLabel: string) => {
    const done = isDone(lang, s, itemKey);
    return (
      <button
        type="button"
        className={done ? 'btn done-btn on' : 'btn done-btn'}
        aria-pressed={done}
        onClick={(e: React.MouseEvent) => {
          e.stopPropagation();
          toggleDone(lang, s, itemKey, !done);
        }}
      >
        <Icon name="check" />
        <span>{done ? doneLabel : label}</span>
      </button>
    );
  };

  const cardShell = (itemKey: string, head: any, detail: any, done: boolean, lead?: any, trail?: any) => {
    const expanded = expandedKey === itemKey;
    const toggle = () => setExpandedKey(expanded ? null : itemKey);
    return (
      <article key={itemKey} id={`item-${itemKey}`} className={`card${done ? ' is-done' : ''}${expanded ? ' open' : ''}`}>
        <div className="card-head">
          {lead}
          <div
            className="card-main"
            role="button"
            tabIndex={0}
            aria-expanded={expanded}
            onClick={toggle}
            onKeyDown={(e: React.KeyboardEvent) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                toggle();
              }
            }}
          >
            {head}
          </div>
          <div className="trail">
            {trail}
            <button type="button" className="icon-btn chev" aria-label={expanded ? '收合' : '展開'} aria-expanded={expanded} onClick={toggle}>
              <Icon name="chevron" />
            </button>
          </div>
        </div>
        {expanded && <div className="card-body">{detail}</div>}
      </article>
    );
  };

  const badges = (level?: string, category?: string) => (
    <span className="tags">
      {level && <span className="tag lv">{level}</span>}
      {category && <span className="tag">{category}</span>}
    </span>
  );

  const renderWordCard = (raw: Record<string, unknown>) => {
    const w = raw as unknown as WordItem;
    const done = isDone(lang, 'words', w.key);
    return cardShell(
      w.key,
      <div className="word-row">
        <div className="wr-word">
          <span className="w-text" lang={lang}>{w.word}</span>
          {w.reading && <span className="w-read">{w.reading}</span>}
        </div>
        <div className="wr-mean">
          {w.pos && <span className="w-pos">{w.pos}</span>}
          <span className="w-mean">{w.meaning}</span>
        </div>
        {badges(w.level, w.category)}
      </div>,
      <>
        {w.example && (
          <div className="example">
            <div className="ex-line">
              <p className="ex-text" lang={lang}>{w.example}</p>
              <button type="button" className="icon-btn" aria-label="唸例句" onClick={() => speak(w.example, ttsLocale)}>
                <Icon name="speaker" />
              </button>
            </div>
            {w.exampleMeaning && <p className="ex-mean">{w.exampleMeaning}</p>}
          </div>
        )}
        <div className="actions">
          <button type="button" className="btn" onClick={() => speak(w.word, ttsLocale)}>
            <Icon name="speaker" />
            <span>唸單字</span>
          </button>
          {w.example && (
            <button type="button" className="btn" onClick={() => speak(w.example, ttsLocale)}>
              <Icon name="speaker" />
              <span>唸例句</span>
            </button>
          )}
          {starButton('words', w.key, true)}
          {doneButton('words', w.key, '標記為已學會', '已學會')}
        </div>
      </>,
      done,
      <div className="lead">
        <button
          type="button"
          className={done ? 'learned on' : 'learned'}
          aria-label={done ? '取消已學會' : '標記為已學會'}
          aria-pressed={done}
          title={done ? '已學會（點按取消）' : '標記為已學會'}
          onClick={() => toggleDone(lang, 'words', w.key, !done)}
        >
          <Icon name="check" size={16} />
        </button>
      </div>,
      <>
        <button type="button" className="icon-btn" aria-label={`唸 ${w.word}`} onClick={() => speak(w.word, ttsLocale)}>
          <Icon name="speaker" />
        </button>
        {starButton('words', w.key)}
      </>,
    );
  };

  const titleHead = (title: string, level?: string, category?: string, extra?: any) => (
    <div className="title-row">
      <span className="t-title">{title}</span>
      {extra}
      {badges(level, category)}
    </div>
  );

  const renderGrammarCard = (raw: Record<string, unknown>) => {
    const g = raw as unknown as GrammarItem;
    const done = isDone(lang, 'grammar', g.key);
    return cardShell(
      g.key,
      titleHead(g.title, g.level, g.category),
      <>
        {g.pattern && <p className="pattern" lang={lang}>{g.pattern}</p>}
        {g.explanation && <p className="prose">{g.explanation}</p>}
        {g.examples?.length > 0 && (
          <div className="example">
            {g.examples.map((ex, i) => (
              <div key={i} className="ex-item">
                <div className="ex-line">
                  <p className="ex-text" lang={lang}>{ex.text}</p>
                  <button type="button" className="icon-btn" aria-label="朗讀例句" onClick={() => speak(ex.text, ttsLocale)}>
                    <Icon name="speaker" />
                  </button>
                </div>
                {ex.meaning && <p className="ex-mean">{ex.meaning}</p>}
              </div>
            ))}
          </div>
        )}
        <Practice questions={g.quiz ?? []} />
        <div className="actions">
          {starButton('grammar', g.key, true)}
          {doneButton('grammar', g.key, '標記為已完成', '已完成')}
        </div>
      </>,
      done,
      <div className="lead">
        <span className={done ? 'status-dot on' : 'status-dot'} title={done ? '已完成' : '未完成'}>
          <Icon name="check" size={14} />
        </span>
      </div>,
      starButton('grammar', g.key),
    );
  };

  const vocabList = (vocab: { word: string; meaning: string; reading?: string }[] | undefined) =>
    vocab && vocab.length > 0 ? (
      <section className="vocab">
        <h4>生詞</h4>
        <ul>
          {vocab.map((v, i) => (
            <li key={i}>
              <button type="button" className="icon-btn sm" aria-label={`朗讀 ${v.word}`} onClick={() => speak(v.word, ttsLocale)}>
                <Icon name="speaker" size={16} />
              </button>
              <span className="v-word" lang={lang}>{v.word}</span>
              {v.reading && <span className="v-read">{v.reading}</span>}
              <span className="v-mean">{v.meaning}</span>
            </li>
          ))}
        </ul>
      </section>
    ) : null;

  const renderReadingCard = (raw: Record<string, unknown>) => {
    const r = raw as unknown as ReadingItem;
    const done = isDone(lang, 'reading', r.key);
    const playing = playingKey === `r:${r.key}`;
    return cardShell(
      r.key,
      titleHead(r.title, r.level, r.category),
      <>
        <div className="actions top">
          <button type="button" className="btn primary" onClick={() => playText(`r:${r.key}`, r.body ?? [])}>
            <Icon name={playing ? 'stop' : 'speaker'} />
            <span>{playing ? '停止朗讀' : '朗讀全文'}</span>
          </button>
        </div>
        <div className="reading" lang={lang}>
          {(r.body ?? []).map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
        {vocabList(r.vocab)}
        <Practice questions={r.questions ?? []} title="理解練習" />
        <div className="actions">
          {starButton('reading', r.key, true)}
          {doneButton('reading', r.key, '標記為已讀完', '已讀完')}
        </div>
      </>,
      done,
      <div className="lead">
        <span className={done ? 'status-dot on' : 'status-dot'} title={done ? '已讀完' : '未讀'}>
          <Icon name="check" size={14} />
        </span>
      </div>,
      starButton('reading', r.key),
    );
  };

  const playText = (key: string, lines: string[]) => {
    if (playingKey === key) {
      setPlayingKey(null);
      stopSpeaking();
      return;
    }
    setPlayingKey(key);
    speakLines(lines, ttsLocale, () => setPlayingKey((k) => (k === key ? null : k)));
  };

  const renderListeningCard = (raw: Record<string, unknown>) => {
    const item = raw as unknown as ListeningItem;
    const done = isDone(lang, 'listening', item.key);
    const playing = playingKey === `l:${item.key}`;
    return cardShell(
      item.key,
      titleHead(item.title, item.level, item.category),
      <>
        {item.intro && <p className="intro">{item.intro}</p>}
        <div className="actions top">
          <button
            type="button"
            className="btn primary"
            onClick={() => playText(`l:${item.key}`, (item.script ?? []).map((l) => l.text))}
          >
            <Icon name={playing ? 'stop' : 'play'} fill={!playing} />
            <span>{playing ? '停止播放' : '播放全部'}</span>
          </button>
        </div>
        <div className="script" lang={lang}>
          {(item.script ?? []).map((line, i) => (
            <div key={i} className="line">
              {line.speaker && <span className="speaker">{line.speaker}</span>}
              <p>{line.text}</p>
              <button type="button" className="icon-btn sm" aria-label="朗讀這一行" onClick={() => speak(line.text, ttsLocale)}>
                <Icon name="speaker" size={16} />
              </button>
            </div>
          ))}
        </div>
        <Practice questions={item.questions ?? []} title="理解練習" />
        <div className="actions">
          {starButton('listening', item.key, true)}
          {doneButton('listening', item.key, '標記為已聽完', '已聽完')}
        </div>
      </>,
      done,
      <div className="lead">
        <span className={done ? 'status-dot on' : 'status-dot'} title={done ? '已聽完' : '未聽'}>
          <Icon name="check" size={14} />
        </span>
      </div>,
      starButton('listening', item.key),
    );
  };

  const renderListSection = () => {
    if (!listSection) return null;
    const key = `${lang}-${listSection}`;
    if (!currentData) return loadingView(key, () => ensureLoaded(lang, listSection));
    const renderCard =
      listSection === 'words'
        ? renderWordCard
        : listSection === 'grammar'
          ? renderGrammarCard
          : listSection === 'reading'
            ? renderReadingCard
            : renderListeningCard;
    return (
      <>
        {renderToolbar()}
        {pageItems.length === 0 ? (
          <div className="empty">
            <p>沒有符合篩選條件的內容。</p>
            <button type="button" className="btn" onClick={clearFilters}>
              清除篩選
            </button>
          </div>
        ) : (
          <div className={listSection === 'words' ? 'cards words' : 'cards'}>{pageItems.map(renderCard)}</div>
        )}
        <Pagination page={safePage} totalPages={totalPages} onPage={goPage} />
      </>
    );
  };

  // ---------- 影片 ----------

  const renderVideos = () => {
    const data = loaded[`${lang}-videos`];
    if (!data) return loadingView(`${lang}-videos`, () => ensureLoaded(lang, 'videos'));
    const videos = data.items as unknown as VideoItem[];
    return (
      <>
        <p className="count">共 <strong>{videos.length}</strong> 支影片，點卡片在 YouTube 開啟</p>
        <div className="video-grid">
          {videos.map((v, i) => {
            const done = isDone(lang, 'videos', v.key);
            const safeUrl = typeof v.url === 'string' && v.url.startsWith('https://') ? v.url : undefined;
            return (
              <article key={v.key} className={done ? 'video is-done' : 'video'}>
                <a href={safeUrl} target="_blank" rel="noreferrer" className={`poster p${i % 4}`}>
                  <span className="poster-glyph" aria-hidden="true">{langMeta.icon}</span>
                  <span className="poster-play" aria-hidden="true">
                    <Icon name="play" size={22} fill />
                  </span>
                  {v.level && <span className="tag lv on-poster">{v.level}</span>}
                  {done && (
                    <span className="poster-done">
                      <Icon name="check" size={14} /> 已看完
                    </span>
                  )}
                </a>
                <div className="video-info">
                  {v.focus && <p className="video-focus">{v.focus}</p>}
                  <h3 className="video-title">
                    <a href={safeUrl} target="_blank" rel="noreferrer">{v.title}</a>
                  </h3>
                  {v.channel && <p className="muted">{v.channel}</p>}
                  <div className="actions">
                    <a className="btn" href={safeUrl} target="_blank" rel="noreferrer">
                      <Icon name="external" />
                      <span>在 YouTube 觀看</span>
                    </a>
                    {doneButton('videos', v.key, '標記為已看完', '已看完')}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </>
    );
  };

  // ---------- 小說 ----------

  const renderNovels = () => {
    const data = loaded[`${lang}-novels`];
    if (!data) return loadingView(`${lang}-novels`, () => ensureLoaded(lang, 'novels'));
    const books = data.items as unknown as NovelItem[];
    if (books.length === 0) return <p className="empty">尚無小說。</p>;
    const book = books[Math.min(bookIdx, books.length - 1)];
    const chapters = book.chapters ?? [];
    const chIdx = Math.max(0, Math.min(chapterIdx, chapters.length - 1));
    const chapter = chapters[chIdx];
    const readCount = chapters.filter((c) => isDone(lang, 'novels', c.key)).length;
    const pct = chapters.length ? Math.round((readCount / chapters.length) * 100) : 0;
    const goChapter = (i: number) => {
      setChapterIdx(i);
      document.getElementById('chapter-top')?.scrollIntoView({ block: 'start' });
    };
    return (
      <div className="novel">
        <div className="book-tabs" role="tablist" aria-label="選擇小說">
          {books.map((b, i) => (
            <button
              key={b.key ?? b.title}
              type="button"
              role="tab"
              aria-selected={i === bookIdx}
              className={i === bookIdx ? 'book-tab on' : 'book-tab'}
              onClick={() => {
                setBookIdx(i);
                setChapterIdx(0);
              }}
            >
              <Icon name="book" />
              <span>{b.title}</span>
            </button>
          ))}
        </div>
        <div className="novel-layout">
          <aside className="novel-side">
            <div className="book-card">
              <h3 lang={lang}>{book.title}</h3>
              <p className="muted">
                {book.author}
                {book.level && <span className="tag lv">{book.level}</span>}
              </p>
              {book.blurb && <p className="blurb">{book.blurb}</p>}
              <div className="bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                <div className="bar-fill" style={{ width: `${pct}%` }} />
              </div>
              <p className="muted small">
                已讀 {readCount} / {chapters.length} 章（{pct}%）
              </p>
            </div>
            <ol className="ch-list" role="tablist" aria-label="選擇章節">
              {chapters.map((c, i) => (
                <li key={c.key}>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={i === chIdx}
                    className={i === chIdx ? 'ch on' : 'ch'}
                    onClick={() => goChapter(i)}
                  >
                    <span className={isDone(lang, 'novels', c.key) ? 'status-dot on' : 'status-dot'}>
                      <Icon name="check" size={12} />
                    </span>
                    <span lang={lang}>{c.title}</span>
                  </button>
                </li>
              ))}
            </ol>
            <ChapterJump total={chapters.length} current={chIdx + 1} onJump={(n) => goChapter(n - 1)} />
          </aside>
          {chapter && (
            <article className="chapter" id="chapter-top">
              <p className="muted small">第 {chIdx + 1} 章，共 {chapters.length} 章</p>
              <h3 lang={lang}>{chapter.title}</h3>
              <div className="chapter-text" lang={lang}>
                {(chapter.paragraphs ?? []).map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>
              {vocabList(chapter.vocab)}
              <div className="chapter-nav">
                <button type="button" className="btn" disabled={chIdx <= 0} onClick={() => goChapter(chIdx - 1)}>
                  <Icon name="left" />
                  <span>上一章</span>
                </button>
                {doneButton('novels', chapter.key, '標記本章已讀', '本章已讀')}
                <button type="button" className="btn" disabled={chIdx >= chapters.length - 1} onClick={() => goChapter(chIdx + 1)}>
                  <span>下一章</span>
                  <Icon name="right" />
                </button>
              </div>
            </article>
          )}
        </div>
      </div>
    );
  };

  // ---------- 測驗 ----------

  const startQuiz = async (category: QuizCategory, level: string = quizLevel, wordType: WordQuizType = quizWordType) => {
    setQuizLoading(true);
    try {
      const [words, grammar, reading, listening] = await Promise.all([
        fetchSection(lang, 'words'),
        fetchSection(lang, 'grammar'),
        fetchSection(lang, 'reading'),
        fetchSection(lang, 'listening'),
      ]);
      (['words', 'grammar', 'reading', 'listening'] as DataSection[]).forEach((s) => ensureLoaded(lang, s));
      const questions = generateQuiz(
        lang,
        category,
        {
          words: words.items as unknown[],
          grammar: grammar.items as unknown[],
          reading: reading.items as unknown[],
          listening: listening.items as unknown[],
        },
        { level, wordType },
      );
      if (questions.length === 0) {
        setQuiz(null);
        toast('此難度沒有題目，請換一個難度。');
        return;
      }
      setQuiz({ category, questions, index: 0, picked: questions.map(() => null), finished: false, saved: false, level, wordType, session: Date.now() });
    } catch {
      setQuiz(null);
      toast('測驗資料載入失敗，請稍後再試。');
    } finally {
      setQuizLoading(false);
    }
  };

  const finishQuiz = (q: QuizState) => {
    const score = q.questions.reduce((n, question, i) => n + (q.picked[i] === question.answer ? 1 : 0), 0);
    stopSpeaking();
    const result: QuizResult = {
      language: lang,
      category: q.category,
      score,
      total: q.questions.length,
      createdAt: new Date().toISOString(),
      level: q.level,
    };
    const wordAnswers = q.questions
      .map((question, i) => (question.wordKey ? { wordKey: question.wordKey, correct: q.picked[i] === question.answer } : null))
      .filter((v): v is { wordKey: string; correct: boolean } => v !== null);
    api.saveQuiz(result, wordAnswers);
    setActivity(
      api.recordActivity({
        id: quizEventId(result),
        date: dateKey(new Date(result.createdAt)),
        ts: result.createdAt,
        lang,
        kind: 'quiz',
        category: q.category,
        score,
        total: q.questions.length,
      }),
    );
    setQuiz({ ...q, finished: true, saved: true });
    setPetBounce((n) => n + 1);
    toast(`完成測驗 +${QUIZ_POINTS} 點　${activePet.name}好開心（共 ${points + QUIZ_POINTS} 點）`, true);
    void api.loadQuizResults().then(setQuizResults);
    void api.loadWordStats().then(setWordStats);
  };

  const pick = (oi: number) =>
    setQuiz((prev) => {
      if (!prev || prev.finished || prev.picked[prev.index] !== null) return prev;
      const picked = [...prev.picked];
      picked[prev.index] = oi;
      return { ...prev, picked };
    });

  const nextQuestion = () => {
    if (!quiz) return;
    if (quiz.index === quiz.questions.length - 1) finishQuiz(quiz);
    else setQuiz({ ...quiz, index: quiz.index + 1 });
  };

  // 鍵盤：1–4 選答案、Enter 下一題
  useEffect(() => {
    if (section !== 'quiz' || !quiz || quiz.finished) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
      const q = quiz.questions[quiz.index];
      if (!q) return;
      const n = parseInt(e.key, 10);
      if (n >= 1 && n <= q.options.length && quiz.picked[quiz.index] === null) {
        e.preventDefault();
        pick(n - 1);
      } else if (e.key === 'Enter' && quiz.picked[quiz.index] !== null) {
        e.preventDefault();
        nextQuestion();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const renderQuiz = () => {
    if (quizLoading)
      return (
        <div className="loading">
          <span className="spinner" aria-hidden="true" />
          <span>出題中…</span>
        </div>
      );
    if (!quiz) {
      const quizLoadError = (['words', 'grammar', 'reading', 'listening'] as DataSection[]).map((s) => loadError[`${lang}-${s}`]).find(Boolean);
      return (
        <div className="quiz-menu">
          <div className="step">
            <h3>
              <span className="step-n">1</span>選擇難度
            </h3>
            <ChipRow
              options={[{ value: 'all', label: '全部等級' }, ...QUIZ_LEVELS[lang].map((l) => ({ value: l, label: l }))]}
              value={quizLevel}
              onChange={setQuizLevel}
            />
          </div>
          <div className="step">
            <h3>
              <span className="step-n">2</span>單字測驗題型
            </h3>
            <ChipRow
              options={(['mixed', 'wordToMeaning', 'meaningToWord', 'listen'] as WordQuizType[]).map((t) => ({ value: t, label: wordTypeLabel(t, langMeta.name) }))}
              value={quizWordType}
              onChange={(v) => setQuizWordType(v as WordQuizType)}
            />
            <p className="muted small">題型只套用於單字測驗。</p>
          </div>
          <div className="step">
            <h3>
              <span className="step-n">3</span>選擇分類開始
            </h3>
            {quizLoadError && !quizCounts && <p className="note warn">題庫資料載入失敗（{quizLoadError}），請稍後再試。</p>}
            <div className="quiz-cats">
              {QUIZ_CATEGORIES.map((c) => {
                const count = quizCounts?.[c.id];
                const disabled = count === undefined || count === 0;
                return (
                  <button key={c.id} type="button" className="quiz-cat" disabled={disabled} onClick={() => void startQuiz(c.id)}>
                    <span className="qc-glyph" aria-hidden="true">
                      <SecIcon id={c.id} size={28} />
                    </span>
                    <span className="qc-title">{c.label}測驗</span>
                    <span className="qc-count">
                      {count === undefined
                        ? `題庫載入中${loadingBytes[`${lang}-words`] && !loaded[`${lang}-words`] ? `（${fmtBytes(loadingBytes[`${lang}-words`])}）` : '…'}`
                        : count === 0
                          ? '此難度無題'
                          : `題庫 ${count} 題${count < 10 ? ` · 將出 ${count} 題` : ''}`}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="muted small">每份 10 題四選一（題庫不足 10 題時出全部題數），答完自動儲存成績，每做完一份寵物得 10 點。作答時可用鍵盤 1–4 選答、Enter 下一題。</p>
          </div>
        </div>
      );
    }
    const levelText = quiz.level === 'all' ? '全部等級' : quiz.level;
    const typeText = quiz.category === 'words' ? ` · ${wordTypeLabel(quiz.wordType, langMeta.name)}` : '';
    const catLabel = QUIZ_CATEGORIES.find((c) => c.id === quiz.category)?.label ?? '';
    if (quiz.finished) {
      const score = quiz.questions.reduce((n, question, i) => n + (quiz.picked[i] === question.answer ? 1 : 0), 0);
      const pct = quiz.questions.length ? Math.round((score / quiz.questions.length) * 100) : 0;
      return (
        <div className="quiz-result">
          <div className="result-hero">
            <div className="ring" style={{ '--p': `${pct}` } as React.CSSProperties}>
              <span className="ring-num">{pct}%</span>
            </div>
            <div>
              <p className="muted">
                {langMeta.name}
                {catLabel}測驗結果（難度：{levelText}
                {typeText}）
              </p>
              <h3 className="result-score">
                {score} / {quiz.questions.length}
              </h3>
              <p className="muted small">{quiz.saved ? `成績已自動儲存，可到「統計與備份」查看。這份測驗讓${activePet.name}得到 ${QUIZ_POINTS} 點。` : ''}</p>
              <div className="actions">
                <button type="button" className="btn primary" onClick={() => void startQuiz(quiz.category, quiz.level, quiz.wordType)}>
                  重新測驗
                </button>
                <button type="button" className="btn" onClick={() => setQuiz(null)}>
                  回測驗選單
                </button>
              </div>
            </div>
            <PetArt pet={activePet.id} equipped={activeEquip} size={110} bounce={pct >= 60} label={`${activePet.name}陪你測驗`} />
          </div>
          <ol className="review-list">
            {quiz.questions.map((question, i) => {
              const ok = quiz.picked[i] === question.answer;
              return (
                <li key={i} className={ok ? 'rv ok' : 'rv ng'}>
                  <span className="rv-mark" aria-label={ok ? '答對' : '答錯'}>
                    <Icon name={ok ? 'check' : 'x'} size={16} />
                  </span>
                  <div>
                    <p className="rv-q">
                      {i + 1}. {question.q}
                    </p>
                    <p>
                      你的答案：{quiz.picked[i] !== null ? question.options[quiz.picked[i] as number] : '（未作答）'}
                      {!ok && <>；正確答案：<strong>{question.options[question.answer]}</strong></>}
                    </p>
                    {question.explain && <p className="muted">{question.explain}</p>}
                    {question.source && <p className="muted small">出處：{question.source}</p>}
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      );
    }
    const question = quiz.questions[quiz.index];
    if (!question) return <p className="empty">沒有題目。</p>;
    const sel = quiz.picked[quiz.index];
    const isLast = quiz.index === quiz.questions.length - 1;
    return (
      <div className="quiz-play">
        <div className="qp-top">
          <button type="button" className="link-btn" onClick={() => setQuiz(null)}>
            <Icon name="left" size={16} /> 離開
          </button>
          <span className="muted small">
            {langMeta.name}
            {catLabel}測驗 · 難度：{levelText}
            {typeText}
          </span>
          <span className="qp-count">
            {quiz.index + 1} / {quiz.questions.length}
          </span>
        </div>
        <div className="bar">
          <div className="bar-fill" style={{ width: `${((quiz.index + (sel !== null ? 1 : 0)) / quiz.questions.length) * 100}%` }} />
        </div>
        <div className="qp-card">
          <p className="qp-stem" lang={lang}>{question.q}</p>
          {question.kind === 'listen' && question.audioText && (
            <button type="button" className="btn primary listen-btn" onClick={() => speak(question.audioText as string, ttsLocale)}>
              <Icon name="speaker" />
              <span>播放讀音</span>
            </button>
          )}
          <div className="opts quiz-opts">
            {question.options.map((opt: string, oi: number) => {
              let cls = 'opt';
              if (sel !== null) {
                if (oi === question.answer) cls += ' ok';
                else if (oi === sel) cls += ' ng';
                else cls += ' dim';
              }
              return (
                <button key={oi} type="button" className={cls} disabled={sel !== null} onClick={() => pick(oi)}>
                  <span className="opt-l">{LETTERS[oi]}</span>
                  <span className="opt-t" lang={lang}>{opt}</span>
                </button>
              );
            })}
          </div>
          {sel !== null && (
            <div className="qp-foot">
              <p className={sel === question.answer ? 'fb ok' : 'fb ng'}>
                <strong>{sel === question.answer ? '答對了！' : `答錯了，正確答案：${question.options[question.answer]}`}</strong>
                {question.explain ? <span> {question.explain}</span> : null}
              </p>
              <button type="button" className="btn primary" onClick={nextQuestion}>
                {isLast ? '看結果' : '下一題'}
                <Icon name="right" />
              </button>
            </div>
          )}
        </div>
      </div>
    );
  };

  // ---------- 待複習 ----------

  const renderWrongItems = (wrongList: { wordKey: string; wrongCount: number }[], wordByKey: Map<string, WordItem>) => (
    <ul className="rows">
      {wrongList.map(({ wordKey, wrongCount }) => {
        const w = wordByKey.get(wordKey);
        return (
          <li key={wordKey} className="row">
            <div className="row-main">
              <p>
                <span className="w-text sm" lang={lang}>{w?.word ?? wordKey}</span>
                {w?.reading && <span className="w-read">{w.reading}</span>}
                {w?.meaning && <span className="w-mean">{w.meaning}</span>}
                {w?.level && <span className="tag lv">{w.level}</span>}
                <span className="tag warn">答錯 {wrongCount} 次</span>
              </p>
              {w?.example && (
                <p className="muted small" lang={lang}>
                  {w.example}
                  {w.exampleMeaning && `（${w.exampleMeaning}）`}
                </p>
              )}
            </div>
            <div className="row-actions">
              <button type="button" className="btn" onClick={() => speak(w?.reading || w?.word || wordKey, ttsLocale)}>
                <Icon name="speaker" />
                <span>播放讀音</span>
              </button>
              <button type="button" className="btn done-btn" onClick={() => markWordLearned(wordKey, wrongCount)}>
                <Icon name="check" />
                <span>標記為已學會</span>
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  );

  const renderReview = () => {
    const wordsData = loaded[`${lang}-words`];
    const words = (wordsData?.items ?? []) as unknown as WordItem[];
    const wordByKey = new Map(words.map((w) => [w.key, w]));
    const wrongList = wrongListFrom(wordStats, progress, lang);
    return (
      <div className="panel">
        <div className="panel-head">
          <div>
            <h3>{wrongList.length} 個單字待複習</h3>
            <p className="muted small">測驗答錯的單字會出現在這裡；標記為已學會或在測驗中答對後自動移出。</p>
          </div>
          <button type="button" className="btn primary" onClick={() => selectSection('quiz')}>
            前往測驗複習
          </button>
        </div>
        {!wordsData ? (
          loadingView(`${lang}-words`, () => ensureLoaded(lang, 'words'))
        ) : wrongList.length === 0 ? (
          <div className="empty happy">
            <PetArt pet={activePet.id} equipped={activeEquip} size={100} />
            <p>目前沒有答錯待複習的單字，做得很好！</p>
          </div>
        ) : (
          renderWrongItems(wrongList, wordByKey)
        )}
      </div>
    );
  };

  // ---------- 重點標記 ----------

  const renderBookmarks = () => {
    const refs = bookmarkedRefs(bookmarks, lang);
    const groups = groupBookmarks(refs).filter((g) => bookmarkFilter === 'all' || g.section === bookmarkFilter);
    const itemBySectionKey = (sec: BookmarkSection, itemKey: string) => {
      const data = loaded[`${lang}-${sec}`];
      const items = (data?.items ?? []) as unknown as Record<string, unknown>[];
      return items.find((it) => it.key === itemKey);
    };
    const allLoaded = BOOKMARK_SECTIONS.every((sec) => loaded[`${lang}-${sec}`]);
    return (
      <div className="panel">
        <div className="panel-head">
          <div>
            <h3>{refs.length} 個重點項目</h3>
            <p className="muted small">在單字、文法、聽力、閱讀點星號即可標記重點；再點一次星號或按「取消標記」移除。</p>
          </div>
        </div>
        <ChipRow
          value={bookmarkFilter}
          onChange={setBookmarkFilter}
          options={[
            { value: 'all', label: '全部', count: refs.length },
            ...BOOKMARK_SECTIONS.map((sec) => ({ value: sec, label: SECTION_LABELS[sec], count: refs.filter((r) => r.section === sec).length })),
          ]}
        />
        {!allLoaded ? (
          loadingView(`${lang}-words`, () => BOOKMARK_SECTIONS.forEach((s) => ensureLoaded(lang, s)))
        ) : refs.length === 0 ? (
          <p className="empty">尚未標記任何重點項目，去單字或文法列表點星號試試。</p>
        ) : groups.length === 0 ? (
          <p className="empty">這個分類目前沒有重點標記。</p>
        ) : (
          groups.map((g) => (
            <section key={g.section} className="bm-group">
              <h4>
                {SECTION_LABELS[g.section]}（{g.refs.length}）
              </h4>
              <ul className="rows">
                {g.refs.map((ref) => {
                  const it = itemBySectionKey(ref.section, ref.itemKey);
                  const w = ref.section === 'words' ? (it as unknown as WordItem | undefined) : undefined;
                  const title = w ? w.word : typeof it?.title === 'string' ? it.title : ref.itemKey;
                  const level = typeof it?.level === 'string' ? it.level : undefined;
                  return (
                    <li key={ref.key} className="row">
                      <div className="row-main">
                        <p>
                          <span className="w-text sm" lang={lang}>{title}</span>
                          {w?.reading && <span className="w-read">{w.reading}</span>}
                          {w?.meaning && <span className="w-mean">{w.meaning}</span>}
                          {level && <span className="tag lv">{level}</span>}
                        </p>
                        {w?.example && (
                          <p className="muted small" lang={lang}>
                            {w.example}
                            {w.exampleMeaning && `（${w.exampleMeaning}）`}
                          </p>
                        )}
                      </div>
                      <div className="row-actions">
                        {w && (
                          <button type="button" className="btn" onClick={() => speak(w.reading || w.word, ttsLocale)}>
                            <Icon name="speaker" />
                            <span>播放讀音</span>
                          </button>
                        )}
                        <button type="button" className="btn" onClick={() => jumpToBookmark(ref.section, ref.itemKey)}>
                          <span>前往原項目</span>
                          <Icon name="right" />
                        </button>
                        <button type="button" className="btn ghost" onClick={() => toggleBookmark(ref.section, ref.itemKey)}>
                          取消標記
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))
        )}
      </div>
    );
  };

  // ---------- 統計：每日進度 ----------

  const pctText = (score: number, total: number) => (total ? `${Math.round((score / total) * 100)}%` : '—');

  const renderDaily = () => {
    const scopeLang = dailyScope === 'all' ? 'all' : lang;
    const summary = summarizeDaily(activity, { lang: scopeLang, days: dailyRange, today: dateKey(new Date()) });
    const maxBar = Math.max(1, ...summary.days.map((d) => Math.max(d.completed, d.quizCount)));
    return (
      <div className="panel">
        <div className="panel-head wrap">
          <h3>每日學習進度（{dailyScope === 'all' ? '三語合計' : langMeta.name}）</h3>
          <div className="controls">
            <Segmented
              value={dailyScope}
              onChange={setDailyScope}
              options={[
                { value: 'current', label: `目前語言（${langMeta.name}）` },
                { value: 'all', label: '三語合計' },
              ]}
            />
            <Segmented
              value={String(dailyRange)}
              onChange={(v) => setDailyRange(Number(v))}
              options={[
                { value: '7', label: '近 7 天' },
                { value: '14', label: '近 14 天' },
                { value: '30', label: '近 30 天' },
              ]}
            />
          </div>
        </div>
        <div className="stat-grid">
          <div className="stat hero-stat">
            <span className="stat-num">{summary.streak}</span>
            <span>連續學習天數</span>
          </div>
          <div className="stat">
            <span className="stat-num">{summary.today.completed}</span>
            <span>今日完成項目</span>
          </div>
          <div className="stat">
            <span className="stat-num">{summary.today.quizCount}</span>
            <span>
              今日測驗（答對 {summary.today.quizScore}/{summary.today.quizTotal}）
            </span>
          </div>
          <div className="stat">
            <span className="stat-num">{summary.rangeCompleted}</span>
            <span>近 {dailyRange} 天完成</span>
          </div>
          <div className="stat">
            <span className="stat-num">{summary.rangeQuizCount}</span>
            <span>
              近 {dailyRange} 天測驗（答對率 {pctText(summary.rangeQuizScore, summary.rangeQuizTotal)}）
            </span>
          </div>
        </div>
        <div className={`chart days-${dailyRange}`} role="img" aria-label={`近 ${dailyRange} 天每日完成項目與測驗份數長條圖`}>
          {summary.days.map((d) => (
            <div key={d.date} className="col" title={`${d.date}：完成 ${d.completed} 項、測驗 ${d.quizCount} 份`}>
              <div className="col-bars">
                <div className="cb complete" style={{ height: `${Math.max(d.completed ? 6 : 0, (d.completed / maxBar) * 100)}%` }} />
                <div className="cb quiz" style={{ height: `${Math.max(d.quizCount ? 6 : 0, (d.quizCount / maxBar) * 100)}%` }} />
              </div>
              <span className="col-date">{d.date.slice(5).replace('-', '/')}</span>
            </div>
          ))}
        </div>
        <p className="legend">
          <span className="sw complete" /> 完成項目　<span className="sw quiz" /> 測驗份數
        </p>
        <div className="scroll">
          <table className="table stack">
            <thead>
              <tr>
                <th>日期</th>
                <th>完成項目</th>
                <th>分類明細</th>
                <th>測驗</th>
                <th>答對率</th>
              </tr>
            </thead>
            <tbody>
              {[...summary.days].reverse().map((d) => (
                <tr key={d.date}>
                  <td>{d.date}</td>
                  <td>{d.completed}</td>
                  <td>
                    {Object.entries(d.bySection).length === 0
                      ? '—'
                      : Object.entries(d.bySection)
                          .map(([sec, n]) => `${SECTION_LABELS[sec] ?? sec} ${n}`)
                          .join('・')}
                  </td>
                  <td>{d.quizCount} 份</td>
                  <td>{pctText(d.quizScore, d.quizTotal)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {activity.length === 0 && <p className="note">尚無每日紀錄：標記完成或做完測驗後會自動計入當天；既有進度與成績若有日期會自動回填。</p>}
      </div>
    );
  };

  // ---------- 統計：備份 ----------

  const handleExportBackup = async () => {
    const backup = api.exportBackup();
    const json = JSON.stringify(backup, null, 2);
    const summary =
      `完成進度 ${backup.progress.length} 筆、測驗成績 ${backup.quizResults.length} 筆、` +
      `答錯待複習 ${backup.wordStats.length} 筆、每日活動 ${backup.activity.length} 筆、` +
      `重點標記 ${backup.bookmarks.filter((b) => b.bookmarked).length} 個`;
    try {
      const dl = await (window as any).claude?.use?.('downloads');
      if (dl) {
        await dl.save({ filename: backupFileName(new Date()), data: json });
        setBackupMsg(`已匯出備份：${summary}。`);
        setBackupText('');
        return;
      }
    } catch {
      /* 改用複製 */
    }
    setBackupText(json);
    setBackupMsg(`這個檢視無法直接下載，備份內容在下方（${summary}），可以按「複製」另存。`);
  };

  const copyBackup = async () => {
    try {
      await navigator.clipboard.writeText(backupText);
      setBackupMsg('已複製備份內容，貼到記事本存成 .json 檔即可。');
    } catch {
      setBackupMsg('無法自動複製，請手動選取下方文字複製。');
    }
  };

  const handleBackupFile = async (file: File) => {
    setPendingBackup(null);
    try {
      const text = await file.text();
      const backup = parseBackup(text); // 格式錯誤在此 throw，不更動任何資料
      let pets: unknown;
      try {
        pets = (JSON.parse(text) as { pets?: unknown }).pets;
      } catch {
        pets = undefined;
      }
      setPendingBackup({ ...backup, pets });
      setBackupMsg('');
    } catch (err) {
      setBackupMsg(err instanceof Error ? err.message : '備份檔格式錯誤，未匯入任何資料。');
    }
  };

  const handleConfirmImport = () => {
    if (!pendingBackup) return;
    const { data, report } = api.importBackup(pendingBackup, pendingBackup.pets);
    applyLocal(data);
    setPendingBackup(null);
    setBackupMsg(
      `匯入完成：進度新增 ${report.progressAdded}、更新 ${report.progressUpdated}、略過 ${report.progressSkipped}；` +
        `成績新增 ${report.quizAdded}、略過 ${report.quizSkipped}；` +
        `待複習新增 ${report.wordStatsAdded}、更新 ${report.wordStatsUpdated}；` +
        `每日活動新增 ${report.activityAdded}、略過 ${report.activitySkipped}；` +
        `重點標記新增 ${report.bookmarksAdded}、更新 ${report.bookmarksUpdated}、略過 ${report.bookmarksSkipped}。`,
    );
  };

  const fmtDate = (iso: string) => {
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? iso : d.toLocaleString('zh-TW');
  };

  const renderBackup = () => (
    <div className="panel">
      <div className="panel-head">
        <div>
          <h3>匯出／匯入進度</h3>
          <p className="muted small">
            把三語完成進度、測驗成績、答錯待複習、每日學習活動、重點標記與寵物打包成備份檔。匯入時以較新紀錄為準合併，不會重複計入。
          </p>
        </div>
      </div>
      <div className="sync-card">
        <Icon name={sync.state === 'synced' || sync.state === 'saving' ? 'cloud' : 'device'} size={22} />
        <p>{syncLong()}</p>
      </div>
      <div className="actions">
        <button type="button" className="btn primary" onClick={() => void handleExportBackup()}>
          <Icon name="download" />
          <span>匯出進度備份</span>
        </button>
        <button type="button" className="btn" onClick={() => backupFileRef.current?.click()}>
          <Icon name="upload" />
          <span>匯入進度備份</span>
        </button>
        <input
          ref={backupFileRef}
          type="file"
          accept="application/json,.json"
          className="hidden-input"
          aria-label="選擇進度備份檔"
          onChange={(e: React.ChangeEvent) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) void handleBackupFile(file);
          }}
        />
      </div>
      {pendingBackup && (
        <div className="confirm">
          <p>
            備份檔匯出時間：{fmtDate(pendingBackup.exportedAt)}
            <br />
            完成進度 {pendingBackup.progress.length} 筆、測驗成績 {pendingBackup.quizResults.length} 筆、答錯待複習{' '}
            {pendingBackup.wordStats.length} 筆、每日活動 {pendingBackup.activity.length} 筆、重點標記{' '}
            {pendingBackup.bookmarks.filter((b) => b.bookmarked).length} 個。確認匯入並與目前資料合併？
          </p>
          <div className="actions">
            <button type="button" className="btn primary" onClick={handleConfirmImport}>
              確認匯入
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => {
                setPendingBackup(null);
                setBackupMsg('已取消匯入，未更動任何資料。');
              }}
            >
              取消
            </button>
          </div>
        </div>
      )}
      {backupMsg && <p className="note">{backupMsg}</p>}
      {backupText && (
        <div className="backup-text">
          <button type="button" className="btn" onClick={() => void copyBackup()}>
            <Icon name="copy" />
            <span>複製</span>
          </button>
          <textarea readOnly value={backupText} aria-label="備份內容" rows={8} />
        </div>
      )}
    </div>
  );

  // ---------- 統計：成績與單字 ----------

  const renderQuizStats = () => {
    const results = quizResults.filter((r) => r.language === lang && (statsCategory === 'all' || r.category === statsCategory));
    return (
      <div className="panel">
        <div className="panel-head wrap">
          <h3>
            測驗成績（{langMeta.name}
            {statsCategory !== 'all' && ` · ${QUIZ_CATEGORIES.find((c) => c.id === statsCategory)?.label}`}）
          </h3>
          <ChipRow
            label="測驗分類"
            value={statsCategory}
            onChange={setStatsCategory}
            options={[{ value: 'all', label: '全部' }, ...QUIZ_CATEGORIES.map((c) => ({ value: c.id, label: c.label }))]}
          />
        </div>
        {results.length === 0 ? (
          <p className="empty">尚無成績紀錄，先去「測驗」做一份吧。</p>
        ) : (
          <div className="scroll">
            <table className="table stack">
              <thead>
                <tr>
                  <th>日期</th>
                  <th>分類</th>
                  <th>難度</th>
                  <th>得分</th>
                  <th>得分率</th>
                </tr>
              </thead>
              <tbody>
                {results.map((r, i) => {
                  const p = r.total ? Math.round((r.score / r.total) * 100) : 0;
                  return (
                    <tr key={`${r.createdAt}-${i}`}>
                      <td>{fmtDate(r.createdAt)}</td>
                      <td>{QUIZ_CATEGORIES.find((c) => c.id === r.category)?.label ?? r.category}</td>
                      <td>
                        <span className="tag lv">{r.level && r.level !== 'all' ? r.level : '全部等級'}</span>
                      </td>
                      <td>
                        {r.score} / {r.total}
                      </td>
                      <td>
                        <span className="mini-bar">
                          <span style={{ width: `${p}%` }} />
                        </span>
                        {p}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  };

  const renderWordStats = () => {
    const wordsData = loaded[`${lang}-words`];
    const words = (wordsData?.items ?? []) as unknown as WordItem[];
    const wordByKey = new Map(words.map((w) => [w.key, w]));
    const learnedKeys = new Set<string>();
    for (const w of words) if (isDone(lang, 'words', w.key) || wordStats[`${lang}:${w.key}`]?.learned) learnedKeys.add(w.key);
    const wrongList = wrongListFrom(wordStats, progress, lang);
    const learnedList = [...learnedKeys].map((k) => wordByKey.get(k)).filter((w): w is WordItem => !!w);
    const pendingCount = words.length - learnedKeys.size;
    return (
      <div className="panel">
        <div className="panel-head">
          <h3>單字統計（{langMeta.name}）</h3>
        </div>
        {!wordsData ? (
          loadingView(`${lang}-words`, () => ensureLoaded(lang, 'words'))
        ) : (
          <>
            <div className="stat-grid four">
              <div className="stat hero-stat">
                <span className="stat-num">{learnedKeys.size}</span>
                <span>已學會</span>
              </div>
              <div className="stat">
                <span className="stat-num">{wrongList.length}</span>
                <span>答錯待複習</span>
              </div>
              <div className="stat">
                <span className="stat-num">{pendingCount}</span>
                <span>待學習</span>
              </div>
              <div className="stat">
                <span className="stat-num">{words.length}</span>
                <span>單字總數</span>
              </div>
            </div>
            <div className="bar big" aria-label="已學會比例">
              <div className="bar-fill" style={{ width: `${words.length ? (learnedKeys.size / words.length) * 100 : 0}%` }} />
            </div>
            <h4 className="sub">答錯待複習（{wrongList.length}）</h4>
            {wrongList.length === 0 ? <p className="note">目前沒有答錯待複習的單字。</p> : renderWrongItems(wrongList, wordByKey)}
            <h4 className="sub">已學會單字（{learnedList.length}）</h4>
            {learnedList.length === 0 ? (
              <p className="note">尚未標記任何已學會單字。</p>
            ) : (
              <>
                <ul className="learned-grid">
                  {learnedList.slice(0, 200).map((w) => (
                    <li key={w.key}>
                      <span className="w-text sm" lang={lang}>{w.word}</span>
                      {w.reading && <span className="w-read">{w.reading}</span>}
                      <span className="w-mean">{w.meaning}</span>
                      {w.level && <span className="tag lv">{w.level}</span>}
                    </li>
                  ))}
                </ul>
                {learnedList.length > 200 && <p className="note">僅顯示前 200 個，共 {learnedList.length} 個。</p>}
              </>
            )}
          </>
        )}
      </div>
    );
  };

  const renderStats = () => (
    <div className="stats">
      <Segmented
        label="統計分頁"
        value={statsTab}
        onChange={setStatsTab}
        options={[
          { value: 'daily', label: '每日進度' },
          { value: 'quiz', label: '測驗成績' },
          { value: 'words', label: '單字統計' },
          { value: 'backup', label: '備份與同步' },
        ]}
      />
      {statsTab === 'daily' && renderDaily()}
      {statsTab === 'quiz' && renderQuizStats()}
      {statsTab === 'words' && renderWordStats()}
      {statsTab === 'backup' && renderBackup()}
    </div>
  );

  // ---------- 寵物 ----------

  const renderPets = () => {
    const owned = new Set(pets.owned[activePet.id] ?? []);
    const bgOwned = new Set(['default', ...pets.bgOwned]);
    const toNext = OUTFIT_COST - (points % OUTFIT_COST);
    const canBuy = points >= OUTFIT_COST;
    const buyOutfit = (id: string) => {
      if (points < OUTFIT_COST) return;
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
    const buyBg = (id: string) => {
      if (points < OUTFIT_COST) return;
      const b = BACKGROUNDS.find((x) => x.id === id);
      updatePets((p) => ({ ...p, spent: p.spent + OUTFIT_COST, bgOwned: [...p.bgOwned, id], bg: id }));
      setBuying(null);
      setPetBounce((n) => n + 1);
      toast(`換上新背景「${b?.name ?? ''}」！`, true);
    };
    const toggleWear = (id: string, slot: Slot) =>
      updatePets((p) => {
        const cur = { ...(p.equipped[activePet.id] ?? {}) };
        if (cur[slot] === id) delete cur[slot];
        else cur[slot] = id;
        return { ...p, equipped: { ...p.equipped, [activePet.id]: cur } };
      });
    const buyButtons = (key: string, onBuy: () => void) =>
      buying === key ? (
        <span className="buy-confirm">
          <button type="button" className="btn sm primary" onClick={onBuy}>
            確定兌換
          </button>
          <button type="button" className="btn sm ghost" onClick={() => setBuying(null)}>
            取消
          </button>
        </span>
      ) : (
        <button type="button" className="btn sm" disabled={!canBuy} onClick={() => setBuying(key)}>
          <Icon name="gift" size={16} />
          <span>{OUTFIT_COST} 點兌換</span>
        </button>
      );
    const tabCount = (slot: string) =>
      slot === 'all'
        ? `${OUTFITS.filter((o) => owned.has(o.id)).length + bgOwned.size}/${OUTFITS.length + BACKGROUNDS.length}`
        : slot === 'bg' ? `${bgOwned.size}/${BACKGROUNDS.length}` : `${OUTFITS.filter((o) => o.slot === slot && owned.has(o.id)).length}/${OUTFITS.filter((o) => o.slot === slot).length}`;
    const bgGrid = () => (
      <div className="bg-shop">
        {BACKGROUNDS.map((b) => {
          const has = bgOwned.has(b.id);
          const using = pets.bg === b.id;
          return (
            <div key={b.id} className={`bg-item${has ? ' has' : ''}${using ? ' wearing' : ''}`}>
              <div className="bg-thumb">
                <PetBackground id={b.id} className="pet-bg-thumb" />
                <PetArt pet={activePet.id} equipped={activeEquip} size={54} />
              </div>
              <div className="bg-meta">
                <p className="outfit-name">{b.name}</p>
                {has ? (
                  <button
                    type="button"
                    className={using ? 'btn sm on' : 'btn sm'}
                    aria-pressed={using}
                    disabled={using}
                    onClick={() => updatePets((p) => ({ ...p, bg: b.id }))}
                  >
                    {using ? '使用中' : '換上'}
                  </button>
                ) : (
                  buyButtons(`bg:${b.id}`, () => buyBg(b.id))
                )}
              </div>
            </div>
          );
        })}
      </div>
    );
    const outfitGrid = (slot: string) => (
      <div className="wardrobe">
        {OUTFITS.filter((o) => o.slot === slot).map((o) => {
          const has = owned.has(o.id);
          const wearing = activeEquip[o.slot] === o.id;
          return (
            <div key={o.id} className={`outfit${has ? ' has' : ''}${wearing ? ' wearing' : ''}`}>
              <div className="outfit-art">
                <OutfitThumb id={o.id} size={60} />
              </div>
              <p className="outfit-name">{o.name}</p>
              {has ? (
                <button type="button" className={wearing ? 'btn sm on' : 'btn sm'} aria-pressed={wearing} onClick={() => toggleWear(o.id, o.slot)}>
                  {wearing ? (o.slot === 'hold' ? '拿著中' : '穿戴中') : o.slot === 'hold' ? '拿著' : '穿上'}
                </button>
              ) : (
                buyButtons(o.id, () => buyOutfit(o.id))
              )}
            </div>
          );
        })}
      </div>
    );
    return (
      <div className="pets">
        <section className="pet-stage">
          <PetBackground id={pets.bg} />
          <div className="stage-art">
            <PetArt key={petBounce} pet={activePet.id} equipped={activeEquip} size={230} bounce label={activePet.name} />
          </div>
          <div className="stage-info">
            <p className="muted small">陪你學習的夥伴</p>
            <h3 className="pet-name">{activePet.name}</h3>
            <div className="points">
              <span className="points-num">{points}</span>
              <span>點可用</span>
            </div>
            <div className="bar big">
              <div className="bar-fill gold" style={{ width: `${canBuy ? 100 : ((points % OUTFIT_COST) / OUTFIT_COST) * 100}%` }} />
            </div>
            <p className="small">
              {canBuy ? `可以兌換 ${Math.floor(points / OUTFIT_COST)} 樣東西！` : `還差 ${toNext} 點就能兌換下一樣（做一份測驗得 ${QUIZ_POINTS} 點）。`}
            </p>
            <p className="muted small">
              完成一個學習單元（單字標記已學會，或文法、聽力、閱讀、影片、小說章節完成）得 1 點，每做完一份測驗得 {QUIZ_POINTS} 點；服裝、道具、背景每樣 {OUTFIT_COST} 點。目前完成 {unitsDone} 個單元、{quizResults.length} 份測驗，共得 {earned} 點，已花掉 {pets.spent} 點。
            </p>
          </div>
        </section>

        <section className="panel pet-picker">
          <button type="button" className="picker-head" aria-expanded={petPickOpen} onClick={() => setPetPickOpen((o) => !o)}>
            <PetArt pet={activePet.id} equipped={activeEquip} size={46} />
            <span className="picker-text">
              <strong>目前的寵物：{activePet.name}</strong>
              <span className="muted small">共 9 隻可以選，每隻有自己的衣櫃</span>
            </span>
            <span className="picker-toggle">
              {petPickOpen ? '收起' : '更換寵物'}
              <span className={petPickOpen ? 'chev-ico open' : 'chev-ico'}>
                <Icon name="chevron" size={16} />
              </span>
            </span>
          </button>
          {petPickOpen && (
            <div className="pet-pick">
              {PETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={p.id === activePet.id ? 'pet-card on' : 'pet-card'}
                  aria-pressed={p.id === activePet.id}
                  onClick={() => {
                    updatePets((st) => ({ ...st, active: p.id }));
                    setPetPickOpen(false);
                  }}
                >
                  <PetArt pet={p.id} equipped={pets.equipped[p.id]} size={84} />
                  <span className="pet-card-label">
                    <span>{p.name}</span>
                    {(pets.owned[p.id]?.length ?? 0) > 0 && <span className="muted small">{pets.owned[p.id].length} 樣收藏</span>}
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="panel">
          <div className="panel-head wrap">
            <div>
              <h3>兌換商店</h3>
              <p className="muted small">服裝和道具屬於{activePet.name}；背景是寵物頁共用的。已擁有的點一下就能穿上、換上或脫下。</p>
            </div>
          </div>
          <div className="shop-tabs" role="tablist" aria-label="商店分類">
            {[
              ['all', '全部'],
              ['head', '頭上'],
              ['face', '臉上'],
              ['neck', '脖子'],
              ['body', '衣服'],
              ['hold', '手上道具'],
              ['bg', '背景'],
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={shopTab === id}
                className={shopTab === id ? 'shop-tab on' : 'shop-tab'}
                onClick={() => {
                  setShopTab(id);
                  setBuying(null);
                }}
              >
                {label}
                <span className="chip-n">{tabCount(id)}</span>
              </button>
            ))}
          </div>
          {shopTab === 'all' ? (
            <div className="shop-panes">
              {(['body', 'head', 'face', 'neck', 'hold'] as Slot[]).map((slot) => (
                <section key={slot} className="shop-pane">
                  <h4>
                    {SHOP_PANES[slot]}
                    <span className="chip-n">{tabCount(slot)}</span>
                  </h4>
                  {outfitGrid(slot)}
                </section>
              ))}
              <section className="shop-pane">
                <h4>
                  {SHOP_PANES.bg}
                  <span className="chip-n">{tabCount('bg')}</span>
                </h4>
                {bgGrid()}
              </section>
            </div>
          ) : shopTab === 'bg' ? (
            bgGrid()
          ) : (
            outfitGrid(shopTab)
          )}
        </section>
      </div>
    );
  };

  // ---------- 頁首資訊 ----------

  const syncShort = () =>
    sync.state === 'synced'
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
    if (sync.state === 'connecting') return '正在連上雲端…';
    return `${sync.err || '目前進度只存在這台裝置的瀏覽器'}。建議定期匯出備份。`;
  }

  const sectionProgress = () => {
    if (!(DATA_SECTIONS as string[]).includes(section)) return null;
    const s = section as DataSection;
    const total = totals[`${lang}-${s}`];
    if (!total) return null;
    const done = doneCountFor(lang, s);
    const pct = Math.round((done / total) * 100);
    const unit = s === 'words' ? '已學會' : s === 'novels' ? '已讀章節' : '已完成';
    return (
      <div className="sec-progress">
        <span>
          {unit} <strong>{done}</strong> / {total}
        </span>
        <div className="bar">
          <div className="bar-fill" style={{ width: `${Math.max(done ? 1.5 : 0, pct)}%` }} />
        </div>
        <span className="muted">{pct}%</span>
      </div>
    );
  };

  const themePanel = () => (
    <div className="theme-panel">
      <div className="tp-group">
        <h4>主題顏色</h4>
        <div className="swatches">
          <button
            type="button"
            className={theme.color === 'auto' ? 'swatch on' : 'swatch'}
            aria-pressed={theme.color === 'auto'}
            onClick={() => setTheme((t) => ({ ...t, color: 'auto' }))}
          >
            <span className="sw-dot auto" aria-hidden="true" />
            <span>跟著語言</span>
          </button>
          {THEME_COLORS.map((c) => (
            <button
              key={c.id}
              type="button"
              className={theme.color.toLowerCase() === c.hex ? 'swatch on' : 'swatch'}
              aria-pressed={theme.color.toLowerCase() === c.hex}
              onClick={() => setTheme((t) => ({ ...t, color: c.hex }))}
            >
              <span className="sw-dot" style={{ background: c.hex }} aria-hidden="true" />
              <span>{c.name}</span>
            </button>
          ))}
          <label className={theme.color !== 'auto' && !THEME_COLORS.some((c) => c.hex === theme.color.toLowerCase()) ? 'swatch on' : 'swatch'}>
            <input
              type="color"
              value={theme.color === 'auto' ? '#e0533a' : theme.color}
              onChange={(e: React.ChangeEvent) => setTheme((t) => ({ ...t, color: String(e.target.value).toLowerCase() }))}
              aria-label="自訂顏色"
            />
            <span>自訂顏色</span>
          </label>
        </div>
        <p className="muted small">「跟著語言」會讓日文、英文、西班牙語各用自己的顏色。</p>
      </div>
      <div className="tp-group">
        <h4>淺色／深色</h4>
        <Segmented
          label="淺色或深色"
          value={theme.mode}
          onChange={(v) => setTheme((t) => ({ ...t, mode: v as ThemePref['mode'] }))}
          options={[
            { value: 'system', label: '跟隨系統' },
            { value: 'light', label: '淺色' },
            { value: 'dark', label: '深色' },
          ]}
        />
      </div>
    </div>
  );

  const navButton = (s: Section, compact = false) => {
    const badge = s === 'review' ? reviewCount : s === 'bookmarks' ? bookmarkTotal : s === 'pets' && points >= OUTFIT_COST ? -1 : 0;
    return (
      <button
        key={s}
        type="button"
        className={section === s ? 'nav-item on' : 'nav-item'}
        aria-current={section === s ? 'page' : undefined}
        onClick={() => selectSection(s)}
        title={SEC[s].label}
      >
        <span className="nav-glyph" aria-hidden="true">
          <SecIcon id={s} size={20} />
        </span>
        {!compact && <span className="nav-label">{SEC[s].label}</span>}
        {badge > 0 && <span className="badge-n">{badge}</span>}
        {badge < 0 && <span className="badge-dot" aria-label="可以兌換服裝" />}
      </button>
    );
  };

  const langSwitch = (mobile = false) => (
    <div className={mobile ? 'lang-switch sheet-langs' : 'lang-switch'} role="group" aria-label="語言選擇">
      {LANGS.map((l) => {
        const total = totalFor(l.id);
        const done = doneCountFor(l.id);
        const m = metas[l.id];
        return (
          <button
            key={l.id}
            type="button"
            className={lang === l.id ? `lang-card on l-${l.id}` : `lang-card l-${l.id}`}
            aria-pressed={lang === l.id}
            onClick={() => selectLang(l.id)}
          >
            <span className="lang-mark" aria-hidden="true">{l.icon}</span>
            <span className="lang-text">
              <span className="lang-name">
                {l.name} <span className="lang-native">{m?.nativeName ?? l.nativeName}</span>
              </span>
              <span className="lang-meta">
                {m?.levelLabel ?? l.levelLabel} · 完成 {done}/{total ?? '—'}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );

  const petWidget = (
    <button type="button" className="pet-widget" onClick={() => selectSection('pets')} aria-label={`${activePet.name}，${points} 點，前往我的寵物`}>
      <PetArt key={`w${petBounce}`} pet={activePet.id} equipped={activeEquip} size={52} bounce={petBounce > 0} />
      <span className="pw-text">
        <span className="pw-name">{activePet.name}</span>
        <span className="pw-points">
          <Icon name="sparkle" size={14} fill /> {points} 點
        </span>
      </span>
    </button>
  );

  return (
    <div
      className={`shell l-${lang}${theme.color !== 'auto' ? ' custom-ac' : ''}`}
      style={theme.color !== 'auto' ? ({ '--ac-pick': theme.color } as React.CSSProperties) : undefined}
    >
      <aside className="nav">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">言</span>
          <span className="brand-name">語言學習</span>
        </div>
        {langSwitch()}
        <nav className="nav-groups" aria-label="學習區">
          {NAV_GROUPS.map((g) => (
            <div key={g.title} className="nav-group">
              <p className="nav-title">{g.title}</p>
              {g.items.map((s) => navButton(s))}
            </div>
          ))}
        </nav>
        <div className="nav-foot">
          {petWidget}
          <p className={`sync-chip s-${sync.state}`} title={syncLong()}>
            <Icon name={sync.state === 'synced' || sync.state === 'saving' ? 'cloud' : 'device'} size={14} />
            {syncShort()}
          </p>
        </div>
      </aside>

      <main className="main" ref={mainRef}>
        <header className="top">
          <div className="top-bar">
            <button type="button" className="lang-pill" onClick={() => setMoreOpen(true)} aria-label="切換語言與學習區">
              <span className="lang-mark sm" aria-hidden="true">{langMeta.icon}</span>
              {langMeta.name}
              <Icon name="chevron" size={14} />
            </button>
          <div className="top-actions">
            <button type="button" className={section === 'review' ? 'btn on' : 'btn'} onClick={() => selectSection('review')}>
              <span>待複習</span>
              {reviewCount > 0 && <span className="badge-n">{reviewCount}</span>}
            </button>
            <div className="theme-wrap">
              <button
                type="button"
                className={themeOpen ? 'btn on' : 'btn'}
                aria-expanded={themeOpen}
                onClick={() => setThemeOpen((o) => !o)}
                aria-label="外觀與主題顏色"
              >
                <Icon name="palette" />
                <span className="hide-sm">外觀</span>
              </button>
              {themeOpen && (
                <>
                  <div className="pop-backdrop" onClick={() => setThemeOpen(false)} />
                  <div className="theme-pop" role="dialog" aria-label="外觀與主題顏色">
                    {themePanel()}
                  </div>
                </>
              )}
            </div>
            <claude-share></claude-share>
          </div>
          </div>
          <div className="top-title">
            <h1>
              <span className="top-icon" aria-hidden="true">
                <SecIcon id={section} size={30} />
              </span>
              {SEC[section].label}
            </h1>
            <p className="top-sub">
              {meta?.nativeName ?? langMeta.nativeName} · {levelLabel}
              <span className="top-hint"> · {SEC[section].hint}</span>
            </p>
          </div>
        </header>
        {sectionProgress()}
        <div className="content">
          {listSection && renderListSection()}
          {section === 'videos' && renderVideos()}
          {section === 'novels' && renderNovels()}
          {section === 'quiz' && renderQuiz()}
          {section === 'review' && renderReview()}
          {section === 'bookmarks' && renderBookmarks()}
          {section === 'stats' && renderStats()}
          {section === 'pets' && renderPets()}
        </div>
      </main>

      <nav className="tabbar" aria-label="主要學習區">
        {MOBILE_TABS.map((s) => navButton(s, false))}
        <button type="button" className={moreOpen ? 'nav-item on' : 'nav-item'} onClick={() => setMoreOpen(true)}>
          <span className="nav-glyph" aria-hidden="true">
            <Icon name="menu" size={16} />
          </span>
          <span className="nav-label">更多</span>
          {reviewCount > 0 && <span className="badge-dot" />}
        </button>
      </nav>

      {moreOpen && (
        <div className="sheet-wrap" onClick={() => setMoreOpen(false)}>
          <div className="sheet" role="dialog" aria-modal="true" aria-label="語言與學習區" onClick={(e: React.MouseEvent) => e.stopPropagation()}>
            <div className="sheet-head">
              <h2>語言與學習區</h2>
              <button type="button" className="icon-btn" aria-label="關閉" onClick={() => setMoreOpen(false)}>
                <Icon name="x" />
              </button>
            </div>
            {langSwitch(true)}
            {NAV_GROUPS.map((g) => (
              <div key={g.title} className="sheet-group">
                <p className="nav-title">{g.title}</p>
                <div className="sheet-grid">{g.items.map((s) => navButton(s))}</div>
              </div>
            ))}
            <div className="sheet-group">
              <p className="nav-title">外觀</p>
              <div className="sheet-theme">{themePanel()}</div>
            </div>
            <div className="sheet-foot">
              {petWidget}
              <p className={`sync-chip s-${sync.state}`}>
                <Icon name={sync.state === 'synced' || sync.state === 'saving' ? 'cloud' : 'device'} size={14} />
                {syncShort()}
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="toasts" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className="toast">
            {t.pet && <PetArt pet={activePet.id} equipped={activeEquip} size={34} />}
            <span>{t.text}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
