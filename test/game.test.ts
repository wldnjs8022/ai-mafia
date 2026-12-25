import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { secretCard } from '../src/content/index.ts';
import {
  applyAnswers,
  canInterject,
  cleanText,
  createGame,
  interject,
  pendingRequests,
  skipEpilogue,
  skipToVote,
} from '../src/core/game.ts';
import { given } from '../src/core/narrate.ts';
import { chance, seedToNumber } from '../src/core/rng.ts';
import { canConfess, living, onTheBrink, talkLimit } from '../src/core/rules.ts';
import { stillQuiet, turnsToday } from '../src/core/speaker.ts';
import { HUMAN_ID, type Answer, type GameState, type PlayerId, type Request } from '../src/core/types.ts';
import { advanceTo, castIds, eventsOf, idOf, newGame, plainAnswer, randomChooser, say, step, type Choose } from './helpers.ts';

/** 말할 때마다 카드를 뒤집으려 든다 */
const confessing = (request: Request): Answer | undefined =>
  request.kind === 'speak' || request.kind === 'defend'
    ? { kind: request.kind, playerId: request.playerId, utterance: say('사실은…', { confess: true }) }
    : undefined;

/** 모두가 한 사람을 지목하고 찬성한다 */
function executeToday(state: GameState, targetId: PlayerId): GameState {
  const ganged = advanceTo(skipToVote(state), 'defense', (request) =>
    request.kind === 'nominate' && request.playerId !== targetId
      ? { kind: 'nominate', playerId: request.playerId, targetId, line: '' }
      : undefined,
  );
  const judged = step(ganged);
  return step(judged, (request) =>
    request.kind === 'judge' ? { kind: 'judge', playerId: request.playerId, guilty: true, line: '' } : undefined,
  );
}

function killTonight(state: GameState, targetId: PlayerId, protectId?: PlayerId): GameState {
  const day = state.day;
  while (state.day === day && state.winner === null) {
    state = step(state, (request) => {
      if (request.kind === 'kill') return { kind: 'kill', playerId: request.playerId, targetId, text: '' };
      if (request.kind === 'protect' && protectId)
        return { kind: 'protect', playerId: request.playerId, targetId: protectId };
      return undefined;
    });
  }
  return state;
}

describe('게임 시작', () => {
  it('인원에 맞게 역할을 나눈다', () => {
    const count = (state: GameState) =>
      ['mafia', 'police', 'doctor', 'citizen'].map((role) => state.players.filter((one) => one.role === role).length);
    assert.deepEqual(count(newGame({ ai: 5 })), [1, 0, 1, 3]);
    assert.deepEqual(count(newGame({ ai: 6 })), [2, 1, 1, 2]);
    assert.deepEqual(count(newGame({ ai: 6, humanName: '지원' })), [2, 1, 1, 3]);
  });

  it('비밀 카드는 겹치지 않고, 남이 얽힌 카드에는 다른 사람이 정해진다', () => {
    for (let i = 0; i < 200; i += 1) {
      const state = newGame({ seed: `secrets-${i}`, humanName: '지원' });
      assert.equal(new Set(state.players.map((one) => one.secret.cardId)).size, state.players.length);
      for (const { id, secret } of state.players) {
        assert.equal(secret.otherId !== null, secretCard(secret.cardId).needsOther);
        assert.notEqual(secret.otherId, id);
      }
    }
  });

  it('같은 씨앗이면 같은 게임이고, 다른 씨앗이면 다르다', () => {
    assert.deepEqual(newGame({ seed: 'a' }), newGame({ seed: 'a' }));
    assert.notDeepEqual(newGame({ seed: 'a' }).players, newGame({ seed: 'b' }).players);
  });

  it('마피아에게만 동료를 알려 준다', () => {
    const state = newGame({ humanName: '지원' });
    const mafia = [idOf(state, 'mafia', 0), idOf(state, 'mafia', 1)];
    for (const event of eventsOf(state, 'dealt')) {
      assert.deepEqual(event.to, [event.playerId]);
      assert.deepEqual(event.partnerIds, mafia.includes(event.playerId) ? mafia.filter((id) => id !== event.playerId) : []);
    }
  });

  it('사람은 원하는 역할로 시작할 수 있다', () => {
    for (const humanRole of ['mafia', 'police', 'doctor', 'citizen'] as const) {
      const state = newGame({ humanName: '지원', humanRole });
      assert.equal(state.players.find((one) => one.id === HUMAN_ID)?.role, humanRole);
    }
  });

  it("등장인물과 이름이 같은 사람은 '손님'을 붙여 부른다", () => {
    const nameFor = (humanName: string) => newGame({ humanName }).players.find((one) => one.id === HUMAN_ID)!.name;
    assert.equal(nameFor('한도윤'), '손님 한도윤');
    assert.equal(nameFor('도윤'), '손님 도윤', '등장인물은 성을 빼고도 부른다');
    assert.equal(nameFor('지원'), '지원');
  });

  it('인원이 맞지 않거나 같은 사람이 두 번 앉으면 시작하지 않는다', () => {
    assert.throws(() => newGame({ ai: 4 }));
    assert.throws(() => createGame({ seed: 'x', cast: Array(6).fill(castIds[0]), humanName: null, talk: 'normal' }));
    assert.throws(() => createGame({ seed: 'x', cast: ['nobody', ...castIds.slice(0, 5)], humanName: null, talk: 'normal' }));
  });
});

