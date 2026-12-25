import { useEffect, useRef, type SyntheticEvent } from 'react';

/** 빠르게 두 번 누르면 둘째 누름이 이 안에 온다 */
const SECOND_PRESS = 500;

/**
 * what이 바뀐 지 얼마 안 되어 온 누름인지 알려 준다. 둘째 누름이 첫 누름으로 바뀐 화면을 또 바꾸지 않게 할 때 쓴다.
 * 손가락으로 누르면 click의 detail이 늘 1이라서 시간으로 가른다
 */
export function useSecondPress(what: unknown, within = SECOND_PRESS): (event: SyntheticEvent) => boolean {
  const changedAt = useRef(0);
  useEffect(() => {
    changedAt.current = performance.now();
  }, [what]);
  return (event) => event.timeStamp - changedAt.current < within;
}
