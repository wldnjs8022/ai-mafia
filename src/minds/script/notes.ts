// 한 사람이 지금까지 보고 들은 것을 view에서 다시 읽어 정리한다. 기억은 여기 말고 어디에도 없다.

import { secretCard } from '../../content/index.ts';
import { random, seedToNumber, type HasRng } from '../../core/rng.ts';
import type {
  EventOf,
  EventType,
  GameView,
  PlaceId,
  PlayerId,
  Request,
  Role,
  ViewPlayer,
  WalkReason,
} from '../../core/types.ts';
import { understand, type Gist, type Meaning } from './hear.ts';
import { traitsOf, type Traits } from './traits.ts';

export interface Heard extends Meaning {
  seq: number;
  day: number;
  byId: PlayerId;
  toId: PlayerId | null;
  defense: boolean;
}

export interface Ballots {
  day: number;
  votes: { byId: PlayerId; forId: PlayerId | null }[];
}

export interface Trial {
  day: number;
  nomineeId: PlayerId;
  guilty: PlayerId[];
  spared: PlayerId[];
}

export interface Notes {
  view: GameView;
  me: ViewPlayer;
  role: Role;
  traits: Traits;
  day: number;
  /** 살아 있는 남들 */
  others: ViewPlayer[];
  /** 살아 있는 동료 마피아 */
  partnerIds: PlayerId[];
  /** 아직 잡히지 않은 마피아의 수 */
  mafiaLeft: number;
  brink: boolean;
  /** 이 말까지 넣어 오늘 남은 말의 수 */
  turnsLeft: number;
  /** 토론과 변론에서 나온 말. 차례대로 */
  heard: Heard[];
  /** 오늘 토론에서 나온 말 */
  today: Heard[];
  walks: { day: number; place: PlaceId; why: WalkReason; leftTrace: boolean }[];
  sightings: { day: number; place: PlaceId; seenId: PlayerId }[];
  checks: Map<PlayerId, boolean>;
  traces: { day: number; place: PlaceId }[];
  flips: { day: number; seq: number; playerId: PlayerId }[];
  ballots: Ballots[];
  trials: Trial[];
  silences: PlayerId[];
  person(id: PlayerId): ViewPlayer;
  /** 뒤집혔거나 죽어서 드러난 비밀의 장소 */
  cardPlace(id: PlayerId): PlaceId | null;
  /** 같은 판, 같은 사람, 같은 물음이면 언제나 같은 0~1 */
  hunch(...about: (string | number)[]): number;
  /** 이 결정에만 쓰는 난수 */
  dice: HasRng;
}

function eventsOf<T extends EventType>(view: GameView, type: T): EventOf<T>[] {
  return view.log.filter((event): event is EventOf<T> => event.type === type);
}

