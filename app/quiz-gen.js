// 測驗產生器：三語（日/英/西）× 四分類（單字/文法/聽力/閱讀），每份 10 題四選一
// （所選難度題庫不足 10 題時出題庫全部題數）。
// 單字綜合題 = 5 題意思題 + 5 題例句克漏字；另有「單字→中文意思」「中文→單字」
// 「聽讀音→辨認單字」三種單一題型。克漏字會挖掉例句中目標字的所有變化形，
// 題幹不含目標字原形，source 標籤也不含目標字，避免靠找字面答對。
// 難度篩選：只從所選等級出題（含干擾項），跨等級標記（如 A1–A2、N5–N4）
// 算入範圍內每個等級；選「全部等級」維持原本隨機出題。
// 所有題目選項顯示前隨機洗牌並換算 answer 索引；10 題來源（單字/課/篇/則）不重複。
export const QUIZ_LEVELS = {
    ja: ['N5', 'N4', 'N3', 'N2', 'N1'],
    en: ['A1', 'A2', 'B1', 'B2'],
    es: ['A1', 'A2', 'B1', 'B2'],
};
const LANG_NAMES = { ja: '日文', en: '英文', es: '西班牙語' };
const CEFR_SCALE = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const JLPT_SCALE = ['N5', 'N4', 'N3', 'N2', 'N1'];
/** 把等級標記展開成涵蓋的等級清單：'A1–A2' -> ['A1','A2']、'N3–N1' -> ['N3','N2','N1']。 */
export function levelsOf(itemLevel) {
    const tokens = String(itemLevel || '').toUpperCase().match(/N[1-5]|[ABC][12]/g) || [];
    if (tokens.length === 0)
        return [];
    if (tokens.length === 1)
        return tokens;
    for (const scale of [CEFR_SCALE, JLPT_SCALE]) {
        const idx = tokens.map((t) => scale.indexOf(t));
        if (idx.every((i) => i >= 0)) {
            const lo = Math.min(...idx);
            const hi = Math.max(...idx);
            return scale.slice(lo, hi + 1);
        }
    }
    return [...new Set(tokens)];
}
/** 項目是否屬於所選難度；selected 為 'all'/空值時全部通過。 */
export function levelMatches(itemLevel, selected) {
    if (!selected || selected === 'all')
        return true;
    return levelsOf(itemLevel).includes(selected.toUpperCase());
}
const BLANK = '＿＿';
const TOTAL = 10;
// 克漏字候選字重試上限：掃這麼多個字還湊不滿 5 題就改出意思題補足。
const CLOZE_MAX_ATTEMPTS = 600;
// ---------- 通用工具 ----------
function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const t = a[i];
        a[i] = a[j];
        a[j] = t;
    }
    return a;
}
function escapeRegExp(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
// 洗牌選項並換算正確答案索引（以索引洗牌，選項文字重複也不會錯位）。
function shuffledOptions(options, answer) {
    const idx = shuffle(options.map((_, i) => i));
    return {
        options: idx.map((i) => options[i]),
        answer: idx.indexOf(answer),
    };
}
function hanziSet(s) {
    return new Set(String(s || '').match(/[㐀-鿿豈-﫿]/g) || []);
}
function meaningTokens(s) {
    return new Set(String(s || '')
        .split(/[；;、，,/／·・\s()（）「」]+/)
        .map((t) => t.trim())
        .filter((t) => t.length >= 2));
}
function setsOverlap(a, b) {
    for (const x of a)
        if (b.has(x))
            return true;
    return false;
}
// 詞性正規化成大類，讓「い形容詞/な形容詞/形容詞」「名詞（陰性）/名詞」算同詞性。
function posCategory(pos) {
    const p = String(pos || '').toLowerCase();
    if (!p)
        return '';
    if (/代名|pronoun|\bpron\b/.test(p))
        return 'pron';
    if (/副|adverb|\badv\b/.test(p))
        return 'adv';
    if (/動|verb|\bv\b/.test(p))
        return 'verb';
    if (/形容|adjective|\badj\b/.test(p))
        return 'adj';
    if (/冠詞|article/.test(p))
        return 'article';
    if (/介系|前置|preposition|\bprep\b/.test(p))
        return 'prep';
    if (/連接|接續|接續詞|conjunction|\bconj\b/.test(p))
        return 'conj';
    if (/助詞|particle/.test(p))
        return 'particle';
    if (/數詞|数詞|numeral|number/.test(p))
        return 'num';
    if (/嘆|感嘆|interjection/.test(p))
        return 'interj';
    if (/名|noun|\bn\b/.test(p))
        return 'noun';
    return p;
}
// 等級數值化：A1=1..C2=6、N5=1..N1=5，區間等級取平均；未知回 null。
function levelValue(level) {
    const s = String(level || '').toUpperCase();
    const vals = [];
    for (const m of s.matchAll(/([ABC])([12])/g)) {
        vals.push('ABC'.indexOf(m[1]) * 2 + Number(m[2]));
    }
    for (const m of s.matchAll(/N([1-5])/g)) {
        vals.push(6 - Number(m[1]));
    }
    if (!vals.length)
        return null;
    return vals.reduce((a, b) => a + b, 0) / vals.length;
}
function wordKeyOf(item) {
    return String(item?.key ?? item?.word ?? '');
}
// ---------- 英文變化形 ----------
// 常見不規則動詞/名詞/比較級：字頭 -> 其他形（空白分隔）。規則形另外自動生成。
const EN_IRREGULAR = {
    be: "am is are was were been being i'm you're he's she's it's we're they're isn't aren't wasn't weren't",
    have: "has had having i've we've they've haven't hasn't hadn't",
    do: "does did done doing don't doesn't didn't",
    go: 'goes went gone going',
    come: 'came coming comes',
    take: 'took taken takes taking',
    see: 'saw seen sees seeing',
    make: 'made makes making',
    get: 'got gotten gets getting',
    give: 'gave given gives giving',
    find: 'found finds finding',
    think: 'thought thinks thinking',
    tell: 'told tells telling',
    become: 'became becomes becoming',
    leave: 'left leaves leaving',
    feel: 'felt feels feeling',
    put: 'puts putting',
    bring: 'brought brings bringing',
    begin: 'began begun begins beginning',
    keep: 'kept keeps keeping',
    hold: 'held holds holding',
    write: 'wrote written writes writing',
    stand: 'stood stands standing',
    hear: 'heard hears hearing',
    let: 'lets letting',
    mean: 'meant means meaning',
    set: 'sets setting',
    meet: 'met meets meeting',
    run: 'ran runs running',
    pay: 'paid pays paying',
    sit: 'sat sits sitting',
    speak: 'spoke spoken speaks speaking',
    lie: 'lay lain lied lies lying',
    lead: 'led leads leading',
    read: 'reads reading',
    grow: 'grew grown grows growing',
    lose: 'lost loses losing',
    fall: 'fell fallen falls falling',
    send: 'sent sends sending',
    build: 'built builds building',
    understand: 'understood understands understanding',
    draw: 'drew drawn draws drawing',
    break: 'broke broken breaks breaking',
    spend: 'spent spends spending',
    cut: 'cuts cutting',
    rise: 'rose risen rises rising',
    drive: 'drove driven drives driving',
    buy: 'bought buys buying',
    wear: 'wore worn wears wearing',
    choose: 'chose chosen chooses choosing',
    seek: 'sought seeks seeking',
    throw: 'threw thrown throws throwing',
    catch: 'caught catches catching',
    deal: 'dealt deals dealing',
    fight: 'fought fights fighting',
    teach: 'taught teaches teaching',
    win: 'won wins winning',
    forget: 'forgot forgotten forgets forgetting',
    sing: 'sang sung sings singing',
    swim: 'swam swum swims swimming',
    drink: 'drank drunk drinks drinking',
    eat: 'ate eaten eats eating',
    sleep: 'slept sleeps sleeping',
    wake: 'woke woken waked wakes waking',
    sell: 'sold sells selling',
    ride: 'rode ridden rides riding',
    steal: 'stole stolen steals stealing',
    fly: 'flew flown flies flying',
    blow: 'blew blown blows blowing',
    know: 'knew known knows knowing',
    show: 'showed shown shows showing',
    bear: 'bore borne born bears bearing',
    tear: 'tore torn tears tearing',
    shake: 'shook shaken shakes shaking',
    hide: 'hid hidden hides hiding',
    bite: 'bit bitten bites biting',
    freeze: 'froze frozen freezes freezing',
    forgive: 'forgave forgiven forgives forgiving',
    lend: 'lent lends lending',
    bend: 'bent bends bending',
    burn: 'burnt burned burns burning',
    learn: 'learnt learned learns learning',
    dream: 'dreamt dreamed dreams dreaming',
    smell: 'smelt smelled smells smelling',
    spell: 'spelt spelled spells spelling',
    spill: 'spilt spilled spills spilling',
    spoil: 'spoilt spoiled spoils spoiling',
    leap: 'leapt leaped leaps leaping',
    kneel: 'knelt kneeled kneels kneeling',
    weep: 'wept weeps weeping',
    sweep: 'swept sweeps sweeping',
    creep: 'crept creeps creeping',
    arise: 'arose arisen arises arising',
    awake: 'awoke awoken awakened awakes awaking',
    beat: 'beaten beats beating',
    bind: 'bound binds binding',
    bleed: 'bled bleeds bleeding',
    breed: 'bred breeds breeding',
    broadcast: 'broadcasts broadcasting',
    cling: 'clung clings clinging',
    dig: 'dug digs digging',
    dive: 'dived dove dives diving',
    feed: 'fed feeds feeding',
    flee: 'fled flees fleeing',
    forbid: 'forbade forbidden forbids forbidding',
    foresee: 'foresaw foreseen foresees foreseeing',
    grind: 'ground grinds grinding',
    hang: 'hung hanged hangs hanging',
    lay: 'laid lays laying',
    light: 'lit lighted lights lighting',
    overcome: 'overcame overcomes overcoming',
    overtake: 'overtook overtaken overtakes overtaking',
    prove: 'proved proven proves proving',
    quit: 'quits quitting',
    ring: 'rang rung rings ringing',
    shrink: 'shrank shrunk shrunken shrinks shrinking',
    sink: 'sank sunk sunken sinks sinking',
    slide: 'slid slides sliding',
    spin: 'spun spins spinning',
    split: 'splits splitting',
    spread: 'spreads spreading',
    spring: 'sprang sprung springs springing',
    stick: 'stuck sticks sticking',
    sting: 'stung stings stinging',
    strike: 'struck stricken strikes striking',
    swear: 'swore sworn swears swearing',
    swing: 'swung swings swinging',
    tread: 'trod trodden treads treading',
    undertake: 'undertook undertaken undertakes undertaking',
    undo: 'undid undone undoes undoing',
    weave: 'wove woven weaves weaving',
    wind: 'wound winds winding',
    withdraw: 'withdrew withdrawn withdraws withdrawing',
    withstand: 'withstood withstands withstanding',
    wring: 'wrung wrings wringing',
    shine: 'shone shined shines shining',
    shoot: 'shot shoots shooting',
    shut: 'shuts shutting',
    cost: 'costs costing',
    hit: 'hits hitting',
    hurt: 'hurts hurting',
    thrust: 'thrusts thrusting',
    cast: 'casts casting',
    forecast: 'forecasted forecasts forecasting',
    upset: 'upsets upsetting',
    mislead: 'misled misleads misleading',
    misunderstand: 'misunderstood misunderstands misunderstanding',
    undergo: 'underwent undergone undergoes undergoing',
    redo: 'redid redone redoes redoing',
    remake: 'remade remakes remaking',
    rewrite: 'rewrote rewritten rewrites rewriting',
    retake: 'retook retaken retakes retaking',
    rethink: 'rethought rethinks rethinking',
    retell: 'retold retells retelling',
    rebuild: 'rebuilt rebuilds rebuilding',
    resell: 'resold resells reselling',
    rewind: 'rewound rewinds rewinding',
    oversleep: 'overslept oversleeps oversleeping',
    decide: 'decided decides deciding',
    can: "could cannot can't",
    will: "would won't i'll you'll he'll she'll we'll they'll",
    shall: 'should',
    may: 'might',
    must: "mustn't",
    good: 'better best well',
    bad: 'worse worst badly',
    far: 'farther farthest further furthest',
    little: 'less least',
    many: 'more most',
    much: 'more most',
    old: 'elder eldest older oldest',
    child: 'children',
    man: 'men',
    woman: 'women',
    person: 'people persons',
    foot: 'feet',
    tooth: 'teeth',
    goose: 'geese',
    mouse: 'mice',
    louse: 'lice',
    ox: 'oxen',
    sheep: 'sheep',
    deer: 'deer',
    fish: 'fishes',
    species: 'species',
    series: 'series',
    aircraft: 'aircraft',
    criterion: 'criteria',
    phenomenon: 'phenomena',
    analysis: 'analyses',
    crisis: 'crises',
    thesis: 'theses',
    hypothesis: 'hypotheses',
    diagnosis: 'diagnoses',
    basis: 'bases',
    datum: 'data',
    medium: 'media',
    curriculum: 'curricula',
    memorandum: 'memoranda',
    index: 'indices indexes',
    appendix: 'appendices',
    matrix: 'matrices',
    vertex: 'vertices',
    life: 'lives',
    wife: 'wives',
    knife: 'knives',
    leaf: 'leaves',
    wolf: 'wolves',
    half: 'halves',
    shelf: 'shelves',
    thief: 'thieves',
    loaf: 'loaves',
    potato: 'potatoes',
    tomato: 'tomatoes',
    hero: 'heroes',
    echo: 'echoes',
    volcano: 'volcanoes volcanos',
};
const EN_REVERSE = {};
for (const [base, forms] of Object.entries(EN_IRREGULAR)) {
    for (const f of forms.split(' ')) {
        if (!(f in EN_REVERSE))
            EN_REVERSE[f] = base;
    }
}
function enSingleForms(w) {
    const forms = new Set([w]);
    const addIrregular = (base) => {
        forms.add(base);
        for (const f of (EN_IRREGULAR[base] || '').split(' '))
            if (f)
                forms.add(f);
    };
    if (EN_IRREGULAR[w])
        addIrregular(w);
    if (EN_REVERSE[w])
        addIrregular(EN_REVERSE[w]);
    const consY = /[^aeiou]y$/.test(w);
    // 複數 / 第三人稱單數
    forms.add(w + 's');
    forms.add(w + 'es');
    if (consY)
        forms.add(w.slice(0, -1) + 'ies');
    if (/fe$/.test(w))
        forms.add(w.slice(0, -2) + 'ves');
    if (/[^aeiou]f$/.test(w))
        forms.add(w.slice(0, -1) + 'ves');
    if (/is$/.test(w))
        forms.add(w.slice(0, -2) + 'es');
    if (/on$/.test(w))
        forms.add(w.slice(0, -2) + 'a');
    if (/um$/.test(w))
        forms.add(w.slice(0, -2) + 'a');
    if (/us$/.test(w))
        forms.add(w.slice(0, -2) + 'i');
    if (/(ix|ex)$/.test(w))
        forms.add(w.slice(0, -2) + 'ices');
    // 過去式 / 過去分詞
    if (/e$/.test(w))
        forms.add(w + 'd');
    else if (consY)
        forms.add(w.slice(0, -1) + 'ied');
    else
        forms.add(w + 'ed');
    if (/c$/.test(w))
        forms.add(w + 'ked');
    // -ing
    if (/ie$/.test(w))
        forms.add(w.slice(0, -2) + 'ying');
    if (/e$/.test(w) && !/(ee|ye|oe)$/.test(w))
        forms.add(w.slice(0, -1) + 'ing');
    forms.add(w + 'ing');
    if (/c$/.test(w))
        forms.add(w + 'king');
    // 雙寫尾子音（stop→stopped、plan→planned、admit→admitted）；多生成一個不存在的形也無妨，例句裡不會出現。
    if (/[^aeiou][aeiou][^aeiouwxy]$/.test(w)) {
        const d = w + w[w.length - 1];
        forms.add(d + 'ed');
        forms.add(d + 'ing');
        forms.add(d + 'er');
        forms.add(d + 'est');
    }
    // 比較級 / 最高級
    forms.add(w + 'er');
    forms.add(w + 'est');
    if (/e$/.test(w)) {
        forms.add(w + 'r');
        forms.add(w + 'st');
    }
    if (consY) {
        forms.add(w.slice(0, -1) + 'ier');
        forms.add(w.slice(0, -1) + 'iest');
    }
    // 副詞 / 名詞派生中仍含字頭者，整字挖掉比留下字尾乾淨
    forms.add(w + 'ly');
    if (consY)
        forms.add(w.slice(0, -1) + 'ily');
    if (/le$/.test(w))
        forms.add(w.slice(0, -1) + 'y');
    if (/ic$/.test(w))
        forms.add(w + 'ally');
    if (/e$/.test(w))
        forms.add(w.slice(0, -1) + 'ly');
    forms.add(w + 'ness');
    if (consY)
        forms.add(w.slice(0, -1) + 'iness');
    return forms;
}
function enForms(word) {
    const w = word.trim().toLowerCase().replace(/\s+/g, ' ');
    if (!w)
        return [];
    const forms = new Set([w]);
    const tokens = w.split(/[\s-]+/).filter(Boolean);
    if (tokens.length > 1) {
        // 片語：變化通常落在第一個字（動詞片語）或最後一個字（名詞片語複數），兩邊都生成。
        const rest = tokens.slice(1).join(' ');
        for (const f of enSingleForms(tokens[0]))
            forms.add(`${f} ${rest}`);
        const head = tokens.slice(0, -1).join(' ');
        for (const f of enSingleForms(tokens[tokens.length - 1]))
            forms.add(`${head} ${f}`);
        forms.add(tokens.join('-'));
    }
    else {
        for (const f of enSingleForms(w))
            forms.add(f);
    }
    return [...forms];
}
// ---------- 日文變化形 ----------
function jaIchidanForms(stem, out) {
    // stem = 去掉「る」的語幹（食べる→食べ）
    for (const suf of [
        'る', 'ます', 'ました', 'ません', 'ませんでした', 'て', 'た', 'ない', 'なかった',
        'なくて', 'なければ', 'たい', 'たくない', 'よう', 'れば', 'たら', 'ても',
        'られる', 'られます', 'られた', 'られて', 'られない', 'させる', 'させます',
        'させた', 'させて', 'させない', 'させられる', 'ろ', 'よ', 'なさい', 'ながら',
        'つつ', 'すぎる', 'やすい', 'にくい', '方', '始める', '終わる', '続ける',
        '出す', '合う', 'ず', 'まい', 'てから', 'たり',
    ]) {
        out.add(stem + suf);
    }
}
const JA_GODAN = {
    う: { a: 'わ', i: 'い', te: 'って', ta: 'った', e: 'え', o: 'お' },
    く: { a: 'か', i: 'き', te: 'いて', ta: 'いた', e: 'け', o: 'こ' },
    ぐ: { a: 'が', i: 'ぎ', te: 'いで', ta: 'いだ', e: 'げ', o: 'ご' },
    す: { a: 'さ', i: 'し', te: 'して', ta: 'した', e: 'せ', o: 'そ' },
    つ: { a: 'た', i: 'ち', te: 'って', ta: 'った', e: 'て', o: 'と' },
    ぬ: { a: 'な', i: 'に', te: 'んで', ta: 'んだ', e: 'ね', o: 'の' },
    ぶ: { a: 'ば', i: 'び', te: 'んで', ta: 'んだ', e: 'べ', o: 'ぼ' },
    む: { a: 'ま', i: 'み', te: 'んで', ta: 'んだ', e: 'め', o: 'も' },
    る: { a: 'ら', i: 'り', te: 'って', ta: 'った', e: 'れ', o: 'ろ' },
};
function jaGodanForms(word, out) {
    const last = word[word.length - 1];
    const row = JA_GODAN[last];
    if (!row)
        return;
    const stem = word.slice(0, -1);
    for (const suf of ['ない', 'なかった', 'なくて', 'なければ', 'れる', 'れます', 'れた', 'れて', 'れない',
        'せる', 'せます', 'せた', 'せて', 'せない', 'せられる', 'ず']) {
        out.add(stem + row.a + suf);
    }
    for (const suf of ['ます', 'ました', 'ません', 'ませんでした', 'たい', 'たくない', 'ながら', 'つつ',
        'なさい', 'すぎる', 'やすい', 'にくい', '方', '始める', '終わる', '続ける', '出す', '合う']) {
        out.add(stem + row.i + suf);
    }
    out.add(stem + row.te);
    out.add(stem + row.te + 'も');
    out.add(stem + row.te + 'から');
    out.add(stem + row.ta);
    out.add(stem + row.ta + 'ら');
    out.add(stem + row.ta + 'り');
    // 可能形與命令形
    for (const suf of ['る', 'ます', 'ました', 'ません', 'た', 'て', 'ない', 'なかった', 'ば']) {
        out.add(stem + row.e + suf);
    }
    out.add(stem + row.e);
    out.add(stem + row.o + 'う');
    out.add(stem + row.o + 'うか');
    // 行く例外：行って/行った
    if (word.endsWith('行く') || word.endsWith('いく')) {
        const pre = word.slice(0, -2);
        const kanji = word.endsWith('行く');
        out.add(pre + (kanji ? '行って' : 'いって'));
        out.add(pre + (kanji ? '行った' : 'いった'));
        out.add(pre + (kanji ? '行ったら' : 'いったら'));
        out.add(pre + (kanji ? '行っても' : 'いっても'));
    }
}
function jaSuruForms(word, out) {
    const stem = word.slice(0, -2); // 決定する→決定、する→''
    const base = stem;
    for (const suf of [
        'する', 'します', 'しました', 'しません', 'しませんでした', 'した', 'して',
        'しない', 'しなかった', 'しなくて', 'したい', 'したくない', 'しよう', 'しろ',
        'すれば', 'したら', 'しても', 'しながら', 'しつつ', 'しなさい', 'しやすい',
        'しにくい', 'しすぎる', 'できる', 'できない', 'できた', 'できて', 'できます',
        'される', 'されます', 'された', 'されて', 'されない', 'させる', 'させます',
        'させた', 'させて', 'させない', 'させられる', 'せず', 'し方', 'し始める',
        'し終わる', 'し続ける', 'し出す', 'し合う', 'してから', 'したり',
    ]) {
        out.add(base + suf);
    }
    if (stem.length >= 1)
        out.add(stem + 'し'); // 連用形：決定し、勉強し
    if (stem.length >= 2)
        out.add(stem); // サ変名詞本身：決定が…
}
function jaKuruForms(word, out) {
    const pre = word.slice(0, -2); // 来る/くる→''、持って来る→持って
    for (const suf of [
        '来る', '来ます', '来ました', '来ません', '来た', '来て', '来ない', '来なかった',
        '来たい', '来よう', '来れば', '来たら', '来ても', '来られる', '来させる', '来い',
        '来ず', '来ながら', '来てから', '来たり',
        'くる', 'きます', 'きました', 'きません', 'きた', 'きて', 'こない', 'こなかった',
        'きたい', 'こよう', 'くれば', 'きたら', 'きても', 'こられる', 'こさせる', 'こい',
        'こず', 'きながら', 'きてから', 'きたり',
    ]) {
        out.add(pre + suf);
    }
}
function jaIAdjectiveForms(word, out) {
    if (word === 'いい' || word === 'よい') {
        for (const f of ['いい', 'よい', 'よく', 'よかった', 'よくない', 'よくなかった', 'よくて',
            'よければ', 'よさ', 'よすぎる', 'いく', 'いかった'])
            out.add(f);
        return;
    }
    if (!word.endsWith('い') || word.length < 2)
        return;
    const stem = word.slice(0, -1);
    for (const suf of ['い', 'く', 'かった', 'くない', 'くなかった', 'くて', 'ければ',
        'さ', 'そう', 'すぎる', 'がる', 'がった', 'がって', 'がらない', 'な']) {
        out.add(stem + suf);
    }
}
function jaNaAdjectiveForms(word, out) {
    const stem = word.endsWith('な') ? word.slice(0, -1) : word;
    if (!stem)
        return;
    out.add(stem);
    for (const suf of ['な', 'に', 'だ', 'だった', 'で', 'ではない', 'じゃない', 'なら',
        'さ', 'すぎる', 'そう']) {
        out.add(stem + suf);
    }
}
// 連用形名詞（終わり/楽しみ/働き…）例句可能用動詞形，一併生成對應五段動詞的活用。
const JA_RENYO_TO_DICT = {
    り: 'る', み: 'む', き: 'く', ぎ: 'ぐ', し: 'す', ち: 'つ', び: 'ぶ', に: 'ぬ', い: 'う',
};
function jaFormsForBase(base, pos, out) {
    if (!base)
        return;
    out.add(base);
    if (base.endsWith('する'))
        jaSuruForms(base, out);
    else if (base.endsWith('来る') || base.endsWith('くる'))
        jaKuruForms(base, out);
    else if (base.endsWith('る') && base.length >= 2) {
        // 一段/五段不確定（帰る vs 見る），兩套都生成，多出來的形例句裡不會出現。
        jaIchidanForms(base.slice(0, -1), out);
        jaGodanForms(base, out);
    }
    else if (JA_GODAN[base[base.length - 1]]) {
        jaGodanForms(base, out);
    }
    jaIAdjectiveForms(base, out);
    if (/な形容/.test(pos) || (posCategory(pos) === 'adj' && !base.endsWith('い'))) {
        jaNaAdjectiveForms(base, out);
    }
    else if (base.endsWith('な') && posCategory(pos) === 'adj') {
        jaNaAdjectiveForms(base, out);
    }
    const renyo = JA_RENYO_TO_DICT[base[base.length - 1]];
    if (renyo && base.length >= 2 && posCategory(pos) === 'noun') {
        jaGodanForms(base.slice(0, -1) + renyo, out);
    }
}
function jaForms(word, reading, pos) {
    const out = new Set();
    const clean = (s) => String(s || '').replace(/[〜~・\s]/g, '').split(/[／/]/)[0];
    const w = clean(word);
    jaFormsForBase(w, pos, out);
    const r = clean(reading);
    // 讀音形式也挖（例句用假名寫時）；單一假名的讀音太泛（木=き），跳過以免挖爛題幹。
    if (r && r !== w && /[぀-ヿ一-鿿]/.test(r) && !(r.length === 1 && /[぀-ヿ]/.test(r))) {
        jaFormsForBase(r, pos, out);
    }
    // 過濾太短的生成形（單一假名如「し」「て」），但字頭本身保留。
    return [...out].filter((f) => f === w || f === r || f.length >= 2);
}
// ---------- 西文變化形 ----------
// 常見不規則動詞：原形 -> 其他形。規則形另外自動生成，兩邊取聯集。
const ES_IRREGULAR = {
    ser: 'soy eres es somos sois son era eras éramos erais eran fui fuiste fue fuimos fuisteis fueron seré serás será seremos seréis serán sería serías seríamos seríais serían sea seas seamos seáis sean fuera fueras fuéramos fuerais fueran fuese fueses fuésemos fueseis fuesen siendo sido sé',
    ir: 'voy vas va vamos vais van iba ibas íbamos ibais iban fui fuiste fue fuimos fuisteis fueron iré irás irá iremos iréis irán iría irías iríamos iríais irían vaya vayas vayamos vayáis vayan fuera fueras fuéramos fuerais fueran fuese fueses fuésemos fueseis fuesen yendo ido ve id',
    estar: 'estoy estás está estamos estáis están estaba estabas estábamos estabais estaban estuve estuviste estuvo estuvimos estuvisteis estuvieron estaré estarás estará estaremos estaréis estarán estaría estarías estaríamos estaríais estarían esté estés estemos estéis estén estuviera estuvieras estuviéramos estuvierais estuvieran estando estado está',
    tener: 'tengo tienes tiene tenemos tenéis tienen tenía tenías teníamos teníais tenían tuve tuviste tuvo tuvimos tuvisteis tuvieron tendré tendrás tendrá tendremos tendréis tendrán tendría tendrías tendríamos tendríais tendrían tenga tengas tengamos tengáis tengan tuviera tuvieras tuviéramos tuvierais tuvieran teniendo tenido ten',
    obtener: 'obtengo obtienes obtiene obtenemos obtenéis obtienen obtenía obtenías obteníamos obteníais obtenían obtuve obtuviste obtuvo obtuvimos obtuvisteis obtuvieron obtendré obtendrás obtendrá obtendremos obtendréis obtendrán obtendría obtendrías obtendríamos obtendríais obtendrían obtenga obtengas obtengamos obtengáis obtengan obtuviera obtuvieras obtuviéramos obtuvierais obtuvieran obteniendo obtenido obtén',
    conseguir: 'consigo consigues consigue conseguimos conseguís consiguen conseguía conseguías conseguíamos conseguíais conseguían conseguí conseguiste consiguió conseguimos conseguisteis consiguieron conseguiré conseguirás conseguirá conseguiremos conseguiréis conseguirán conseguiría conseguirías conseguiríamos conseguiríais conseguirían consiga consigas consigamos consigáis consigan consiguiera consiguieras consiguiéramos consiguierais consiguieran consiguiendo conseguido consigue',
    hacer: 'hago haces hace hacemos hacéis hacen hacía hacías hacíamos hacíais hacían hice hiciste hizo hicimos hicisteis hicieron haré harás hará haremos haréis harán haría harías haríamos haríais harían haga hagas hagamos hagáis hagan hiciera hicieras hiciéramos hicierais hicieran haciendo hecho hecha hechos hechas haz',
    decir: 'digo dices dice decimos decís dicen decía decías decíamos decíais decían dije dijiste dijo dijimos dijisteis dijeron diré dirás dirá diremos diréis dirán diría dirías diríamos diríais dirían diga digas digamos digáis digan dijera dijeras dijéramos dijerais dijeran diciendo dicho dicha dichos dichas di',
    poder: 'puedo puedes puede podemos podéis pueden podía podías podíamos podíais podían pude pudiste pudo pudimos pudisteis pudieron podré podrás podrá podremos podréis podrán podría podrías podríamos podríais podrían pueda puedas podamos podáis puedan pudiera pudieras pudiéramos pudierais pudieran pudiendo podido',
    querer: 'quiero quieres quiere queremos queréis quieren quería querías queríamos queríais querían quise quisiste quiso quisimos quisisteis quisieron querré querrás querrá querremos querréis querrán querría querrías querríamos querríais querrían quiera quieras queramos queráis quieran quisiera quisieras quisiéramos quisierais quisieran queriendo querido',
    saber: 'sé sabes sabe sabemos sabéis saben sabía sabías sabíamos sabíais sabían supe supiste supo supimos supisteis supieron sabré sabrás sabrá sabremos sabréis sabrán sabría sabrías sabríamos sabríais sabrían sepa sepas sepamos sepáis sepan supiera supieras supiéramos supierais supieran sabiendo sabido',
    poner: 'pongo pones pone ponemos ponéis ponen ponía ponías poníamos poníais ponían puse pusiste puso pusimos pusisteis pusieron pondré pondrás pondrá pondremos pondréis pondrán pondría pondrías pondríamos pondríais pondrían ponga pongas pongamos pongáis pongan pusiera pusieras pusiéramos pusierais pusieran poniendo puesto puesta puestos puestas pon',
    salir: 'salgo sales sale salimos salís salen salía salías salíamos salíais salían salí saliste salió salimos salisteis salieron saldré saldrás saldrá saldremos saldréis saldrán saldría saldrías saldríamos saldríais saldrían salga salgas salgamos salgáis salgan saliera salieras saliéramos salierais salieran saliendo salido sal',
    venir: 'vengo vienes viene venimos venís vienen venía venías veníamos veníais venían vine viniste vino vinimos vinisteis vinieron vendré vendrás vendrá vendremos vendréis vendrán vendría vendrías vendríamos vendríais vendrían venga vengas vengamos vengáis vengan viniera vinieras viniéramos vinierais vinieran viniendo venido ven',
    ver: 'veo ves ve vemos veis ven veía veías veíamos veíais veían vi viste vio vimos visteis vieron veré verás verá veremos veréis verán vería verías veríamos veríais verían vea veas veamos veáis vean viera vieras viéramos vierais vieran viendo visto vista vistos vistas ve',
    dar: 'doy das da damos dais dan daba dabas dábamos dabais daban di diste dio dimos disteis dieron daré darás dará daremos daréis darán daría darías daríamos daríais darían dé des demos deis den diera dieras diéramos dierais dieran dando dado da',
    traer: 'traigo traes trae traemos traéis traen traía traías traíamos traíais traían traje trajiste trajo trajimos trajisteis trajeron traeré traerás traerá traeremos traeréis traerán traería traerías traeríamos traeríais traerían traiga traigas traigamos traigáis traigan trajera trajeras trajéramos trajerais trajeran trayendo traído',
    caer: 'caigo caes cae caemos caéis caen caía caías caíamos caíais caían caí caíste cayó caímos caísteis cayeron caeré caerás caerá caeremos caeréis caerán caería caerías caeríamos caeríais caerían caiga caigas caigamos caigáis caigan cayera cayeras cayéramos cayerais cayeran cayendo caído',
    'oír': 'oigo oyes oye oímos oís oyen oía oías oíamos oíais oían oí oíste oyó oímos oísteis oyeron oiré oirás oirá oiremos oiréis oirán oiría oirías oiríamos oiríais oirían oiga oigas oigamos oigáis oigan oyera oyeras oyéramos oyerais oyeran oyendo oído oye',
    haber: 'he has ha hemos habéis han había habías habíamos habíais habían hube hubiste hubo hubimos hubisteis hubieron habré habrás habrá habremos habréis habrán habría habrías habríamos habríais habrían haya hayas hayamos hayáis hayan hubiera hubieras hubiéramos hubierais hubieran habiendo habido hay',
    conocer: 'conozco conoces conoce conocemos conocéis conocen conocía conocí conociste conoció conocimos conocisteis conocieron conoceré conocerás conocerá conoceremos conoceréis conocerán conocería conocerías conoceríamos conoceríais conocerían conozca conozcas conozcamos conozcáis conozcan conociera conocieras conociéramos conocierais conocieran conociendo conocido',
    seguir: 'sigo sigues sigue seguimos seguís siguen seguía seguías seguíamos seguíais seguían seguí seguiste siguió seguimos seguisteis siguieron seguiré seguirás seguirá seguiremos seguiréis seguirán seguiría seguirías seguiríamos seguiríais seguirían siga sigas sigamos sigáis sigan siguiera siguieras siguiéramos siguierais siguieran siguiendo seguido sigue',
    dormir: 'duermo duermes duerme dormimos dormís duermen dormía dormías dormíamos dormíais dormían dormí dormiste durmió dormimos dormisteis durmieron dormiré dormirás dormirá dormiremos dormiréis dormirán dormiría dormirías dormiríamos dormiríais dormirían duerma duermas durmamos durmáis duerman durmiera durmieras durmiéramos durmierais durmieran durmiendo dormido duerme',
    pedir: 'pido pides pide pedimos pedís piden pedía pedías pedíamos pedíais pedían pedí pediste pidió pedimos pedisteis pidieron pediré pedirás pedirá pediremos pediréis pedirán pediría pedirías pediríamos pediríais pedirían pida pidas pidamos pidáis pidan pidiera pidieras pidiéramos pidierais pidieran pidiendo pedido pide',
    empezar: 'empiezo empiezas empieza empezamos empezáis empiezan empezaba empezabas empezábamos empezabais empezaban empecé empezaste empezó empezamos empezasteis empezaron empezaré empezarás empezará empezaremos empezaréis empezarán empezaría empezarías empezaríamos empezaríais empezarían empiece empieces empecemos empecéis empiecen empezara empezaras empezáramos empezarais empezaran empezando empezado empieza',
    comenzar: 'comienzo comienzas comienza comenzamos comenzáis comienzan comenzaba comenzabas comenzábamos comenzabais comenzaban comencé comenzaste comenzó comenzamos comenzasteis comenzaron comenzaré comenzarás comenzará comenzaremos comenzaréis comenzarán comenzaría comenzarías comenzaríamos comenzaríais comenzarían comience comiences comencemos comencéis comiencen comenzara comenzaras comenzáramos comenzarais comenzaran comenzando comenzado comienza',
    jugar: 'juego juegas juega jugamos jugáis juegan jugaba jugabas jugábamos jugabais jugaban jugué jugaste jugó jugamos jugasteis jugaron jugaré jugarás jugará jugaremos jugaréis jugarán jugaría jugarías jugaríamos jugaríais jugarían juegue juegues juguemos juguéis jueguen jugara jugaras jugáramos jugarais jugaran jugando jugado juega',
    pensar: 'pienso piensas piensa pensamos pensáis piensan pensaba pensabas pensábamos pensabais pensaban pensé pensaste pensó pensamos pensasteis pensaron pensaré pensarás pensará pensaremos pensaréis pensarán pensaría pensarías pensaríamos pensaríais pensarían piense pienses pensemos penséis piensen pensara pensaras pensáramos pensarais pensaran pensando pensado piensa',
    encontrar: 'encuentro encuentras encuentra encontramos encontráis encuentran encontraba encontrabas encontrábamos encontrabais encontraban encontré encontraste encontró encontramos encontrasteis encontraron encontraré encontrarás encontrará encontraremos encontraréis encontrarán encontraría encontrarías encontraríamos encontraríais encontrarían encuentre encuentres encontremos encontréis encuentren encontrara encontraras encontráramos encontrarais encontraran encontrando encontrado encuentra',
    volver: 'vuelvo vuelves vuelve volvemos volvéis vuelven volvía volvías volvíamos volvíais volvían volví volviste volvió volvimos volvisteis volvieron volveré volverás volverá volveremos volveréis volverán volvería volverías volveríamos volveríais volverían vuelva vuelvas volvamos volváis vuelvan volviera volvieras volviéramos volvierais volvieran volviendo vuelto vuelta vueltos vueltas vuelve',
    leer: 'leo lees lee leemos leéis leen leía leías leíamos leíais leían leí leíste leyó leímos leísteis leyeron leeré leerás leerá leeremos leeréis leerán leería leerías leeríamos leeríais leerían lea leas leamos leáis lean leyera leyeras leyéramos leyerais leyeran leyendo leído lee',
    elegir: 'elijo eliges elige elegimos elegís eligen elegía elegías elegíamos elegíais elegían elegí elegiste eligió elegimos elegisteis eligieron elegiré elegirás elegirá elegiremos elegiréis elegirán elegiría elegirías elegiríamos elegiríais elegirían elija elijas elijamos elijáis elijan eligiera eligieras eligiéramos eligierais eligieran eligiendo elegido elige',
    producir: 'produzco produces produce producimos producís producen producía producías producíamos producíais producían produje produjiste produjo produjimos produjisteis produjeron produciré producirás producirá produciremos produciréis producirán produciría producirías produciríamos produciríais producirían produzca produzcas produzcamos produzcáis produzcan produjera produjeras produjéramos produjerais produjeran produciendo producido',
    conducir: 'conduzco conduces conduce conducimos conducís conducen conducía conducías conducíamos conducíais conducían conduje condujiste condujo condujimos condujisteis condujeron conduciré conducirás conducirá conduciremos conduciréis conducirán conduciría conducirías conduciríamos conduciríais conducirían conduzca conduzcas conduzcamos conduzcáis conduzcan condujera condujeras condujéramos condujerais condujeran conduciendo conducido',
    traducir: 'traduzco traduces traduce traducimos traducís traducen traducía traducías traducíamos traducíais traducían traduje tradujiste tradujo tradujimos tradujisteis tradujeron traduciré traducirás traducirá traduciremos traduciréis traducirán traduciría traducirías traduciríamos traduciríais traducirían traduzca traduzcas traduzcamos traduzcáis traduzcan tradujera tradujeras tradujéramos tradujerais tradujeran traduciendo traducido',
    andar: 'anduve anduviste anduvo anduvimos anduvisteis anduvieron anduviera anduvieras anduviéramos anduvierais anduvieran',
    caber: 'quepo cabes cabe cabemos cabéis caben cabía cabías cabíamos cabíais cabían cupe cupiste cupo cupimos cupisteis cupieron cabré cabrás cabrá cabremos cabréis cabrán cabría cabrías cabríamos cabríais cabrían quepa quepas quepamos quepáis quepan cupiera cupieras cupiéramos cupierais cupieran cabiendo cabido',
    valer: 'valgo vales vale valemos valéis valen valía valías valíamos valíais valían valí valiste valió valimos valisteis valieron valdré valdrás valdrá valdremos valdréis valdrán valdría valdrías valdríamos valdríais valdrían valga valgas valgamos valgáis valgan valiera valieras valiéramos valierais valieran valiendo valido',
    abrir: 'abierto abierta abiertos abiertas',
    escribir: 'escrito escrita escritos escritas',
    morir: 'muero mueres muere morimos morís mueren moría morías moríamos moríais morían morí moriste murió morimos moristeis murieron moriré morirás morirá moriremos moriréis morirán moriría morirías moriríamos moriríais morirían muera mueras muramos muráis mueran muriera murieras muriéramos murierais murieran muriendo muerto muerta muertos muertas muere',
    romper: 'roto rota rotos rotas',
    resolver: 'resuelvo resuelves resuelve resolvemos resolvéis resuelven resolvía resolvías resolvíamos resolvíais resolvían resolví resolviste resolvió resolvimos resolvisteis resolvieron resolveré resolverás resolverá resolveremos resolveréis resolverán resolvería resolverías resolveríamos resolveríais resolverían resuelva resuelvas resolvamos resolváis resuelvan resolviera resolvieras resolviéramos resolvierais resolvieran resolviendo resuelto resuelta resueltos resueltas resuelve',
    cubrir: 'cubierto cubierta cubiertos cubiertas',
    descubrir: 'descubierto descubierta descubiertos descubiertas',
    satisfacer: 'satisfago satisfaces satisface satisfacemos satisfacéis satisfacen satisfacía satisfacías satisfacíamos satisfacíais satisfacían satisfice satisficiste satisfizo satisficimos satisficisteis satisficieron satisfaré satisfarás satisfará satisfaremos satisfaréis satisfarán satisfaría satisfarías satisfaríamos satisfaríais satisfarían satisfaga satisfagas satisfagamos satisfagáis satisfagan satisficiera satisficieras satisficiéramos satisficierais satisficieran satisfaciendo satisfecho satisfecha satisfechos satisfechas satisfaz',
    imprimir: 'impreso impresa impresos impresas',
    'freír': 'frío fríes fríe freímos freís fríen freía freías freíamos freíais freían freí freíste frió freímos freísteis frieron freiré freirás freirá freiremos freiréis freirán freiría freirías freiríamos freiríais freirían fría frías friamos friáis frían friera frieras friéramos frierais frieran friendo frito frita fritos fritas fríe',
    'reír': 'río ríes ríe reímos reís ríen reía reías reíamos reíais reían reí reíste rio reímos reísteis rieron reiré reirás reirá reiremos reiréis reirán reiría reirías reiríamos reiríais reirían ría rías riamos riáis rían riera rieras riéramos rierais rieran riendo reído ríe',
    huir: 'huyo huyes huye huimos huís huyen huía huías huíamos huíais huían huí huiste huyó huimos huisteis huyeron huiré huirás huirá huiremos huiréis huirán huiría huirías huiríamos huiríais huirían huya huyas huyamos huyáis huyan huyera huyeras huyéramos huyerais huyeran huyendo huido huye',
    construir: 'construyo construyes construye construimos construís construyen construía construías construíamos construíais construían construí construiste construyó construimos construisteis construyeron construiré construirás construirá construiremos construiréis construirán construiría construirías construiríamos construiríais construirían construya construyas construyamos construyáis construyan construyera construyeras construyéramos construyerais construyeran construyendo construido construye',
};
const ES_REVERSE = {};
for (const [base, forms] of Object.entries(ES_IRREGULAR)) {
    for (const f of forms.split(' ')) {
        if (!(f in ES_REVERSE))
            ES_REVERSE[f] = base;
    }
}
// 前綴複合動詞套用本動詞的不規則形：mantener=man+tener、suponer=su+poner、
// obtener=ob+tener、conseguir=con+seguir、predecir=pre+decir…
const ES_COMPOUND_BASES = ['tener', 'poner', 'venir', 'hacer', 'decir', 'salir', 'traer', 'seguir', 'ver', 'dar'];
const ES_PRESENT = {
    ar: ['o', 'as', 'a', 'amos', 'áis', 'an'],
    er: ['o', 'es', 'e', 'emos', 'éis', 'en'],
    ir: ['o', 'es', 'e', 'imos', 'ís', 'en'],
};
const ES_PRETERITE = {
    ar: ['é', 'aste', 'ó', 'amos', 'asteis', 'aron'],
    er: ['í', 'iste', 'ió', 'imos', 'isteis', 'ieron'],
    ir: ['í', 'iste', 'ió', 'imos', 'isteis', 'ieron'],
};
const ES_IMPERFECT = {
    ar: ['aba', 'abas', 'aba', 'ábamos', 'abais', 'aban'],
    er: ['ía', 'ías', 'ía', 'íamos', 'íais', 'ían'],
    ir: ['ía', 'ías', 'ía', 'íamos', 'íais', 'ían'],
};
const ES_SUBJUNCTIVE = {
    ar: ['e', 'es', 'e', 'emos', 'éis', 'en'],
    er: ['a', 'as', 'a', 'amos', 'áis', 'an'],
    ir: ['a', 'as', 'a', 'amos', 'áis', 'an'],
};
const ES_FUTURE = ['é', 'ás', 'á', 'emos', 'éis', 'án'];
const ES_CONDITIONAL = ['ía', 'ías', 'ía', 'íamos', 'íais', 'ían'];
const ES_SUBJ_PAST_AR = ['ara', 'aras', 'ara', 'áramos', 'arais', 'aran', 'ase', 'ases', 'ase', 'ásemos', 'aseis', 'asen'];
const ES_SUBJ_PAST_ERIR = ['iera', 'ieras', 'iera', 'iéramos', 'ierais', 'ieran', 'iese', 'ieses', 'iese', 'iésemos', 'ieseis', 'iesen'];
// 語幹母音變化：e→ie、o→ue、u→ue（現在式）、e→i、o→u（-ir 過去式/進行式）。
// 通用到所有動詞，多生成不存在的形無妨（例句裡不會出現），正確的那個會被挖到。
function esStemVariants(stem) {
    const variants = new Set([stem]);
    const lastVowel = (vowels) => {
        for (let i = stem.length - 1; i >= 0; i--) {
            if (vowels.includes(stem[i]))
                return i;
        }
        return -1;
    };
    let i = lastVowel('e');
    if (i >= 0) {
        variants.add(stem.slice(0, i) + 'ie' + stem.slice(i + 1));
        variants.add(stem.slice(0, i) + 'i' + stem.slice(i + 1));
    }
    i = lastVowel('o');
    if (i >= 0) {
        variants.add(stem.slice(0, i) + 'ue' + stem.slice(i + 1));
        variants.add(stem.slice(0, i) + 'u' + stem.slice(i + 1));
    }
    i = lastVowel('u');
    if (i >= 0)
        variants.add(stem.slice(0, i) + 'ue' + stem.slice(i + 1));
    return [...variants];
}
// 拼字變化：-car→qu、-gar→gu、-zar→c（e 前）；-ger/-gir→j、-guir→g、
// -cer/-cir→zc/z、-quir→c（o/a 前）。
function esJoin(stem, ending, verbEnding) {
    let s = stem;
    const first = ending[0];
    if (first === 'e' || first === 'é') {
        if (s.endsWith('c'))
            s = s.slice(0, -1) + 'qu';
        else if (s.endsWith('z'))
            s = s.slice(0, -1) + 'c';
        else if (s.endsWith('g') && !s.endsWith('gu'))
            s = s + 'u';
    }
    else if ((first === 'o' || first === 'a' || first === 'á') && verbEnding !== 'ar') {
        if (s.endsWith('gu'))
            s = s.slice(0, -1);
        else if (s.endsWith('g'))
            s = s.slice(0, -1) + 'j';
        else if (/[aeiouáéíóú]c$/.test(s))
            s = s.slice(0, -1) + 'zc';
        else if (/[^aeiouáéíóú]c$/.test(s))
            s = s.slice(0, -1) + 'z';
        else if (s.endsWith('qu'))
            s = s.slice(0, -2) + 'c';
    }
    return s + ending;
}
function esVerbForms(inf, out) {
    out.add(inf);
    const addIrregular = (base, prefix = '') => {
        for (const f of (ES_IRREGULAR[base] || '').split(' '))
            if (f)
                out.add(prefix + f);
    };
    if (ES_IRREGULAR[inf])
        addIrregular(inf);
    if (ES_REVERSE[inf])
        addIrregular(ES_REVERSE[inf]);
    for (const base of ES_COMPOUND_BASES) {
        if (inf.length > base.length && inf.endsWith(base)) {
            addIrregular(base, inf.slice(0, -base.length));
        }
    }
    const m = inf.match(/^(.*)(ar|er|ir)$/);
    if (!m)
        return;
    const stem = m[1];
    const ending = m[2];
    // ser/ir/dar/ver 語幹太短，規則生成會生出 se/e 這種常用字，靠不規則表即可。
    if (stem.length < 2)
        return;
    const stems = esStemVariants(stem);
    const addWith = (stemList, endings) => {
        for (const s of stemList) {
            for (const e of endings)
                out.add(esJoin(s, e, ending));
        }
    };
    addWith(stems, ES_PRESENT[ending]);
    addWith(stems, ES_PRETERITE[ending]);
    addWith([stem], ES_IMPERFECT[ending]);
    addWith(stems, ES_SUBJUNCTIVE[ending]);
    addWith([stem], ending === 'ar' ? ES_SUBJ_PAST_AR : ES_SUBJ_PAST_ERIR);
    for (const e of ES_FUTURE)
        out.add(inf + e);
    for (const e of ES_CONDITIONAL)
        out.add(inf + e);
    // 命令式 tú / vosotros
    addWith(stems, [ending === 'ar' ? 'a' : 'e']);
    out.add(stem + (ending === 'ar' ? 'ad' : ending === 'er' ? 'ed' : 'id'));
    // 進行式 / 過去分詞（含性數變化）
    const gerund = stem + (ending === 'ar' ? 'ando' : 'iendo');
    out.add(gerund);
    for (const s of stems)
        out.add(esJoin(s, ending === 'ar' ? 'ando' : 'iendo', ending));
    const participleStem = stem + (ending === 'ar' ? 'ad' : 'id');
    for (const suf of ['o', 'a', 'os', 'as'])
        out.add(participleStem + suf);
    // -uir（construir→construyo/construyó/construyendo）、母音語幹（leer→leyó/leyendo、caer、oír）
    if (/[aeiouáéíóú]$/.test(stem) && !stem.endsWith('gu') && !stem.endsWith('qu')) {
        for (const suf of ['yo', 'yes', 'ye', 'yen', 'ya', 'yas', 'yamos', 'yáis', 'yan',
            'yó', 'yeron', 'yera', 'yeras', 'yéramos', 'yerais', 'yeran', 'yendo']) {
            out.add(stem + suf);
        }
        for (const suf of ['ído', 'ída', 'ídos', 'ídas'])
            out.add(stem + suf);
    }
    // -ñir/-llir 進行式與過去式掉 i：tañendo、bulló
    if (/(ñ|ll)$/.test(stem)) {
        out.add(stem + 'endo');
        out.add(stem + 'ó');
        out.add(stem + 'eron');
    }
    // -iar/-uar 重音移動：enviar→envío、continuar→continúo（多生成無妨）
    if (/(iar|uar)$/.test(inf)) {
        const accStem = stem.replace(/([iu])$/, (v) => (v === 'i' ? 'í' : 'ú'));
        addWith([accStem], ES_PRESENT[ending]);
        addWith([accStem], ES_SUBJUNCTIVE[ending]);
    }
    // 原形/進行式 + 受詞代名詞：hacerlo、diciéndolo、levantarse、levantándose…
    const pronouns = ['me', 'te', 'se', 'nos', 'os', 'lo', 'la', 'los', 'las', 'le', 'les'];
    for (const p of pronouns) {
        out.add(inf + p);
        out.add(gerund.replace(/ando$/, 'ándo') + p);
        out.add(gerund.replace(/iendo$/, 'iéndo') + p);
    }
    // 反身命令式：levántate、levántese、levantaos（近似生成，重音版與無重音版都加）
    const impStem = stems[stems.length - 1];
    for (const suf of ending === 'ar' ? ['ate', 'ese', 'aos'] : ['ete', 'ese', 'eos']) {
        out.add(impStem + suf);
        out.add(stem + suf);
    }
}
const ES_ACCENTED = { a: 'á', e: 'é', i: 'í', o: 'ó', u: 'ú' };
const ES_UNACCENTED = { á: 'a', é: 'e', í: 'i', ó: 'o', ú: 'u' };
function esStripAccents(s) {
    return s.replace(/[áéíóú]/g, (c) => ES_UNACCENTED[c]);
}
function esNounAdjForms(w, out) {
    out.add(w);
    // 性別與複數：o↔a、子音+es、z→ces、重音增減（canción→canciones、examen→exámenes）
    if (w.endsWith('o')) {
        out.add(w.slice(0, -1) + 'a');
        out.add(w + 's');
        out.add(w.slice(0, -1) + 'as');
    }
    else if (w.endsWith('a')) {
        out.add(w + 's');
        out.add(w.slice(0, -1) + 'o');
        out.add(w.slice(0, -1) + 'os');
    }
    else if (w.endsWith('e')) {
        out.add(w + 's');
        out.add(w + 'es');
        out.add(w.slice(0, -1) + 'a');
        out.add(w.slice(0, -1) + 'as');
    }
    else if (/(í|ú)$/.test(w)) {
        out.add(w + 'es');
        out.add(w + 's');
    }
    else if (/[^aeiouáéíóú]$/.test(w)) {
        out.add(w + 'es');
        out.add(w + 'a');
        out.add(w + 'as');
        if (w.endsWith('z'))
            out.add(w.slice(0, -1) + 'ces');
        const bare = esStripAccents(w);
        if (bare !== w)
            out.add(bare + 'es');
        if (/(n|s)$/.test(w) && bare === w) {
            // 複數可能新增重音：joven→jóvenes、imagen→imágenes；每個母音都試，錯的形不會出現。
            for (let i = 0; i < w.length; i++) {
                if (ES_ACCENTED[w[i]])
                    out.add(w.slice(0, i) + ES_ACCENTED[w[i]] + w.slice(i + 1) + 'es');
            }
        }
    }
    // 形容詞副詞形：rápido→rápidamente、fácil→fácilmente
    out.add(w + 'mente');
    if (w.endsWith('o'))
        out.add(w.slice(0, -1) + 'amente');
}
function esForms(word, pos) {
    const out = new Set();
    let w = word.trim().toLowerCase().replace(/\s+/g, ' ');
    if (!w)
        return [];
    out.add(w);
    // 字頭若帶冠詞（la casa），去掉冠詞生成本體變化形；冠詞在挖空時連同處理。
    w = w.replace(/^(el|la|los|las|un|una|unos|unas)\s+/, '');
    out.add(w);
    const cat = posCategory(pos);
    const reflexive = /(arse|erse|irse)$/.test(w);
    const inf = reflexive ? w.slice(0, -2) : w;
    const looksVerb = /(ar|er|ir)$/.test(inf);
    if (cat === 'verb' || (cat === '' && looksVerb)) {
        esVerbForms(inf, out);
        if (reflexive)
            out.add(w);
    }
    else {
        esNounAdjForms(w, out);
        // 詞性不明但像動詞原形時也補動詞形（名詞 lugar/mujer 多生成的形不會出現在例句）
        if (cat === '' && looksVerb)
            esVerbForms(inf, out);
    }
    return [...out];
}
// ---------- 變化形快取與挖空 ----------
const formsCache = new Map();
function formsFor(lang, item) {
    const word = String(item?.word || '');
    const reading = String(item?.reading || '');
    const pos = String(item?.pos || '');
    const cacheKey = `${lang}|${word}|${reading}|${pos}`;
    let forms = formsCache.get(cacheKey);
    if (!forms) {
        if (lang === 'ja')
            forms = jaForms(word, reading, pos);
        else if (lang === 'en')
            forms = enForms(word);
        else
            forms = esForms(word, pos);
        // 長形優先挖，避免先挖掉短形留下字尾（decided 先於 decide、決めました 先於 決めた）。
        forms = [...new Set(forms.filter(Boolean))].sort((a, b) => b.length - a.length);
        formsCache.set(cacheKey, forms);
    }
    return forms;
}
// 英/西以詞界比對（不挖其他單字的一部分），片語的空白/連字號與撇號寫法互通。
function latinFormRegex(form) {
    // 先切出空白/連字號/撇號再逐段 escape，避免 escape 後的 \- 被誤換成字元類別而產生非法 regex。
    const body = form.toLowerCase()
        .split(/(\s+|-+|['’])/)
        .map((part) => {
        if (/^\s+$/.test(part) || /^-+$/.test(part))
            return '[\\s-]+';
        if (part === "'" || part === '’')
            return "['’]";
        return escapeRegExp(part);
    })
        .join('');
    return new RegExp(`(?<![\\p{L}\\p{M}])${body}(?![\\p{L}\\p{M}])`, 'giu');
}
// 西文冠詞（及指示詞/nuestro 類）連同挖空，避免洩漏名詞性別。
const ES_ARTICLE_BEFORE_BLANK = /\b(el|la|los|las|un|una|unos|unas|al|del|este|esta|estos|estas|ese|esa|esos|esas|aquel|aquella|aquellos|aquellas|nuestro|nuestra|nuestros|nuestras|vuestro|vuestra|vuestros|vuestras)\s+＿＿/gi;
// 把例句中目標字的所有出現位置（原形+變化形+讀音形）挖成 ＿＿。
// 找不到可挖位置、或挖完仍含原形時回傳 null，呼叫端換一個字。
function blankExample(lang, item) {
    const example = String(item?.example || '').trim();
    const word = String(item?.word || '').trim();
    if (!example || !word)
        return null;
    let stem = example;
    for (const form of formsFor(lang, item)) {
        if (lang === 'ja') {
            if (stem.includes(form))
                stem = stem.split(form).join(BLANK);
        }
        else {
            try {
                stem = stem.replace(latinFormRegex(form), BLANK);
            }
            catch {
                return null; // 變化形異常時放棄這題克漏字，呼叫端換一個字，不讓整份測驗崩掉
            }
        }
    }
    if (!stem.includes(BLANK))
        return null;
    // 最後掃除：原形若以子字串形式殘留在其他詞裡（undecided 含 decide），一併挖掉，保證題幹不含原形。
    if (lang === 'ja') {
        if (stem.includes(word))
            stem = stem.split(word).join(BLANK);
        const reading = String(item?.reading || '').trim();
        if (reading.length >= 2 && stem.includes(reading))
            stem = stem.split(reading).join(BLANK);
        if (stem.includes(word))
            return null;
    }
    else {
        const lowerWord = word.toLowerCase();
        if (stem.toLowerCase().includes(lowerWord)) {
            stem = stem.replace(new RegExp(escapeRegExp(word), 'gi'), BLANK);
        }
        if (stem.toLowerCase().includes(lowerWord))
            return null;
    }
    if (lang === 'es') {
        const cat = posCategory(item?.pos);
        if (cat === 'noun' || cat === 'adj' || cat === '') {
            stem = stem.replace(ES_ARTICLE_BEFORE_BLANK, BLANK);
        }
    }
    stem = stem.replace(/＿＿(?:\s*＿＿)+/g, BLANK);
    // 例句太短、挖完幾乎不剩上下文時不用這題克漏字。
    const rest = stem.replace(/＿＿/g, '').replace(/[\s。、，．.!！?？:：;；「」『』()（）"']/g, '');
    if (rest.length < 2)
        return null;
    return stem;
}
// 干擾字（或其變化形）是否出現在題幹中。
function formAppearsInStem(lang, candidate, stem, stemTokens) {
    if (lang === 'ja') {
        return formsFor(lang, candidate).some((f) => f.length >= 2 && stem.includes(f))
            || stem.includes(String(candidate.word || ''));
    }
    const lowerStem = stem.toLowerCase();
    for (const f of formsFor(lang, candidate)) {
        const lf = f.toLowerCase();
        if (lf.includes(' ') || lf.includes('-')) {
            if (lowerStem.includes(lf) || lowerStem.includes(lf.replace(/-/g, ' ')))
                return true;
        }
        else if (stemTokens.has(lf)) {
            return true;
        }
    }
    return false;
}
function stemTokenSet(stem) {
    return new Set((stem.toLowerCase().match(/[\p{L}\p{M}'’-]+/gu) || []));
}
const wordMetaCache = new WeakMap();
function wordMeta(item) {
    let meta = wordMetaCache.get(item);
    if (!meta) {
        const meaningTrim = String(item?.meaning || '').trim();
        meta = {
            key: wordKeyOf(item),
            wordLower: String(item?.word || '').toLowerCase(),
            readingNorm: String(item?.reading || '').trim().toLowerCase(),
            meaningTrim,
            hanzi: hanziSet(meaningTrim),
            tokens: meaningTokens(meaningTrim),
            posCat: posCategory(item?.pos),
            level: levelValue(item?.level),
        };
        wordMetaCache.set(item, meta);
    }
    return meta;
}
function pickDistractors(lang, target, pool, excludeKeys, stem, opts = {}) {
    const tm = wordMeta(target);
    const tokens = stem ? stemTokenSet(stem) : new Set();
    const candidates = pool
        .filter((c) => {
        if (!c || !c.word || !c.meaning)
            return false;
        const cm = wordMeta(c);
        if (cm.key === tm.key || excludeKeys.has(cm.key))
            return false;
        if (cm.wordLower === tm.wordLower)
            return false;
        if (cm.meaningTrim === tm.meaningTrim)
            return false;
        // 中文→單字題：干擾項不得與正解同義（意思相同或意思詞組重疊者排除）。
        if (opts.excludeSameMeaning && setsOverlap(cm.tokens, tm.tokens))
            return false;
        // 聽讀音題：干擾項不得與正解同音（同 reading 者排除；字面等於對方讀音者亦排除）。
        if (opts.excludeSameReading && tm.readingNorm) {
            if (cm.readingNorm === tm.readingNorm)
                return false;
            if (cm.wordLower === tm.readingNorm || cm.readingNorm === tm.wordLower)
                return false;
        }
        return true;
    })
        .map((c) => {
        const cm = wordMeta(c);
        const samePos = tm.posCat !== '' && cm.posCat === tm.posCat;
        const levelDist = tm.level !== null && cm.level !== null ? Math.abs(tm.level - cm.level) : 1;
        return {
            item: c,
            score: (samePos ? 0 : 100) + levelDist * 10 + Math.random() * 8,
            hanzi: cm.hanzi,
            tokens: cm.tokens,
            variantChecked: false,
            variantInStem: false,
        };
    })
        .sort((a, b) => a.score - b.score);
    const variantOk = (cand) => {
        if (!stem)
            return true;
        if (!cand.variantChecked) {
            cand.variantChecked = true;
            cand.variantInStem = formAppearsInStem(lang, cand.item, stem, tokens);
        }
        return !cand.variantInStem;
    };
    const picked = [];
    const pickedWords = new Set();
    const pickedMeanings = new Set();
    const tryPick = (accept) => {
        for (const cand of candidates) {
            if (picked.length >= 3)
                return;
            const w = String(cand.item.word).toLowerCase();
            const m = String(cand.item.meaning).trim();
            if (pickedWords.has(w) || pickedMeanings.has(m))
                continue;
            if (!accept(cand))
                continue;
            picked.push(cand);
            pickedWords.add(w);
            pickedMeanings.add(m);
        }
    };
    // 第一輪：與目標及已選干擾項漢字都不重疊
    tryPick((c) => !setsOverlap(c.hanzi, tm.hanzi)
        && picked.every((p) => !setsOverlap(c.hanzi, p.hanzi))
        && variantOk(c));
    // 第二輪：至少與目標不重疊
    if (picked.length < 3)
        tryPick((c) => !setsOverlap(c.hanzi, tm.hanzi) && variantOk(c));
    // 第三輪：意思詞組不重疊即可
    if (picked.length < 3)
        tryPick((c) => !setsOverlap(c.tokens, tm.tokens) && variantOk(c));
    // 第四輪：只守干擾字不出現在題幹（意思題無此限制）
    if (picked.length < 3)
        tryPick((c) => variantOk(c));
    return picked.length === 3 ? picked.map((c) => c.item) : null;
}
// ---------- 單字題 ----------
function readingSuffix(item) {
    const reading = String(item?.reading || '').trim();
    return reading && reading !== String(item?.word || '').trim() ? `（${reading}）` : '';
}
function wordExplain(target) {
    const example = String(target.example || '').trim();
    const exampleMeaning = String(target.exampleMeaning || '').trim();
    return `${target.word}${readingSuffix(target)}：${target.meaning}`
        + (example ? `。例句：${example}${exampleMeaning ? `（${exampleMeaning}）` : ''}` : '');
}
function buildMeaningQuestion(lang, target, pool, excludeKeys) {
    const distractors = pickDistractors(lang, target, pool, excludeKeys, null);
    if (!distractors)
        return null;
    const options = [String(target.meaning), ...distractors.map((d) => String(d.meaning))];
    const shuffled = shuffledOptions(options, 0);
    return {
        q: `「${target.word}」${readingSuffix(target)}的中文意思是？`,
        options: shuffled.options,
        answer: shuffled.answer,
        explain: wordExplain(target),
        source: '單字 · 意思',
        wordKey: wordKeyOf(target),
        level: String(target.level || ''),
        kind: 'meaning',
    };
}
function buildMeaningToWordQuestion(lang, target, pool, excludeKeys) {
    const distractors = pickDistractors(lang, target, pool, excludeKeys, null, {
        excludeSameMeaning: true,
    });
    if (!distractors)
        return null;
    const options = [String(target.word), ...distractors.map((d) => String(d.word))];
    const shuffled = shuffledOptions(options, 0);
    return {
        q: `「${target.meaning}」的${LANG_NAMES[lang]}單字是？`,
        options: shuffled.options,
        answer: shuffled.answer,
        explain: wordExplain(target),
        source: '單字 · 中文選單字',
        wordKey: wordKeyOf(target),
        level: String(target.level || ''),
        kind: 'meaningToWord',
    };
}
function buildListenQuestion(lang, target, pool, excludeKeys) {
    const distractors = pickDistractors(lang, target, pool, excludeKeys, null, {
        excludeSameReading: true,
    });
    if (!distractors)
        return null;
    const options = [String(target.word), ...distractors.map((d) => String(d.word))];
    const shuffled = shuffledOptions(options, 0);
    const reading = String(target.reading || '').trim();
    // 日文唸假名讀音避免漢字誤讀；英文/西班牙語唸單字本身（reading 是音標/拼音提示，不唸）。
    const audioText = lang === 'ja' && reading ? reading : String(target.word);
    return {
        // 題幹只給指令，不顯示單字文字或讀音，答完才由 explain 揭曉。
        q: '聽讀音，選出正確的單字。',
        options: shuffled.options,
        answer: shuffled.answer,
        explain: wordExplain(target),
        source: '單字 · 聽讀音',
        wordKey: wordKeyOf(target),
        level: String(target.level || ''),
        kind: 'listen',
        audioText,
    };
}
function buildClozeQuestion(lang, target, stem, pool, excludeKeys) {
    const distractors = pickDistractors(lang, target, pool, excludeKeys, stem);
    if (!distractors)
        return null;
    const options = [String(target.word), ...distractors.map((d) => String(d.word))];
    const shuffled = shuffledOptions(options, 0);
    const exampleMeaning = String(target.exampleMeaning || '').trim();
    // 中文提示可能含與目標字相同的漢字詞（電車、有名、便利…），指令也可能含單漢字目標字，
    // 組題幹前一併挖掉，保證整個題幹不含目標字原形（例句本體已在 blankExample 挖乾淨）。
    let instruction = '請選出最適合填入空格的單字。';
    let hint = exampleMeaning;
    if (lang === 'ja') {
        const w = String(target.word || '');
        if (w) {
            instruction = instruction.split(w).join(BLANK);
            hint = hint.split(w).join(BLANK);
        }
        const reading = String(target.reading || '').trim();
        if (reading.length >= 2)
            hint = hint.split(reading).join(BLANK);
    }
    else if (hint) {
        hint = hint.replace(latinFormRegex(String(target.word || '')), BLANK);
    }
    return {
        q: instruction + '\n' + stem
            + (hint ? `\n（提示：${hint}）` : ''),
        options: shuffled.options,
        answer: shuffled.answer,
        explain: `${target.word}${readingSuffix(target)}：${target.meaning}。例句：${target.example}`
            + (exampleMeaning ? `（${exampleMeaning}）` : ''),
        // source 標籤不得含目標字，避免洩漏答案
        source: '單字 · 例句克漏字',
        wordKey: wordKeyOf(target),
        level: String(target.level || ''),
        kind: 'cloze',
    };
}
function generateWordQuiz(lang, words, wordType = 'mixed') {
    const pool = (words || []).filter((w) => w && w.word && w.meaning);
    if (pool.length < 4)
        return []; // 湊不齊四選一
    const targetTotal = Math.min(TOTAL, pool.length);
    const shuffledPool = shuffle(pool);
    const usedKeys = new Set();
    const buildSingle = (item, excludeKeys) => {
        if (wordType === 'wordToMeaning')
            return buildMeaningQuestion(lang, item, pool, excludeKeys);
        if (wordType === 'meaningToWord')
            return buildMeaningToWordQuestion(lang, item, pool, excludeKeys);
        return buildListenQuestion(lang, item, pool, excludeKeys);
    };
    if (wordType !== 'mixed') {
        // 單一題型：先預選目標字（干擾項不與其他目標字重疊），建題失敗再補字。
        const targets = [];
        for (const item of shuffledPool) {
            if (targets.length >= targetTotal)
                break;
            if (usedKeys.has(wordKeyOf(item)))
                continue;
            targets.push(item);
            usedKeys.add(wordKeyOf(item));
        }
        const excludeKeys = new Set(usedKeys);
        const questions = [];
        for (const item of targets) {
            const q = buildSingle(item, excludeKeys);
            if (q)
                questions.push(q);
        }
        if (questions.length < targetTotal) {
            for (const item of shuffledPool) {
                if (questions.length >= targetTotal)
                    break;
                if (usedKeys.has(wordKeyOf(item)))
                    continue;
                usedKeys.add(wordKeyOf(item));
                excludeKeys.add(wordKeyOf(item));
                const q = buildSingle(item, excludeKeys);
                if (q)
                    questions.push(q);
            }
        }
        return shuffle(questions).slice(0, targetTotal);
    }
    // 綜合測驗：先找克漏字目標（10 題時 5 題；找不到可挖位置就換一個字，有重試上限）。
    const clozeGoal = Math.min(5, Math.floor(targetTotal / 2));
    const clozeTargets = [];
    let attempts = 0;
    for (const item of shuffledPool) {
        if (clozeTargets.length >= clozeGoal || attempts >= CLOZE_MAX_ATTEMPTS)
            break;
        if (usedKeys.has(wordKeyOf(item)))
            continue;
        attempts++;
        const stem = blankExample(lang, item);
        if (stem) {
            clozeTargets.push({ item, stem });
            usedKeys.add(wordKeyOf(item));
        }
    }
    // 再從剩下的字找意思題目標；克漏字不足時意思題補足到 targetTotal 題。
    const meaningTargets = [];
    for (const item of shuffledPool) {
        if (clozeTargets.length + meaningTargets.length >= targetTotal)
            break;
        if (usedKeys.has(wordKeyOf(item)))
            continue;
        meaningTargets.push(item);
        usedKeys.add(wordKeyOf(item));
    }
    const excludeKeys = new Set(usedKeys);
    const questions = [];
    for (const { item, stem } of clozeTargets) {
        const q = buildClozeQuestion(lang, item, stem, pool, excludeKeys);
        if (q)
            questions.push(q);
    }
    for (const item of meaningTargets) {
        const q = buildMeaningQuestion(lang, item, pool, excludeKeys);
        if (q)
            questions.push(q);
    }
    // 建題失敗（干擾項湊不齊等）時，從未用過的字補意思題到 targetTotal 題。
    if (questions.length < targetTotal) {
        for (const item of shuffledPool) {
            if (questions.length >= targetTotal)
                break;
            if (usedKeys.has(wordKeyOf(item)))
                continue;
            usedKeys.add(wordKeyOf(item));
            excludeKeys.add(wordKeyOf(item));
            const q = buildMeaningQuestion(lang, item, pool, excludeKeys);
            if (q)
                questions.push(q);
        }
    }
    return shuffle(questions).slice(0, targetTotal);
}
// ---------- 文法 / 聽力 / 閱讀題 ----------
function itemQuestions(category, item) {
    const list = category === 'grammar' ? (item?.quiz ?? item?.questions) : item?.questions;
    return Array.isArray(list)
        ? list.filter((q) => q && q.q && Array.isArray(q.options) && q.options.length >= 2
            && Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.options.length)
        : [];
}
function buildItemQuestion(category, item, raw) {
    const shuffled = shuffledOptions(raw.options.map(String), raw.answer);
    let q = String(raw.q);
    if (category === 'reading') {
        const body = Array.isArray(item.body) ? item.body.join('\n\n') : String(item.body || '');
        q = `${item.title ? `\n` : ''}${body}\n\n${raw.q}`;
    }
    else if (category === 'listening') {
        const script = (Array.isArray(item.script) ? item.script : [])
            .map((line) => {
            if (typeof line === 'string')
                return line;
            const speaker = String(line?.speaker || '').trim();
            const text = String(line?.text || '').trim();
            return speaker ? `${speaker}: ${text}` : text;
        })
            .filter(Boolean)
            .join('\n');
        const intro = String(item.intro || '').trim();
        q = `${item.title ? `\n` : ''}${intro ? `${intro}\n` : ''}${script}\n\n${raw.q}`;
    }
    return {
        q,
        options: shuffled.options,
        answer: shuffled.answer,
        explain: String(raw.explain || ''),
        source: String(item.title || ''),
        level: String(item.level || ''),
    };
}
function generateItemQuiz(category, items) {
    const pool = shuffle((items || []).filter((item) => item && itemQuestions(category, item).length > 0));
    const questions = [];
    const usedQuestionIdx = new Map();
    // 第一輪：10 個不同來源各抽 1 題。
    for (const item of pool) {
        if (questions.length >= TOTAL)
            break;
        const qs = itemQuestions(category, item);
        const idx = Math.floor(Math.random() * qs.length);
        usedQuestionIdx.set(item, new Set([idx]));
        questions.push(buildItemQuestion(category, item, qs[idx]));
    }
    // 來源不足 10 個時才從同一來源抽第二題補足（正常資料量不會走到這裡）。
    let round = 0;
    while (questions.length < TOTAL && pool.length > 0 && round < 10) {
        round++;
        let progressed = false;
        for (const item of pool) {
            if (questions.length >= TOTAL)
                break;
            const qs = itemQuestions(category, item);
            const used = usedQuestionIdx.get(item) || new Set();
            const remaining = qs.map((_, i) => i).filter((i) => !used.has(i));
            if (!remaining.length)
                continue;
            const idx = remaining[Math.floor(Math.random() * remaining.length)];
            used.add(idx);
            usedQuestionIdx.set(item, used);
            questions.push(buildItemQuestion(category, item, qs[idx]));
            progressed = true;
        }
        if (!progressed)
            break;
    }
    return shuffle(questions).slice(0, TOTAL);
}
// ---------- 入口 ----------
/** 所選難度下該分類的題庫題數（單字以單字數計，文法/聽力/閱讀以題目數計）。 */
export function quizPoolCount(lang, category, data, level = 'all') {
    void lang;
    if (category === 'words') {
        return (data?.words || []).filter((w) => w && w.word && w.meaning && levelMatches(w.level, level)).length;
    }
    const items = data?.[category] || [];
    return items
        .filter((item) => item && levelMatches(item.level, level))
        .reduce((n, item) => n + itemQuestions(category, item).length, 0);
}
export function generateQuiz(lang, category, data, options = {}) {
    const level = options.level || 'all';
    if (category === 'words') {
        const words = (data?.words || []).filter((w) => w && levelMatches(w.level, level));
        return generateWordQuiz(lang, words, options.wordType || 'mixed');
    }
    const items = (data?.[category] || []).filter((item) => item && levelMatches(item.level, level));
    return generateItemQuiz(category, items);
}
