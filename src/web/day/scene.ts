// 지금 무대에 무엇이 오르는지. 스냅숏과 다시 보기만으로 정해지는 순수한 계산이다.

import { PLACE_NAMES, ROLE_NAMES } from '../../content/words.ts';
import type { Emotion, EventOf, GameEvent, GameView, Inner, PlayerId } from '../../core/types.ts';
import { KEYS_ART, placeArt, roleArt } from '../art/index.ts';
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
  playerId: PlayerId;
  /** 아직 한 말이 없으면 null */
  seq: number | null;
}

export function sceneFrom(snap: Snapshot, look: Look | null): Scene {
  const live = liveScene(snap);
  if (look?.during !== keyOf(live)) return live;
  const event = snap.view.log.find((one) => one.seq === look.seq);
  return event ? { kind: 'event', event, replay: true, counting: false } : { kind: 'intro', playerId: look.playerId };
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

/** 무대 가운데 크게 설 사람 */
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

export interface Prop {
  svg: string;
  band: string;
}

/** 사람이 없는 장면에서 사람 대신 놓일 패 */
export function propIn(scene: Scene): Prop | null {
  if (scene.kind !== 'event') return null;
  const { event } = scene;
  switch (event.type) {
    case 'opening':
      return { svg: roleArt('citizen'), band: '설야장' };
    case 'morning':
      if (event.locked) return { svg: KEYS_ART, band: '열쇠' };
      return event.victimId ? null : { svg: roleArt('doctor'), band: ROLE_NAMES.doctor };
    case 'brink':
      return { svg: roleArt('mafia'), band: ROLE_NAMES.mafia };
    case 'trace':
    case 'walked':
      return { svg: placeArt(event.place), band: PLACE_NAMES[event.place] };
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