describe('토론', () => {
  it('둘이 계속 서로 말을 걸어도 그날 모두 한 번은 말한다', () => {
    for (let i = 0; i < 200; i += 1) {
      const start = newGame({ seed: `duel-${i}`, talk: 'short', humanName: i % 2 ? '지원' : null });
      const [first, second] = [start.talk.cue!.playerId, start.players.find((one) => one.id !== start.talk.cue!.playerId)!.id];
      const end = advanceTo(start, 'nomination', (request) =>
        request.kind === 'speak'
          ? {
              kind: 'speak',
              playerId: request.playerId,
              utterance: say('너지?', { toId: request.playerId === first ? second : first }),
            }
          : undefined,
      );
      const spoke = new Set(eventsOf(end, 'said').map((line) => line.playerId));
      for (const player of end.players) assert.ok(player.human || spoke.has(player.id), `${player.id} ${i}`);
      assert.ok(end.talk.said <= start.talk.limit + 2, `${end.talk.said}번`);
    }
  });

  it('정해진 만큼 말하면 투표로 넘어가고, 그날 모두 한 번은 말한다', () => {
    for (let i = 0; i < 100; i += 1) {
      const start = newGame({ seed: `talk-${i}` });
      const end = advanceTo(start, 'nomination');
      const lines = eventsOf(end, 'said');
      assert.equal(lines.length, talkLimit(6, 'normal'));
      assert.equal(new Set(lines.map((line) => line.playerId)).size, 6);
    }
  });

  it('같은 사람이 연달아 말하지 않는다', () => {
    const lines = eventsOf(advanceTo(newGame({ talk: 'long' }), 'nomination'), 'said');
    lines.slice(1).forEach((line, index) => assert.notEqual(line.playerId, lines[index]?.playerId));
  });

  it('사람에게 말을 걸면 사람 차례가 된다', () => {
    const state = step(newGame({ humanName: '지원' }), (request) =>
      request.kind === 'speak'
        ? { kind: 'speak', playerId: request.playerId, utterance: say('지원 님은요?', { toId: HUMAN_ID }) }
        : undefined,
    );
    assert.equal(state.talk.cue?.playerId, HUMAN_ID);
    assert.equal(state.talk.cue?.why, 'reply');
    const silent = step(state, (request) =>
      request.playerId === HUMAN_ID && request.kind === 'speak'
        ? { kind: 'speak', playerId: HUMAN_ID, utterance: say('') }
        : undefined,
    );
    assert.equal(silent.log.at(-1)?.type, 'silent');
  });

  it('사람이 이름을 불러 말을 걸면 그 사람이 바로 대답한다', () => {
    for (let i = 0; i < 300; i += 1) {
      let state = newGame({ seed: `called-${i}`, humanName: '지원', talk: 'short' });
      for (let turn = 0; turn < i % 8 && state.phase === 'discussion'; turn += 1) state = step(state);
      const called = state.players.filter((one) => !one.human)[i % 5]!.id;
      state = interject(state, HUMAN_ID, say('어디 있었어요?', { toId: called }));
      assert.deepEqual(state.talk.cue, { playerId: called, why: 'reply', fromId: HUMAN_ID });
      // 대답을 듣고 또 물어도 마찬가지다. 토론이 거기서 끝나지도 않는다
      state = step(state, (request) =>
        request.kind === 'speak' ? { kind: 'speak', playerId: called, utterance: say('방이요.', { toId: HUMAN_ID }) } : undefined,
      );
      if (state.talk.cue?.playerId !== HUMAN_ID) continue;
      state = step(state, (request) =>
        request.kind === 'speak' ? { kind: 'speak', playerId: HUMAN_ID, utterance: say('정말요?', { toId: called }) } : undefined,
      );
      assert.equal(state.talk.cue?.playerId, called, `${i}`);
    }
  });

  it('아무도 사람에게 말을 걸지 않으면 사람 차례는 오지 않는다', () => {
    let state = newGame({ humanName: '지원' });
    while (state.phase === 'discussion') {
      assert.notEqual(state.talk.cue?.playerId, HUMAN_ID);
      state = step(state);
    }
  });

  it('질문을 받고 대답하지 못한 사람에게 차례가 더 자주 돌아온다', () => {
    let answered = 0;
    let rest = 0;
    for (let i = 0; i < 2000; i += 1) {
      let state = newGame({ seed: `awaited-${i}`, talk: 'long' });
      const asker = state.talk.cue!.playerId;
      const asked = state.players.find((one) => one.id !== asker)!.id;
      state = step(state, () => ({ kind: 'speak', playerId: asker, utterance: say('어디 있었어?', { toId: asked }) }));
      if (state.talk.cue!.playerId === asked) continue; // 바로 대답한 판은 볼 것이 없다
      state = step(state);
      if (state.talk.cue!.playerId === asked) answered += 1;
      else rest += 1;
    }
    // 우대하지 않으면 다섯에 한 번꼴이다
    assert.ok(answered / (answered + rest) > 0.33, `${answered}/${answered + rest}`);
  });

  it('끼어든 만큼 토론이 길어진다', () => {
    const state = newGame({ humanName: '지원' });
    assert.ok(canInterject(state, HUMAN_ID));
    const next = interject(state, HUMAN_ID, say('잠깐만요', { toId: castIds[0]! }));
    assert.equal(next.talk.limit, state.talk.limit + 1);
    assert.equal(next.talk.said, state.talk.said + 1);
    assert.equal(state.log.length + 1, next.log.length);
    const night = advanceTo(state, 'night');
    assert.ok(!canInterject(night, HUMAN_ID));
    assert.throws(() => interject(night, HUMAN_ID, say('늦었다')));
  });

  it('표를 열기 전까지는 한마디 더 할 수 있고, 말을 건 상대는 대답할 틈을 얻는다', () => {
    const state = advanceTo(newGame({ humanName: '지원' }), 'nomination');
    const question = interject(state, HUMAN_ID, say('두칠 씨는요?', { toId: 'duchil' }));
    assert.equal(question.phase, 'discussion');
    assert.equal(question.talk.cue?.playerId, 'duchil');
    assert.equal(step(question).phase, 'nomination');
  });

  it('사람이 모두에게 한 말은 언제든 등장인물 한 사람이 받는다. 조용한 사람을 먼저 세우는 규칙은 그대로다', () => {
    for (let i = 0; i < 300; i += 1) {
      let state = newGame({ seed: `everyone-${i}`, humanName: '지원', talk: 'short' });
      for (let turn = 0; turn < i % 12 && state.phase === 'discussion'; turn += 1) state = step(state);
      state = interject(state, HUMAN_ID, say('다들 어디 있었어요'));
      const { playerId, ...cue } = state.talk.cue!;
      assert.equal(state.phase, 'discussion');
      assert.deepEqual(cue, { why: 'reply', fromId: HUMAN_ID });
      assert.notEqual(playerId, HUMAN_ID);
      const quiet = stillQuiet(state).map((one) => one.id);
      if (quiet.length > 0 && quiet.length >= state.talk.limit - state.talk.said) assert.ok(quiet.includes(playerId), `${i}`);
    }
  });

  it('모두에게 한 말에 이름이 나온 사람이 있으면 그 사람이 받는다. 꼭 들어야 할 사람이 남아 있으면 그쪽이 먼저다', () => {
    let answered = 0;
    for (let i = 0; i < 300; i += 1) {
      let state = newGame({ seed: `named-${i}`, humanName: '지원' });
      for (let turn = 0; turn < i % 9 && state.phase === 'discussion'; turn += 1) state = step(state);
      const others = living(state).filter((player) => !player.human);
      const target = others[i % others.length]!;
      state = interject(state, HUMAN_ID, say(`저는 ${given(target.name)} 씨가 수상해요`));
      const quiet = stillQuiet(state).map((one) => one.id);
      const mustHear = quiet.length > 0 && quiet.length >= state.talk.limit - state.talk.said;
      assert.deepEqual([state.talk.cue?.why, state.talk.cue?.fromId], ['reply', HUMAN_ID]);
      if (mustHear && !quiet.includes(target.id)) {
        assert.ok(quiet.includes(state.talk.cue!.playerId));
        continue;
      }
      assert.equal(state.talk.cue?.playerId, target.id, `${i}`);
      answered += 1;
    }
    assert.ok(answered > 250, `${answered}`);
  });

  it('토론의 마지막 말을 사람이 모두에게 해도 한 사람이 받고 나서 투표한다', () => {
    let closed = 0;
    for (let i = 0; i < 200; i += 1) {
      let state = newGame({ seed: `closing-${i}`, humanName: '지원', talk: 'short' });
      while (state.phase === 'discussion') {
        const last = state.talk.cue?.playerId === HUMAN_ID && state.talk.limit - state.talk.said === 1;
        state = step(state, (request) =>
          request.kind !== 'speak'
            ? undefined
            : {
                kind: 'speak',
                playerId: request.playerId,
                utterance: request.playerId === HUMAN_ID ? say('저는 방에 있었어요') : say('어디 있었어요?', { toId: HUMAN_ID }),
              },
        );
        if (!last) continue;
        closed += 1;
        assert.deepEqual([state.phase, state.talk.cue?.why, state.talk.cue?.fromId], ['discussion', 'reply', HUMAN_ID]);
        assert.equal(step(state).phase, 'nomination');
      }
      assert.notEqual(turnsToday(state).at(-1)?.playerId, HUMAN_ID);
    }
    assert.ok(closed > 30, `${closed}`);
  });

  it('투표 중에 모두에게 한 말은 한 사람이 받고, 되물어도 거기서 다시 투표한다. 또 말하면 또 받는다', () => {
    for (let i = 0; i < 100; i += 1) {
      let state = advanceTo(newGame({ seed: `late-${i}`, humanName: '지원' }), 'nomination');
      for (let again = 0; again < 3; again += 1) {
        state = interject(state, HUMAN_ID, say('아무도 대답 안 해 줘요?'));
        assert.deepEqual([state.phase, state.talk.cue?.why, state.talk.cue?.fromId], ['discussion', 'reply', HUMAN_ID]);
        state = step(state, ({ kind, playerId }) =>
          kind === 'speak' ? { kind, playerId, utterance: say('왜요?', { toId: again ? HUMAN_ID : 'duchil' }) } : undefined,
        );
        assert.equal(state.phase, 'nomination');
      }
    }
  });

  it('투표로 넘긴 뒤에 한마디 보태면 받는 사람과 아직 말하지 못한 사람까지만 더 듣고 투표한다', () => {
    let state = newGame({ humanName: '지원', talk: 'long' });
    const heardAfter = () => {
      let rest = interject(skipToVote(state), HUMAN_ID, say('저는 아닙니다'));
      const { said, cue } = rest.talk;
      assert.deepEqual([cue?.why, cue?.fromId], ['reply', HUMAN_ID]);
      while (rest.phase === 'discussion') rest = step(rest);
      return rest.talk.said - said;
    };
    for (let quiet = stillQuiet(state).length; quiet > 0; quiet = stillQuiet(state).length) {
      assert.equal(heardAfter(), quiet);
      state = step(state);
    }
    assert.equal(heardAfter(), 1);
  });

  it('투표 중에 사람이 말없이 카드를 뒤집어도 한 사람은 반응한다. 대답은 아니다', () => {
    for (let i = 0; i < 100; i += 1) {
      const start = newGame({ seed: `card-${i}`, humanName: '지원' });
      const spoken = advanceTo(start, 'nomination');
      for (const [voting, why] of [[spoken, 'turn'], [skipToVote(start), 'quiet']] as const) {
        const state = interject(voting, HUMAN_ID, say('', { confess: true }));
        assert.equal(state.log.at(-1)?.type, 'confessed');
        assert.deepEqual([state.phase, state.talk.cue?.why, state.talk.cue?.fromId], ['discussion', why, null]);
        assert.notEqual(state.talk.cue?.playerId, HUMAN_ID);
      }
      assert.equal(step(interject(spoken, HUMAN_ID, say('', { confess: true }))).phase, 'nomination');
      // 말과 함께 뒤집었으면 그 말을 받는다
      const told = interject(spoken, HUMAN_ID, say('이래서 나갔어요', { confess: true }));
      assert.deepEqual([told.talk.cue?.why, told.talk.cue?.fromId], ['reply', HUMAN_ID]);
    }
  });

  it('사람이 모른 척한 것에는 아무도 대꾸하지 않는다', () => {
    let closed = 0;
    for (let i = 0; i < 200; i += 1) {
      let state = newGame({ seed: `shrug-${i}`, humanName: '지원', talk: 'short' });
      while (state.phase === 'discussion') {
        const last = state.talk.cue?.playerId === HUMAN_ID && state.talk.limit - state.talk.said === 1;
        state = step(state, ({ kind, playerId }) =>
          kind === 'speak' ? { kind, playerId, utterance: say(playerId === HUMAN_ID ? '' : '어디 있었어요?', { toId: HUMAN_ID }) } : undefined,
        );
        if (turnsToday(state).at(-1)?.type === 'silent') assert.notEqual(state.talk.cue?.why, 'reply');
        if (!last) continue;
        closed += 1;
        assert.equal(state.phase, 'nomination');
      }
    }
    assert.ok(closed > 30, `${closed}`);
  });

  it('토론을 닫는 말이 누군가에게 건 말이면 그 대답까지 듣고 투표한다', () => {
    let closed = 0;
    for (let i = 0; i < 200; i += 1) {
      const asking = (request: Request, state: GameState): Answer | undefined => {
        if (request.kind !== 'speak') return undefined;
        const others = living(state).filter((one) => one.id !== request.playerId);
        return { kind: 'speak', playerId: request.playerId, utterance: say('어때?', { toId: others[i % others.length]!.id }) };
      };
      let state = newGame({ seed: `last-${i}`, talk: 'normal' });
      let before = state;
      while (state.phase === 'discussion') {
        before = state;
        state = step(state, asking);
      }
      const said = eventsOf(state, 'said');
      const [asked, answer] = [said.at(-2)!, said.at(-1)!];
      if (before.talk.cue?.why === 'reply') {
        closed += 1;
        assert.equal(answer.playerId, asked.toId);
      }
      assert.ok(state.talk.said <= talkLimit(6, 'normal') + 1, '대답이 또 물음이어도 거기서 끝난다');
    }
    assert.ok(closed > 180, `${closed}`);
  });

  it('마지막 날 등장인물 둘이 서로만 불러도 대답 하나만 더 듣고 투표한다', () => {
    const quarrel = (request: Request, state: GameState): Answer | undefined => {
      const { playerId } = request;
      if (request.kind === 'kill') {
        return { kind: 'kill', playerId, targetId: request.options.find((id) => id !== HUMAN_ID)!, text: '' };
      }
      if (request.kind !== 'speak' || playerId === HUMAN_ID) return undefined;
      const other = living(state).find((one) => !one.human && one.id !== playerId)!;
      return { kind: 'speak', playerId, utterance: say('너지?', { toId: other.id }) };
    };
    for (let i = 0; i < 20; i += 1) {
      let state = newGame({ seed: `quarrel-${i}`, ai: 4, humanName: '지원', humanRole: 'citizen', talk: 'short' });
      while (living(state).length > 3 || state.phase !== 'discussion') state = step(state, quarrel);
      while (state.phase === 'discussion' && state.talk.said < 30) state = step(state, quarrel);
      assert.equal(state.talk.said, talkLimit(3, 'short') + 1, `${i}`);
    }
  });

  it('이제부터 아무도 누구를 부르지 않고 사람도 말하지 않으면 남은 수만큼만 말하고 투표한다', () => {
    const shrug = ({ kind, playerId }: Request): Answer | undefined =>
      kind === 'speak' && playerId === HUMAN_ID ? { kind, playerId, utterance: say('') } : undefined;
    for (let i = 0; i < 40; i += 1) {
      const options = { seed: `left-${i}`, ai: 4 + (i % 3), humanName: '지원', talk: i % 2 ? 'short' : 'normal' } as const;
      const choose = randomChooser(options.seed);
      for (let state = newGame(options); state.phase !== 'over'; state = step(state, choose)) {
        if (state.phase !== 'discussion') continue;
        let rest = state;
        for (let left = state.talk.limit - state.talk.said; left > 0; left -= 1) rest = step(rest, shrug);
        assert.equal(rest.phase, 'nomination', `${i}: ${JSON.stringify(state.talk)}`);
        assert.equal(rest.talk.said, state.talk.limit, `${i}: ${JSON.stringify(state.talk)}`);
      }
    }
  });

  it('사람이 아무 때나 모두에게 말하고 카드를 뒤집어도 하루하루가 끝난다', () => {
    let chatter = 0;
    for (let i = 0; i < 200; i += 1) {
      const talk = (['short', 'normal', 'long'] as const)[i % 3]!;
      const choose = randomChooser(`chatter-${i}`);
      const rng = { rng: seedToNumber(`chatter:${i}`) };
      let state = newGame({ seed: `chatter-${i}`, ai: 4 + (i % 3), humanName: '지원', talk });
      for (let taken = 0; state.phase !== 'over'; taken += 1) {
        assert.ok(taken < 1000, `${i}: 판이 끝나지 않는다`);
        if (canInterject(state, HUMAN_ID) && chance(rng, 0.25)) {
          state = interject(state, HUMAN_ID, say(chance(rng, 0.8) ? '다들 어때요' : '', { confess: chance(rng, 0.3) }));
          chatter += 1;
        } else if (state.phase === 'discussion' && chance(rng, 0.05)) {
          state = skipToVote(state);
        } else {
          state = step(state, choose);
        }
        if (state.phase !== 'discussion') continue;
        // 사람이 입을 열 때마다 그 말과 그 말을 받는 말만큼만 늘어난다. 끝에 대답이 한둘 더 붙을 수 있다
        const mine = turnsToday(state).filter((turn) => turn.playerId === HUMAN_ID).length;
        const planned = talkLimit(living(state).length, talk);
        assert.ok(state.talk.limit <= planned + 2 * mine + 2, `${i}: ${JSON.stringify(state.talk)} 사람이 말한 횟수 ${mine}`);
      }
    }
    assert.ok(chatter > 1000, `${chatter}`);
  });

  it('둘이서만 셋을 주고받으면 다음은 다른 사람이 말한다', () => {
    for (let i = 0; i < 400; i += 1) {
      let state = newGame({ seed: `volley-${i}`, talk: 'long' });
      const first = state.talk.cue!.playerId;
      const second = state.players.find((one) => one.id !== first)!.id;
      const line = (playerId: PlayerId, toId: PlayerId) => {
        state = { ...state, talk: { ...state.talk, cue: { playerId, why: 'turn', fromId: null } } };
        state = step(state, () => ({ kind: 'speak', playerId, utterance: say('뭐?', { toId }) }));
      };
      line(first, second);
      line(second, first);
      line(first, second);
      assert.ok(![first, second].includes(state.talk.cue!.playerId), `${i}: ${state.talk.cue!.playerId}`);
    }
  });

  it('말없이 카드만 뒤집어도 대답한 것으로 친다', () => {
    const asked = step(newGame({ humanName: '지원' }), (request) =>
      request.kind === 'speak'
        ? { kind: 'speak', playerId: request.playerId, utterance: say('지원 님은요?', { toId: HUMAN_ID }) }
        : undefined,
    );
    const flipped = step(asked, () => ({ kind: 'speak', playerId: HUMAN_ID, utterance: say('', { confess: true }) }));
    assert.equal(flipped.log.at(-1)?.type, 'confessed');
    assert.notEqual(flipped.talk.cue?.playerId, HUMAN_ID);
    assert.equal(turnsToday(flipped).length, flipped.talk.said);
  });

  it('비밀 카드는 토론에서 하루 한 장만 뒤집히고, 진짜 카드가 모두에게 보인다', () => {
    let state = newGame();
    while (state.phase === 'discussion') state = step(state, confessing);
    const confessions = eventsOf(state, 'confessed');
    assert.equal(confessions.length, 1);
    const [first] = confessions;
    assert.equal(first?.to, 'all');
    assert.deepEqual(first?.secret, state.players.find((one) => one.id === first?.playerId)?.secret);
    // 다음 날에는 다른 사람이 또 한 장 뒤집을 수 있다
    state = advanceTo(state, 'discussion');
    while (state.phase === 'discussion') state = step(state, confessing);
    assert.equal(eventsOf(state, 'confessed').length, 2);
  });

  it('지목된 사람은 그날 누가 이미 뒤집었어도 마지막 변론에서 뒤집을 수 있다', () => {
    let state = newGame();
    while (state.phase === 'discussion') state = step(state, confessing);
    const opened = eventsOf(state, 'confessed')[0]!.playerId;
    const nominee = state.players.find((one) => one.id !== opened)!.id;
    state = advanceTo(state, 'defense', (request) =>
      request.kind === 'nominate' && request.playerId !== nominee
        ? { kind: 'nominate', playerId: request.playerId, targetId: nominee, line: '' }
        : undefined,
    );
    assert.ok(canConfess(state, nominee));
    assert.ok(!canConfess(state, opened));
    state = step(state, confessing);
    const last = eventsOf(state, 'confessed').at(-1);
    assert.deepEqual([last?.playerId, last?.kind], [nominee, 'defense']);
  });

  it('죽은 사람이나 자기 자신에게 건 말은 모두에게 한 말로 친다', () => {
    const state = step(newGame(), (request) =>
      request.kind === 'speak'
        ? { kind: 'speak', playerId: request.playerId, utterance: say('…', { toId: request.playerId }) }
        : undefined,
    );
    assert.equal(eventsOf(state, 'said')[0]?.toId, null);
  });
});

