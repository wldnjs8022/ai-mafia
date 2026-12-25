import { TEAM_NAMES } from '../../content/words.ts';
import type { SavedGame } from '../storage.ts';

interface EndedSlipProps {
  ended: SavedGame;
  onReopen: () => void;
}

/** 달 속에 비치는 방금 끝난 판. 결과를 보다가 잘못 눌러 나왔어도 돌아갈 수 있다 */
export function EndedSlip({ ended, onReopen }: EndedSlipProps) {
  return (
    <section className="saved" aria-labelledby="ended-title">
      <p>방금 끝난 판이 있어요</p>
      <h2 id="ended-title">{TEAM_NAMES[ended.state.winner!]} 편 승리</h2>
      <button type="button" className="btn yellow" onClick={onReopen}>
        결과 다시 보기
      </button>
    </section>
  );
}
