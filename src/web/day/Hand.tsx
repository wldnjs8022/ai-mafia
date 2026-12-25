// 아래 검은 언덕, 내 자리. 지금 내가 할 수 있는 일만 놓인다.

import type { MouseEvent } from 'react';
import { secretCard, secretPlace, secretTitle } from '../../content/index.ts';
import { josa, ROLE_NAMES } from '../../content/words.ts';
import { nameIn } from '../../core/narrate.ts';
import type { PlayerId, Role, ViewPlayer } from '../../core/types.ts';
import { placeArt, roleArt } from '../art/index.ts';
import { Card } from '../parts/Card.tsx';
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
}

/** 빠르게 두 번 누르면 둘째 누름은 첫 누름이 바꿔 놓은 단추에 닿는다. 모르는 새 기권하거나 토론을 접게 하지 않는다 */
function dropSecondPress(event: MouseEvent): void {
  if (event.detail < 2 || !(event.target as Element).closest('button')) return;
  event.preventDefault();
  event.stopPropagation();
}

export function Hand({ session, snap, focusId, vote }: HandProps) {
  const { view, ask } = snap;
  const me = view.players.find((player) => player.id === view.meId);
  const defending = ask?.kind === 'defend';
  return (
    <section
      className={`mine-area ${defending ? 'last-words' : ''}`}
      aria-label="내 자리"
      onClickCapture={dropSecondPress}
    >
      <svg className="hill" viewBox="0 0 560 26" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0,26 C130,-8 380,-8 560,26Z" fill="currentColor" />
      </svg>
      <div className="my-room">
        {me?.alive ? (
          <>
            <MyCards me={me} snap={snap} />
            <Move session={session} snap={snap} vote={vote} me={me} />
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

const DUTY: Record<Role, string> = {
  mafia: '밤마다 한 사람을 없앤다. 낮에는 들키지 않는다.',
  police: '밤마다 한 사람이 마피아인지 알아낸다.',
  doctor: '밤마다 한 사람을 지킨다.',
  citizen: '마피아를 찾아 투표로 내보낸다.',
};

function MyCards({ me, snap: { view, outings } }: { me: ViewPlayer; snap: Snapshot }) {
  const { role, secret } = me;
  if (!role || !secret) return null;
  const place = secretPlace(secret);
  const partner = view.players.find((player) => player.id !== me.id && role === 'mafia' && player.role === 'mafia');
  let duty = DUTY[role];
  if (partner?.alive) duty = `동료는 ${partner.name}. 서로 모르는 척한다.`;
  else if (partner) duty = `동료 ${josa(partner.name, '은/는')} 죽었다.`;
  // 어젯밤에 어디 있었느냐는 물음을 받고서야 저도 모른다는 것을 알게 되면 안 된다
  const went = outings.some((walk) => walk.day === view.day && walk.why === 'secret');
  return (
    <div className="hand">
      <Card svg={roleArt(role)} band={ROLE_NAMES[role]} mine />
      <div className="txt role">
        <b>{ROLE_NAMES[role]}</b>
        <small>{duty}</small>
      </div>
      <Card svg={placeArt(secretCard(secret.cardId).place)} band="비밀" mine />
      <p className="txt">
        {secretTitle(secret, nameIn(view))}
        <small>
          {place}, {me.confessed ? '이제 모두가 안다' : went ? '간밤에 다녀왔다' : '간밤엔 안 갔다'}
        </small>
      </p>
    </div>
  );
}
