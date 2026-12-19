// 待複習（答錯單字）共用邏輯：統計分頁與「待複習」入口共用同一份 wordStats 資料。
// 純函式，可由 scripts 直接驗證。

export type WordStatsMapLike = Record<string, { wrongCount: number; learned: boolean }>;
export type ProgressMapLike = Record<string, { done: boolean; updatedAt: string }>;

export interface ReviewEntry {
  wordKey: string;
  wrongCount: number;
}

/**
 * 待複習清單：答錯過、尚未標記已學會、且進度未標記完成的單字，
 * 依答錯次數由多到少排序。key 格式 `${lang}:${wordKey}`。
 */
export function wrongListFrom(
  wordStats: WordStatsMapLike,
  progress: ProgressMapLike,
  lang: string,
): ReviewEntry[] {
  return Object.entries(wordStats)
    .filter(([k, v]) => k.startsWith(`${lang}:`) && v.wrongCount > 0 && !v.learned)
    .map(([k, v]) => ({ wordKey: k.slice(lang.length + 1), wrongCount: v.wrongCount }))
    .filter((e) => progress[`${lang}:words:${e.wordKey}`]?.done !== true)
    .sort((a, b) => b.wrongCount - a.wrongCount);
}

/** 測驗作答套用到單字統計：答錯累計並移出已學會；答對標記已學會（移出待複習）。 */
export function applyWordAnswers(
  stats: WordStatsMapLike,
  lang: string,
  answers: { wordKey: string; correct: boolean }[],
): WordStatsMapLike {
  const out: WordStatsMapLike = { ...stats };
  for (const wa of answers) {
    const key = `${lang}:${wa.wordKey}`;
    const cur = { ...(out[key] ?? { wrongCount: 0, learned: false }) };
    if (wa.correct) cur.learned = true;
    else {
      cur.wrongCount += 1;
      cur.learned = false;
    }
    out[key] = cur;
  }
  return out;
}

/** 標記／取消已學會（待複習清單的「標記為已學會」按鈕）。 */
export function setLearned(
  stats: WordStatsMapLike,
  lang: string,
  wordKey: string,
  learned: boolean,
): WordStatsMapLike {
  const key = `${lang}:${wordKey}`;
  const cur = { ...(stats[key] ?? { wrongCount: 0, learned: false }), learned };
  return { ...stats, [key]: cur };
}
