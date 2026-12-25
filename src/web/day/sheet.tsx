// 대사판에 적을 것. 지금 일어난 일을 가장 크게 적는다. 이름은 판 위에 걸리는 명판에, 나머지는 판 안에 들어간다.

import type { ReactNode } from 'react';
import { castMember, secretPlace, secretTitle } from '../../content/index.ts';
import { josa, PLACE_NAMES, ROLE_NAMES } from '../../content/words.ts';
import { claimAt } from '../../core/claims.ts';
import { nameIn } from '../../core/narrate.ts';
import type { EventOf, GameEvent, GameView, PlayerId } from '../../core/types.ts';
import { CLAIMED, claimsBy } from '../parts/claims.ts';
import { clueFrom } from '../parts/clues.ts';
import type { Snapshot } from '../session.ts';
import { Counting, Judging, Nominated } from './Ballots.tsx';
import { InnerLines } from './bits.tsx';
import { lastSaid, type Scene } from './scene.ts';

export interface Sheet {
  /** 명판에 적는 이름이나 때 */
  name: string;
  /** 명판 옆에 작게 적는 것. 몸짓, 누구에게 한 말인지, 붙는 띠 */
  how?: ReactNode;
  body: ReactNode;
}

interface Asked {
  snap: Snapshot;
  scene: Scene;
  pick: PlayerId | null;
  /** 내 표를 이미 냈는지 */
  sent: boolean;
}

export function sheetOf({ snap, scene, pick, sent }: Asked): Sheet | null {
  switch (scene.kind) {
    case 'empty':
      return null;
    case 'choosing':
      return choosing(snap, pick, sent);
    case 'intro':
      return intro(scene.playerId, snap.view);
    case 'event':
      return happening(snap, scene.event, scene.counting);
  }
}

/** 나만 아는 일은 보라색 종이에 적힌다 */
export function isPrivate(scene: Scene): boolean {
  return scene.kind === 'event' && ['walked', 'sighting', 'checked'].includes(scene.event.type);
}

/** 엎어져 있던 카드가 뒤집히며 드러나는 일. 글이 카드를 앞지르지 않게 조금 늦게 떠오른다 */
export function isUnveiling(scene: Scene): boolean {
  return scene.kind === 'event' && ['died', 'confessed'].includes(scene.event.type);
}

function happening(snap: Snapshot, event: GameEvent, counting: boolean): Sheet | null {
  const { view } = snap;
  const nameOf = nameIn(view);
  switch (event.type) {
    case 'opening': {
      const people = Object.values(event.counts).reduce((sum, count) => sum + count, 0);
      return {
        name: '첫날 아침',
        body: (
          <>
            <p className="headline">산장 주인이 숨진 채 발견됐다</p>
            <p className="telling">
              폭설로 길과 전화가 끊겨 아무도 나갈 수 없다. 남은 손님은 {people}명, 범인은 이 안에 있다.
            </p>
          </>
        ),
      };
    }
    case 'morning':
      return morning(event, view);
    case 'brink': {
      const alive = view.players.filter((player) => player.alive).length;
      return {
        name: `${event.day}일째 아침`,
        body: (
          <>
            <p className="headline">오늘이 마지막일 수 있다</p>
            <p className="telling">
              남은 사람은 {alive}명. 오늘 아무도 처형하지 못하면 밤사이 마피아가 이길 수 있다.
            </p>
          </>
        ),
      };
    }
    case 'trace':
      return {
        name: `흔적, ${PLACE_NAMES[event.place]}`,
        how: !event.leftById && '남긴 사람은 모른다',
        body: (
          <>
            <p className="say">{event.text}</p>
            {event.leftById && (
              <span className="aside">
                <b>남긴 사람</b> {nameOf(event.leftById)}
              </span>
            )}
          </>
        ),
      };
    case 'walked':
    case 'sighting':
    case 'checked': {
      const clue = clueFrom(event, view);
      return {
        name: clue?.heading ?? '',
        how: view.meId && '나만 안다',
        body: <p className="say">{clue?.text}</p>,
      };
    }
    case 'said':
      return speech(event, snap);
    case 'silent':
      return silence(event, view);
    case 'confessed':
      return {
        name: nameOf(event.playerId),
        how: '스스로 뒤집었다',
        body: (
          <>
            <p className="headline">{secretTitle(event.secret, nameOf)}</p>
            <p className="telling">
              뒤집힌 카드는 거짓이 없다. 밤에 가는 곳은 <b>{secretPlace(event.secret)}</b>. 역할 카드는 그대로 덮여 있다.
            </p>
          </>
        ),
      };
    case 'nominated':
      return counting
        ? {
            name: '개표',
            how: `${event.ballots.length}장 중 ${snap.revealed}장`,
            body: <Counting event={event} revealed={snap.revealed} view={view} />,
          }
        : {
            name: '지목 투표 결과',
            body: <Nominated event={event} view={view} />,
          };
    case 'judged': {
      const revealed = counting ? snap.revealed : event.judgements.length;
      return {
        name: '처형 찬반',
        how: counting ? `${event.judgements.length}장 중 ${revealed}장` : '찬성이 많아야 처형',
        body: <Judging event={event} revealed={revealed} done={!counting} view={view} />,
      };
    }
    case 'died':
      return {
        name: event.cause === 'executed' ? `${event.day}일째 낮, 처형` : `${event.day}일째 새벽, 살해`,
        body: (
          <>
            <p className="headline">
              {josa(nameOf(event.playerId), '은/는')} {josa(ROLE_NAMES[event.role], '이었다/였다')}
            </p>
            <p className="telling">
              <b>숨기던 비밀</b> {secretTitle(event.secret, nameOf)}
              <br />
              <b>밤에 가는 곳</b> {secretPlace(event.secret)}
            </p>
          </>
        ),
      };
    default:
      return null;
  }
}

