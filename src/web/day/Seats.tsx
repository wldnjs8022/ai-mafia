// 위쪽에 자리 차례대로 놓인 패. 무대에 오른 사람의 패가 제자리에서 커진다.

import { Fragment, type CSSProperties } from 'react';
import { secretCard } from '../../content/index.ts';
import { ROLE_NAMES } from '../../content/words.ts';
import { NO_NAME } from '../../core/game.ts';
import type { PlayerId, ViewPlayer } from '../../core/types.ts';
import { CARD_BACK, placeArt } from '../art/index.ts';
import { Art, Card } from '../parts/Card.tsx';
import type { Snapshot } from '../session.ts';
import { PersonCard } from './PersonCard.tsx';
import { fibbed, personIn, type Prop, type Scene } from './scene.ts';

/** 사람이 놓은 것처럼 조금씩 비뚤다 */
const TILT = [-1.4, 0.8, -0.6, 0.9, -1, 1.3, -0.7];

interface SeatsProps {
  snap: Snapshot;
  scene: Scene;
  /** 사람 대신 가운데 놓일 패와 그 자리 */
  prop: Prop | null;
  propAt: number;
  /** 내가 지목하려고 고른 사람 */
  pick: PlayerId | null;
  onPress: (id: PlayerId) => void;
}

export function Seats({ snap, scene, prop, propAt, pick, onPress }: SeatsProps) {
  return (
    <div className="seats">
      {snap.view.players.map((player, at) => (
        <Fragment key={player.id}>
          {prop && at === propAt && (
            <span className="seat prop speaking" aria-hidden="true">
              <Card svg={prop.svg} band={prop.band} big />
            </span>
          )}
          <Seat
            snap={snap}
            scene={scene}
            player={player}
            tilt={TILT[at % TILT.length]!}
            picked={pick === player.id}
            onPress={onPress}
          />
        </Fragment>
      ))}
    </div>
  );
}

interface SeatProps {
  snap: Snapshot;
  scene: Scene;
  player: ViewPlayer;
  tilt: number;
  picked: boolean;
  onPress: (id: PlayerId) => void;
}

function Seat({ snap, scene, player, tilt, picked, onPress }: SeatProps) {
  const { view, ask } = snap;
  const me = player.id === view.meId;
  const speaking = personIn(scene) === player.id;
  const voting = ask?.kind === 'nominate';
  const thinking = snap.thinking.includes(player.id);
  const votes = votesOn(player.id, snap, scene);
  const tag = tagOf(snap, scene, player);
  // 패 위에 표가 놓이면 띠와 표의 글이 겹친다. 내 차례를 알리는 띠만 남긴다
  const covered = (picked || votes > 0) && tag?.kind !== 'asked';
  const role = !me && player.alive && player.role && player.role !== 'citizen' ? ROLE_NAMES[player.role] : null;
  const label = [
    player.name,
    me && player.name !== NO_NAME && '나',
    !player.alive && `사망${player.role ? `, 정체는 ${ROLE_NAMES[player.role]}` : ''}`,
    speaking && '지금 무대에 있음',
    role,
    tag?.text,
    votes > 0 && `${votes}표`,
  ].filter(Boolean);
  const classes = [
    'seat',
    !player.alive && 'dead',
    me && 'me',
    speaking && 'speaking',
    thinking && 'thinking',
    voting && 'pickable',
    tag?.kind,
  ];
  return (
    <button
      type="button"
      className={classes.filter(Boolean).join(' ')}
      style={{ '--tilt': `${tilt}deg` } as CSSProperties}
      aria-label={label.join(', ')}
      aria-pressed={voting ? picked : undefined}
      disabled={voting && (me || !player.alive)}
      onClick={() => onPress(player.id)}
    >
      {player.alive && <Tuck player={player} />}
      <span className="seat-card">
        <PersonCard
          player={player}
          view={view}
          event={speaking && scene.kind === 'event' ? scene.event : null}
          big={speaking}
        />
      </span>
      {role && <span className={`seat-role ${player.role}`}>{role}</span>}
      {tag && !covered && <span className={`call ${tag.kind}`}>{tag.text}</span>}
      {picked && <Slap label="지목" />}
      {votes > 0 && <Pile count={votes} />}
      <span className="nm">{player.name}</span>
    </button>
  );
}

/** 뒤에 숨긴 비밀 카드. 스스로 뒤집은 사람은 그림이 보인다 */
function Tuck({ player }: { player: ViewPlayer }) {
  const shown = player.confessed && player.secret;
  return (
    <span className={`tuck ${shown ? 'shown' : ''}`}>
      {shown && <Art svg={placeArt(secretCard(player.secret!.cardId).place)} />}
    </span>
  );
}

function Slap({ label, order = 0 }: { label: string; order?: number }) {
  return (
    <span className="slap" style={{ '--j': order } as CSSProperties}>
      <Card svg={CARD_BACK}>
        <span className="slap-mark">{label}</span>
      </Card>
    </span>
  );
}

function Pile({ count }: { count: number }) {
  return Array.from({ length: count }, (_, at) => (
    <Slap key={at} order={at} label={at === count - 1 ? `${count}표` : ''} />
  ));
}

function votesOn(id: PlayerId, snap: Snapshot, scene: Scene): number {
  if (scene.kind !== 'event' || scene.replay || scene.event.type !== 'nominated') return 0;
  const open = scene.counting ? snap.revealed : scene.event.ballots.length;
  return scene.event.ballots.slice(0, open).filter((ballot) => ballot.targetId === id).length;
}

function tagOf(snap: Snapshot, scene: Scene, player: ViewPlayer): { kind: string; text: string } | null {
  const { view, ask } = snap;
  if (!player.alive) return null;
  if (player.id === view.meId) {
    if (ask?.kind === 'speak') return { kind: 'asked', text: ask.cue.why === 'reply' ? '대답할 차례' : '말할 차례' };
    if (ask?.kind === 'defend') return { kind: 'asked', text: '변론할 차례' };
  }
  const marked = snap.marks.includes(player.id) ? { kind: 'marked', text: '의심' } : null;
  if (scene.kind === 'choosing') {
    const chosen = !snap.thinking.includes(player.id) && ask?.playerId !== player.id;
    // 누구를 찍을지 고르는 동안에는 남이 정했는지보다 내가 누구를 의심하는지가 먼저다
    return marked ?? (chosen ? { kind: 'chosen', text: '정했다' } : null);
  }
  // 뒤집힌 비밀 카드에 적힌 글을 띠로 가리지 않는다
  if (personIn(scene) === player.id && scene.kind === 'event' && scene.event.type === 'confessed') return null;
  if (fibbed(view, player.id)) return { kind: 'fib', text: '거짓말' };
  return marked;
}
