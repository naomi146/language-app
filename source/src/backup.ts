// 匯出／匯入進度：備份格式、驗證與合併（純函式，可由 scripts 直接驗證）。
// 格式設計與 Muse 版同規格：format/version 標頭 + 五類資料陣列（含 bookmarks），
// 欄位命名清楚，匯入端同時接受 map 形狀以提高互通性。

import type { ActivityEvent } from './daily.js';
import type { BookmarkMap } from './bookmarks.js';

// 與 bookmarks.ts 同步的分類清單（此處內嵌常數，讓 node 可直接驗證本檔）。
const BOOKMARK_SECTION_SET = new Set(['words', 'grammar', 'listening', 'reading']);

export const BACKUP_FORMAT = 'language-app-progress-backup';
export const BACKUP_VERSION = 1;

export interface BackupProgressRow {
  key: string;
  language: string;
  section: string;
  itemKey: string;
  done: boolean;
  updatedAt: string;
}

export interface BackupQuizRow {
  language: string;
  category: string;
  level?: string;
  score: number;
  total: number;
  createdAt: string;
}

export interface BackupWordStatRow {
  key: string;
  language: string;
  wordKey: string;
  wrongCount: number;
  learned: boolean;
}

export interface BackupBookmarkRow {
  key: string;
  language: string;
  section: string;
  itemKey: string;
  bookmarked: boolean;
  updatedAt: string;
}

export interface ProgressBackup {
  format: typeof BACKUP_FORMAT;
  version: number;
  exportedAt: string;
  progress: BackupProgressRow[];
  quizResults: BackupQuizRow[];
  wordStats: BackupWordStatRow[];
  activity: ActivityEvent[];
  /** 重點標記（含已取消的 tombstone）。舊備份無此欄位，解析後為空陣列，匯入不更動現有標記。 */
  bookmarks: BackupBookmarkRow[];
}

export interface LocalData {
  progress: Record<string, { done: boolean; updatedAt: string }>;
  quizResults: BackupQuizRow[];
  wordStats: Record<string, { wrongCount: number; learned: boolean }>;
  activity: ActivityEvent[];
  bookmarks: BookmarkMap;
}

export interface MergeReport {
  progressAdded: number;
  progressUpdated: number;
  progressSkipped: number;
  quizAdded: number;
  quizSkipped: number;
  wordStatsAdded: number;
  wordStatsUpdated: number;
  activityAdded: number;
  activitySkipped: number;
  bookmarksAdded: number;
  bookmarksUpdated: number;
  bookmarksSkipped: number;
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function splitProgressKey(key: string): { language: string; section: string; itemKey: string } {
  const parts = key.split(':');
  return {
    language: parts[0] ?? '',
    section: parts[1] ?? '',
    itemKey: parts.slice(2).join(':'),
  };
}

/** 由本機資料組裝備份物件。 */
export function buildBackup(data: LocalData, exportedAt: string): ProgressBackup {
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt,
    progress: Object.entries(data.progress)
      .map(([key, v]) => ({ key, ...splitProgressKey(key), done: v.done, updatedAt: v.updatedAt }))
      .sort((a, b) => (a.key < b.key ? -1 : 1)),
    quizResults: [...data.quizResults].sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1)),
    wordStats: Object.entries(data.wordStats)
      .map(([key, v]) => {
        const idx = key.indexOf(':');
        return {
          key,
          language: idx >= 0 ? key.slice(0, idx) : '',
          wordKey: idx >= 0 ? key.slice(idx + 1) : key,
          wrongCount: v.wrongCount,
          learned: v.learned,
        };
      })
      .sort((a, b) => (a.key < b.key ? -1 : 1)),
    activity: [...data.activity].sort((a, b) => (a.ts < b.ts ? -1 : 1)),
    bookmarks: Object.entries(data.bookmarks ?? {})
      .map(([key, v]) => ({
        key,
        ...splitProgressKey(key),
        bookmarked: v.bookmarked,
        updatedAt: v.updatedAt,
      }))
      .sort((a, b) => (a.key < b.key ? -1 : 1)),
  };
}

export function backupFileName(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return (
    `language-app-progress-backup-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}` +
    `-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}.json`
  );
}

const LANGS = new Set(['ja', 'en', 'es']);