describe('투표와 처형', () => {
  it('처형된 사람에게 이튿날 건 말은 모두에게 한 말로 치고, 끝난 뒤의 소감에서는 그대로 둔다', () => {
    const condemn = (targetId: PlayerId | undefined): Choose => (request) => {
      if (request.kind === 'judge') return { kind: 'judge', playerId: request.playerId, guilty: true, line: '' };
      if (request.kind !== 'nominate' || !targetId || request.playerId === targetId) return undefined;
      return { kind: 'nominate', playerId: request.playerId, targetId, line: '' };
    };
    const start = newGame({ seed: 'gone' });
    const gone = idOf(start, 'citizen');
    let state = advanceTo(advanceTo(start, 'night', condemn(gone)), 'discussion');
    const calls = (kind: 'speak' | 'epilogue'): Choose => (request) =>
      request.kind === kind && request.playerId !== gone
        ? { kind, playerId: request.playerId, utterance: say('잘 가요.', { toId: gone }) }
        : undefined;
    state = step(state, calls('speak'));
    assert.equal(eventsOf(state, 'said').at(-1)?.toId, null);
    while (state.phase !== 'epilogue') {
      state = step(state, condemn(state.players.find((one) => one.alive && one.role === 'mafia')?.id));
    }
    const before = eventsOf(state, 'said').length;
    state = step(state, calls('epilogue'));
    assert.ok(eventsOf(state, 'said').slice(before).some((event) => event.toId === gone));
  });

  const vote = (state: GameState, votes: Record<PlayerId, PlayerId | null>) =>
    step(skipToVote(state), (request) =>
      request.kind === 'nominate'
        ? { kind: 'nominate', playerId: request.playerId, targetId: votes[request.playerId] ?? null, line: '' }
        : undefined,
    );
  const [a, b, c, d] = castIds as [string, string, string, string];

  it('한 표로는 지목되지 않는다', () => {
    assert.equal(vote(newGame(), { [a]: b }).phase, 'night');
  });

  it('동점이면 아무도 지목되지 않는다', () => {
    const state = vote(newGame(), { [a]: b, [c]: b, [b]: a, [d]: a });
    assert.equal(state.phase, 'night');
    assert.deepEqual(eventsOf(state, 'nominated')[0]?.tiedIds.toSorted(), [a, b].toSorted());
  });

  it('가장 많이 받은 사람이 변론한다', () => {
    const state = vote(newGame(), { [a]: b, [c]: b, [b]: a });
    assert.equal(state.phase, 'defense');
    assert.deepEqual(pendingRequests(state), [{ kind: 'defend', playerId: b }]);
  });

  it('자기 자신이나 없는 사람을 고르면 기권이다', () => {
    const state = vote(newGame(), { [a]: a, [b]: 'ghost' });
    assert.ok(eventsOf(state, 'nominated')[0]?.ballots.every((ballot) => ballot.targetId === null));
  });

  it('찬성이 반대보다 많아야 처형한다', () => {
    const start = step(vote(newGame({ humanName: '지원' }), { [a]: b, [c]: b }));
    const judge = (yes: number) =>
      applyAnswers(
        start,
        pendingRequests(start).map((request, index) => ({
          kind: 'judge',
          playerId: request.playerId,
          guilty: index < yes,
          line: '',
        })),
      );
    assert.equal(pendingRequests(start).length, 6);
    assert.equal(eventsOf(judge(3), 'judged')[0]?.executed, false);
    assert.equal(eventsOf(judge(4), 'judged')[0]?.executed, true);
  });

  it('죽으면 정체와 비밀이 드러난다', () => {
    const state = newGame();
    const citizen = idOf(state, 'citizen');
    const dead = eventsOf(executeToday(state, citizen), 'died')[0];
    assert.equal(dead?.role, 'citizen');
    assert.equal(dead?.to, 'all');
    assert.deepEqual(dead?.secret, state.players.find((one) => one.id === citizen)?.secret);
  });
});

