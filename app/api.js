// 本機 (localStorage) 資料層。
// 原版靠 Cloudflare Worker + D1 + GitHub 登入做雲端同步；新版改由 cloud.ts
// 透過 claude.ai 頁面的私人資料庫同步（每位使用者一份、只有本人看得到）。
// 這裡保留原本的函式名稱與資料格式（la-* key 不變），舊的本機進度可以直接沿用。
// 每次寫入後呼叫 notifyChange()，讓 cloud.ts 排程上傳。
import { backfillEvents, mergeEvents } from './daily.js';
import { applyWordAnswers } from './review.js';
import { buildBackup, mergeBackup } from './backup.js';
import { bookmarkKey } from './bookmarks.js';
const LS_PROGRESS = 'la-progress';
const LS_QUIZ = 'la-quiz';
const LS_WORDSTATS = 'la-wordstats';
const LS_ACTIVITY = 'la-activity';
const LS_BOOKMARKS = 'la-bookmarks';
// 記憶體副本：localStorage 不可用（無痕模式、沙盒）時仍能正常使用。
const memory = new Map();
function readLocal(key, fallback) {
    try {
        const raw = localStorage.getItem(key);
        if (raw)
            return JSON.parse(raw);
    }
    catch {
        /* fall through */
    }
    return memory.has(key) ? structuredClone(memory.get(key)) : fallback;
}
function writeLocal(key, value) {
    memory.set(key, structuredClone(value));
    try {
        localStorage.setItem(key, JSON.stringify(value));
    }
    catch {
        // storage full / unavailable: memory copy still works
    }
}
function isRecord(v) {
    return typeof v === 'object' && v !== null && !Array.isArray(v);
}
// ---------- 變更通知（cloud.ts 訂閱） ----------
const changeListeners = new Set();
export function onLocalChange(fn) {
    changeListeners.add(fn);
    return () => changeListeners.delete(fn);
}
function notifyChange() {
    for (const fn of changeListeners) {
        try {
            fn();
        }
        catch {
            /* ignore */
        }
    }
}
// ---------- 進度 ----------
export async function loadProgress() {
    const local = readLocal(LS_PROGRESS, {});
    return isRecord(local) ? local : {};
}
export function setProgress(key, done, updatedAt) {
    const local = readLocal(LS_PROGRESS, {});
    local[key] = { done, updatedAt: updatedAt ?? new Date().toISOString() };
    writeLocal(LS_PROGRESS, local);
    notifyChange();
}
// ---------- 測驗成績 ----------
const quizKey = (r) => `${r.language}|${r.category}|${r.level || 'all'}|${r.score}|${r.total}|${r.createdAt}`;
export async function loadQuizResults() {
    const local = readLocal(LS_QUIZ, []);
    const list = Array.isArray(local) ? [...local] : [];
    list.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    return list;
}
export function saveQuiz(result, wordAnswers) {
    const local = readLocal(LS_QUIZ, []);
    if (!local.some((r) => quizKey(r) === quizKey(result))) {
        local.push(result);
        writeLocal(LS_QUIZ, local);
    }
    // 同步更新單字統計：答錯累計、答對標記已學會（移出待複習）
    if (wordAnswers.length > 0) {
        const stats = readLocal(LS_WORDSTATS, {});
        writeLocal(LS_WORDSTATS, applyWordAnswers(stats, result.language, wordAnswers));
    }
    notifyChange();
}
// ---------- 單字統計 ----------
export async function loadWordStats() {
    const local = readLocal(LS_WORDSTATS, {});
    return isRecord(local) ? local : {};
}
/** 「標記為已學會」用：更新單字統計。 */
export function setWordLearned(lang, wordKey, learned) {
    const stats = readLocal(LS_WORDSTATS, {});
    const key = `${lang}:${wordKey}`;
    const cur = stats[key] ?? { wrongCount: 0, learned: false };
    cur.learned = learned;
    stats[key] = cur;
    writeLocal(LS_WORDSTATS, stats);
    notifyChange();
}
// ---------- 重點標記 ----------
export function loadBookmarks() {
    const local = readLocal(LS_BOOKMARKS, {});
    return isRecord(local) ? local : {};
}
/** 設定單一項目重點標記（含取消 tombstone 與更新時間，供備份與同步合併）。 */
export function setBookmark(lang, section, itemKey, bookmarked, updatedAt) {
    const map = loadBookmarks();
    map[bookmarkKey(lang, section, itemKey)] = { bookmarked, updatedAt };
    writeLocal(LS_BOOKMARKS, map);
    notifyChange();
    return map;
}
// ---------- 每日學習活動 ----------
export function loadActivity() {
    const local = readLocal(LS_ACTIVITY, []);
    return Array.isArray(local) ? local : [];
}
/** 記錄一筆每日活動事件（id 去重），回傳更新後的完整清單。 */
export function recordActivity(event) {
    const merged = mergeEvents(loadActivity(), [event]);
    writeLocal(LS_ACTIVITY, merged);
    notifyChange();
    return merged;
}
/** 以既有進度/成績的日期回填每日活動（確定性 id 去重）。無日期的紀錄不回填。 */
export function backfillActivity(progress, results) {
    const merged = mergeEvents(loadActivity(), backfillEvents(progress, results));
    writeLocal(LS_ACTIVITY, merged);
    return merged;
}
// ---------- 寵物（新功能：完成學習單元累積點數，兌換服裝） ----------
const LS_PETS = 'la-pets';
export const EMPTY_PETS = { active: 'bear', spent: 0, owned: {}, equipped: {}, bgOwned: [], bg: 'default', updatedAt: '' };
export function normalizePets(v) {
    if (!isRecord(v))
        return { ...EMPTY_PETS };
    const owned = {};
    if (isRecord(v.owned)) {
        for (const [k, arr] of Object.entries(v.owned)) {
            if (Array.isArray(arr))
                owned[k] = arr.filter((x) => typeof x === 'string');
        }
    }
    const equipped = {};
    if (isRecord(v.equipped)) {
        for (const [k, slots] of Object.entries(v.equipped)) {
            if (!isRecord(slots))
                continue;
            equipped[k] = {};
            for (const [slot, id] of Object.entries(slots))
                if (typeof id === 'string')
                    equipped[k][slot] = id;
        }
    }
    return {
        active: typeof v.active === 'string' && v.active ? v.active : 'bear',
        spent: typeof v.spent === 'number' && v.spent >= 0 ? Math.floor(v.spent) : 0,
        owned,
        equipped,
        bgOwned: Array.isArray(v.bgOwned) ? v.bgOwned.filter((x) => typeof x === 'string') : [],
        bg: typeof v.bg === 'string' && v.bg ? v.bg : 'default',
        updatedAt: typeof v.updatedAt === 'string' ? v.updatedAt : '',
    };
}
export function loadPets() {
    return normalizePets(readLocal(LS_PETS, null));
}
export function savePets(next) {
    const v = { ...next, updatedAt: new Date().toISOString() };
    writeLocal(LS_PETS, v);
    notifyChange();
    return v;
}
/** 合併另一份寵物資料（雲端或備份）：較新者勝。回傳是否有更新。 */
export function mergePets(other) {
    const o = normalizePets(other);
    const cur = loadPets();
    if (o.updatedAt && o.updatedAt > cur.updatedAt) {
        writeLocal(LS_PETS, o);
        return true;
    }
    return false;
}
// ---------- 整份本機資料（備份、同步共用） ----------
export function readLocalData() {
    return {
        progress: readLocal(LS_PROGRESS, {}),
        quizResults: readLocal(LS_QUIZ, []),
        wordStats: readLocal(LS_WORDSTATS, {}),
        activity: loadActivity(),
        bookmarks: loadBookmarks(),
    };
}
function writeLocalData(data) {
    writeLocal(LS_PROGRESS, data.progress);
    writeLocal(LS_QUIZ, data.quizResults);
    writeLocal(LS_WORDSTATS, data.wordStats);
    writeLocal(LS_ACTIVITY, data.activity);
    writeLocal(LS_BOOKMARKS, data.bookmarks);
}
/** 合併一份備份格式的資料進本機（匯入備份與雲端同步共用），回傳合併後資料與報告。 */
export function mergeIntoLocal(backup, notify = true) {
    const { merged, report } = mergeBackup(readLocalData(), backup);
    merged.activity = mergeEvents(merged.activity, backfillEvents(merged.progress, merged.quizResults));
    writeLocalData(merged);
    if (notify)
        notifyChange();
    return { data: merged, report };
}
/** 組裝目前本機資料的備份物件。 */
export function exportBackup() {
    return { ...buildBackup(readLocalData(), new Date().toISOString()), pets: loadPets() };
}
/** 匯入備份：呼叫端須先以 parseBackup 驗證。 */
export function importBackup(backup, pets) {
    if (pets)
        mergePets(pets);
    return mergeIntoLocal(backup);
}
