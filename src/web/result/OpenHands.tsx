import type { CSSProperties } from 'react';
import { secretTitle } from '../../content/index.ts';
import { ROLE_NAMES } from '../../content/words.ts';
import { nameIn } from '../../core/narrate.ts';
import type { GameView, PlayerId } from '../../core/types.ts';
import { personArt, secretArt } from '../art/names.ts';
import { LateCard, LatePic } from './Late.tsx';
import { Storey } from './Storey.tsx';
import { fateOf } from './transcript.ts';
import './hands.css';

/** 모두의 카드를 뒤집어 놓은 책상. 누가 무엇이었고 무엇을 숨겼는지 */
export function OpenHands({ view, marks }: { view: GameView; marks: PlayerId[] }) {
  const nameOf = nameIn(view);
  // 두 줄로 나눠 놓는다. 다섯이면 셋과 둘, 일곱이면 넷과 셋
  const row = Math.ceil(view.players.length / 2);
  return (
    <Storey id="hands-title" title="모두의 카드" className="hands-storey">
      <ul className="open-hands" style={{ '--row': row } as CSSProperties}>
        {view.players.map(({ id, name, human, role, secret, death, alive }) => (
          <li key={id} className={`open-hand ${alive ? '' : 'dead'} ${role === 'mafia' ? 'mafia' : ''}`}>
            <div className="open-cards">
              {secret && <LateCard name={secretArt(secret.cardId)} className="open-secret" />}
              <LateCard name={personArt(id)} className="open-face" />
            </div>
            <div className="open-note">
              <h3>
                {name} {human && <span className="tag gold">나</span>} <b>{role && ROLE_NAMES[role]}</b>
              </h3>
              <p className="open-fate">{fateOf({ death })}</p>
              {secret && (
                <p className="open-told">
                  <b>비밀</b> {secretTitle(secret, nameOf)}
                </p>
              )}
              {marks.includes(id) && (
                <p className="open-mark">
                  <span>{role === 'mafia' ? '의심이 맞았다' : '잘못 의심했다'}</span>
                  <LatePic name="icon/doubt" />
                </p>
              )}
            </div>
          </li>
        ))}
      </ul>
    </Storey>
  );
}