/** 첫날 밤부터 사람이 죽는 일곱 명 판 */
const seven = () => newGame({ humanName: '지원' });

describe('밤', () => {
  it('마피아가 고를 수 있는 사람에 동료는 없다', () => {
    const state = advanceTo(newGame(), 'night');
    const mafia = state.players.filter((one) => one.role === 'mafia').map((one) => one.id);
    assert.equal(mafia.length, 2);
    const kills = pendingRequests(state).filter((one) => one.kind === 'kill');
    assert.ok(kills.length > 0);
    for (const { options } of kills) assert.ok(options.length > 0 && !options.some((id) => mafia.includes(id)));
  });

  it('둘이면 나중에 말한 마피아가 정하고, 사람이 마피아면 사람이 정한다', () => {
    for (let i = 0; i < 40; i += 1) {
      let state = advanceTo(newGame({ seed: `night-${i}`, humanName: '지원', humanRole: 'mafia' }), 'night');
      const first = pendingRequests(state).find((request) => request.kind === 'kill');
      assert.ok(first?.kind === 'kill' && !first.final && first.playerId !== HUMAN_ID);
      state = step(state, (request) =>
        request.kind === 'kill'
          ? { kind: 'kill', playerId: request.playerId, targetId: request.options[0]!, text: '저 사람' }
          : undefined,
      );
      const second = pendingRequests(state);
      assert.equal(second.length, 1);
      assert.ok(second[0]?.kind === 'kill' && second[0].final && second[0].playerId === HUMAN_ID);
      const target = second[0].options[1]!;
      const morning = step(state, (request) =>
        request.kind === 'kill' ? { kind: 'kill', playerId: HUMAN_ID, targetId: target, text: '' } : undefined,
      );
      assert.equal(eventsOf(morning, 'morning')[0]?.attackedId, target);
    }
  });

  it('의사가 지키면 아무도 죽지 않는다', () => {
    const state = advanceTo(seven(), 'night');
    const target = idOf(state, 'citizen');
    const morning = killTonight(state, target, target);
    assert.equal(living(morning).length, 7);
    const { victimId, attackedId, locked } = eventsOf(morning, 'morning')[0]!;
    assert.deepEqual({ victimId, attackedId, locked }, { victimId: null, attackedId: target, locked: false });
  });

  it('자기를 지킨 의사는 그 일로는 방을 나서지 않는다', () => {
    for (let i = 0; i < 60; i += 1) {
      const state = newGame({ seed: `own-door-${i}`, ai: 5 });
      const doctor = idOf(state, 'doctor');
      const [mine, others] = [doctor, idOf(state, 'citizen', 1)].map((protectId) => {
        const morning = killTonight(advanceTo(state, 'night'), idOf(state, 'citizen'), protectId);
        return eventsOf(morning, 'walked').filter((event) => event.why === 'protect').length;
      });
      assert.deepEqual([mine, others], [0, 1]);
    }
  });

  it('의사는 같은 사람을 이틀 연달아 지키지 못한다', () => {
    let state = advanceTo(seven(), 'night');
    const doctor = idOf(state, 'doctor');
    state = advanceTo(killTonight(state, doctor, doctor), 'night');
    const request = pendingRequests(state).find((one) => one.kind === 'protect');
    assert.ok(request?.kind === 'protect' && !request.options.includes(doctor));
    state = advanceTo(killTonight(state, idOf(state, 'citizen'), idOf(state, 'citizen')), 'night');
    const later = pendingRequests(state).find((one) => one.kind === 'protect');
    assert.ok(later?.kind === 'protect' && later.options.includes(doctor));
  });

  it('경찰은 산 사람 가운데 아직 모르는 사람만 조사하고, 결과는 혼자 안다', () => {
    let state = advanceTo(seven(), 'night');
    const police = idOf(state, 'police');
    const citizen = idOf(state, 'citizen');
    const mafia = idOf(state, 'mafia');
    const before = eventsOf(state, 'checked').length;
    state = killTonight(
      step(state, (request) =>
        request.kind === 'check'
          ? { kind: 'check', playerId: police, targetId: mafia }
          : request.kind === 'protect'
            ? { kind: 'protect', playerId: request.playerId, targetId: police }
            : undefined,
      ),
      citizen,
    );
    const checked = eventsOf(state, 'checked').slice(before);
    assert.equal(checked.length, 1);
    assert.deepEqual(checked[0]?.to, [police]);
    assert.equal(checked[0]?.mafia, true);
    const next = pendingRequests(advanceTo(state, 'night')).find((one) => one.kind === 'check');
    assert.ok(next?.kind === 'check' && !next.options.includes(mafia) && !next.options.includes(citizen));
  });

  it('그 밤에 죽은 경찰은 결과를 남기지 못한다', () => {
    const state = advanceTo(seven(), 'night');
    const morning = killTonight(state, idOf(state, 'police'), idOf(state, 'doctor'));
    assert.equal(living(morning).length, 6);
    assert.equal(eventsOf(morning, 'checked').length, 0);
  });

  it('고를 수 없는 사람을 골라도 고를 수 있는 사람으로 바뀐다', () => {
    const state = advanceTo(newGame(), 'night');
    const next = step(state, (request) =>
      'options' in request && request.kind !== 'nominate'
        ? request.kind === 'kill'
          ? { kind: 'kill', playerId: request.playerId, targetId: request.playerId, text: '' }
          : { kind: request.kind, playerId: request.playerId, targetId: 'ghost' }
        : undefined,
    );
    for (const event of eventsOf(next, 'whisper')) {
      assert.notEqual(next.players.find((one) => one.id === event.targetId)?.role, 'mafia');
    }
    for (const event of eventsOf(next, 'moved')) assert.notEqual(event.targetId, 'ghost');
  });
});

