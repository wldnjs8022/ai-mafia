// 무대에 선 사람들. 사람마다 종이 인형 하나이고, 말하는 사람은 제자리에서 앞으로 걸어 나온다.

import type { CSSProperties } from 'react';
import { personArt } from '../art/names.ts';
import { ROLE_NAMES } from '../../content/words.ts';
import { NO_NAME } from '../../core/game.ts';
import type { PlayerId, ViewPlayer } from '../../core/types.ts';
import { Card } from '../parts/Card.tsx';
import { Pic } from '../parts/Pic.tsx';
import type { Snapshot } from '../session.ts';
import {
  arrange,
  isPacked,
  lampLift,
  leadSpot,
  railOf,
  reachOf,
  SHAPE,
  sinkOf,
  tagHeight,
  type Blocking,
  type Room,
  type Spot,
} from './arrange.ts';
import { Memorial, Puppet } from './Puppet.tsx';
import { Reveal, roomBelow } from './Reveal.tsx';
import { crowdMood, fibbed, keyOf, lastInner, moodOf, personIn, type Scene } from './scene.ts';

interface CastProps {
  snap: Snapshot;
  scene: Scene;
  room: Room;
  blocking: Blocking;
  /** 사람 대신 앞으로 나온 그림 */
  prop: string | null;
  /** 등불이 비추는 사람 */
  litId: PlayerId | null;
  /** 내가 지목하려고 고른 사람 */
  pick: PlayerId | null;
  /** 내 표를 냈는지 */
  sent: boolean;
  onPress: (id: PlayerId) => void;
}

/** 앞에 선 줄일수록 마우스를 따라 더 많이 밀린다. arrange.ts의 z마다 */
const DEPTH: Record<number, number> = { 1: 7, 2: 9, 5: 21, 7: 17 };

const px = (value: number) => `${Math.round(value * 10) / 10}px`;

/** 생각하는 구름의 폭 */
const DOTS = 58;

/** 난간 위가 이보다 낮으면, 밀려 올라온 이름표에 얹은 쪽지가 얼굴을 덮는다 */
const LOW = 160;

/** 카드가 돌아 앞면이 보이기까지. base.css의 .turning과 sheet.css의 .unveiling */
const TURN = 720;

