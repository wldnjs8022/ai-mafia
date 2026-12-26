import { useEffect, useState, type CSSProperties } from 'react';

/** 이만큼 넘게 줄면 화면 자판이 올라온 것으로 본다 */
const KEYBOARD = 140;

/** 전화기 자판이 올라오면 보이는 만큼의 자리와 높이를 돌려준다. 자판이 없으면 null */
export function useKeyboard(): CSSProperties | null {
  const [room, setRoom] = useState<{ top: number; height: number } | null>(null);
  useEffect(() => {
    const seen = window.visualViewport;
    if (!seen) return;
    const sync = () => {
      const up = seen.scale === 1 && window.innerWidth < 900 && window.innerHeight - seen.height > KEYBOARD;
      const zoom = Number(getComputedStyle(document.documentElement).getPropertyValue('--zoom')) || 1;
      const next = up ? { top: Math.round(seen.offsetTop / zoom), height: Math.round(seen.height / zoom) } : null;
      setRoom((now) => (now?.top === next?.top && now?.height === next?.height ? now : next));
    };
    sync();
    seen.addEventListener('resize', sync);
    seen.addEventListener('scroll', sync);
    return () => {
      seen.removeEventListener('resize', sync);
      seen.removeEventListener('scroll', sync);
    };
  }, []);
  return room && { top: room.top, height: room.height };
}
