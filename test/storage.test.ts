import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it, mock } from 'node:test';
import type { Connection } from '../src/llm/connections.ts';
import type { Mind } from '../src/minds/mind.ts';
import { endedGame } from '../src/web/lobby/ended.ts';
import { engineToResume, settleEngine } from '../src/web/lobby/engine.ts';
import { Session } from '../src/web/session.ts';
import { clearGame, loadGame, saveGame, watchGame, type SavedGame } from '../src/web/storage.ts';
import { advanceTo, newGame, plainAnswer, randomChooser } from './helpers.ts';

const box = new Map<string, string>();
const working = {
  getItem: (key: string) => box.get(key) ?? null,
  setItem: (key: string, value: string) => void box.set(key, value),
  removeItem: (key: string) => void box.delete(key),
};
const refuse = () => {
  throw new Error('막혀 있다');
};

function put(storage: Partial<Storage>) {
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true });
}

function saved(seed = 'saved', more: Partial<SavedGame> = {}): SavedGame {
  const state = advanceTo(newGame({ seed }), 'night');
  return { state, seen: state.log.length, seeAll: false, marks: [], engine: null, ...more };
}

describe('하던 판', () => {
  beforeEach(() => put(working));
  afterEach(() => {
    put(working);
    clearGame();
    Reflect.deleteProperty(globalThis, 'localStorage');
  });

  it('남긴 그대로 돌려준다', () => {
    const game = saved();
    saveGame(game);
    assert.deepEqual(loadGame(), game);
  });

  it('첫 장면을 다 보기 전에 닫은 판도 이어진다', () => {
    const game = saved('opening', { seen: 0 });
    saveGame(game);
    assert.deepEqual(loadGame(), game);
  });

  it('쓸 수 없는 것은 돌려주지 않는다', () => {
    const { state } = saved();
    const stranger = { ...state, players: state.players.map((one, at) => (at ? one : { ...one, id: '모르는 사람' })) };
    for (const broken of [
      saved('a', { state: { ...state, version: 2 as 1 } }),
      saved('b', { seen: -1 }),
      saved('c', { state: stranger }),
    ]) {
      saveGame(broken);
      assert.equal(loadGame(), null);
    }
    box.set('seolyajang.game.v1', '{망가진 글');
    assert.equal(loadGame(), null);
  });

  it('뒷이야기까지 다 본 판만 지운다', () => {
    const state = advanceTo(newGame({ seed: 'done' }), 'over', randomChooser('done'));
    const halfway = saved('done', { state, seen: state.log.length - 3 });
    saveGame(halfway);
    assert.equal(loadGame()?.seen, halfway.seen, '뒷이야기를 듣다가 새로 고쳐도 이어진다');
    saveGame({ ...halfway, seen: state.log.length });
    assert.equal(loadGame(), null);
  });

  it('다른 창에서 새로 시작한 판은 지우지 않는다', () => {
    const state = advanceTo(newGame({ seed: 'old' }), 'over', randomChooser('old'));
    saveGame(saved('new'));
    saveGame(saved('old', { state, seen: state.log.length }));
    assert.equal(loadGame()?.state.config.seed, 'new');
  });

  it('다른 창이 하던 판을 바꾸면 알리고, 다른 것을 바꾸면 조용하다', () => {
    const window = new EventTarget();
    Object.defineProperty(globalThis, 'window', { value: window, configurable: true });
    const change = (key: string) => window.dispatchEvent(Object.assign(new Event('storage'), { key }));
    let heard = 0;
    const stop = watchGame(() => (heard += 1));
    saveGame(saved());
    const [gameKey] = box.keys();
    change(gameKey!);
    assert.equal(heard, 1);
    change('다른 것');
    assert.equal(heard, 1);
    stop();
    change(gameKey!);
    assert.equal(heard, 1);
    Reflect.deleteProperty(globalThis, 'window');
  });

  it('저장이 막혀 있어도 창이 열려 있는 동안은 기억한다', () => {
    put({ getItem: refuse, setItem: refuse, removeItem: refuse });
    const game = saved('blocked');
    saveGame(game);
    assert.equal(loadGame()?.state.config.seed, 'blocked');
  });
});

