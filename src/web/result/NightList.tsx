import { josa, ROLE_NAMES } from '../../content/words.ts';
import { nameIn, type NameOf } from '../../core/narrate.ts';
import type { EventOf, GameView } from '../../core/types.ts';
import { placeArt, sleepArt } from '../art/names.ts';
import { Badge } from './Badge.tsx';
import { LatePic } from './Late.tsx';
import { deedsOf, headlineOf, nightsOf, outingLines, type NightRecord } from './nights.ts';
import { Storey } from './Storey.tsx';
import './nights.css';

/** 그 밤의 창에 비친 그림. 숨진 사람의 자는 모습은 영정이 되고, 의사가 살린 사람은 그대로 곤히 잔다 */
function sightOf({ morning }: NightRecord): { pic: string; kind: 'event' | 'gone' } {
  if (!morning) return { pic: 'event/opening', kind: 'event' };
  if (morning.locked) return { pic: 'event/keys', kind: 'event' };
  return { pic: sleepArt(morning.victimId ?? morning.attackedId!), kind: morning.victimId ? 'gone' : 'event' };
}

function Whisper({ whisper, nameOf }: { whisper: EventOf<'whisper'>; nameOf: NameOf }) {
  const { playerId, targetId, text, to } = whisper;
  const whom = josa(nameOf(targetId), '을/를');
  return (
    <li>
      <Badge id={playerId} emotion="smug" mafia />
      <div>
        <p className="past-who">
          <b>{nameOf(playerId)}</b>
          {text ? `${to.length > 1 ? '귓속말' : '혼잣말'}, ${whom} 노리며` : '말없이'}
        </p>
        <p>{text || `${whom} 가리켰다.`}</p>
      </div>
    </li>
  );
}

function PastNight({ night, nameOf }: { night: NightRecord; nameOf: NameOf }) {
  const { day, outings } = night;
  const { pic, kind } = sightOf(night);
  // 혼자 남은 마피아가 말없이 나간 밤이면 옮길 말이 없다
  const whispers = night.whispers.filter(({ text, to }) => text || to.length > 1);
  return (
    <li className="past-night">
      <div className={`past-window ${kind}`}>
        <span>
          <LatePic name={pic} />
        </span>
      </div>
      <div className="past-paper">
        <p className="past-day">
          <span>{day === 0 ? '산장 주인이 죽은 밤' : `${day}일째 밤`}</span>
        </p>
        <h3>{headlineOf(night, nameOf)}</h3>
        <dl>
          {deedsOf(night, nameOf).map(([role, deed]) => (
            <div key={role}>
              <dt className={role}>{ROLE_NAMES[role]}</dt>
              <dd>{deed}</dd>
            </div>
          ))}
        </dl>
        {whispers.length > 0 && (
          <ul className="past-whispers">
            {whispers.map((whisper) => (
              <Whisper key={whisper.seq} whisper={whisper} nameOf={nameOf} />
            ))}
          </ul>
        )}
        {outings.length > 0 && (
          <ul className="past-outings">
            {outingLines(night, nameOf).map((line, at) => (
              <li key={line}>
                <span className="photo">
                  <LatePic name={placeArt(outings[at]!.walk.place)} />
                </span>
                <p>{line}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </li>
  );
}

/** 밤마다 누가 무엇을 했는지. 판이 도는 동안에는 저마다 제 몫만 알던 일이다 */
export function NightList({ view }: { view: GameView }) {
  const nameOf = nameIn(view);
  return (
    <Storey id="nights-title" title="밤마다 있었던 일" className="nights-storey">
      <ol className="past-nights">
        {nightsOf(view.log).map((night) => (
          <PastNight key={night.day} night={night} nameOf={nameOf} />
        ))}
      </ol>
    </Storey>
  );
}
