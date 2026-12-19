// React 18 由 cdnjs 的 UMD 版本以全域變數載入（React、ReactDOM），
// 這裡是編譯用的精簡型別宣告。
declare namespace React {
  type ReactNode = any;
  type Key = string | number;
  type SetStateAction<S> = S | ((prev: S) => S);
  type Dispatch<A> = (value: A) => void;
  interface MutableRefObject<T> { current: T }
  interface KeyboardEvent<T = Element> { key: string; preventDefault(): void; stopPropagation(): void; target: any; currentTarget: T }
  interface MouseEvent<T = Element> { preventDefault(): void; stopPropagation(): void; target: any; currentTarget: T }
  interface ChangeEvent<T = Element> { target: any; currentTarget: T }
  interface FormEvent<T = Element> { preventDefault(): void; target: any; currentTarget: T }
  interface CSSProperties { [k: string]: string | number | undefined }
}
declare const React: {
  createElement(type: any, props?: any, ...children: any[]): any;
  Fragment: any;
  useState<S>(init: S | (() => S)): [S, React.Dispatch<React.SetStateAction<S>>];
  useEffect(fn: () => void | (() => void), deps?: readonly unknown[]): void;
  useLayoutEffect(fn: () => void | (() => void), deps?: readonly unknown[]): void;
  useMemo<T>(fn: () => T, deps: readonly unknown[]): T;
  useCallback<T extends (...args: any[]) => any>(fn: T, deps: readonly unknown[]): T;
  useRef<T>(init: T): React.MutableRefObject<T>;
  memo<T>(c: T): T;
};
declare const ReactDOM: {
  createRoot(el: Element): { render(node: any): void };
};
declare namespace JSX {
  type Element = any;
  interface IntrinsicElements { [name: string]: any }
  interface ElementChildrenAttribute { children: {} }
  interface IntrinsicAttributes { key?: React.Key }
}
