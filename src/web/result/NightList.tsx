import { josa, ROLE_NAMES } from '../../content/words.ts';
import { nameIn, type NameOf } from '../../core/narrate.ts';
import type { EventOf, GameView } from '../../core/types.ts';
import { CARD_BACK, KEYS_ART, portrait } from '../art/index.ts';
import { Art, Card } from '../parts/Card.tsx';
import { deedsOf, headlineOf, nightsOf, outingLines, type NightRecord } from './nights.ts';

function Whisper({ whisper, nameOf }: { whisper: EventOf<'whisper'>; nameOf: NameOf }) {
  const { playerId, targetId, text, to } = whisper;
  return (
    <li>
      <span className="lie-face">
        <Art svg={portrait(playerId, 'smug', 'head')} />
      </span>
      <div>
        <p className="lie-who">
          <b>{nameOf(playerId)}</b>
          {to.length > 1 ? '귓속말' : '혼잣말'}, {josa(nameOf(targetId), '을/를')} 노리며
        </p>
        <p>{text || '말없이 카드 한 장을 가리켰다.'}</p>
      </div>
    </li>
  );
}

function NightRow({ night, nameOf }: { night: NightRecord; nameOf: NameOf }) {
  const { day, whispers, morning, outings } = night;
  const target = morning?.victimId ?? morning?.attackedId;
  return (
    <li className="night-row">
      {target ? (
        <Card
          svg={portrait(target, morning?.victimId ? 'calm' : 'surprised')}
          band={nameOf(target)}
          className={morning?.victimId ? 'dead' : ''}
        />
      ) : (
        <Card svg={morning ? KEYS_ART : CARD_BACK} />
      )}
      <div className="night-deeds">
        <header>
          <p className="night-day">{day === 0 ? '산장 주인이 죽은 밤' : `${day}일째 밤`}</p>
          <h3>{headlineOf(night, nameOf)}</h3>
        </header>
        <dl>
          {deedsOf(night, nameOf).map(([role, deed]) => (
            <div key={role}>
              <dt>{ROLE_NAMES[role]}</dt>
              <dd>{deed}</dd>
            </div>
          ))}
        </dl>
      </div>
      {whispers.length > 0 && (
        <ul className="night-whispers">
          {whispers.map((whisper) => (
            <Whisper key={whisper.seq} whisper={whisper} nameOf={nameOf} />
          ))}
        </ul>
      )}
      {outings.length > 0 && (
        <ul className="night-outings">
          {outingLines(night, nameOf).map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}
    </li>
  );
}

/** 밤마다 누가 무엇을 했는지. 판이 도는 동안에는 저마다 제 몫만 알던 일이다 */
export function NightList({ view }: { view: GameView }) {
  const nameOf = nameIn(view);
  return (
    <section className="result-part" aria-labelledby="nights-title">
      <h2 id="nights-title">밤마다 있었던 일</h2>
      <ol className="nights">
        {nightsOf(view.log).map((night) => (
          <NightRow key={night.day} night={night} nameOf={nameOf} />
        ))}
      </ol>
    </section>
  );
}
