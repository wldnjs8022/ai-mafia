import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { applyAnswers } from '../src/core/game.ts';
import { GameRunner, type RunnerPorts } from '../src/core/runner.ts';
import { HUMAN_ID, type Answer, type GameEvent, type GameState, type Request } from '../src/core/types.ts';
import { LlmError } from '../src/llm/llm.ts';
import type { Mind } from '../src/minds/mind.ts';
import { advanceTo, eventsOf, newGame, plainAnswer, randomChooser, say } from './helpers.ts';

const tick = () => new Promise<void>((resolve) => setImmediate(resolve));

function randomMind(seed: string): Mind {
  const choose = randomChooser(seed);
  return {
    async decide(request, view) {
      // 테스트용 선택기는 사람 목록만 본다
      return choose(request, view as unknown as GameState) ?? plainAnswer(request);
    },
  };
}

function setUp(state: GameState, overrides: Partial<RunnerPorts> = {}) {
  const shown: GameEvent[] = [];
  const mind = randomMind(state.config.seed);
  const ports: RunnerPorts = {
    mindOf: () => mind,
    standIn: { decide: async (request) => plainAnswer(request) },
    present: async (events) => {
      shown.push(...events);
      if (shown.length > 2000) throw new Error('판이 끝나지 않는다');
    },
    whenFree: async () => {},
    askHuman: async (request) => plainAnswer(request),
    onTrouble: async () => {
      throw new Error('부르면 안 된다');
    },
    onChange: () => {},
    ...overrides,
  };
  return { runner: new GameRunner(state, ports), shown };
}

/** 부를 때마다 멈춰 있다가 풀어 주면 답하는 머리 */
function heldMind() {
  const calls: { request: Request; signal: AbortSignal; release: (answer?: Answer) => void }[] = [];
  const mind: Mind = {
    decide: (request, _view, signal) =>
      new Promise((resolve, reject) => {
        signal.addEventListener('abort', () => reject(signal.reason));
        calls.push({ request, signal, release: (answer) => resolve(answer ?? plainAnswer(request)) });
      }),
  };
  return { mind, calls };
}

