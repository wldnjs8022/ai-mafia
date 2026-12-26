import { CARD_BACK } from '../art/names.ts';
import { Pic } from './Pic.tsx';

interface CardProps {
  /** art/names.ts가 돌려준 이름 */
  pic: string;
  /** 아래쪽 명판에 적는 글 */
  plate?: string;
  className?: string;
}

/** 금테를 두른 종이 카드 한 장 */
export function Card({ pic, plate, className = '' }: CardProps) {
  return (
    <span className={`card ${className}`}>
      <span className="card-face">
        <Pic name={pic} />
      </span>
      {plate && <span className="card-plate">{plate}</span>}
    </span>
  );
}

/** 뒷면으로 놓였다가 돌아가며 앞면이 나오는 카드 */
export function TurningCard({ order = 0, ...card }: CardProps & { order?: number }) {
  return (
    <span className="turning" style={{ '--order': order } as React.CSSProperties}>
      <span className="turning-back">
        <Card pic={CARD_BACK} />
      </span>
      <span className="turning-front">
        <Card {...card} />
      </span>
    </span>
  );
}
