import { TEAM_NAMES } from '../../content/words.ts';
import type { SavedGame } from '../storage.ts';

interface EndedSlipProps {
  ended: SavedGame;
  onReopen: () => void;
}

/** 방금 끝난 판을 적어 붙인 쪽지. 결과를 보다가 잘못 눌러 나왔어도 돌아갈 수 있다 */
export function EndedSlip({ ended, onReopen }: EndedSlipProps) {
  return (
    <section className="saved" aria-labelledby="ended-title">
      <div className="saved-words">
        <p>방금 끝난 판이 있어요</p>
        <h2 id="ended-title">{TEAM_NAMES[ended.state.winner!]} 편 승리</h2>
      </div>
      <button type="button" className="btn yellow" onClick={onReopen}>
        결과 다시 보기
      </button>
    </section>
  );
}
