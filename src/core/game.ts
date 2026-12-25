// 게임의 상태 기계. 상태를 받아 새 상태를 돌려줄 뿐, 화면도 AI도 모른다.
//
//   let state = createGame(config);
//   while (state.phase !== 'over') state = applyAnswers(state, decide(pendingRequests(state)));

import { castMember, secretCard, SECRETS } from '../content/index.ts';
import { PLACE_NAMES } from '../content/words.ts';
import { chance, pick, pickWeighted, seedToNumber, shuffle } from './rng.ts';
import {
  canConfess,
  countNomination,
  countRoles,
  isExecuted,
  isLockedNight,
  living,
  livingMafia,
  onTheBrink,
  rolesFor,
  talkLimit,
  TUNING,
  winnerOf,
} from './rules.ts';
import { given } from './narrate.ts';
import { pickCue, stillQuiet } from './speaker.ts';
import {
  EMOTIONS,
  HUMAN_ID,
  type Answer,
  type DeathCause,
  type EventBody,
  type GameConfig,
  type GameEvent,
  type GameState,
  type PlaceId,
  type PlayerId,
  type PlayerState,
  type Request,
  type SaidKind,
  type Secret,
  type Utterance,
  type WalkReason,
} from './types.ts';

export const MAX_LINE = 240;
export const MAX_NAME = 12;
/** 이름을 비우고 시작한 사람 */
export const NO_NAME = '나';

// ── 시작 ─────────────────────────────────────────────

export function createGame(config: GameConfig): GameState {
  const state: GameState = {
    version: 1,
    config,
    rng: seedToNumber(config.seed),
    day: 1,
    phase: 'discussion',
    players: [],
    log: [],
    talk: { said: 0, limit: 0, cue: null },
    nomineeId: null,
    night: null,
    lastProtectedId: null,
    winner: null,
  };
  state.players = seat(state, config);

  const mafiaIds = livingMafia(state).map((player) => player.id);
  record(state, 'all', { type: 'opening', counts: countRoles(state.players) });
  for (const player of state.players) {
    const partnerIds = player.role === 'mafia' ? mafiaIds.filter((id) => id !== player.id) : [];
    record(state, [player.id], {
      type: 'dealt',
      playerId: player.id,
      role: player.role,
      secret: player.secret,
      partnerIds,
    });
  }

  // 산장 주인이 죽은 밤에도 누군가는 돌아다녔다
  leaveNightMarks(state, { mafiaId: pick(state, mafiaIds), errand: 'kill', checkerId: null, protectorId: null });
  startDay(state);
  return state;
}

function seat(state: GameState, config: GameConfig): PlayerState[] {
  const seats: { id: PlayerId; name: string; human: boolean }[] = config.cast.map((id) => {
    const member = castMember(id);
    if (!member) throw new Error(`모르는 등장인물: ${id}`);
    return { id, name: member.name, human: false };
  });
  if (new Set(config.cast).size !== config.cast.length) throw new Error('같은 등장인물이 두 번 앉았다');
  if (config.humanName !== null) {
    const name = cleanText(config.humanName, MAX_NAME) || NO_NAME;
    const taken = seats.some((one) => one.name === name || given(one.name) === name);
    seats.splice(Math.floor(seats.length / 2), 0, { id: HUMAN_ID, name: taken ? `손님 ${name}` : name, human: true });
  }

  const roles = shuffle(state, rolesFor(seats.length));
  const humanSeat = seats.findIndex((one) => one.human);
  if (config.humanRole && humanSeat >= 0) {
    const from = roles.indexOf(config.humanRole);
    if (from < 0) throw new Error(`이 인원에는 ${config.humanRole} 역할이 없다`);
    [roles[humanSeat], roles[from]] = [roles[from]!, roles[humanSeat]!];
  }

  const cards = shuffle(state, SECRETS).slice(0, seats.length);
  return seats.map((one, index) => {
    const card = cards[index]!;
    const others = seats.filter((other) => other.id !== one.id).map((other) => other.id);
    const secret: Secret = { cardId: card.id, otherId: card.needsOther ? pick(state, others) : null };
    return { ...one, role: roles[index]!, secret, confessed: false, alive: true, death: null };
  });
}

