// 이 컴퓨터에 깔린 Claude Code에게 묻는다. 로그인은 사용자가 해 둔 것을 그대로 쓰고, 우리는 들여다보지 않는다.

import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { cancelled, LlmError, type Prompt } from '../llm/llm.ts';
import { createQueue } from '../llm/queue.ts';
import { SCHEMAS } from '../minds/schemas.ts';
import { ANSWER_MS, tooSlow, type Backend, type Readiness } from './backend.ts';
import { run, type Output } from './child.ts';

const CHECK_MS = 5000;
const AT_ONCE = 4;

/** 넘겨주는 환경 변수는 이것뿐이다. API 키가 섞여 들어가면 요금이 엉뚱한 데로 나간다 */
const PASSED = [
  'HOME',
  'USER',
  'LOGNAME',
  'PATH',
  'LANG',
  'LC_ALL',
  'LC_CTYPE',
  'TERM',
  'TMPDIR',
  // 로그인을 다른 폴더에 해 둔 사람
  'CLAUDE_CONFIG_DIR',
  // 회사 망. 소문자로만 적어 두는 사람이 많다
  'HTTPS_PROXY',
  'HTTP_PROXY',
  'NO_PROXY',
  'https_proxy',
  'http_proxy',
  'no_proxy',
  'NODE_EXTRA_CA_CERTS',
  // Windows
  'USERPROFILE',
  'APPDATA',
  'LOCALAPPDATA',
  'SystemRoot',
  'ComSpec',
  'PATHEXT',
  'TEMP',
  'TMP',
];

/** "Failed to refresh OAuth token"은 함께 띄운 claude끼리 토큰을 새로 받다가 겹친 것이다. 다시 하면 되므로 뺀다 */
const LOGIN =
  /not logged in|\/login|login expired|failed to authenticate|(?<!failed to refresh )oauth|invalid_grant|refresh token|invalid api key|\b401\b/i;
const LIMIT =
  /(usage|rate|session|weekly|spend(ing)?) limit|limit reached|hit your .{0,20}limit|out of (extra )?usage|shared budget|too many requests|\b429\b/i;
/** 모델 하나의 한도만 다 쓴 것. 다른 모델은 아직 답한다 */
const MODEL_LIMIT = /(opus|sonnet) limit/i;
const CREDIT = /credit balance/i;
const OVERLOADED = /overloaded|high load|temporarily limiting|request rejected \(429\)|\b529\b/i;
const REFUSED =
  /usage policy|unable to respond to this request|safeguards flagged|can't help with this|content filtering policy|legal\/aup/i;
/** 사용량을 따로 사야 쓸 수 있는 모델도 여기다. 한도를 다 쓴 것이 아니라 그 모델만 못 쓴다 */
const NO_MODEL =
  /selected model|model.{0,40}(not found|not exist|not available)|not available with the|requires usage credits|data retention enabled/i;
const OUTDATED =
  /unknown (option|command)|does not support this model|older than the minimum version|or later is required|needs an update/i;

interface Result {
  is_error?: unknown;
  subtype?: unknown;
  result?: unknown;
  structured_output?: unknown;
}

/**
 * 깔려 있지 않을 때 보여 주는 것. 윈도우의 npm은 claude.cmd를 까는데, 그것은 쉘을 거쳐야만 뜨고
 * 쉘을 거치면 빈 인자와 JSON이 깨진다. 그래서 claude.exe가 깔리는 공식 설치 명령을 알려 준다.
 * 그 설치는 PATH를 고쳐 주지 않고, 켜져 있는 서버는 바뀐 PATH를 모른다. https://code.claude.com/docs/en/setup
 */
const INSTALL =
  process.platform === 'win32'
    ? {
        command: 'irm https://claude.ai/install.ps1 | iex',
        how: 'npm으로 깐 것은 쓸 수 없어요. PowerShell에서 설치하고, PATH를 고치라는 말이 나오면 그대로 한 다음, 새 터미널에서 서버를 다시 켜 주세요.',
      }
    : {
        command: 'npm install -g @anthropic-ai/claude-code',
        how: '설치하고 로그인하면 쓰던 Claude 계정으로 바로 할 수 있어요.',
      };

