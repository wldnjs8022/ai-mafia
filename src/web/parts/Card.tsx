import type { ReactNode } from 'react';

/** 손으로 그린 SVG 글자를 그대로 넣는다. 우리가 그린 것만 들어오고, 사용자가 쓴 글은 절대 넣지 않는다 */
export function Art({ svg }: { svg: string }) {
  return <span className="art" aria-hidden="true" dangerouslySetInnerHTML={{ __html: svg }} />;
}

interface CardProps {
  /** art/의 함수가 돌려준 SVG */
  svg: string;
  /** 패 위에 세로로 걸리는 이름 띠 */
  band?: string;
  /** 내 패면 띠가 노랗다 */
  mine?: boolean;
  big?: boolean;
  className?: string;
  /** 그림 위에 얹을 것 */
  children?: ReactNode;
}

export function Card({ svg, band, mine = false, big = false, className = '', children }: CardProps) {
  return (
    <span className={`card ${big ? 'big' : ''} ${className}`}>
      <span className="face">
        <Art svg={svg} />
      </span>
      {band && <span className={`band ${mine ? 'mine' : ''}`}>{band}</span>}
      {children}
    </span>
  );
}