// ── 지금 필요한 결정 ─────────────────────────────────────

/** 비어 있으면 게임이 끝난 것이다. 여럿이면 동시에 받아 한꺼번에 적용한다 */
export function pendingRequests(state: GameState): Request[] {
  const alive = living(state);
  switch (state.phase) {
    case 'discussion':
      return state.talk.cue
        ? [{ kind: 'speak', playerId: state.talk.cue.playerId, cue: state.talk.cue }]
        : [];
    case 'nomination':
      return alive.map((player) => ({
        kind: 'nominate',
        playerId: player.id,
        options: alive.filter((other) => other.id !== player.id).map((other) => other.id),
      }));
    case 'defense':
      return [{ kind: 'defend', playerId: nominee(state) }];
    case 'verdict':
      return alive
        .filter((player) => player.id !== state.nomineeId)
        .map((player) => ({ kind: 'judge', playerId: player.id, nomineeId: nominee(state) }));
    case 'night':
      return nightRequests(state);
    case 'epilogue':
      return state.players
        .filter((player) => !player.human)
        .map((player) => ({ kind: 'epilogue', playerId: player.id }));
    case 'over':
      return [];
  }
}

function nominee(state: GameState): PlayerId {
  if (!state.nomineeId) throw new Error('지목된 사람이 없다');
  return state.nomineeId;
}

function nightRequests(state: GameState): Request[] {
  const { night } = state;
  if (!night) throw new Error('밤이 아니다');
  const alive = living(state);
  const requests: Request[] = [];

  const mafiaId = night.mafiaOrder[night.whispers.length];
  if (mafiaId) {
    requests.push({
      kind: 'kill',
      playerId: mafiaId,
      options: alive.filter((player) => player.role !== 'mafia').map((player) => player.id),
      final: night.whispers.length === night.mafiaOrder.length - 1,
    });
  }

  // 경찰과 의사는 마피아의 첫 귓속말과 같은 때에 한 번만 움직인다
  if (night.whispers.length === 0) {
    const police = alive.find((player) => player.role === 'police');
    if (police) {
      const options = checkOptions(state, police.id);
      if (options.length > 0) requests.push({ kind: 'check', playerId: police.id, options });
    }
    const doctor = alive.find((player) => player.role === 'doctor');
    if (doctor && !isLockedNight(state)) {
      requests.push({ kind: 'protect', playerId: doctor.id, options: protectOptions(state) });
    }
  }
  return requests;
}

function checkOptions(state: GameState, policeId: PlayerId): PlayerId[] {
  const known = new Set(state.log.filter((event) => event.type === 'checked').map((event) => event.targetId));
  return living(state)
    .filter((player) => player.id !== policeId && !known.has(player.id))
    .map((player) => player.id);
}

function protectOptions(state: GameState): PlayerId[] {
  return living(state)
    .filter((player) => player.id !== state.lastProtectedId)
    .map((player) => player.id);
}

// ── 결정 적용 ───────────────────────────────────────────