function speech(event: EventOf<'said'>, snap: Snapshot): Sheet {
  const { view } = snap;
  const nameOf = nameIn(view);
  const toMe = event.toId !== null && event.toId === view.meId;
  const how = [event.toId && !toMe && `${nameOf(event.toId)}에게`, event.gesture].filter(Boolean).join(', ');
  const claim = claimAt(view.log, event.seq);
  const defending = event.kind === 'defense';
  const borrowed = event.standIn && !snap.scripted;
  return {
    name: nameOf(event.playerId),
    // 붙일 것이 하나도 없으면 빈 쪽지도 걸지 않는다
    how: (claim || defending || toMe || how || borrowed) && (
      <>
        {claim && <span className="tag gold">{CLAIMED[claim]}</span>}
        {defending && <span className="tag red">{claim ? '변론' : '마지막 변론'}</span>}
        {toMe && <span className="tag gold">나에게</span>}
        {how && <span>{how}</span>}
        {borrowed && <span className="stand-in">대본이 대신한 말</span>}
      </>
    ),
    body: (
      <>
        <p className="say">{event.text}</p>
        <InnerLines inner={event.inner} />
      </>
    ),
  };
}

function silence(event: EventOf<'silent'>, view: GameView): Sheet {
  const nameOf = nameIn(view);
  // 변론은 누가 물어서 하는 말이 아니다
  const defending = event.kind === 'defense';
  const asker = view.log.findLast((one) => one.seq < event.seq && one.type === 'said' && one.toId === event.playerId);
  return {
    name: nameOf(event.playerId),
    how: defending ? (
      <span className="tag red">마지막 변론</span>
    ) : (
      asker?.type === 'said' && `${nameOf(asker.playerId)}의 말을 듣고`
    ),
    body: (
      <>
        <p className="say hush">……</p>
        <p className="telling">{defending ? '아무 말도 하지 않았다.' : '대답하지 않았다.'}</p>
      </>
    ),
  };
}

function morning(event: EventOf<'morning'>, view: GameView): Sheet {
  const nameOf = nameIn(view);
  const name = `${event.day}일째 아침`;
  if (event.locked) {
    return {
      name,
      body: (
        <>
          <p className="headline">여벌 열쇠 꾸러미가 사라졌다</p>
          <p className="telling">
            모두 방문을 잠가 아무도 죽지 않았다. 하지만 오늘 밤부터는 문을 잠가도 소용없다.
          </p>
        </>
      ),
    };
  }
  if (!event.victimId) {
    return {
      name,
      body: (
        <>
          <p className="headline">아무도 죽지 않았다</p>
          <p className="telling">밤사이 누군가 습격당했지만 의사가 살려 냈다.</p>
          {event.attackedId && (
            <span className="aside">
              <b>습격당한 사람</b> {nameOf(event.attackedId)}
            </span>
          )}
        </>
      ),
    };
  }
  const last = lastSaid(view, event.victimId);
  return {
    name,
    body: (
      <>
        <p className="headline">밤사이 {josa(nameOf(event.victimId), '이/가')} 숨졌다</p>
        {last && <p className="telling">마지막으로 한 말: “{last.text}”</p>}
      </>
    ),
  };
}

/** 이름 말고는 아는 것이 없는 사람 */
function intro(id: PlayerId, view: GameView): Sheet {
  const member = castMember(id);
  return {
    name: nameIn(view)(id),
    how: member && `${member.age}세, ${member.job}`,
    body: (
      <>
        {member && <p className="say">{member.tagline}</p>}
        <p className="telling">아직 한마디도 하지 않았다.</p>
      </>
    ),
  };
}

function choosing(snap: Snapshot, pick: PlayerId | null, sent: boolean): Sheet {
  const { view, ask } = snap;
  const nameOf = nameIn(view);
  const asking = ask?.kind === 'nominate';
  const last = pick ? lastSaid(view, pick) : null;
  const claims = pick ? claimsBy(view, pick) : [];
  const words = asking
    ? pick
      ? `${josa(nameOf(pick), '을/를')} 지목할까요?`
      : '누구를 지목할까요?'
    : sent
      ? pick
        ? `${josa(nameOf(pick), '을/를')} 지목했다.`
        : '이번에는 기권했다.'
      : '모두 지목할 사람을 고르고 있다.';
  return {
    name: '지목 투표',
    body: (
      <>
        <p className="say">{words}</p>
        {asking && !pick && (
          <p className="telling">의심스러운 사람을 누르면 등불이 그 사람을 비춰요. 두 표 이상, 혼자 가장 많이 받은 사람이 지목돼요.</p>
        )}
        {claims.length > 0 && <p className="telling">{claims.join(', ')}</p>}
        {last && <p className="telling">마지막으로 한 말: “{last.text}”</p>}
      </>
    ),
  };
}