describe('목격과 흔적', () => {
  it('목격자는 살아 있는 남이고, 마피아끼리는 서로를 목격하지 않는다', () => {
    let sightings = 0;
    for (let i = 0; i < 600; i += 1) {
      let state = newGame({ seed: `sight-${i}`, humanName: i % 2 ? '지원' : null });
      const choose = randomChooser(`sight-${i}`);
      while (state.phase !== 'over') {
        const before = state.log.length;
        state = step(state, choose);
        const alive = new Set(living(state).map((one) => one.id));
        for (const event of state.log.slice(before)) {
          if (event.type !== 'sighting') continue;
          sightings += 1;
          const role = (id: PlayerId) => state.players.find((one) => one.id === id)?.role;
          assert.notEqual(event.witnessId, event.seenId);
          assert.deepEqual(event.to, [event.witnessId]);
          assert.ok(!(role(event.witnessId) === 'mafia' && role(event.seenId) === 'mafia'));
          assert.ok(alive.has(event.witnessId) && alive.has(event.seenId));
        }
      }
    }
    assert.ok(sightings > 500);
  });

  it('밤에 나간 사람은 자기가 어디 있었는지 혼자 알고, 목격담은 그것과 맞는다', () => {
    let matched = 0;
    for (let i = 0; i < 300; i += 1) {
      const state = newGame({ seed: `walk-${i}`, humanName: '지원' });
      const walks = eventsOf(state, 'walked');
      for (const walk of walks) assert.deepEqual(walk.to, [walk.playerId]);
      for (const trace of eventsOf(state, 'trace')) {
        const left = walks.filter((walk) => walk.leftTrace);
        assert.deepEqual(left.map((walk) => [walk.playerId, walk.place]), [[trace.leftById, trace.place]]);
      }
      for (const sighting of eventsOf(state, 'sighting')) {
        assert.ok(
          walks.some(
            (one) =>
              one.playerId === sighting.seenId && one.place === sighting.place && one.why === sighting.why,
          ),
        );
        matched += 1;
      }
    }
    assert.ok(matched > 250);
  });

  it('한 사람의 흔적은 한 판에 한 번만 나오고, 혼자 본 것은 흔적보다 먼저 알려 준다', () => {
    let traces = 0;
    let both = 0;
    for (let i = 0; i < 300; i += 1) {
      const start = newGame({ seed: `once-${i}`, humanName: i % 2 ? '지원' : null });
      const state = advanceTo(start, 'over', randomChooser(`once-${i}`));
      const left = eventsOf(state, 'trace');
      assert.equal(new Set(left.map((trace) => trace.leftById)).size, left.length, `${i}`);
      traces += left.length;
      for (const trace of left) {
        const seen = eventsOf(state, 'sighting').find((one) => one.day === trace.day);
        if (!seen) continue;
        assert.ok(seen.seq < trace.seq, `${i}`);
        both += 1;
      }
    }
    assert.ok(traces > 400 && both > 300, `${traces} ${both}`);
  });

  it('카드를 뒤집은 사람은 비밀 때문에 돌아다니지 않고, 일 때문이라면 2층 복도에서만 보인다', () => {
    let walks = 0;
    for (let i = 0; i < 300; i += 1) {
      let state = newGame({ seed: `open-${i}` });
      while (state.phase === 'discussion') state = step(state, confessing);
      const opened = eventsOf(state, 'confessed')[0]!.playerId;
      const before = state.log.length;
      state = advanceTo(state, 'night');
      state = killTonight(state, idOf(state, 'citizen'));
      for (const event of state.log.slice(before)) {
        if (event.type === 'trace') assert.notEqual(event.leftById, opened);
        if (event.type !== 'walked' || event.playerId !== opened) continue;
        assert.notEqual(event.why, 'secret');
        assert.equal(event.place, 'corridor');
        walks += 1;
      }
    }
    assert.ok(walks > 50);
  });

  /** 해치러 나온 마피아가 어디서 보이는지 센다 */
  const routes = (games: GameState[]) => {
    const tally = { own: 0, corridor: 0, elsewhere: 0 };
    for (const state of games) {
      const walk = eventsOf(state, 'walked').findLast((one) => one.why === 'kill')!;
      const own = secretCard(state.players.find((one) => one.id === walk.playerId)!.secret.cardId).place;
      tally[walk.place === own ? 'own' : walk.place === 'corridor' ? 'corridor' : 'elsewhere'] += 1;
    }
    return tally;
  };

  it('마피아는 자기 비밀 장소나 2층 복도에서도 자주 눈에 띈다', () => {
    const mornings = Array.from({ length: 600 }, (_, i) => {
      const night = advanceTo(newGame({ seed: `route-${i}`, ai: 5 }), 'night');
      return killTonight(night, idOf(night, 'citizen'));
    });
    const tally = routes(mornings);
    for (const count of Object.values(tally)) assert.ok(count > 140 && count < 260, JSON.stringify(tally));
  });

  it('주인이 죽은 밤의 마피아는 제 비밀 장소가 아니면 2층 복도에서 보이지 않는다. 경찰도 의사도 일하지 않은 밤이라 둘러댈 말이 없다', () => {
    const tally = routes(Array.from({ length: 900 }, (_, i) => newGame({ seed: `first-route-${i}` })));
    assert.equal(tally.corridor, 0);
    assert.ok(tally.elsewhere > 230 && tally.elsewhere < 370, JSON.stringify(tally));
  });

  it('마피아도 자기 비밀 때문에 흔적을 남길 수 있다', () => {
    let byMafia = 0;
    for (let i = 0; i < 300; i += 1) {
      const state = newGame({ seed: `mafia-trace-${i}` });
      const [trace] = eventsOf(state, 'trace');
      if (state.players.find((one) => one.id === trace?.leftById)?.role === 'mafia') byMafia += 1;
    }
    assert.ok(byMafia > 30);
  });
});

