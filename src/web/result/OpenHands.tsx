import type { CSSProperties } from 'react';
import { secretTitle } from '../../content/index.ts';
import { ROLE_NAMES } from '../../content/words.ts';
import { nameIn } from '../../core/narrate.ts';
import type { GameView, PlayerId } from '../../core/types.ts';
import { portrait, roleArt } from '../art/index.ts';
import { Card } from '../parts/Card.tsx';
import { fateOf } from './transcript.ts';

/** 모두의 패를 뒤집어 놓은 줄. 누가 무엇이었고 무엇을 숨겼는지 */
export function OpenHands({ view, marks }: { view: GameView; marks: PlayerId[] }) {
  const nameOf = nameIn(view);
  return (
    <ul className="hands" style={{ '--n': view.players.length } as CSSProperties}>
      {view.players.map(({ id, name, human, role, secret, death, alive }) => (
        <li key={id} className={`open-hand ${alive ? '' : 'dead'} ${role === 'mafia' ? 'mafia' : ''}`}>
          <div className="open-pair">
            {role && <Card svg={roleArt(role)} className="open-role" />}
            <Card svg={portrait(id)} band={name} mine={human} className="open-face">
              {marks.includes(id) && <span className="open-mark">{role === 'mafia' ? '의심이 맞았다' : '잘못 의심했다'}</span>}
            </Card>
          </div>
          <div className="open-words">
            <h3>
              <span className="open-name">{name}</span> {role && ROLE_NAMES[role]}
            </h3>
            <p className="open-fate">{fateOf({ death })}</p>
            {secret && <p>{secretTitle(secret, nameOf)}</p>}
          </div>
        </li>
      ))}
    </ul>
  );
}
