// 朗讀：優先用瀏覽器內建語音（與原版相同，語速 0.9）；
// 瀏覽器沒有該語言的語音時，改用 claude.ai 頁面的朗讀功能（tts capability）。
let ttsNs = null;
let ttsTried = false;
let stopToken = 0;
async function getTts() {
    if (ttsTried)
        return ttsNs;
    ttsTried = true;
    try {
        ttsNs = (await window.claude?.use?.('tts')) ?? null;
    }
    catch {
        ttsNs = null;
    }
    return ttsNs;
}
// 預先解析（use() 第一次可能較慢）
setTimeout(() => void getTts(), 0);
function synth() {
    try {
        return 'speechSynthesis' in window ? window.speechSynthesis : null;
    }
    catch {
        return null;
    }
}
function hasNativeVoice(locale) {
    const s = synth();
    if (!s)
        return false;
    const voices = s.getVoices();
    if (voices.length === 0)
        return true; // 語音清單尚未載入：先試內建
    const lang = locale.slice(0, 2).toLowerCase();
    return voices.some((v) => v.lang.toLowerCase().replace('_', '-').startsWith(lang));
}
export function stopSpeaking() {
    stopToken += 1;
    try {
        synth()?.cancel();
    }
    catch {
        /* ignore */
    }
    try {
        ttsNs?.stop?.();
    }
    catch {
        /* ignore */
    }
}
/** 依序朗讀多行；全部讀完（或失敗）時呼叫 onEnd。回傳是否有可用的朗讀方式。 */
export function speakLines(lines, locale, onEnd) {
    const text = lines.filter(Boolean);
    stopSpeaking();
    const token = stopToken;
    const done = () => {
        if (token === stopToken)
            onEnd?.();
    };
    if (text.length === 0) {
        done();
        return;
    }
    const s = synth();
    if (s && hasNativeVoice(locale)) {
        try {
            text.forEach((t, i) => {
                const u = new SpeechSynthesisUtterance(t);
                u.lang = locale;
                u.rate = 0.9;
                if (i === text.length - 1) {
                    u.onend = done;
                    u.onerror = done;
                }
                s.speak(u);
            });
            return;
        }
        catch {
            /* fall back */
        }
    }
    void getTts().then((t) => {
        if (!t || token !== stopToken) {
            done();
            return;
        }
        const language = locale.slice(0, 2);
        t.speak(text.map((line) => ({ text: line.slice(0, 2000), language })), { rate: 0.9 })
            .catch(() => undefined)
            .finally(done);
    });
}
export function speak(text, locale) {
    speakLines([text], locale);
}
