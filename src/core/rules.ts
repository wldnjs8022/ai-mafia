// 숫자로 정해지는 규칙과 표 세기. 상태를 바꾸지 않는다.

import type {
  Ballot,
  GameState,
  Judgement,
  PlayerId,
  PlayerState,
  Role,
  TalkLength,
  Team,
} from './types.ts';

export const TUNING = {
  /** 비밀을 숨긴 사람이 밤에 나갈 확률 */
  wander: 0.5,
  /** 비밀 때문에 나간 사람이 있을 때 흔적이 남을 확률 */
  trace: 0.75,
  /** 밤에 나간 사람 가운데 누가 눈에 띄는지의 무게 */
  seenWeight: { kill: 1, steal: 1, secret: 1, check: 0.7, protect: 0.7 },
  /** 말을 건네받은 사람이 바로 대답할 확률. 나머지는 다른 사람이 끼어든다 */
  replyChance: 0.8,
  /** 오늘 두 번째 말부터 바로 대답할 확률이 이만큼씩 줄어든다 */
  replyFade: 0.7,
  /** 누가 말을 걸었는데 아직 대답하지 못한 사람이 다음 차례에 뽑힐 무게 */
  awaited: 2.5,
  /** 오늘 아침 혼자 알게 된 것이 있는 사람이 뽑힐 무게 */
  news: 1.6,
  /** 둘이서만 이만큼 주고받으면 다른 사람 차례가 된다 */
  maxVolley: 3,
} as const;

// 다섯이면 마피아가 하나뿐이라 경찰의 조사 한 번에 끝나 버린다. 그래서 경찰이 없다
const ROLE_TABLE: Record<number, Role[]> = {
  5: ['mafia', 'doctor', 'citizen', 'citizen', 'citizen'],
  6: ['mafia', 'mafia', 'police', 'doctor', 'citizen', 'citizen'],
  7: ['mafia', 'mafia', 'police', 'doctor', 'citizen', 'citizen', 'citizen'],
};

export function rolesFor(playerCount: number): Role[] {
  const roles = ROLE_TABLE[playerCount];
  if (!roles) throw new Error(`${playerCount}명으로는 할 수 없다. 5~7명이어야 한다`);
  return [...roles];
}

/**
 * 첫날 밤에 방문을 모두 잠그는 판인지. 여섯이면 첫날 잘못 처형하고 그날 밤 한 명을 더 잃는 것만으로
 * 이튿날 아침에 끝나 버린다. 그래서 첫날 밤의 마피아는 사람을 해치는 대신 여벌 열쇠를 훔친다
 */
export function locksFirstNight(playerCount: number): boolean {
  return playerCount === 6;
}

/** 오늘 밤이 방문을 모두 잠근 밤인지 */
export function isLockedNight({ players, day }: { players: readonly unknown[]; day: number }): boolean {
  return day === 1 && locksFirstNight(players.length);
}

export function countRoles(players: readonly Pick<PlayerState, 'role'>[]): Record<Role, number> {
  const counts: Record<Role, number> = { mafia: 0, police: 0, doctor: 0, citizen: 0 };
  for (const { role } of players) counts[role] += 1;
  return counts;
}

export function teamOf(role: Role): Team {
  return role === 'mafia' ? 'mafia' : 'town';
}

export function living(state: Pick<GameState, 'players'>): PlayerState[] {
  return state.players.filter((player) => player.alive);
}

export function livingMafia(state: Pick<GameState, 'players'>): PlayerState[] {
  return living(state).filter((player) => player.role === 'mafia');
}

export function winnerOf(state: Pick<GameState, 'players'>): Team | null {
  const mafia = livingMafia(state).length;
  const others = living(state).length - mafia;
  if (mafia === 0) return 'town';
  if (mafia >= others) return 'mafia';
  return null;
}

/** 오늘 아무도 처형하지 못하면 밤사이 마피아가 이길 수 있는지. 죽은 사람의 정체는 공개되므로 모두가 셀 수 있다 */
export function onTheBrink(state: Pick<GameState, 'players'>): boolean {
  const mafia = livingMafia(state).length;
  const others = living(state).length - mafia;
  return mafia > 0 && mafia >= others - 1;
}

/** 하루에 오가는 말의 수 */
export function talkLimit(livingCount: number, talk: TalkLength): number {
  if (talk === 'short') return livingCount + 1;
  if (talk === 'long') return livingCount * 2 + 4;
  return Math.ceil(livingCount * 1.5) + 2;
}

export interface NominationResult {
  nomineeId: PlayerId | null;
  tiedIds: PlayerId[];
}

/** 두 표 이상으로 혼자 가장 많이 받아야 지목된다 */
export function countNomination(ballots: readonly Pick<Ballot, 'targetId'>[]): NominationResult {
  const tally = new Map<PlayerId, number>();
  for (const { targetId } of ballots) {
    if (targetId) tally.set(targetId, (tally.get(targetId) ?? 0) + 1);
  }
  const top = Math.max(0, ...tally.values());
  const leaders = [...tally].filter(([, votes]) => votes === top).map(([id]) => id);
  if (top < 2) return { nomineeId: null, tiedIds: [] };
  if (leaders.length > 1) return { nomineeId: null, tiedIds: leaders };
  return { nomineeId: leaders[0] as PlayerId, tiedIds: [] };
}

/** 찬성이 반대보다 많아야 처형한다. 같으면 살린다 */
export function isExecuted(judgements: readonly Pick<Judgement, 'guilty'>[]): boolean {
  const guilty = judgements.filter((judgement) => judgement.guilty).length;
  return guilty > judgements.length - guilty;
}

/** 토론 중에는 모두 통틀어 하루 한 장만 뒤집을 수 있다. 마지막 변론에서는 언제나 된다 */
export function canConfess(state: GameState, playerId: PlayerId): boolean {
  const player = state.players.find((one) => one.id === playerId);
  if (!player?.alive || player.confessed) return false;
  if (state.phase === 'defense') return state.nomineeId === playerId;
  return state.phase === 'discussion' && !state.log.some((event) => event.type === 'confessed' && event.day === state.day);
}