/** pendingRequests가 준 요청 모두에 대한 답을 한꺼번에 적용한다 */
export function applyAnswers(current: GameState, answers: readonly Answer[]): GameState {
  const requests = pendingRequests(current);
  if (answers.length !== requests.length) {
    throw new Error(`답이 ${requests.length}개 필요한데 ${answers.length}개 왔다`);
  }
  const paired = requests.map((request) => {
    const answer = answers.find((one) => one.playerId === request.playerId && one.kind === request.kind);
    if (!answer) throw new Error(`${request.playerId}의 ${request.kind} 답이 없다`);
    return { request, answer };
  });

  const inOrder = paired.map(({ answer }) => answer);

  const state = structuredClone(current);
  switch (state.phase) {
    case 'discussion': {
      const { answer } = paired[0]!;
      if (answer.kind === 'speak') {
        speak(state, answer.playerId, answer.utterance, 'talk', answer);
        afterTalk(state);
      }
      break;
    }
    case 'nomination':
      nominate(state, inOrder);
      break;
    case 'defense': {
      const { answer } = paired[0]!;
      if (answer.kind === 'defend') {
        speak(state, answer.playerId, answer.utterance, 'defense', answer);
        state.phase = 'verdict';
      }
      break;
    }
    case 'verdict':
      judge(state, inOrder);
      break;
    case 'night':
      moveAtNight(state, paired);
      break;
    case 'epilogue':
      for (const { answer } of paired) {
        if (answer.kind === 'epilogue') speak(state, answer.playerId, answer.utterance, 'epilogue', answer);
      }
      state.phase = 'over';
      break;
    case 'over':
      break;
  }
  return state;
}

/** 차례가 아닌 사람이 토론에 끼어든다. 끼어든 만큼 토론이 길어지고, 투표 중이었으면 그 말을 받는 한 사람까지 듣고 다시 투표한다 */
export function interject(current: GameState, playerId: PlayerId, utterance: Utterance): GameState {
  if (!canInterject(current, playerId)) throw new Error('지금은 끼어들 수 없다');
  const state = structuredClone(current);
  state.phase = 'discussion';
  state.talk.limit += 1;
  speak(state, playerId, utterance, 'talk', {});
  afterTalk(state);
  return state;
}

/** 토론이 끝났어도 표를 열기 전까지는 한마디 더 할 수 있다 */
export function canInterject(state: GameState, playerId: PlayerId): boolean {
  const open = state.phase === 'discussion' || state.phase === 'nomination';
  return open && living(state).some((player) => player.id === playerId);
}

/** 남은 토론을 접고 투표로 간다. 그 뒤에 한마디 보태면 그 말을 받는 사람과, 오늘 아직 말하지 못한 사람까지만 더 듣는다 */
export function skipToVote(current: GameState): GameState {
  if (current.phase !== 'discussion') throw new Error('토론 중이 아니다');
  const state = structuredClone(current);
  state.talk.limit = state.talk.said;
  startVote(state);
  return state;
}

/** 소감을 듣지 않고 끝낸다 */
export function skipEpilogue(current: GameState): GameState {
  if (current.phase !== 'epilogue') throw new Error('이미 끝났거나 아직 끝나지 않았다');
  return { ...structuredClone(current), phase: 'over' };
}

function speak(
  state: GameState,
  playerId: PlayerId,
  utterance: Utterance,
  kind: SaidKind,
  from: Pick<Answer, 'inner' | 'standIn'>,
): void {
  const player = playerOf(state, playerId);
  const text = cleanText(utterance.text, MAX_LINE);
  const confess = utterance.confess && canConfess(state, playerId);

  if (text) {
    const target = state.players.find((one) => one.id === utterance.toId);
    const toId = target && target.id !== playerId && (target.alive || kind === 'epilogue') ? target.id : null;
    record(state, 'all', {
      type: 'said',
      kind,
      playerId,
      text,
      gesture: cleanText(utterance.gesture, 40),
      emotion: EMOTIONS.includes(utterance.emotion) ? utterance.emotion : 'calm',
      toId,
      standIn: from.standIn ?? false,
      ...(from.inner && { inner: from.inner }),
    });
  }

  if (kind === 'epilogue') return;
  if (confess) {
    player.confessed = true;
    record(state, 'all', { type: 'confessed', kind, playerId, secret: player.secret, wordless: !text });
  } else if (!text) {
    record(state, 'all', { type: 'silent', kind, playerId });
  }
}

