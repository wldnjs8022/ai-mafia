// 무대 아래쪽 나무 틀, 내 자리. 지금 내가 할 수 있는 일만 놓인다.

import type { MouseEvent } from 'react';
import { ROLE_NAMES } from '../../content/words.ts';
import { nameIn } from '../../core/narrate.ts';
import type { PlayerId, ViewPlayer } from '../../core/types.ts';
import { roleArt, secretArt } from '../art/names.ts';
import { Card } from '../parts/Card.tsx';
import { useSecondPress } from '../parts/second.ts';
import type { Session, Snapshot } from '../session.ts';
import { Defend } from './Defend.tsx';
import { noticeFor } from './notice.ts';
import { Speak } from './Speak.tsx';
import { Judge, Nominate, type Vote } from './Voting.tsx';
import { Watch } from './Watch.tsx';
import './hand.css';

interface HandProps {
  session: Session;
  snap: Snapshot;
  /** 구경할 때 자세히 볼 사람 */
  focusId: PlayerId;
  vote: Vote;
  /** 내 카드를 크게 펼친다 */
  onCards: () => void;
}

export function Hand({ session, snap, focusId, vote, onCards }: HandProps) {
  const { view, ask } = snap;
  const me = view.players.find((player) => player.id === view.meId);
  const mine = ask !== null && ask.playerId === view.meId;
  const isSecond = useSecondPress(`${ask?.kind}/${vote.talking}`);
  /** 빠르게 두 번 누르면 둘째 누름은 첫 누름이 바꿔 놓은 단추에 닿는다. 모르는 새 기권하거나 토론을 접게 하지 않는다 */
  const dropSecondPress = (event: MouseEvent) => {
    // 자판으로 누른 것은 detail이 0이다
    const second = event.detail > 1 || (event.detail === 1 && isSecond(event));
    if (!second || !(event.target as Element).closest('button')) return;
    event.preventDefault();
    event.stopPropagation();
  };
  return (
    <section className={`mine-area ${mine ? 'my-turn' : ''}`} aria-label="내 자리" onClickCapture={dropSecondPress}>
      <div className="my-room">
        {me?.alive ? (
          <>
            <Move session={session} snap={snap} vote={vote} me={me} />
            <MyCards me={me} onOpen={onCards} />
          </>
        ) : (
          <Watch session={session} snap={snap} focusId={focusId} />
        )}
      </div>
    </section>
  );
}

type MoveProps = Pick<HandProps, 'session' | 'snap' | 'vote'> & { me: ViewPlayer };

function Move({ session, snap, vote, me }: MoveProps) {
  const { ask } = snap;
  if (ask?.kind === 'defend') return <Defend session={session} snap={snap} />;
  if (ask?.kind === 'judge') return <Judge session={session} name={nameIn(snap.view)(ask.nomineeId)} />;
  if (ask?.kind === 'nominate' && !vote.talking) return <Nominate snap={snap} vote={vote} />;
  if (snap.canSpeak && !vote.sent) return <Speak session={session} snap={snap} vote={vote} />;

  const { heading, text } = noticeFor(snap, me.id);
  return (
    <div className="quiet">
      <h2>{heading}</h2>
      <p>{text}</p>
    </div>
  );
}

/** 틀에 꽂아 둔 내 카드 두 장. 누르면 크게 펼친다 */
function MyCards({ me, onOpen }: { me: ViewPlayer; onOpen: () => void }) {
  const { role, secret } = me;
  if (!role || !secret) return null;
  return (
    <button type="button" className="my-cards" aria-label={`내 카드 보기, 역할은 ${ROLE_NAMES[role]}`} onClick={onOpen}>
      <Card pic={roleArt(role)} plate={ROLE_NAMES[role]} />
      <Card pic={secretArt(secret.cardId)} plate="비밀" />
    </button>
  );
}
