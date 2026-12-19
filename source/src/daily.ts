// 每日學習活動：事件模型、回填與彙總（純函式，可由 scripts 直接驗證）。
// 事件存 localStorage（見 api.ts 的 la-activity）；日期以使用者本地時區的 YYYY-MM-DD 計。

export interface ActivityEvent {
  /** 確定性 id：同一筆完成/成績回填與即時記錄會產生相同 id，避免重複計入。 */
  id: string;
  /** 本地日期 YYYY-MM-DD */
  date: string;
  /** ISO 時間戳 */
  ts: string;
  lang: string;
  kind: 'complete' | 'quiz';
  /** complete：學習區（words/grammar/listening/reading/videos/novels） */
  section?: string;
  itemKey?: string;
  /** quiz：測驗分類 */
  category?: string;
  score?: number;
  total?: number;
}

export function dateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function dateKeyOfIso(iso: string): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : dateKey(d);
}

export function addDays(key: string, n: number): string {
  const [y, m, d] = key.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + n);
  return dateKey(dt);
}

export function completeEventId(progressKey: string, updatedAt: string): string {
  return `complete:${progressKey}:${updatedAt}`;
}

export function quizEventId(r: {
  language: string;
  category: string;
  level?: string;
  score: number;
  total: number;
  createdAt: string;
}): string {
  return `quiz:${r.language}|${r.category}|${r.level || 'all'}|${r.score}|${r.total}|${r.createdAt}`;
}

/**
 * 從既有進度（done + updatedAt）與測驗成績（createdAt）回填每日事件。
 * 沒有日期資訊的紀錄不回填、不虛構。
 * progress key 格式：`${lang}:${section}:${itemKey}`。
 */
export function backfillEvents(
  progress: Record<string, { done: boolean; updatedAt: string }>,
  quizResults: {
    language: string;
    category: string;
    score: number;
    total: number;
    createdAt: string;
    level?: string;
  }[],
): ActivityEvent[] {
  const out: ActivityEvent[] = [];
  for (const [key, entry] of Object.entries(progress)) {
    if (!entry.done) continue;
    const date = dateKeyOfIso(entry.updatedAt);
    if (!date) continue;
    const parts = key.split(':');
    if (parts.length < 3) continue;
    out.push({
      id: completeEventId(key, entry.updatedAt),
      date,
      ts: entry.updatedAt,
      lang: parts[0],
      kind: 'complete',
      section: parts[1],
      itemKey: parts.slice(2).join(':'),
    });
  }
  for (const r of quizResults) {
    const date = dateKeyOfIso(r.createdAt);
    if (!date) continue;
    out.push({
      id: quizEventId(r),
      date,
      ts: r.createdAt,
      lang: r.language,
      kind: 'quiz',
      category: r.category,
      score: r.score,
      total: r.total,
    });
  }
  return out;
}

/** 合併事件並以 id 去重（先到者保留），依時間排序。 */
export function mergeEvents(a: ActivityEvent[], b: ActivityEvent[]): ActivityEvent[] {
  const seen = new Set<string>();
  const out: ActivityEvent[] = [];
  for (const e of [...a, ...b]) {
    if (!e || typeof e.id !== 'string' || seen.has(e.id)) continue;
    seen.add(e.id);
    out.push(e);
  }
  out.sort((x, y) => (x.ts < y.ts ? -1 : x.ts > y.ts ? 1 : 0));
  return out;
}

export interface DaySummary {
  date: string;
  completed: number;
  /** 完成項目依學習區分類數量 */
  bySection: Record<string, number>;
  quizCount: number;
  quizScore: number;
  quizTotal: number;
}

export interface DailySummary {
  /** 近 days 天逐日（由舊到新，含零活動日） */
  days: DaySummary[];
  today: DaySummary;
  rangeCompleted: number;
  rangeQuizCount: number;
  rangeQuizScore: number;
  rangeQuizTotal: number;
  /** 連續學習天數：以今天為終點；今天尚無活動時以昨天為終點計算。 */
  streak: number;
}

function emptyDay(date: string): DaySummary {
  return { date, completed: 0, bySection: {}, quizCount: 0, quizScore: 0, quizTotal: 0 };
}

export function summarizeDaily(
  events: ActivityEvent[],
  opts: { lang: string; days: number; today: string },
): DailySummary {
  const scoped = opts.lang === 'all' ? events : events.filter((e) => e.lang === opts.lang);
  const byDate = new Map<string, DaySummary>();
  const get = (date: string) => {
    let d = byDate.get(date);
    if (!d) {
      d = emptyDay(date);
      byDate.set(date, d);
    }
    return d;
  };
  for (const e of scoped) {
    const d = get(e.date);
    if (e.kind === 'complete') {
      d.completed += 1;
      const s = e.section || 'other';
      d.bySection[s] = (d.bySection[s] ?? 0) + 1;
    } else if (e.kind === 'quiz') {
      d.quizCount += 1;
      d.quizScore += e.score ?? 0;
      d.quizTotal += e.total ?? 0;
    }
  }

  const days: DaySummary[] = [];
  for (let i = opts.days - 1; i >= 0; i--) {
    const key = addDays(opts.today, -i);
    days.push(byDate.get(key) ?? emptyDay(key));
  }

  const active = (key: string) => {
    const d = byDate.get(key);
    return !!d && (d.completed > 0 || d.quizCount > 0);
  };
  let streak = 0;
  let cursor = active(opts.today) ? opts.today : addDays(opts.today, -1);
  while (active(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }

  return {
    days,
    today: byDate.get(opts.today) ?? emptyDay(opts.today),
    rangeCompleted: days.reduce((n, d) => n + d.completed, 0),
    rangeQuizCount: days.reduce((n, d) => n + d.quizCount, 0),
    rangeQuizScore: days.reduce((n, d) => n + d.quizScore, 0),
    rangeQuizTotal: days.reduce((n, d) => n + d.quizTotal, 0),
    streak,
  };
}
