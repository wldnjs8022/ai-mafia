// 무대에 펼쳐지는 종이. 지금 일어난 일을 가장 크게 적는다.

import { castMember, secretCard, secretPlace, secretTitle } from '../../content/index.ts';
import { josa, PLACE_NAMES, ROLE_NAMES } from '../../content/words.ts';
import { claimAt } from '../../core/claims.ts';
import { nameIn } from '../../core/narrate.ts';
import type { EventOf, GameEvent, GameView, PlayerId, Role } from '../../core/types.ts';
import { placeArt, roleArt } from '../art/index.ts';
import { Card } from '../parts/Card.tsx';
import { CLAIMED, claimsBy } from '../parts/claims.ts';
import { clueFrom } from '../parts/clues.ts';
import type { Snapshot } from '../session.ts';
import { Counting, Judging, Nominated } from './Ballots.tsx';
import { InnerLines, Who } from './bits.tsx';
import { lastSaid, type Scene } from './scene.ts';

interface PaperProps {
  snap: Snapshot;
  scene: Scene;
  pick: PlayerId | null;
  /** 내 표를 이미 냈는지 */
  sent: boolean;
}

export function Paper({ snap, scene, pick, sent }: PaperProps) {
  if (scene.kind === 'empty') return null;
  if (scene.kind === 'choosing') return <Choosing snap={snap} pick={pick} sent={sent} />;
  if (scene.kind === 'intro') return <Intro id={scene.playerId} view={snap.view} />;
  return <Happening snap={snap} event={scene.event} counting={scene.counting} />;
}

/** 나만 아는 일은 보라색 종이에 적힌다 */
export function isPrivate(scene: Scene): boolean {
  return scene.kind === 'event' && ['walked', 'sighting', 'checked'].includes(scene.event.type);
}

function Happening({ snap, event, counting }: { snap: Snapshot; event: GameEvent; counting: boolean }) {
  const { view } = snap;
  const nameOf = nameIn(view);
  switch (event.type) {
    case 'opening':
      return <Opening counts={event.counts} />;
    case 'morning':
      return <Morning event={event} view={view} />;
    case 'brink': {
      const alive = view.players.filter((player) => player.alive).length;
      return (
        <>
          <Who name={`${event.day}일째 아침`} />
          <p className="headline">오늘이 마지막일 수 있다</p>
          <p className="telling">남은 사람은 {alive}명. 오늘 아무도 처형하지 못하면 밤사이 마피아가 이길 수 있다.</p>
        </>
      );
    }
    case 'trace':
      return (
        <>
          <Who name={`흔적, ${PLACE_NAMES[event.place]}`}>누가 남겼는지는 모른다</Who>
          <p className="say">{event.text}</p>
          {event.leftById && (
            <span className="aside">
              <b>남긴 사람</b>
              {nameOf(event.leftById)}
            </span>
          )}
        </>
      );
    case 'walked':
    case 'sighting':
    case 'checked': {
      const clue = clueFrom(event, view);
      return (
        <>
          <Who name={clue?.heading ?? ''}>{view.meId && '나 말고는 아무도 모른다'}</Who>
          <p className="say">{clue?.text}</p>
        </>
      );
    }
    case 'said':
      return <Speech event={event} snap={snap} />;
    case 'silent':
      return <Silence event={event} view={view} />;
    case 'confessed':
      return (
        <>
          <Who name={nameOf(event.playerId)}>스스로 뒤집은 진짜 비밀 카드다</Who>
          <p className="headline">{secretTitle(event.secret, nameOf)}</p>
          <p className="telling">
            밤에 가는 곳은 <b>{secretPlace(event.secret)}</b>. 역할은 아직 모른다.
          </p>
        </>
      );
    case 'nominated':
      return counting ? (
        <Counting event={event} revealed={snap.revealed} view={view} />
      ) : (
        <Nominated event={event} view={view} />
      );
    case 'judged':
      return (
        <Judging
          event={event}
          revealed={counting ? snap.revealed : event.judgements.length}
          done={!counting}
          view={view}
        />
      );
    case 'died':
      return <Died event={event} view={view} />;
    default:
      return null;
  }
}

function Speech({ event, snap }: { event: EventOf<'said'>; snap: Snapshot }) {
  const { view } = snap;
  const nameOf = nameIn(view);
  const toMe = event.toId !== null && event.toId === view.meId;
  const how = [event.toId && !toMe && `${nameOf(event.toId)}에게`, event.gesture].filter(Boolean).join(', ');
  const claim = claimAt(view.log, event.seq);
  return (
    <>
      <Who name={nameOf(event.playerId)}>
        {claim && <span className="tag yellow">{CLAIMED[claim]}</span>}
        {event.kind === 'defense' && <span className="tag red">마지막 변론</span>}
        {toMe && <span className="tag yellow">나에게</span>}
        {how && <span>{how}</span>}
        {event.standIn && !snap.scripted && <span className="stand-in">대본이 대신한 말</span>}
      </Who>
      <p className="say">{event.text}</p>
      <InnerLines inner={event.inner} />
    </>
  );
}

