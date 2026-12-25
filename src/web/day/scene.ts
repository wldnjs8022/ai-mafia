// 지금 무대에 무엇이 오르는지. 스냅숏과 다시 보기만으로 정해지는 순수한 계산이다.

import type { Emotion, EventOf, GameEvent, GameView, Inner, PlayerId } from '../../core/types.ts';
import { placeArt } from '../art/names.ts';
import type { Snapshot } from '../session.ts';

export type Scene =
  /** 판이 막 열려 아직 아무 일도 없다 */
  | { kind: 'empty' }
  | { kind: 'event'; event: GameEvent; replay: boolean; counting: boolean }
  /** 모두 지목할 사람을 고르는 중. after는 투표가 열리기 바로 앞의 사건 */
  | { kind: 'choosing'; after: number | null }
  /** 아직 한마디도 안 한 사람을 눌렀다 */
  | { kind: 'intro'; playerId: PlayerId };

/** 지난 말을 다시 올린 것. 무대의 장면이 바뀌면 저절로 걷힌다 */
export interface Look {
  /** 다시 보기 시작했을 때 무대에 있던 장면의 열쇠 */
  during: string;
  /** 사람이 아니라 단서를 다시 보는 중이면 null */
  playerId: PlayerId | null;
  /** 아직 한 말이 없으면 null */
  seq: number | null;
}

export function sceneFrom(snap: Snapshot, look: Look | null): Scene {
  const live = liveScene(snap);
  if (look?.during !== keyOf(live)) return live;
  const event = snap.view.log.find((one) => one.seq === look.seq);
  if (event) return { kind: 'event', event, replay: true, counting: false };
  return look.playerId ? { kind: 'intro', playerId: look.playerId } : live;
}

function liveScene({ now, ask, phase, counting }: Snapshot): Scene {
  const choosing = ask?.kind === 'nominate' || (phase === 'nomination' && now?.type !== 'nominated');
  if (choosing) return { kind: 'choosing', after: now?.seq ?? null };
  return now ? { kind: 'event', event: now, replay: false, counting } : { kind: 'empty' };
}

/** 무대의 장면이 바뀌었는지 가르는 열쇠. 종이를 새로 펼치고 다시 보기를 걷을 때를 여기서 안다 */
export function keyOf(scene: Scene): string {
  switch (scene.kind) {
    case 'event':
      return `${scene.event.seq}${scene.counting ? '-counting' : ''}${scene.replay ? '-replay' : ''}`;
    case 'choosing':
      // 누가 한마디 더 하면 하루에 투표가 또 열린다
      return `choosing-${scene.after}`;
    case 'intro':
      return scene.playerId;
    case 'empty':
      return 'empty';
  }
}

/** 무대 앞으로 크게 나설 사람 */
export function personIn(scene: Scene): PlayerId | null {
  if (scene.kind === 'intro') return scene.playerId;
  if (scene.kind !== 'event') return null;
  const { event } = scene;
  switch (event.type) {
    case 'said':
    case 'silent':
    case 'confessed':
    case 'died':
      return event.playerId;
    case 'morning':
      return event.victimId;
    case 'sighting':
      return event.seenId;
    case 'checked':
      return event.targetId;
    case 'nominated':
      return scene.counting ? null : event.nomineeId;
    case 'judged':
      return event.nomineeId;
    default:
      return null;
  }
}

/** 사람이 없는 장면에서 사람 대신 앞으로 나올 그림의 이름 */
export function propIn(scene: Scene): string | null {
  if (scene.kind !== 'event') return null;
  const { event } = scene;
  switch (event.type) {
    case 'opening':
      return 'event/opening';
    case 'morning':
      if (event.locked) return 'event/keys';
      return event.victimId ? null : 'event/saved';
    case 'brink':
      return 'event/brink';
    case 'trace':
    case 'walked':
      return placeArt(event.place);
    default:
      return null;
  }
}

export type Said = EventOf<'said'>;

/** 그 사람이 마지막으로 한 말 */
export function lastSaid(view: GameView, id: PlayerId): Said | null {
  const found = view.log.findLast((event) => event.type === 'said' && event.playerId === id);
  return (found as Said | undefined) ?? null;
}

/** 카드를 누르면 다시 볼 장면. 죽은 사람은 정체가 드러난 순간 */
export function lastSceneOf(view: GameView, id: PlayerId): GameEvent | null {
  const died = view.log.findLast((event) => event.type === 'died' && event.playerId === id);
  return died ?? lastSaid(view, id);
}

/** 표정은 마지막으로 보인 감정. 어제의 표정은 밤을 넘기지 않는다 */
export function moodOf(view: GameView, id: PlayerId): Emotion {
  const said = lastSaid(view, id);
  return said && said.day === view.day ? said.emotion : 'calm';
}

/** 모두가 함께 놀라거나 가라앉는 순간의 표정. 모두가 아는 일에만 맞춰 바뀌므로 표정으로 정체가 새지 않는다 */
export function crowdMood(scene: Scene, id: PlayerId): Emotion | null {
  if (scene.kind !== 'event') return null;
  const { event } = scene;
  switch (event.type) {
    case 'opening':
      return 'surprised';
    case 'morning':
      return event.locked ? 'nervous' : event.victimId ? 'surprised' : null;
    case 'brink':
      return 'nervous';
    case 'confessed':
      return event.playerId === id ? null : 'surprised';
    case 'nominated':
      return !scene.counting && event.nomineeId === id ? 'surprised' : null;
    case 'judged':
      return event.nomineeId === id ? (scene.counting ? 'nervous' : event.executed ? 'sad' : 'smug') : null;
    case 'died':
      return event.cause === 'executed' && event.role === 'mafia' ? 'smug' : 'sad';
    default:
      return null;
  }
}

/** 오늘 마지막으로 한 말에 거짓이 섞였는지. 속마음을 볼 수 없으면 언제나 false */
export function fibbed(view: GameView, id: PlayerId): boolean {
  const said = lastSaid(view, id);
  return said?.day === view.day && Boolean(said.inner?.lie);
}

/** 그 사람의 가장 최근 속마음 */
export function lastInner(view: GameView, id: PlayerId): Inner | null {
  for (const event of view.log.toReversed()) {
    const inner = innerIn(event, id);
    if (inner) return inner;
  }
  return null;
}

function innerIn(event: GameEvent, id: PlayerId): Inner | undefined {
  switch (event.type) {
    case 'said':
    case 'whisper':
    case 'moved':
      return event.playerId === id ? event.inner : undefined;
    case 'nominated':
      return event.ballots.find((ballot) => ballot.playerId === id)?.inner;
    case 'judged':
      return event.judgements.find((judgement) => judgement.playerId === id)?.inner;
    default:
      return undefined;
  }
}

/** 지목 결과를 많이 받은 차례로. 기권은 맨 뒤 */
export function tallyOf(event: EventOf<'nominated'>): { targetId: PlayerId | null; voterIds: PlayerId[] }[] {
  const byTarget = new Map<PlayerId | null, PlayerId[]>();
  for (const { targetId, playerId } of event.ballots) {
    byTarget.set(targetId, [...(byTarget.get(targetId) ?? []), playerId]);
  }
  return [...byTarget]
    .map(([targetId, voterIds]) => ({ targetId, voterIds }))
    .sort((a, b) => Number(a.targetId === null) - Number(b.targetId === null) || b.voterIds.length - a.voterIds.length);
}
