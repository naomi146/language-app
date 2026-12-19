// 重點標記（星號收藏）：純函式邏輯，可由 scripts 直接驗證。
// key 形狀與完成進度一致：`${lang}:${section}:${itemKey}`，
// section 僅 words / grammar / listening / reading。
// 取消標記保留 tombstone（bookmarked: false + updatedAt），
// 匯入較舊備份時才不會把已取消的標記復活（last-writer-wins）。

export type BookmarkSection = 'words' | 'grammar' | 'listening' | 'reading';

export const BOOKMARK_SECTIONS: BookmarkSection[] = ['words', 'grammar', 'listening', 'reading'];

export interface BookmarkEntry {
  bookmarked: boolean;
  updatedAt: string;
}

export type BookmarkMap = Record<string, BookmarkEntry>;

export function bookmarkKey(lang: string, section: string, itemKey: string): string {
  return `${lang}:${section}:${itemKey}`;
}

export function splitBookmarkKey(key: string): {
  language: string;
  section: string;
  itemKey: string;
} {
  const parts = key.split(':');
  return {
    language: parts[0] ?? '',
    section: parts[1] ?? '',
    itemKey: parts.slice(2).join(':'),
  };
}

export function isBookmarked(
  map: BookmarkMap,
  lang: string,
  section: string,
  itemKey: string,
): boolean {
  return map[bookmarkKey(lang, section, itemKey)]?.bookmarked === true;
}

/** 切換標記（不修改輸入），回傳新 map 與切換後的狀態。 */
export function toggleBookmark(
  map: BookmarkMap,
  lang: string,
  section: string,
  itemKey: string,
  updatedAt: string,
): { map: BookmarkMap; bookmarked: boolean } {
  const key = bookmarkKey(lang, section, itemKey);
  const bookmarked = map[key]?.bookmarked !== true;
  return { map: { ...map, [key]: { bookmarked, updatedAt } }, bookmarked };
}

export interface BookmarkRef {
  key: string;
  language: string;
  section: BookmarkSection;
  itemKey: string;
  updatedAt: string;
}

/** 目前語言已標記（bookmarked: true）的項目，依標記時間新到舊。 */
export function bookmarkedRefs(map: BookmarkMap, lang: string): BookmarkRef[] {
  const refs: BookmarkRef[] = [];
  for (const [key, entry] of Object.entries(map)) {
    if (!entry.bookmarked) continue;
    const { language, section, itemKey } = splitBookmarkKey(key);
    if (language !== lang) continue;
    if (!BOOKMARK_SECTIONS.includes(section as BookmarkSection)) continue;
    refs.push({ key, language, section: section as BookmarkSection, itemKey, updatedAt: entry.updatedAt });
  }
  refs.sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : a.updatedAt > b.updatedAt ? -1 : 0));
  return refs;
}

export function bookmarkCount(map: BookmarkMap, lang: string): number {
  return bookmarkedRefs(map, lang).length;
}

/** 依分類分組（固定順序 單字／文法／聽力／閱讀，組內維持新到舊）。 */
export function groupBookmarks(
  refs: BookmarkRef[],
): { section: BookmarkSection; refs: BookmarkRef[] }[] {
  return BOOKMARK_SECTIONS.map((section) => ({
    section,
    refs: refs.filter((r) => r.section === section),
  })).filter((g) => g.refs.length > 0);
}
