// 기록 한 줄. 사건은 한번 일어나면 바뀌지 않으므로 다시 그리지 않는다.

import { memo } from 'react';
import { secretPlace, secretTitle } from '../../content/index.ts';
import { josa, ROLE_NAMES } from '../../content/words.ts';
import type { ClaimedRole } from '../../core/claims.ts';
import { narrate, type NameOf } from '../../core/narrate.ts';
import type { EventOf, GameEvent, GameView } from '../../core/types.ts';
import { CLAIMED } from '../parts/claims.ts';
import { clueFrom } from '../parts/clues.ts';
import { nominationResult, verdictResult } from './Ballots.tsx';
import { InnerLines } from './bits.tsx';
import { Face } from './Face.tsx';
import { tallyOf } from './scene.ts';

interface EntryProps {
  event: GameEvent;
  view: GameView;
  nameOf: NameOf;
  /** 이 말에서 처음 밝힌 정체 */
  claim: ClaimedRole | undefined;
  /** 속마음까지 보이는지. 바뀌면 다시 그려야 한다 */
  open: boolean;
  /** 대본이 대신한 말이라고 굳이 적지 않는다 */
  quietStandIn: boolean;
  onStage: boolean;
  onReplay: (seq: number) => void;
}

export const Entry = memo(
  function Entry(props: EntryProps) {
    const { event, view, nameOf } = props;
    switch (event.type) {
      case 'said':
        return <Line {...props} event={event} />;
      case 'nominated':
        return <Nomination event={event} view={view} nameOf={nameOf} />;
      case 'judged':
        return <Verdict event={event} view={view} nameOf={nameOf} />;
      case 'opening':
        return (
          <>
            <Divider text="첫날 아침" />
            <Note heading="사건">{narrate(event, nameOf)}</Note>
          </>
        );
      case 'morning':
        return (
          <>
            <Divider text={`${event.day}일째 아침`} />
            <Note heading="밤사이">{overnight(event, nameOf)}</Note>
          </>
        );
      case 'nightfall':
        return <Divider text={`${event.day}일째 밤`} />;
      case 'brink':
        return <Note heading="마지막 고비">{narrate(event, nameOf)}</Note>;
      case 'died':
        return (
          <Note heading="정체">
            {josa(nameOf(event.playerId), '은/는')} {josa(ROLE_NAMES[event.role], '이었다/였다')}. 숨기던 비밀은{' '}
            {cardOf(event, nameOf)}
          </Note>
        );
      case 'confessed':
        return (
          <Note heading="비밀 카드">
            {josa(nameOf(event.playerId), '이/가')} 스스로 뒤집었다. {cardOf(event, nameOf)}
          </Note>
        );
      case 'silent':
        return (
          <Note heading={nameOf(event.playerId)}>
            {event.kind === 'defense' ? '마지막 변론에서 아무 말도 하지 않았다.' : '대답하지 않았다.'}
          </Note>
        );
      case 'trace':
      case 'walked':
      case 'sighting':
      case 'checked': {
        const clue = clueFrom(event, view)!;
        return (
          <Note heading={clue.heading} secret={clue.secret}>
            {clue.text}
          </Note>
        );
      }
      case 'whisper':
        return (
          <Note heading={`${nameOf(event.playerId)}의 ${event.to.length > 1 ? '귓속말' : '혼잣말'}`} secret>
            {event.text && `“${event.text}” `}노리는 사람은 {nameOf(event.targetId)}.
          </Note>
        );
      case 'moved':
        return (
          <Note heading="지난밤" secret>
            {narrate(event, nameOf)}
          </Note>
        );
      default:
        return null;
    }
  },
  (before, after) =>
    before.event.seq === after.event.seq &&
    before.open === after.open &&
    before.onStage === after.onStage &&
    before.quietStandIn === after.quietStandIn &&
    before.onReplay === after.onReplay,
);

/** 앞면이 드러난 비밀 카드에 적힌 것 */
function cardOf({ secret }: EventOf<'died'> | EventOf<'confessed'>, nameOf: NameOf): string {
  return `“${secretTitle(secret, nameOf)}”, 밤에 가는 곳은 ${secretPlace(secret)}.`;
}

