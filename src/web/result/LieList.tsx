import { useState } from 'react';
import type { Lie } from '../../core/awards.ts';
import { momentOf, nameIn } from '../../core/narrate.ts';
import type { GameView } from '../../core/types.ts';
import { CARD_BACK } from '../art/names.ts';
import { Badge } from './Badge.tsx';
import { LateCard } from './Late.tsx';
import { Storey } from './Storey.tsx';
import { tellsOf } from './tells.ts';
import './lies.css';

/** 처음에 보여 주는 수. 거짓말이 아주 많은 판에서는 나머지를 눌러서 편다 */
const FIRST = 12;

function LieRow({ lie, view }: { lie: Lie; view: GameView }) {
  const nameOf = nameIn(view);
  const event = view.log.find((one) => one.seq === lie.seq);
  const said = event?.type === 'said' ? event : null;
  const liar = view.players.find((player) => player.id === lie.playerId);
  return (
    <li className="lie-row">
      <div className="lie-said">
        <Badge id={lie.playerId} emotion={said?.emotion} mafia={liar?.role === 'mafia'} />
        <p className="lie-who">
          <b>{nameOf(lie.playerId)}</b>
          {lie.day}일째 {said && momentOf(said)}
          {said?.toId && `, ${nameOf(said.toId)}에게`}
        </p>
        <p className="lie-text">{lie.said}</p>
      </div>
      {said?.inner?.aside && (
        <p className="aside lie-aside">
          <b>속마음</b>
          {said.inner.aside}
        </p>
      )}
      <p className="lie-truth">
        <b>사실은</b>
        <span>{lie.truth}</span>
      </p>
    </li>
  );
}

/** 버릇은 다음 판에도 그대로다. 알고 나면 덜 재미있으니 접어 두고 펼칠지는 스스로 정하게 한다 */
function Tells({ view }: { view: GameView }) {
  return (
    <details className="tells">
      {/* 뒷이야기를 듣는 동안 Space와 Enter는 판 어디서나 다음 말로 넘긴다. 여기서는 펼치는 열쇠로 남긴다 */}
      <summary onKeyDown={(event) => event.stopPropagation()}>
        <LateCard name={CARD_BACK} />
        <span>
          <b>거짓말할 때만 나오는 버릇 펼쳐 보기</b> 다음 판에도 똑같이 나와요. 스스로 알아채고 싶으면 그대로 두세요.
        </span>
      </summary>
      <ul>
        {tellsOf(view.players).map(({ id, name, tell }) => (
          <li key={id}>
            <Badge id={id} emotion="nervous" mafia={false} />
            <p>
              <b>{name}</b>
              {tell}
            </p>
          </li>
        ))}
      </ul>
    </details>
  );
}

/** 말과 사실을 맞붙여 놓은 벽. 이 화면에서 가장 재미있는 곳이다 */
export function LieList({ view, lies }: { view: GameView; lies: Lie[] }) {
  const [all, setAll] = useState(false);
  const shown = all ? lies : lies.slice(0, FIRST);
  return (
    <Storey
      id="lies-title"
      title={lies.length > 0 ? `거짓말은 모두 ${lies.length}번 오갔다` : '거짓말이 없던 산장'}
      className="lies-storey"
    >
      {lies.length === 0 && (
        <p className="lies-none">이번 판에는 아무도 거짓말을 하지 않았다. 서로 믿지 못했을 뿐이다.</p>
      )}
      <ol className="lie-rows">
        {shown.map((lie) => (
          <LieRow key={lie.seq} lie={lie} view={view} />
        ))}
      </ol>
      {shown.length < lies.length && (
        <button type="button" className="btn lies-more" onClick={() => setAll(true)}>
          거짓말 {lies.length - shown.length}번 더 보기
        </button>
      )}
      {lies.length > 0 && <Tells view={view} />}
    </Storey>
  );
}
