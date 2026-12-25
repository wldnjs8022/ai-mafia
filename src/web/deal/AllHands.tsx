// 다 알고 구경하기. 모두의 역할과 비밀이 책상 위에 펼쳐진다.

import type { CSSProperties } from 'react';
import { secretTitle } from '../../content/index.ts';
import { josa, ROLE_NAMES } from '../../content/words.ts';
import { nameIn } from '../../core/narrate.ts';
import type { GameView } from '../../core/types.ts';
import { personArt, roleArt } from '../art/names.ts';
import { Card } from '../parts/Card.tsx';
import { useTitle } from '../parts/title.ts';
import { Flip, Turn } from './Flip.tsx';
import { Go } from './Go.tsx';
import { useFlips } from './useFlips.ts';
import './all-hands.css';

export function AllHands({ view, onDone }: { view: GameView; onDone: () => void }) {
  const { players } = view;
  const title = useTitle();
  const [open, flip] = useFlips(players.length, 420);
  const nameOf = nameIn(view);
  const mafia = players.filter((player) => player.role === 'mafia').map((player) => player.name);
  const known = players.every((player, index) => player.role !== 'mafia' || open[index]);
  return (
    <>
      <h1 className="plaque deal-sign" ref={title} tabIndex={-1}>
        모두의 카드를 먼저 봐요
      </h1>
      <p className={`deal-news ${known ? '' : 'wait'}`}>
        <b>{mafia.length > 1 ? `마피아는 ${josa(mafia[0]!, '과/와')} ${mafia[1]}.` : `마피아는 ${mafia[0]} 혼자.`}</b>{' '}
        다른 사람들은 아직 몰라요.
      </p>
      <ul className="deal-hands" style={{ '--count': players.length } as CSSProperties}>
        {players.map((player, index) => {
          const role = player.role ?? 'citizen';
          return (
            <li
              key={player.id}
              className={`${role} ${open[index] ? '' : 'wait'}`}
              // 가운데에서 몇 자리 떨어져 있는지. 부챗살처럼 벌려 놓는다
              style={{ '--off': index - (players.length - 1) / 2 } as CSSProperties}
            >
              <Flip
                open={open[index]!}
                name={`${player.name}의 카드, ${ROLE_NAMES[role]}`}
                hidden={`${player.name}의 덮인 카드`}
                onFlip={() => flip(index)}
              >
                <Turn className="deal-role">
                  <Card pic={roleArt(role)} />
                </Turn>
                <Turn className="deal-face">
                  <Card pic={personArt(player.id, role === 'mafia' ? 'smug' : 'calm')} />
                </Turn>
              </Flip>
              <div className="deal-facts">
                <h2>
                  {player.name} <b>{ROLE_NAMES[role]}</b>
                </h2>
                <p>{player.secret && secretTitle(player.secret, nameOf)}</p>
              </div>
            </li>
          );
        })}
      </ul>
      <Go label="구경 시작하기" below="아래에 카드가 더 있어요" onDone={onDone} />
    </>
  );
}