function afterTalk(state: GameState): void {
  const { talk } = state;
  talk.said += 1;
  const cue = pickCue(state);
  if (!cue) return startVote(state);
  talk.cue = cue;
  // 토론이 다 끝나 갈 때도 아직 말하지 못한 사람의 몫은 이번 차례 뒤에 남긴다
  const after = stillQuiet(state).filter((player) => player.id !== cue.playerId).length;
  talk.limit = Math.max(talk.limit, talk.said + 1 + after);
}

function startVote(state: GameState): void {
  state.phase = 'nomination';
  state.talk.cue = null;
}

function nominate(state: GameState, answers: readonly Answer[]): void {
  const alive = new Set(living(state).map((player) => player.id));
  const ballots = answers.flatMap((answer) => {
    if (answer.kind !== 'nominate') return [];
    const { targetId } = answer;
    const valid = targetId !== null && alive.has(targetId) && targetId !== answer.playerId;
    return [
      {
        playerId: answer.playerId,
        targetId: valid ? targetId : null,
        line: cleanText(answer.line, 80),
        ...(answer.inner && { inner: answer.inner }),
      },
    ];
  });
  const { nomineeId, tiedIds } = countNomination(ballots);
  record(state, 'all', { type: 'nominated', ballots, nomineeId, tiedIds });
  state.nomineeId = nomineeId;
  if (nomineeId) state.phase = 'defense';
  else startNight(state);
}

function judge(state: GameState, answers: readonly Answer[]): void {
  const nomineeId = nominee(state);
  const judgements = answers.flatMap((answer) =>
    answer.kind === 'judge'
      ? [
          {
            playerId: answer.playerId,
            guilty: answer.guilty,
            line: cleanText(answer.line, 80),
            ...(answer.inner && { inner: answer.inner }),
          },
        ]
      : [],
  );
  const executed = isExecuted(judgements);
  record(state, 'all', { type: 'judged', nomineeId, judgements, executed });
  state.nomineeId = null;
  if (executed) die(state, nomineeId, 'executed');
  if (!finishIfWon(state)) startNight(state);
}

// ── 밤 ───────────────────────────────────────────────

function startNight(state: GameState): void {
  const mafia = shuffle(state, livingMafia(state));
  state.phase = 'night';
  state.night = {
    // 사람이 마피아면 동료의 말을 듣고 나서 정한다
    mafiaOrder: [...mafia.filter((player) => !player.human), ...mafia.filter((player) => player.human)].map(
      (player) => player.id,
    ),
    whispers: [],
    checkId: null,
    protectId: null,
  };
  record(state, 'all', { type: 'nightfall', locked: isLockedNight(state) });
}

function moveAtNight(state: GameState, paired: readonly { request: Request; answer: Answer }[]): void {
  const night = state.night;
  if (!night) throw new Error('밤이 아니다');

  for (const { request, answer } of paired) {
    if (!('options' in request) || !('targetId' in answer)) continue;
    // 고를 수 없는 사람을 골랐으면 고를 수 있는 사람 가운데서 다시 정한다
    const targetId =
      answer.targetId && request.options.includes(answer.targetId) ? answer.targetId : pick(state, request.options);
    const inner = answer.inner && { inner: answer.inner };

    if (answer.kind === 'kill' && request.kind === 'kill') {
      const text = cleanText(answer.text, MAX_LINE);
      night.whispers.push({ playerId: answer.playerId, targetId });
      record(state, night.mafiaOrder, {
        type: 'whisper',
        playerId: answer.playerId,
        text,
        targetId,
        final: request.final,
        ...inner,
      });
    } else if (answer.kind === 'check' || answer.kind === 'protect') {
      if (answer.kind === 'check') night.checkId = targetId;
      else night.protectId = targetId;
      record(state, [answer.playerId], {
        type: 'moved',
        playerId: answer.playerId,
        action: answer.kind,
        targetId,
        ...inner,
      });
    }
  }

  if (night.whispers.length === night.mafiaOrder.length) endNight(state);
}

