import { useRef, type ReactNode } from 'react';
import { glide, useMore } from './more.ts';

interface RollProps {
  children: ReactNode;
  className?: string;
  /** 누를 것이 없는 긴 글에는 이름을 붙인다. 그래야 키보드로도 굴릴 수 있다 */
  label?: string;
}

/** 종이 안에서 굴러가는 칸. 글이 길어도 종이와 제목은 제자리에 있다 */
export function Roll({ children, className = '', label }: RollProps) {
  const box = useRef<HTMLDivElement>(null);
  const { end, more } = useMore();
  const goDown = () => box.current?.scrollBy({ top: box.current.clientHeight * 0.8, behavior: glide() });
  return (
    <div className={`roll ${className}`}>
      <div className="roll-box" ref={box} {...(label && { tabIndex: 0, role: 'region', 'aria-label': label })}>
        {children}
        <span className="roll-end" ref={end} />
      </div>
      {/* 글을 차례대로 읽어 주는 프로그램에는 필요 없는 말이다 */}
      <p className={`roll-more ${more ? 'on' : ''}`} aria-hidden="true" onClick={goDown}>
        아래에 더 있어요
      </p>
    </div>
  );
}
