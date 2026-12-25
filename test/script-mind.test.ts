import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { secretCard } from '../src/content/index.ts';
import { fillLine, SCRIPTS } from '../src/content/lines/index.ts';
import { SPEAK_MOVES, type SpeakMove } from '../src/content/lines/moves.ts';
import { PLACE_NAMES } from '../src/content/words.ts';
import { claimIn } from '../src/core/claims.ts';
import { applyAnswers, canInterject, interject, pendingRequests } from '../src/core/game.ts';
import { chance, pick, seedToNumber, type HasRng } from '../src/core/rng.ts';
import {
  HUMAN_ID,
  type Answer,
  type EventOf,
  type GameState,
  type PlaceId,
  type PlayerId,
  type Request,
} from '../src/core/types.ts';
import { viewFor } from '../src/core/view.ts';
import { understand, type Gist } from '../src/minds/script/hear.ts';
import { createScriptMind } from '../src/minds/script-mind.ts';
import { advanceTo, castIds, eventsOf, idOf, newGame, plainAnswer, say } from './helpers.ts';

const mind = createScriptMind();
const signal = new AbortController().signal;

const decide = (request: Request, state: GameState): Promise<Answer> =>
  mind.decide(request, viewFor(state, { as: 'player', id: request.playerId }), signal);

const HUMAN_WORDS = [
  '어젯밤에 어디 있었어요?',
  '다들 뭐 본 거 없어요?',
  '당신이 마피아죠?',
  '제가 경찰이에요. 이 사람 마피아예요!',
  '간밤에 부엌에서 봤어요.',
  '비밀 카드 좀 뒤집어 보세요.',
  '누가 제일 수상해요?',
  '그 흔적 당신이 남긴 거죠?',
  '저는 의사예요.',
  '저는 방에만 있었어요.',
  '세라 씨 의심하지 마세요.',
  '음… 춥네요.',
  '',
];

/** 사람은 아무 말이나 하고 아무나 고른다 */
function humanAnswer(rng: HasRng, request: Request, state: GameState): Answer {
  const { playerId } = request;
  const listener = pick(rng, state.players).id;
  if ('options' in request) {
    const targetId = pick(rng, request.options);
    if (request.kind === 'nominate') return { kind: 'nominate', playerId, targetId, line: '' };
    if (request.kind === 'kill') return { kind: 'kill', playerId, targetId, text: '이 사람으로 하죠.' };
    return { kind: request.kind, playerId, targetId };
  }
  if (request.kind === 'judge') return { kind: 'judge', playerId, guilty: chance(rng, 0.5), line: '' };
  const words = say(pick(rng, HUMAN_WORDS), { toId: listener, confess: chance(rng, 0.1) });
  return { kind: request.kind, playerId, utterance: words };
}

function checkAnswer(request: Request, answer: Answer, state: GameState): void {
  assert.equal(answer.kind, request.kind);
  assert.equal(answer.playerId, request.playerId);
  if ('options' in request && 'targetId' in answer && answer.targetId !== null) {
    assert.ok(request.options.includes(answer.targetId), `${request.kind}: 고를 수 없는 사람`);
  }
  if ('utterance' in answer) {
    assert.ok(answer.utterance.text.length > 0);
    assert.doesNotMatch(answer.utterance.text, /[{}]|undefined/);
    const canFlip = viewFor(state, { as: 'player', id: request.playerId }).canConfess;
    if (answer.utterance.confess) assert.ok(canFlip, '뒤집을 수 없는데 뒤집었다');
  }
  if (answer.kind === 'epilogue') return;
  const others = state.players.filter((player) => player.alive && player.id !== request.playerId);
  assert.ok(answer.inner);
  assert.deepEqual(Object.keys(answer.inner.suspicion).sort(), others.map((player) => player.id).sort());
  for (const level of Object.values(answer.inner.suspicion)) {
    assert.ok(Number.isInteger(level) && level >= 0 && level <= 100, `의심 ${level}`);
  }
}

async function playOut(index: number, withHuman: boolean): Promise<GameState> {
  const size = 5 + (index % 3);
  const turned = [...castIds.slice(index % 8), ...castIds.slice(0, index % 8)];
  const rng: HasRng = { rng: seedToNumber(`human:${index}`) };
  let state = newGame({
    seed: `practice-${index}`,
    cast: turned.slice(0, withHuman ? size - 1 : size),
    humanName: withHuman ? '지원' : null,
    talk: (['short', 'normal', 'long'] as const)[index % 7 === 0 ? 2 : index % 2]!,
  });
  for (let step = 0; state.phase !== 'over'; step += 1) {
    assert.ok(step < 500, '게임이 끝나지 않는다');
    if (withHuman && canInterject(state, HUMAN_ID) && chance(rng, 0.12)) {
      state = interject(state, HUMAN_ID, say(pick(rng, HUMAN_WORDS) || '저기요.', { toId: pick(rng, state.players).id }));
      continue;
    }
    const now = state;
    const requests = pendingRequests(now);
    const answers = await Promise.all(
      requests.map(async (request) => {
        if (request.playerId === HUMAN_ID) return humanAnswer(rng, request, now);
        const answer = await decide(request, now);
        checkAnswer(request, answer, now);
        return answer;
      }),
    );
    state = applyAnswers(now, answers);
  }
  return state;
}

/** 남을 모는 말 */
const PRESSING: ReadonlySet<Gist> = new Set(['suspect', 'join', 'vote_odd', 'saw', 'police_hit', 'police_counter']);

/** 자리표에 넣은 사실과 거짓말의 속사정이 정말 있었던 일과 맞는지 */
function checkFacts(state: GameState): { said: number; repeated: number } {
  const roleOf = new Map(state.players.map((player) => [player.id, player.role]));
  const nameOf = new Map(state.players.map((player) => [player.id, player.name]));
  const seen = new Set<string>();
  const cameOut = new Set<string>();
  let said = 0;
  let repeated = 0;

  for (const event of eventsOf(state, 'said')) {
    if (event.playerId === HUMAN_ID || event.kind === 'epilogue') continue;
    const me = event.playerId;
    const meaning = understand(event, state.players);
    assert.ok(meaning.line, `대본에 없는 말: ${event.text}`);
    const { move } = meaning.line;
    const about = meaning.aboutId;
    const { place } = meaning;
    const where = `${move}: ${event.text}`;
    const before = state.log.slice(0, event.seq);
    const walks = eventsOf(state, 'walked').filter((walk) => walk.playerId === me && walk.day === event.day);
    const sighted = eventsOf(state, 'sighting').some(
      (one) => one.day === event.day && one.witnessId === me && one.seenId === about && one.place === place,
    );
    const checked = eventsOf(state, 'checked').find((one) => one.playerId === me && one.targetId === about);
    const mafia = roleOf.get(me) === 'mafia';
    const lie = event.inner?.lie ?? null;

    said += 1;
    if (seen.has(me + event.text)) repeated += 1;
    seen.add(me + event.text);
    assert.equal(lie !== null, SPEAK_MOVES[move].lie, where);
    const next = state.log[event.seq + 1];
    assert.equal(move === 'flip' || move === 'plead_flip', next?.type === 'confessed' && next.playerId === me, where);
    if (mafia && !lie && event.inner!.aside) assert.ok(Object.values(SCRIPTS[me]!.mafiaAsides).flat().includes(event.inner!.aside), where);
    // 애먼 사람을 모는 속마음은 동료를 두고 하는 말에 맞지 않는다
    if (mafia && about && roleOf.get(about) === 'mafia') assert.ok(!SCRIPTS[me]!.mafiaAsides.stir.includes(event.inner!.aside), where);

    // 처음 밝히는 말은 처음에만, 이어 가는 말은 밝힌 다음에만 한다
    if (/^(police_(?!counter)|plead_police)/.test(move)) assert.equal(cameOut.has(me), move.includes('_more'), where);
    if (claimIn(event.text) === 'police') cameOut.add(me);

    switch (move) {
      case 'open_death':
        assert.ok(eventsOf(state, 'morning').some((one) => one.day === event.day && one.victimId === about), where);
        break;
      case 'open_saved':
      case 'open_keys': {
        const morning = eventsOf(state, 'morning').find((one) => one.day === event.day);
        assert.deepEqual([morning?.victimId, morning?.locked], [null, move === 'open_keys'], where);
        break;
      }
      case 'trace_ask':
        assert.ok(eventsOf(state, 'trace').some((one) => one.day === event.day && one.place === place), where);
        break;
      case 'trace_mine':
        assert.ok(
          eventsOf(state, 'trace').some((one) => one.day === event.day && one.place === place && one.leftById === me),
          where,
        );
        assert.ok(lie!.includes(PLACE_NAMES[place!]), where);
        break;
      case 'saw':
        assert.ok(sighted, where);
        break;
      case 'saw_fake':
        assert.ok(mafia && !sighted, where);
        assert.ok(lie!.includes(PLACE_NAMES[place!]) && lie!.includes(nameOf.get(about!)!), where);
        break;
      case 'vote_odd':
        assert.ok(
          before.some(
            (one) =>
              one.type === 'nominated' &&
              one.ballots.some((ballot) => ballot.playerId === about && ballot.targetId === meaning.otherId),
          ),
          where,
        );
        break;
      case 'join': {
        // 방금 나에게 온 말이 그 사람의 말이거나 그 사람을 감싸는 말이면 거기에 맞장구치는 소리로 들린다
        const last = before.findLast((one) => one.type === 'said')!;
        const heard = understand(last, state.players);
        const covers = heard.gist === 'shield' && heard.aboutId === about;
        assert.ok(last.toId !== me || (last.playerId !== about && !covers), where);
        break;
      }
      case 'shield':
      case 'trust': {
        // 감싸는 말은 남이 그 사람을 몰고 있다는 이야기다. 아무도 몰지 않았으면 없는 일이 된다
        const blamed = before.some((one) => {
          if (one.type !== 'said' || one.day !== event.day || one.playerId === me) return false;
          const heard = understand(one, state.players);
          return heard.aboutId === about && PRESSING.has(heard.gist);
        });
        assert.equal(blamed, move === 'shield', where);
        break;
      }
      case 'deny_seen':
        assert.ok(!walks.some((walk) => walk.place === place), where);
        break;
      case 'deny_seen_lie':
      case 'admit_seen':
        assert.ok(walks.some((walk) => walk.place === place), where);
        if (lie) assert.ok(lie.includes(PLACE_NAMES[place!]), where);
        break;
      case 'alibi':
        assert.equal(walks.length, 0, where);
        break;
      case 'alibi_lie':
        assert.ok(walks.length > 0 && walks.every((walk) => lie!.includes(PLACE_NAMES[walk.place])), where);
        break;
      case 'answer':
      case 'plead':
        assert.ok(!mafia, where);
        break;
      case 'answer_lie':
      case 'plead_lie':
        assert.ok(mafia && lie!.includes('마피아'), where);
        break;
      case 'police_hit':
      case 'police_clear':
      case 'police_more_hit':
      case 'police_more_clear':
        assert.equal(checked?.mafia, move === 'police_hit' || move === 'police_more_hit', where);
        break;
      case 'police_fake':
      case 'police_more_fake':
        assert.ok(mafia && lie!.includes(nameOf.get(about!)!), where);
        break;
      case 'plead_police_more':
        // 알아낸 것을 다 알려 주었다는 말이다
        assert.ok(before.some((one) => one.type === 'checked' && one.playerId === me), where);
        break;
      case 'police_counter':
      case 'plead_police':
        assert.equal(roleOf.get(me), 'police', where);
        break;
      case 'plead_doctor':
        assert.equal(roleOf.get(me), 'doctor', where);
        break;
      case 'plead_flip':
        assert.ok(
          before.some((one) => one.type === 'walked' && one.playerId === me && one.why === 'secret'),
          where,
        );
        break;
      case 'see_flip':
        assert.ok(
          before.some((one) => one.type === 'confessed' && one.day === event.day && one.playerId === about),
          where,
        );
        break;
    }
  }
  return { said, repeated };
}

