import { useLayoutEffect, useRef } from 'react';
import { whenFontsCome } from '../parts/ready.ts';

/** 글자를 이만큼까지 줄여 본다. 그래도 모자라면 종이 안에서 굴려 본다 */
const LAST = 3;

/** 종이판의 높이는 정해져 있다. 글이 다 들어갈 때까지 글자를 한 단계씩 줄인다 */
export function useSnug(text: string) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const words = ref.current;
    if (!words) return;
    const squeeze = () => {
      words.removeAttribute('data-more');
      for (let level = 0; level <= LAST; level += 1) {
        words.dataset.fit = String(level);
        if (words.scrollHeight - words.clientHeight <= 1) break;
      }
      const more = words.scrollHeight - words.clientHeight > 1;
      words.toggleAttribute('data-more', more);
      // 키보드로도 굴려 볼 수 있어야 한다
      if (more) words.tabIndex = 0;
      else words.removeAttribute('tabindex');
    };
    const watch = new ResizeObserver(squeeze);
    watch.observe(words);
    const forget = whenFontsCome(squeeze);
    return () => {
      watch.disconnect();
      forget();
    };
  }, [text]);
  return ref;
}