describe('잠긴 첫날 밤과 막다른 아침', () => {
  it('여섯이면 첫날 밤에 아무도 죽지 않는다. 의사는 쉬고 마피아는 열쇠를 훔친다', () => {
    for (let i = 0; i < 40; i += 1) {
      const night = advanceTo(newGame({ seed: `locked-${i}`, ai: 5, humanName: '지원' }), 'night');
      assert.equal(eventsOf(night, 'nightfall')[0]?.locked, true);
      assert.ok(pendingRequests(night).every((request) => request.kind !== 'protect'));
      const morning = killTonight(night, idOf(night, 'citizen'));
      const { victimId, locked, ...rest } = eventsOf(morning, 'morning')[0]!;
      assert.deepEqual([victimId, locked, 'attackedId' in rest], [null, true, false]);
      assert.equal(living(morning).length, living(night).length);
      const errands = eventsOf(morning, 'walked').filter((walk) => walk.why === 'kill' || walk.why === 'steal');
      assert.deepEqual(errands.map((walk) => [walk.day, walk.why]), [[1, 'kill'], [2, 'steal']]);
    }
  });

  it('이튿날 밤부터는 문을 잠가도 죽고, 의사도 움직인다', () => {
    const first = advanceTo(newGame({ ai: 6 }), 'night');
    const second = advanceTo(killTonight(first, idOf(first, 'citizen')), 'night');
    assert.equal(eventsOf(second, 'nightfall')[1]?.locked, false);
    assert.ok(pendingRequests(second).some((request) => request.kind === 'protect'));
    const target = idOf(second, 'citizen');
    const morning = killTonight(second, target, idOf(second, 'doctor'));
    assert.equal(eventsOf(morning, 'morning')[1]?.victimId, target);
  });

  it('다섯이나 일곱이면 첫날 밤부터 죽는다', () => {
    for (const start of [newGame({ ai: 5 }), seven()]) {
      const night = advanceTo(start, 'night');
      assert.equal(eventsOf(night, 'nightfall')[0]?.locked, false);
      const target = idOf(night, 'citizen');
      const morning = killTonight(night, target, idOf(night, 'doctor'));
      assert.equal(eventsOf(morning, 'morning')[0]?.victimId, target);
    }
  });

  it('오늘 놓치면 질 수 있는 아침에는 모두에게 알린다', () => {
    let state = newGame({ ai: 6, humanName: '지원' });
    assert.equal(eventsOf(state, 'brink').length, 0);
    state = killTonight(advanceTo(state, 'night'), idOf(state, 'citizen'), idOf(state, 'police'));
    state = executeToday(state, idOf(state, 'citizen', 1));
    assert.ok(!onTheBrink(newGame({ ai: 6, humanName: '지원' })));
    assert.equal(state.winner, null);
    assert.ok(onTheBrink(state));
    const morning = killTonight(state, idOf(state, 'doctor'), idOf(state, 'doctor'));
    assert.equal(morning.winner, null);
    assert.equal(eventsOf(morning, 'brink').length, 1);
    assert.equal(eventsOf(morning, 'brink')[0]?.to, 'all');
  });

  it('사람 이름이 등장인물과 같으면 구별해서 부른다', () => {
    const names = newGame({ humanName: '오복자' }).players.map((one) => one.name);
    assert.equal(new Set(names).size, names.length);
  });
});

