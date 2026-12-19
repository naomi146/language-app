// 共用小元件：圖示、選項列、分頁、課內練習、跳章。
const { useMemo, useState } = React;
// ---------- 圖示（線條 SVG） ----------
const ICONS = {
    speaker: 'M4 9v6h4l5 4V5L8 9H4z M16 8.5a5 5 0 0 1 0 7 M18.5 6a8.5 8.5 0 0 1 0 12',
    star: 'M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z',
    check: 'M5 12.5l4.5 4.5L19 7.5',
    chevron: 'M9 6l6 6-6 6',
    search: 'M11 4a7 7 0 1 1 0 14a7 7 0 0 1 0-14z M16.5 16.5L21 21',
    filter: 'M4 6h16 M7 12h10 M10 18h4',
    play: 'M8 5.5v13l11-6.5z',
    stop: 'M7 7h10v10H7z',
    x: 'M6 6l12 12 M18 6L6 18',
    menu: 'M4 7h16 M4 12h16 M4 17h16',
    left: 'M15 6l-6 6 6 6',
    right: 'M9 6l6 6-6 6',
    download: 'M12 4v11 M7 10l5 5 5-5 M5 20h14',
    upload: 'M12 20V9 M7 14l5-5 5 5 M5 4h14',
    copy: 'M9 9h10v10H9z M5 15V5h10',
    cloud: 'M7 18a4.5 4.5 0 0 1-.6-9 6 6 0 0 1 11.4 1.5A3.8 3.8 0 0 1 17.5 18z',
    device: 'M7 3h10v18H7z M11 18h2',
    external: 'M14 4h6v6 M20 4l-9 9 M18 14v6H4V6h6',
    sparkle: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z',
    gift: 'M4 10h16v10H4z M3 7h18v3H3z M12 7v13 M12 7c-2-4-6-3-5 0 M12 7c2-4 6-3 5 0',
    book: 'M5 4h6a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H5z M19 4h-6 M19 4v14h-6',
    trophy: 'M8 4h8v5a4 4 0 0 1-8 0z M8 6H5a3 3 0 0 0 3 4 M16 6h3a3 3 0 0 1-3 4 M12 13v4 M8 20h8',
    palette: 'M12 3a9 9 0 1 0 0 18c1.4 0 2-1 2-2s-1-1.5-1-2.5 1-1.5 2-1.5h2a4 4 0 0 0 4-4c0-4.4-4-8-9-8z M7.5 11.5h.01 M10 7.5h.01 M15 7.5h.01 M17.5 11h.01',
};
export function Icon({ name, size = 18, fill = false }) {
    return (React.createElement("svg", { className: "icon", width: size, height: size, viewBox: "0 0 24 24", fill: fill ? 'currentColor' : 'none', stroke: "currentColor", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true" },
        React.createElement("path", { d: ICONS[name] ?? '' })));
}
// ---------- 選項列（chips） ----------
export function ChipRow({ options, value, onChange, scroll = false, label, }) {
    return (React.createElement("div", { className: scroll ? 'chip-row scroll' : 'chip-row', role: "group", "aria-label": label }, options.map((o) => (React.createElement("button", { key: o.value, type: "button", className: value === o.value ? 'chip on' : 'chip', "aria-pressed": value === o.value, onClick: () => onChange(o.value) },
        o.label,
        o.count !== undefined && React.createElement("span", { className: "chip-n" }, o.count))))));
}
// ---------- 分段控制 ----------
export function Segmented({ options, value, onChange, label, }) {
    return (React.createElement("div", { className: "seg", role: "group", "aria-label": label }, options.map((o) => (React.createElement("button", { key: o.value, type: "button", className: value === o.value ? 'seg-btn on' : 'seg-btn', "aria-pressed": value === o.value, onClick: () => onChange(o.value) }, o.label)))));
}
// ---------- 分頁 ----------
/** 輸入頁數跳轉：輸入數字後按 Enter 或「前往」。 */
export function PageJump({ page, totalPages, onPage, compact = false, }) {
    const [value, setValue] = useState('');
    const [warn, setWarn] = useState(false);
    if (totalPages <= 1)
        return null;
    const go = () => {
        const n = parseInt(value, 10);
        if (Number.isNaN(n)) {
            setWarn(true);
            return;
        }
        setWarn(n < 1 || n > totalPages);
        onPage(Math.max(1, Math.min(totalPages, n)));
        setValue('');
    };
    return (React.createElement("form", { className: compact ? 'page-jump compact' : 'page-jump', onSubmit: (e) => {
            e.preventDefault();
            go();
        } },
        compact && (React.createElement("button", { type: "button", className: "pg-arrow sm", disabled: page <= 1, onClick: () => onPage(page - 1), "aria-label": "\u4E0A\u4E00\u9801" },
            React.createElement(Icon, { name: "left", size: 16 }))),
        React.createElement("label", { className: "pj-label" },
            React.createElement("span", null, "\u7B2C"),
            React.createElement("input", { inputMode: "numeric", enterKeyHint: "go", placeholder: String(page), value: value, onChange: (e) => {
                    setValue(e.target.value.replace(/[^0-9]/g, ''));
                    setWarn(false);
                }, "aria-label": `輸入頁數（1 到 ${totalPages}）`, className: warn ? 'warn' : '' }),
            React.createElement("span", null,
                "/ ",
                totalPages,
                " \u9801")),
        React.createElement("button", { type: "submit", className: "pj-go" }, "\u524D\u5F80"),
        compact && (React.createElement("button", { type: "button", className: "pg-arrow sm", disabled: page >= totalPages, onClick: () => onPage(page + 1), "aria-label": "\u4E0B\u4E00\u9801" },
            React.createElement(Icon, { name: "right", size: 16 }))),
        warn && !compact && React.createElement("span", { className: "pj-warn" },
            "\u8ACB\u8F38\u5165 1 \u5230 ",
            totalPages,
            " \u4E4B\u9593\u7684\u9801\u6578")));
}
export function Pagination({ page, totalPages, onPage, }) {
    if (totalPages <= 1)
        return null;
    const windowPages = [];
    const start = Math.max(1, Math.min(page - 2, totalPages - 4));
    for (let p = start; p <= Math.min(totalPages, start + 4); p++)
        windowPages.push(p);
    return (React.createElement("nav", { className: "pager", "aria-label": "\u5206\u9801" },
        React.createElement("div", { className: "pager-row" },
            React.createElement("button", { type: "button", className: "pg-arrow", disabled: page <= 1, onClick: () => onPage(page - 1), "aria-label": "\u4E0A\u4E00\u9801" },
                React.createElement(Icon, { name: "left" })),
            start > 1 && (React.createElement(React.Fragment, null,
                React.createElement("button", { type: "button", className: "pg", onClick: () => onPage(1) }, "1"),
                React.createElement("span", { className: "pg-gap" }, "\u2026"))),
            windowPages.map((p) => (React.createElement("button", { key: p, type: "button", className: p === page ? 'pg on' : 'pg', "aria-current": p === page ? 'page' : undefined, onClick: () => onPage(p) }, p))),
            start + 4 < totalPages && (React.createElement(React.Fragment, null,
                React.createElement("span", { className: "pg-gap" }, "\u2026"),
                React.createElement("button", { type: "button", className: "pg", onClick: () => onPage(totalPages) }, totalPages))),
            React.createElement("button", { type: "button", className: "pg-arrow", disabled: page >= totalPages, onClick: () => onPage(page + 1), "aria-label": "\u4E0B\u4E00\u9801" },
                React.createElement(Icon, { name: "right" }))),
        React.createElement(PageJump, { page: page, totalPages: totalPages, onPage: onPage })));
}
// ---------- 課內練習（選項洗牌一次、作答期間固定） ----------
function shuffled(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
export function Practice({ questions, title }) {
    const prepared = useMemo(() => questions.map((q) => {
        const order = shuffled(q.options.map((_, i) => i));
        return {
            q: q.q,
            options: order.map((i) => q.options[i]),
            answer: order.indexOf(q.answer),
            explain: q.explain,
        };
    }), [questions]);
    const [picked, setPicked] = useState({});
    if (prepared.length === 0)
        return null;
    const answered = Object.keys(picked).length;
    const correct = prepared.filter((q, i) => picked[i] === q.answer).length;
    return (React.createElement("section", { className: "practice" },
        React.createElement("header", { className: "practice-head" },
            React.createElement("h4", null, title ?? '練習'),
            answered > 0 && (React.createElement("span", { className: "practice-score" },
                "\u7B54\u5C0D ",
                correct,
                " / ",
                answered))),
        prepared.map((q, qi) => {
            const sel = picked[qi];
            return (React.createElement("div", { key: qi, className: "pq" },
                React.createElement("p", { className: "pq-stem" },
                    React.createElement("span", { className: "pq-n" }, qi + 1),
                    q.q),
                React.createElement("div", { className: "opts" }, q.options.map((opt, oi) => {
                    let cls = 'opt';
                    if (sel !== undefined) {
                        if (oi === q.answer)
                            cls += ' ok';
                        else if (oi === sel)
                            cls += ' ng';
                        else
                            cls += ' dim';
                    }
                    return (React.createElement("button", { key: oi, type: "button", className: cls, disabled: sel !== undefined, onClick: () => setPicked((p) => ({ ...p, [qi]: oi })) },
                        React.createElement("span", { className: "opt-l" }, LETTERS[oi]),
                        React.createElement("span", { className: "opt-t" }, opt)));
                })),
                sel !== undefined && (React.createElement("p", { className: sel === q.answer ? 'fb ok' : 'fb ng' },
                    React.createElement("strong", null, sel === q.answer ? '答對了！' : `答錯了，正確答案：${q.options[q.answer]}`),
                    q.explain ? React.createElement("span", null,
                        " ",
                        q.explain) : null))));
        })));
}
// ---------- 跳章 ----------
export function ChapterJump({ total, current, onJump, }) {
    const [value, setValue] = useState('');
    if (total <= 1)
        return null;
    const doJump = () => {
        const n = parseInt(value, 10);
        if (!Number.isNaN(n))
            onJump(Math.max(1, Math.min(total, n)));
        setValue('');
    };
    return (React.createElement("div", { className: "ch-jump" },
        React.createElement("span", null,
            "\u7B2C ",
            current,
            " / ",
            total,
            " \u7AE0"),
        React.createElement("input", { inputMode: "numeric", placeholder: "\u7AE0\u6578", value: value, onChange: (e) => setValue(e.target.value), onKeyDown: (e) => e.key === 'Enter' && doJump(), "aria-label": "\u8DF3\u5230\u7B2C\u5E7E\u7AE0" }),
        React.createElement("button", { type: "button", onClick: doJump }, "\u524D\u5F80")));
}
export { LETTERS };