export function Cast({ snap, scene, room, blocking, prop, litId, pick, sent, onPress }: CastProps) {
  const { view } = snap;
  const leadId = blocking === 'talk' ? personIn(scene) : null;
  const doomed = leadId !== null && leadId === litId;
  const lead = leadSpot(room, doomed);
  const ids = view.players.map((player) => player.id);
  const cards = view.players.some((player) => player.id === view.meId && player.alive);
  const troupe = { ids, leadId, meId: view.meId, cards, blocking, lit: doomed };
  const spots = arrange(room, troupe);
  const lit = litId ? spots.get(litId) : null;
  /** 앞에 나선 사람이 남들을 얼마나 의심하는지. 속마음을 볼 때만 있다 */
  const suspicion = (leadId && view.players.find((one) => one.id === leadId)?.alive && lastInner(view, leadId)?.suspicion) || {};
  /** 세로로 긴 무대에서 뒷사람들이 기대선 난간. 이름표는 거기에 붙는다 */
  const rail = room.wide || blocking === 'line-up' ? null : railOf(room, ids.filter((id) => id !== leadId && id !== view.meId).length);
  const propTall = Math.min(lead.h * 0.86, room.h * 0.9, roomBelow(scene, room) - room.h * 0.05);
  const front = prop
    ? { x: lead.x, top: room.h * 0.05 + propTall, half: (propTall * SHAPE) / 2 + 12 }
    : { x: lead.x, top: leadId ? lead.y + lead.h * 0.97 : 0, half: lead.h * SHAPE * 0.36 + 22 };
  const packed = isPacked(room, troupe);
  /** 난간에 선 사람들이 이름표에 견줘 작은지 */
  const low = rail !== null && room.h - rail < LOW;
  const lift = blocking === 'line-up' ? lampLift(room, lit ?? null) : 0;
  return (
    <>
      <span className="front deep" aria-hidden="true" style={room.wide ? { bottom: px(-sinkOf(room)) } : undefined} />
      {rail !== null && <span className="rail" aria-hidden="true" style={{ bottom: px(rail) }} />}
      {view.players.map((player) => (
        <Seat
          key={player.id}
          snap={snap}
          scene={scene}
          player={player}
          spot={spots.get(player.id)!}
          reach={reachOf(spots.get(player.id)!, spots.values())}
          leading={leadId === player.id}
          lit={litId === player.id}
          picked={pick === player.id}
          sent={sent}
          onPress={onPress}
        />
      ))}
      {/* 손은 이름표보다 뒤에 있다. 옆 사람을 가리키는 손이 이름을 덮지 않게 */}
      {view.players.map((player) => (
        <Hands key={player.id} count={votesOn(player.id, snap, scene)} spot={spots.get(player.id)!} />
      ))}
      {view.players.map((player) => {
        const spot = spots.get(player.id)!;
        const behind = player.id !== view.meId && player.id !== leadId;
        // 무대가 낮으면 앞사람의 머리에 바짝 붙인다. 높이 띄우면 뒷사람의 입을 덮는다
        const railed = rail !== null && behind ? tagHeight(rail, spot, front, room.small && room.h < 300 ? 12 : 20) : null;
        return (
          <Tag
            key={player.id}
            snap={snap}
            scene={scene}
            player={player}
            spot={spot}
            railed={railed}
            dyed={low && railed !== null}
            bare={low && railed !== null && railed > rail!}
            tight={packed && behind}
            late={spot.x + spot.h * 0.12 + DOTS > room.w}
            leading={leadId === player.id}
            gasping={blocking === 'line-up' && litId === player.id}
            picked={pick === player.id}
            sent={sent}
            suspicion={suspicion[player.id]}
          />
        );
      })}
      {prop && (
        <span
          key={`prop-${keyOf(scene)}`}
          className="prop deep"
          aria-hidden="true"
          style={{ left: px(lead.x), height: px(propTall) }}
        >
          <Card pic={prop} />
        </span>
      )}
      <Reveal scene={scene} from={prop || leadId ? lead.x + (lead.h * SHAPE) / 2 : 0} room={room} />
      {(lit || blocking === 'line-up') && (
        <span
          className={`lamp deep ${lit ? 'on' : ''}`}
          aria-hidden="true"
          style={{ transform: `translate(${px(lit?.x ?? room.w / 2)}, ${px(-lift)})` }}
        >
          <Pic name="ui/lamp" />
        </span>
      )}
    </>
  );
}

interface SeatProps {
  snap: Snapshot;
  scene: Scene;
  player: ViewPlayer;
  spot: Spot;
  /** 누르는 자리의 폭 */
  reach: number;
  leading: boolean;
  lit: boolean;
  picked: boolean;
  sent: boolean;
  onPress: (id: PlayerId) => void;
}