const missing = () =>
  new LlmError('not_ready', `Claude Code를 찾지 못했어요. ${INSTALL.how} 설치 명령: ${INSTALL.command}`);

function troubleFrom(text: string): LlmError {
  // 버전 번호에 든 401이나 429를 상태 코드로 읽지 않도록 먼저 본다
  if (OUTDATED.test(text)) {
    return new LlmError(
      'unreachable',
      'Claude Code가 오래된 버전이에요. 터미널에서 claude update를 실행한 다음 다시 시도해 주세요.',
    );
  }
  // 요금제에 없는 모델이라고 할 때도 /login을 해 보라는 말이 붙어 온다
  if (NO_MODEL.test(text)) {
    return new LlmError('unreachable', '이 계정으로는 고른 모델을 쓸 수 없어요. 처음 화면으로 나가서 다른 모델을 골라 주세요.');
  }
  if (LOGIN.test(text)) {
    return new LlmError(
      'not_ready',
      'Claude Code의 로그인이 풀렸어요. 터미널에서 claude를 연 다음 /login을 입력해 로그인하고 다시 시도해 주세요.',
    );
  }
  if (CREDIT.test(text)) {
    return new LlmError('limited', 'Claude 계정의 크레딧이 모자라요. 크레딧을 채운 다음 다시 시도해 주세요.');
  }
  // 잠깐 몰린 것이라고 할 때도 "not your usage limit"이라는 말이 붙어 온다
  if (OVERLOADED.test(text)) {
    return new LlmError('limited', '지금 Claude를 찾는 사람이 많아요. 잠시 뒤에 다시 시도해 주세요.');
  }
  if (MODEL_LIMIT.test(text)) {
    return new LlmError('limited', '고른 모델의 한도를 다 썼어요. 처음 화면으로 나가서 다른 모델을 고르면 이어 할 수 있어요.');
  }
  if (LIMIT.test(text)) {
    return new LlmError(
      'limited',
      'Claude 사용 한도를 다 썼어요. 언제 풀리는지는 터미널에서 claude를 열고 /usage를 입력하면 볼 수 있어요.',
    );
  }
  if (REFUSED.test(text)) return new LlmError('refused', 'Claude가 이 장면에는 답하지 않겠다고 했어요.');
  return new LlmError(
    'unreachable',
    'Claude Code가 답을 가져오지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요. 계속 안 되면 터미널에서 claude를 열어 무슨 말이 나오는지 보세요.',
  );
}