function endNight(state: GameState): void {
  const night = state.night!;
  const decision = night.whispers.at(-1)!;
  const police = living(state).find((player) => player.role === 'police');
  const doctor = living(state).find((player) => player.role === 'doctor');
  const locked = isLockedNight(state);
  const saved = night.protectId === decision.targetId;
  const victimId = locked || saved ? null : decision.targetId;

  state.day += 1;
  state.night = null;
  state.lastProtectedId = night.protectId;
  record(state, 'all', { type: 'morning', victimId, ...(!locked && { attackedId: decision.targetId }), locked });
  if (victimId) die(state, victimId, 'murdered');
  if (finishIfWon(state)) return;

  // 경찰이 살아 있어야 알아낸 것을 들고 아침을 맞는다
  if (police?.alive && night.checkId) learn(state, police.id, night.checkId);
  leaveNightMarks(state, {
    mafiaId: decision.playerId,
    errand: locked ? 'steal' : 'kill',
    checkerId: night.checkId && police ? police.id : null,
    // 자기를 지키는 의사는 지키러 나설 일이 없다
    protectorId: doctor && night.protectId && night.protectId !== doctor.id ? doctor.id : null,
  });
  startDay(state);
}

function learn(state: GameState, policeId: PlayerId, targetId: PlayerId): void {
  const mafia = playerOf(state, targetId).role === 'mafia';
  record(state, [policeId], { type: 'checked', playerId: policeId, targetId, mafia });
}

interface NightWalkers {
  mafiaId: PlayerId;
  errand: 'kill' | 'steal';
  checkerId: PlayerId | null;
  protectorId: PlayerId | null;
}

type Walk = { id: PlayerId; place: PlaceId; why: WalkReason };

const PLACES = Object.keys(PLACE_NAMES) as PlaceId[];

/**
 * 마피아가 눈에 띄는 자리. 아무 데나 두면 "네 비밀 카드를 뒤집어 봐" 한마디로 들통난다.
 * 그래서 자기 비밀 장소나 경찰과 의사도 다니는 2층 복도에 자주 나타난다.
 * 주인이 죽은 밤에는 경찰도 의사도 아직 일하지 않아서, 복도 몫까지 자기 비밀 장소에 나타난다
 */
function escapeRoute(state: GameState, mafiaId: PlayerId): PlaceId {
  const mafia = playerOf(state, mafiaId);
  if (mafia.confessed) return 'corridor';
  const own = secretCard(mafia.secret.cardId).place;
  const elsewhere = PLACES.filter((place) => place !== own && place !== 'corridor');
  return pick(state, [own, state.day === 1 ? own : 'corridor', pick(state, elsewhere)]);
}

