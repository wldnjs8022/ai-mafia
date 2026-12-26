// 화면 아래에 남은 글을 알리고 데려다주는 것. 카드 받는 화면, 창, 결과가 함께 쓴다.

import { useEffect, useRef, useState } from 'react';

/**
 * 아래에 아직 안 보이는 글이 있는지. 글 끝에 둔 표식(end)이 화면 아래에 있는 동안 more가 참이다.
 * 굴린 만큼을 셈하지 않고 표식만 지켜보므로, 글이 펼쳐지거나 화면 크기가 바뀌어도 저절로 맞는다
 */
export function useMore() {
  const end = useRef<HTMLSpanElement>(null);
  const [more, setMore] = useState(false);
  useEffect(() => {
    const watch = new IntersectionObserver((changes) => {
      const { isIntersecting, boundingClientRect } = changes.at(-1)!;
      setMore(!isIntersecting && boundingClientRect.top > 0);
    });
    if (end.current) watch.observe(end.current);
    return () => watch.disconnect();
  }, []);
  return { end, more };
}

/** 아래로 데려다줄 때의 움직임. 움직임을 줄여 달라고 한 사람에게는 곧바로 보여 준다 */
export const glide = (): ScrollBehavior =>
  matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