describe('대본으로 움직이는 머리', () => {
  it('천 판을 끝까지 하고, 고를 수 있는 것만 고르고, 지어내지 않은 말은 모두 사실이다', async () => {
    let said = 0;
    let repeated = 0;
    for (let index = 0; index < 1000; index += 1) {
      const counted = checkFacts(await playOut(index, index % 2 === 1));
      said += counted.said;
      repeated += counted.repeated;
    }
    assert.ok(repeated < said * 0.002, `했던 대사를 ${said}번 가운데 ${repeated}번 되풀이했다`);
  });

  it('모두 방문을 잠근 밤에는 열쇠 이야기만 하고, 다른 밤에는 하지 않는다', async () => {
    const keys = new Set<string>();
    for (let index = 0; index < 60; index += 1) {
      const state = await playOut(index, index % 2 === 1);
      for (const event of eventsOf(state, 'whisper')) {
        if (event.playerId === HUMAN_ID) continue;
        const locked = state.players.length === 6 && event.day === 1;
        const { night } = SCRIPTS[event.playerId]!;
        const written = [...night.whisper_keys, ...night.whisper_keys_agree, ...night.whisper_keys_alone];
        const aboutKeys = written.some((line) => line.aside === event.inner?.aside);
        assert.equal(aboutKeys, locked, event.text);
        if (locked) keys.add(event.text);
      }
    }
    assert.ok(keys.size > 10, `${keys.size}가지`);
  });

  it('끼어들지 않고 듣기만 하는 사람에게도 하루가 가기 전에 말을 건다', async () => {
    let days = 0;
    let forgotten = 0;
    for (let index = 0; index < 60; index += 1) {
      let state = newGame({ seed: `quiet-${index}`, humanName: '지원' });
      while (state.phase !== 'over') {
        const { day, phase } = state;
        const present = phase === 'discussion' && state.players.some((player) => player.human && player.alive);
        state = applyAnswers(state, await Promise.all(pendingRequests(state).map((request) => decide(request, state))));
        if (!present || state.phase === 'discussion') continue;
        days += 1;
        const called = eventsOf(state, 'said').some((event) => event.day === day && event.toId === HUMAN_ID);
        if (!called) forgotten += 1;
      }
    }
    assert.ok(forgotten < days * 0.1, `${days}일 가운데 ${forgotten}일은 아무도 말을 걸지 않았다`);
  });

  it('같은 시야에는 같은 답을 하고, 받은 시야를 건드리지 않는다', async () => {
    let state = newGame({ seed: 'same', ai: 7 });
    while (state.phase !== 'over') {
      const answers: Answer[] = [];
      for (const request of pendingRequests(state)) {
        const view = viewFor(state, { as: 'player', id: request.playerId });
        const copy = structuredClone(view);
        const first = await mind.decide(request, view, signal);
        assert.deepEqual(view, copy);
        assert.deepEqual(await createScriptMind().decide(request, copy, signal), first);
        answers.push(first);
      }
      state = applyAnswers(state, answers);
    }
  });

  it('대본에 없는 사람이 앉아도 멈추지 않는다', async () => {
    const state = newGame({ humanName: '지원', ai: 5 });
    const cue = { playerId: HUMAN_ID, why: 'turn', fromId: null } as const;
    const answer = await decide({ kind: 'speak', playerId: HUMAN_ID, cue }, state);
    assert.ok(answer.kind === 'speak' && answer.utterance.text);
  });
});

// ── 사람의 물음에 ──────────────────────────────────────────

/** 방금 들은 말에 meId가 하는 대답. fromId가 null이면 누가 부르지 않은 제 차례에 하는 말이다 */
async function reply(state: GameState, meId: PlayerId, fromId: PlayerId | null = HUMAN_ID): Promise<EventOf<'said'>> {
  const cue = { playerId: meId, why: fromId ? 'reply' : 'turn', fromId } as const;
  const answer = await decide({ kind: 'speak', playerId: meId, cue }, state);
  assert.ok(answer.kind === 'speak');
  const { text, toId } = answer.utterance;
  return { type: 'said', playerId: meId, text, toId } as EventOf<'said'>;
}

interface Asked {
  night?: 'home' | PlaceId;
  role?: 'citizen' | 'mafia' | 'police';
  seed?: string;
  /** 간밤에 카드에 적힌 곳에 가서 흔적을 남겼고, 그 카드를 이미 뒤집었다 */
  flipped?: boolean;
  /** 나를 짚지 않고 모두에게 한 말을 내가 나서서 받는다 */
  toAll?: boolean;
  /** 간밤에 여기서 {other}를 봤다 */
  saw?: PlaceId;
}

/** 시민인 등장인물에게 사람이 말을 걸면 어느 대목으로 답하는지 */
async function replyTo(
  words: string,
  { night = 'home', role = 'citizen', seed = 'ask', flipped = false, toAll = false, saw }: Asked = {},
): Promise<{ move: SpeakMove; aboutId: PlayerId | null; text: string; meId: PlayerId; otherId: PlayerId }> {
  const fresh = newGame({ seed, humanName: '지원', ai: 6, humanRole: 'doctor' });
  const meId = idOf(fresh, role);
  const me = fresh.players.find((player) => player.id === meId)!;
  const [other, third] = fresh.players.filter((player) => player.id !== meId && !player.human);
  me.confessed = flipped;
  const place = flipped ? secretCard(me.secret.cardId).place : night;
  // 간밤에 있었던 일을 시험에 맞게 정해 둔다
  fresh.log = fresh.log.filter((event) => !['walked', 'sighting', 'trace'].includes(event.type));
  if (place !== 'home') {
    const walk = { type: 'walked', playerId: meId, place, why: 'secret', leftTrace: flipped } as const;
    fresh.log.push({ seq: 0, day: 1, to: [meId], ...walk });
  }
  if (saw) {
    const sighting = { type: 'sighting', witnessId: meId, seenId: other!.id, place: saw } as const;
    fresh.log.push({ seq: 0, day: 1, to: [meId], ...sighting });
  }
  fresh.log.forEach((event, seq) => (event.seq = seq));
  const opened = applyAnswers(fresh, pendingRequests(fresh).map(plainAnswer));
  const text = words
    .replaceAll('{me}', me.name.slice(1))
    .replaceAll('{other}', other!.name.slice(1))
    .replaceAll('{third}', third!.name.slice(1))
    .replaceAll('{place}', place === 'home' ? '' : PLACE_NAMES[place]);
  const state = interject(opened, HUMAN_ID, say(text, { toId: toAll ? null : meId }));
  const spoken = await reply(state, meId);
  const { line, aboutId } = understand(spoken, state.players);
  assert.ok(line, spoken.text);
  return { move: line.move, aboutId, text: spoken.text, meId, otherId: other!.id };
}