function fail(msg: string): never {
  throw new Error(`備份檔格式錯誤：${msg}`);
}

function parseProgress(raw: unknown): BackupProgressRow[] {
  const rows: BackupProgressRow[] = [];
  const push = (key: unknown, done: unknown, updatedAt: unknown) => {
    if (typeof key !== 'string' || !key) fail('progress 有一筆缺少 key');
    if (typeof done !== 'boolean') fail(`progress「${key}」的 done 不是布林值`);
    if (typeof updatedAt !== 'string') fail(`progress「${key}」的 updatedAt 不是字串`);
    rows.push({ key, ...splitProgressKey(key), done, updatedAt });
  };
  if (Array.isArray(raw)) {
    for (const row of raw) {
      if (!isRecord(row)) fail('progress 陣列中有非物件項目');
      const key =
        typeof row.key === 'string'
          ? row.key
          : typeof row.language === 'string' &&
              typeof row.section === 'string' &&
              typeof row.itemKey === 'string'
            ? `${row.language}:${row.section}:${row.itemKey}`
            : undefined;
      push(key, row.done, row.updatedAt ?? '');
    }
  } else if (isRecord(raw)) {
    for (const [key, v] of Object.entries(raw)) {
      if (isRecord(v)) push(key, v.done, v.updatedAt ?? '');
      else if (typeof v === 'boolean') push(key, v, '');
      else fail(`progress「${key}」格式不正確`);
    }
  } else if (raw !== undefined) {
    fail('progress 不是陣列或物件');
  }
  return rows;
}

function parseQuiz(raw: unknown): BackupQuizRow[] {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) fail('quizResults 不是陣列');
  const rows: BackupQuizRow[] = [];
  for (const row of raw) {
    if (!isRecord(row)) fail('quizResults 陣列中有非物件項目');
    if (typeof row.language !== 'string' || !LANGS.has(row.language))
      fail('quizResults 有一筆 language 不正確');
    if (typeof row.category !== 'string' || !row.category) fail('quizResults 有一筆缺少 category');
    if (typeof row.score !== 'number' || typeof row.total !== 'number')
      fail('quizResults 有一筆 score/total 不是數字');
    if (typeof row.createdAt !== 'string') fail('quizResults 有一筆 createdAt 不是字串');
    rows.push({
      language: row.language,
      category: row.category,
      level: typeof row.level === 'string' && row.level ? row.level : undefined,
      score: row.score,
      total: row.total,
      createdAt: row.createdAt,
    });
  }
  return rows;
}

function parseWordStats(raw: unknown): BackupWordStatRow[] {
  const rows: BackupWordStatRow[] = [];
  const push = (key: unknown, wrongCount: unknown, learned: unknown) => {
    if (typeof key !== 'string' || !key) fail('wordStats 有一筆缺少 key');
    if (typeof wrongCount !== 'number' || wrongCount < 0)
      fail(`wordStats「${key}」的 wrongCount 不是非負數字`);
    if (typeof learned !== 'boolean') fail(`wordStats「${key}」的 learned 不是布林值`);
    const idx = key.indexOf(':');
    rows.push({
      key,
      language: idx >= 0 ? key.slice(0, idx) : '',
      wordKey: idx >= 0 ? key.slice(idx + 1) : key,
      wrongCount,
      learned,
    });
  };
  if (Array.isArray(raw)) {
    for (const row of raw) {
      if (!isRecord(row)) fail('wordStats 陣列中有非物件項目');
      const key =
        typeof row.key === 'string'
          ? row.key
          : typeof row.language === 'string' && typeof row.wordKey === 'string'
            ? `${row.language}:${row.wordKey}`
            : undefined;
      push(key, row.wrongCount, row.learned);
    }
  } else if (isRecord(raw)) {
    for (const [key, v] of Object.entries(raw)) {
      if (!isRecord(v)) fail(`wordStats「${key}」格式不正確`);
      push(key, v.wrongCount, v.learned);
    }
  } else if (raw !== undefined) {
    fail('wordStats 不是陣列或物件');
  }
  return rows;
}

