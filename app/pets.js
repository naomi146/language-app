// 寵物：9 種 Q 版小動物（SVG 手繪）與可兌換的服裝。
// 每完成一個學習單元（單字、文法、聽力、閱讀、影片、小說章節標記完成）得 1 點，
// 每套服裝 60 點。服裝分三個部位：頭上（head）、臉上（face）、脖子（neck），各穿一件。
export const OUTFIT_COST = 60;
export const PETS = [
    { id: 'bear', name: '熊熊', top: 44, eye: 96, neck: 146, w: 1, body: { cx: 100, cy: 158, rx: 46, ry: 32, clip: [0, 110, 200, 110] } },
    { id: 'rabbit', name: '兔子', top: 50, eye: 100, neck: 148, w: 0.95, body: { cx: 100, cy: 160, rx: 42, ry: 30, clip: [0, 110, 200, 110] } },
    { id: 'cat', name: '貓咪', top: 46, eye: 98, neck: 146, w: 1, body: { cx: 100, cy: 158, rx: 44, ry: 31, clip: [0, 110, 200, 110] } },
    { id: 'dog', name: '狗狗', top: 44, eye: 96, neck: 146, w: 1, body: { cx: 100, cy: 158, rx: 45, ry: 31, clip: [0, 110, 200, 110] } },
    { id: 'fish', name: '小魚', top: 70, eye: 100, neck: 126, w: 0.72, hx: 84, ex: 86, nx: 120, hold: [118, 150], body: { cx: 118, cy: 116, rx: 46, ry: 46, clip: [106, 60, 60, 110] } },
    { id: 'otter', name: '海獺', top: 46, eye: 98, neck: 146, w: 0.95, body: { cx: 100, cy: 158, rx: 44, ry: 31, clip: [0, 110, 200, 110] } },
    { id: 'seal', name: '海豹', top: 50, eye: 100, neck: 150, w: 0.95, hold: [146, 162], body: { cx: 100, cy: 160, rx: 50, ry: 22, clip: [40, 140, 120, 50] } },
    { id: 'dino', name: '小恐龍', top: 44, eye: 96, neck: 146, w: 1, body: { cx: 100, cy: 158, rx: 45, ry: 31, clip: [0, 110, 200, 110] } },
    { id: 'owl', name: '貓頭鷹', top: 50, eye: 100, neck: 150, w: 1, hold: [150, 146], body: { cx: 100, cy: 160, rx: 50, ry: 24, clip: [40, 128, 120, 60] } },
];
export const OUTFITS = [
    { id: 'bow', name: '粉紅蝴蝶結', slot: 'head' },
    { id: 'strawhat', name: '夏日草帽', slot: 'head' },
    { id: 'gradcap', name: '畢業學士帽', slot: 'head' },
    { id: 'crown', name: '金色皇冠', slot: 'head' },
    { id: 'wizard', name: '星星魔法帽', slot: 'head' },
    { id: 'flowers', name: '花朵花圈', slot: 'head' },
    { id: 'beanie', name: '毛線帽', slot: 'head' },
    { id: 'headphones', name: '聽力耳機', slot: 'head' },
    { id: 'glasses', name: '圓框眼鏡', slot: 'face' },
    { id: 'sunglasses', name: '酷酷墨鏡', slot: 'face' },
    { id: 'scarf', name: '紅色圍巾', slot: 'neck' },
    { id: 'bowtie', name: '紳士領結', slot: 'neck' },
    { id: 'bell', name: '金色鈴鐺', slot: 'neck' },
    { id: 'santa', name: '聖誕帽', slot: 'head' },
    { id: 'chef', name: '廚師帽', slot: 'head' },
    { id: 'party', name: '派對帽', slot: 'head' },
    { id: 'sakura', name: '櫻花髮夾', slot: 'head' },
    { id: 'heartglasses', name: '愛心眼鏡', slot: 'face' },
    { id: 'starstickers', name: '星星貼紙', slot: 'face' },
    { id: 'pearls', name: '珍珠項鍊', slot: 'neck' },
    { id: 'medal', name: '金牌', slot: 'neck' },
    { id: 'tie', name: '學院領帶', slot: 'neck' },
    { id: 'book', name: '小書本', slot: 'hold' },
    { id: 'balloon', name: '紅氣球', slot: 'hold' },
    { id: 'icecream', name: '冰淇淋', slot: 'hold' },
    { id: 'wand', name: '星星魔杖', slot: 'hold' },
    { id: 'bouquet', name: '小花束', slot: 'hold' },
    { id: 'flag', name: '加油小旗', slot: 'hold' },
    { id: 'tshirt', name: '星星 T 恤', slot: 'body' },
    { id: 'stripes', name: '條紋毛衣', slot: 'body' },
    { id: 'hoodie', name: '連帽衫', slot: 'body' },
    { id: 'coat', name: '駝色大衣', slot: 'body' },
    { id: 'puffer', name: '羽絨外套', slot: 'body' },
    { id: 'raincoat', name: '黃色雨衣', slot: 'body' },
    { id: 'overalls', name: '吊帶褲', slot: 'body' },
    { id: 'yukata', name: '浴衣', slot: 'body' },
    { id: 'sailor', name: '水手服', slot: 'body' },
    { id: 'xmas', name: '聖誕毛衣', slot: 'body' },
    { id: 'dress', name: '花邊洋裝', slot: 'body' },
    { id: 'labcoat', name: '博士白袍', slot: 'body' },
];
export const SLOT_LABEL = { head: '頭上', face: '臉上', neck: '脖子', hold: '手上', body: '身上' };
// ---------- 共用臉部 ----------
function Face({ y = 98, gap = 20, dark = '#2b2320', blush = '#ff9db0' }) {
    return (React.createElement("g", null,
        React.createElement("ellipse", { cx: 100 - gap, cy: y, rx: "7", ry: "8.5", fill: dark }),
        React.createElement("ellipse", { cx: 100 + gap, cy: y, rx: "7", ry: "8.5", fill: dark }),
        React.createElement("circle", { cx: 100 - gap + 2.5, cy: y - 3, r: "2.6", fill: "#fff" }),
        React.createElement("circle", { cx: 100 + gap + 2.5, cy: y - 3, r: "2.6", fill: "#fff" }),
        React.createElement("ellipse", { cx: 100 - gap - 12, cy: y + 14, rx: "9", ry: "5.5", fill: blush, opacity: "0.65" }),
        React.createElement("ellipse", { cx: 100 + gap + 12, cy: y + 14, rx: "9", ry: "5.5", fill: blush, opacity: "0.65" })));
}
function Smile({ y, color = '#2b2320' }) {
    return React.createElement("path", { d: `M92 ${y} Q96 ${y + 5} 100 ${y} Q104 ${y + 5} 108 ${y}`, fill: "none", stroke: color, strokeWidth: "2.6", strokeLinecap: "round" });
}
function Paws({ color, pad }) {
    return (React.createElement("g", null,
        React.createElement("ellipse", { cx: "80", cy: "186", rx: "14", ry: "8", fill: color }),
        React.createElement("ellipse", { cx: "120", cy: "186", rx: "14", ry: "8", fill: color }),
        React.createElement("ellipse", { cx: "58", cy: "160", rx: "10", ry: "13", fill: color, transform: "rotate(20 58 160)" }),
        React.createElement("ellipse", { cx: "142", cy: "160", rx: "10", ry: "13", fill: color, transform: "rotate(-20 142 160)" }),
        pad && (React.createElement(React.Fragment, null,
            React.createElement("ellipse", { cx: "80", cy: "187", rx: "6", ry: "3.5", fill: pad }),
            React.createElement("ellipse", { cx: "120", cy: "187", rx: "6", ry: "3.5", fill: pad })))));
}
function Bear({ part }) {
    if (part === 'back')
        return (React.createElement("g", null,
            React.createElement("ellipse", { cx: "100", cy: "158", rx: "46", ry: "32", fill: "#b27a4f" }),
            React.createElement("ellipse", { cx: "100", cy: "164", rx: "26", ry: "20", fill: "#e9c39c" })));
    return (React.createElement("g", null,
        React.createElement(Paws, { color: "#a86f45", pad: "#e9b48a" }),
        React.createElement("circle", { cx: "56", cy: "50", r: "19", fill: "#b27a4f" }),
        React.createElement("circle", { cx: "144", cy: "50", r: "19", fill: "#b27a4f" }),
        React.createElement("circle", { cx: "56", cy: "50", r: "10", fill: "#e9b48a" }),
        React.createElement("circle", { cx: "144", cy: "50", r: "10", fill: "#e9b48a" }),
        React.createElement("circle", { cx: "100", cy: "96", r: "56", fill: "#c08657" }),
        React.createElement("ellipse", { cx: "100", cy: "116", rx: "24", ry: "17", fill: "#f2d6b6" }),
        React.createElement("ellipse", { cx: "100", cy: "108", rx: "8", ry: "6", fill: "#3a2a22" }),
        React.createElement(Face, { y: 94, gap: 22 }),
        React.createElement(Smile, { y: 117, color: "#3a2a22" })));
}
function Rabbit({ part }) {
    if (part === 'back')
        return (React.createElement("g", null,
            React.createElement("circle", { cx: "140", cy: "176", r: "11", fill: "#fbf6f1", stroke: "#e4d6ca", strokeWidth: "2" }),
            React.createElement("ellipse", { cx: "100", cy: "160", rx: "42", ry: "30", fill: "#f6efe8", stroke: "#e4d6ca", strokeWidth: "2" })));
    return (React.createElement("g", null,
        React.createElement("g", { stroke: "#e4d6ca", strokeWidth: "2" },
            React.createElement(Paws, { color: "#fbf6f1" })),
        React.createElement("ellipse", { cx: "78", cy: "38", rx: "13", ry: "36", fill: "#f6efe8", stroke: "#e4d6ca", strokeWidth: "2", transform: "rotate(-10 78 38)" }),
        React.createElement("ellipse", { cx: "122", cy: "38", rx: "13", ry: "36", fill: "#f6efe8", stroke: "#e4d6ca", strokeWidth: "2", transform: "rotate(10 122 38)" }),
        React.createElement("ellipse", { cx: "78", cy: "40", rx: "6.5", ry: "26", fill: "#ffc2cf", transform: "rotate(-10 78 40)" }),
        React.createElement("ellipse", { cx: "122", cy: "40", rx: "6.5", ry: "26", fill: "#ffc2cf", transform: "rotate(10 122 40)" }),
        React.createElement("circle", { cx: "100", cy: "100", r: "52", fill: "#fbf6f1", stroke: "#e4d6ca", strokeWidth: "2" }),
        React.createElement("ellipse", { cx: "100", cy: "114", rx: "5", ry: "4", fill: "#ff8fa5" }),
        React.createElement("path", { d: "M100 118 v5", stroke: "#d26b82", strokeWidth: "2.2", strokeLinecap: "round" }),
        React.createElement(Face, { y: 100, gap: 20 }),
        React.createElement(Smile, { y: 123, color: "#d26b82" })));
}
function Cat({ part }) {
    if (part === 'back')
        return (React.createElement("g", null,
            React.createElement("path", { d: "M150 168 Q186 160 178 128", fill: "none", stroke: "#f0a45c", strokeWidth: "12", strokeLinecap: "round" }),
            React.createElement("ellipse", { cx: "100", cy: "158", rx: "44", ry: "31", fill: "#f0a45c" }),
            React.createElement("ellipse", { cx: "100", cy: "164", rx: "24", ry: "18", fill: "#fff1e2" })));
    return (React.createElement("g", null,
        React.createElement(Paws, { color: "#fff1e2" }),
        React.createElement("path", { d: "M50 70 L58 26 L88 50 Z", fill: "#f0a45c" }),
        React.createElement("path", { d: "M150 70 L142 26 L112 50 Z", fill: "#f0a45c" }),
        React.createElement("path", { d: "M58 60 L62 38 L78 52 Z", fill: "#ffc7b0" }),
        React.createElement("path", { d: "M142 60 L138 38 L122 52 Z", fill: "#ffc7b0" }),
        React.createElement("circle", { cx: "100", cy: "98", r: "54", fill: "#f5ad66" }),
        React.createElement("path", { d: "M100 46 v16 M88 48 l3 13 M112 48 l-3 13", stroke: "#d98a3e", strokeWidth: "5", strokeLinecap: "round" }),
        React.createElement("ellipse", { cx: "100", cy: "112", rx: "5", ry: "4", fill: "#e0697d" }),
        React.createElement("path", { d: "M44 110 h24 M44 120 l24 -4 M156 110 h-24 M156 120 l-24 -4", stroke: "#8a5a32", strokeWidth: "2", strokeLinecap: "round" }),
        React.createElement(Face, { y: 97, gap: 21 }),
        React.createElement(Smile, { y: 118, color: "#8a5a32" })));
}
function Dog({ part }) {
    if (part === 'back')
        return (React.createElement("g", null,
            React.createElement("path", { d: "M144 166 Q170 158 166 138", fill: "none", stroke: "#d8a565", strokeWidth: "10", strokeLinecap: "round" }),
            React.createElement("ellipse", { cx: "100", cy: "158", rx: "45", ry: "31", fill: "#e6bf8a" }),
            React.createElement("ellipse", { cx: "100", cy: "164", rx: "25", ry: "19", fill: "#fff4e3" })));
    return (React.createElement("g", null,
        React.createElement(Paws, { color: "#fff4e3" }),
        React.createElement("circle", { cx: "100", cy: "96", r: "55", fill: "#ecc896" }),
        React.createElement("ellipse", { cx: "52", cy: "92", rx: "16", ry: "32", fill: "#a8743f", transform: "rotate(18 52 92)" }),
        React.createElement("ellipse", { cx: "148", cy: "92", rx: "16", ry: "32", fill: "#a8743f", transform: "rotate(-18 148 92)" }),
        React.createElement("ellipse", { cx: "122", cy: "84", rx: "16", ry: "14", fill: "#d8a565" }),
        React.createElement("ellipse", { cx: "100", cy: "117", rx: "22", ry: "16", fill: "#fff4e3" }),
        React.createElement("ellipse", { cx: "100", cy: "108", rx: "9", ry: "6.5", fill: "#33261e" }),
        React.createElement("path", { d: "M96 124 q4 10 8 0", fill: "#ff8e9e" }),
        React.createElement(Face, { y: 92, gap: 22 }),
        React.createElement(Smile, { y: 117, color: "#33261e" })));
}
function Fish({ part }) {
    // 側面的小魚：頭朝左，眼睛長在頭部側面、靠近嘴巴上方
    if (part === 'back')
        return (React.createElement("g", null,
            React.createElement("path", { d: "M150 112 Q172 92 194 76 Q186 112 194 148 Q172 132 150 112 Z", fill: "#3e9fe0" }),
            React.createElement("path", { d: "M70 70 Q104 38 140 72 Q108 66 70 70 Z", fill: "#3e9fe0" }),
            React.createElement("path", { d: "M96 156 Q110 180 126 160 Z", fill: "#3e9fe0" }),
            React.createElement("path", { d: "M30 116 Q30 66 96 64 Q160 66 162 112 Q160 160 96 162 Q30 160 30 116 Z", fill: "#62bdf5" }),
            React.createElement("path", { d: "M40 128 Q60 158 104 158 Q148 156 158 124 Q120 140 40 128 Z", fill: "#bfe7ff" }),
            React.createElement("path", { d: "M126 92 q6 10 0 20 M126 116 q6 10 0 20 M142 102 q5 10 0 20", fill: "none", stroke: "#9fd6f8", strokeWidth: "3", strokeLinecap: "round" })));
    return (React.createElement("g", null,
        React.createElement("path", { d: "M104 74 Q120 112 104 152", fill: "none", stroke: "#3e9fe0", strokeWidth: "4", strokeLinecap: "round" }),
        React.createElement("path", { d: "M112 124 Q128 122 132 138 Q118 140 112 124 Z", fill: "#3e9fe0" }),
        React.createElement("circle", { cx: "66", cy: "100", r: "13", fill: "#fff" }),
        React.createElement("circle", { cx: "64", cy: "101", r: "9", fill: "#173a55" }),
        React.createElement("circle", { cx: "67", cy: "97", r: "3.2", fill: "#fff" }),
        React.createElement("ellipse", { cx: "74", cy: "124", rx: "9", ry: "5.5", fill: "#ff9db0", opacity: "0.65" }),
        React.createElement("path", { d: "M33 118 q6 6 12 0", fill: "none", stroke: "#173a55", strokeWidth: "2.6", strokeLinecap: "round" })));
}
function Otter({ part }) {
    if (part === 'back')
        return (React.createElement("g", null,
            React.createElement("path", { d: "M142 170 Q176 168 174 146", fill: "none", stroke: "#7e5539", strokeWidth: "14", strokeLinecap: "round" }),
            React.createElement("ellipse", { cx: "100", cy: "158", rx: "44", ry: "31", fill: "#8e6143" }),
            React.createElement("ellipse", { cx: "100", cy: "162", rx: "27", ry: "21", fill: "#d9b99a" })));
    return (React.createElement("g", null,
        React.createElement("ellipse", { cx: "80", cy: "186", rx: "14", ry: "8", fill: "#7e5539" }),
        React.createElement("ellipse", { cx: "120", cy: "186", rx: "14", ry: "8", fill: "#7e5539" }),
        React.createElement("ellipse", { cx: "100", cy: "154", rx: "15", ry: "11", fill: "#f3e6d6", stroke: "#c9a37e", strokeWidth: "2" }),
        React.createElement("path", { d: "M89 154 h22 M100 144 v20", stroke: "#c9a37e", strokeWidth: "1.6" }),
        React.createElement("ellipse", { cx: "82", cy: "152", rx: "9", ry: "11", fill: "#7e5539" }),
        React.createElement("ellipse", { cx: "118", cy: "152", rx: "9", ry: "11", fill: "#7e5539" }),
        React.createElement("circle", { cx: "58", cy: "66", r: "11", fill: "#8e6143" }),
        React.createElement("circle", { cx: "142", cy: "66", r: "11", fill: "#8e6143" }),
        React.createElement("circle", { cx: "100", cy: "98", r: "53", fill: "#9b6b4b" }),
        React.createElement("ellipse", { cx: "100", cy: "108", rx: "40", ry: "34", fill: "#ecd9c3" }),
        React.createElement("ellipse", { cx: "100", cy: "110", rx: "9", ry: "6.5", fill: "#3a2a22" }),
        React.createElement("path", { d: "M58 118 h20 M58 126 l20 -4 M142 118 h-20 M142 126 l-20 -4", stroke: "#7a573c", strokeWidth: "1.8", strokeLinecap: "round" }),
        React.createElement(Face, { y: 96, gap: 20 }),
        React.createElement(Smile, { y: 119, color: "#3a2a22" })));
}
function Seal({ part }) {
    if (part === 'back')
        return (React.createElement("g", null,
            React.createElement("path", { d: "M50 150 Q50 50 100 48 Q150 50 150 150 Q150 180 100 180 Q50 180 50 150 Z", fill: "#c3ced9" }),
            React.createElement("circle", { cx: "74", cy: "140", r: "4", fill: "#a7b6c4" }),
            React.createElement("circle", { cx: "128", cy: "150", r: "5", fill: "#a7b6c4" }),
            React.createElement("circle", { cx: "118", cy: "62", r: "4", fill: "#a7b6c4" })));
    return (React.createElement("g", null,
        React.createElement("ellipse", { cx: "54", cy: "160", rx: "22", ry: "10", fill: "#9fb0c0", transform: "rotate(-35 54 160)" }),
        React.createElement("ellipse", { cx: "146", cy: "160", rx: "22", ry: "10", fill: "#9fb0c0", transform: "rotate(35 146 160)" }),
        React.createElement("ellipse", { cx: "100", cy: "184", rx: "26", ry: "7", fill: "#9fb0c0" }),
        React.createElement("ellipse", { cx: "100", cy: "118", rx: "20", ry: "14", fill: "#e6edf3" }),
        React.createElement("ellipse", { cx: "100", cy: "112", rx: "7.5", ry: "5.5", fill: "#2e3742" }),
        React.createElement("circle", { cx: "90", cy: "120", r: "1.8", fill: "#6c7a88" }),
        React.createElement("circle", { cx: "110", cy: "120", r: "1.8", fill: "#6c7a88" }),
        React.createElement("circle", { cx: "86", cy: "126", r: "1.8", fill: "#6c7a88" }),
        React.createElement("circle", { cx: "114", cy: "126", r: "1.8", fill: "#6c7a88" }),
        React.createElement(Face, { y: 98, gap: 22, dark: "#2e3742" })));
}
function Dino({ part }) {
    if (part === 'back')
        return (React.createElement("g", null,
            React.createElement("path", { d: "M146 160 Q190 156 186 120", fill: "none", stroke: "#6dbb6b", strokeWidth: "16", strokeLinecap: "round" }),
            React.createElement("path", { d: "M168 150 l12 -6 l-2 12 Z M180 132 l12 -2 l-6 10 Z", fill: "#f6c94d" }),
            React.createElement("path", { d: "M150 82 l14 -4 l-6 14 Z M152 104 l15 0 l-9 12 Z M146 126 l14 4 l-11 10 Z", fill: "#f6c94d" }),
            React.createElement("ellipse", { cx: "100", cy: "158", rx: "45", ry: "31", fill: "#6dbb6b" }),
            React.createElement("ellipse", { cx: "100", cy: "164", rx: "27", ry: "20", fill: "#e5f3c8" })));
    return (React.createElement("g", null,
        React.createElement(Paws, { color: "#5fae5d" }),
        React.createElement("circle", { cx: "100", cy: "96", r: "55", fill: "#7cc77a" }),
        React.createElement("circle", { cx: "74", cy: "66", r: "6", fill: "#5fae5d" }),
        React.createElement("circle", { cx: "128", cy: "60", r: "4.5", fill: "#5fae5d" }),
        React.createElement("circle", { cx: "136", cy: "76", r: "3.5", fill: "#5fae5d" }),
        React.createElement("ellipse", { cx: "100", cy: "118", rx: "28", ry: "16", fill: "#a5dc8e" }),
        React.createElement("circle", { cx: "92", cy: "112", r: "2.4", fill: "#3d7a3c" }),
        React.createElement("circle", { cx: "108", cy: "112", r: "2.4", fill: "#3d7a3c" }),
        React.createElement(Face, { y: 92, gap: 22, dark: "#21412a" }),
        React.createElement(Smile, { y: 121, color: "#21412a" })));
}
function Owl({ part }) {
    if (part === 'back')
        return (React.createElement("g", null,
            React.createElement("path", { d: "M52 62 L60 30 L80 52 Z", fill: "#8f6a4c" }),
            React.createElement("path", { d: "M148 62 L140 30 L120 52 Z", fill: "#8f6a4c" }),
            React.createElement("path", { d: "M48 120 Q48 48 100 46 Q152 48 152 120 Q152 182 100 182 Q48 182 48 120 Z", fill: "#a47b58" }),
            React.createElement("ellipse", { cx: "100", cy: "148", rx: "30", ry: "28", fill: "#f1dfc4" }),
            React.createElement("path", { d: "M86 140 q4 4 8 0 M106 140 q4 4 8 0 M96 154 q4 4 8 0", fill: "none", stroke: "#d4b78f", strokeWidth: "2.4", strokeLinecap: "round" })));
    return (React.createElement("g", null,
        React.createElement("ellipse", { cx: "54", cy: "138", rx: "14", ry: "30", fill: "#8f6a4c", transform: "rotate(14 54 138)" }),
        React.createElement("ellipse", { cx: "146", cy: "138", rx: "14", ry: "30", fill: "#8f6a4c", transform: "rotate(-14 146 138)" }),
        React.createElement("path", { d: "M84 180 l-6 8 M84 180 l0 9 M84 180 l6 8 M116 180 l-6 8 M116 180 l0 9 M116 180 l6 8", stroke: "#f3a13a", strokeWidth: "3.5", strokeLinecap: "round" }),
        React.createElement("circle", { cx: "78", cy: "98", r: "22", fill: "#fff8ec" }),
        React.createElement("circle", { cx: "122", cy: "98", r: "22", fill: "#fff8ec" }),
        React.createElement("circle", { cx: "78", cy: "100", r: "11", fill: "#2b2320" }),
        React.createElement("circle", { cx: "122", cy: "100", r: "11", fill: "#2b2320" }),
        React.createElement("circle", { cx: "82", cy: "95", r: "3.6", fill: "#fff" }),
        React.createElement("circle", { cx: "126", cy: "95", r: "3.6", fill: "#fff" }),
        React.createElement("path", { d: "M93 116 L107 116 L100 128 Z", fill: "#f3a13a" }),
        React.createElement("ellipse", { cx: "62", cy: "124", rx: "8", ry: "5", fill: "#ff9db0", opacity: "0.6" }),
        React.createElement("ellipse", { cx: "138", cy: "124", rx: "8", ry: "5", fill: "#ff9db0", opacity: "0.6" })));
}
const BODIES = {
    bear: Bear,
    rabbit: Rabbit,
    cat: Cat,
    dog: Dog,
    fish: Fish,
    otter: Otter,
    seal: Seal,
    dino: Dino,
    owl: Owl,
};
// ---------- 服裝 ----------
function Outfit({ id, pet }) {
    const t = pet.top;
    const e = pet.eye;
    const n = pet.neck;
    const sx = pet.w;
    const slot = OUTFITS.find((o) => o.id === id)?.slot;
    const x0 = slot === 'face' ? pet.ex ?? 100 : slot === 'neck' ? pet.nx ?? 100 : pet.hx ?? 100;
    const at = (y) => `translate(${x0} ${y}) scale(${sx}) translate(-100 0)`;
    const [hx, hy] = pet.hold ?? [150, 152];
    const hold = `translate(${hx} ${hy})`;
    switch (id) {
        case 'bow':
            return (React.createElement("g", { transform: at(t) },
                React.createElement("path", { d: "M120 4 L100 14 L120 24 Q134 14 120 4 Z M80 4 L100 14 L80 24 Q66 14 80 4 Z", fill: "#ff7aa2", transform: "translate(22 -4) rotate(18 100 14)" }),
                React.createElement("circle", { cx: "122", cy: "11", r: "6", fill: "#ff4f86" })));
        case 'strawhat':
            return (React.createElement("g", { transform: at(t) },
                React.createElement("ellipse", { cx: "100", cy: "8", rx: "68", ry: "13", fill: "#e8c46a" }),
                React.createElement("path", { d: "M66 6 Q68 -30 100 -30 Q132 -30 134 6 Z", fill: "#f2d27c" }),
                React.createElement("path", { d: "M67 0 Q100 8 133 0 L134 6 Q100 14 66 6 Z", fill: "#e2514a" }),
                React.createElement("path", { d: "M80 -14 h40 M76 -4 h48", stroke: "#d9b257", strokeWidth: "2" })));
        case 'gradcap':
            return (React.createElement("g", { transform: at(t) },
                React.createElement("path", { d: "M74 -6 h52 v16 q-26 8 -52 0 Z", fill: "#2a2d3a" }),
                React.createElement("path", { d: "M100 -28 L156 -10 L100 8 L44 -10 Z", fill: "#363a4b" }),
                React.createElement("circle", { cx: "100", cy: "-10", r: "4", fill: "#f5c542" }),
                React.createElement("path", { d: "M100 -10 L148 -2 L148 22", fill: "none", stroke: "#f5c542", strokeWidth: "3" }),
                React.createElement("path", { d: "M143 22 h10 l-2 12 h-6 Z", fill: "#f5c542" })));
        case 'crown':
            return (React.createElement("g", { transform: at(t) },
                React.createElement("path", { d: "M70 10 L66 -26 L84 -8 L100 -32 L116 -8 L134 -26 L130 10 Z", fill: "#f7c948", stroke: "#e0a82e", strokeWidth: "3", strokeLinejoin: "round" }),
                React.createElement("rect", { x: "70", y: "4", width: "60", height: "9", rx: "3", fill: "#e0a82e" }),
                React.createElement("circle", { cx: "100", cy: "-6", r: "5", fill: "#ff5b7f" }),
                React.createElement("circle", { cx: "82", cy: "0", r: "3.6", fill: "#5bc0ff" }),
                React.createElement("circle", { cx: "118", cy: "0", r: "3.6", fill: "#5bc0ff" })));
        case 'wizard':
            return (React.createElement("g", { transform: at(t) },
                React.createElement("ellipse", { cx: "100", cy: "8", rx: "50", ry: "10", fill: "#4d3aa8" }),
                React.createElement("path", { d: "M70 8 Q86 -40 112 -62 Q108 -30 130 8 Z", fill: "#6a52d6" }),
                React.createElement("path", { d: "M98 -20 l3 7 l7 1 l-5 5 l1 7 l-6 -3 l-6 3 l1 -7 l-5 -5 l7 -1 Z", fill: "#ffd95a" }),
                React.createElement("circle", { cx: "114", cy: "-2", r: "2.6", fill: "#ffd95a" }),
                React.createElement("circle", { cx: "84", cy: "-6", r: "2", fill: "#ffd95a" })));
        case 'flowers':
            return (React.createElement("g", { transform: at(t + 4) },
                React.createElement("path", { d: "M58 10 Q100 -10 142 10", fill: "none", stroke: "#5aa95a", strokeWidth: "5", strokeLinecap: "round" }),
                [
                    [62, 8, '#ff8fb1'],
                    [80, 0, '#ffd166'],
                    [100, -4, '#ff8fb1'],
                    [120, 0, '#9ad0ff'],
                    [138, 8, '#ffd166'],
                ].map(([x, y, c], i) => (React.createElement("g", { key: i },
                    [0, 72, 144, 216, 288].map((a) => (React.createElement("circle", { key: a, cx: x + 6 * Math.cos((a * Math.PI) / 180), cy: y + 6 * Math.sin((a * Math.PI) / 180), r: "5", fill: c }))),
                    React.createElement("circle", { cx: x, cy: y, r: "3.6", fill: "#fff6c9" }))))));
        case 'beanie':
            return (React.createElement("g", { transform: at(t) },
                React.createElement("path", { d: "M60 12 Q60 -36 100 -36 Q140 -36 140 12 Z", fill: "#5ec2b7" }),
                React.createElement("rect", { x: "56", y: "4", width: "88", height: "16", rx: "8", fill: "#3fa79c" }),
                React.createElement("path", { d: "M70 4 v16 M84 4 v16 M98 4 v16 M112 4 v16 M126 4 v16", stroke: "#329083", strokeWidth: "2.4" }),
                React.createElement("circle", { cx: "100", cy: "-40", r: "10", fill: "#fff4e8" })));
        case 'headphones':
            return (React.createElement("g", { transform: at(e - 4) },
                React.createElement("path", { d: "M48 6 Q48 -62 100 -62 Q152 -62 152 6", fill: "none", stroke: "#38404f", strokeWidth: "9", strokeLinecap: "round" }),
                React.createElement("rect", { x: "34", y: "-10", width: "22", height: "34", rx: "10", fill: "#ff6b6b" }),
                React.createElement("rect", { x: "144", y: "-10", width: "22", height: "34", rx: "10", fill: "#ff6b6b" })));
        case 'glasses':
            return (React.createElement("g", { transform: at(e) },
                React.createElement("circle", { cx: "78", cy: "0", r: "15", fill: "rgba(255,255,255,0.25)", stroke: "#5b3a29", strokeWidth: "4" }),
                React.createElement("circle", { cx: "122", cy: "0", r: "15", fill: "rgba(255,255,255,0.25)", stroke: "#5b3a29", strokeWidth: "4" }),
                React.createElement("path", { d: "M93 0 Q100 -6 107 0", fill: "none", stroke: "#5b3a29", strokeWidth: "4" })));
        case 'sunglasses':
            return (React.createElement("g", { transform: at(e) },
                React.createElement("path", { d: "M62 -9 h32 v8 q0 13 -16 13 q-16 0 -16 -13 Z M106 -9 h32 v8 q0 13 -16 13 q-16 0 -16 -13 Z", fill: "#1f2430", fillOpacity: "0.88" }),
                React.createElement("path", { d: "M94 -6 h12", stroke: "#1f2430", strokeWidth: "4" }),
                React.createElement("path", { d: "M64 -6 l8 0 M112 -6 l8 0", stroke: "#fff", strokeWidth: "3", strokeLinecap: "round", opacity: "0.7" })));
        case 'scarf':
            return (React.createElement("g", { transform: at(n - 8) },
                React.createElement("path", { d: "M58 0 Q100 18 142 0 L144 14 Q100 32 56 14 Z", fill: "#e8474a" }),
                React.createElement("path", { d: "M118 16 l14 30 l-16 4 l-10 -28 Z", fill: "#d23a3e" }),
                React.createElement("path", { d: "M70 6 v10 M86 10 v10 M102 12 v10 M118 10 v10", stroke: "#fff", strokeWidth: "3", opacity: "0.55" })));
        case 'bowtie':
            return (React.createElement("g", { transform: at(n - 4) },
                React.createElement("path", { d: "M100 6 L78 -6 L78 18 Z M100 6 L122 -6 L122 18 Z", fill: "#3b4cc0" }),
                React.createElement("circle", { cx: "100", cy: "6", r: "6", fill: "#2b3a9e" }),
                React.createElement("circle", { cx: "86", cy: "2", r: "2", fill: "#fff", opacity: "0.7" }),
                React.createElement("circle", { cx: "114", cy: "10", r: "2", fill: "#fff", opacity: "0.7" })));
        case 'bell':
            return (React.createElement("g", { transform: at(n - 8) },
                React.createElement("path", { d: "M62 0 Q100 14 138 0", fill: "none", stroke: "#e2514a", strokeWidth: "7", strokeLinecap: "round" }),
                React.createElement("circle", { cx: "100", cy: "18", r: "11", fill: "#f7c948", stroke: "#e0a82e", strokeWidth: "2.5" }),
                React.createElement("path", { d: "M92 18 h16 M100 20 v8", stroke: "#a87a1e", strokeWidth: "2.4", strokeLinecap: "round" })));
        case 'santa':
            return (React.createElement("g", { transform: at(t) },
                React.createElement("path", { d: "M64 10 Q70 -34 108 -38 Q140 -36 150 -6 L138 0 Q130 -20 112 -18 Q120 0 136 10 Z", fill: "#e2403c" }),
                React.createElement("rect", { x: "60", y: "2", width: "80", height: "16", rx: "8", fill: "#fff" }),
                React.createElement("circle", { cx: "146", cy: "-6", r: "9", fill: "#fff" })));
        case 'chef':
            return (React.createElement("g", { transform: at(t) },
                React.createElement("rect", { x: "72", y: "-6", width: "56", height: "20", rx: "4", fill: "#fff", stroke: "#e3e3e3", strokeWidth: "2" }),
                React.createElement("circle", { cx: "80", cy: "-18", r: "16", fill: "#fff", stroke: "#e3e3e3", strokeWidth: "2" }),
                React.createElement("circle", { cx: "100", cy: "-26", r: "18", fill: "#fff", stroke: "#e3e3e3", strokeWidth: "2" }),
                React.createElement("circle", { cx: "120", cy: "-18", r: "16", fill: "#fff", stroke: "#e3e3e3", strokeWidth: "2" }),
                React.createElement("rect", { x: "74", y: "-10", width: "52", height: "12", fill: "#fff" })));
        case 'party':
            return (React.createElement("g", { transform: at(t) },
                React.createElement("g", { transform: "rotate(14 100 0)" },
                    React.createElement("path", { d: "M80 10 L104 -50 L128 10 Z", fill: "#7b5bd6" }),
                    React.createElement("path", { d: "M88 -10 L120 -10 M94 -26 L114 -26 M84 2 L124 2", stroke: "#ffd95a", strokeWidth: "5" }),
                    React.createElement("circle", { cx: "104", cy: "-52", r: "8", fill: "#ff7aa2" }))));
        case 'sakura':
            return (React.createElement("g", { transform: at(t + 10) },
                [0, 72, 144, 216, 288].map((a) => (React.createElement("ellipse", { key: a, cx: 132 + 9 * Math.cos((a * Math.PI) / 180), cy: 6 + 9 * Math.sin((a * Math.PI) / 180), rx: "8", ry: "6", fill: "#ffb7cc", transform: `rotate(${a} ${132 + 9 * Math.cos((a * Math.PI) / 180)} ${6 + 9 * Math.sin((a * Math.PI) / 180)})` }))),
                React.createElement("circle", { cx: "132", cy: "6", r: "4", fill: "#ff7aa2" }),
                React.createElement("rect", { x: "108", y: "18", width: "30", height: "6", rx: "3", fill: "#f2b53a", transform: "rotate(-20 123 21)" })));
        case 'heartglasses': {
            const heart = (cx) => `M${cx} 9 C${cx - 15} -1 ${cx - 13} -13 ${cx - 6} -13 C${cx - 3} -13 ${cx} -10 ${cx} -8 C${cx} -10 ${cx + 3} -13 ${cx + 6} -13 C${cx + 13} -13 ${cx + 15} -1 ${cx} 9 Z`;
            return (React.createElement("g", { transform: at(e) },
                React.createElement("path", { d: heart(78), fill: "#ff5b8a", fillOpacity: "0.55", stroke: "#e8336d", strokeWidth: "3", strokeLinejoin: "round" }),
                React.createElement("path", { d: heart(122), fill: "#ff5b8a", fillOpacity: "0.55", stroke: "#e8336d", strokeWidth: "3", strokeLinejoin: "round" }),
                React.createElement("path", { d: "M91 -5 q9 -5 18 0", fill: "none", stroke: "#e8336d", strokeWidth: "3" })));
        }
        case 'starstickers':
            return (React.createElement("g", { transform: at(e + 14), fill: "#ffd23f", stroke: "#f2a812", strokeWidth: "1.5", strokeLinejoin: "round" },
                React.createElement("path", { d: "M62 -8 l3 6 6 1 -4.5 4 1 6 -5.5 -3 -5.5 3 1 -6 -4.5 -4 6 -1z" }),
                React.createElement("path", { d: "M138 -8 l3 6 6 1 -4.5 4 1 6 -5.5 -3 -5.5 3 1 -6 -4.5 -4 6 -1z" })));
        case 'pearls':
            return (React.createElement("g", { transform: at(n - 8) }, Array.from({ length: 11 }, (_, i) => {
                const a = Math.PI * (0.15 + (0.7 * i) / 10);
                return React.createElement("circle", { key: i, cx: 100 - 44 * Math.cos(a), cy: -4 + 20 * Math.sin(a), r: "5", fill: "#fffaf2", stroke: "#e6d9c6", strokeWidth: "1.5" });
            })));
        case 'medal':
            return (React.createElement("g", { transform: at(n - 10) },
                React.createElement("path", { d: "M78 -4 L96 26 L104 26 L122 -4 L110 -4 L100 14 L90 -4 Z", fill: "#3b6fe0" }),
                React.createElement("circle", { cx: "100", cy: "34", r: "13", fill: "#f7c948", stroke: "#e0a82e", strokeWidth: "3" }),
                React.createElement("path", { d: "M100 27 l2.5 5 5.5.8 -4 3.8 1 5.4 -5 -2.6 -5 2.6 1 -5.4 -4 -3.8 5.5 -.8z", fill: "#fff6c9" })));
        case 'tie':
            return (React.createElement("g", { transform: at(n - 6) },
                React.createElement("path", { d: "M92 0 h16 l-3 10 h-10 z", fill: "#2b3a9e" }),
                React.createElement("path", { d: "M95 10 h10 l6 30 l-11 10 l-11 -10 z", fill: "#3b4cc0" }),
                React.createElement("path", { d: "M97 18 l10 6 M95 30 l13 7", stroke: "#f2b53a", strokeWidth: "3" })));
        case 'book':
            return (React.createElement("g", { transform: `${hold} rotate(-12)` },
                React.createElement("rect", { x: "-18", y: "-24", width: "36", height: "44", rx: "4", fill: "#2f8f5b" }),
                React.createElement("rect", { x: "-14", y: "-20", width: "28", height: "36", rx: "2", fill: "#fffaf0" }),
                React.createElement("path", { d: "M-8 -10 h16 M-8 -2 h16 M-8 6 h10", stroke: "#8fbfa4", strokeWidth: "2.5", strokeLinecap: "round" }),
                React.createElement("path", { d: "M6 -24 v14 l4 -3 4 3 v-14", fill: "#e2403c" })));
        case 'balloon':
            return (React.createElement("g", { transform: hold },
                React.createElement("path", { d: "M0 0 Q-8 -30 6 -58", fill: "none", stroke: "#777", strokeWidth: "2" }),
                React.createElement("ellipse", { cx: "8", cy: "-82", rx: "20", ry: "24", fill: "#ff5b5b" }),
                React.createElement("path", { d: "M4 -58 l4 -6 l4 6 z", fill: "#e23e3e" }),
                React.createElement("ellipse", { cx: "0", cy: "-90", rx: "5", ry: "8", fill: "#fff", opacity: "0.5" })));
        case 'icecream':
            return (React.createElement("g", { transform: `${hold} rotate(10)` },
                React.createElement("path", { d: "M-12 -8 L0 26 L12 -8 Z", fill: "#e8b46a" }),
                React.createElement("path", { d: "M-8 0 l14 8 M-10 -6 l18 10", stroke: "#c98d3e", strokeWidth: "1.6" }),
                React.createElement("circle", { cx: "0", cy: "-14", r: "13", fill: "#ffc2d4" }),
                React.createElement("circle", { cx: "-6", cy: "-28", r: "10", fill: "#a6e3c8" }),
                React.createElement("circle", { cx: "6", cy: "-28", r: "10", fill: "#fff0b3" }),
                React.createElement("circle", { cx: "4", cy: "-40", r: "4", fill: "#e2403c" })));
        case 'wand':
            return (React.createElement("g", { transform: `${hold} rotate(20)` },
                React.createElement("rect", { x: "-3", y: "-40", width: "6", height: "56", rx: "3", fill: "#5b4bd8" }),
                React.createElement("path", { d: "M0 -62 l6 12 13 2 -9.5 9 2.3 13 -11.8 -6.2 -11.8 6.2 2.3 -13 -9.5 -9 13 -2z", fill: "#ffd95a", stroke: "#f2a812", strokeWidth: "2" })));
        case 'bouquet':
            return (React.createElement("g", { transform: hold },
                React.createElement("path", { d: "M-14 -8 L0 26 L14 -8 Z", fill: "#9ad0ff" }),
                React.createElement("path", { d: "M0 -6 v-16 M-8 -8 l-6 -14 M8 -8 l6 -14", stroke: "#5aa95a", strokeWidth: "3", strokeLinecap: "round" }),
                React.createElement("circle", { cx: "0", cy: "-26", r: "8", fill: "#ff8fb1" }),
                React.createElement("circle", { cx: "-14", cy: "-24", r: "7", fill: "#ffd166" }),
                React.createElement("circle", { cx: "14", cy: "-24", r: "7", fill: "#ff7aa2" }),
                React.createElement("circle", { cx: "0", cy: "-26", r: "3", fill: "#fff6c9" })));
        case 'flag':
            return (React.createElement("g", { transform: `${hold} rotate(8)` },
                React.createElement("rect", { x: "-2", y: "-60", width: "4", height: "74", rx: "2", fill: "#8a5a32" }),
                React.createElement("path", { d: "M2 -58 L40 -46 L2 -32 Z", fill: "#ffd23f" }),
                React.createElement("path", { d: "M14 -49 l2 4 4.5 .6 -3.3 3 .8 4.4 -4 -2.1 -4 2.1 .8 -4.4 -3.3 -3 4.5 -.6z", fill: "#e2403c" })));
        default:
            return null;
    }
}
// ---------- 衣服（身上） ----------
// 畫在標準身體框（中心 100,158、半徑 46×32）裡，再依各寵物體型縮放，並只畫在頭部以下。
const BODY_E = 'M54 158 a46 32 0 1 0 92 0 a46 32 0 1 0 -92 0 Z';
function Garment({ id }) {
    if (id !== 'dress' && id !== 'overalls') {
        return (React.createElement("g", null,
            React.createElement("defs", null,
                React.createElement("clipPath", { id: "ge-body" },
                    React.createElement("path", { d: BODY_E }))),
            React.createElement("g", { clipPath: "url(#ge-body)" },
                React.createElement(GarmentArt, { id: id }))));
    }
    return React.createElement(GarmentArt, { id: id });
}
function GarmentArt({ id }) {
    switch (id) {
        case 'tshirt':
            return (React.createElement("g", null,
                React.createElement("path", { d: BODY_E, fill: "#4dabf7" }),
                React.createElement("path", { d: "M100 144 l3.5 7 7.7 1.1 -5.6 5.4 1.3 7.7 -6.9 -3.6 -6.9 3.6 1.3 -7.7 -5.6 -5.4 7.7 -1.1z", fill: "#fff3a6" }),
                React.createElement("path", { d: "M56 152 q-8 6 -6 16 M144 152 q8 6 6 16", stroke: "#3b8fd6", strokeWidth: "4", fill: "none", strokeLinecap: "round" })));
        case 'stripes':
            return (React.createElement("g", null,
                React.createElement("path", { d: BODY_E, fill: "#fff4e8" }),
                [134, 146, 158, 170, 182].map((y) => (React.createElement("rect", { key: y, x: "50", y: y, width: "100", height: "6", fill: "#e2553a", opacity: "0.85" })))));
        case 'hoodie':
            return (React.createElement("g", null,
                React.createElement("path", { d: BODY_E, fill: "#9775fa" }),
                React.createElement("path", { d: "M78 176 h44 v10 q-22 6 -44 0 z", fill: "#845ef7" }),
                React.createElement("path", { d: "M92 140 v18 M108 140 v18", stroke: "#fff", strokeWidth: "3", strokeLinecap: "round" }),
                React.createElement("circle", { cx: "92", cy: "160", r: "2.6", fill: "#fff" }),
                React.createElement("circle", { cx: "108", cy: "160", r: "2.6", fill: "#fff" })));
        case 'coat':
            return (React.createElement("g", null,
                React.createElement("path", { d: BODY_E, fill: "#c8955e" }),
                React.createElement("path", { d: "M100 128 L86 160 L100 192 L114 160 Z", fill: "#f4ead8" }),
                React.createElement("path", { d: "M100 128 L80 150 L92 168 Z M100 128 L120 150 L108 168 Z", fill: "#b07d48" }),
                React.createElement("path", { d: "M54 166 h92", stroke: "#8a5a32", strokeWidth: "6" }),
                React.createElement("rect", { x: "94", y: "161", width: "12", height: "10", rx: "2", fill: "none", stroke: "#e0b25a", strokeWidth: "3" }),
                React.createElement("circle", { cx: "80", cy: "176", r: "2.8", fill: "#6b4226" }),
                React.createElement("circle", { cx: "120", cy: "176", r: "2.8", fill: "#6b4226" })));
        case 'puffer':
            return (React.createElement("g", null,
                React.createElement("path", { d: BODY_E, fill: "#ff922b" }),
                [140, 152, 164, 176].map((y) => (React.createElement("path", { key: y, d: `M50 ${y} q50 8 100 0`, stroke: "#e8590c", strokeWidth: "3", fill: "none" }))),
                React.createElement("path", { d: "M100 126 v66", stroke: "#495057", strokeWidth: "3" }),
                React.createElement("rect", { x: "97", y: "146", width: "6", height: "8", rx: "1.5", fill: "#dee2e6" })));
        case 'raincoat':
            return (React.createElement("g", null,
                React.createElement("path", { d: BODY_E, fill: "#ffd43b" }),
                React.createElement("path", { d: "M100 126 v66", stroke: "#f08c00", strokeWidth: "3" }),
                [148, 164, 180].map((y) => (React.createElement("circle", { key: y, cx: "94", cy: y, r: "3.2", fill: "#f08c00" }))),
                React.createElement("path", { d: "M66 170 h14 M120 170 h14", stroke: "#f08c00", strokeWidth: "3", strokeLinecap: "round" })));
        case 'overalls':
            return (React.createElement("g", null,
                React.createElement("path", { d: "M54 164 a46 26 0 0 0 92 0 Z", fill: "#4c6ef5" }),
                React.createElement("path", { d: "M80 164 v-22 h40 v22", fill: "#4c6ef5" }),
                React.createElement("path", { d: "M80 144 L70 126 M120 144 L130 126", stroke: "#4c6ef5", strokeWidth: "7", strokeLinecap: "round" }),
                React.createElement("circle", { cx: "84", cy: "146", r: "3", fill: "#ffd43b" }),
                React.createElement("circle", { cx: "116", cy: "146", r: "3", fill: "#ffd43b" }),
                React.createElement("rect", { x: "92", y: "150", width: "16", height: "10", rx: "2", fill: "#364fc7" })));
        case 'yukata':
            return (React.createElement("g", null,
                React.createElement("path", { d: BODY_E, fill: "#3b5bdb" }),
                [[72, 150], [124, 146], [90, 182], [134, 176], [66, 176]].map(([x, y], i) => (React.createElement("circle", { key: i, cx: x, cy: y, r: "4", fill: "#fff", opacity: "0.8" }))),
                React.createElement("path", { d: "M80 128 L104 170 M120 128 L96 170", stroke: "#fff", strokeWidth: "5" }),
                React.createElement("rect", { x: "54", y: "164", width: "92", height: "12", fill: "#ff8787" }),
                React.createElement("path", { d: "M120 176 l10 14 l6 -4 z", fill: "#ff8787" })));
        case 'sailor':
            return (React.createElement("g", null,
                React.createElement("path", { d: BODY_E, fill: "#f8f9fa" }),
                React.createElement("path", { d: "M64 136 L100 166 L136 136 L136 128 L64 128 Z", fill: "#1c3a7a" }),
                React.createElement("path", { d: "M68 136 L100 162 L132 136", fill: "none", stroke: "#fff", strokeWidth: "2.5" }),
                React.createElement("path", { d: "M92 162 L100 172 L108 162 L104 180 L96 180 Z", fill: "#e03131" }),
                React.createElement("path", { d: "M54 182 h92", stroke: "#1c3a7a", strokeWidth: "6" })));
        case 'xmas':
            return (React.createElement("g", null,
                React.createElement("path", { d: BODY_E, fill: "#c92a2a" }),
                React.createElement("path", { d: "M54 146 h92 M54 178 h92", stroke: "#fff", strokeWidth: "5", strokeDasharray: "6 4" }),
                [76, 100, 124].map((x) => (React.createElement("path", { key: x, d: `M${x} 155 v14 M${x - 7} 162 h14 M${x - 5} 157 l10 10 M${x + 5} 157 l-10 10`, stroke: "#fff", strokeWidth: "2.2", strokeLinecap: "round" })))));
        case 'dress':
            return (React.createElement("g", null,
                React.createElement("path", { d: "M60 146 Q100 136 140 146 L156 192 Q100 202 44 192 Z", fill: "#ffa8c5" }),
                React.createElement("path", { d: "M44 192 q7 8 14 0 q7 8 14 0 q7 8 14 0 q7 8 14 0 q7 8 14 0 q7 8 14 0 q7 8 14 0 q7 8 14 0", fill: "none", stroke: "#fff", strokeWidth: "4" }),
                React.createElement("rect", { x: "62", y: "158", width: "76", height: "8", rx: "4", fill: "#f06595" }),
                React.createElement("circle", { cx: "100", cy: "162", r: "6", fill: "#fff0f6" })));
        case 'labcoat':
            return (React.createElement("g", null,
                React.createElement("path", { d: BODY_E, fill: "#ffffff", stroke: "#dee2e6", strokeWidth: "2" }),
                React.createElement("path", { d: "M100 126 L88 156 L100 192 L112 156 Z", fill: "#74c0fc" }),
                React.createElement("path", { d: "M100 126 L84 148 L94 166 Z M100 126 L116 148 L106 166 Z", fill: "#f1f3f5", stroke: "#dee2e6", strokeWidth: "1.5" }),
                React.createElement("rect", { x: "116", y: "166", width: "16", height: "12", rx: "2", fill: "none", stroke: "#adb5bd", strokeWidth: "2" }),
                React.createElement("path", { d: "M120 162 v8 M126 162 v8", stroke: "#4dabf7", strokeWidth: "2.5", strokeLinecap: "round" })));
        default:
            return null;
    }
}
function Clothing({ id, pet, clip = true }) {
    const b = pet.body ?? { cx: 100, cy: 158, rx: 46, ry: 32, clip: [0, 0, 200, 220] };
    const cid = `clip-${pet.id}-${id}`;
    const g = (React.createElement("g", { transform: `translate(${b.cx} ${b.cy}) scale(${b.rx / 46} ${b.ry / 32}) translate(-100 -158)` },
        React.createElement(Garment, { id: id })));
    if (!clip)
        return g;
    return (React.createElement("g", null,
        React.createElement("defs", null,
            React.createElement("clipPath", { id: cid },
                React.createElement("rect", { x: b.clip[0], y: b.clip[1], width: b.clip[2], height: b.clip[3] }))),
        React.createElement("g", { clipPath: `url(#${cid})` }, g)));
}
const SLOT_ORDER = ['body', 'neck', 'face', 'head', 'hold'];
/** 畫一隻寵物，可穿戴服裝。size 為像素寬高。 */
export function PetArt({ pet, equipped, size = 160, bounce = false, label, }) {
    const def = PETS.find((p) => p.id === pet) ?? PETS[0];
    const Body = BODIES[def.id] ?? Bear;
    const outfitIds = SLOT_ORDER.map((s) => equipped?.[s]).filter((x) => !!x);
    return (React.createElement("svg", { className: bounce ? 'pet-art bounce' : 'pet-art', viewBox: "0 -40 200 240", width: size, height: size * 1.2, role: "img", "aria-label": label ?? def.name },
        React.createElement("ellipse", { cx: "100", cy: "190", rx: "54", ry: "8", fill: "rgba(0,0,0,0.12)" }),
        React.createElement(Body, { part: "back" }),
        equipped?.body && React.createElement(Clothing, { id: equipped.body, pet: def }),
        React.createElement(Body, { part: "front" }),
        outfitIds
            .filter((id) => OUTFITS.find((o) => o.id === id)?.slot !== 'body')
            .map((id) => (React.createElement(Outfit, { key: id, id: id, pet: def })))));
}
/** 單獨畫一件服裝（商店縮圖用），各自取景放大。 */
const THUMB_VIEW = {
    bow: '84 -14 64 52',
    strawhat: '28 -66 144 144',
    gradcap: '40 -46 120 120',
    crown: '58 -50 84 84',
    wizard: '52 -70 96 96',
    flowers: '50 -43 100 100',
    beanie: '50 -60 100 100',
    headphones: '30 -88 136 136',
    glasses: '56 -44 88 88',
    sunglasses: '54 -44 92 92',
    scarf: '52 -27 96 96',
    bowtie: '76 -22 48 48',
    bell: '56 -33 88 88',
    santa: '50 -50 110 110',
    chef: '56 -60 88 88',
    party: '62 -66 84 84',
    sakura: '104 -12 48 48',
    heartglasses: '50 -40 100 100',
    starstickers: '46 -40 108 108',
    pearls: '50 -36 100 100',
    medal: '66 -18 68 68',
    tie: '70 -12 60 60',
    book: '-30 -32 60 60',
    balloon: '-40 -110 90 120',
    icecream: '-30 -50 64 80',
    wand: '-32 -70 64 96',
    bouquet: '-28 -38 56 68',
    flag: '-10 -66 60 82',
};
export function OutfitThumb({ id, size = 64 }) {
    if (OUTFITS.find((o) => o.id === id)?.slot === 'body') {
        return (React.createElement("svg", { viewBox: "44 116 112 90", width: size, height: size, "aria-hidden": "true" },
            React.createElement(Clothing, { id: id, pet: { id: 'thumb', name: '', top: 0, eye: 0, neck: 0, w: 1 }, clip: false })));
    }
    const raw = { id: 'x', name: '', top: 0, eye: 0, neck: 0, w: 1 };
    const shift = { ...raw, neck: 8, eye: 4 };
    const neckShift = { scarf: 8, bell: 8, bowtie: 4, pearls: 8, medal: 10, tie: 6 };
    const fake = id in neckShift ? { ...raw, neck: neckShift[id] } : id === 'headphones' ? shift : id === 'sakura' ? { ...raw, top: -10 } : id === 'starstickers' ? { ...raw, eye: -14 } : { ...raw, hold: [0, 0] };
    return (React.createElement("svg", { viewBox: THUMB_VIEW[id] ?? '0 -60 200 200', width: size, height: size, "aria-hidden": "true" },
        React.createElement(Outfit, { id: id, pet: fake })));
}
// ---------- 寵物頁背景（可兌換） ----------
export const BACKGROUNDS = [
    { id: 'default', name: '暖陽漸層', free: true },
    { id: 'sakura', name: '櫻花公園' },
    { id: 'ocean', name: '海底世界' },
    { id: 'night', name: '星空夜晚' },
    { id: 'library', name: '溫馨圖書館' },
    { id: 'beach', name: '夏日海灘' },
    { id: 'snow', name: '雪地小屋' },
    { id: 'rainbow', name: '彩虹草原' },
    { id: 'classroom', name: '教室黑板' },
];
function rng(seed) {
    let x = seed;
    return () => {
        x = (x * 16807) % 2147483647;
        return x / 2147483647;
    };
}
function Scene({ id }) {
    const r = rng(id.length * 977 + 13);
    switch (id) {
        case 'sakura':
            return (React.createElement(React.Fragment, null,
                React.createElement("rect", { width: "400", height: "260", fill: "#ffe3ec" }),
                React.createElement("circle", { cx: "330", cy: "50", r: "26", fill: "#fff4c9" }),
                React.createElement("path", { d: "M0 200 Q120 170 240 196 T400 186 V260 H0Z", fill: "#a8dc9a" }),
                React.createElement("path", { d: "M0 222 Q160 204 400 224 V260 H0Z", fill: "#8ccf7c" }),
                React.createElement("rect", { x: "40", y: "90", width: "12", height: "120", fill: "#8a5a3c" }),
                React.createElement("circle", { cx: "46", cy: "80", r: "44", fill: "#ffb7cc" }),
                React.createElement("circle", { cx: "16", cy: "104", r: "28", fill: "#ffc8d7" }),
                React.createElement("circle", { cx: "80", cy: "102", r: "30", fill: "#ffa6c0" }),
                Array.from({ length: 22 }, (_, i) => (React.createElement("ellipse", { key: i, cx: r() * 400, cy: r() * 200, rx: "4", ry: "2.6", fill: "#ff9ab8", opacity: "0.8", transform: `rotate(${r() * 180} 0 0)` })))));
        case 'ocean':
            return (React.createElement(React.Fragment, null,
                React.createElement("defs", null,
                    React.createElement("linearGradient", { id: "bg-ocean", x1: "0", y1: "0", x2: "0", y2: "1" },
                        React.createElement("stop", { offset: "0", stopColor: "#5fd0f5" }),
                        React.createElement("stop", { offset: "1", stopColor: "#1c5fa8" }))),
                React.createElement("rect", { width: "400", height: "260", fill: "url(#bg-ocean)" }),
                React.createElement("path", { d: "M0 230 Q100 214 200 230 T400 226 V260 H0Z", fill: "#f2d79b" }),
                [30, 70, 330, 370].map((x, i) => (React.createElement("path", { key: x, d: `M${x} 236 q-12 -30 0 -60 q12 -30 0 -60`, fill: "none", stroke: i % 2 ? '#3fae6a' : '#5cc77e', strokeWidth: "8", strokeLinecap: "round" }))),
                Array.from({ length: 16 }, (_, i) => (React.createElement("circle", { key: i, cx: r() * 400, cy: r() * 200, r: 2 + r() * 6, fill: "none", stroke: "#e6fbff", strokeWidth: "2", opacity: "0.7" }))),
                React.createElement("path", { d: "M300 240 l8 -14 8 14 z M286 244 l6 -10 6 10z", fill: "#ff8a7a" })));
        case 'night':
            return (React.createElement(React.Fragment, null,
                React.createElement("rect", { width: "400", height: "260", fill: "#1d2353" }),
                React.createElement("circle", { cx: "320", cy: "56", r: "28", fill: "#fff3c4" }),
                React.createElement("circle", { cx: "332", cy: "48", r: "26", fill: "#1d2353" }),
                Array.from({ length: 40 }, (_, i) => (React.createElement("circle", { key: i, cx: r() * 400, cy: r() * 180, r: 0.8 + r() * 1.8, fill: "#fff", opacity: 0.5 + r() * 0.5 }))),
                React.createElement("path", { d: "M0 210 Q100 180 200 206 T400 196 V260 H0Z", fill: "#2b356f" }),
                React.createElement("path", { d: "M0 232 Q180 214 400 236 V260 H0Z", fill: "#232c5e" })));
        case 'library':
            return (React.createElement(React.Fragment, null,
                React.createElement("rect", { width: "400", height: "260", fill: "#f3e3c8" }),
                [0, 1, 2].map((row) => (React.createElement("g", { key: row },
                    React.createElement("rect", { x: "0", y: 30 + row * 62, width: "400", height: "8", fill: "#a8733f" }),
                    Array.from({ length: 26 }, (_, i) => {
                        const hgt = 30 + r() * 18;
                        const colors = ['#e2553a', '#2f62e6', '#2f8f5b', '#f2b53a', '#7b5bd6', '#c2337a'];
                        return React.createElement("rect", { key: i, x: 6 + i * 15.2, y: 30 + row * 62 - hgt, width: "12", height: hgt, rx: "2", fill: colors[Math.floor(r() * colors.length)], opacity: "0.85" });
                    })))),
                React.createElement("rect", { x: "0", y: "206", width: "400", height: "54", fill: "#c8945c" }),
                React.createElement("rect", { x: "0", y: "206", width: "400", height: "6", fill: "#a8733f" })));
        case 'beach':
            return (React.createElement(React.Fragment, null,
                React.createElement("rect", { width: "400", height: "260", fill: "#9fe0ff" }),
                React.createElement("circle", { cx: "70", cy: "56", r: "30", fill: "#ffd95a" }),
                React.createElement("path", { d: "M0 150 Q50 140 100 150 T200 150 T300 150 T400 150 V200 H0Z", fill: "#3aaee0" }),
                React.createElement("path", { d: "M0 170 Q50 160 100 170 T200 170 T300 170 T400 170", fill: "none", stroke: "#e6faff", strokeWidth: "4" }),
                React.createElement("path", { d: "M0 196 Q200 176 400 200 V260 H0Z", fill: "#f6dc9c" }),
                React.createElement("path", { d: "M330 196 q4 -60 -10 -110", fill: "none", stroke: "#8a5a3c", strokeWidth: "9", strokeLinecap: "round" }),
                React.createElement("path", { d: "M320 90 q-40 -10 -60 14 M320 90 q30 -24 60 -6 M320 90 q-10 -30 -40 -36 M320 90 q24 4 40 30", fill: "none", stroke: "#3fae6a", strokeWidth: "10", strokeLinecap: "round" })));
        case 'snow':
            return (React.createElement(React.Fragment, null,
                React.createElement("rect", { width: "400", height: "260", fill: "#cfe6f7" }),
                React.createElement("path", { d: "M0 190 Q100 150 220 186 T400 170 V260 H0Z", fill: "#fff" }),
                React.createElement("path", { d: "M0 226 Q200 206 400 230 V260 H0Z", fill: "#eef6fc" }),
                React.createElement("rect", { x: "300", y: "128", width: "64", height: "50", fill: "#c46a46" }),
                React.createElement("path", { d: "M292 132 L332 98 L372 132 Z", fill: "#fff" }),
                React.createElement("rect", { x: "324", y: "150", width: "16", height: "28", fill: "#6b3a24" }),
                React.createElement("rect", { x: "342", y: "140", width: "14", height: "12", fill: "#ffd775" }),
                Array.from({ length: 34 }, (_, i) => (React.createElement("circle", { key: i, cx: r() * 400, cy: r() * 220, r: 1.5 + r() * 2.5, fill: "#fff" })))));
        case 'rainbow':
            return (React.createElement(React.Fragment, null,
                React.createElement("rect", { width: "400", height: "260", fill: "#d6f1ff" }),
                ['#ff6b6b', '#ffa94d', '#ffd43b', '#69db7c', '#4dabf7', '#9775fa'].map((c, i) => (React.createElement("path", { key: c, d: `M${40 + i * 12} 220 A${160 - i * 12} ${160 - i * 12} 0 0 1 ${360 - i * 12} 220`, fill: "none", stroke: c, strokeWidth: "12", opacity: "0.8" }))),
                React.createElement("ellipse", { cx: "70", cy: "196", rx: "44", ry: "18", fill: "#fff" }),
                React.createElement("ellipse", { cx: "330", cy: "196", rx: "44", ry: "18", fill: "#fff" }),
                React.createElement("path", { d: "M0 204 Q200 184 400 206 V260 H0Z", fill: "#8ad17a" }),
                Array.from({ length: 18 }, (_, i) => (React.createElement("circle", { key: i, cx: r() * 400, cy: 214 + r() * 40, r: "3.5", fill: ['#ff8fb1', '#ffd166', '#fff'][i % 3] })))));
        case 'classroom':
            return (React.createElement(React.Fragment, null,
                React.createElement("rect", { width: "400", height: "260", fill: "#f4ecd9" }),
                React.createElement("rect", { x: "40", y: "26", width: "320", height: "140", rx: "6", fill: "#8a5a32" }),
                React.createElement("rect", { x: "50", y: "36", width: "300", height: "120", rx: "3", fill: "#2f5d4b" }),
                React.createElement("path", { d: "M76 70 q20 -14 40 0 t40 0 M76 100 h90 M210 66 l18 30 18 -30 M206 120 h60", fill: "none", stroke: "#e8f2ea", strokeWidth: "4", strokeLinecap: "round", opacity: "0.85" }),
                React.createElement("circle", { cx: "300", cy: "80", r: "16", fill: "none", stroke: "#ffd775", strokeWidth: "4", opacity: "0.85" }),
                React.createElement("rect", { x: "40", y: "166", width: "320", height: "8", rx: "3", fill: "#a8733f" }),
                React.createElement("rect", { x: "0", y: "206", width: "400", height: "54", fill: "#d9b48a" })));
        default:
            return (React.createElement(React.Fragment, null,
                React.createElement("defs", null,
                    React.createElement("linearGradient", { id: "bg-default", x1: "0", y1: "0", x2: "1", y2: "1" },
                        React.createElement("stop", { offset: "0", stopColor: "#ffe9c7" }),
                        React.createElement("stop", { offset: "1", stopColor: "#ffc9b8" }))),
                React.createElement("rect", { width: "400", height: "260", fill: "url(#bg-default)" }),
                React.createElement("circle", { cx: "320", cy: "60", r: "40", fill: "#fff6dc", opacity: "0.8" }),
                React.createElement("path", { d: "M0 212 Q200 190 400 214 V260 H0Z", fill: "#ffd9a8" })));
    }
}
/** 寵物頁背景圖（填滿容器）。 */
export function PetBackground({ id, className }) {
    return (React.createElement("svg", { className: className ?? 'pet-bg', viewBox: "0 0 400 260", preserveAspectRatio: "xMidYMax slice", "aria-hidden": "true" },
        React.createElement(Scene, { id: id })));
}