describe('사람이 말을 걸면 물은 것에 답한다', () => {
  const cases: [string, Parameters<typeof replyTo>[1], SpeakMove[]][] = [
    ['어젯밤에 어디 있었어요?', { night: 'home' }, ['alibi']],
    ['간밤에 뭐 했어?', { night: 'home' }, ['alibi']],
    ['어제 뭐 했어요?', { night: 'home' }, ['alibi']],
    ['방에 있었던 거 맞아요?', { night: 'home' }, ['alibi']],
    ['어젯밤에 어디 있었어요?', { night: 'bath' }, ['alibi_lie', 'flip']],
    ['간밤에 욕실에서 봤어요.', { night: 'home' }, ['deny_seen']],
    ['어제 욕실에 계셨죠?', { night: 'bath' }, ['admit_seen', 'deny_seen_lie', 'flip']],
    // 흔적을 물었을 뿐이니 누가 봤다는 말에 하는 대꾸는 나오지 않는다
    ['욕실 흔적 당신이 남긴 거죠?', { night: 'home' }, ['alibi']],
    ['욕실 흔적 당신이 남긴 거죠?', { night: 'attic' }, ['answer']],
    ['욕실 흔적 당신이 남긴 거죠?', { night: 'attic', role: 'mafia' }, ['answer_lie']],
    ['비밀이 뭐예요?', {}, ['keep_secret', 'flip']],
    ['뭐 숨기는 거 있죠?', {}, ['keep_secret', 'flip']],
    ['혹시 경찰이세요?', {}, ['keep_role']],
    ['정체가 뭐냐', {}, ['keep_role']],
    ['네가 마피아지', {}, ['answer', 'strike_back', 'flip']],
    ['네가 마피아지', { role: 'mafia' }, ['answer_lie', 'strike_back', 'flip']],
    ['거짓말하지 마세요!', {}, ['answer', 'strike_back', 'flip']],
    ['누가 제일 수상해요?', {}, ['suspect', 'join', 'saw', 'vote_odd']],
    ['당신은 어떻게 생각해요?', {}, ['suspect', 'join', 'saw', 'vote_odd']],
    ['{other} 씨 어떻게 생각해요?', {}, ['suspect', 'trust']],
    ['{other} 씨 수상하지 않아요?', {}, ['suspect', 'trust']],
    ['{other} 씨 믿어요?', {}, ['suspect', 'trust']],
    ['증거 있어요?', {}, ['answer', 'suspect', 'vote_odd']],
    ['제가 경찰인데 당신은 마피아예요.', {}, ['doubt', 'answer', 'strike_back', 'flip']],
    ['저 경찰이에요. 당신 마피아잖아요.', { role: 'police' }, ['police_counter']],
    ['안녕하세요. 눈이 많이 오네요.', {}, ['idle']],
    ['ㅋㅋㅋㅋ', {}, ['idle']],
    ['그러게 말이에요.', {}, ['idle']],
  ];
  for (const [words, more, moves] of cases) {
    it(`"${words}" ${more?.night ? `(간밤: ${more.night})` : ''}${more?.role ? `(${more.role})` : ''}`, async () => {
      for (let i = 0; i < 12; i += 1) {
        const { move, text, meId } = await replyTo(words, { ...more, seed: `ask-${i}` });
        assert.ok(moves.includes(move), `${meId}: ${move} "${text}"`);
      }
    });
  }

  it('카드를 뒤집은 사람은 카드로 드러난 외출을 잡아떼지 않는다', async () => {
    for (const role of ['citizen', 'mafia'] as const) {
      for (const words of ['어젯밤에 어디 있었어요?', '간밤에 {place}에서 봤어요.', '{place} 흔적 당신이 남긴 거죠?']) {
        for (let i = 0; i < 12; i += 1) {
          const { move, text, meId } = await replyTo(words, { role, flipped: true, seed: `flipped-${i}` });
          assert.equal(move, role === 'mafia' ? 'answer_lie' : 'answer', `${meId}: "${words}" "${text}"`);
        }
      }
    }
  });

  const told = [
    '저는 의사예요.',
    '저는 마피아가 아니에요.',
    '저는 방에만 있었어요.',
    '저는 부엌에 안 갔어요.',
    '저는 부엌에 갔어요.',
    '저는 그 흔적 몰라요.',
    '저 진짜 아니에요.',
    '저는 마피아가 아닙니다.',
    '저 시민이에요, 믿어 주세요.',
    '저 의심하지 마세요.',
    '저 마피아 아니라니까요.',
    '저 아닌데요?',
    '부엌에 간 적 없어요.',
    '물 마시러 부엌에 갔어요.',
    '그냥 잤어요.',
    '제가 마피아면 이러겠어요?',
    '저 의심하세요?',
    '저 찍지 마세요.',
    '잘못 보셨어요.',
    '저를 부엌에서 봤다고요?',
    '왜 저를 의심하세요?',
    '저를 어떻게 생각해요?',
  ];

  it('사람이 제 이야기를 하면 그 사람을 어떻게 보는지 답한다', async () => {
    const moves = new Set<SpeakMove>();
    for (const words of told) {
      for (let i = 0; i < 12; i += 1) {
        const { move, aboutId, text, meId } = await replyTo(words, { seed: `told-${i}` });
        moves.add(move);
        assert.equal(aboutId, HUMAN_ID, `${meId}: "${words}" ${move} "${text}"`);
      }
    }
    assert.deepEqual([...moves].sort(), ['suspect', 'trust']);
  });

  it('제가 몰아세운 사람이 아니라고 해도 딴 사람 이야기로 새지 않는다', async () => {
    for (const words of told) {
      for (let i = 0; i < 12; i += 1) {
        const fresh = newGame({ seed: `accused-${i}`, humanName: '지원', ai: 6, humanRole: 'doctor' });
        const meId = fresh.talk.cue!.playerId;
        const utterance = say('지원 씨, 너무 수상해요.', { toId: HUMAN_ID });
        const accused = applyAnswers(fresh, [{ kind: 'speak', playerId: meId, utterance }]);
        const state = interject(accused, HUMAN_ID, say(words, { toId: meId }));
        const spoken = await reply(state, meId);
        const { line, aboutId } = understand(spoken, state.players);
        assert.equal(line!.move, 'suspect', `${meId}: "${words}" "${spoken.text}"`);
        assert.equal(aboutId, HUMAN_ID, `${meId}: "${words}" "${spoken.text}"`);
      }
    }
  });

  it('방금 한 말의 까닭을 물으면 그 사람 이야기를 잇고, 편들던 사람을 그 자리에서 몰지 않는다', async () => {
    const talks: [SpeakMove, string, SpeakMove][] = [
      ['suspect', '{other} 씨 어떻게 생각해요?', 'suspect'],
      ['suspect', '{other} 씨 너무 수상해요.', 'suspect'],
      ['suspect', '왜 그렇게 생각해요?', 'suspect'],
      ['doubt', '왜 그렇게 생각해요?', 'suspect'],
      ['trust', '왜 그렇게 생각해요?', 'trust'],
    ];
    for (const [mine, asked, move] of talks) {
      for (let i = 0; i < 12; i += 1) {
        const fresh = newGame({ seed: `asked-${i}`, humanName: '지원', ai: 6, humanRole: 'doctor' });
        const meId = fresh.talk.cue!.playerId;
        const other = fresh.players.find(({ id, human, role }) => id !== meId && !human && role !== 'mafia')!;
        const script = SCRIPTS[meId]!;
        const text = fillLine(script.speak[mine][0]!.text, script, { target: other });
        const spoke = applyAnswers(fresh, [{ kind: 'speak', playerId: meId, utterance: say(text) }]);
        // 전에 표로 골랐던 사람이라도 오늘 편을 들었으면 편든 대로 말한다
        const ballots = mine === 'trust' ? [{ playerId: meId, targetId: other.id, line: '' }] : [];
        const seq = spoke.log.length;
        spoke.log.push({ seq, day: 1, to: 'all', type: 'nominated', ballots, nomineeId: null, tiedIds: [] });
        const words = asked.replace('{other}', other.name.slice(1));
        const state = interject(spoke, HUMAN_ID, say(words, { toId: meId }));
        const spoken = await reply(state, meId);
        const { line, aboutId } = understand(spoken, state.players);
        assert.deepEqual([line!.move, aboutId], [move, other.id], `${meId}: "${text}" "${words}" "${spoken.text}"`);
      }
    }
  });

  it('사람이 남의 이야기를 하면 제 이야기로 답하지 않고 그 사람을 어떻게 보는지 말한다', async () => {
    for (const words of [
      '{other} 씨 의심하지 마세요.',
      '{other} 씨는 마피아 아니에요.',
      '저는 {other} 씨 믿어요.',
      '{other} 씨 간밤에 어디 있었는지 알아요?',
      '{other} 씨가 숨기는 게 뭘까요?',
      '{other} 씨가 진짜 경찰일까요?',
      '{other} 씨 왜 저래요?',
    ]) {
      for (let i = 0; i < 12; i += 1) {
        const { move, aboutId, text, meId, otherId } = await replyTo(words, { seed: `cover-${i}` });
        assert.ok(['suspect', 'trust'].includes(move), `${meId}: "${words}" ${move} "${text}"`);
        assert.equal(aboutId, otherId, `${meId}: "${words}" "${text}"`);
      }
    }
  });

  it('간밤에 본 사람이 어디 있었는지 물으면 본 대로 말한다', async () => {
    for (let i = 0; i < 12; i += 1) {
      const about = { saw: 'library', seed: `witness-${i}` } as const;
      const { move, aboutId, text, meId, otherId } = await replyTo('{other} 씨 간밤에 어디 있었는지 알아요?', about);
      assert.deepEqual([move, aboutId], ['saw', otherId], `${meId}: "${text}"`);
      const aside = await replyTo('{third} 씨 간밤에 어디 있었는지 알아요?', about);
      assert.notEqual(aside.aboutId, otherId, `${meId}: "${aside.text}"`);
    }
  });

  it('방금 경찰이라고 한 사람을 두고 물으면 그 말을 믿는지부터 말한다', async () => {
    for (let i = 0; i < 12; i += 1) {
      const fresh = newGame({ seed: `claimant-${i}`, humanName: '지원', ai: 6, humanRole: 'doctor' });
      const byId = fresh.talk.cue!.playerId;
      const [target, me] = fresh.players.filter(({ id, human, role }) => id !== byId && !human && role !== 'police');
      const script = SCRIPTS[byId]!;
      const utterance = say(fillLine(script.speak.police_hit[0]!.text, script, { target: target! }));
      const claimed = applyAnswers(fresh, [{ kind: 'speak', playerId: byId, utterance }]);
      const name = fresh.players.find((player) => player.id === byId)!.name.slice(1);
      const state = interject(claimed, HUMAN_ID, say(`${name} 씨가 진짜 경찰일까요?`, { toId: me!.id }));
      const spoken = await reply(state, me!.id);
      const { line, aboutId } = understand(spoken, state.players);
      assert.ok(['believe', 'doubt'].includes(line!.move), `${me!.id}: ${line!.move} "${spoken.text}"`);
      assert.equal(aboutId, byId, `${me!.id}: "${spoken.text}"`);
    }
  });

  it('사람이 나를 믿는다고 하면 못 들은 척하지 않고, 바로 찌르지도 않는다', async () => {
    const moves = new Set<SpeakMove>();
    for (const words of ['{me} 씨 믿어요.', '저는 {me} 씨 편이에요.', '{me} 씨는 마피아 아닌 것 같아요.']) {
      for (let i = 0; i < 12; i += 1) {
        const { move, aboutId, text, meId } = await replyTo(words, { seed: `trust-${i}` });
        moves.add(move);
        assert.equal(aboutId, HUMAN_ID, `${meId}: "${words}" ${move} "${text}"`);
      }
    }
    assert.deepEqual([...moves].sort(), ['idle', 'trust']);
  });

  it('등장인물끼리는 결백하다는 대답을 들으면 거기서 끝낸다', async () => {
    for (let i = 0; i < 12; i += 1) {
      const fresh = newGame({ seed: `settled-${i}` });
      const fromId = fresh.talk.cue!.playerId;
      const meId = fresh.players.find((player) => player.id !== fromId)!.id;
      const utterance = say(SCRIPTS[fromId]!.speak.answer[0]!.text, { toId: meId });
      const state = applyAnswers(fresh, [{ kind: 'speak', playerId: fromId, utterance }]);
      const spoken = await reply(state, meId, fromId);
      assert.notEqual(understand(spoken, state.players).aboutId, fromId, `${meId}: "${spoken.text}"`);
    }
  });

  it('이미 죽은 사람을 감싸는 말에 제 결백을 늘어놓지 않는다', async () => {
    for (let i = 0; i < 12; i += 1) {
      const fresh = newGame({ seed: `gone-${i}`, humanName: '지원', ai: 6, humanRole: 'doctor' });
      const opened = applyAnswers(fresh, pendingRequests(fresh).map(plainAnswer));
      const [me, gone] = opened.players.filter((player) => !player.human);
      gone!.alive = false;
      const state = interject(opened, HUMAN_ID, say(`저는 ${gone!.name.slice(1)} 씨 믿어요.`, { toId: me!.id }));
      const spoken = await reply(state, me!.id);
      const { move } = understand(spoken, state.players).line!;
      assert.ok(move !== 'answer' && move !== 'answer_lie', `${me!.id}: "${spoken.text}"`);
    }
  });

  it('저에게 건넨 딴소리나 맞장구는 그 자리에서 받지 못했으면 지나간다', async () => {
    for (const words of ['눈이 안 그치네요', '그러게 말이에요']) {
      for (let i = 0; i < 12; i += 1) {
        const next = (state: GameState) => applyAnswers(state, pendingRequests(state).map(plainAnswer));
        const opened = next(newGame({ seed: `gone-by-${i}`, humanName: '지원', ai: 6, humanRole: 'doctor' }));
        const [me, other] = opened.players.filter((player) => !player.human);
        const said = interject(opened, HUMAN_ID, say(words, { toId: me!.id }));
        const state = next(interject(said, HUMAN_ID, say('어디 있었어요?', { toId: other!.id })));
        const spoken = await reply(state, me!.id, null);
        assert.notEqual(understand(spoken, state.players).gist, 'idle', `${me!.id}: "${words}" "${spoken.text}"`);
      }
    }
  });

  it('왜 의심하느냐고 물으면 몰았던 사람에게 까닭을 댄다', async () => {
    let state = newGame({ seed: 'why', humanName: '지원', ai: 6, humanRole: 'citizen' });
    const meId = state.players.find((player) => player.role === 'citizen' && !player.human)!.id;
    state = applyAnswers(state, pendingRequests(state).map(plainAnswer));
    // 사람을 표로 고른 다음 날
    const ballots = [{ playerId: meId, targetId: HUMAN_ID, line: '' }];
    const seq = state.log.length;
    state.log.push({ seq, day: 1, to: 'all', type: 'nominated', ballots, nomineeId: null, tiedIds: [] });
    state = interject(state, HUMAN_ID, say('왜 저를 의심하세요?', { toId: meId }));
    const spoken = await reply(state, meId);
    assert.equal(spoken.toId, HUMAN_ID);
    assert.equal(understand(spoken, state.players).line?.move, 'suspect');
  });
});

