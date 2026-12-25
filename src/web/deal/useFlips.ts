import { useEffect, useState } from 'react';
import { picturesReady } from '../parts/ready.ts';

/** 엎어 놓은 카드를 잠깐 바라볼 틈 */
const FIRST_FLIP = 600;

/** 카드 count장이 every밀리초마다 한 장씩 뒤집힌다. 그 뒤로는 누를 때마다 뒤집는다 */
export function useFlips(count: number, every: number): [boolean[], (index: number) => void] {
  const [open, setOpen] = useState<boolean[]>(() => {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    return Array.from({ length: count }, () => still);
  });
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let timers: number[] = [];
    let gone = false;
    // 그림이 아직 안 온 카드가 뒤집히면 빈 종이가 보인다
    void picturesReady(document.querySelectorAll<HTMLImageElement>('.flip img'), 2500).then(() => {
      if (gone) return;
      timers = Array.from({ length: count }, (_, index) =>
        window.setTimeout(() => setOpen((now) => now.map((one, i) => one || i === index)), FIRST_FLIP + index * every),
      );
    });
    return () => {
      gone = true;
      timers.forEach(clearTimeout);
    };
  }, [count, every]);
  return [open, (index) => setOpen((now) => now.map((one, i) => (i === index ? !one : one)))];
}
