import { useLayoutEffect, useRef, useState } from 'react';
import { isWide, type Room } from './arrange.ts';

const SMALL = '(max-width: 899px)';

/** 인형이 설 수 있는 자리의 크기. 대사판이 커지거나 창 크기가 바뀌면 다시 잰다 */
export function useRoom(seeAll: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState<Room>({ w: 0, h: 0, small: false, wide: false });
  useLayoutEffect(() => {
    const box = ref.current;
    if (!box) return;
    const measure = () => {
      const { clientWidth: w, clientHeight: h } = box;
      const small = matchMedia(SMALL).matches;
      const wide = isWide(w, box.closest('.day-room')!.clientHeight, small, seeAll);
      setRoom((now) => (now.w === w && now.h === h && now.small === small && now.wide === wide ? now : { w, h, small, wide }));
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(box);
    return () => watch.disconnect();
  }, [seeAll]);
  return { ref, room };
}