function overnight(event: EventOf<'morning'>, nameOf: NameOf): string {
  if (event.locked) return '모두 방문을 잠가 아무도 죽지 않았다. 대신 여벌 열쇠 꾸러미가 사라졌다.';
  if (event.victimId) return `${josa(nameOf(event.victimId), '이/가')} 숨졌다.`;
  const saved = '의사가 한 사람을 살려 냈다. 아무도 죽지 않았다.';
  return event.attackedId ? `${saved} 습격당한 사람은 ${nameOf(event.attackedId)}.` : saved;
}

function Divider({ text }: { text: string }) {
  return (
    <li className="divider">
      <h2>{text}</h2>
    </li>
  );
}

function Note({ heading, secret = false, children }: { heading: string; secret?: boolean; children: React.ReactNode }) {
  return (
    <li className={`entry note ${secret ? 'private' : ''}`}>
      <b>{heading}</b>
      {children}
    </li>
  );
}

function Line(props: EntryProps & { event: EventOf<'said'> }) {
  const { event, view, nameOf, claim, quietStandIn, onStage, onReplay } = props;
  const name = nameOf(event.playerId);
  const to = event.toId && (event.toId === view.meId ? '나에게' : `${nameOf(event.toId)}에게`);
  const how = [to, event.gesture].filter(Boolean).join(', ');
  return (
    <li className={`entry ${onStage ? 'on-stage' : ''}`}>
      <button type="button" className="bust" aria-label={`${name}의 말 다시 보기`} onClick={() => onReplay(event.seq)}>
        <Face id={event.playerId} emotion={event.emotion} />
      </button>
      <div>
        <p className="head">
          <b>{name}</b>
          {claim && <span className="tag yellow">{CLAIMED[claim]}</span>}
          {event.kind === 'defense' && <span className="tag red">변론</span>}
          {how}
          {event.standIn && !quietStandIn && <span className="stand-in">대본이 대신한 말</span>}
        </p>
        <p className="say">{event.text}</p>
        <InnerLines inner={event.inner} />
      </div>
    </li>
  );
}

function Nomination({ event, view, nameOf }: { event: EventOf<'nominated'>; view: GameView; nameOf: NameOf }) {
  const ballotOf = new Map(event.ballots.map((ballot) => [ballot.playerId, ballot]));
  return (
    <li className="entry vote">
      <p className="head">
        <b className="red">지목 투표</b>
        {nominationResult(event, view)}.
      </p>
      <ul className="vote-groups">
        {tallyOf(event).map(({ targetId, voterIds }) => (
          <li key={targetId ?? 'none'}>
            <span className="vote-to">
              {targetId && <Face id={targetId} />}
              <span>
                <b>{targetId ? nameOf(targetId) : '기권'}</b> {voterIds.length}표
              </span>
            </span>
            <ul>
              {voterIds.map((id) => (
                <li key={id}>
                  <b>{nameOf(id)}</b>
                  {ballotOf.get(id)?.line && <q>{ballotOf.get(id)?.line}</q>}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </li>
  );
}

function Verdict({ event, view, nameOf }: { event: EventOf<'judged'>; view: GameView; nameOf: NameOf }) {
  const sides = [
    { title: '처형한다', items: event.judgements.filter((one) => one.guilty) },
    { title: '살려 둔다', items: event.judgements.filter((one) => !one.guilty) },
  ];
  return (
    <li className="entry vote">
      <p className="head">
        <b className="red">처형 찬반</b>
        {verdictResult(event, view)}.
      </p>
      <ul className="vote-groups">
        {sides
          .filter(({ items }) => items.length > 0)
          .map(({ title, items }) => (
            <li key={title}>
              <span className="vote-to">
                <span>
                  <b>{title}</b> {items.length}표
                </span>
              </span>
              <ul>
                {items.map(({ playerId, line }) => (
                  <li key={playerId}>
                    <b>{nameOf(playerId)}</b>
                    {line && <q>{line}</q>}
                  </li>
                ))}
              </ul>
            </li>
          ))}
      </ul>
    </li>
  );
}
