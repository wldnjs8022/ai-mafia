import assert from 'node:assert/strict';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { createServer, request, Server, type IncomingHttpHeaders, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, afterEach, before, beforeEach, describe, it } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { TOKEN_HEADER, type ServerStatus } from '../src/llm/http.ts';
import { LlmError, type LlmTrouble, type Prompt } from '../src/llm/llm.ts';
import { SCHEMAS } from '../src/minds/schemas.ts';
import { createApp, type App } from '../src/server/app.ts';
import type { Backend } from '../src/server/backend.ts';
import { createClaudeApi } from '../src/server/claude-api.ts';
import { createClaudeCode } from '../src/server/claude-code.ts';

const PROMPT: Prompt = {
  system: '규칙이다',
  record: ['[1일째 아침]', '눈이 내린다', '문이 열렸다'],
  brief: '너는 오필승이다. 고른다.',
  shape: 'target',
};
const REPLY = { aside: '떨린다', target: '오필승' };

const never = () => new AbortController().signal;
const isTrouble = (code: LlmTrouble, says?: RegExp) => (error: unknown) => {
  assert.ok(error instanceof LlmError, String(error));
  assert.equal(error.code, code);
  if (says) assert.match(error.message, says);
  return true;
};

async function until(done: () => boolean): Promise<void> {
  for (let i = 0; i < 300; i += 1) {
    if (done()) return;
    await sleep(10);
  }
  assert.fail('3초를 기다려도 오지 않았다');
}

const alive = (pid: number) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

// ── Claude Code ─────────────────────────────────────────

/** 받은 것을 옆에 적어 두고 plan.json대로 답하는 가짜. 환경 변수가 걸러지므로 파일로 주고받는다 */
const FAKE = `const { existsSync, readFileSync, writeFileSync } = require('node:fs');
const { spawn } = require('node:child_process');
const { join } = require('node:path');
const plan = JSON.parse(readFileSync(join(__dirname, 'plan.json'), 'utf8'));
const args = process.argv.slice(2);
const stdin = readFileSync(0, 'utf8');
const seen = { args, stdin, env: process.env, cwd: process.cwd(), pid: process.pid };
if (plan.child) seen.child = spawn('/bin/sleep', ['30'], { stdio: 'inherit' }).pid;
if (plan.stubborn) process.on('SIGTERM', () => {});
writeFileSync(join(__dirname, 'call-' + process.pid + '.json'), JSON.stringify(seen));
const finish = () => {
  process.stderr.write(plan.stderr ?? '');
  process.stdout.write(plan.stdout ?? '', () => process.exit(plan.code ?? 0));
};
if (plan.hold) setInterval(() => existsSync(join(__dirname, 'go')) && finish(), 10);
else finish();
`;

interface Call {
  args: string[];
  stdin: string;
  env: Record<string, string>;
  cwd: string;
  pid: number;
  child?: number;
}

