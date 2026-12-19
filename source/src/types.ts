export type Lang = 'ja' | 'en' | 'es';
export type Section =
  | 'words'
  | 'grammar'
  | 'listening'
  | 'reading'
  | 'quiz'
  | 'review'
  | 'bookmarks'
  | 'stats'
  | 'videos'
  | 'novels'
  | 'pets';
export type DataSection = 'words' | 'grammar' | 'listening' | 'reading' | 'videos' | 'novels';
export type QuizCategory = 'words' | 'grammar' | 'listening' | 'reading';

export interface LanguageMeta {
  id: string;
  name: string;
  nativeName: string;
  ttsLocale: string;
  levelLabel: string;
}

export interface DataFile<T> {
  language: string;
  section: string;
  languageMeta: LanguageMeta;
  count: number;
  items: T[];
}

export interface WordItem {
  key: string;
  word: string;
  reading: string;
  pos: string;
  meaning: string;
  example: string;
  exampleMeaning: string;
  level: string;
  category: string;
}

export interface GrammarExample {
  text: string;
  meaning: string;
}

export interface PracticeQuestion {
  q: string;
  options: string[];
  answer: number;
  explain: string;
}

export interface GrammarItem {
  key: string;
  title: string;
  pattern: string;
  explanation: string;
  examples: GrammarExample[];
  quiz: PracticeQuestion[];
  level: string;
  category: string;
}

export interface VocabEntry {
  word: string;
  meaning: string;
  reading?: string;
}

export interface ReadingItem {
  key: string;
  title: string;
  level: string;
  category: string;
  body: string[];
  vocab: VocabEntry[];
  questions: PracticeQuestion[];
}

export interface ScriptLine {
  speaker: string;
  text: string;
}

export interface ListeningItem {
  key: string;
  title: string;
  level: string;
  category: string;
  intro: string;
  script: ScriptLine[];
  questions: PracticeQuestion[];
}

export interface VideoItem {
  key: string;
  title: string;
  channel?: string;
  url: string;
  videoId: string;
  level: string;
  focus: string;
}

export interface NovelChapter {
  key: string;
  title: string;
  paragraphs: string[];
  vocab?: VocabEntry[];
}

export interface NovelItem {
  key?: string;
  title: string;
  author: string;
  level: string;
  blurb: string;
  chapters: NovelChapter[];
}

export type AnyItem = WordItem | GrammarItem | ReadingItem | ListeningItem | VideoItem | NovelItem;

export const LANGS: { id: Lang; name: string; nativeName: string; ttsLocale: string; levelLabel: string; icon: string }[] = [
  { id: 'ja', name: '日文', nativeName: '日本語', ttsLocale: 'ja-JP', levelLabel: 'JLPT N5–N1', icon: '日' },
  { id: 'en', name: '英文', nativeName: 'English', ttsLocale: 'en-US', levelLabel: 'CEFR A1–B2', icon: 'En' },
  { id: 'es', name: '西班牙語', nativeName: 'Español', ttsLocale: 'es-ES', levelLabel: 'CEFR A1–B2', icon: 'Es' },
];

export const SECTIONS: { id: Section; label: string; icon: string }[] = [
  { id: 'words', label: '單字', icon: '字' },
  { id: 'grammar', label: '文法', icon: '文' },
  { id: 'listening', label: '聽力', icon: '聽' },
  { id: 'reading', label: '閱讀', icon: '讀' },
  { id: 'quiz', label: '測驗', icon: '測' },
  { id: 'review', label: '待複習', icon: '複' },
  { id: 'bookmarks', label: '重點標記', icon: '★' },
  { id: 'stats', label: '統計', icon: '計' },
  { id: 'videos', label: '影片', icon: '影' },
  { id: 'novels', label: '小說', icon: '說' },
];

export const QUIZ_CATEGORIES: { id: QuizCategory; label: string }[] = [
  { id: 'words', label: '單字' },
  { id: 'grammar', label: '文法' },
  { id: 'listening', label: '聽力' },
  { id: 'reading', label: '閱讀' },
];
