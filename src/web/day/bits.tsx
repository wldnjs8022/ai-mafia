// 종이와 기록이 함께 쓰는 자잘한 조각.

import type { ReactNode } from 'react';
import { josa, type Particle } from '../../content/words.ts';
import type { Inner } from '../../core/types.ts';

export function Who({ name, children }: { name: string; children?: ReactNode }) {
  return (
    <p className="who">
      <b>{name}</b>
      {children}
    </p>
  );
}

/** 이름만 굵게 하고 조사는 그대로 둔다. '나'는 '내가'가 되므로 이름도 조사를 붙인 글에서 떼어 온다 */
export function Named({ name, particle }: { name: string; particle: Particle }) {
  const words = josa(name, particle);
  return (
    <>
      <b>{words.slice(0, name.length)}</b>
      {words.slice(name.length)}
    </>
  );
}

/** 속마음과 거짓말. 볼 수 없는 사람에게는 inner가 아예 오지 않는다 */
export function InnerLines({ inner }: { inner: Pick<Inner, 'aside'> & Partial<Inner> | undefined }) {
  if (!inner) return null;
  return (
    <>
      {inner.aside && (
        <span className="aside">
          <b>속마음</b>
          {inner.aside}
        </span>
      )}
      {inner.lie && (
        <span className="lie">
          <b>거짓말</b>
          {inner.lie}
        </span>
      )}
    </>
  );
}
