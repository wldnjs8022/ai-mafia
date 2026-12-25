// 수첩. 누가 무엇을 말하고 누구에게 표를 던졌는지, 어떤 단서가 나왔는지 모아 둔다.

import { fillNames, secretCard } from '../../content/index.ts';
import { ROLE_NAMES } from '../../content/words.ts';
import { NO_NAME } from '../../core/game.ts';
import { describeCard, nameIn } from '../../core/narrate.ts';
import type { GameView, PlayerId, ViewPlayer } from '../../core/types.ts';
import { portrait } from '../art/index.ts';
import { fateOf } from '../result/transcript.ts';
import type { Snapshot } from '../session.ts';
import '../styles/notebook.css';
import { Art } from './Card.tsx';
import { claimsBy } from './claims.ts';
import { cluesIn, quietNights } from './clues.ts';
import { Dialog } from './Dialog.tsx';
import { headcount } from './headcount.ts';
import { sayingsBy } from './sayings.ts';
import { votesBy } from './votes.ts';

interface NotebookProps {
  snap: Snapshot;
  onMark: (id: PlayerId) => void;
  onClose: () => void;
}

function known(player: ViewPlayer, view: GameView): string {
  const parts: string[] = [];
  if (player.death) parts.push(fateOf(player));
  if (player.role) parts.push(ROLE_NAMES[player.role]);
  if (player.secret) parts.push(`비밀: ${describeCard(player.secret, nameIn(view))}`);
  return parts.join(' · ');
}

export function Notebook({ snap, onMark, onClose }: NotebookProps) {
  const { view, seeAll, outings } = snap;
  const clues = cluesIn(view);
  const open = clues.filter((clue) => !clue.secret);
  const secret = [...clues.filter((clue) => clue.secret), ...(seeAll ? [] : quietNights(view, outings))].sort(
    (a, b) => a.seq - b.seq,
  );
  const { alive, mafia } = headcount(view);
  return (
    <Dialog title="수첩" onClose={onClose} wide>
      <p className="book-count">
        남은 {alive}명 중 마피아 {mafia}명
      </p>
      <ul className="book-people">
        {view.players.map((player) => (
          <Person key={player.id} player={player} snap={snap} onMark={onMark} />
        ))}
      </ul>
      {!seeAll && <p className="dialog-note">누구를 의심하는지는 나만 봐요. 끝나면 얼마나 맞혔는지 알려 드려요.</p>}
      <div className="book-clues">
        <section>
          <h3>흔적</h3>
          {open.length === 0 && <p>아직 나온 흔적이 없다.</p>}
          {open.map((clue) => (
            <p key={clue.seq}>
              <b>
                {clue.day}일째, {clue.heading.replace('흔적, ', '')}
              </b>
              {clue.text}
            </p>
          ))}
        </section>
        {(view.meId || seeAll) && (
          <section className="private">
            <h3>{seeAll ? '남들은 모르는 것' : '나만 아는 것'}</h3>
            {secret.length === 0 && <p>아직 없다.</p>}
            {secret.map((clue) => (
              <p key={`${clue.seq} ${clue.heading}`}>
                <b>
                  {clue.day}일째, {clue.heading}
                </b>
                {clue.text}
              </p>
            ))}
          </section>
        )}
      </div>
    </Dialog>
  );
}

function Person({ player, snap, onMark }: { player: ViewPlayer; snap: Snapshot; onMark: (id: PlayerId) => void }) {
  const { view, marks, seeAll } = snap;
  const votes = votesBy(snap, player.id);
  const fact = known(player, view);
  const canMark = player.alive && player.id !== view.meId && !seeAll && player.role === null;
  const marked = marks.includes(player.id);
  const mark = marked ? '의심 중' : '의심하기';
  return (
    <li className={player.alive ? '' : 'dead'}>
      <span className="book-face">
        <Art svg={portrait(player.id, 'calm', 'head')} />
      </span>
      <div>
        <p className="book-name">
          <b>{player.name}</b>
          {player.id === view.meId && player.name !== NO_NAME && <span>나</span>}
        </p>
        {fact && <p className="book-fact">{fact}</p>}
        {player.id === view.meId && !seeAll && <MySecret me={player} view={view} />}
        {claimsBy(view, player.id).map((claim) => (
          <p key={claim} className="book-claim">
            {claim}
          </p>
        ))}
        <p className="book-votes">{votes.length > 0 ? votes.join(' / ') : '아직 던진 표가 없다'}</p>
        <Sayings player={player} view={view} />
      </div>
      {canMark && (
        <button
          type="button"
          className={`book-mark ${marked ? 'on' : ''}`}
          aria-pressed={marked}
          aria-label={`${player.name}, ${mark}`}
          onClick={() => onMark(player.id)}
        >
          {mark}
        </button>
      )}
    </li>
  );
}

/** 패를 받을 때 읽은 이야기. 둘러대든 털어놓든 다시 봐야 말이 된다 */
function MySecret({ me, view }: { me: ViewPlayer; view: GameView }) {
  if (!me.secret) return null;
  const secret = me.secret;
  const { truth, stake } = secretCard(secret.cardId);
  const fill = (text: string) => fillNames(text, secret, nameIn(view));
  return (
    <details className="book-said">
      <summary>내 비밀 이야기</summary>
      <p>{fill(truth)}</p>
      <p>
        <span>숨기고 싶은 까닭</span>
        {fill(stake)}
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
          <h3>{day}일째</h3>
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
