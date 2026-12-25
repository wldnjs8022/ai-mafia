import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it, mock } from 'node:test';
import { applyAnswers, pendingRequests } from '../src/core/game.ts';
import { HUMAN_ID, type Answer, type GameEvent, type GameState, type Request } from '../src/core/types.ts';
import { LlmError } from '../src/llm/llm.ts';
import type { Mind } from '../src/minds/mind.ts';
import { nightCall } from '../src/web/night/tonight.ts';
import { dwell, perBallot } from '../src/web/pace.ts';
import { Session, type SessionOptions, type Snapshot } from '../src/web/session.ts';
import { advanceTo, eventsOf, idOf, newGame, plainAnswer, randomChooser, say } from './helpers.ts';

const plain: Mind = { decide: async (request) => plainAnswer(request) };
const never: Mind = { decide: () => new Promise(() => {}) };

/** 밀려 있는 약속을 모두 흘려보낸다. setImmediate는 흉내 내지 않은 진짜다 */
const settle = async () => {
  for (let i = 0; i < 6; i += 1) await new Promise((resolve) => setImmediate(resolve));
};

/** 시간을 조금씩 흘린다 */
const pass = async (ms: number, step = 200) => {
  for (let left = ms; left > 0; left -= step) {
    mock.timers.tick(Math.min(step, left));
    await settle();
  }
};

function open(state: GameState, options: Partial<SessionOptions> = {}): { session: Session; seen: Snapshot[] } {
  const session = new Session({
    state,
    seen: state.log.length,
    seeAll: false,
    speed: 'normal',
    scripted: false,
    mindOf: () => plain,
    standIn: plain,
    ...options,
  });
  const seen: Snapshot[] = [];
  session.subscribe(() => seen.push(session.snapshot()));
  return { session, seen };
}

const until = async (session: Session, done: (snap: Snapshot) => boolean, limit = 4000) => {
  for (let i = 0; i < limit; i += 1) {
    if (done(session.snapshot())) return session.snapshot();
    await pass(500, 500);
  }
  throw new Error('기다리던 장면이 오지 않았다');
};

