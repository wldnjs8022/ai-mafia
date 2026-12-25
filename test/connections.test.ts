import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it, mock } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { findConnections, type Connection } from '../src/llm/connections.ts';
import { TOKEN_HEADER } from '../src/llm/http.ts';
import { LlmError, type LlmTrouble, type Prompt } from '../src/llm/llm.ts';
import { SCHEMAS } from '../src/minds/schemas.ts';

const PROMPT: Prompt = { system: '규칙', record: ['첫 줄', '둘째 줄'], brief: '할 일', shape: 'judge' };
const REPLY = { guilty: true };

const never = () => new AbortController().signal;
const isTrouble = (code: LlmTrouble, says?: RegExp) => (error: unknown) => {
  assert.ok(error instanceof LlmError, String(error));
  assert.equal(error.code, code);
  if (says) assert.match(error.message, says);
  return true;
};
const page = globalThis as { claude?: unknown };

type Answer = (init: RequestInit) => Response | Promise<Response>;

/** 서버인 척한다. 적어 두지 않은 주소는 없는 것으로 답한다 */
function serve(answers: Record<string, Answer>) {
  return mock.method(globalThis, 'fetch', async (input: unknown, init: RequestInit = {}) => {
    const answer = answers[String(input)];
    return answer ? answer(init) : new Response('<!doctype html>', { status: 404 });
  });
}

const statusWith = (token: string): Answer => {
  const connection = { id: 'api', name: 'API', ready: true, note: '', command: null, models: [] };
  return () => Response.json({ token, connections: [connection] });
};

async function only(): Promise<Connection> {
  const found = await findConnections();
  assert.equal(found.length, 1);
  return found[0]!;
}

beforeEach(() => {
  delete page.claude;
});
afterEach(() => {
  delete page.claude;
  mock.restoreAll();
});

describe('서버를 거치는 연결', () => {
  it('서버가 없으면 조용히 빈 목록이다', async () => {
    const answers: Answer[] = [
      () => Promise.reject(new TypeError('Failed to fetch')),
      () => new Response('<!doctype html>', { headers: { 'content-type': 'text/html' } }),
      () => new Response('없음', { status: 404 }),
      () => Response.json(null),
      () => Response.json({ hello: 1 }),
    ];
    for (const answer of answers) {
      serve({ 'api/status': answer });
      assert.deepEqual(await findConnections(), []);
      mock.restoreAll();
    }
  });

  it('토큰을 달아 묻고 답을 그대로 돌려준다', async () => {
    const sent: RequestInit[] = [];
    serve({
      'api/status': statusWith('t1'),
      'api/think': (init) => {
        sent.push(init);
        return Response.json(REPLY);
      },
    });
    const llm = (await only()).open('m');
    assert.deepEqual(await llm.ask(PROMPT, never()), REPLY);
    assert.equal(new Headers(sent[0]!.headers).get(TOKEN_HEADER), 't1');
    assert.deepEqual(JSON.parse(String(sent[0]!.body)), { connection: 'api', model: 'm', prompt: PROMPT });
  });

  it('서버가 다시 켜졌으면 새 토큰으로 한 번 더 묻는다', async () => {
    let now = 'old';
    let asked = 0;
    serve({
      'api/status': (init) => statusWith(now)(init),
      'api/think': (init) => {
        asked += 1;
        const fresh = new Headers(init.headers).get(TOKEN_HEADER) === 'new';
        return fresh ? Response.json(REPLY) : Response.json({ code: 'unreachable', message: '새로고침' }, { status: 401 });
      },
    });
    const llm = (await only()).open('m');
    await assert.rejects(llm.ask(PROMPT, never()), isTrouble('unreachable', /새로고침/));
    assert.equal(asked, 2);
    now = 'new';
    assert.deepEqual(await llm.ask(PROMPT, never()), REPLY);
  });

  it('실패의 까닭을 그대로 전한다. 서버가 꺼졌으면 켜는 법을 알려 준다', async () => {
    let answer: Answer = () => Response.json({ code: 'limited', message: '한도예요.' }, { status: 429 });
    serve({ 'api/status': statusWith('t'), 'api/think': (init) => answer(init) });
    const llm = (await only()).open('m');
    await assert.rejects(llm.ask(PROMPT, never()), isTrouble('limited', /^한도예요\.$/));
    answer = () => new Response('<html>', { status: 502 });
    await assert.rejects(llm.ask(PROMPT, never()), isTrouble('unreachable', /npm start/));
    answer = () => Promise.reject(new TypeError('Failed to fetch'));
    await assert.rejects(llm.ask(PROMPT, never()), isTrouble('unreachable', /npm start/));
    // 서버는 꺼지면서 하던 요청을 취소로 끝낸다. 화면이 그만둔 것이 아니다
    answer = () => Response.json({ code: 'cancelled', message: '그만뒀어요.' }, { status: 499 });
    await assert.rejects(llm.ask(PROMPT, never()), isTrouble('unreachable', /npm start/));
    const control = new AbortController();
    answer = () => {
      control.abort();
      return Promise.reject(control.signal.reason);
    };
    await assert.rejects(llm.ask(PROMPT, control.signal), isTrouble('cancelled'));
  });
});

