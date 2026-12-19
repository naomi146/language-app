# 語言學習 App（新版介面）

日文、英文、西班牙文的單字、文法、聽力、閱讀、影片、小說，附測驗、待複習、重點標記、每日統計、進度備份，以及寵物與兌換商店。

- 直接把這個資料夾的內容放到 GitHub Pages 即可（入口是 `index.html`，不需要 build）。
- `app/` 是編譯好的程式，`data/` 是教材 JSON，`source/` 是 TypeScript 原始碼（`tsc -p source/tsconfig.json` 會輸出到 `app/`，需先把 tsconfig 的 outDir 改成 `../app`）。
- 在 GitHub Pages 上進度存在瀏覽器裡（localStorage）；換裝置請用「統計與備份 → 備份與同步」匯出、匯入。雲端同步只在 claude.ai 版本上有。
