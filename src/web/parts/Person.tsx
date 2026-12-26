// 수첩의 왼쪽 쪽에 붙은 한 사람의 사진과 그 사람에 대해 아는 것.

import { secretPlace, secretTitle } from '../../content/index.ts';
import { ROLE_NAMES } from '../../content/words.ts';
import { NO_NAME } from '../../core/game.ts';
import { nameIn } from '../../core/narrate.ts';
import type { GameView, PlayerId, ViewPlayer } from '../../core/types.ts';
import { secretArt } from '../art/names.ts';
import { Face } from '../day/Face.tsx';
import { fateOf } from '../result/transcript.ts';
import type { Snapshot } from '../session.ts';
import { claimsBy } from './claims.ts';
import { myStory } from './my-story.ts';
import './person.css';
import { Pic } from './Pic.tsx';
import { sayingsBy } from './sayings.ts';
import { votesBy } from './votes.ts';

interface PersonProps {
  player: ViewPlayer;
  snap: Snapshot;
  onMark: (id: PlayerId) => void;
}

export function Person({ player, snap, onMark }: PersonProps) {
  const { view, marks, seeAll } = snap;
  const isMe = player.id === view.meId;
  const canMark = player.alive && !isMe && !seeAll && player.role === null;
  const marked = marks.includes(player.id);
  const mark = marked ? '의심 중' : '의심하기';
  const claims = claimsBy(view, player.id);
  return (
    <li className={`book-person ${player.alive ? '' : 'gone'}`}>
      <span className="book-photo">
        <Face id={player.id} />
        {marked && <Pic className="book-stamp" name="icon/doubt" />}
      </span>
      <div className="book-head">
        <p className="book-name">
          <b>{player.name}</b>
          {isMe && player.name !== NO_NAME && <span className="book-me">나</span>}
          {player.role && <span className={`role-chip ${player.role}`}>{ROLE_NAMES[player.role]}</span>}
          {player.death && <span className="book-fate">{fateOf(player)}</span>}
        </p>
        {claims.length > 0 && (
          <ul className="book-claims">
            {claims.map((claim) => (
              <li key={claim}>{claim}</li>
            ))}
          </ul>
        )}
      </div>
      {canMark && (
        <button
          type="button"
          className="book-mark"
          aria-pressed={marked}
          aria-label={`${player.name}, ${mark}`}
          onClick={() => onMark(player.id)}
        >
          <span className="book-seal">
            <Pic name="icon/doubt" />
          </span>
          {mark}
        </button>
      )}
      <div className="book-more">
        {player.secret && (
          <p className="book-secret">
            <Pic name={secretArt(player.secret.cardId)} />
            <span>
              비밀은 “{secretTitle(player.secret, nameIn(view))}”, 밤에 가는 곳은 {secretPlace(player.secret)}.
            </span>
          </p>
        )}
        {isMe && !seeAll && <MySecret me={player} view={view} />}
        <Votes lines={votesBy(snap, player.id)} />
        <Sayings player={player} view={view} />
      </div>
    </li>
  );
}

/** "1일째 강두칠 지목"을 날짜와 한 일로 나눠 적는다 */
function Votes({ lines }: { lines: string[] }) {
  if (lines.length === 0) return <p className="book-votes none">아직 던진 표가 없다</p>;
  return (
    <ul className="book-votes">
      {lines.map((line) => {
        const [day, ...did] = line.split(' ');
        return (
          <li key={day}>
            <b>{day}</b> {did.join(' ')}
          </li>
        );
      })}
    </ul>
  );
}

/** 카드를 받을 때 읽은 이야기. 둘러대든 털어놓든 다시 봐야 말이 된다 */
function MySecret({ me, view }: { me: ViewPlayer; view: GameView }) {
  if (!me.secret) return null;
  const { truth, stake } = myStory(me.secret, nameIn(view));
  return (
    <details className="book-said">
      <summary>내 비밀 이야기</summary>
      <p>{truth}</p>
      <p>
        <span>숨기고 싶은 까닭</span>
        {stake}
      </p>
    </details>
  );
}

function Sayings({ player, view }: { player: ViewPlayer; view: GameView }) {
  const days = sayingsBy(view, player.id);
  if (days.length === 0) return null;
  const words = `지금까지 한 말 ${days.flatMap(({ sayings }) => sayings).length}마디`;
  return (
    <details className="book-said">
      <summary aria-label={`${player.name}, ${words}`}>{words}</summary>
      {days.map(({ day, sayings }) => (
        <section key={day}>
          <h4>{day}일째</h4>
          {sayings.map(({ seq, to, text }) => (
            <p key={seq}>
              <span>{to}</span>
              {text}
            </p>
          ))}
        </section>
      ))}
    </details>
  );
}
