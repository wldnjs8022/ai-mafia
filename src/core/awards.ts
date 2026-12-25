// 끝난 게임을 돌아보며 남길 것을 고른다. 전지적 시점의 기록을 받는다.

import { teamOf } from './rules.ts';
import type { EventOf, GameEvent, GameState, Inner, PlayerId } from './types.ts';

export interface Lie {
  seq: number;
  day: number;
  playerId: PlayerId;
  said: string;
  truth: string;
}

/** 으뜸이 여럿이면 모두 적는다 */
interface Winners {
  ids: PlayerId[];
  score: number;
}

export interface Awards {
  /** 거짓말을 가장 많이 한 사람. score는 거짓말의 수 */
  liar: Winners | null;
  /** 시민 편인데 표를 가장 많이 받은 사람. score는 표의 수 */
  scapegoat: Winners | null;
  /** 마피아를 가장 정확히 의심한 시민 편. score는 마피아 의심 평균 빼기 나머지 의심 평균 */
  sleuth: Winners | null;
  /** 카드를 뒤집지 않고 살아남은 사람들. 비밀을 말로 털어놓았는지는 따지지 않는다 */
  keepers: PlayerId[];
}

export function liesIn(log: readonly GameEvent[]): Lie[] {
  return log.flatMap((event) => {
    if (event.type !== 'said' || event.kind === 'epilogue' || !event.inner?.lie) return [];
    return [{ seq: event.seq, day: event.day, playerId: event.playerId, said: event.text, truth: event.inner.lie }];
  });
}

function topOf(scores: ReadonlyMap<PlayerId, number>): Winners | null {
  const score = Math.max(0, ...scores.values());
  return score > 0 ? { ids: [...scores].filter(([, one]) => one === score).map(([id]) => id), score } : null;
}

function mostNamed(ids: readonly PlayerId[]): Winners | null {
  const counts = new Map<PlayerId, number>();
  for (const id of ids) counts.set(id, (counts.get(id) ?? 0) + 1);
  return topOf(counts);
}

/** 사람마다 마지막으로 드러난 의심 */
function latestSuspicion(log: readonly GameEvent[]): Map<PlayerId, Inner['suspicion']> {
  const latest = new Map<PlayerId, Inner['suspicion']>();
  const keep = (item: { playerId: PlayerId; inner?: Inner }) => {
    if (item.inner && Object.keys(item.inner.suspicion).length > 0) latest.set(item.playerId, item.inner.suspicion);
  };
  for (const event of log) {
    if (event.type === 'said' && event.kind !== 'epilogue') keep(event);
    else if (event.type === 'nominated') event.ballots.forEach(keep);
    else if (event.type === 'judged') event.judgements.forEach(keep);
  }
  return latest;
}

const average = (values: readonly number[]): number =>
  values.length === 0 ? 0 : values.reduce((sum, value) => sum + value, 0) / values.length;

export function awardsOf(state: GameState): Awards {
  const roleOf = new Map(state.players.map((player) => [player.id, player.role]));
  const isTown = (id: PlayerId) => teamOf(roleOf.get(id) ?? 'citizen') === 'town';

  const blamed = state.log
    .filter((event): event is EventOf<'nominated'> => event.type === 'nominated')
    .flatMap((event) => event.ballots.flatMap(({ targetId }) => targetId ?? []))
    .filter(isTown);

  const insight = new Map<PlayerId, number>();
  for (const [playerId, suspicion] of latestSuspicion(state.log)) {
    if (!isTown(playerId)) continue;
    const entries = Object.entries(suspicion).filter(([id]) => id !== playerId && roleOf.has(id));
    const onMafia = entries.filter(([id]) => !isTown(id)).map(([, value]) => value);
    const onTown = entries.filter(([id]) => isTown(id)).map(([, value]) => value);
    if (onMafia.length === 0) continue;
    insight.set(playerId, Math.round(average(onMafia) - average(onTown)));
  }

  return {
    liar: mostNamed(liesIn(state.log).map((lie) => lie.playerId)),
    scapegoat: mostNamed(blamed),
    sleuth: topOf(insight),
    keepers: state.players.filter((player) => player.alive && !player.confessed).map((player) => player.id),
  };
}