function Seat({ snap, scene, player, spot, reach, leading, lit, picked, sent, onPress }: SeatProps) {
  const { view, ask } = snap;
  const me = player.id === view.meId;
  const voting = ask?.kind === 'nominate';
  const event = scene.kind === 'event' ? scene.event : null;
  const said = event?.type === 'said' ? event : null;
  // 되돌아보는 말이 아니라 지금 걸어온 말일 때만 움찔한다
  const called = said?.toId === player.id && scene.kind === 'event' && !scene.replay;
  const emotion = leading && said ? said.emotion : (crowdMood(scene, player.id) ?? moodOf(view, player.id));
  // 죽었다는 것이 막 드러난 장면에서는 아직 그 사람으로 서 있다. 빛깔만 가셨다
  const victim = event?.type === 'morning' && event.victimId === player.id;
  const classes = [
    'seat',
    !player.alive && 'dead',
    victim && 'victim',
    me && 'me',
    leading && 'speaking',
    lit && 'lit',
    snap.thinking.includes(player.id) && 'thinking',
    voting && 'pickable',
    picked && 'picked',
    called && 'called',
    leading && said && 'talking',
  ];
  // 처형된 사람의 카드가 다 돌기 전에, 둘레의 웃고 우는 얼굴이 답을 말하지 않게 한다
  const after = event?.type === 'died' && event.cause === 'executed' ? TURN : 0;
  const art = <Puppet name={personArt(player.id, player.alive ? emotion : 'calm')} after={after} />;
  return (
    <button
      type="button"
      className={classes.filter(Boolean).join(' ')}
      style={{
        transform: `translate(${px(spot.x)}, ${px(-spot.y)})`,
        width: px(reach),
        height: px(spot.h),
        marginLeft: px(-reach / 2),
        zIndex: spot.z,
      }}
      aria-label={labelOf(snap, scene, player, leading, sent)}
      aria-pressed={voting ? picked : undefined}
      disabled={voting && (me || !player.alive)}
      onClick={() => onPress(player.id)}
    >
      <span
        className="doll deep"
        style={{ height: px(spot.h), width: px(spot.h * SHAPE), '--deep': DEPTH[spot.z] } as CSSProperties}
      >
        <span className={`paper-turn ${spot.flip ? 'flip' : ''}`}>
          <span key={leading && said ? said.seq : 'still'} className="sway">
            {player.alive || victim ? art : <Memorial name={personArt(player.id)} />}
          </span>
        </span>
      </span>
    </button>
  );
}

function labelOf(snap: Snapshot, scene: Scene, player: ViewPlayer, leading: boolean, sent: boolean): string {
  const { view } = snap;
  const votes = votesOn(player.id, snap, scene);
  return [
    player.name,
    player.id === view.meId && player.name !== NO_NAME && '나',
    !player.alive && `사망${player.role ? `, 정체는 ${ROLE_NAMES[player.role]}` : ''}`,
    leading && '지금 무대에 있음',
    player.alive && openRole(view.meId, player),
    tagOf(snap, scene, player, sent)?.text,
    votes > 0 && `${votes}표`,
  ]
    .filter(Boolean)
    .join(', ');
}

/** 이름표에 함께 적을 역할. 내 역할은 내 카드에 있으니 적지 않는다 */
function openRole(meId: PlayerId | null, player: ViewPlayer): string | null {
  if (player.id === meId || !player.role) return null;
  if (player.alive && player.role === 'citizen') return null;
  return ROLE_NAMES[player.role];
}

interface TagProps {
  snap: Snapshot;
  scene: Scene;
  player: ViewPlayer;
  spot: Spot;
  /** 이름표를 난간에 붙일 때 그 높이. 난간이 없으면 null */
  railed: number | null;
  /** 난간이 낮아 이름표를 역할의 빛깔로 물들일지 */
  dyed: boolean;
  /** 이름표가 앞사람에게 밀려 올라와, 얼굴을 덮지 않게 쪽지를 뗄지 */
  bare: boolean;
  /** 옆 사람과 바투 섰을 때. 물들이고 쪽지를 떼고 이름도 작게 적는다 */
  tight: boolean;
  /** 오른쪽 끝에 서 있어 말풍선을 머리 위로 당겨야 하는지 */
  late: boolean;
  leading: boolean;
  /** 지목을 받아 놀란 참인지 */
  gasping: boolean;
  picked: boolean;
  sent: boolean;
  suspicion: number | undefined;
}

