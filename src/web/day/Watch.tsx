// 구경하는 자리. 지금 말하는 사람이나 누른 사람을 자세히 본다.

import { castMember, secretCard, secretTitle } from '../../content/index.ts';
import { ROLE_NAMES } from '../../content/words.ts';
import { nameIn } from '../../core/narrate.ts';
import type { GameView, PlayerId, ViewPlayer } from '../../core/types.ts';
import { placeArt, portrait, roleArt } from '../art/index.ts';
import { Card } from '../parts/Card.tsx';
import { votesBy } from '../parts/votes.ts';
import type { Session, Snapshot } from '../session.ts';
import { lastInner } from './scene.ts';

interface WatchProps {
  session: Session;
  snap: Snapshot;
  focusId: PlayerId;
}

export function Watch({ session, snap, focusId }: WatchProps) {
  const { view } = snap;
  const player = view.players.find((one) => one.id === focusId) ?? view.players[0]!;
  return (
    <>
      {snap.seeAll ? <Inside player={player} view={view} /> : <Outside player={player} snap={snap} />}
      <div className="watch-foot">
        {snap.playing && !snap.seeAll && <p>머리줄의 속마음 보기를 켜면 이제 모두의 속마음이 보여요.</p>}
        {!snap.seeAll && player.alive && player.role === null && (
          <button
            type="button"
            className={`btn ${snap.marks.includes(player.id) ? 'yellow' : ''}`}
            aria-pressed={snap.marks.includes(player.id)}
            onClick={() => session.toggleMark(player.id)}
          >
            {`${player.name} ${snap.marks.includes(player.id) ? '의심 중' : '의심하기'}`}
          </button>
        )}
        {snap.canSkipTalk && (
          <button type="button" className="btn" onClick={() => session.skipToVote()}>
            투표로 넘어가기
          </button>
        )}
      </div>
    </>
  );
}

function about(player: ViewPlayer): string {
  const member = castMember(player.id);
  return member ? `${member.age}세, ${member.job}` : '산장에 묵는 손님';
}

/** 다 볼 때. 역할, 비밀, 남들을 보는 눈 */
function Inside({ player, view }: { player: ViewPlayer; view: GameView }) {
  const { role, secret } = player;
  if (!role || !secret) return null;
  return (
    <>
      <div className="hand inside">
        <Card svg={roleArt(role)} band={ROLE_NAMES[role]} />
        <div className="txt role">
          <b>{player.name}</b>
          <small>{about(player)}</small>
          <small className="keep">{player.alive ? ROLE_NAMES[role] : `${ROLE_NAMES[role]}, 사망`}</small>
        </div>
        <Card svg={placeArt(secretCard(secret.cardId).place)} band="비밀" />
        <p className="txt">
          {secretTitle(secret, nameIn(view))}
          <small>{player.alive ? (player.confessed ? '스스로 뒤집었다' : '아무도 모른다') : '죽으며 드러났다'}</small>
        </p>
      </div>
      <Suspicions player={player} view={view} />
    </>
  );
}

function Suspicions({ player, view }: { player: ViewPlayer; view: GameView }) {
  const suspicion = lastInner(view, player.id)?.suspicion ?? {};
  const others = view.players.filter(
    (other) => other.alive && other.id !== player.id && suspicion[other.id] !== undefined,
  );
  const title = player.role === 'mafia' ? '위험하게 보는 정도' : '의심하는 정도';
  return (
    <div className="eyes">
      <h2>{title}</h2>
      {others.length === 0 ? (
        <p>아직 속을 드러낸 적이 없다.</p>
      ) : (
        <ul>
          {others.map((other) => {
            const value = Math.round(suspicion[other.id]!);
            return (
              <li key={other.id}>
                <span>{other.name}</span>
                <i aria-hidden="true">
                  <i style={{ width: `${value}%` }} />
                </i>
                <span className="number">{value}</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/** 추리하며 볼 때. 모두가 아는 것만 */
function Outside({ player, snap }: { player: ViewPlayer; snap: Snapshot }) {
  const { view } = snap;
  const votes = votesBy(snap, player.id);
  return (
    <div className="profile">
      <Card svg={portrait(player.id)} band={player.name} mine={player.id === view.meId} />
      <div>
        <h2>{player.name}</h2>
        <p>{about(player)}</p>
        <p className="tagline">{castMember(player.id)?.tagline}</p>
        {!player.alive && player.role && <p className="fact">{ROLE_NAMES[player.role]}, 사망</p>}
        {player.secret && <p className="fact">비밀: {secretTitle(player.secret, nameIn(view))}</p>}
        <ul className="votes">
          {votes.length === 0 && <li>아직 던진 표가 없다</li>}
          {votes.map((vote) => (
            <li key={vote}>{vote}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