function Silence({ event, view }: { event: EventOf<'silent'>; view: GameView }) {
  const nameOf = nameIn(view);
  // 변론은 누가 물어서 하는 말이 아니다
  const defending = event.kind === 'defense';
  const asker = view.log.findLast((one) => one.seq < event.seq && one.type === 'said' && one.toId === event.playerId);
  return (
    <>
      <Who name={nameOf(event.playerId)}>
        {defending && <span className="tag red">마지막 변론</span>}
        {!defending && asker?.type === 'said' && `${nameOf(asker.playerId)}의 말을 듣고`}
      </Who>
      <p className="say hush">……</p>
      <p className="telling">{defending ? '아무 말도 하지 않았다.' : '대답하지 않았다.'}</p>
    </>
  );
}

function Opening({ counts }: { counts: Record<Role, number> }) {
  const people = Object.values(counts).reduce((sum, count) => sum + count, 0);
  return (
    <>
      <Who name="첫날 아침" />
      <p className="headline">산장 주인이 숨진 채 발견됐다</p>
      <p className="say">폭설로 길과 전화가 끊겨 아무도 나갈 수 없다. 남은 손님은 {people}명, 범인은 이 안에 있다.</p>
      <RoleRow counts={counts} />
    </>
  );
}

/** 어떤 역할이 몇 명인지. 전화기에서는 종이 안에, 넓은 화면에서는 쪽지 자리에 놓인다 */
export function RoleRow({ counts }: { counts: Record<Role, number> }) {
  const roles = (Object.keys(counts) as Role[]).filter((role) => counts[role] > 0);
  return (
    <ul className="role-row" aria-label="이 판의 역할">
      {roles.map((role) => (
        <li key={role}>
          <Card svg={roleArt(role)} />
          <span>
            {ROLE_NAMES[role]} <b>{counts[role]}명</b>
          </span>
        </li>
      ))}
    </ul>
  );
}

function Morning({ event, view }: { event: EventOf<'morning'>; view: GameView }) {
  const nameOf = nameIn(view);
  if (event.locked) {
    return (
      <>
        <Who name={`${event.day}일째 아침`} />
        <p className="headline">여벌 열쇠 꾸러미가 사라졌다</p>
        <p className="telling">모두 방문을 잠가 아무도 죽지 않았다. 하지만 오늘 밤부터는 문을 잠가도 소용없다.</p>
      </>
    );
  }
  if (!event.victimId) {
    return (
      <>
        <Who name={`${event.day}일째 아침`} />
        <p className="headline">아무도 죽지 않았다</p>
        <p className="telling">밤사이 누군가 습격당했지만 의사가 살려 냈다.</p>
        {event.attackedId && (
          <span className="aside">
            <b>습격당한 사람</b>
            {nameOf(event.attackedId)}
          </span>
        )}
      </>
    );
  }
  const last = lastSaid(view, event.victimId);
  return (
    <>
      <Who name={`${event.day}일째 아침`} />
      <p className="headline">밤사이 {josa(nameOf(event.victimId), '이/가')} 숨졌다</p>
      {last && <p className="telling">마지막으로 한 말: “{last.text}”</p>}
    </>
  );
}

function Died({ event, view }: { event: EventOf<'died'>; view: GameView }) {
  const nameOf = nameIn(view);
  const name = nameOf(event.playerId);
  return (
    <>
      <Who name={event.cause === 'executed' ? `${event.day}일째 낮, 처형` : `${event.day}일째 새벽, 살해`} />
      <p className="headline">
        {josa(name, '은/는')} {josa(ROLE_NAMES[event.role], '이었다/였다')}
      </p>
      <div className="revealed">
        <Card svg={roleArt(event.role)} />
        <Card svg={placeArt(secretCard(event.secret.cardId).place)} />
        <p>
          <b>숨기던 비밀</b> <small>밤에 가는 곳은 {secretPlace(event.secret)}</small>
          <span>{secretTitle(event.secret, nameOf)}</span>
        </p>
      </div>
    </>
  );
}

/** 이름 말고는 아는 것이 없는 사람 */
function Intro({ id, view }: { id: PlayerId; view: GameView }) {
  const member = castMember(id);
  const name = nameIn(view)(id);
  return (
    <>
      <Who name={name}>{member && `${member.age}세, ${member.job}`}</Who>
      {member && <p className="say">{member.tagline}</p>}
      <p className="telling">아직 한마디도 하지 않았다.</p>
    </>
  );
}

function Choosing({ snap, pick, sent }: { snap: Snapshot; pick: PlayerId | null; sent: boolean }) {
  const { view, ask } = snap;
  const nameOf = nameIn(view);
  const asking = ask?.kind === 'nominate';
  const last = pick ? lastSaid(view, pick) : null;
  const claims = pick ? claimsBy(view, pick) : [];
  const words = asking
    ? pick
      ? `${josa(nameOf(pick), '을/를')} 지목할까요?`
      : '지목할 사람의 패를 누르세요. 그 위에 내 패를 내려칩니다.'
    : sent
      ? pick
        ? `${josa(nameOf(pick), '을/를')} 지목했다.`
        : '이번에는 기권했다.'
      : '모두 지목할 사람을 고르고 있다.';
  return (
    <>
      <Who name="지목 투표">{asking && !pick ? null : '두 표 이상으로 혼자 가장 많이 받아야 지목된다'}</Who>
      <p className="say">{words}</p>
      {claims.length > 0 && <p className="telling">{claims.join(', ')}</p>}
      {last && <p className="telling">마지막으로 한 말: “{last.text}”</p>}
    </>
  );
}
