import { useEffect, useRef } from 'react';

/** 화면이 통째로 바뀌면 제목에 초점을 준다. 그러지 않으면 화면을 읽어 주는 프로그램이 새 화면을 알리지 않는다 */
export function useTitle() {
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => title.current?.focus({ preventScroll: true }), []);
  return title;
}