function parseObject(text: string): Record<string, unknown> | null {
  try {
    const value: unknown = JSON.parse(text);
    return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function readResult({ code, stdout, stderr }: Output): unknown {
  // 예전에 '자세한 출력'(verbose)을 켜 둔 사람에게는 오간 메시지가 모두 배열로 온다. 마지막 것이 답이다
  const all: unknown = parseObject(stdout);
  const result: Result | null = (Array.isArray(all) ? all.findLast((one) => one?.type === 'result') : all) ?? null;
  if (!result) throw troubleFrom(`${stderr}\n${stdout}`);
  // subtype이 "success"여도 is_error가 true면 실패다. 그때는 result에 오류 글이 들어 있다
  if (result.is_error || code !== 0) {
    if (String(result.subtype).includes('structured_output')) {
      throw new LlmError('bad_reply', 'AI의 답이 약속한 모양이 아니에요.');
    }
    throw troubleFrom(`${String(result.result ?? '')}\n${stderr}`);
  }
  if (result.structured_output === undefined || result.structured_output === null) {
    throw new LlmError('bad_reply', 'AI의 답이 약속한 모양이 아니에요.');
  }
  return result.structured_output;
}

/** 빈 폴더에서 돌린다. 이 프로젝트의 파일이나 설정이 답에 섞이지 않게 한다 */
async function runClaude(args: string[], input: string, signal: AbortSignal): Promise<Output> {
  const cwd = await mkdtemp(join(tmpdir(), 'seolyajang-'));
  const env = Object.fromEntries(PASSED.flatMap((key) => (process.env[key] ? [[key, process.env[key]]] : [])));
  try {
    return await run('claude', args, { cwd, env, input, signal });
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
}

/** 임시 폴더를 만들지 못해도 ENOENT라서, 띄우다가 난 것인지도 본다 */
const isMissing = ({ code, syscall }: NodeJS.ErrnoException) => code === 'ENOENT' && syscall?.startsWith('spawn');

async function check(signal: AbortSignal): Promise<Readiness> {
  const deadline = AbortSignal.any([signal, AbortSignal.timeout(CHECK_MS)]);
  let status: Record<string, unknown> | null;
  try {
    // 물을 때처럼 사용자 설정을 빼고 본다. 설정으로만 되는 연결을 준비됐다고 하면 첫 차례에서 막힌다
    const output = await runClaude(['--setting-sources', '', 'auth', 'status'], '', deadline);
    status = parseObject(output.stdout);
  } catch (error) {
    return isMissing(error as NodeJS.ErrnoException)
      ? { ready: false, note: `아직 이 컴퓨터에 없어요. ${INSTALL.how}`, command: INSTALL.command }
      : { ready: false, note: 'Claude Code를 실행하지 못했어요.', command: 'claude' };
  }
  if (status?.loggedIn === true) {
    return { ready: true, note: '이 컴퓨터에 로그인해 둔 Claude 계정의 사용량으로 답해요.', command: null };
  }
  if (status?.loggedIn === false) {
    return { ready: false, note: '로그인이 필요해요. claude를 연 다음 /login을 입력하세요.', command: 'claude' };
  }
  return deadline.aborted
    ? { ready: false, note: '확인하는 데 너무 오래 걸려요. claude를 한 번 열어 보세요.', command: 'claude' }
    : { ready: false, note: '오래된 버전이라 로그인을 확인할 수 없어요. 업데이트해 주세요.', command: 'claude update' };
}

function argsFor(model: string, prompt: Prompt): string[] {
  return [
    ['-p'],
    ['--model', model],
    ['--effort', 'low'],
    ['--tools', ''],
    ['--strict-mcp-config'],
    ['--setting-sources', ''],
    ['--disable-slash-commands'],
    ['--no-session-persistence'],
    ['--system-prompt', prompt.system],
    ['--output-format', 'json'],
    ['--json-schema', JSON.stringify(SCHEMAS[prompt.shape])],
  ].flat();
}

export function createClaudeCode(answerMs: number = ANSWER_MS): Backend {
  const queue = createQueue(AT_ONCE);
  return {
    id: 'claude-code',
    name: 'Claude Code',
    models: [
      { id: 'claude-opus-5-6', name: 'Opus 5.6', note: '가장 능청스러워요' },
      { id: 'claude-sonnet-5-6', name: 'Sonnet 5.6', note: '연기도 빠르기도 고루 좋아요' },
      { id: 'claude-haiku-5-5', name: 'Haiku 5.5', note: '가장 빨라요' },
    ],
    check,
    ask: (model, prompt, signal) =>
      queue(signal, async () => {
        const deadline = AbortSignal.any([signal, AbortSignal.timeout(answerMs)]);
        let output: Output;
        try {
          output = await runClaude(argsFor(model, prompt), [...prompt.record, '', prompt.brief].join('\n'), deadline);
        } catch (error) {
          throw isMissing(error as NodeJS.ErrnoException) ? missing() : troubleFrom('');
        }
        if (signal.aborted) throw cancelled();
        if (deadline.aborted) throw tooSlow();
        return readResult(output);
      }),
  };
}
