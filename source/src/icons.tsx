// 學習區圖示：雙色線條插圖（主線條用文字顏色，填色用半透明），取代單一文字方塊。

import type { Section } from './types.js';

const F = { fill: 'currentColor', fillOpacity: 0.22, stroke: 'none' };

function Body({ id }: { id: Section }) {
  switch (id) {
    case 'words': // 單字卡：疊在一起的閃卡
      return (
        <>
          <rect x="9" y="5" width="18" height="13" rx="3" transform="rotate(8 18 11)" {...F} />
          <rect x="9" y="5" width="18" height="13" rx="3" transform="rotate(8 18 11)" />
          <rect x="5" y="12" width="19" height="14" rx="3" fill="var(--icon-paper, #fff)" />
          <rect x="5" y="12" width="19" height="14" rx="3" />
          <path d="M9.5 17.5h6 M9.5 21.5h10" />
          <circle cx="19.5" cy="17.5" r="1.2" fill="currentColor" stroke="none" />
        </>
      );
    case 'grammar': // 文法：拼圖（把句型拼起來）
      return (
        <>
          <g transform="translate(16 17) scale(1.2) translate(-16 -17)" strokeWidth="1.7">
            <path d="M8 9h5a3 3 0 1 1 6 0h5v5a3 3 0 1 1 0 6v5h-5a3 3 0 1 0-6 0H8v-5a3 3 0 1 0 0-6z" {...F} />
            <path d="M8 9h5a3 3 0 1 1 6 0h5v5a3 3 0 1 1 0 6v5h-5a3 3 0 1 0-6 0H8v-5a3 3 0 1 0 0-6z" />
          </g>
        </>
      );
    case 'listening': // 聽力：耳機與聲波
      return (
        <>
          <path d="M6 19v-3a10 10 0 0 1 20 0v3" />
          <rect x="4" y="18" width="6" height="9" rx="2.5" {...F} />
          <rect x="4" y="18" width="6" height="9" rx="2.5" />
          <rect x="22" y="18" width="6" height="9" rx="2.5" {...F} />
          <rect x="22" y="18" width="6" height="9" rx="2.5" />
          <path d="M14 19.5v3 M16 18v6 M18 19.5v3" />
        </>
      );
    case 'reading': // 閱讀：攤開的書
      return (
        <>
          <path d="M16 9c-3-2.2-7-2.6-11-2v17c4-.6 8-.2 11 2c3-2.2 7-2.6 11-2V7c-4-.6-8-.2-11 2z" {...F} />
          <path d="M16 9c-3-2.2-7-2.6-11-2v17c4-.6 8-.2 11 2c3-2.2 7-2.6 11-2V7c-4-.6-8-.2-11 2z" />
          <path d="M16 9v17 M8.5 12.5c1.8-.2 3.6 0 5 .6 M8.5 16.5c1.8-.2 3.6 0 5 .6 M18.5 13.1c1.4-.6 3.2-.8 5-.6" />
        </>
      );
    case 'videos': // 影片：螢幕與播放鍵
      return (
        <>
          <rect x="4" y="6" width="24" height="16" rx="3.5" {...F} />
          <rect x="4" y="6" width="24" height="16" rx="3.5" />
          <path d="M14 10.5v7l6-3.5z" fill="currentColor" />
          <path d="M11 27h10 M16 22v5" />
        </>
      );
    case 'novels': // 小說：立起來的書與書籤緞帶
      return (
        <>
          <path d="M8 5h15a2 2 0 0 1 2 2v20H10a3 3 0 0 1-3-3V6a1 1 0 0 1 1-1z" {...F} />
          <path d="M8 5h15a2 2 0 0 1 2 2v20H10a3 3 0 0 1-3-3V6a1 1 0 0 1 1-1z" />
          <path d="M7 24a3 3 0 0 1 3-3h15" />
          <path d="M18 5v8l-2.2-1.6L13.6 13V5" fill="currentColor" />
        </>
      );
    case 'quiz': // 測驗：寫字板與勾選
      return (
        <>
          <rect x="6" y="6" width="20" height="22" rx="3" {...F} />
          <rect x="6" y="6" width="20" height="22" rx="3" />
          <rect x="11" y="3.5" width="10" height="5" rx="1.8" fill="var(--icon-paper, #fff)" />
          <rect x="11" y="3.5" width="10" height="5" rx="1.8" />
          <path d="M10 15l2 2 3.5-3.5 M18 15.5h4 M10 22l2 2 3.5-3.5 M18 22.5h4" />
        </>
      );
    case 'review': // 待複習：循環箭頭圍著卡片
      return (
        <>
          <rect x="11" y="11" width="10" height="10" rx="2" {...F} />
          <rect x="11" y="11" width="10" height="10" rx="2" />
          <path d="M26 13a10.5 10.5 0 0 0-18.7-3.5 M6 19a10.5 10.5 0 0 0 18.7 3.5" />
          <path d="M7 4.5v5h5 M25 27.5v-5h-5" />
        </>
      );
    case 'bookmarks': // 重點標記：書籤與星星
      return (
        <>
          <path d="M8 4h16v24l-8-5.5L8 28z" {...F} />
          <path d="M8 4h16v24l-8-5.5L8 28z" />
          <path d="M16 8.5l1.5 3 3.3.5-2.4 2.3.6 3.3-3-1.6-3 1.6.6-3.3-2.4-2.3 3.3-.5z" fill="currentColor" />
        </>
      );
    case 'stats': // 統計：長條圖與趨勢線
      return (
        <>
          <rect x="6" y="17" width="5" height="10" rx="1.5" {...F} />
          <rect x="13.5" y="12" width="5" height="15" rx="1.5" {...F} />
          <rect x="21" y="8" width="5" height="19" rx="1.5" {...F} />
          <rect x="6" y="17" width="5" height="10" rx="1.5" />
          <rect x="13.5" y="12" width="5" height="15" rx="1.5" />
          <rect x="21" y="8" width="5" height="19" rx="1.5" />
          <path d="M5 12l7-5 5 3 9-6" />
        </>
      );
    case 'pets': // 寵物：腳掌
      return (
        <>
          <path d="M16 15.5c4 0 8 5.5 8 8.5c0 2.5-2.2 3.5-4 3.5c-1.6 0-2.6-.8-4-.8s-2.4.8-4 .8c-1.8 0-4-1-4-3.5c0-3 4-8.5 8-8.5z" {...F} />
          <path d="M16 15.5c4 0 8 5.5 8 8.5c0 2.5-2.2 3.5-4 3.5c-1.6 0-2.6-.8-4-.8s-2.4.8-4 .8c-1.8 0-4-1-4-3.5c0-3 4-8.5 8-8.5z" />
          <ellipse cx="7" cy="13" rx="2.4" ry="3.2" transform="rotate(-20 7 13)" fill="currentColor" />
          <ellipse cx="12.5" cy="7.5" rx="2.5" ry="3.4" fill="currentColor" />
          <ellipse cx="19.5" cy="7.5" rx="2.5" ry="3.4" fill="currentColor" />
          <ellipse cx="25" cy="13" rx="2.4" ry="3.2" transform="rotate(20 25 13)" fill="currentColor" />
        </>
      );
    default:
      return null;
  }
}

export function SecIcon({ id, size = 22 }: { id: Section; size?: number }) {
  return (
    <svg
      className="sec-icon"
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <Body id={id} />
    </svg>
  );
}