describe('claude.ai 페이지', () => {
  type Options = { cache: unknown; signal: AbortSignal; modelTier: string; effort?: string };

  function openPage(json: (input: string, options: Options) => Promise<unknown>) {
    serve({});
    page.claude = { use: async (name: string) => (name === 'sample' ? { json } : null) };
  }

  it('쓸 수 없는 화면이면 빈 목록이다', async () => {
    serve({});
    for (const claude of [{}, { use: async () => null }, { use: () => Promise.reject(new Error('x')) }]) {
      page.claude = claude;
      assert.deepEqual(await findConnections(), []);
    }
  });

  it('한 글로 이어 묻고, 고른 빠르기를 함께 넘긴다', async () => {
    const calls: { input: string; options: Options }[] = [];
    openPage(async (input, options) => {
      calls.push({ input, options });
      return REPLY;
    });
    const connection = await only();
    assert.deepEqual([connection.id, connection.ready], ['page', true]);
    // 첫 번째가 처음에 골라져 있고, 저장된 판은 default와 complex로 찾아온다
    assert.deepEqual(
      connection.models.map(({ id, name }) => [id, name]),
      [
        ['fast', '빠르게'],
        ['default', '보통'],
        ['complex', '깊이 생각하기'],
      ],
    );
    const { signal } = new AbortController();
    for (const model of connection.models) {
      assert.deepEqual(await connection.open(model.id).ask(PROMPT, signal), REPLY);
    }
    assert.deepEqual(
      calls.map(({ options }) => options),
      [
        { cache: false, signal, modelTier: 'default', effort: 'low' },
        { cache: false, signal, modelTier: 'default' },
        { cache: false, signal, modelTier: 'complex' },
      ],
    );
    const parts = [PROMPT.system, '첫 줄\n둘째 줄', PROMPT.brief, JSON.stringify(SCHEMAS.judge)];
    const places = parts.map((part) => calls[0]!.input.indexOf(part));
    assert.ok(places.every((place, i) => place >= 0 && place > (places[i - 1] ?? -1)), String(places));
  });

  it('여섯이 한꺼번에 물어도 둘씩만 돌고, 모두 답을 받는다', async () => {
    let running = 0;
    let most = 0;
    openPage(async () => {
      running += 1;
      most = Math.max(most, running);
      await sleep(5);
      running -= 1;
      return REPLY;
    });
    const connection = await only();
    const answers = Array.from({ length: 6 }, () => connection.open('fast').ask(PROMPT, never()));
    assert.deepEqual(await Promise.all(answers), Array(6).fill(REPLY));
    assert.equal(most, 2);
  });

  it('줄 서다 취소한 것은 묻지도 않고, 앞의 것이 실패해도 다음 것이 돈다', async () => {
    const asked: PromiseWithResolvers<unknown>[] = [];
    openPage(() => {
      asked.push(Promise.withResolvers());
      return asked.at(-1)!.promise;
    });
    const llm = (await only()).open('fast');
    const failed = assert.rejects(llm.ask(PROMPT, never()), isTrouble('unreachable'));
    const stuck = llm.ask(PROMPT, never());
    const control = new AbortController();
    const dropped = assert.rejects(llm.ask(PROMPT, control.signal), isTrouble('cancelled'));
    const last = llm.ask(PROMPT, never());
    control.abort();
    await dropped;
    assert.equal(asked.length, 2);
    asked[0]!.reject({ code: 'upstream_error' });
    await failed;
    assert.equal(asked.length, 3);
    for (const { resolve } of asked) resolve(REPLY);
    assert.deepEqual(await Promise.all([stuck, last]), [REPLY, REPLY]);
  });

  it('차례가 온 것을 취소해도 뒤에 선 것이 돌고, 이미 취소된 것은 줄도 서지 않는다', { timeout: 5000 }, async () => {
    const asked: PromiseWithResolvers<unknown>[] = [];
    openPage((_, { signal }) => {
      const one = Promise.withResolvers<unknown>();
      signal.addEventListener('abort', () => one.reject({ code: 'cancelled' }));
      asked.push(one);
      return one.promise;
    });
    const llm = (await only()).open('fast');
    const control = new AbortController();
    const ahead = [llm.ask(PROMPT, never()), llm.ask(PROMPT, never())];
    const dropped = assert.rejects(llm.ask(PROMPT, control.signal), isTrouble('cancelled'));
    const last = llm.ask(PROMPT, never());
    await sleep(0);
    asked[0]!.resolve(REPLY);
    await ahead[0];
    assert.equal(asked.length, 3);
    control.abort();
    await dropped;
    assert.equal(asked.length, 4);
    await assert.rejects(llm.ask(PROMPT, AbortSignal.abort()), isTrouble('cancelled'));
    for (const { resolve } of asked) resolve(REPLY);
    assert.deepEqual(await Promise.all([...ahead, last]), Array(3).fill(REPLY));
  });

  it('부르자마자 취소한 것은 묻지 않는다', async () => {
    let asked = 0;
    openPage(async () => {
      asked += 1;
      return REPLY;
    });
    const control = new AbortController();
    const dropped = assert.rejects((await only()).open('fast').ask(PROMPT, control.signal), isTrouble('cancelled'));
    control.abort();
    await dropped;
    assert.equal(asked, 0);
  });

  it('묻는 도중에 그만두면 취소라고 알린다', async () => {
    const control = new AbortController();
    openPage(() => {
      control.abort();
      return Promise.reject({ code: 'cancelled' });
    });
    await assert.rejects((await only()).open('fast').ask(PROMPT, control.signal), isTrouble('cancelled'));
  });

  it('오류를 알맞은 까닭으로 바꾸고, 스스로 되풀이하지 않는다', async () => {
    const cases: [{ code: string; reason?: string }, LlmTrouble, RegExp?][] = [
      [{ code: 'not_granted' }, 'not_ready'],
      [{ code: 'sampling_disabled' }, 'not_ready'],
      [{ code: 'session_expired' }, 'not_ready'],
      // 잠깐 몰린 것과 쓸 수 있는 양을 다 쓴 것
      [{ code: 'rate_limited' }, 'limited', /조금 뒤에 다시/],
      [{ code: 'rate_limited', reason: 'usage_limit' }, 'limited', /한도를 다 썼/],
      [{ code: 'invalid_json' }, 'bad_reply'],
      [{ code: 'refused' }, 'refused'],
      // 우리가 그만두지 않았는데 온 취소
      [{ code: 'cancelled' }, 'unreachable'],
      [{ code: 'upstream_error' }, 'unreachable'],
      [{ code: 'something_new' }, 'unreachable'],
      [{ code: 'toString' }, 'unreachable'],
    ];
    let trouble = {};
    let asked = 0;
    openPage(() => {
      asked += 1;
      return Promise.reject({ ...trouble, message: 'for developers' });
    });
    const llm = (await only()).open('default');
    for (const [given, expected, says = /[가-힣]/] of cases) {
      trouble = given;
      await assert.rejects(llm.ask(PROMPT, never()), isTrouble(expected, says), given.code);
    }
    assert.equal(asked, cases.length);
  });
});
