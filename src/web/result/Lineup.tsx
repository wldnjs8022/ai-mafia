// 막이 내리기 전에 모두가 나란히 선다. 누가 무엇이었는지는 앞에 걸린 명판에 적혀 있다.

import type { CSSProperties } from 'react';
import { ROLE_NAMES } from '../../content/words.ts';
import type { EventOf, PlayerId, Team, ViewPlayer } from '../../core/types.ts';
import { personArt } from '../art/names.ts';
import { pictureUrl } from '../art/pictures.ts';
import { Puppet } from '../day/Puppet.tsx';
import { Laurel } from './Laurel.tsx';
import { isCaught, moodOf } from './mood.ts';
import './cast.css';

interface LineupProps {
  players: readonly ViewPlayer[];
  winner: Team;
  /** 지금 들리는 뒷이야기 */
  tale: EventOf<'said'> | null;
  /** 할 말을 고르는 사람들 */
  thinking: readonly PlayerId[];
}

/** 넓은 화면에서는 한 줄로, 전화기에서는 두 줄로 엇갈려 선다. 어느 쪽을 쓸지는 CSS가 고른다 */
function spotOf(at: number, all: number): CSSProperties {
  const back = Math.ceil(all / 2);
  const behind = at < back;
  const wide = (at + 0.5) / all;
  const tall = ((behind ? at : at - back) + (behind ? 0.5 : 1)) / ((all + 1) / 2);
  return {
    '--wide-x': wide,
    '--wide-back': at % 2,
    // 그림은 모두 오른쪽을 본다. 오른쪽에 선 사람은 뒤집어 가운데를 보게 한다
    '--wide-turn': wide > 0.5 ? -1 : 1,
    '--tall-x': tall,
    '--tall-back': behind ? 1 : 0,
    '--tall-turn': tall > 0.5 ? -1 : 1,
  } as CSSProperties;
}

export function Lineup({ players, winner, tale, thinking }: LineupProps) {
  const cast = players.map((player, at) => {
    const told = tale?.playerId === player.id;
    const art = personArt(player.id, told ? tale.emotion : moodOf(player, winner));
    const state = [told && 'cast-told', !player.alive && 'dead', player.role === 'mafia' && 'mafia'].filter(Boolean).join(' ');
    return { player, art, state, spot: spotOf(at, players.length) };
  });
  const classes = ['cast', tale && 'listening', players.length > 6 && 'crowded'];
  return (
    <div className={classes.filter(Boolean).join(' ')} style={{ '--n': players.length } as CSSProperties}>
      <div aria-hidden="true">
        {cast.map(({ player, art, state, spot }) => (
          <span key={player.id} className={`cast-doll deep ${state}`} style={spot}>
            <span className="cast-body">
              <Puppet name={art} />
              {isCaught(player) && (
                <span className="cast-rope" style={{ '--body': `url("${pictureUrl(art)}")` } as CSSProperties} />
              )}
            </span>
          </span>
        ))}
        <span className="cast-riser deep" />
        <span className="cast-apron deep" />
      </div>
      <ul aria-label="모두의 정체">
        {cast.map(({ player, state, spot }) => (
          <li key={player.id} className={`cast-plate deep ${state}`} style={spot}>
            <Laurel />
            <span className="cast-name">{player.name}</span>
            <b>{player.role && ROLE_NAMES[player.role]}</b>
            <Laurel right />
            {thinking.includes(player.id) && <i className="cast-thinking" aria-hidden="true" />}
          </li>
        ))}
      </ul>
    </div>
  );
}