/** 이름표와 그 둘레에 붙는 것. 누르는 것은 뒤의 인형이 받는다 */
function Tag({ snap, scene, player, spot, railed, dyed, bare, tight, late, leading, gasping, picked, sent, suspicion }: TagProps) {
  const me = player.id === snap.view.meId;
  const role = openRole(snap.view.meId, player);
  const tag = tagOf(snap, scene, player, sent);
  const votes = votesOn(player.id, snap, scene);
  const thinking = snap.thinking.includes(player.id);
  const classes = [
    'tag-spot',
    leading && 'speaking',
    me && 'me',
    !player.alive && 'dead',
    railed !== null && 'railed',
    late && 'late',
    spot.z === 2 && 'near',
  ];
  return (
    <span
      className={classes.filter(Boolean).join(' ')}
      aria-hidden="true"
      style={
        {
          transform: `translate(${px(spot.x)}, ${px(-(railed ?? spot.y))})`,
          zIndex: leading || me ? 8 : 6,
          '--tall': px(spot.h),
          '--foot': px(spot.y),
          // 이름표가 걸린 데서 머리끝까지
          '--head': px(spot.y + spot.h - (railed ?? spot.y)),
        } as CSSProperties
      }
    >
      {thinking && (
        <span className="dots deep">
          <i />
          <i />
          <i />
        </span>
      )}
      {gasping && <span className="gasp deep" />}
      <span className={`name-tag deep ${picked ? 'picked' : ''} ${dyed || tight ? 'dyed' : ''} ${bare || tight ? 'bare' : ''} ${tight ? 'tight' : ''}`}>
        {role && <span className={`role-chip ${player.role}`}>{role}</span>}
        <b>{player.name}</b>
        {suspicion !== undefined && player.alive && !leading && (
          <span className="gauge" style={{ '--much': `${Math.round(suspicion)}%` } as CSSProperties} />
        )}
        {votes > 0 && <span className="count">{votes}표</span>}
        {tag && <span className={`call ${tag.kind}`}>{tag.text}</span>}
      </span>
    </span>
  );
}

/** 표 하나가 손가락 하나. 아래에서 올라와 나란히 벌려 서되, 손끝은 모두 가운데의 그 사람을 가리킨다 */
function Hands({ count, spot }: { count: number; spot: Spot }) {
  if (count === 0) return null;
  const apart = Math.min(0.15, 0.42 / count);
  return (
    <span
      className="tag-spot"
      aria-hidden="true"
      style={{ transform: `translate(${px(spot.x)}, ${px(-spot.y)})`, zIndex: 5, '--tall': px(spot.h) } as CSSProperties}
    >
      <span className="hands deep">
        {Array.from({ length: count }, (_, at) => {
          const off = (at - (count - 1) / 2) * apart;
          return (
            <span key={at} style={{ '--off': off, '--tip': `${-off * 130}deg` } as CSSProperties}>
              <Pic name="ui/hand" />
            </span>
          );
        })}
      </span>
    </span>
  );
}

function votesOn(id: PlayerId, snap: Snapshot, scene: Scene): number {
  if (scene.kind !== 'event' || scene.replay || scene.event.type !== 'nominated') return 0;
  const open = scene.counting ? snap.revealed : scene.event.ballots.length;
  return scene.event.ballots.slice(0, open).filter((ballot) => ballot.targetId === id).length;
}

function tagOf(
  snap: Snapshot,
  scene: Scene,
  player: ViewPlayer,
  sent: boolean,
): { kind: string; text: string } | null {
  const { view, ask } = snap;
  if (!player.alive) return null;
  if (player.id === view.meId) {
    // 변론할 차례라는 것은 내 자리의 제목이 말한다. 여기 또 걸면 이름과 표를 가린다
    if (ask?.kind === 'speak') return { kind: 'asked', text: ask.cue.why === 'reply' ? '대답할 차례' : '말할 차례' };
  }
  const marked = snap.marks.includes(player.id) ? { kind: 'marked', text: '의심' } : null;
  if (scene.kind === 'choosing') {
    const chosen = player.id === view.meId ? sent : !snap.thinking.includes(player.id);
    // 누구를 찍을지 고르는 동안에는 남이 정했는지보다 내가 누구를 의심하는지가 먼저다
    return marked ?? (chosen ? { kind: 'chosen', text: '정했다' } : null);
  }
  if (fibbed(view, player.id)) return { kind: 'fib', text: '거짓말' };
  return marked;
}