describe('진행', () => {
  it('끝까지 굴리고, 사건을 빠짐없이 차례대로 한 번씩만 보여 준다', async () => {
    for (let i = 0; i < 30; i += 1) {
      const { runner, shown } = setUp(newGame({ seed: `run-${i}`, humanName: i % 2 ? '지원' : null }));
      await runner.run();
      assert.equal(runner.state.phase, 'over');
      assert.deepEqual(shown, runner.state.log);
    }
  });

  it('이어 하면 본 것은 다시 보여 주지 않는다', async () => {
    const half = Promise.withResolvers<GameState>();
    let turns = 0;
    const { runner } = setUp(newGame({ seed: 'again' }), {
      onChange: (state) => {
        turns += 1;
        if (turns === 40) half.resolve(structuredClone(state));
      },
    });
    void runner.run();
    const saved = await half.promise;
    runner.stop();
    const resumed = setUp(saved);
    await resumed.runner.run(saved.log.length);
    assert.equal(resumed.shown[0]?.seq, saved.log.length);
    assert.equal(resumed.runner.state.phase, 'over');
  });

  it('장면을 보여 주는 동안 다음 답을 미리 받지만, 보여 주기가 끝나야 적용한다', async () => {
    const { mind, calls } = heldMind();
    const curtain = Promise.withResolvers<void>();
    const { runner } = setUp(newGame(), { mindOf: () => mind, present: () => curtain.promise });
    void runner.run();
    await tick();
    assert.equal(calls.length, 1);
    calls[0]!.release();
    await tick();
    assert.equal(eventsOf(runner.state, 'said').length, 0);
    curtain.resolve();
    await tick();
    assert.equal(eventsOf(runner.state, 'said').length, 1);
    runner.stop();
  });

  it('사람이 글을 쓰는 동안에는 다음 말이 끼어들지 않는다', async () => {
    const free = Promise.withResolvers<void>();
    const { runner } = setUp(newGame({ humanName: '지원' }), { whenFree: () => free.promise });
    void runner.run();
    await tick();
    assert.equal(eventsOf(runner.state, 'said').length, 0);
    runner.interject(HUMAN_ID, say('제가 먼저 말할게요'));
    await tick();
    assert.equal(eventsOf(runner.state, 'said')[0]?.playerId, HUMAN_ID);
    runner.stop();
  });

  it('사람 혼자 답하는 차례에는 멈춰 두었어도 그 답을 바로 따른다', async () => {
    const start = newGame({ humanName: '지원' });
    const { playerId } = start.talk.cue!;
    const asked = applyAnswers(start, [{ kind: 'speak', playerId, utterance: say('지원 님?', { toId: HUMAN_ID }) }]);
    const { runner } = setUp(asked, { whenFree: () => new Promise(() => {}) });
    void runner.run();
    await tick();
    assert.deepEqual(
      eventsOf(runner.state, 'said').map((event) => event.playerId),
      [playerId, HUMAN_ID],
    );
    runner.stop();
  });

  it('끼어들면 생각하던 AI를 멈추고 사람 말을 먼저 넣는다', async () => {
    const { mind, calls } = heldMind();
    const { runner } = setUp(newGame({ humanName: '지원' }), { mindOf: () => mind });
    void runner.run();
    await tick();
    runner.interject(HUMAN_ID, say('잠깐만요'));
    await tick();
    assert.ok(calls[0]!.signal.aborted);
    assert.equal(calls.length, 2);
    assert.deepEqual(
      eventsOf(runner.state, 'said').map((event) => event.text),
      ['잠깐만요'],
    );
    runner.stop();
  });

  it('장면을 보여 주는 중에 끼어들어도 생각하던 AI를 그 자리에서 멈춘다', async () => {
    const { mind, calls } = heldMind();
    const curtain = Promise.withResolvers<void>();
    const { runner } = setUp(newGame({ humanName: '지원' }), { mindOf: () => mind, present: () => curtain.promise });
    void runner.run();
    await tick();
    runner.interject(HUMAN_ID, say('잠깐만요'));
    assert.ok(calls[0]!.signal.aborted);
    assert.equal(eventsOf(runner.state, 'said').length, 0, '말은 장면이 끝난 뒤에 넣는다');
    curtain.resolve();
    await tick();
    assert.equal(eventsOf(runner.state, 'said')[0]?.text, '잠깐만요');
    runner.stop();
  });

  it('장면을 보는 동안 지시가 밀리면 한꺼번에 따르고, 그사이에는 누구에게도 헛되이 묻지 않는다', async () => {
    const { mind, calls } = heldMind();
    const curtain = Promise.withResolvers<void>();
    const { runner } = setUp(newGame({ humanName: '지원' }), {
      mindOf: () => mind,
      present: () => curtain.promise,
      askHuman: async () => assert.fail('투표를 시작했다가 거뒀다'),
    });
    void runner.run();
    await tick();
    runner.skipToVote();
    runner.interject(HUMAN_ID, say('잠깐만요'));
    curtain.resolve();
    await tick();
    assert.equal(eventsOf(runner.state, 'said')[0]?.text, '잠깐만요');
    assert.deepEqual(
      calls.map(({ request }) => request.kind),
      ['speak', 'speak'],
    );
    runner.stop();
  });

  it('밀린 지시를 알려 주고, 투표로 넘어가기를 무르면 버린 답을 다시 받아 토론을 잇는다', async () => {
    const { mind, calls } = heldMind();
    const curtain = Promise.withResolvers<void>();
    const { runner } = setUp(newGame({ humanName: '지원' }), { mindOf: () => mind, present: () => curtain.promise });
    void runner.run();
    await tick();
    const words = say('잠깐만요');
    runner.skipToVote();
    runner.interject(HUMAN_ID, words);
    assert.deepEqual(runner.waiting, { says: [words], vote: true });
    runner.keepTalking();
    assert.deepEqual(runner.waiting, { says: [words], vote: false });
    curtain.resolve();
    await tick();
    assert.deepEqual(runner.waiting, { says: [], vote: false });
    assert.equal(eventsOf(runner.state, 'said')[0]?.text, '잠깐만요');
    runner.stop();

    const alone = setUp(newGame(), { mindOf: () => mind, present: () => tick() });
    void alone.runner.run();
    alone.runner.skipToVote();
    alone.runner.keepTalking();
    calls.length = 0;
    await tick();
    await tick();
    assert.equal(alone.runner.state.phase, 'discussion');
    calls.at(-1)!.release();
    await tick();
    assert.equal(eventsOf(alone.runner.state, 'said').length, 1);
    alone.runner.stop();
  });

  it('투표로 넘기면 남은 토론을 접는다', async () => {
    const { mind, calls } = heldMind();
    const { runner } = setUp(newGame({ humanName: '지원' }), { mindOf: () => mind });
    void runner.run();
    await tick();
    runner.skipToVote();
    await tick();
    assert.equal(runner.state.phase, 'nomination');
    assert.equal(calls.slice(1).filter((call) => call.request.kind === 'nominate').length, 6);
    runner.stop();
  });

  it('사람에게는 앞 장면이 끝난 뒤에 묻고, 지시가 바뀌면 묻기를 거둔다', async () => {
    const asked: { request: Request; signal: AbortSignal }[] = [];
    let curtain = Promise.withResolvers<void>();
    const { runner } = setUp(newGame({ humanName: '지원' }), {
      mindOf: () => ({
        decide: async (request) =>
          request.kind === 'speak'
            ? { kind: 'speak', playerId: request.playerId, utterance: say('지원 님?', { toId: HUMAN_ID }) }
            : plainAnswer(request),
      }),
      present: () => curtain.promise,
      askHuman: (request, signal) => {
        asked.push({ request, signal });
        return new Promise(() => {});
      },
    });
    void runner.run();
    curtain.resolve();
    curtain = Promise.withResolvers<void>();
    await tick();
    assert.equal(runner.state.talk.cue?.playerId, HUMAN_ID);
    assert.equal(asked.length, 0);
    curtain.resolve();
    await tick();
    assert.equal(asked.length, 1);
    runner.skipToVote();
    await tick();
    assert.ok(asked[0]!.signal.aborted);
    assert.equal(runner.state.phase, 'nomination');
    runner.stop();
  });

  it('멈추면 더 묻지도 보여 주지도 않는다', async () => {
    const { mind, calls } = heldMind();
    const { runner, shown } = setUp(newGame(), { mindOf: () => mind });
    const running = runner.run();
    await tick();
    runner.stop();
    await running;
    assert.ok(calls[0]!.signal.aborted);
    const count = shown.length;
    await tick();
    assert.equal(shown.length, count);
  });
});

