import type { ReactNode } from 'react';
import { CARD_BACK } from '../art/names.ts';
import { Card } from '../parts/Card.tsx';

interface FlipProps {
  className?: string;
  open: boolean;
  /** 앞면에 적힌 것. 화면을 읽어 주는 사람에게는 뒤집힌 뒤에만 알린다 */
  name: string;
  /** 엎어져 있을 때 부르는 이름 */
  hidden: string;
  onFlip: () => void;
  /** Turn 한 장이나 여러 장. 한 번 누르면 함께 뒤집힌다 */
  children: ReactNode;
}

export function Flip({ className = '', open, name, hidden, onFlip, children }: FlipProps) {
  return (
    <button
      type="button"
      className={`flip ${open ? '' : 'down'} ${className}`}
      aria-label={open ? name : `${hidden}. 눌러서 보기`}
      onClick={onFlip}
    >
      {children}
    </button>
  );
}

/** 앞뒤가 있는 카드 한 장 */
export function Turn({ className = '', children }: { className?: string; children: ReactNode }) {
  return (
    <span className={`turn-card ${className}`}>
      <span className="turn-front">{children}</span>
      <span className="turn-back">
        <Card pic={CARD_BACK} />
      </span>
    </span>
  );
}
