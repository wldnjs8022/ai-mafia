// 카드 받기. 함께 하면 내 역할과 비밀 두 장이, 다 알고 구경하면 모두의 카드가 차례로 뒤집힌다.

import type { GameView } from '../../core/types.ts';
import { AllHands } from '../deal/AllHands.tsx';
import { MyHand } from '../deal/MyHand.tsx';
import '../styles/deal.css';

interface DealProps {
  /** 함께 하면 내 눈으로 본 시야, 다 알고 구경하면 전지적 시점 */
  view: GameView;
  onDone: () => void;
}

export function Deal({ view, onDone }: DealProps) {
  const me = view.players.find((player) => player.id === view.meId);
  return (
    <main className="deal framed">
      <span className="deal-desk" aria-hidden="true">
        <span className="deal-glow" />
      </span>
      {me ? <MyHand view={view} me={me} onDone={onDone} /> : <AllHands view={view} onDone={onDone} />}
    </main>
  );
}
