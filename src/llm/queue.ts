// 한꺼번에 너무 많이 묻지 않게 줄을 세운다. 로컬 서버와 claude.ai 페이지가 함께 쓴다.

import { cancelled } from './llm.ts';

export type Queue = <T>(signal: AbortSignal, task: () => Promise<T>) => Promise<T>;

/** 한꺼번에 limit개까지만 돌린다. 시작하기 전에 취소된 것은 돌리지 않는다 */
export function createQueue(limit: number): Queue {
  let running = 0;
  const waiting: (() => void)[] = [];

  const enter = (signal: AbortSignal) =>
    new Promise<void>((resolve, reject) => {
      if (signal.aborted) return reject(cancelled());
      const start = () => {
        signal.removeEventListener('abort', leave);
        running += 1;
        resolve();
      };
      const leave = () => {
        waiting.splice(waiting.indexOf(start), 1);
        reject(cancelled());
      };
      if (running < limit) return start();
      waiting.push(start);
      signal.addEventListener('abort', leave, { once: true });
    });

  return async (signal, task) => {
    await enter(signal);
    try {
      // 자리를 얻은 바로 그때 취소되기도 한다
      if (signal.aborted) throw cancelled();
      return await task();
    } finally {
      running -= 1;
      waiting.shift()?.();
    }
  };
}