describe('AI가 답하지 못할 때', () => {
  it('답이 어긋나거나 거절하면 그 차례만 대본이 대신한다', async () => {
    for (const code of ['refused', 'bad_reply'] as const) {
      let failed = 0;
      const good = randomMind('one-bad');
      const { runner } = setUp(newGame({ seed: 'one-bad' }), {
        mindOf: () => ({
          decide: async (request, view, signal) => {
            if (failed === 0) {
              failed += 1;
              throw new LlmError(code, '이상한 답');
            }
            return good.decide(request, view, signal);
          },
        }),
      });
      await runner.run();
      const lines = eventsOf(runner.state, 'said');
      assert.equal(lines.filter((line) => line.standIn).length, 1);
      assert.ok(lines[0]?.standIn);
    }
  });

  it('한도에 걸리면 한 번만 묻고, 다시 하면 그대로 잇는다', async () => {
    let broken = true;
    let asked = 0;
    const good = randomMind('limit');
    const { runner } = setUp(newGame({ seed: 'limit' }), {
      mindOf: () => ({
        decide: async (request, view, signal) => {
          if (request.kind === 'nominate' && broken) throw new LlmError('limited', '한도');
          return good.decide(request, view, signal);
        },
      }),
      onTrouble: async (error) => {
        asked += 1;
        assert.ok(error instanceof LlmError && error.code === 'limited');
        await tick();
        broken = false;
        return 'retry';
      },
    });
    await runner.run();
    assert.equal(asked, 1);
    assert.ok(eventsOf(runner.state, 'said').every((line) => !line.standIn));
    assert.equal(runner.state.phase, 'over');
  });

  it('대본으로 잇기로 하면 다시 묻지 않고 끝까지 간다', async () => {
    let calls = 0;
    let asked = 0;
    const { runner } = setUp(newGame({ seed: 'script' }), {
      mindOf: () => ({
        decide: async () => {
          calls += 1;
          throw new LlmError('not_ready', '로그인 필요');
        },
      }),
      onTrouble: async () => {
        asked += 1;
        return 'script';
      },
    });
    await runner.run();
    assert.equal(calls, 1);
    assert.equal(asked, 1);
    assert.equal(runner.state.phase, 'over');
    assert.ok(eventsOf(runner.state, 'said').every((line) => line.standIn));
  });

  it('여럿이 시차를 두고 실패해도 대본으로 잇기로 한 뒤에는 다시 묻지 않는다', async () => {
    const fails: (() => void)[] = [];
    let asked = 0;
    const { runner } = setUp(advanceTo(newGame({ seed: 'late' }), 'nomination'), {
      mindOf: () => ({
        decide: () => new Promise((_, reject) => fails.push(() => reject(new LlmError('limited', '한도')))),
      }),
      onTrouble: async () => {
        asked += 1;
        return 'script';
      },
    });
    const running = runner.run();
    await tick();
    assert.equal(fails.length, 6);
    for (const fail of fails) {
      fail();
      await tick();
    }
    await running;
    assert.equal(asked, 1);
    assert.equal(runner.state.phase, 'over');
  });
});
