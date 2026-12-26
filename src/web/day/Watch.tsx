// 구경하는 자리. 지금 말하는 사람이나 누른 사람을 자세히 본다.

import { castMember, secretTitle } from '../../content/index.ts';
import { josa, ROLE_NAMES } from '../../content/words.ts';
import { nameIn } from '../../core/narrate.ts';
import type { GameView, PlayerId, ViewPlayer } from '../../core/types.ts';
import { personArt, roleArt, secretArt } from '../art/names.ts';
import { Card } from '../parts/Card.tsx';
import { votesBy } from '../parts/votes.ts';
import type { Session, Snapshot } from '../session.ts';
import { lastInner } from './scene.ts';
import { SkipTalk } from './SkipTalk.tsx';
import './watch.css';

interface WatchProps {
  session: Session;
  snap: Snapshot;
  focusId: PlayerId;
}

export function Watch({ session, snap, focusId }: WatchProps) {
  const { view, seeAll } = snap;
  const player = view.players.find((one) => one.id === focusId) ?? view.players[0]!;
  const marked = snap.marks.includes(player.id);
  const mine = player.id === view.meId;
  /** 역할과 비밀이 이제야 드러나는 자리. 무대의 카드가 뒤집힐 때까지 기다린다(sheet.css) */
  const guessing = seeAll ? '' : 'guessing';
  return (
    <>
      <div className="watch">
        <h2>
          {player.name}
          <small>{about(player)}</small>
          {snap.playing && !mine && (
            <>
              {' '}
              <small className="watch-dead">나는 죽어서 지켜보는 중</small>
            </>
          )}
        </h2>
        {mine && !seeAll ? (
          <p className="watch-over">{over(player)}</p>
        ) : (
          <p className={guessing}>{seeAll ? inside(player, view) : outside(player, snap)}</p>
        )}
        {seeAll && <Suspicions player={player} view={view} />}
      </div>
      <div className="acts">
        {!seeAll && player.alive && player.role === null && (
          <button
            type="button"
            className={`btn ${marked ? 'yellow' : ''}`}
            aria-pressed={marked}
            onClick={() => session.toggleMark(player.id)}
          >
            {`${player.name} ${marked ? '의심 중' : '의심하기'}`}
          </button>
        )}
        <SkipTalk session={session} snap={snap} />
      </div>
      <span className={`my-cards ${guessing}`} aria-hidden="true">
        {player.role ? (
          <Card pic={roleArt(player.role)} plate={ROLE_NAMES[player.role]} />
        ) : (
          <Card pic={personArt(player.id)} className="who-card" plate={player.name} />
        )}
        {player.secret && <Card pic={secretArt(player.secret.cardId)} plate="비밀" />}
      </span>
    </>
  );
}

function about(player: ViewPlayer): string {
  const member = castMember(player.id);
  return member ? `${member.age}세, ${member.job}` : '산장에 묵는 손님';
}

/** 내가 죽었을 때. 말하는 칸이 왜 사라졌는지, 이제 무엇을 할 수 있는지 */
function over(me: ViewPlayer): string {
  const how = me.death?.cause === 'executed' ? '처형됐어요' : '밤사이 숨졌어요';
  return `${how}. 이제 말하거나 투표할 수는 없지만 끝까지 지켜볼 수 있어요. 위쪽의 속마음 보기를 켜면 모두의 속마음도 보여요.`;
}

/** 다 볼 때. 역할과 숨긴 비밀 */
function inside(player: ViewPlayer, view: GameView): string {
  if (!player.role || !player.secret) return '';
  const role = `${ROLE_NAMES[player.role]}${player.alive ? '' : ' (사망)'}`;
  return `${role}. ${player.confessed ? '스스로 밝힌 비밀은' : '비밀은'} “${secretTitle(player.secret, nameIn(view))}”`;
}

/** 추리하며 볼 때. 모두가 아는 것만 */
function outside(player: ViewPlayer, snap: Snapshot): string {
  const { view } = snap;
  const votes = votesBy(snap, player.id);
  return [
    !player.alive && player.role && `${ROLE_NAMES[player.role]}, 사망.`,
    player.secret && `비밀은 “${secretTitle(player.secret, nameIn(view))}”.`,
    votes.length > 0 ? votes.join(' / ') : castMember(player.id)?.tagline,
  ]
    .filter(Boolean)
    .join(' ');
}

/** 이름표 밑의 막대가 무엇인지. 읽어 주는 프로그램에는 숫자로 알린다 */
function Suspicions({ player, view }: { player: ViewPlayer; view: GameView }) {
  if (!player.alive) return null;
  const suspicion = lastInner(view, player.id)?.suspicion ?? {};
  const others = view.players.filter((one) => one.alive && one.id !== player.id && suspicion[one.id] !== undefined);
  if (others.length === 0) return null;
  const verb = player.role === 'mafia' ? '위험하게 보는' : '의심하는';
  return (
    <p className="gauge-note">
      <span className="gauge" aria-hidden="true" />
      <span aria-hidden="true">
        이름표 밑 막대가 길수록 {josa(player.name, '이/가')} {verb} 사람이에요.
      </span>
      <span className="sr">
        {verb} 정도: {others.map((one) => `${one.name} ${Math.round(suspicion[one.id]!)}`).join(', ')}
      </span>
    </p>
  );
}
