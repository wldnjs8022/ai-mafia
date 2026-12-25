// 수첩의 오른쪽 쪽. 흔적과 나만 아는 것이 쪽지로 꽂혀 있다.

import type { GameEvent, GameView, PlayerId } from '../../core/types.ts';
import { placeArt, sleepArt } from '../art/names.ts';
import { Face } from '../day/Face.tsx';
import type { Snapshot } from '../session.ts';
import './clues.css';
import { cluesIn, quietNights, type Clue } from './clues.ts';
import { Photo } from './Photo.tsx';

export function Clues({ snap: { view, seeAll, outings } }: { snap: Snapshot }) {
  const clues = cluesIn(view);
  const open = clues.filter((clue) => !clue.secret);
  const secret = [...clues.filter((clue) => clue.secret), ...(seeAll ? [] : quietNights(view, outings))].sort(
    (a, b) => a.seq - b.seq,
  );
  return (
    <>
      <section className="book-slips">
        <h3>흔적</h3>
        {open.length === 0 && <p className="book-none">아직 나온 흔적이 없다.</p>}
        <Slips clues={open} view={view} />
      </section>
      {(view.meId || seeAll) && (
        <section className="book-slips mine">
          <h3>{seeAll ? '남들은 모르는 것' : '나만 아는 것'}</h3>
          {secret.length === 0 && <p className="book-none">아직 없다.</p>}
          <Slips clues={secret} view={view} />
        </section>
      )}
      <i className="book-blank" />
    </>
  );
}

function Slips({ clues, view }: { clues: Clue[]; view: GameView }) {
  const eventAt = new Map(view.log.map((event) => [event.seq, event]));
  return (
    <ul>
      {clues.map((clue) => {
        const { pic, who } = pictureOf(clue, eventAt.get(clue.seq)!, view);
        return (
          <li key={`${clue.seq} ${clue.heading}`} className="book-slip">
            <span className="book-slip-pic">
              {pic && <Photo name={pic} />}
              {who && <Face id={who} />}
            </span>
            <p>
              <b>
                {clue.day}일째, {clue.heading.replace('흔적, ', '')}
              </b>
              {clue.text}
            </p>
          </li>
        );
      })}
    </ul>
  );
}

/** 쪽지에 붙일 사진. 어디인지와 누구인지 */
function pictureOf(clue: Clue, event: GameEvent, view: GameView): { pic?: string; who?: PlayerId } {
  switch (event.type) {
    case 'trace':
      return { pic: placeArt(event.place) };
    case 'walked':
      return { pic: placeArt(event.place), who: event.playerId };
    case 'sighting':
      return { pic: placeArt(event.place), who: event.seenId };
    case 'checked':
      return { who: event.targetId };
    default: {
      // 일어나지 않은 일은 아침 사건에 붙어 온다. 방에서 잔 밤이거나, 주인을 해친 동료의 이야기다
      const me = view.players.find((player) => player.id === view.meId)!;
      const partner = view.players.find((player) => player !== me && me.role === 'mafia' && player.role === 'mafia');
      if (partner && clue.heading.includes('동료')) return { who: partner.id };
      return { pic: sleepArt(me.id) };
    }
  }
}