function parseBookmarks(raw: unknown): BackupBookmarkRow[] {
  // 舊備份（v6 以前）沒有 bookmarks 欄位：視為無標記資料，匯入不更動現有標記。
  if (raw === undefined) return [];
  const rows: BackupBookmarkRow[] = [];
  const push = (key: unknown, bookmarked: unknown, updatedAt: unknown) => {
    if (typeof key !== 'string' || !key) fail('bookmarks 有一筆缺少 key');
    const { language, section, itemKey } = splitProgressKey(key);
    if (!LANGS.has(language)) fail(`bookmarks「${key}」的 language 不正確`);
    if (!BOOKMARK_SECTION_SET.has(section))
      fail(`bookmarks「${key}」的 section 不正確`);
    if (!itemKey) fail(`bookmarks「${key}」缺少 itemKey`);
    if (typeof bookmarked !== 'boolean') fail(`bookmarks「${key}」的 bookmarked 不是布林值`);
    if (typeof updatedAt !== 'string') fail(`bookmarks「${key}」的 updatedAt 不是字串`);
    rows.push({ key, language, section, itemKey, bookmarked, updatedAt });
  };
  if (Array.isArray(raw)) {
    for (const row of raw) {
      if (!isRecord(row)) fail('bookmarks 陣列中有非物件項目');
      const key =
        typeof row.key === 'string'
          ? row.key
          : typeof row.language === 'string' &&
              typeof row.section === 'string' &&
              typeof row.itemKey === 'string'
            ? `${row.language}:${row.section}:${row.itemKey}`
            : undefined;
      push(key, row.bookmarked, row.updatedAt ?? '');
    }
  } else if (isRecord(raw)) {
    for (const [key, v] of Object.entries(raw)) {
      if (isRecord(v)) push(key, v.bookmarked, v.updatedAt ?? '');
      else if (typeof v === 'boolean') push(key, v, '');
      else fail(`bookmarks「${key}」格式不正確`);
    }
  } else {
    fail('bookmarks 不是陣列或物件');
  }
  return rows;
}

function parseActivity(raw: unknown): ActivityEvent[] {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) fail('activity 不是陣列');
  const rows: ActivityEvent[] = [];
  for (const row of raw) {
    if (!isRecord(row)) fail('activity 陣列中有非物件項目');
    if (typeof row.id !== 'string' || !row.id) fail('activity 有一筆缺少 id');
    if (typeof row.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(row.date))
      fail('activity 有一筆 date 格式不正確');
    if (typeof row.ts !== 'string') fail('activity 有一筆 ts 不是字串');
    if (typeof row.lang !== 'string' || !LANGS.has(row.lang)) fail('activity 有一筆 lang 不正確');
    if (row.kind !== 'complete' && row.kind !== 'quiz') fail('activity 有一筆 kind 不正確');
    rows.push({
      id: row.id,
      date: row.date,
      ts: row.ts,
      lang: row.lang,
      kind: row.kind,
      section: typeof row.section === 'string' ? row.section : undefined,
      itemKey: typeof row.itemKey === 'string' ? row.itemKey : undefined,
      category: typeof row.category === 'string' ? row.category : undefined,
      score: typeof row.score === 'number' ? row.score : undefined,
      total: typeof row.total === 'number' ? row.total : undefined,
    });
  }
  return rows;
}

/**
 * 解析並嚴格驗證備份檔。任何格式問題都 throw，呼叫端不得寫入任何資料。
 * 接受欄位別名（quiz/wordAnswers 形狀不在此列；progress/wordStats 可為 map）。
 */
export function parseBackup(text: string): ProgressBackup {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    fail('不是有效的 JSON');
  }
  if (!isRecord(data)) fail('最外層不是物件');
  if (data.format !== BACKUP_FORMAT) fail(`format 不是 ${BACKUP_FORMAT}`);
  if (typeof data.version !== 'number' || data.version < 1 || data.version > BACKUP_VERSION)
    fail(`不支援的 version（${String(data.version)}）`);
  if (typeof data.exportedAt !== 'string' || !data.exportedAt) fail('缺少 exportedAt');
  return {
    format: BACKUP_FORMAT,
    version: data.version,
    exportedAt: data.exportedAt,
    progress: parseProgress(data.progress),
    quizResults: parseQuiz(data.quizResults),
    wordStats: parseWordStats(data.wordStats),
    activity: parseActivity(data.activity),
    bookmarks: parseBookmarks(data.bookmarks),
  };
}