describe('Session', () => {
  beforeEach(() => mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_700_000_000_000 }));
  afterEach(() => mock.timers.reset());

  it('아직 무대에 올리지 않은 일은 어디에도 드러나지 않는다', async () => {
    const choose = randomChooser('session');
    const mind: Mind = {
      decide: async (request) => choose(request, session.state) as Answer,
    };
    const { session, seen } = open(newGame({ seed: 'session' }), { seen: 0, mindOf: () => mind, standIn: mind });
    void session.start();
    await until(session, (snap) => snap.over);

    let shown = -1;
    let hidden = 0;
    for (const { view, now, phase, scene } of seen) {
      assert.equal(view.phase, phase);
      assert.equal(view.talk.cue, null, '다음에 누가 말할지');
      if (scene === 'night') assert.equal(view.talk.limit, view.talk.said, '내일 할 말의 수로 누가 죽었는지 짐작할 수 있다');
      const last = view.log.at(-1)?.seq ?? -1;
      assert.ok(last >= shown, '보여 준 것이 되돌아갔다');
      shown = last;
      if (now) assert.ok(now.seq <= last);
      const unmasked = new Set(view.log.filter((event) => event.type === 'died').map((event) => event.playerId));
      const found = new Set(view.log.flatMap((event) => (event.type === 'morning' ? [event.victimId] : [])));
      for (const player of view.players) {
        assert.equal(player.alive, !unmasked.has(player.id) && !found.has(player.id));
        if (!unmasked.has(player.id) && !view.winner) {
          assert.equal(player.role, null);
          assert.equal(player.secret === null, !player.confessed);
          hidden += 1;
        }
      }
      assert.equal(view.winner !== null, view.log.some((event) => event.type === 'ended'));
    }
    assert.ok(hidden > 100);
    assert.equal(session.snapshot().scene, 'result');
  });

  it('표는 한 장씩 뒤집힌다', async () => {
    const state = advanceTo(newGame(), 'nomination');
    const target = state.players[0]!.id;
    const mind: Mind = {
      decide: async (request) =>
        request.kind === 'nominate' && request.playerId !== target
          ? { kind: 'nominate', playerId: request.playerId, targetId: target, line: '너다' }
          : plainAnswer(request),
    };
    const { session, seen } = open(state, { mindOf: () => mind });
    void session.start();
    await until(session, (snap) => snap.scene === 'night');
    // 지목된 사람은 찬반에 끼지 않는다
    for (const [type, votes] of [['nominated', 6], ['judged', 5]] as const) {
      const shown = seen.filter((snap) => snap.now?.type === type);
      assert.deepEqual([...new Set(shown.map((snap) => snap.revealed))], [0, 1, 2, 3, 4, 5, 6].slice(0, votes + 1), type);
      const counted = shown.filter((snap) => !snap.counting);
      assert.ok(counted.length > 0 && counted.every((snap) => snap.revealed === votes), '다 연 뒤에야 결과를 적는다');
      assert.ok(shown.some((snap) => snap.counting && snap.revealed === votes), '마지막 표도 읽을 틈을 준다');
    }
    assert.ok(seen.every((snap) => !snap.counting || snap.now?.type === 'nominated' || snap.now?.type === 'judged'));
    session.stop();
  });

  it('내게 말을 걸면 앞 장면이 끝난 뒤에 묻고, 말하면 대답이 된다', async () => {
    let state = newGame({ humanName: '지원' });
    const first = state.talk.cue!.playerId;
    state = applyAnswers(state, [
      { kind: 'speak', playerId: first, utterance: say('지원 씨는 어제 어디 계셨어요?', { toId: HUMAN_ID }) },
    ]);
    assert.equal(state.talk.cue?.playerId, HUMAN_ID);
    const { session } = open(state, { seen: state.log.length - 1, mindOf: () => never });
    void session.start();
    await settle();
    assert.equal(session.snapshot().ask, null, '아직 그 말을 읽는 중이다');
    await pass(9000);
    const { ask, canSpeak } = session.snapshot();
    assert.equal(ask?.kind, 'speak');
    assert.ok(canSpeak);
    session.say('방에 있었어요');
    await settle();
    const mine = eventsOf(session.state, 'said').at(-1)!;
    assert.equal(mine.playerId, HUMAN_ID);
    assert.equal(mine.toId, first, '물어본 사람에게 하는 대답이 된다');
    assert.equal(session.state.talk.limit, state.talk.limit, '끼어든 말로 치면 토론이 한마디 길어진다');
    assert.equal(session.snapshot().ask, null);
    session.stop();
  });

  it('차례가 아니어도 끼어들 수 있고, 이름을 부르면 그 사람에게 한 말이 된다', async () => {
    const state = newGame({ humanName: '지원' });
    const { session } = open(state, { mindOf: () => never });
    void session.start();
    await settle();
    assert.equal(session.snapshot().thinking.length, 1);
    assert.ok(session.snapshot().canSpeak);
    session.say('두칠 씨, 아까부터 창밖만 보시네요');
    await settle();
    const mine = eventsOf(session.state, 'said').at(-1)!;
    assert.deepEqual([mine.playerId, mine.toId], [HUMAN_ID, 'duchil']);
    session.stop();
  });

  it('모두에게라고 고르면 이름을 불러도 짐작하지 않는다', async () => {
    let state = newGame({ humanName: '지원' });
    const first = state.talk.cue!.playerId;
    state = applyAnswers(state, [
      { kind: 'speak', playerId: first, utterance: say('지원 씨는 어제 어디 계셨어요?', { toId: HUMAN_ID }) },
    ]);
    const { session } = open(state, { mindOf: () => never });
    void session.start();
    await settle();
    assert.equal(session.snapshot().ask?.kind, 'speak');
    session.say('두칠 씨도 그렇고 다들 어디 있었어요?', { toId: null });
    await settle();
    assert.equal(eventsOf(session.state, 'said').at(-1)!.toId, null);
    session.stop();
  });

  it('글을 쓰는 동안에는 다음 말이 밀고 들어오지 않는다', async () => {
    const { session } = open(newGame({ humanName: '지원' }));
    session.setTyping(true);
    void session.start();
    await pass(20000, 2000);
    assert.equal(eventsOf(session.state, 'said').length, 0);
    assert.ok(session.snapshot().holding);
    session.setTyping(false);
    await settle();
    assert.equal(eventsOf(session.state, 'said').length, 1);
    session.stop();
  });

  it('글을 쓰거나 수첩을 펼쳐 둔 동안에는 보고 있던 장면도 그대로 머문다', async () => {
    for (const hold of ['setTyping', 'setHidden'] as const) {
      const { session } = open(newGame({ humanName: '지원' }), { seen: 0, mindOf: () => never });
      void session.start();
      await pass(1000);
      session[hold](true);
      await pass(60_000, 5000);
      assert.equal(session.snapshot().now?.type, 'opening', hold);
      assert.equal(session.snapshot().holding, hold === 'setTyping');
      session[hold](false);
      await pass(8000);
      assert.notEqual(session.snapshot().now?.type, 'opening');
      session.stop();
    }
  });

  it('막이 닫혀 있는 동안에는 시계도 다음 키도 멈추고, 걷힌 뒤에 제 시간만큼 보여 준다', async () => {
    const { session } = open(newGame({ humanName: '지원' }), { seen: 0, mindOf: () => never });
    session.setHidden(true);
    void session.start();
    await pass(10_000);
    session.next();
    await settle();
    const { now, paused, holding } = session.snapshot();
    assert.equal(now?.type, 'opening');
    assert.ok(!paused && !holding, '사람이 멈춘 것처럼 보이면 안 된다');

    session.setHidden(false);
    await pass(dwell(now, { seeAll: false, claim: false }, 'normal') - 200);
    assert.equal(session.snapshot().now?.type, 'opening', '막 뒤에서 흐른 시간은 치지 않는다');
    await pass(400);
    assert.equal(session.snapshot().now?.type, 'walked');
    session.stop();
  });

  it('화면을 읽어 주는 프로그램에도 첫 소식이 닿는다', async () => {
    const { session } = open(newGame({ humanName: '지원' }), { seen: 0, mindOf: () => never });
    void session.start();
    await settle();
    assert.match(nightCall(session.snapshot()), /산장 주인이 숨진 채 발견됐다/);
    session.next();
    await settle();
    assert.equal(nightCall(session.snapshot()), '', '그 뒤로는 종이가 알린다');
    session.stop();
  });

  it('아침 소식을 보는 동안 시킨 것은 밀려 있다고 알리고, 소식이 끝나면 한 번씩 따른다', async () => {
    const { session, seen } = open(newGame({ seed: 'leave', humanName: '지원' }), { seen: 0, mindOf: () => never });
    void session.start();
    await settle();
    assert.deepEqual(session.snapshot().queued, { says: [], vote: false });
    session.skipToVote();
    session.say('잘 부탁드려요', { toId: null, confess: true });
    await settle();
    const { now, queued, canConfess } = session.snapshot();
    assert.equal(now?.type, 'opening', '보던 소식은 끊지 않는다');
    assert.deepEqual([queued.says.map(({ text }) => text), queued.vote], [['잘 부탁드려요'], true]);
    assert.ok(!canConfess, '비밀 카드를 두 번 뒤집겠다고 할 수는 없다');
    assert.equal(eventsOf(session.state, 'said').length, 0);

    await until(session, ({ view }) => view.log.some(({ type }) => type === 'said'));
    assert.deepEqual(eventsOf(session.state, 'said').map(({ text }) => text), ['잘 부탁드려요']);
    assert.deepEqual(session.snapshot().queued, { says: [], vote: false });
    assert.ok(seen.every((snap) => snap.queued.says.length === 0 || snap.now?.type !== 'said'), '따른 뒤에는 남지 않는다');
    session.stop();
  });

  it('투표로 넘어가기는 소식이 끝나기 전에 무를 수 있고, 그러면 첫마디를 다시 묻는다', async () => {
    const { session } = open(newGame({ seed: 'leave', humanName: '지원' }), { seen: 0 });
    void session.start();
    await settle();
    session.skipToVote();
    await settle();
    assert.ok(session.snapshot().queued.vote);
    session.keepTalking();
    assert.ok(!session.snapshot().queued.vote);
    const { view } = await until(session, ({ now }) => now?.type === 'said' || now?.type === 'nominated');
    assert.equal(view.phase, 'discussion');
    session.stop();
  });

  it('쓰던 글이 있으면 투표를 미루고, 그 글을 말한 뒤에 투표한다', async () => {
    const state = advanceTo(newGame({ humanName: '지원' }), 'nomination');
    const { session } = open(state);
    session.setTyping(true);
    void session.start();
    await settle();
    assert.equal(session.snapshot().ask, null);
    session.say('저는 아닙니다', { toId: null });
    session.setTyping(false);
    // 투표하기 전에 누가 그 말을 받을 수도 있다
    const { view } = await until(session, ({ ask }) => ask?.kind === 'nominate');
    assert.ok(view.log.some((event) => event.type === 'said' && event.text === '저는 아닙니다'));
    session.stop();
  });

  it('마지막 말이 떠 있는 동안 쓰던 글을 보내면 투표 물음이 스쳐 지나가지 않는다', async () => {
    const state = advanceTo(newGame({ humanName: '지원' }), 'nomination');
    const { session, seen } = open(state, { seen: state.log.length - 1 });
    void session.start();
    await settle();
    session.setTyping(true);
    await pass(12_000);
    assert.equal(session.snapshot().talkLeft, 0);
    session.say('저는 아닙니다', { toId: null });
    await settle();
    assert.equal(eventsOf(session.state, 'said').at(-1)?.text, '저는 아닙니다');
    assert.ok(seen.every(({ ask }) => ask === null), '물음이 떴다 사라지면 입력칸이 새로 만들어져 커서를 잃는다');
    session.stop();
  });

  it('투표까지 남은 말은 토론하는 동안에만 알려 준다', async () => {
    const { session, seen } = open(newGame({ humanName: '지원', talk: 'short' }), { seen: 0 });
    void session.start();
    await until(session, ({ ask }) => ask?.kind === 'nominate');
    const opening = seen.filter(({ now }) => now?.type === 'opening');
    assert.ok(opening.length > 0 && opening.every(({ talkLeft }) => talkLeft === null), '아침 장면에는 없다');
    const talking = seen.flatMap(({ talkLeft }) => (talkLeft === null ? [] : [talkLeft]));
    assert.ok(talking.every((count, at) => count >= 0 && (at === 0 || count <= talking[at - 1]!)), '줄기만 한다');
    assert.equal(talking.at(-1), 0);
    assert.equal(session.snapshot().talkLeft, null, '투표가 시작되면 사라진다');
    session.stop();
  });

  it('게임이 끝나면 멈춰 두었던 것도 풀린다', async () => {
    const before = advanceTo(newGame({ seed: 'fireside' }), 'epilogue');
    const { session } = open(before, { seen: before.log.length - 1, mindOf: () => never });
    session.setPaused(true);
    void session.start();
    await settle();
    assert.equal(before.log.at(-1)?.type, 'ended');
    assert.equal(session.snapshot().now?.type, 'ended');
    assert.equal(session.snapshot().paused, false, '결과 화면에는 멈춤을 푸는 단추가 없다');
    session.stop();
  });

  it('달라진 것이 없으면 다시 저장하지 않는다', async () => {
    let saves = 0;
    const { session } = open(newGame(), { mindOf: () => never, onSave: () => (saves += 1) });
    void session.start();
    await settle();
    const count = saves;
    assert.ok(count > 0);
    session.setHidden(true);
    session.setHidden(false);
    session.setPaused(true);
    await settle();
    assert.equal(saves, count, '옛 판을 띄워 둔 창이 보이기만 해도 다른 창의 새 판을 덮어쓰면 안 된다');
    session.toggleMark('duchil');
    assert.equal(saves, count + 1);
    session.stop();
  });

  it('멈추면 남은 시간도 멈추고, 이어 가면 거기서부터 간다', async () => {
    const { session } = open(newGame(), { seen: 0 });
    void session.start();
    await pass(3000);
    assert.equal(session.snapshot().now?.type, 'opening');
    session.setPaused(true);
    await pass(60000, 10000);
    assert.equal(session.snapshot().now?.type, 'opening');
    session.setPaused(false);
    await pass(3000);
    assert.equal(session.snapshot().now?.type, 'opening', '6.5초짜리 장면이다');
    await pass(800);
    assert.notEqual(session.snapshot().now?.type, 'opening');
    session.stop();
  });

  it('멈춰 둔 채로 한 대답도 바로 무대에 오르고, 뒤이어 한 말에 밀려 사라지지 않는다', async () => {
    let state = newGame({ humanName: '지원' });
    state = applyAnswers(state, [
      { kind: 'speak', playerId: state.talk.cue!.playerId, utterance: say('지원 씨는 어제 어디 계셨어요?', { toId: HUMAN_ID }) },
    ]);
    const { session } = open(state, { mindOf: () => never });
    void session.start();
    await settle();
    session.setPaused(true);
    session.say('방에 있었어요');
    await settle();
    const { now, paused } = session.snapshot();
    assert.ok(now?.type === 'said' && now.text === '방에 있었어요' && paused);
    session.say('정말이에요');
    await settle();
    assert.deepEqual(eventsOf(session.state, 'said').slice(-2).map(({ text }) => text), ['방에 있었어요', '정말이에요']);
    session.stop();
  });

  it('다 읽었으면 바로 넘길 수 있다', async () => {
    const { session } = open(newGame({ seed: 'a' }), { seen: 0, mindOf: () => never });
    void session.start();
    await settle();
    assert.equal(session.snapshot().now?.type, 'opening');
    session.next();
    await settle();
    assert.equal(session.snapshot().now?.type, 'trace');
    session.stop();
  });

  it('AI가 고장 나면 멈춰서 묻고, 대본으로 이어 갈 수 있다', async () => {
    const broken: Mind = {
      decide: async () => {
        throw new LlmError('not_ready', '로그인이 만료됐어요');
      },
    };
    const saves: boolean[] = [];
    const { session } = open(newGame(), { mindOf: () => broken, onSave: ({ scripted }) => saves.push(scripted) });
    void session.start();
    await pass(1000);
    assert.deepEqual(session.snapshot().trouble, { code: 'not_ready', message: '로그인이 만료됐어요' });
    assert.equal(eventsOf(session.state, 'said').length, 0);
    session.answerTrouble('retry');
    await settle();
    assert.equal(session.snapshot().trouble?.code, 'not_ready', '다시 해도 안 되면 다시 묻는다');
    session.answerTrouble('script');
    await pass(3000);
    assert.equal(session.snapshot().trouble, null);
    assert.ok(session.snapshot().scripted);
    assert.ok(eventsOf(session.state, 'said').length > 0);
    assert.equal(saves.at(-1), true);
    session.stop();
  });

  it('AI가 고장 났다고 묻는 동안에는 창에 가린 소식이 지나가지 않는다', async () => {
    const broken: Mind = {
      decide: async () => {
        throw new LlmError('limited', '한도에 걸렸어요');
      },
    };
    const { session } = open(newGame(), { seen: 0, mindOf: () => broken });
    void session.start();
    await pass(60_000, 5000);
    assert.equal(session.snapshot().trouble?.code, 'limited');
    assert.equal(session.snapshot().now?.type, 'opening');
    session.answerTrouble('script');
    await pass(7000);
    assert.notEqual(session.snapshot().now?.type, 'opening');
    session.stop();
  });

  it('살아서 함께 하는 동안에는 속마음을 볼 수 없고, 죽으면 볼 수 있다', async () => {
    let state = newGame({ humanName: '지원', humanRole: 'citizen' });
    const kill = (request: Request): Answer | undefined =>
      request.kind === 'kill' ? { kind: 'kill', playerId: request.playerId, targetId: HUMAN_ID, text: '' } : undefined;
    const alive = open(state, { mindOf: () => never });
    alive.session.setSeeAll(true);
    assert.equal(alive.session.snapshot().seeAll, false);
    assert.equal(alive.session.snapshot().canSeeAll, false);

    while (!eventsOf(state, 'died').some((event) => event.playerId === HUMAN_ID)) {
      state = applyAnswers(state, pendingRequests(state).map((request) => kill(request) ?? plainAnswer(request)));
    }
    const dead = open(state, { mindOf: () => never });
    assert.ok(dead.session.snapshot().canSeeAll);
    assert.equal(dead.session.snapshot().canSpeak, false);
    assert.ok(dead.session.snapshot().view.players.some((player) => player.alive && player.role === null));
    dead.session.setSeeAll(true);
    assert.ok(dead.session.snapshot().view.players.every((player) => player.role !== null));
  });

  it('밤에는 할 일이 있는 사람에게 묻고, 고르면 물음을 거둔다', async () => {
    for (const [humanRole, kind] of [['doctor', 'protect'], ['police', 'check'], ['mafia', 'kill']] as const) {
      const state = advanceTo(newGame({ humanName: '지원', humanRole }), 'night');
      const { session } = open(state);
      void session.start();
      const { ask, scene, canSpeak } = await until(session, (snap) => snap.ask !== null);
      assert.equal(scene, 'night');
      assert.equal(ask?.kind, kind);
      assert.equal(canSpeak, false);
      session.choose(idOf(state, 'citizen'));
      await settle();
      assert.equal(session.snapshot().ask, null, humanRole);
      session.stop();
    }
  });

  it('하던 판을 이어 하면 아직 못 본 장면부터 보여 준다', async () => {
    const state = advanceTo(newGame({ seed: 'resume' }), 'nomination');
    const { session } = open(state, { seen: state.log.length - 2, mindOf: () => never });
    void session.start();
    await settle();
    assert.equal(session.snapshot().now?.seq, state.log.length - 2);
    session.stop();
  });

  it('투표로 바로 넘어가고, 그만두면 더 움직이지 않는다', async () => {
    const { session, seen } = open(newGame({ humanName: '지원' }), { mindOf: () => never });
    void session.start();
    await settle();
    assert.ok(session.snapshot().canSkipTalk);
    session.skipToVote();
    await settle();
    assert.equal(session.snapshot().phase, 'nomination');
    assert.equal(session.snapshot().ask?.kind, 'nominate');
    const before = seen.length;
    session.skipToVote();
    await settle();
    assert.equal(seen.length, before, '때를 놓친 지시는 묻던 것을 거두지 않는다');
    session.toggleMark('duchil');
    assert.deepEqual(session.snapshot().marks, ['duchil']);
    session.stop();
    const count = seen.length;
    await pass(10000, 2000);
    assert.equal(seen.length, count);
  });

  it('말이 떠 있을 때 투표로 넘어가면 그 말을 다 기다리지 않는다', async () => {
    const start = newGame({ humanName: '지원' });
    const state = applyAnswers(start, [{ kind: 'speak', playerId: start.talk.cue!.playerId, utterance: say('어제 잘 잤어요?') }]);
    const { session } = open(state, { seen: state.log.length - 1, mindOf: () => never });
    void session.start();
    await settle();
    assert.equal(session.snapshot().now?.type, 'said');
    session.skipToVote();
    await settle();
    assert.equal(session.snapshot().ask?.kind, 'nominate');
    session.stop();
  });

  it('다 알고 구경해도 밤에는 내일 할 말의 수를 감춘다', async () => {
    const choose = randomChooser('session');
    const mind: Mind = { decide: async (request) => choose(request, session.state) as Answer };
    const { session, seen } = open(newGame({ seed: 'session' }), { seen: 0, seeAll: true, mindOf: () => mind });
    void session.start();
    await until(session, (snap) => snap.over);
    const nights = seen.filter((snap) => snap.scene === 'night');
    assert.ok(nights.length > 5);
    for (const { view } of nights) assert.equal(view.talk.limit, view.talk.said, '그 수로 누가 죽었는지 짐작할 수 있다');
  });

  it('보여 주는 중인 장면은 아직 안 본 것으로 저장해, 다시 열면 그 장면부터 보여 준다', async () => {
    const state = advanceTo(newGame(), 'nomination');
    const saved: Parameters<NonNullable<SessionOptions['onSave']>>[0][] = [];
    const mind: Mind = {
      decide: async (request) =>
        request.kind === 'nominate' ? { ...plainAnswer(request), targetId: 'duchil' } as Answer : plainAnswer(request),
    };
    const first = open(state, { mindOf: () => mind, onSave: (now) => saved.push(now) });
    void first.session.start();
    await until(first.session, ({ counting, revealed }) => counting && revealed === 2);
    first.session.stop();

    const { seen, state: later } = saved.at(-1)!;
    assert.equal(later.log[seen]?.type, 'nominated');
    const again = open(later, { seen, mindOf: () => never });
    void again.session.start();
    await settle();
    const { now, counting, revealed } = again.session.snapshot();
    assert.deepEqual([now?.type, counting, revealed], ['nominated', true, 0]);
    again.session.stop();
  });

  it('뒷이야기도 보던 것부터 다시 듣지만, 마지막 것은 떠 있기만 해도 다 본 판이다', async () => {
    const saved: number[] = [];
    const { session } = open(advanceTo(newGame({ seed: 'fireside' }), 'epilogue'), { onSave: ({ seen }) => saved.push(seen) });
    void session.start();
    const { now } = await until(session, (snap) => snap.now?.type === 'said');
    assert.equal(session.state.phase, 'over');
    assert.equal(saved.at(-1), now!.seq);
    await until(session, (snap) => snap.now!.seq === session.state.log.length - 1);
    assert.equal(session.snapshot().over, false);
    assert.equal(saved.at(-1), session.state.log.length);
    session.stop();
  });

  it('판을 나가면 남은 장면이 혼자 흘러가지 않고, 저장도 보던 데서 멈춘다', async () => {
    const saved: number[] = [];
    const { session } = open(newGame({ seed: 'leave' }), {
      seen: 0,
      seeAll: true,
      mindOf: () => never,
      onSave: ({ seen }) => saved.push(seen),
    });
    void session.start();
    await settle();
    assert.equal(session.snapshot().now?.type, 'opening');
    assert.equal(saved.at(-1), 0);
    session.stop();
    const count = saved.length;
    await pass(120_000, 1000);
    assert.equal(saved.length, count, '나간 뒤에 또 저장했다. 새로 시작한 판을 덮어쓸 수 있다');
  });

  it('뒷이야기는 다 모인 뒤에도, 모이는 중에도 한 번에 건너뛴다', async () => {
    const state = advanceTo(newGame({ seed: 'fireside' }), 'epilogue');
    const waiting = open(state, { mindOf: () => never });
    void waiting.session.start();
    await settle();
    assert.equal(waiting.session.snapshot().over, false);
    waiting.session.skipEpilogue();
    await settle();
    assert.ok(waiting.session.snapshot().over, '답을 기다리지 않는다');

    const telling = open(state);
    void telling.session.start();
    await until(telling.session, ({ now }) => now?.type === 'said');
    const heard = () => eventsOf(telling.session.state, 'said').filter((event) => event.kind === 'epilogue').length;
    assert.ok(heard() > 1, '이야기가 이미 다 모였다');
    telling.session.skipEpilogue();
    await settle();
    const { over, view } = telling.session.snapshot();
    assert.ok(over, '남은 말을 하나씩 기다리지 않는다');
    assert.equal(view.log.length, telling.session.state.log.length, '건너뛴 말도 기록에는 남는다');
  });
});

