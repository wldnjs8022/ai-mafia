import { josa, TEAM_NAMES } from '../../content/words.ts';
import { rewind } from '../../core/view.ts';
import type { Connection } from '../../llm/connections.ts';
import { headArt } from '../art/names.ts';
import { Pic } from '../parts/Pic.tsx';
import type { Engine } from '../setup.ts';
import type { SavedGame } from '../storage.ts';

interface SavedSlipProps {
  saved: SavedGame;
  /** 이 판을 이어서 연기할 AI */
  engine: Engine;
  /** 새 판에 쓰려고 도장을 찍어 둔 AI */
  stamped: Engine;
  /** 찾는 중이면 null */
  connections: Connection[] | null;
  onResume: () => void;
}

function whenOf(log: SavedGame['state']['log'], day: number): string {
  const turning = log.findLast((event) => ['morning', 'nightfall', 'ended'].includes(event.type));
  if (turning?.type === 'ended') return '난롯가 뒷이야기';
  return `${day}일째 ${turning?.type === 'nightfall' ? '밤' : '낮'}`;
}

/** 하던 판을 적어 붙인 쪽지. 아직 보지 못한 죽음이 새지 않도록 본 데까지만 되감아 적는다 */
export function SavedSlip({ saved, engine, stamped, connections, onResume }: SavedSlipProps) {
  // winner는 승패가 갈리는 장면까지 본 판에만 있다
  const { players, log, day, winner } = rewind(saved.state, saved.seen);
  const alive = players.filter((player) => player.alive).length;
  const { seeAll, state } = saved;
  const playing = state.config.humanName !== null;
  const searching = engine !== null && connections === null;
  const actor = connections?.find((one) => one.id === engine?.connection && one.ready);
  const lost = engine !== null && !searching && !actor;
  return (
    <section className="saved" aria-labelledby="saved-title">
      <div className="saved-words">
        <p>하던 판이 있어요</p>
        <h2 id="saved-title">{whenOf(log, day)}</h2>
        <p>
          <span>{playing ? '함께 하던' : seeAll ? '다 알고 구경하던' : '추리하며 구경하던'} 판,</span>{' '}
          <span>
            {winner
              ? `${TEAM_NAMES[winner]} 편이 이겼어요`
              : `${playing ? '나까지 ' : ''}${players.length}명 중 ${alive}명 남음`}
          </span>
        </p>
      </div>
      <div className="saved-go">
        <ul className="saved-faces">
          {players.map((player) => (
            <li key={player.id} className={player.alive ? '' : 'dead'}>
              <Pic name={headArt(player.id)} />
              <span className="sr">
                {player.name}
                {player.alive ? '' : ', 죽음'}
              </span>
            </li>
          ))}
        </ul>
        <button type="button" className="btn yellow" disabled={searching} onClick={onResume}>
          {winner ? '이어 듣기' : '이어 하기'}
        </button>
      </div>
      {/* 찾는 동안에도 한 줄을 채운다. 다 찾았을 때 쪽지가 자라며 로고와 열쇠표를 밀지 않는다 */}
      <p className={`saved-note ${lost ? 'lost' : ''}`}>
        <span>
          {searching
            ? '쓰던 AI를 찾고 있어요.'
            : actor
              ? `${josa(actor.name, '이/가')} 이어서 연기해요.`
              : lost
                ? '쓰던 AI가 지금은 준비되지 않았어요.'
                : '연습 모드로 이어 가요.'}
        </span>{' '}
        {stamped && stamped.connection !== engine?.connection && <span>연기할 AI는 아래에서 바꿀 수 있어요.</span>}
      </p>
    </section>
  );
}