describe('승패', () => {
  it('마피아가 모두 사라지면 시민이 이긴다', () => {
    let state = newGame({ ai: 5 });
    state = executeToday(state, idOf(state, 'mafia'));
    assert.equal(state.winner, 'town');
    assert.equal(state.phase, 'epilogue');
  });

  it('마피아 수가 나머지와 같아지면 마피아가 이긴다', () => {
    let state = newGame({ ai: 6 });
    state = executeToday(state, idOf(state, 'citizen'));
    // 첫날 밤은 모두 문을 잠갔으니 하루를 더 버틴다
    state = killTonight(state, idOf(state, 'police'));
    assert.equal(state.winner, null);
    state = killTonight(advanceTo(state, 'night'), idOf(state, 'police'), idOf(state, 'doctor'));
    assert.equal(state.winner, 'mafia');
  });

  it('끝나면 AI들이 한마디씩 남기고, 건너뛸 수도 있다', () => {
    let state = newGame({ ai: 5, humanName: '지원' });
    state = executeToday(state, idOf(state, 'mafia'));
    state = state.winner ? state : executeToday(advanceTo(state, 'discussion'), idOf(state, 'mafia', 1));
    assert.equal(state.phase, 'epilogue');
    assert.equal(pendingRequests(state).length, 5);
    assert.ok(pendingRequests(state).every((request) => request.playerId !== HUMAN_ID));
    assert.equal(step(state).phase, 'over');
    assert.equal(skipEpilogue(state).phase, 'over');
    assert.deepEqual(pendingRequests(step(state)), []);
  });
});