describe('지난 일을 두고 이야기한다', () => {
  /** 등장인물이 모두 gone을 찍어 처형한 다음 날. 끝난 밤에는 아무도 죽지 않게 한다 */
  function afterExecution(role: 'citizen' | 'mafia', seed: string): { state: GameState; goneId: PlayerId; meId: PlayerId } {
    const fresh = newGame({ seed, humanName: '지원', ai: 6, humanRole: 'doctor' });
    const goneId = idOf(fresh, role);
    const state = advanceTo(advanceTo(fresh, 'night', (request) => {
      if (request.kind === 'judge') return { ...plainAnswer(request), kind: 'judge', guilty: true, line: '' };
      if (request.kind !== 'nominate' || request.playerId === goneId) return undefined;
      return { kind: 'nominate', playerId: request.playerId, targetId: goneId, line: '' };
    }), 'discussion');
    return { state, goneId, meId: state.players.find((one) => one.alive && !one.human && one.role !== 'mafia')!.id };
  }

  it('처형된 사람을 왜 찍었느냐고 하면 드러난 정체에 맞게 돌아본다', async () => {
    for (const [role, move] of [['citizen', 'voted_wrong'], ['mafia', 'voted_right']] as const) {
      for (const words of ['어제 왜 {gone} 씨를 찍었어요?', '왜 처형에 찬성했어요?', '{gone} 씨는 왜 보냈어요?']) {
        for (let i = 0; i < 6; i += 1) {
          const { state, goneId, meId } = afterExecution(role, `gone-${role}-${i}`);
          const gone = state.players.find((one) => one.id === goneId)!;
          const asked = interject(state, HUMAN_ID, say(words.replace('{gone}', gone.name.slice(1)), { toId: meId }));
          const spoken = await reply(asked, meId);
          assert.equal(understand(spoken, asked.players).line?.move, move, `${meId}: "${words}" "${spoken.text}"`);
        }
      }
    }
  });

  it('어디서 봤다고 한 사람이 대답하면 그 대답을 받아서 더 묻는다. 두 번 붙들지는 않는다', async () => {
    const answers: [string, SpeakMove][] = [
      ['네, 갔어요.', 'caught_admit'],
      ['물 마시러 갔어요.', 'caught_admit'],
      ['아니에요.', 'caught_deny'],
      ['저 거기 간 적 없어요.', 'caught_deny'],
      ['욕실에 갔는데요.', 'caught_deny'],
      ['방에서 잤는데요.', 'caught_deny'],
      ['안갔는데요.', 'caught_deny'],
    ];
    for (const [words, move] of answers) {
      for (let i = 0; i < 6; i += 1) {
        const fresh = newGame({ seed: `caught-${i}`, humanName: '지원', ai: 6, humanRole: 'doctor' });
        const meId = fresh.talk.cue!.playerId;
        const script = SCRIPTS[meId]!;
        const me = fresh.players.find((one) => one.id === HUMAN_ID)!;
        const sighting = { type: 'sighting', witnessId: meId, seenId: HUMAN_ID, place: 'kitchen' } as const;
        fresh.log.push({ seq: fresh.log.length, day: 1, to: [meId], ...sighting });
        const text = fillLine(script.speak.saw[0]!.text, script, { target: me, place: 'kitchen' });
        const told = applyAnswers(fresh, [{ kind: 'speak', playerId: meId, utterance: say(text, { toId: HUMAN_ID }) }]);
        const once = interject(told, HUMAN_ID, say(words, { toId: meId }));
        const spoken = await reply(once, meId);
        assert.equal(understand(spoken, once.players).line?.move, move, `${meId}: "${words}" "${spoken.text}"`);
        const cue = pendingRequests(once)[0]!;
        const utterance = say(spoken.text, { toId: HUMAN_ID });
        const again = interject(
          applyAnswers(once, [{ kind: 'speak', playerId: cue.playerId, utterance }]),
          HUMAN_ID,
          say(words, { toId: meId }),
        );
        const later = understand(await reply(again, meId), again.players).line?.move;
        assert.ok(later !== 'caught_admit' && later !== 'caught_deny', `${meId}: "${words}" 뒤에 또 ${later}`);
      }
    }
  });

  it('편을 들어 준 사람은 할 말이 바닥날 때까지 이야기해도 바로 찌르지 않는다', async () => {
    for (let i = 0; i < 4; i += 1) {
      const fresh = newGame({ seed: `kind-${i}`, humanName: '지원', ai: 6, humanRole: 'doctor' });
      const meId = idOf(fresh, 'citizen');
      const name = fresh.players.find((one) => one.id === meId)!.name.slice(1);
      let state = applyAnswers(fresh, pendingRequests(fresh).map(plainAnswer));
      for (let turn = 0; turn < 25; turn += 1) {
        state = interject(state, HUMAN_ID, say(`저는 ${name} 씨 믿어요.`, { toId: meId }));
        const spoken = await reply(state, meId);
        const { gist, aboutId } = understand(spoken, state.players);
        assert.ok(gist !== 'suspect' || aboutId !== HUMAN_ID, `${meId}: ${turn}번째 "${spoken.text}"`);
        state = applyAnswers(state, [{ kind: 'speak', playerId: meId, utterance: say(spoken.text, { toId: spoken.toId }) }]);
      }
    }
  });

  it('지어낸 목격담이면, 상대가 대답해도 정말 본 것처럼 붙들지 않는다', async () => {
    for (let i = 0; i < 12; i += 1) {
      const fresh = newGame({ seed: `made-up-${i}`, humanName: '지원', ai: 6, humanRole: 'doctor' });
      const meId = idOf(fresh, 'mafia');
      const script = SCRIPTS[meId]!;
      const human = fresh.players.find((one) => one.human)!;
      fresh.log = fresh.log.filter((event) => event.type !== 'sighting');
      const opened = applyAnswers(fresh, pendingRequests(fresh).map(plainAnswer));
      const asked = interject(opened, HUMAN_ID, say('뭐 본 거 있어요?', { toId: meId }));
      const text = fillLine(script.speak.saw_fake[0]!.text, script, { target: human, place: 'kitchen' });
      const told = applyAnswers(asked, [{ kind: 'speak', playerId: meId, utterance: say(text, { toId: HUMAN_ID }) }]);
      for (const words of ['네, 갔어요.', '저 거기 간 적 없어요.']) {
        const state = interject(told, HUMAN_ID, say(words, { toId: meId }));
        const move = understand(await reply(state, meId), state.players).line?.move;
        assert.ok(move && move !== 'caught_admit' && move !== 'caught_deny', `${meId}: "${words}" ${move}`);
      }
    }
  });

  it('경찰이라고 나선 사람은 정말이냐는 물음에 결백하다고만 답하지 않는다', async () => {
    for (let i = 0; i < 12; i += 1) {
      const fresh = newGame({ seed: `sure-${i}`, humanName: '지원', ai: 6, humanRole: 'doctor' });
      const meId = idOf(fresh, 'police');
      const target = fresh.players.find(({ id, human }) => id !== meId && !human)!;
      const script = SCRIPTS[meId]!;
      const opened = applyAnswers(fresh, pendingRequests(fresh).map(plainAnswer));
      const asked = interject(opened, HUMAN_ID, say('뭐 아는 거 있어요?', { toId: meId }));
      const utterance = say(fillLine(script.speak.police_clear[0]!.text, script, { target }));
      const claimed = applyAnswers(asked, [{ kind: 'speak', playerId: meId, utterance }]);
      const state = interject(claimed, HUMAN_ID, say('진짜 경찰 맞아요?', { toId: meId }));
      const spoken = await reply(state, meId);
      assert.notEqual(understand(spoken, state.players).line?.move, 'answer', `${meId}: "${spoken.text}"`);
    }
  });

  it('첫날에 나선 경찰은 아직 알아낸 것이 없으니 다 알려 주었다고 하지 않는다', async () => {
    for (let i = 0; i < 12; i += 1) {
      const fresh = newGame({ seed: `early-${i}`, humanName: '지원', ai: 6, humanRole: 'mafia' });
      const meId = idOf(fresh, 'police');
      const opened = applyAnswers(fresh, [await decide(pendingRequests(fresh)[0]!, fresh)]);
      const posed = interject(opened, HUMAN_ID, say('저 경찰이에요.', { toId: meId }));
      const countered = applyAnswers(posed, [await decide(pendingRequests(posed)[0]!, posed)]);
      const moveOf = (event: EventOf<'said'>) => understand(event, fresh.players).line?.move;
      assert.equal(moveOf(eventsOf(countered, 'said').at(-1)!), 'police_counter');

      const asked = await reply(interject(countered, HUMAN_ID, say('진짜 경찰 맞아요?', { toId: meId })), meId);
      const pleaded = await decide({ kind: 'defend', playerId: meId }, countered);
      assert.ok(pleaded.kind === 'defend');
      assert.notEqual(moveOf(asked), 'plead_police_more', asked.text);
      assert.equal(moveOf({ ...asked, text: pleaded.utterance.text }), 'plead', pleaded.utterance.text);
    }
  });
});