/** 밤에 돌아다닌 사람들이 남긴 목격과 흔적 */
function leaveNightMarks(state: GameState, walkers: NightWalkers): void {
  const alive = living(state);
  const isAlive = (id: PlayerId | null): id is PlayerId => alive.some((player) => player.id === id);
  const walks: Walk[] = [];
  if (isAlive(walkers.mafiaId)) {
    walks.push({ id: walkers.mafiaId, place: escapeRoute(state, walkers.mafiaId), why: walkers.errand });
  }
  if (isAlive(walkers.checkerId)) walks.push({ id: walkers.checkerId, place: 'corridor', why: 'check' });
  if (isAlive(walkers.protectorId)) walks.push({ id: walkers.protectorId, place: 'corridor', why: 'protect' });

  // 마피아도 경찰도 의사도 비밀 때문에 한 번 더 나갈 수 있다.
  // 그러지 않으면 "그 흔적은 내 것"이라고 증명한 사람은 모두 결백해진다
  const wanderers = alive.filter((player) => !player.confessed && chance(state, TUNING.wander));
  for (const player of wanderers) {
    walks.push({ id: player.id, place: secretCard(player.secret.cardId).place, why: 'secret' });
  }

  // 카드마다 흔적이 하나라, 한 사람이 두 번 남기면 어제 것이 잘못 다시 나온 줄 안다
  const left = new Set(state.log.map((event) => (event.type === 'trace' ? event.leftById : null)));
  const fresh = wanderers.filter((player) => !left.has(player.id));
  const leaver = fresh.length > 0 && chance(state, TUNING.trace) ? pick(state, fresh) : null;
  for (const walk of walks) {
    record(state, [walk.id], {
      type: 'walked',
      playerId: walk.id,
      place: walk.place,
      why: walk.why,
      leftTrace: walk.why === 'secret' && walk.id === leaver?.id,
    });
  }
  // 혼자 본 것을 모두가 보는 흔적보다 먼저 알려 준다. 흔적을 보고 바로 말을 꺼내는 사람이 목격담을 놓치지 않는다
  if (walks.length > 0) witnessOne(state, walks);
  if (leaver) {
    const card = secretCard(leaver.secret.cardId);
    record(state, 'all', { type: 'trace', place: card.place, text: card.trace, leftById: leaver.id });
  }
}

/** 나간 사람 가운데 하나가 누군가의 눈에 띈다. 마피아끼리는 서로 본 것을 적지 않는다 */
function witnessOne(state: GameState, walks: readonly Walk[]): void {
  const seen = pickWeighted(state, walks, (walk) => TUNING.seenWeight[walk.why]);
  const seenIsMafia = playerOf(state, seen.id).role === 'mafia';
  const witnesses = living(state).filter(
    (player) => player.id !== seen.id && !(seenIsMafia && player.role === 'mafia'),
  );
  if (witnesses.length === 0) return;
  const witness = pick(state, witnesses);
  record(state, [witness.id], {
    type: 'sighting',
    witnessId: witness.id,
    seenId: seen.id,
    place: seen.place,
    why: seen.why,
  });
}

// ── 낮과 끝 ─────────────────────────────────────────────

function startDay(state: GameState): void {
  state.phase = 'discussion';
  if (onTheBrink(state)) record(state, 'all', { type: 'brink' });
  state.talk = { said: 0, limit: talkLimit(living(state).length, state.config.talk), cue: null };
  state.talk.cue = pickCue(state);
  if (!state.talk.cue) startVote(state);
}

function die(state: GameState, playerId: PlayerId, cause: DeathCause): void {
  const player = playerOf(state, playerId);
  player.alive = false;
  player.death = { day: state.day, cause };
  record(state, 'all', { type: 'died', playerId, cause, role: player.role, secret: player.secret });
}

function finishIfWon(state: GameState): boolean {
  const winner = winnerOf(state);
  if (!winner) return false;
  state.winner = winner;
  state.phase = 'epilogue';
  record(state, 'all', { type: 'ended', winner });
  return true;
}

// ── 자잘한 것 ───────────────────────────────────────────

function playerOf(state: GameState, id: PlayerId): PlayerState {
  const player = state.players.find((one) => one.id === id);
  if (!player) throw new Error(`모르는 사람: ${id}`);
  return player;
}

function record(state: GameState, to: 'all' | PlayerId[], body: EventBody): void {
  state.log.push({ seq: state.log.length, day: state.day, to: to === 'all' ? to : [...to], ...body } as GameEvent);
}

/** 줄바꿈과 보이지 않는 글자를 걷어 내고 길이를 맞춘다 */
export function cleanText(text: string, maxLength: number): string {
  const flat = text
    .replace(/[\p{Cc}\p{Cf}\u2028\u2029]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const letters = [...flat];
  return letters.length <= maxLength ? flat : `${letters.slice(0, maxLength - 1).join('').trimEnd()}…`;
}