describe('아무렇게나 둬도', () => {
  it('늘 끝나고, 기록은 어긋나지 않는다', () => {
    const days: number[] = [];
    for (let i = 0; i < 1500; i += 1) {
      const ai = i % 3 === 0 ? 5 : 6;
      let state = newGame({ seed: `fuzz-${i}`, ai, humanName: i % 2 ? '지원' : null });
      const choose = randomChooser(`fuzz-${i}`);
      let steps = 0;
      const strict = i % 15 === 0;
      while (state.phase !== 'over') {
        const frozen = strict ? JSON.stringify(state) : '';
        const next = step(state, choose);
        if (strict) {
          assert.equal(JSON.stringify(state), frozen, '받은 상태를 고치면 안 된다');
          assert.deepEqual(next.log.slice(0, state.log.length), state.log, '지난 기록이 바뀌면 안 된다');
        }
        state = next;
        steps += 1;
        assert.ok(steps < 600, `끝나지 않는다: fuzz-${i}`);
      }
      state.log.forEach((event, index) => assert.equal(event.seq, index));
      assert.ok(state.winner);
      days.push(state.day);
    }
    assert.ok(Math.max(...days) <= 12, `가장 긴 게임이 ${Math.max(...days)}일`);
  });

  it('중간에 저장했다가 이어도 같은 게임이다', () => {
    const choose = () => randomChooser('resume');
    const straight = advanceTo(newGame({ seed: 'resume' }), 'over', choose());
    let state = newGame({ seed: 'resume' });
    const chooser = choose();
    while (state.phase !== 'over') state = JSON.parse(JSON.stringify(step(state, chooser)));
    assert.deepEqual(state, straight);
  });
});

describe('들어온 글', () => {
  it('줄바꿈과 보이지 않는 글자를 걷어 내고 길이를 자른다', () => {
    assert.equal(cleanText('  안녕\n\n하세요\u200b \u202e 여러분 ', 50), '안녕 하세요 여러분');
    assert.equal(cleanText('가'.repeat(300), 10), `${'가'.repeat(9)}…`);
    assert.equal([...cleanText('😀'.repeat(300), 10)].length, 10);
  });

  it('답이 모자라거나 남의 답이 섞이면 받지 않는다', () => {
    const state = skipToVote(newGame());
    const answers = pendingRequests(state).map(plainAnswer);
    assert.throws(() => applyAnswers(state, answers.slice(1)));
    assert.throws(() => applyAnswers(state, [...answers.slice(1), answers[1]!]));
  });
});