describe('읽을 시간', () => {
  it('표에 붙은 말이 길면 다음 표를 더 늦게 연다', () => {
    const ballot = { playerId: 'bokja', targetId: 'duchil', line: '말을 자꾸 돌리니께 그렇지', inner: { aside: '미안하지만 어쩌겄어', lie: null, suspicion: {} } };
    const quiet = perBallot({ ...ballot, line: '' }, false, 'normal');
    const spoken = perBallot(ballot, false, 'normal');
    assert.ok(spoken > quiet + 300);
    assert.ok(perBallot(ballot, true, 'normal') > spoken + 300, '속마음까지 보면 더 걸린다');
    assert.ok(perBallot(ballot, false, 'fast') < spoken);
  });

  it('정체를 처음 밝힌 말은 조금 더 오래 머문다', () => {
    const said: GameEvent = {
      ...{ seq: 0, day: 1, to: 'all', type: 'said', kind: 'talk', playerId: 'sera', text: '저 경찰이에요!' },
      ...{ gesture: '', emotion: 'nervous', toId: null, standIn: false },
    };
    const usual = dwell(said, { seeAll: false, claim: false }, 'normal');
    assert.ok(dwell(said, { seeAll: false, claim: true }, 'normal') > usual + 1500);
  });

  it('속마음까지 보는 사람에게는 귓속말과 밤일도 더 오래 보여 준다', () => {
    const base = { seq: 0, day: 1, to: ['bokja'], playerId: 'bokja', targetId: 'sera' };
    const inner = { suspicion: {}, aside: '이불 덮어 준다고 덜 나쁜 사람이 되는 것도 아닌디.', lie: null };
    const events: GameEvent[] = [
      { ...base, type: 'whisper', text: '오늘은 세라 아가씨로 하쥬.', final: true, inner },
      { ...base, type: 'moved', action: 'check', inner },
    ];
    for (const event of events) {
      const slow = dwell(event, { seeAll: true, claim: false }, 'normal');
      assert.ok(slow > dwell(event, { seeAll: false, claim: false }, 'normal') + 1000, event.type);
      assert.ok(slow > dwell(event, { seeAll: true, claim: false }, 'fast'));
    }
  });
});