export function takeNotes(request: Request, view: GameView): Notes {
  const people = new Map(view.players.map((player) => [player.id, player]));
  const person = (id: PlayerId): ViewPlayer => {
    const found = people.get(id);
    if (!found) throw new Error(`모르는 사람: ${id}`);
    return found;
  };
  const me = person(request.playerId);
  const role = me.role ?? 'citizen';
  const others = view.players.filter((player) => player.alive && player.id !== me.id);

  const heard: Heard[] = [];
  for (const event of eventsOf(view, 'said')) {
    if (event.kind === 'epilogue') continue;
    const last = heard.at(-1);
    heard.push({
      seq: event.seq,
      day: event.day,
      byId: event.playerId,
      toId: event.toId,
      defense: event.kind === 'defense',
      ...understand(event, view.players, last?.toId === event.playerId ? last : undefined),
    });
  }

  // 판마다 다른 눈으로 보게 한다. 게임의 씨앗은 볼 수 없으니 내가 받은 카드로 대신한다
  const table = [me.id, role, me.secret?.cardId, me.secret?.otherId, ...people.keys()].join(':');
  const last = view.log.at(-1);
  const now = `${request.kind}:${view.log.length}:${last?.type === 'said' ? last.text : last?.type}`;

  return {
    view,
    me,
    role,
    traits: traitsOf(me.id),
    day: view.day,
    others,
    partnerIds: role === 'mafia' ? others.filter((player) => player.role === 'mafia').map((player) => player.id) : [],
    mafiaLeft: view.counts.mafia - view.players.filter((player) => !player.alive && player.role === 'mafia').length,
    brink: eventsOf(view, 'brink').some((event) => event.day === view.day),
    turnsLeft: view.talk.limit - view.talk.said,
    heard,
    today: heard.filter((one) => one.day === view.day && !one.defense),
    walks: eventsOf(view, 'walked').filter((event) => event.playerId === me.id),
    sightings: eventsOf(view, 'sighting').filter((event) => event.witnessId === me.id),
    checks: new Map(
      eventsOf(view, 'checked')
        .filter((event) => event.playerId === me.id)
        .map((event) => [event.targetId, event.mafia]),
    ),
    traces: eventsOf(view, 'trace').map(({ day, place }) => ({ day, place })),
    flips: eventsOf(view, 'confessed').map(({ day, seq, playerId }) => ({ day, seq, playerId })),
    ballots: eventsOf(view, 'nominated').map(({ day, ballots }) => ({
      day,
      votes: ballots.map((ballot) => ({ byId: ballot.playerId, forId: ballot.targetId })),
    })),
    trials: eventsOf(view, 'judged').map(({ day, nomineeId, judgements }) => ({
      day,
      nomineeId,
      guilty: judgements.filter((one) => one.guilty).map((one) => one.playerId),
      spared: judgements.filter((one) => !one.guilty).map((one) => one.playerId),
    })),
    silences: eventsOf(view, 'silent').map((event) => event.playerId),
    person,
    cardPlace: (id) => {
      const { secret, confessed, alive } = person(id);
      return secret && (confessed || !alive) ? secretCard(secret.cardId).place : null;
    },
    hunch: (...about) => random({ rng: seedToNumber(`${table}|${about.join(':')}`) }),
    dice: { rng: seedToNumber(`${table}|${now}`) },
  };
}

// ── 자주 묻는 것 ─────────────────────────────────────────

/** 누군가를 마피아로 모는 말. 말한 사람과 듣는 사람 말고는 말의 세기만 다르다 */
const BLAMES: ReadonlySet<Gist> = new Set<Gist>([
  'suspect',
  'join',
  'vote_odd',
  'saw',
  'strike_back',
  'police_hit',
  'police_counter',
]);

export function blames(one: Heard, id?: PlayerId): boolean {
  return BLAMES.has(one.gist) && one.aboutId !== null && one.aboutId !== one.byId && (!id || one.aboutId === id);
}

/** 오늘 이 사람을 몰아세운 사람들 */
export function accusersOf(notes: Notes, id: PlayerId): Set<PlayerId> {
  return new Set(notes.today.filter((one) => blames(one, id) && one.gist !== 'strike_back').map((one) => one.byId));
}

const POLICE_TALK: ReadonlySet<Gist> = new Set<Gist>(['police_hit', 'police_clear', 'police_counter', 'plead_police']);

/** 스스로 경찰이라고 한 말인지 */
export function saysPolice(one: Heard): boolean {
  return POLICE_TALK.has(one.gist);
}

/** 경찰이라고 한 사람들. 먼저 말한 사람부터 */
export function policeClaimants(notes: Notes): PlayerId[] {
  return [...new Set(notes.heard.filter(saysPolice).map((one) => one.byId))];
}

/** 아직 살아 있을 수 있는 경찰의 수 */
export function policeLeft(notes: Notes): number {
  const gone = notes.view.players.filter((player) => !player.alive && player.role === 'police').length;
  return notes.view.counts.police - gone;
}

/** 간밤에 내가 그곳에 있었는지. 아침에 들은 이야기는 모두 간밤의 일이다 */
export function wasAt(notes: Notes, place: PlaceId, day: number = notes.day): boolean {
  return notes.walks.some((walk) => walk.day === day && walk.place === place);
}

/** 몰지는 않아도 그 사람을 어떻게 보는지 드러내는 말. 좋게 보는 말이면 참이다 */
export const STANCES: Partial<Record<string, boolean>> = {
  shield: true,
  trust: true,
  believe: true,
  police_clear: true,
  doubt: false,
};

/** 오늘 이 사람을 두고 마지막으로 한 말이 편드는 말이었는지. 한 말이 없으면 undefined */
export function sideToday(notes: Notes, id: PlayerId): boolean | undefined {
  const mine = notes.today.filter((one) => one.byId === notes.me.id && one.aboutId === id);
  const told = mine.findLast((one) => blames(one) || one.gist in STANCES);
  return told && (STANCES[told.gist] ?? false);
}
