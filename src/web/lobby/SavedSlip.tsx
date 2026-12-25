import { TEAM_NAMES } from '../../content/words.ts';
import { rewind } from '../../core/view.ts';
import type { Connection } from '../../llm/connections.ts';
import { portrait } from '../art/index.ts';
import { Art } from '../parts/Card.tsx';
import type { SavedGame } from '../storage.ts';

interface SavedSlipProps {
  saved: SavedGame;
  connections: Connection[] | null;
  onResume: () => void;
}

function whenOf(log: SavedGame['state']['log'], day: number): string {
  const turning = log.findLast((event) => ['morning', 'nightfall', 'ended'].includes(event.type));
  if (turning?.type === 'ended') return '난롯가 뒷이야기';
  return `${day}일째 ${turning?.type === 'nightfall' ? '밤' : '낮'}`;
}

/** 달 속에 비치는 하던 판. 아직 보지 못한 죽음이 새지 않도록 본 데까지만 되감아 적는다 */
export function SavedSlip({ saved, connections, onResume }: SavedSlipProps) {
  // winner는 승패가 갈리는 장면까지 본 판에만 있다
  const { players, log, day, winner } = rewind(saved.state, saved.seen);
  const alive = players.filter((player) => player.alive).length;
  const { engine, seeAll, state } = saved;
  const playing = state.config.humanName !== null;
  const searching = engine !== null && connections === null;
  const lost =
    engine !== null && connections !== null && !connections.some((one) => one.id === engine.connection && one.ready);
  return (
    <section className="saved" aria-labelledby="saved-title">
      <p>하던 판이 있어요</p>
      <h2 id="saved-title">{whenOf(log, day)}</h2>
      <p>
        {playing ? '함께 하던' : seeAll ? '다 알고 구경하던' : '추리하며 구경하던'} 판,{' '}
        {winner
          ? `${TEAM_NAMES[winner]} 편이 이겼어요`
          : `${playing ? '나까지 ' : ''}${players.length}명 중 ${alive}명 남음`}
      </p>
      <ul className="saved-faces">
        {players.map((player) => (
          <li key={player.id} className={player.alive ? '' : 'dead'}>
            <Art svg={portrait(player.id, 'calm', 'head')} />
            <span className="sr">
              {player.name}
              {player.alive ? '' : ', 죽음'}
            </span>
          </li>
        ))}
      </ul>
      {lost && <p className="saved-note">쓰던 AI가 지금은 준비되지 않았어요.</p>}
      <button type="button" className="btn yellow" disabled={searching} onClick={onResume}>
        {searching ? 'AI 연결을 찾는 중' : winner ? '이어 듣기' : '이어 하기'}
      </button>
    </section>
  );
}