describe('Claude Code', { skip: process.platform === 'win32' }, () => {
  const saved = { ...process.env };
  let dir = '';

  const plan = (value: object) => writeFileSync(join(dir, 'plan.json'), JSON.stringify(value));
  const result = (value: object, rest: object = {}) => plan({ stdout: JSON.stringify(value), ...rest });
  const calls = (): Call[] =>
    readdirSync(dir)
      .filter((name) => name.startsWith('call-'))
      .flatMap((name) => {
        const text = readFileSync(join(dir, name), 'utf8');
        return text.endsWith('}') ? [JSON.parse(text) as Call] : [];
      });

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'fake-claude-'));
    writeFileSync(join(dir, 'fake.cjs'), FAKE);
    // Node가 깔린 경로에 공백이 있으면 #! 줄에 바로 적을 수 없다
    writeFileSync(join(dir, 'claude'), `#!/bin/sh\nexec "${process.execPath}" "${join(dir, 'fake.cjs')}" "$@"\n`);
    chmodSync(join(dir, 'claude'), 0o755);
    // 가짜가 뜨지 못해도 이 컴퓨터에 깔린 진짜 claude로 넘어가지 않게 다른 폴더는 보여 주지 않는다
    process.env.PATH = dir;
  });
  afterEach(() => {
    for (const key of Object.keys(process.env)) if (!(key in saved)) delete process.env[key];
    Object.assign(process.env, saved);
    rmSync(dir, { recursive: true, force: true });
  });

  it('약속한 인자와 stdin으로 묻고, structured_output을 돌려준다', async () => {
    result({ is_error: false, subtype: 'success', result: '', structured_output: REPLY });
    process.env.ANTHROPIC_API_KEY = 'test-not-a-key';
    assert.deepEqual(await createClaudeCode().ask('claude-opus-5-6', PROMPT, never()), REPLY);
    const [call] = calls();
    assert.ok(call);
    const valueOf = (flag: string) => call.args[call.args.indexOf(flag) + 1];
    assert.equal(call.args[0], '-p');
    assert.equal(valueOf('--model'), 'claude-opus-5-6');
    assert.equal(valueOf('--tools'), '');
    assert.equal(valueOf('--setting-sources'), '');
    assert.equal(valueOf('--system-prompt'), PROMPT.system);
    assert.deepEqual(JSON.parse(valueOf('--json-schema')!), SCHEMAS.target);
    assert.ok(!call.args.includes('--bare'));
    assert.equal(call.stdin, '[1일째 아침]\n눈이 내린다\n문이 열렸다\n\n너는 오필승이다. 고른다.');
    assert.deepEqual(
      Object.keys(call.env).filter((key) => /ANTHROPIC|CLAUDECODE/.test(key)),
      [],
    );
    assert.equal(call.env.HOME, process.env.HOME);
    assert.match(call.cwd, /seolyajang-/);
    assert.ok(!existsSync(call.cwd), '빈 폴더를 지웠다');
  });

  it('회사 망 설정은 소문자로만 적어 두었어도 넘긴다', async () => {
    result({ is_error: false, structured_output: REPLY });
    const proxies = { https_proxy: 'http://proxy.test:1', http_proxy: 'http://proxy.test:2', no_proxy: 'inside.test' };
    Object.assign(process.env, proxies);
    await createClaudeCode().ask('claude-opus-5-6', PROMPT, never());
    const { https_proxy, http_proxy, no_proxy } = calls()[0]!.env;
    assert.deepEqual({ https_proxy, http_proxy, no_proxy }, proxies);
  });

  it('실패를 알맞은 까닭으로 바꾼다', async () => {
    const cases: [string, LlmTrouble, RegExp][] = [
      ['Not logged in · Please run /login', 'not_ready', /\/login/],
      ['Login expired · Run /login to sign in again', 'not_ready', /\/login/],
      [
        'API Error: User OAuth refresh failed (HTTP 400): invalid_grant: Refresh token expired',
        'not_ready',
        /\/login/,
      ],
      ['Failed to authenticate. API Error: 403 forbidden', 'not_ready', /\/login/],
      ['Failed to refresh OAuth token: another Claude Code process is refreshing it', 'unreachable', /인터넷/],
      ['Claude AI usage limit reached', 'limited', /한도/],
      ["You've hit your weekly limit · resets 3pm", 'limited', /한도/],
      ["You've hit your Opus limit · resets 3:45pm", 'limited', /다른 모델/],
      ["You've hit your team's shared budget. /model to switch models.", 'limited', /한도/],
      ["You're out of extra usage · resets 3pm", 'limited', /한도/],
      ["You're out of usage credits. /model to switch models.", 'limited', /한도/],
      ['API Error: 429 rate_limit_error', 'limited', /한도/],
      ['Credit balance is too low', 'limited', /크레딧/],
      ['API Error: 529 Overloaded', 'limited', /잠시 뒤/],
      ['API Error: Server is temporarily limiting requests (not your usage limit)', 'limited', /잠시 뒤/],
      ['API Error: Request rejected (429) · this may be a temporary capacity issue.', 'limited', /잠시 뒤/],
      ['Opus is experiencing high load, please use /model to switch to Sonnet', 'limited', /잠시 뒤/],
      ['Claude Code is unable to respond to this request, which appears to violate our Usage Policy', 'refused', /답하지/],
      ["API Error: Opus 5.6's safeguards flagged this message. This sometimes happens.", 'refused', /답하지/],
      ["API Error: Claude can't help with this. Start a new session to continue.", 'refused', /답하지/],
      ['API Error: Blocked. Learn more: https://www.anthropic.com/legal/aup', 'refused', /답하지/],
      ['API Error: Output blocked by content filtering policy', 'refused', /답하지/],
      ["There's an issue with the selected model (claude-opus-5-6).", 'unreachable', /다른 모델/],
      ['Opus 5.6 requires usage credits. Switch to another model to continue.', 'unreachable', /다른 모델/],
      [
        'In order to access this model, your organization or workspace must have data retention enabled.',
        'unreachable',
        /다른 모델/,
      ],
      [
        'Claude Opus is not available with the Claude Pro plan. If you have updated your plan, run /logout and /login',
        'unreachable',
        /다른 모델/,
      ],
      [
        'API Error: 400 Claude Code 2.1.401 does not support this model; version 2.1.429 or newer is required',
        'unreachable',
        /claude update/,
      ],
      ['Claude Code 2.1.311 is older than the minimum version required', 'unreachable', /claude update/],
      ['API Error: 400 Claude Code 2.1.429 or later is required for your organization', 'unreachable', /claude update/],
      ['It looks like your version of Claude Code (2.1.401) needs an update.', 'unreachable', /claude update/],
      ['API Error: Connection error.', 'unreachable', /인터넷.*터미널에서 claude를 열어/],
    ];
    for (const [text, code, says] of cases) {
      result({ is_error: true, subtype: 'success', result: text }, { code: 1 });
      await assert.rejects(createClaudeCode().ask('claude-opus-5-6', PROMPT, never()), isTrouble(code, says), text);
    }
  });

  it('값이 없으면 bad_reply, 알 수 없는 출력이면 unreachable', async () => {
    const ask = () => createClaudeCode().ask('claude-opus-5-6', PROMPT, never());
    result({ is_error: false, subtype: 'success', result: '음, 글쎄요.' });
    await assert.rejects(ask(), isTrouble('bad_reply'));
    result({ is_error: true, subtype: 'error_max_structured_output_retries' }, { code: 1 });
    await assert.rejects(ask(), isTrouble('bad_reply'));
    plan({ stdout: '{"is_err' });
    await assert.rejects(ask(), isTrouble('unreachable'));
    plan({ stderr: "error: unknown option '--effort'", code: 1 });
    await assert.rejects(ask(), isTrouble('unreachable', /claude update/));
  });

  it("'자세한 출력'을 켜 둔 사람에게 오는 메시지 배열에서도 답과 오류를 찾는다", async () => {
    const before = [{ type: 'system', subtype: 'init' }, { type: 'assistant', message: {} }];
    result([...before, { type: 'result', is_error: false, subtype: 'success', structured_output: REPLY }]);
    assert.deepEqual(await createClaudeCode().ask('claude-opus-5-6', PROMPT, never()), REPLY);
    result([...before, { type: 'result', is_error: true, result: 'Claude AI usage limit reached' }], { code: 1 });
    await assert.rejects(createClaudeCode().ask('claude-opus-5-6', PROMPT, never()), isTrouble('limited', /한도/));
  });

  it('취소하면 말을 안 듣는 자식과 그 자식까지 남기지 않는다', { timeout: 10_000 }, async () => {
    plan({ hold: true, child: true, stubborn: true });
    const control = new AbortController();
    const asked = createClaudeCode().ask('claude-opus-5-6', PROMPT, control.signal);
    const outcome = assert.rejects(asked, isTrouble('cancelled'));
    await until(() => calls().length === 1);
    control.abort();
    await outcome;
    const [call] = calls();
    await until(() => !alive(call!.pid) && !alive(call!.child!));
    assert.ok(!existsSync(call!.cwd));
  });

  it('너무 오래 걸리면 그만 기다린다', async () => {
    plan({ hold: true });
    await assert.rejects(createClaudeCode(300).ask('claude-opus-5-6', PROMPT, never()), isTrouble('unreachable'));
  });

  it('넷까지만 함께 돌고, 줄 서다 취소한 것은 시작하지 않는다', async () => {
    result({ is_error: false, structured_output: REPLY }, { hold: true });
    const code = createClaudeCode();
    const asked = Array.from({ length: 5 }, () => code.ask('claude-opus-5-6', PROMPT, never()));
    const control = new AbortController();
    const dropped = assert.rejects(code.ask('claude-opus-5-6', PROMPT, control.signal), isTrouble('cancelled'));
    await until(() => calls().length === 4);
    await sleep(150);
    assert.equal(calls().length, 4);
    control.abort();
    await dropped;
    writeFileSync(join(dir, 'go'), '');
    assert.deepEqual(await Promise.all(asked), Array(5).fill(REPLY));
    assert.equal(calls().length, 5);
  });

  it('준비됐는지는 로그인으로 가린다. 계정 정보는 내보내지 않는다', async () => {
    const check = () => createClaudeCode().check(never());
    result({ loggedIn: true, email: 'someone@example.com' });
    const ready = await check();
    assert.ok(ready.ready);
    assert.doesNotMatch(JSON.stringify(ready), /example/);
    assert.deepEqual(calls()[0]!.args, ['--setting-sources', '', 'auth', 'status'], '물을 때처럼 사용자 설정을 뺀다');
    result({ loggedIn: false }, { code: 1 });
    assert.deepEqual([(await check()).ready, (await check()).command], [false, 'claude']);
    plan({ stderr: 'error: unknown command', code: 1 });
    assert.equal((await check()).command, 'claude update');
  });

  it('깔려 있지 않으면 설치하는 법을 알려 준다', async () => {
    rmSync(join(dir, 'claude'));
    process.env.PATH = dir;
    const readiness = await createClaudeCode().check(never());
    assert.deepEqual([readiness.ready, readiness.command], [false, 'npm install -g @anthropic-ai/claude-code']);
    await assert.rejects(
      createClaudeCode().ask('claude-opus-5-6', PROMPT, never()),
      isTrouble('not_ready', /npm install/),
    );
  });

  it('윈도우에는 npm 대신 공식 설치 명령을 알려 준다', async (t) => {
    const { platform } = process;
    const pretend = (value: string) => Object.defineProperty(process, 'platform', { value });
    t.after(() => pretend(platform));
    pretend('win32');
    // 설치 명령은 파일을 읽을 때 정해지므로 주소 끝을 바꿔 새로 읽는다
    const windows = await import(new URL('../src/server/claude-code.ts?windows', import.meta.url).href);
    const code: Backend = windows.createClaudeCode();
    process.env.PATH = join(dir, 'empty');
    const { ready, note, command } = await code.check(never());
    assert.deepEqual([ready, command], [false, 'irm https://claude.ai/install.ps1 | iex']);
    assert.match(note, /npm으로 깐 것은 쓸 수 없어요.*새 터미널에서 서버를 다시/);
    await assert.rejects(code.ask('claude-opus-5-6', PROMPT, never()), isTrouble('not_ready', /install\.ps1/));
  });

  it('임시 폴더를 만들지 못한 것을 깔려 있지 않다고 여기지 않는다', async () => {
    process.env.TMPDIR = join(dir, 'nowhere');
    const { ready, command } = await createClaudeCode().check(never());
    assert.deepEqual([ready, command], [false, 'claude']);
  });
});