describe('방금 끝난 판', () => {
  beforeEach(() => {
    put(working);
    mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  });
  afterEach(() => {
    clearGame();
    mock.timers.reset();
    Reflect.deleteProperty(globalThis, 'localStorage');
  });

  /** 저장해 둔 판을 화면에서처럼 이어서 굴린다. 다음 장면은 next()를 불러야 온다 */
  async function resume(game: SavedGame): Promise<Session> {
    const mind: Mind = { decide: async (request) => plainAnswer(request) };
    const session = new Session({
      ...game,
      speed: 'normal',
      scripted: true,
      mindOf: () => mind,
      standIn: mind,
      onSave: (now) => saveGame({ ...now, engine: null }),
    });
    void session.start();
    await settle();
    return session;
  }
  const settle = async () => {
    for (let turn = 0; turn < 6; turn += 1) await new Promise((resolve) => setImmediate(resolve));
  };

  it('다 듣고 나와도, 마지막 뒷이야기가 떠 있을 때 나와도 결과가 그대로 다시 펼쳐진다', async () => {
    const state = advanceTo(newGame({ seed: 'ended', humanName: '지원' }), 'over', randomChooser('ended'));
    const lastTale = saved('ended', { state, seen: state.log.length - 1, marks: [state.players[1]!.id] });
    const heard = await resume(lastTale);
    heard.next();
    await settle();
    const result = heard.snapshot();
    assert.equal(result.over, true);

    saveGame(lastTale);
    const early = await resume(lastTale);
    assert.equal(early.snapshot().over, false, '아직 마지막 말이 떠 있다');
    assert.equal(loadGame(), null, '그런데 하던 판은 벌써 지워졌다');

    for (const left of [heard, early]) {
      left.stop();
      const again = await resume(endedGame(left)!);
      assert.deepEqual(again.snapshot(), result);
      assert.equal(loadGame(), null, '다시 펼쳐도 하던 판이 되지는 않는다');
      assert.deepEqual(endedGame(again), endedGame(left), '거기서 또 나와도 다시 볼 수 있다');
    }
  });

  it('뒷이야기를 듣다 나온 판은 하던 판으로 남는다', async () => {
    const state = advanceTo(newGame({ seed: 'telling' }), 'epilogue', randomChooser('telling'));
    const session = await resume(saved('telling', { state, seen: state.log.length }));
    assert.equal(session.snapshot().now?.seq, state.log.length, '첫 사람이 이야기하고 있다');
    session.stop();
    assert.equal(loadGame()?.seen, state.log.length, '이어 들으면 그 이야기부터 다시 나온다');
  });

  it('끝나지 않은 판은 결과로 담지 않는다', async () => {
    const session = await resume(saved());
    session.stop();
    assert.equal(endedGame(session), null);
    assert.ok(loadGame());
  });
});

describe('누가 연기할지', () => {
  const connection = (id: Connection['id'], ready: boolean): Connection => ({
    id,
    name: id,
    ready,
    note: '',
    command: null,
    models: [{ id: `${id}-model`, name: '모델', note: '' }],
    open: () => ({ ask: async () => null }),
  });
  const code = { connection: 'claude-code', model: 'claude-code-model' } as const;

  it('고른 것이 아직 되면 그것, 아니면 준비된 첫 연결, 없으면 연습 모드', () => {
    const both = [connection('claude-code', true), connection('api', true)];
    assert.deepEqual(settleEngine(undefined, both), code);
    assert.deepEqual(settleEngine({ connection: 'api', model: 'api-model' }, both)?.connection, 'api');
    assert.equal(settleEngine(null, both), null, '연습 모드를 골랐으면 그대로 둔다');
    assert.deepEqual(settleEngine({ connection: 'api', model: '사라진 모델' }, both), code);
    assert.equal(settleEngine(code, [connection('claude-code', false)]), null);
  });

  it('하던 판은 같은 연결에서 고른 모델로 잇고, 연결이 다르면 하던 대로 잇는다', () => {
    const other = { ...code, model: '다른 모델' };
    assert.deepEqual(engineToResume(code, other), other);
    assert.deepEqual(engineToResume(code, { connection: 'api', model: 'api-model' }), code);
    assert.deepEqual(engineToResume(code, null), code);
    assert.equal(engineToResume(null, code), null, '대본으로 하던 판은 대본으로 잇는다');
    assert.deepEqual(
      engineToResume(code, { connection: 'api', model: 'api-model' }, true),
      { connection: 'api', model: 'api-model' },
      '직접 고른 것이면 그것으로 잇는다',
    );
    assert.equal(engineToResume(code, null, true), null, '연습 모드를 직접 골랐어도 그렇다');
  });
});
