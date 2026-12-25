// 누가 무엇을 볼 수 있는지. AI에게 주는 것도, 화면에 그리는 것도 여기를 거친다.

import { canConfess, countRoles } from './rules.ts';
import type {
  Ballot,
  GameEvent,
  GameState,
  GameView,
  Judgement,
  PlayerId,
  PlayerState,
  Viewer,
  ViewPlayer,
} from './types.ts';

function viewerId(viewer: Viewer): PlayerId | null {
  return viewer.as === 'player' ? viewer.id : null;
}

function hideInner<T extends { playerId: PlayerId; inner?: unknown }>(item: T, meId: PlayerId | null): T {
  if (item.inner === undefined || item.playerId === meId) return item;
  const { inner: _hidden, ...rest } = item;
  return rest as T;
}

/** 보이면 안 되는 부분을 떼어 낸 사건. 아예 모르는 일이면 null */
function eventFor(event: GameEvent, viewer: Viewer, ended: boolean): GameEvent | null {
  if (viewer.as === 'director') return event;
  const meId = viewerId(viewer);
  const known = event.to === 'all' || (meId !== null && event.to.includes(meId));
  if (!known && !ended) return null;

  switch (event.type) {
    case 'said':
    case 'whisper':
    case 'moved':
      return hideInner(event, meId);
    case 'nominated':
      return { ...event, ballots: event.ballots.map((ballot: Ballot) => hideInner(ballot, meId)) };
    case 'judged':
      return { ...event, judgements: event.judgements.map((item: Judgement) => hideInner(item, meId)) };
    case 'morning': {
      const { attackedId: _hidden, ...rest } = event;
      return ended ? event : rest;
    }
    case 'trace': {
      const { leftById: _hidden, ...rest } = event;
      return ended ? event : rest;
    }
    case 'sighting': {
      const { why: _hidden, ...rest } = event;
      return ended ? event : rest;
    }
    default:
      return event;
  }
}

function playerFor(player: PlayerState, state: GameState, viewer: Viewer): ViewPlayer {
  const meId = viewerId(viewer);
  const me = state.players.find((candidate) => candidate.id === meId);
  // 숨진 채 발견된 사람도 정체는 그다음 장면에서 드러난다
  const unmasked = state.log.some((event) => event.type === 'died' && event.playerId === player.id);
  const open = viewer.as === 'director' || state.winner !== null || unmasked || player.id === meId;
  const partner = me?.role === 'mafia' && player.role === 'mafia';
  return {
    id: player.id,
    name: player.name,
    human: player.human,
    alive: player.alive,
    death: player.death,
    confessed: player.confessed,
    role: open || partner ? player.role : null,
    secret: open || player.confessed ? player.secret : null,
  };
}

export function viewFor(state: GameState, viewer: Viewer): GameView {
  const ended = state.winner !== null;
  return {
    meId: viewerId(viewer),
    day: state.day,
    phase: state.phase,
    counts: countRoles(state.players),
    players: state.players.map((player) => playerFor(player, state, viewer)),
    log: state.log
      .map((event) => eventFor(event, viewer, ended))
      .filter((event): event is GameEvent => event !== null),
    talk: { ...state.talk },
    nomineeId: state.nomineeId,
    winner: state.winner,
    canConfess: viewer.as === 'player' && canConfess(state, viewer.id),
  };
}

/** 앞에서부터 count개의 사건만 일어난 것처럼 되돌린다. 화면이 아직 보여 주지 않은 일을 감출 때 쓴다 */
export function rewind(state: GameState, count: number): GameState {
  const log = state.log.slice(0, count);
  const deaths = new Map<PlayerId, PlayerState['death']>();
  const confessed = new Set<PlayerId>();
  let nomineeId: PlayerId | null = null;
  for (const event of log) {
    if (event.type === 'died') deaths.set(event.playerId, { day: event.day, cause: event.cause });
    else if (event.type === 'morning' && event.victimId) deaths.set(event.victimId, { day: event.day, cause: 'murdered' });
    else if (event.type === 'confessed') confessed.add(event.playerId);
    else if (event.type === 'nominated') nomineeId = event.nomineeId;
    else if (event.type === 'judged') nomineeId = null;
  }
  return {
    ...state,
    log,
    nomineeId,
    day: log.at(-1)?.day ?? 1,
    winner: log.some((event) => event.type === 'ended') ? state.winner : null,
    players: state.players.map((player) => ({
      ...player,
      alive: !deaths.has(player.id),
      death: deaths.get(player.id) ?? null,
      confessed: confessed.has(player.id),
    })),
  };
}