// ── Anthropic API ───────────────────────────────────────

interface Asked {
  path: string;
  headers: IncomingHttpHeaders;
  /** 보낸 그대로의 JSON */
  body: any;
}

describe('Anthropic API', () => {
  let answer: (res: ServerResponse) => void = () => {};
  let asked: Asked[] = [];
  let baseURL = '';
  const saved = { ...process.env };

  const server = createServer((req, res) => {
    let text = '';
    req.setEncoding('utf8').on('data', (chunk: string) => (text += chunk));
    req.on('end', () => {
      asked.push({ path: req.url!, headers: req.headers, body: text && JSON.parse(text) });
      answer(res);
    });
  });
  const json = (status: number, value: unknown) => (res: ServerResponse) => {
    res.writeHead(status, { 'content-type': 'application/json', 'x-should-retry': 'false' });
    res.end(JSON.stringify(value));
  };
  const message = (stop_reason: string, text?: string) =>
    json(200, {
      id: 'msg_test',
      type: 'message',
      role: 'assistant',
      model: 'claude-opus-5-6',
      content: text === undefined ? [] : [{ type: 'text', text }],
      stop_reason,
      stop_sequence: null,
      usage: { input_tokens: 1, output_tokens: 1 },
    });
  const failure = (status: number, type: string, text = '', error_code?: string) =>
    json(status, { type: 'error', error: { type, message: text, details: { error_code } } });
  const api = () => createClaudeApi({ baseURL, apiKey: 'test-key', authToken: null });

  before(async () => {
    for (const key of Object.keys(process.env)) if (key.startsWith('ANTHROPIC_')) delete process.env[key];
    process.env.ANTHROPIC_CONFIG_DIR = join(tmpdir(), 'seolyajang-no-such-config');
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    baseURL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  beforeEach(() => {
    asked = [];
  });
  after(() => {
    process.env = saved;
    server.closeAllConnections();
    server.close();
  });

  it('묻고 답을 JSON으로 돌려준다. 캐시 표시는 규칙 끝과 기록 끝에만 있다', async () => {
    answer = message('end_turn', JSON.stringify(REPLY));
    assert.deepEqual(await api().ask('claude-opus-5-6', PROMPT, never()), REPLY);
    const { path, headers, body } = asked[0]!;
    const cache_control = { type: 'ephemeral' };
    assert.match(path, /^\/v1\/messages/);
    assert.deepEqual(body.system, [{ type: 'text', text: PROMPT.system, cache_control }]);
    assert.deepEqual(body.messages, [
      {
        role: 'user',
        content: [
          { type: 'text', text: '[1일째 아침]\n' },
          { type: 'text', text: '눈이 내린다\n' },
          { type: 'text', text: '문이 열렸다\n', cache_control },
          { type: 'text', text: PROMPT.brief },
        ],
      },
    ]);
    assert.equal(body.max_tokens, 8000);
    assert.equal(body.output_config.effort, 'low');
    assert.equal(body.output_config.format.type, 'json_schema');
    assert.deepEqual(body.output_config.format.schema.required, ['aside', 'target']);
    assert.equal(body.fallbacks, 'default');
    assert.match(String(headers['anthropic-beta']), /server-side-fallback-2026-07-01/);
    for (const key of ['thinking', 'temperature', 'betas']) assert.ok(!(key in body), key);
  });

  it('Haiku에는 대체 모델을 켜지 않는다', async () => {
    answer = message('end_turn', JSON.stringify(REPLY));
    await api().ask('claude-haiku-5-5', PROMPT, never());
    assert.ok(!('fallbacks' in asked[0]!.body));
    assert.doesNotMatch(String(asked[0]!.headers['anthropic-beta']), /fallback/);
  });

  it('끝까지 하지 않은 답은 쓰지 않는다', async () => {
    const cases: [string, string | undefined, LlmTrouble][] = [
      ['refusal', undefined, 'refused'],
      ['refusal', '{"aside":"말하', 'refused'],
      ['max_tokens', '{"aside":"말하', 'bad_reply'],
      ['schema_enforcement_failed', JSON.stringify(REPLY), 'bad_reply'],
      ['end_turn', '{"aside":"말하', 'bad_reply'],
      ['end_turn', undefined, 'bad_reply'],
    ];
    for (const [stop, text, code] of cases) {
      answer = message(stop, text);
      await assert.rejects(api().ask('claude-opus-5-6', PROMPT, never()), isTrouble(code), stop);
    }
  });

  it('오류를 알맞은 까닭으로 바꾼다', async () => {
    const cases: [number, string, string, LlmTrouble, RegExp, string?][] = [
      [401, 'authentication_error', 'invalid key', 'not_ready', /ant auth login/],
      [403, 'permission_error', '', 'not_ready', /ant auth login/],
      [429, 'rate_limit_error', '', 'limited', /쉬었다가/],
      [429, 'rate_limit_error', '', 'limited', /지출 한도/, 'enforced_spend_limit_reached'],
      [400, 'invalid_request_error', 'You have reached your specified API usage limits.', 'limited', /지출 한도/],
      [529, 'overloaded_error', '', 'limited', /잠시 뒤/],
      [402, 'billing_error', '', 'limited', /크레딧/],
      [400, 'invalid_request_error', 'Your credit balance is too low', 'limited', /크레딧/],
      [400, 'invalid_request_error', 'Output blocked by content filtering policy', 'refused', /답하지/],
      [404, 'not_found_error', '', 'unreachable', /다른 모델/],
      [500, 'api_error', '', 'unreachable', /잠시 뒤/],
    ];
    for (const [status, type, text, code, says, error_code] of cases) {
      answer = failure(status, type, text, error_code);
      await assert.rejects(api().ask('claude-opus-5-6', PROMPT, never()), isTrouble(code, says), String(status));
    }
  });

  it('취소하면 하던 요청을 끊는다', async () => {
    let closed = false;
    answer = (res) => res.on('close', () => (closed = true));
    const control = new AbortController();
    const outcome = assert.rejects(api().ask('claude-opus-5-6', PROMPT, control.signal), isTrouble('cancelled'));
    await until(() => asked.length === 1);
    control.abort();
    await outcome;
    await until(() => closed);
  });

  it('준비됐는지는 모델 목록으로 확인하고, 됐으면 잠깐 기억한다', async () => {
    answer = json(200, { data: [], has_more: false, first_id: null, last_id: null });
    const good = api();
    assert.ok((await good.check(never())).ready);
    assert.ok((await good.check(never())).ready);
    assert.equal(asked.length, 1);
    assert.match(asked[0]!.path, /^\/v1\/models/);
    answer = failure(401, 'authentication_error');
    const bad = await api().check(never());
    assert.deepEqual([bad.ready, bad.command], [false, 'ant auth login']);
  });

  it('자격이 하나도 없으면 요청을 보내지 않는다', async () => {
    const readiness = await createClaudeApi({ baseURL }).check(never());
    assert.deepEqual([readiness.ready, readiness.command], [false, 'ant auth login']);
    await assert.rejects(
      createClaudeApi({ baseURL }).ask('claude-opus-5-6', PROMPT, never()),
      isTrouble('not_ready', /ant auth login/),
    );
    assert.equal(asked.length, 0);
  });
});

// ── 서버 ───────────────────────────────────────────────

describe('로컬 서버', () => {
  let dir = '';
  let url = '';
  let token = '';
  let app: App;
  let asked: { model: string; prompt: Prompt; signal: AbortSignal }[] = [];
  let reply: Backend['ask'];

  const backend: Backend = {
    id: 'claude-code',
    name: '가짜',
    models: [{ id: 'good', name: '좋은 모델', note: '' }],
    check: async () => ({ ready: true, note: '준비됨', command: null }),
    ask: (model, prompt, signal) => {
      asked.push({ model, prompt, signal });
      return reply(model, prompt, signal);
    },
  };

  /** fetch는 Host를 바꿔 보낼 수 없어서 직접 보낸다 */
  function send(path: string, headers: Record<string, string> = {}, method = 'GET', body?: string, to = url) {
    return new Promise<{ status: number; headers: IncomingHttpHeaders; text: string }>((resolve, reject) => {
      const req = request(to + path, { method, headers, agent: false }, (res) => {
        let text = '';
        res.setEncoding('utf8').on('data', (chunk: string) => (text += chunk));
        res.on('end', () => resolve({ status: res.statusCode!, headers: res.headers, text }));
      });
      req.on('error', reject);
      req.end(body);
    });
  }
  const think = (change: object = {}, headers: Record<string, string> = {}) =>
    send(
      '/api/think',
      { 'content-type': 'application/json', [TOKEN_HEADER]: token, ...headers },
      'POST',
      JSON.stringify({ connection: 'claude-code', model: 'good', prompt: PROMPT, ...change }),
    );

  before(async () => {
    dir = mkdtempSync(join(tmpdir(), 'fake-dist-'));
    writeFileSync(join(dir, 'secret.txt'), '비밀');
    mkdirSync(join(dir, 'dist', 'assets'), { recursive: true });
    writeFileSync(join(dir, 'dist', 'index.html'), '<title>설야장</title>');
    writeFileSync(join(dir, 'dist', 'assets', 'a.js'), '1');
    app = await createApp({ backends: [backend], dist: join(dir, 'dist') });
    url = await app.listen(0);
    token = (JSON.parse((await send('/api/status')).text) as ServerStatus).token;
  });
  beforeEach(() => {
    asked = [];
    reply = async () => REPLY;
  });
  after(async () => {
    await app.close();
    rmSync(dir, { recursive: true, force: true });
  });

  it('화면을 내주되 폴더 밖은 내주지 않는다', async () => {
    const page = await send('/');
    assert.deepEqual([page.status, page.headers['content-type']], [200, 'text/html; charset=utf-8']);
    assert.match(page.text, /설야장/);
    assert.equal((await send('/assets/a.js')).headers['content-type'], 'text/javascript; charset=utf-8');
    for (const path of ['/../secret.txt', '/%2e%2e/secret.txt', '/..%2fsecret.txt', '/%', '/%00', '/nothing']) {
      const { status, text } = await send(path);
      assert.equal(status, 404, path);
      assert.doesNotMatch(text, /비밀/);
    }
  });

  it('만들어 둔 화면이 없으면 시작하는 법을 알려 준다', async () => {
    const empty = await createApp({ backends: [], dist: join(dir, 'none') });
    const response = await fetch(await empty.listen(0));
    assert.equal(response.status, 503);
    assert.match(await response.text(), /npm start/);
    await empty.close();
  });

  it('쓰는 중인 포트는 건너뛴다', async () => {
    const taken = Number(new URL(url).port);
    const second = await createApp({ backends: [], dist: dir });
    await assert.rejects(second.listen(taken), { code: 'EADDRINUSE' });
    const port = Number(new URL(await second.listen(taken, 10)).port);
    assert.ok(port > taken && port <= taken + 10);
    await second.close();
  });

  it('연결 목록과 토큰을 알려 준다', async () => {
    const { headers, text } = await send('/api/status');
    const status = JSON.parse(text) as ServerStatus;
    assert.deepEqual(status.connections, [
      { id: 'claude-code', name: '가짜', models: backend.models, ready: true, note: '준비됨', command: null },
    ]);
    assert.ok(status.token.length >= 32);
    assert.equal(headers['access-control-allow-origin'], undefined);
    assert.equal(headers['cache-control'], 'no-store');
  });

  it('우리 화면에서 온 요청만 받는다', async () => {
    const { host, port } = new URL(url);
    const refused: Record<string, string>[] = [
      { host: `evil.example:${port}` },
      { host: '127.0.0.1:1' },
      { host: 'localhost' },
      { origin: 'https://evil.example' },
      { origin: 'null' },
      { origin: `http://localhost:${port}` },
      { 'sec-fetch-site': 'cross-site' },
      { 'sec-fetch-site': 'same-site' },
      { 'sec-fetch-site': 'cross-site', 'sec-fetch-dest': 'document' },
    ];
    for (const headers of refused) {
      assert.equal((await send('/api/status', headers)).status, 403, JSON.stringify(headers));
      assert.equal((await think({}, headers)).status, 403, JSON.stringify(headers));
    }
    assert.equal(asked.length, 0);
    assert.equal((await send('/', { host: 'evil.example' })).status, 403);
    assert.equal((await send('/', { 'sec-fetch-site': 'cross-site', 'sec-fetch-dest': 'iframe' })).status, 403);

    const allowed: Record<string, string>[] = [
      { host: `localhost:${port}`, origin: `http://localhost:${port}`, 'sec-fetch-site': 'same-origin' },
      { origin: `http://${host}`, 'sec-fetch-site': 'none' },
    ];
    for (const headers of allowed) assert.equal((await think({}, headers)).status, 200, JSON.stringify(headers));
    // 다른 사이트에 있는 링크를 눌러서 여는 것은 괜찮다
    assert.equal((await send('/', { 'sec-fetch-site': 'cross-site', 'sec-fetch-dest': 'document' })).status, 200);
  });

  it('80번에서는 브라우저가 포트를 빼고 보내는 것을 안다', async (t) => {
    // 80번은 아무나 열 수 없다. 다른 포트를 열어 두고 80번으로 여기게 한다
    const address = t.mock.method(Server.prototype, 'address', () => ({ port: 80 }));
    const web = await createApp({ backends: [], dist: join(dir, 'dist') });
    t.after(() => web.close());
    assert.equal(await web.listen(0), 'http://127.0.0.1:80');
    address.mock.restore();
    const { port } = (address.mock.calls[0]!.this as Server).address() as AddressInfo;
    const statusOf = async (headers: Record<string, string>) =>
      (await send('/api/status', headers, 'GET', undefined, `http://127.0.0.1:${port}`)).status;
    for (const host of ['127.0.0.1', 'localhost']) {
      assert.equal(await statusOf({ host, origin: `http://${host}` }), 200, host);
    }
    for (const host of ['evil.example', '127.0.0.1:8080']) assert.equal(await statusOf({ host }), 403, host);
  });

  it('토큰, 형식, 크기, 모델, 모양을 본다', async () => {
    assert.equal((await think({}, { [TOKEN_HEADER]: 'x'.repeat(token.length) })).status, 401);
    assert.equal((await think({}, { [TOKEN_HEADER]: '' })).status, 401);
    assert.equal((await think({}, { 'content-type': 'text/plain' })).status, 415);
    assert.equal((await send('/api/think')).status, 404);
    assert.equal((await think({ prompt: { ...PROMPT, brief: 'x'.repeat(512 * 1024) } })).status, 413);
    const wrong: object[] = [
      { model: 'bad' },
      { connection: 'api' },
      { prompt: null },
      { prompt: { ...PROMPT, shape: 'toString' } },
      { prompt: { ...PROMPT, record: [1] } },
    ];
    for (const change of wrong) assert.equal((await think(change)).status, 400, JSON.stringify(change));
    assert.equal(asked.length, 0);
    const { status, text } = await think();
    assert.deepEqual([status, JSON.parse(text)], [200, REPLY]);
    assert.deepEqual(asked[0]!.prompt, PROMPT);
  });

  it('실패는 까닭과 함께 돌려주고, 뜻밖의 오류는 속을 드러내지 않는다', async (t) => {
    reply = async () => {
      throw new LlmError('limited', '한도예요.');
    };
    assert.deepEqual(JSON.parse((await think()).text), { code: 'limited', message: '한도예요.' });
    const log = t.mock.method(console, 'error', () => {});
    reply = async (_, prompt) => {
      throw new Error(prompt.brief);
    };
    const { status, text } = await think();
    assert.equal(status, 500);
    assert.doesNotMatch(text + JSON.stringify(log.mock.calls.map((call) => call.arguments)), /오필승/);
  });

  it('화면이 끊으면 AI 요청도 멈춘다', async () => {
    reply = (_, __, signal) => new Promise((resolve) => signal.addEventListener('abort', resolve));
    const control = new AbortController();
    const outcome = assert.rejects(
      fetch(`${url}/api/think`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', [TOKEN_HEADER]: token },
        body: JSON.stringify({ connection: 'claude-code', model: 'good', prompt: PROMPT }),
        signal: control.signal,
      }),
    );
    await until(() => asked.length === 1);
    assert.ok(!asked[0]!.signal.aborted);
    control.abort();
    await outcome;
    await until(() => asked[0]!.signal.aborted);
  });

  it('서버를 끄면 하던 일을 멈추고, 뒷정리를 기다린다', async () => {
    const closing = await createApp({ backends: [backend], dist: dir });
    const address = await closing.listen(0);
    let cleaned = false;
    reply = (_, __, signal) =>
      new Promise((_resolve, reject) => {
        signal.addEventListener('abort', async () => {
          await sleep(50);
          cleaned = true;
          reject(new LlmError('cancelled', ''));
        });
      });
    const status = (await (await fetch(`${address}/api/status`)).json()) as ServerStatus;
    const pending = fetch(`${address}/api/think`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', [TOKEN_HEADER]: status.token },
      body: JSON.stringify({ connection: 'claude-code', model: 'good', prompt: PROMPT }),
    }).catch(() => null);
    await until(() => asked.length === 1);
    await closing.close();
    assert.ok(cleaned);
    await pending;
  });
});
