// 그림 파일. 모두 이 저장소에 들어 있고 바깥에서 받아 오는 것은 없다.

import { useEffect, useState } from 'react';

const FILES = import.meta.glob<string>('./img/**/*.webp', { eager: true, query: '?url', import: 'default' });

export function pictureUrl(name: string): string {
  return FILES[`./img/${name}.webp`] ?? '';
}

/** 한 번에 받는 수. 모두 같이 청하면 서로 길을 막아 먼저 쓸 그림이 오히려 늦는다 */
const AT_ONCE = 6;

const asked = new Set<string>();
const waiting: string[] = [];
let coming = 0;

function fetchNext(): void {
  while (coming < AT_ONCE && waiting.length > 0) {
    const image = new Image();
    const done = () => {
      coming -= 1;
      fetchNext();
    };
    coming += 1;
    image.onload = done;
    image.onerror = done;
    // 지금 화면에 보이는 그림이 먼저다
    image.fetchPriority = 'low';
    image.src = waiting.shift()!;
  }
}

/** 곧 쓸 그림을 적힌 차례대로 미리 받아 둔다. 그래야 막이 걷혔을 때 무대가 비어 있지 않다 */
export function preload(names: readonly string[]): void {
  for (const name of names) {
    if (asked.has(name) || !pictureUrl(name)) continue;
    asked.add(name);
    waiting.push(pictureUrl(name));
  }
  fetchNext();
}

/** 새 그림을 다 읽은 뒤에야 갈아 끼운다. 그때까지는 앞의 그림이 그대로 있어서 깜빡이지 않는다. after는 그러고도 더 기다리는 밀리초 */
export function useSettled(name: string, after = 0): string {
  const [shown, setShown] = useState(name);
  useEffect(() => {
    if (name === shown) return;
    let live = true;
    const swap = () => live && setShown(name);
    const settle = () => (after ? setTimeout(swap, after) : swap());
    const next = new Image();
    next.src = pictureUrl(name);
    next.decode().then(settle, settle);
    return () => {
      live = false;
    };
  }, [name, shown, after]);
  return pictureUrl(shown);
}