describe('사람이 모두에게 한 말을 나서서 받는다', () => {
  const pointing: SpeakMove[] = ['suspect', 'join', 'saw', 'vote_odd'];
  /** 받아 줄 것이 따로 없으면 하던 이야기를 이어 간다. 첫날 아침이라 여는 말일 수도 있다 */
  const going: SpeakMove[] = [...pointing, 'open_first', 'trace_ask', 'nudge'];
  const cases: [string, Asked, SpeakMove[]][] = [
    ['다들 간밤에 어디 계셨어요?', {}, ['alibi']],
    ['그때 다들 뭐 하고 계셨어요?', {}, ['alibi']],
    ['밤에 나갔다 온 사람 손 들어요', { night: 'bath' }, ['alibi_lie', 'flip']],
    ['어젯밤에 돌아다닌 사람 있으면 지금 말합시다', {}, ['alibi']],
    ['방에만 있었던 분 손 들어 보세요', { night: 'bath' }, ['alibi_lie', 'flip']],
    ['어제 욕실에 간 사람 있어요?', {}, ['alibi']],
    ['본 거 있으면 말해 주세요', {}, ['alibi']],
    ['부엌에서 사람 그림자를 봤어요', {}, ['alibi']],
    ['욕실 흔적 누가 남긴 거예요', {}, ['alibi']],
    ['서재 다녀온 사람 자수하시죠', {}, ['alibi']],
    ['초 켠 분만 손!', { night: 'attic' }, going],
    ['누가 제일 의심스러워요', {}, pointing],
    ['다락방 카드인데 욕실에 있었대요. 누구 말 믿어요?', {}, pointing],
    // 나를 모는 말이 아니라 누구 같으냐는 말이다
    ['여러분 중에 마피아가 있어요', {}, pointing],
    ['다 거짓말 같은데', { role: 'mafia' }, pointing],
    ['비밀 카드 한 명씩 까죠', {}, ['keep_secret', 'flip']],
    ['경찰은 나와 주세요', {}, ['keep_role']],
    ['경찰 누구예요', {}, ['keep_role']],
    ['경찰은 어제 누구 조사했어요?', {}, ['keep_role']],
    ['안녕하세요 저는 지원이라고 해요. 잘 부탁드려요', {}, ['idle']],
    ['배고프다 라면 먹고 싶다', {}, ['idle']],
    ['맞아요 저도 그렇게 생각해요', {}, going],
    ['다들 왜 이렇게 조용해요', {}, going],
    ['아무도 대답 안 해 줘요?', { role: 'mafia' }, going],
    // 이미 뒤집은 카드를 두고 저는 안 그랬다고 하지 않는다
    ['다들 간밤에 어디 계셨어요?', { flipped: true }, going],
    ['비밀 카드 한 명씩 까죠', { flipped: true }, going],
  ];
  for (const [words, more, moves] of cases) {
    it(`"${words}"${more.night ? ` (간밤: ${more.night})` : ''}${more.role ? ` (${more.role})` : ''}${more.flipped ? ' (뒤집은 카드)' : ''}`, async () => {
      for (let i = 0; i < 12; i += 1) {
        const { move, text, meId } = await replyTo(words, { ...more, toAll: true, seed: `all-${i}` });
        assert.ok(moves.includes(move), `${meId}: ${move} "${text}"`);
      }
    });
  }

  it('제 이야기를 털어놓으면 그 사람을 어떻게 보는지 답한다', async () => {
    const moves = new Set<SpeakMove>();
    for (const words of [
      '저는 의사예요',
      '저 마피아 아니에요',
      '저 좀 믿어 주세요',
      '살려 주세요',
      '저한테 투표하지 마세요',
      '저는 방에서 잤어요',
      '물 마시러 서재에 갔어요',
      '왜 저를 의심하세요',
      '왜 저만 의심해요?',
      '제가 범인입니다 하하',
      '제 비밀은 아직 말 못 해요',
      '카드는 나중에 깔게요',
    ]) {
      for (let i = 0; i < 12; i += 1) {
        const { move, aboutId, text, meId } = await replyTo(words, { toAll: true, seed: `open-${i}` });
        moves.add(move);
        assert.equal(aboutId, HUMAN_ID, `${meId}: "${words}" ${move} "${text}"`);
      }
    }
    assert.deepEqual([...moves].sort(), ['suspect', 'trust']);
  });

  it('누구 이야기를 하면 그 사람을 어떻게 보는지 답한다', async () => {
    for (const words of [
      '{other} 씨가 수상해요',
      '어젯밤에 {other} 씨 봤어요',
      '저는 {other} 씨 말 믿어요',
      '{other} 씨 말이 맞는 것 같아요',
      '{other} 씨 말이 맞아요?',
      '왜 {other} 씨를 의심해요?',
    ]) {
      for (let i = 0; i < 12; i += 1) {
        const { move, aboutId, text, meId, otherId } = await replyTo(words, { toAll: true, seed: `about-${i}` });
        assert.ok(['suspect', 'join', 'trust', 'shield'].includes(move), `${meId}: "${words}" ${move} "${text}"`);
        assert.equal(aboutId, otherId, `${meId}: "${words}" "${text}"`);
      }
    }
  });

  it('어디에 간 사람이 있느냐고 하면 거기서 본 사람을 대기도 한다', async () => {
    let told = 0;
    for (let i = 0; i < 24; i += 1) {
      const asked = { toAll: true, saw: 'library', seed: `witness-${i}` } as const;
      const { move, aboutId, text, otherId } = await replyTo('어제 서재에 간 사람 있어요?', asked);
      if (move !== 'saw') continue;
      assert.equal(aboutId, otherId, text);
      told += 1;
    }
    assert.ok(told > 0);
  });

  it('남들이 모는 사람을 감싸는 말에는 맞장구치듯 몰지 않는다', async () => {
    const moves = new Set<SpeakMove>();
    for (let i = 0; i < 24; i += 1) {
      const fresh = newGame({ seed: `echo-${i}`, humanName: '지원', ai: 6, humanRole: 'doctor' });
      const byId = fresh.talk.cue!.playerId;
      const [target, me] = fresh.players.filter(({ id, human, role }) => id !== byId && !human && role !== 'mafia');
      const name = target!.name.slice(1);
      const accused = applyAnswers(fresh, [{ kind: 'speak', playerId: byId, utterance: say(`${name} 씨, 너무 수상해요.`, { toId: target!.id }) }]);
      const state = interject(accused, HUMAN_ID, say(`저는 ${name} 씨 믿어요`));
      moves.add(understand(await reply(state, me!.id), state.players).line!.move);
    }
    assert.deepEqual([...moves].sort(), ['shield', 'suspect']);
  });
});