const quizKey = (r: BackupQuizRow) =>
  `${r.language}|${r.category}|${r.level || 'all'}|${r.score}|${r.total}|${r.createdAt}`;

/**
 * 合併備份進本機資料（不修改輸入）：
 * - 完成進度：updatedAt 較新者勝（last-writer-wins），相同/較舊略過。
 * - 測驗成績、每日活動：以確定性 key/id 去重，重複匯入全略過。
 * - 答錯待複習（wordStats）：wrongCount 取較大、learned 任一為真即真
 *   （與雲端合併規則一致；待複習清單再依合併後 progress 過濾已完成者）。
 */
export function mergeBackup(
  current: LocalData,
  backup: ProgressBackup,
): { merged: LocalData; report: MergeReport } {
  const report: MergeReport = {
    progressAdded: 0,
    progressUpdated: 0,
    progressSkipped: 0,
    quizAdded: 0,
    quizSkipped: 0,
    wordStatsAdded: 0,
    wordStatsUpdated: 0,
    activityAdded: 0,
    activitySkipped: 0,
    bookmarksAdded: 0,
    bookmarksUpdated: 0,
    bookmarksSkipped: 0,
  };

  const progress = { ...current.progress };
  for (const row of backup.progress) {
    const cur = progress[row.key];
    if (!cur) {
      progress[row.key] = { done: row.done, updatedAt: row.updatedAt };
      report.progressAdded += 1;
    } else if (row.updatedAt > cur.updatedAt) {
      progress[row.key] = { done: row.done, updatedAt: row.updatedAt };
      report.progressUpdated += 1;
    } else {
      report.progressSkipped += 1;
    }
  }

  const quizSeen = new Set(current.quizResults.map(quizKey));
  const quizResults = [...current.quizResults];
  for (const row of backup.quizResults) {
    const k = quizKey(row);
    if (quizSeen.has(k)) {
      report.quizSkipped += 1;
    } else {
      quizSeen.add(k);
      quizResults.push(row);
      report.quizAdded += 1;
    }
  }
  quizResults.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

  const wordStats = { ...current.wordStats };
  for (const row of backup.wordStats) {
    const cur = wordStats[row.key];
    if (!cur) {
      wordStats[row.key] = { wrongCount: row.wrongCount, learned: row.learned };
      report.wordStatsAdded += 1;
    } else {
      const next = {
        wrongCount: Math.max(cur.wrongCount, row.wrongCount),
        learned: cur.learned || row.learned,
      };
      if (next.wrongCount !== cur.wrongCount || next.learned !== cur.learned) {
        wordStats[row.key] = next;
        report.wordStatsUpdated += 1;
      }
    }
  }

  const activityBefore = new Set(current.activity.map((e) => e.id)).size;
  // 活動以 id 去重合併（與 daily.mergeEvents 同規則；此處內嵌以便 node 直接驗證本檔）
  const seenIds = new Set<string>();
  const activity: ActivityEvent[] = [];
  for (const e of [...current.activity, ...backup.activity]) {
    if (!e || typeof e.id !== 'string' || seenIds.has(e.id)) continue;
    seenIds.add(e.id);
    activity.push(e);
  }
  activity.sort((x, y) => (x.ts < y.ts ? -1 : x.ts > y.ts ? 1 : 0));
  report.activityAdded = activity.length - activityBefore;
  report.activitySkipped = backup.activity.length - report.activityAdded;

  // 重點標記：updatedAt 較新者勝（含取消的 tombstone），
  // 較舊備份不會復活已取消標記；舊備份無 bookmarks 時此迴圈不執行。
  const bookmarks: BookmarkMap = { ...(current.bookmarks ?? {}) };
  for (const row of backup.bookmarks ?? []) {
    const cur = bookmarks[row.key];
    if (!cur) {
      bookmarks[row.key] = { bookmarked: row.bookmarked, updatedAt: row.updatedAt };
      report.bookmarksAdded += 1;
    } else if (row.updatedAt > cur.updatedAt) {
      bookmarks[row.key] = { bookmarked: row.bookmarked, updatedAt: row.updatedAt };
      report.bookmarksUpdated += 1;
    } else {
      report.bookmarksSkipped += 1;
    }
  }

  return { merged: { progress, quizResults, wordStats, activity, bookmarks }, report };
}
