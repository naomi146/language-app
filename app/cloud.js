// 雲端同步：取代原版的 Cloudflare Worker + D1 + GitHub 登入。
// 用 claude.ai 頁面的私人資料庫（db capability），每位使用者的資料放在
// data/users/<id>/ 底下，只有本人讀寫得到（連頁面擁有者也看不到別人的）。
// 本機 localStorage 仍是即時工作副本；這裡負責：
//   1. 開頁時讀雲端 → 以原版備份合併規則（mergeBackup，較新者勝）併入本機；
//   2. 本機有變更時（api.onLocalChange）延遲 1.2 秒，把有變動的分片寫回雲端；
//   3. 其他裝置寫入時即時收到並合併。
// 分片（一份文件上限 256 KiB）：
//   p-<lang>-<section>-<n>  完成進度  { items: { itemKey: [done(0/1), updatedAt] } }（單字分 4 片）
//   q-<lang>                測驗成績  { items: [[category, level, score, total, createdAt]] }
//   w-<lang>                答錯統計  { items: { wordKey: [wrongCount, learned(0/1)] } }
//   b-<lang>                重點標記  { items: { "section:itemKey": [bookmarked(0/1), updatedAt] } }
//   a-<YYYY-MM-DD>          每日活動  { items: ActivityEvent[] }
//   pet                     寵物（點數花費、服裝）  較新者勝
import * as api from './api.js';
import { BACKUP_FORMAT, BACKUP_VERSION } from './backup.js';
import { completeEventId, quizEventId } from './daily.js';
let db = null;
let col = null;
let ready = false;
let state = 'connecting';
let errorText = '';
const remoteCanon = new Map();
let pushTimer = null;
let pushing = false;
let pushAgain = false;
const stateListeners = new Set();
let remoteListener = null;
function setState(s, err = '') {
    state = s;
    errorText = err;
    for (const fn of stateListeners)
        fn(s, err);
}
export function onSyncState(fn) {
    stateListeners.add(fn);
    fn(state, errorText);
    return () => stateListeners.delete(fn);
}
// ---------- 序列化 ----------
function canon(v) {
    if (Array.isArray(v))
        return `[${v.map(canon).join(',')}]`;
    if (v && typeof v === 'object') {
        const o = v;
        return `{${Object.keys(o)
            .sort()
            .map((k) => `${JSON.stringify(k)}:${canon(o[k])}`)
            .join(',')}}`;
    }
    return JSON.stringify(v ?? null);
}
function hash(s) {
    let h = 0;
    for (let i = 0; i < s.length; i++)
        h = (h * 31 + s.charCodeAt(i)) | 0;
    return Math.abs(h);
}
const SHARDS = { words: 4 };
function splitKey(key) {
    const p = key.split(':');
    return [p[0] ?? '', p[1] ?? '', p.slice(2).join(':')];
}
/** 本機資料 → 分片文件 { docId: body }。 */
function buildShards(data) {
    const out = new Map();
    const bucket = (id) => {
        let b = out.get(id);
        if (!b) {
            b = { items: {} };
            out.set(id, b);
        }
        return b.items;
    };
    for (const [key, v] of Object.entries(data.progress)) {
        const [lang, section, itemKey] = splitKey(key);
        if (!lang || !section || !itemKey)
            continue;
        const n = SHARDS[section] ? hash(itemKey) % SHARDS[section] : 0;
        bucket(`p-${lang}-${section}-${n}`)[itemKey] = [v.done ? 1 : 0, v.updatedAt || ''];
    }
    const quizByLang = new Map();
    for (const r of data.quizResults) {
        if (!r.language)
            continue;
        const arr = quizByLang.get(r.language) ?? [];
        arr.push([r.category, r.level || 'all', r.score, r.total, r.createdAt]);
        quizByLang.set(r.language, arr);
    }
    for (const [lang, arr] of quizByLang) {
        arr.sort((a, b) => (String(a[4]) < String(b[4]) ? -1 : 1));
        out.set(`q-${lang}`, { items: arr });
    }
    for (const [key, v] of Object.entries(data.wordStats)) {
        const i = key.indexOf(':');
        if (i <= 0)
            continue;
        bucket(`w-${key.slice(0, i)}`)[key.slice(i + 1)] = [v.wrongCount, v.learned ? 1 : 0];
    }
    for (const [key, v] of Object.entries(data.bookmarks ?? {})) {
        const [lang, section, itemKey] = splitKey(key);
        if (!lang || !section || !itemKey)
            continue;
        bucket(`b-${lang}`)[`${section}:${itemKey}`] = [v.bookmarked ? 1 : 0, v.updatedAt || ''];
    }
    // 能從完成進度與測驗成績回填的活動事件不必上傳（開頁時會自動回填），只存其餘的。
    const derivable = new Set();
    for (const [key, v] of Object.entries(data.progress))
        if (v.done && v.updatedAt)
            derivable.add(completeEventId(key, v.updatedAt));
    for (const r of data.quizResults)
        derivable.add(quizEventId(r));
    const actByDay = new Map();
    for (const e of data.activity) {
        if (!e || !/^\d{4}-\d{2}-\d{2}$/.test(e.date) || derivable.has(e.id))
            continue;
        const arr = actByDay.get(e.date) ?? [];
        arr.push(e);
        actByDay.set(e.date, arr);
    }
    for (const [day, arr] of actByDay) {
        arr.sort((a, b) => (a.id < b.id ? -1 : 1));
        for (let i = 0; i * 800 < arr.length; i++)
            out.set(i ? `a-${day}-${i}` : `a-${day}`, { items: arr.slice(i * 800, (i + 1) * 800) });
    }
    const pets = api.loadPets();
    if (pets.updatedAt)
        out.set('pet', { ...pets });
    return out;
}
const isRec = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v) => (typeof v === 'string' ? v : '');
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
/** 雲端文件 → 備份格式，交給原版合併規則處理。 */
function docsToBackup(docs) {
    const b = {
        format: BACKUP_FORMAT,
        version: BACKUP_VERSION,
        exportedAt: new Date().toISOString(),
        progress: [],
        quizResults: [],
        wordStats: [],
        activity: [],
        bookmarks: [],
    };
    for (const d of docs) {
        if (!d.exists)
            continue;
        const body = d.data();
        const items = body?.items;
        let m;
        if ((m = d.id.match(/^p-([a-z]+)-([a-z]+)-\d+$/)) && isRec(items)) {
            for (const [itemKey, v] of Object.entries(items)) {
                if (!Array.isArray(v))
                    continue;
                const key = `${m[1]}:${m[2]}:${itemKey}`;
                b.progress.push({ key, language: m[1], section: m[2], itemKey, done: v[0] === 1, updatedAt: str(v[1]) });
            }
        }
        else if ((m = d.id.match(/^q-([a-z]+)$/)) && Array.isArray(items)) {
            for (const v of items) {
                if (!Array.isArray(v))
                    continue;
                b.quizResults.push({
                    language: m[1],
                    category: str(v[0]),
                    level: str(v[1]) || 'all',
                    score: num(v[2]),
                    total: num(v[3]),
                    createdAt: str(v[4]),
                });
            }
        }
        else if ((m = d.id.match(/^w-([a-z]+)$/)) && isRec(items)) {
            for (const [wordKey, v] of Object.entries(items)) {
                if (!Array.isArray(v))
                    continue;
                b.wordStats.push({ key: `${m[1]}:${wordKey}`, language: m[1], wordKey, wrongCount: num(v[0]), learned: v[1] === 1 });
            }
        }
        else if ((m = d.id.match(/^b-([a-z]+)$/)) && isRec(items)) {
            for (const [k, v] of Object.entries(items)) {
                if (!Array.isArray(v))
                    continue;
                const i = k.indexOf(':');
                if (i <= 0)
                    continue;
                const section = k.slice(0, i);
                const itemKey = k.slice(i + 1);
                b.bookmarks.push({
                    key: `${m[1]}:${section}:${itemKey}`,
                    language: m[1],
                    section,
                    itemKey,
                    bookmarked: v[0] === 1,
                    updatedAt: str(v[1]),
                });
            }
        }
        else if (/^a-\d{4}-\d{2}-\d{2}(-\d+)?$/.test(d.id) && Array.isArray(items)) {
            for (const e of items) {
                if (!isRec(e) || typeof e.id !== 'string' || typeof e.date !== 'string' || typeof e.ts !== 'string')
                    continue;
                const kind = e.kind === 'quiz' ? 'quiz' : 'complete';
                b.activity.push({
                    id: e.id,
                    date: e.date,
                    ts: e.ts,
                    lang: str(e.lang),
                    kind,
                    section: typeof e.section === 'string' ? e.section : undefined,
                    itemKey: typeof e.itemKey === 'string' ? e.itemKey : undefined,
                    category: typeof e.category === 'string' ? e.category : undefined,
                    score: typeof e.score === 'number' ? e.score : undefined,
                    total: typeof e.total === 'number' ? e.total : undefined,
                });
            }
        }
    }
    return b;
}
// ---------- 上傳 ----------
function schedulePush(delay = 1200) {
    if (!ready || !col)
        return;
    if (pushTimer)
        clearTimeout(pushTimer);
    pushTimer = setTimeout(() => {
        pushTimer = null;
        void push();
    }, delay);
}
async function push() {
    if (!ready || !col)
        return;
    if (pushing) {
        pushAgain = true;
        return;
    }
    pushing = true;
    try {
        const shards = buildShards(api.readLocalData());
        const changed = [...shards].filter(([id, body]) => remoteCanon.get(id) !== canon(body));
        if (changed.length)
            setState('saving');
        for (const [id, body] of changed) {
            const c = canon(body);
            if (c.length > 250_000)
                throw { code: 'too_large', message: id };
            try {
                await col.doc(id).set(body);
            }
            catch (e) {
                if (e?.code === 'unavailable') {
                    await new Promise((r) => setTimeout(r, 800 + Math.random() * 1200));
                    await col.doc(id).set(body);
                }
                else
                    throw e;
            }
            remoteCanon.set(id, c);
        }
        setState('synced');
    }
    catch (e) {
        const code = e?.code ?? '';
        setState('error', code === 'quota_exceeded'
            ? '雲端空間已滿，進度只存在這台裝置'
            : code === 'invalid_argument' || code === 'revoked' || code === 'not_granted'
                ? '這個檢視無法寫入雲端，進度只存在這台裝置'
                : code === 'too_large'
                    ? '資料量太大無法同步，請用備份匯出保存'
                    : '暫時無法同步，稍後會再試');
        if (code === 'unavailable' || code === 'resource_exhausted' || !code)
            schedulePush(15000);
    }
    finally {
        pushing = false;
        if (pushAgain) {
            pushAgain = false;
            schedulePush(300);
        }
    }
}
// ---------- 啟動 ----------
/** 啟動同步；onRemote 在雲端資料併入本機後呼叫（含開頁第一次）。 */
export async function initCloud(onRemote) {
    remoteListener = onRemote;
    api.onLocalChange(() => schedulePush());
    const claude = window.claude;
    if (!claude?.use) {
        setState('local');
        return;
    }
    const slow = setTimeout(() => {
        if (!ready)
            setState('local', '尚未連上雲端，進度先存在這台裝置');
    }, 12000);
    try {
        const [dbNs, userNs] = await Promise.all([claude.use('db'), claude.use('user')]);
        const uid = userNs ? await userNs.id() : null;
        if (!dbNs || !uid) {
            clearTimeout(slow);
            setState('local');
            return;
        }
        db = dbNs;
        col = db.collection(`data/users/${uid}`);
        col.onSnapshot((snap) => {
            if (snap.metadata.fromCache && !ready)
                return; // 等雲端確認的版本，避免用舊快取覆蓋
            clearTimeout(slow);
            for (const d of snap.docs) {
                if (d.exists) {
                    const body = d.data();
                    if (body)
                        remoteCanon.set(d.id, canon(body));
                }
            }
            const petDoc = snap.docs.find((d) => d.id === 'pet' && d.exists);
            if (petDoc)
                api.mergePets(petDoc.data());
            const { data } = api.mergeIntoLocal(docsToBackup(snap.docs), false);
            const first = !ready;
            ready = true;
            remoteListener?.(data);
            if (first)
                setState('synced');
            schedulePush(first ? 200 : 1200);
        }, (e) => {
            clearTimeout(slow);
            setState('error', e?.code === 'revoked' ? '雲端連線已中斷，進度只存在這台裝置' : '雲端讀取失敗，進度只存在這台裝置');
        });
    }
    catch {
        clearTimeout(slow);
        setState('local');
    }
}