describe('듣기', () => {
  const people = newGame({ humanName: '지원', ai: 6 }).players;
  const hear = (text: string, toId: PlayerId | null = null, playerId: PlayerId = HUMAN_ID) =>
    understand({ type: 'said', playerId, text, toId } as EventOf<'said'>, people);

  it('사람의 말에서 누구 이야기인지, 무엇을 묻는지 어림한다', () => {
    assert.partialDeepStrictEqual(hear('세라 씨가 부엌에 있는 걸 봤어요'), { gist: 'saw', aboutId: 'sera', place: 'kitchen' });
    assert.partialDeepStrictEqual(hear('저 경찰이에요. 강두칠 씨가 마피아예요'), { gist: 'police_hit', aboutId: 'duchil' });
    assert.partialDeepStrictEqual(hear('제가 경찰인데 두칠 씨는 마피아가 아니에요'), { gist: 'police_clear', aboutId: 'duchil' });
    assert.partialDeepStrictEqual(hear('저는 경찰이 아니에요'), { gist: 'answer' });
    assert.partialDeepStrictEqual(hear('제가 경찰이라면 벌써 말했죠'), { gist: 'answer' });
    assert.partialDeepStrictEqual(hear('제가 의사예요'), { gist: 'plead_doctor' });
    assert.partialDeepStrictEqual(hear('복자 씨는 마피아 아니에요', 'sera'), { gist: 'shield', aboutId: 'bokja' });
    assert.partialDeepStrictEqual(hear('저는 방에만 있었어요'), { gist: 'alibi' });
    assert.partialDeepStrictEqual(hear('만석 씨 너무 수상해요'), { gist: 'suspect', aboutId: 'manseok' });
    assert.partialDeepStrictEqual(hear('다락방 흔적 누구 거예요?'), { gist: 'trace_ask', place: 'attic' });
    for (const text of ['저 아니에요', '세라 씨, 저 진짜 아니라니까요', '제가 안 그랬어요', '저 시민이에요', '억울해요', '믿어 주세요']) {
      assert.partialDeepStrictEqual(hear(text, 'sera'), { gist: 'answer', aboutId: null }, text);
    }
    // 아니라는 말은 어미가 여럿이다. 하나라도 놓치면 정반대로 알아듣는다
    for (const text of ['저는 마피아가 아닙니다', '나 마피아 아냐', '저 마피아 아님', '아닙니다', '저는 경찰이 아닙니다']) {
      assert.partialDeepStrictEqual(hear(text, 'sera'), { gist: 'answer', aboutId: null }, text);
    }
    assert.partialDeepStrictEqual(hear('제가 경찰인데 두칠 씨는 마피아가 아닙니다'), { gist: 'police_clear', aboutId: 'duchil' });
    assert.partialDeepStrictEqual(hear('저는 부엌에 간 적 없어요', 'sera'), { gist: 'deny_seen', aboutId: HUMAN_ID, place: 'kitchen' });
    assert.partialDeepStrictEqual(hear('네가 마피아냐', 'sera'), { gist: 'suspect', aboutId: 'sera' });
    for (const text of ['눈이 안 그치네요', '커피 좀 드세요', '저도 화투 좋아해요']) assert.equal(hear(text, 'sera').gist, 'idle', text);
    for (const text of ['맞아요', '투표합시다', '국밥집 사장님 고마워요']) assert.equal(hear(text).gist, 'unclear', text);
    assert.partialDeepStrictEqual(hear('제가 마피아예요', 'sera'), { gist: 'suspect', aboutId: HUMAN_ID });
    assert.partialDeepStrictEqual(hear('두칠 씨가 경찰이라고 밝혔잖아요', 'sera'), { gist: 'unclear' });
    assert.partialDeepStrictEqual(hear('현관 앞 초는 누구 거예요? 의사 선생님은 나서지 마시고요. 초 켠 분만 손!'), { gist: 'trace_ask', place: 'porch' });
    assert.partialDeepStrictEqual(hear('도윤 씨 카드는 보일러실인데 저는 현관에서 봤어요'), { gist: 'saw', aboutId: 'doyun', place: 'porch' });
    assert.partialDeepStrictEqual(hear('부엌에 간 사람 있어요?'), { gist: 'trace_ask', aboutId: null, place: 'kitchen' });
    assert.partialDeepStrictEqual(hear('부엌에서 세라 씨 본 사람 있어요?'), { gist: 'ask_saw' });
    assert.partialDeepStrictEqual(hear('저는 어제 세라 씨 못 봤어요'), { gist: 'unclear' });
    assert.partialDeepStrictEqual(hear('복자 씨 말이 맞아요?', 'sera'), { gist: 'ask_who', aboutId: 'bokja' });
    assert.partialDeepStrictEqual(hear('어제 만석 씨 찍은 사람들이 수상해요'), { gist: 'suspect', aboutId: null });
    for (const text of ['저도 숨기는 게 있긴 해요', '비밀은 말 못 해요', '숨기는 거 없습니다']) {
      assert.partialDeepStrictEqual(hear(text), { gist: 'keep_secret', aboutId: HUMAN_ID }, text);
    }
    for (const text of ['저한테만 비밀 말해 주세요', '제가 보기엔 다들 숨기는 게 있어요', '카드 뒤집을 사람 없어요?']) {
      assert.equal(hear(text).gist, 'ask_secret', text);
    }
    assert.partialDeepStrictEqual(hear('세라 씨 믿어 주세요'), { gist: 'shield', aboutId: 'sera' });
    assert.partialDeepStrictEqual(hear('복자 씨 의심하지 마세요', 'sera'), { gist: 'shield', aboutId: 'bokja' });
    assert.partialDeepStrictEqual(hear('세라 씨, 저를 의심하지 마세요', 'sera'), { gist: 'answer', aboutId: null });
    for (const text of ['그 흔적 제가 남긴 거 아니에요', '그 흔적 제 거 아닙니다', '저는 그 흔적 몰라요']) {
      assert.partialDeepStrictEqual(hear(text, 'sera'), { gist: 'shrug', aboutId: HUMAN_ID }, text);
    }
    assert.partialDeepStrictEqual(hear('그 흔적 세라 씨가 남긴 거 아니에요?', 'sera'), { gist: 'trace_ask', aboutId: 'sera' });
    assert.partialDeepStrictEqual(hear('세라 씨는 어떻게 생각해요?', 'sera'), { gist: 'ask_who', aboutId: null });
    assert.partialDeepStrictEqual(hear('왜 그렇게 생각해요?', 'sera'), { gist: 'ask_why' });
    for (const text of ['복자 씨 믿어요?', '혹시 복자 씨 아니에요?', '복자 씨 편이에요?', '복자 씨를 의심하는 겁니까']) {
      assert.partialDeepStrictEqual(hear(text, 'sera'), { gist: 'ask_who', aboutId: 'bokja' }, text);
    }
  });

  it('짧은 대답은 앞에서 무엇을 물었는지로 알아듣는다', () => {
    const kitchen = { place: 'kitchen', aboutId: HUMAN_ID } as const;
    const replies: ['nudge' | 'saw' | 'suspect', string, Partial<ReturnType<typeof understand>>][] = [
      ['nudge', '복자 씨요.', { gist: 'suspect', aboutId: 'bokja' }],
      ['nudge', '음, 저는 복자 씨가 좀 걸려요.', { gist: 'suspect', aboutId: 'bokja' }],
      ['nudge', '복자 씨는 아닌 것 같아요', { gist: 'shield', aboutId: 'bokja' }],
      ['nudge', '복자 씨는 진짜 아닌 것 같아요', { gist: 'shield', aboutId: 'bokja' }],
      ['nudge', '복자 씨는 아닌 것 같고 세라 씨요', { gist: 'suspect', aboutId: 'sera' }],
      ['nudge', '세라 씨요. 복자 씨는 아닌 것 같아요', { gist: 'suspect', aboutId: 'sera' }],
      ['suspect', '저 안죽였어요', { gist: 'answer' }],
      ['suspect', '저는 마피아랑 상관없어요', { gist: 'answer' }],
      ['suspect', '저 수상한 사람 아니에요', { gist: 'answer' }],
      ['nudge', '글쎄요, 잘 모르겠어요', { gist: 'shrug' }],
      ['nudge', '비밀이에요', { gist: 'keep_secret' }],
      ['saw', '네', { gist: 'admit_seen', ...kitchen }],
      ['saw', '맞아요, 거기 있었어요.', { gist: 'admit_seen', ...kitchen }],
      ['saw', '아니에요', { gist: 'deny_seen', ...kitchen }],
      ['saw', '저 거기 간 적 없어요.', { gist: 'deny_seen', ...kitchen }],
      ['suspect', '그냥 추워서 그래요.', { gist: 'answer' }],
      ['suspect', '그러는 두칠 씨는요?', { gist: 'answer' }],
      ['suspect', '왜요?', { gist: 'ask_why' }],
      ['suspect', '저는 복자 씨가 더 수상해요', { gist: 'suspect', aboutId: 'bokja' }],
    ];
    for (const [gist, text, meaning] of replies) {
      const event = { type: 'said', playerId: HUMAN_ID, text, toId: 'duchil' } as EventOf<'said'>;
      const asked = { gist, aboutId: HUMAN_ID, place: gist === 'saw' ? 'kitchen' : null } as const;
      assert.partialDeepStrictEqual(understand(event, people, asked), meaning, `${gist}: ${text}`);
    }
    // 앞말이 없으면 넘겨짚지 않는다
    for (const text of ['복자 씨요.', '네', '그냥 추워서 그래요.']) assert.notEqual(hear(text, 'duchil').gist, 'suspect', text);
  });

  it('여럿을 견주거나 표를 모으는 말에서 누구를 짚는지 가려듣는다', () => {
    const people: [string, PlayerId][] = [
      ['저 말고 만석 씨 보세요', 'manseok'],
      ['세라 씨 말고 만석 씨가 수상해요', 'manseok'],
      ['만석 씨 의심하지 말고 하늘 씨 보세요', 'haneul'],
      ['세라 씨보다 만석 씨가 더 이상해요', 'manseok'],
      ['그럼 만석 씨로 가죠', 'manseok'],
    ];
    for (const [text, aboutId] of people) {
      for (const toId of ['sera', null]) assert.partialDeepStrictEqual(hear(text, toId), { gist: 'suspect', aboutId }, text);
    }
    for (const text of ['만석 씨 찍지 맙시다', '만석 씨 의심하지 말고 들어 보세요']) {
      assert.partialDeepStrictEqual(hear(text), { gist: 'shield', aboutId: 'manseok' }, text);
    }
  });

  it('밤에 들은 소리를 묻는 말은 본 것을 묻는 말과 같다', () => {
    for (const text of ['혹시 이상한 소리 들으신 분?', '무슨 소리 못 들었어요?', '간밤에 뭐 들은 거 없어요?']) {
      assert.equal(hear(text).gist, 'ask_saw', text);
    }
    for (const text of ['저는 아무 소리도 못 들었어요', '무슨 소리예요?']) assert.equal(hear(text).gist, 'unclear', text);
  });

  it('봤다는 사람에게 그쪽은 왜 나와 있었느냐고 되물으면 간밤에 어디 있었는지 묻는 말로 듣는다', async () => {
    for (const text of [
      '왜 나와 있었어요?',
      '그쪽은 거기 왜 있었어요?',
      '왜 안 자고 있었어요?',
      '왜 밤에 돌아다녔어요?',
      '그러는 그쪽은 거기서 뭐 했어요?',
      '저를 봤으면 그쪽도 나왔다는 거잖아요',
      '당신도 밤에 나갔잖아요',
    ]) {
      assert.partialDeepStrictEqual(hear(text, 'sera'), { gist: 'ask_where', aboutId: 'sera' }, text);
    }
    assert.partialDeepStrictEqual(hear('복자 씨는 왜 나와 있었을까요?', 'sera'), { gist: 'ask_where', aboutId: 'bokja' });
    for (const text of ['제가 왜 거기 갔겠어요?', '왜 제가 거기 있었다고 생각해요?', '그 얘기가 왜 나와요?']) {
      assert.partialDeepStrictEqual(hear(text, 'sera'), { gist: 'ask_why' }, text);
    }
  });

  it('지난 표의 까닭을 묻는 말을 알아듣는다', () => {
    for (const text of ['어제 왜 복자 씨 찍었어요?', '복자 씨는 왜 보냈어요?', '왜 복자 씨 처형에 찬성했어요?']) {
      assert.partialDeepStrictEqual(hear(text, 'sera'), { gist: 'ask_vote', aboutId: 'bokja' }, text);
    }
    assert.partialDeepStrictEqual(hear('어제 왜 반대했어요?', 'sera'), { gist: 'ask_vote' });
  });

  it('의심하는 낱말이 들어 있어도 감싸는 말이면 감싸는 말로 듣는다', () => {
    for (const text of [
      '복자 씨 마피아 아냐',
      '복자 씨가 마피아일 리 없어요',
      '복자 씨가 범인 같지는 않아요',
      '복자 씨는 수상해 보이지 않아요',
      '복자 씨는 안 수상해요',
      '복자 씨는 아닌 것 같아요',
      '범인은 복자 씨가 아니에요',
      '저는 복자 씨 의심 안 해요',
      '저는 복자 씨 안 의심해요',
      '복자 씨는 의심이 안 가요',
      '복자 씨를 의심하는 건 아니에요',
      '복자 씨가 마피아라는 말은 아니에요',
      '복자 씨는 거짓말할 사람이 아니에요',
      '복자 씨는 수상한 데가 없어요',
      '복자 씨는 사람 안 해쳤어요',
      '저는 복자 씨 의심안해요',
    ]) {
      assert.partialDeepStrictEqual(hear(text, 'sera'), { gist: 'shield', aboutId: 'bokja' }, text);
    }
    assert.partialDeepStrictEqual(hear('세라 씨는 아니에요', 'sera'), { gist: 'shield', aboutId: 'sera' });
    for (const text of [
      '복자 씨 말은 안 믿어요',
      '복자 씨 못믿어요',
      '복자 씨가 마피아고 두칠 씨는 아니에요',
      '복자 씨가 제일 수상하니까',
      '복자 씨가 마피아 아닌가 싶어요',
      '복자 씨가 거짓말한 게 아닌가 싶어요',
      '복자 씨가 범인인 게 안 봐도 뻔해요',
      '복자 씨 수상해요, 대답을 안 해요',
      '복자 씨는 마피아라서 대답을 못 해요',
      '복자 씨 거짓말이 한두 번이 아니에요',
    ]) {
      assert.partialDeepStrictEqual(hear(text, 'sera'), { gist: 'suspect', aboutId: 'bokja' }, text);
    }
    assert.notEqual(hear('저 아니에요, 복자 씨예요', 'sera').gist, 'shield');
  });

  it("'저는'으로 시작해도 남을 감싸는 말이면 그 사람 이야기로 듣는다", () => {
    for (const text of [
      '저는 만석 씨가 마피아 아닌 것 같아요',
      '저는 만석 씨가 마피아라고 생각 안 해요',
      '제가 보기엔 만석 씨는 마피아 아니에요',
      '저는 만석 씨 안 찍을래요',
      '만석 씨는 마피아 아닐 거예요',
      '만석 씨는 아닐 것 같아요',
      '만석 씨는 아녜요',
      '만석 씨가 마피아일 리가 없죠',
      '만석 씨는 마피아라기엔 너무 착해요',
      '만석 씨한테 마피아 느낌은 없어요',
      '만석 씨는 수상한 게 하나도 없는데요',
      '만석 씨 의심하고 싶지 않아요',
      '만석 씨 의심할 이유 없어요',
      '만석 씨는 사람 죽일 분은 아니에요',
      '만석 씨는 마피아는 아니죠',
    ]) {
      for (const toId of ['manseok', 'sera', null]) {
        assert.partialDeepStrictEqual(hear(text, toId), { gist: 'shield', aboutId: 'manseok' }, text);
      }
    }
    for (const text of ['만석 씨, 저는 마피아 아니에요', '저 마피아 아녜요', '저는 마피아 아닐 거예요', '저는 수상한 거 없어요']) {
      assert.partialDeepStrictEqual(hear(text, 'manseok'), { gist: 'answer', aboutId: null }, text);
    }
    for (const text of [
      '저는 만석 씨가 마피아라고 생각해요',
      '만석 씨가 마피아가 아닐 리 없어요',
      '만석 씨가 마피아예요. 안 속아요',
      '만석 씨가 마피아라고 생각해요, 안 그래요',
      '만석 씨가 마피아 아닐까 싶어요',
    ]) {
      assert.partialDeepStrictEqual(hear(text), { gist: 'suspect', aboutId: 'manseok' }, text);
    }
  });

  it('제 결백을 말하면서 남을 짚으면 짚은 말로 듣는다', () => {
    for (const text of [
      '저 마피아 아니에요. 만석 씨가 마피아예요',
      '저 안 죽였어요, 만석 씨가 범인이에요',
      '저는 마피아 아니고 만석 씨가 수상해요',
      '저 거짓말 안 했어요. 거짓말한 건 만석 씨예요',
      '저 아니에요. 만석 씨가 마피아예요',
    ]) {
      for (const toId of ['sera', 'manseok', null]) {
        assert.partialDeepStrictEqual(hear(text, toId), { gist: 'suspect', aboutId: 'manseok' }, text);
      }
    }
    for (const text of ['만석 씨가 저 의심하던데, 저 마피아 아니에요', '세라 씨, 저는 마피아 아니에요. 의심하지 마세요']) {
      assert.partialDeepStrictEqual(hear(text, 'sera'), { gist: 'answer', aboutId: null }, text);
    }
    assert.partialDeepStrictEqual(hear('세라 씨가 봤다는 건 거짓말이에요. 저 마피아 아니에요', 'bokja'), { gist: 'suspect', aboutId: 'sera' });
  });

  it('이름이 여럿이면 본 것을 전한 사람과 의심받는 사람을 가려듣는다', () => {
    const told: [string, PlayerId | null, Partial<ReturnType<typeof understand>>][] = [
      ['세라 씨 말대로 만석 씨가 수상해요', 'manseok', { gist: 'suspect', aboutId: 'manseok' }],
      ['도윤 씨는 시민 같고 만석 씨가 마피아 같아요', null, { gist: 'suspect', aboutId: 'manseok' }],
      ['세라 씨가 봤다는데 수상하네요', 'bokja', { gist: 'suspect', aboutId: 'bokja' }],
      ['세라 씨가 봤다는데 서재에서 뭐 하셨어요?', 'bokja', { gist: 'saw', aboutId: 'bokja', place: 'library' }],
      ['세라 씨가 서재에서 복자 씨 봤대요', null, { gist: 'saw', aboutId: 'bokja', place: 'library' }],
      // 전한 사람이 거짓말한다고 할 때는 그 사람이 주인공이다
      ['세라 씨가 봤다는 건 거짓말이에요', 'bokja', { gist: 'suspect', aboutId: 'sera' }],
      ['세라 씨 말 듣고 나니까 세라 씨가 더 수상해요', 'bokja', { gist: 'suspect', aboutId: 'sera' }],
      ['두칠 씨가 만석 씨 의심하는 게 수상해요', null, { gist: 'suspect', aboutId: 'duchil' }],
    ];
    for (const [text, toId, meaning] of told) assert.partialDeepStrictEqual(hear(text, toId), meaning, text);
  });

  it('경찰이라는 사람이 알린 결과가 누구의 것이고 어느 쪽인지 가려듣는다', () => {
    const results: [string, Partial<ReturnType<typeof understand>>][] = [
      ['저 경찰이에요. 만석 씨가 마피아고 은수 씨는 시민이에요', { gist: 'police_hit', aboutId: 'manseok' }],
      ['저 경찰이에요. 도윤 씨는 아니고 만석 씨가 마피아예요', { gist: 'police_hit', aboutId: 'manseok' }],
      ['저 경찰이에요. 시민 여러분, 만석 씨가 마피아입니다', { gist: 'police_hit', aboutId: 'manseok' }],
      ['저 경찰이에요. 범인은 만석 씨입니다. 도윤 씨는 아니에요', { gist: 'police_hit', aboutId: 'manseok' }],
      ['저 경찰이에요. 만석 씨는 아니에요', { gist: 'police_clear', aboutId: 'manseok' }],
      ['저 경찰이에요. 마피아는 도윤 씨가 아니라 만석 씨예요', { gist: 'police_hit', aboutId: 'manseok' }],
      ['저 경찰이에요. 만석 씨 조사했는데 아니었어요', { gist: 'police_clear', aboutId: 'manseok' }],
      ['저 경찰이에요. 만석 씨 조사해 보니 아니었어요', { gist: 'police_clear', aboutId: 'manseok' }],
      ['저 경찰이에요. 만석 씨는 시민이에요. 마피아는 아직 못 찾았어요', { gist: 'police_clear', aboutId: 'manseok' }],
      ['만석 씨가 아니라 제가 진짜 경찰이에요', { gist: 'plead_police', aboutId: null }],
      ['저 경찰이에요. 시민 여러분, 저를 믿어 주세요', { gist: 'plead_police', aboutId: null }],
    ];
    for (const [text, meaning] of results) assert.partialDeepStrictEqual(hear(text), meaning, text);
  });

  it('주어를 빼거나 되묻듯 말해도 제 이야기를 듣는 사람 이야기로 듣지 않는다', () => {
    const mine = {
      deny_seen: ['부엌에 간 적 없어요', '부엌에 안 갔다니까요', '부엌엔 가 본 적도 없어요', '세라 씨, 저는 부엌에 안 갔어요'],
      admit_seen: ['물 마시러 부엌에 갔어요', '부엌에 간 건 맞는데 까닭은 말 못 해요'],
      alibi: ['저는 안 나갔어요', '그냥 잤어요', '당연히 방에 있었죠'],
    };
    for (const [gist, texts] of Object.entries(mine)) {
      for (const text of texts) assert.partialDeepStrictEqual(hear(text, 'sera'), { gist, aboutId: HUMAN_ID }, text);
    }
    for (const text of [
      '저 마피아 아니라니까요',
      '저 아닌데요?',
      '저요? 아니에요!',
      '시민이니까요',
      '제가 마피아면 이러겠어요?',
      '저 믿으세요?',
      '저를 의심하는 겁니까',
    ]) {
      assert.partialDeepStrictEqual(hear(text, 'sera'), { gist: 'answer', aboutId: null }, text);
    }
    for (const text of ['부엌에 계셨잖아요', '부엌에 있었죠?', '부엌에 간 이유를 말해 주세요', '부엌에 있었던 거 다 알아요']) {
      assert.partialDeepStrictEqual(hear(text, 'sera'), { gist: 'saw', aboutId: 'sera' }, text);
    }
    assert.notEqual(hear('저 사람이 부엌에 있었어요', 'sera').aboutId, HUMAN_ID);
  });

  it('남의 정체가 아니라고 하면 따지는 말로, 제 정체가 아니라고 하면 털어놓는 말로 듣는다', () => {
    for (const text of ['당신 경찰 아니잖아요', '경찰 아니시잖아요', '세라 씨는 경찰이 아니에요', '경찰인 척하지 마세요', '가짜 경찰이네요']) {
      assert.partialDeepStrictEqual(hear(text, 'sera'), { gist: 'suspect', aboutId: 'sera' }, text);
    }
    for (const text of ['복자 씨는 경찰이 아니에요', '복자 씨가 경찰 행세를 하는 거예요']) {
      assert.partialDeepStrictEqual(hear(text, 'sera'), { gist: 'suspect', aboutId: 'bokja' }, text);
    }
    for (const text of ['복자 씨는 가짜 경찰이 아니에요', '복자 씨가 진짜 경찰이에요', '복자 씨가 경찰 맞아요']) {
      assert.partialDeepStrictEqual(hear(text, 'sera'), { gist: 'shield', aboutId: 'bokja' }, text);
    }
    for (const text of ['저 진짜 경찰 아니에요', '경찰 아니에요', '저 가짜 아니에요', '사칭한 거 아니에요']) {
      assert.partialDeepStrictEqual(hear(text, 'sera'), { gist: 'answer', aboutId: null }, text);
    }
  });

  it('누구를 처형하자는 말인지, 하지 말자는 말인지 가려듣는다', () => {
    for (const text of ['복자 씨한테 투표하세요', '저는 복자 씨 찍을게요']) {
      assert.partialDeepStrictEqual(hear(text, 'sera'), { gist: 'suspect', aboutId: 'bokja' }, text);
    }
    for (const text of ['복자 씨 찍지 마세요', '복자 씨 보내면 안 돼요', '복자 씨는 안 찍을 거예요', '복자 씨한테 투표하지 않을 거예요']) {
      assert.partialDeepStrictEqual(hear(text, 'sera'), { gist: 'shield', aboutId: 'bokja' }, text);
    }
    for (const text of ['저한테 투표하지 마세요', '저를 마피아로 몰지 마세요', '저 찍을 거예요?', '저를 보내면 후회할 거예요']) {
      assert.partialDeepStrictEqual(hear(text, 'sera'), { gist: 'answer', aboutId: null }, text);
    }
    for (const text of ['한 명만 꼽아 보세요', '의심 가는 사람 있어요?', '마피아가 누군지 알아요?']) {
      assert.partialDeepStrictEqual(hear(text, 'sera'), { gist: 'ask_who', aboutId: null }, text);
    }
    for (const text of [
      '이제 투표하죠',
      '세라 씨 사진 찍어 줄까요?',
      '세라 씨 크리스마스 잘 보내세요',
      '두칠 씨 일찍 일어났네요',
      '제가 누군지는 나중에 말할게요',
      '저 이상한 소리 들었어요',
    ]) {
      assert.ok(['idle', 'unclear'].includes(hear(text, 'sera').gist), text);
    }
  });

  it('저를 두고 묻는 말은 듣는 사람 이야기가 아니라 말한 사람 이야기로 듣는다', () => {
    for (const text of ['왜 저를 의심하세요?', '왜 저만 의심해요?', '저한테 왜 그래요?', '저를 부엌에서 봤다고요?']) {
      assert.partialDeepStrictEqual(hear(text, 'sera'), { gist: 'ask_why', aboutId: HUMAN_ID }, text);
    }
    for (const text of ['저를 어떻게 생각해요?', '저 어때요?']) {
      assert.partialDeepStrictEqual(hear(text, 'sera'), { gist: 'ask_who', aboutId: HUMAN_ID }, text);
    }
    for (const text of ['세라 씨는 왜 저를 의심해요?', '세라 씨, 왜 저를 의심하세요?', '세라 씨 왜 저 의심해요?']) {
      assert.partialDeepStrictEqual(hear(text, 'sera'), { gist: 'ask_why', aboutId: HUMAN_ID }, text);
    }
    for (const text of ['세라 씨는 왜 저를 찍었어요?', '저 왜 찍었어요?']) {
      assert.partialDeepStrictEqual(hear(text, 'sera'), { gist: 'ask_vote', aboutId: HUMAN_ID }, text);
    }
    assert.partialDeepStrictEqual(hear('왜 저 사람을 의심해요?', 'sera'), { gist: 'ask_why', aboutId: 'sera' });
    assert.partialDeepStrictEqual(hear('저를 의심할 이유가 없잖아요', 'sera'), { gist: 'answer', aboutId: null });
    assert.partialDeepStrictEqual(hear('저는 모르겠는데 어떻게 생각해요?', 'sera'), { gist: 'ask_who', aboutId: null });
    for (const text of ['잘못 보셨어요', '제가 뭘 했다고 그래요?', '저를 의심하시네요', '저만 이상하게 보시네요', '제가 죽인 게 아니에요']) {
      assert.partialDeepStrictEqual(hear(text, 'sera'), { gist: 'answer', aboutId: null }, text);
    }
    assert.partialDeepStrictEqual(hear('세라 씨가 죽인 게 아니에요', 'sera'), { gist: 'shield', aboutId: 'sera' });
  });

  it('거짓말 대목을 이름으로 알려 주지 않고, 거짓말할 때 새는 버릇만 표시한다', () => {
    const script = SCRIPTS.sera!;
    assert.equal(hear(script.speak.answer_lie[0]!.text, null, 'sera').gist, 'answer');
    const [target, other] = people.filter((one) => one.id !== 'sera');
    for (const move of Object.keys(SPEAK_MOVES) as SpeakMove[]) {
      for (const line of script.speak[move]) {
        const text = fillLine(line.text, script, { target: target!, other: other!, place: 'attic' });
        const { gist, tell } = hear(text, null, 'sera');
        assert.doesNotMatch(gist, /_(lie|fake|mine|more)/, text);
        assert.equal(tell, SPEAK_MOVES[move].lie, text);
      }
    }
  });

  it("이름을 비운 사람을 '나'라고 부르지 않고, 부르는 말을 들으면 그 사람 이야기인 줄 안다", () => {
    const seats = newGame({ humanName: '', ai: 6 }).players;
    const nameless = seats.find((one) => one.id === HUMAN_ID)!;
    for (const { id } of seats.filter((one) => one !== nameless)) {
      const script = SCRIPTS[id]!;
      for (const line of script.speak.suspect.filter((one) => one.text.includes('{target'))) {
        const text = fillLine(line.text, script, { target: nameless });
        assert.ok(text.includes(script.stranger), text);
        const heard = understand({ type: 'said', playerId: id, text, toId: null } as EventOf<'said'>, seats);
        assert.partialDeepStrictEqual(heard, { gist: 'suspect', aboutId: HUMAN_ID }, text);
      }
    }
  });
});
