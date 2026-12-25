// Anthropic API에 직접 묻는다. 키나 로그인은 SDK가 알아서 찾고, 우리 코드는 그 값을 만지지 않는다.

import Anthropic, { type ClientOptions } from '@anthropic-ai/sdk';
import { jsonSchemaOutputFormat } from '@anthropic-ai/sdk/helpers/json-schema';
import type { Model } from '../llm/connections.ts';
import { cancelled, LlmError, type Prompt } from '../llm/llm.ts';
import { SCHEMAS } from '../minds/schemas.ts';
import { ANSWER_MS, tooSlow, type Backend, type Readiness } from './backend.ts';

const CHECK_MS = 4000;
const REMEMBER_MS = 60_000;
const MAX_TOKENS = 8000;

interface ApiModel extends Model {
  /** 안전 장치가 막으면 서버가 다른 모델로 이어 주는지 */
  fallback: boolean;
}

const MODELS: ApiModel[] = [
  { id: 'claude-opus-5-6', name: 'Opus 5.6', note: '가장 능청스러워요 (100만 토큰당 $4/$20)', fallback: true },
  { id: 'claude-sonnet-5-6', name: 'Sonnet 5.6', note: '연기도 빠르기도 고루 좋아요 (100만 토큰당 $2/$10)', fallback: true },
  { id: 'claude-haiku-5-5', name: 'Haiku 5.5', note: '가장 빨라요 (100만 토큰당 $0.10/$0.50)', fallback: false },
];

const cache_control = { type: 'ephemeral' } as const;

/** 앞에서부터 똑같은 데까지만 다시 쓰인다. 그래서 규칙, 기록, 이 인물만의 것 차례로 둔다 */
function requestFor(model: string, prompt: Prompt): Anthropic.Beta.MessageCreateParamsNonStreaming {
  const last = prompt.record.length - 1;
  const record = prompt.record.map((line, i): Anthropic.Beta.BetaTextBlockParam => {
    return { type: 'text', text: `${line}\n`, ...(i === last && { cache_control }) };
  });
  const { fallback } = MODELS.find((one) => one.id === model)!;
  return {
    model,
    max_tokens: MAX_TOKENS,
    system: [{ type: 'text', text: prompt.system, cache_control }],
    messages: [{ role: 'user', content: [...record, { type: 'text', text: prompt.brief }] }],
    output_config: { effort: 'low', format: formatFor(prompt) },
    ...(fallback && { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' }),
  };
}

function formatFor(prompt: Prompt) {
  return jsonSchemaOutputFormat(SCHEMAS[prompt.shape] as { type: 'object' });
}

const refused = () => new LlmError('refused', 'Claude가 이 장면에는 답하지 않겠다고 했어요.');

/** parse()는 멈춘 까닭을 보기 전에 JSON부터 읽다가 던진다. 그래서 까닭을 먼저 보고 읽는다 */
function readMessage(message: Anthropic.Beta.BetaMessage, prompt: Prompt): unknown {
  if (message.stop_reason === 'refusal') throw refused();
  const text = message.content.findLast((block) => block.type === 'text')?.text;
  if (message.stop_reason === 'end_turn' && text !== undefined) {
    try {
      return formatFor(prompt).parse(text);
    } catch {
      // 아래에서 함께 다룬다
    }
  }
  throw new LlmError('bad_reply', 'AI의 답이 약속한 모양이 아니에요.');
}

/** 크레딧이 모자라면 402지만, 400에 글로만 알려 줄 때도 있다 */
function isBilling(error: InstanceType<typeof Anthropic.APIError>): boolean {
  if (error instanceof Anthropic.PaymentRequiredError || error.type === 'billing_error') return true;
  return error instanceof Anthropic.BadRequestError && /credit balance/i.test(error.message);
}

/** 콘솔에서 스스로 건 한도에 닿으면 429가 아니라 400에 글로만 알려 준다 */
function isSpendLimit(error: InstanceType<typeof Anthropic.APIError>): boolean {
  if (error.errorCode?.includes('spend_limit')) return true;
  return error instanceof Anthropic.BadRequestError && /api usage limits/i.test(error.message);
}

function troubleFrom(error: unknown): LlmError {
  if (error instanceof LlmError) return error;
  if (!(error instanceof Anthropic.APIError)) {
    // 자격을 찾거나 새로 받다가 실패하면 APIError가 아닌 AnthropicError로 온다
    return error instanceof Anthropic.AnthropicError
      ? new LlmError(
          'not_ready',
          'Anthropic API에 로그인되어 있지 않아요. 터미널에서 ant auth login으로 로그인한 다음 다시 시도해 주세요.',
        )
      : new LlmError('unreachable', 'Anthropic API를 부르지 못했어요. 잠시 뒤에 다시 시도해 주세요.');
  }
  if (isBilling(error)) {
    return new LlmError('limited', 'Anthropic API 크레딧이 모자라요. 콘솔에서 크레딧을 채운 다음 다시 시도해 주세요.');
  }
  if (isSpendLimit(error)) {
    return new LlmError(
      'limited',
      'Anthropic API의 지출 한도에 닿았어요. 콘솔에서 한도를 올리거나 풀릴 때까지 기다려 주세요.',
    );
  }
  // 답이 내용 필터에 걸리면 멈춘 까닭(stop_reason)이 아니라 400으로 온다
  if (error instanceof Anthropic.BadRequestError && /content filtering policy/i.test(error.message)) return refused();
  if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) {
    return new LlmError(
      'not_ready',
      'Anthropic API가 이 키나 로그인을 받아 주지 않아요. 키를 확인하거나 ant auth login으로 다시 로그인해 주세요.',
    );
  }
  if (error instanceof Anthropic.RateLimitError) {
    return new LlmError('limited', 'Anthropic API를 너무 자주 불렀어요. 1분쯤 쉬었다가 다시 시도해 주세요.');
  }
  if (error instanceof Anthropic.OverloadedError) {
    return new LlmError('limited', '지금 Claude를 찾는 사람이 많아요. 잠시 뒤에 다시 시도해 주세요.');
  }
  if (error instanceof Anthropic.APIConnectionError) {
    return new LlmError('unreachable', 'Anthropic API에 닿지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.');
  }
  if (error instanceof Anthropic.InternalServerError) {
    return new LlmError('unreachable', 'Anthropic API에 잠깐 문제가 생겼어요. 잠시 뒤에 다시 시도해 주세요.');
  }
  return new LlmError(
    'unreachable',
    'Anthropic API가 이 모델로는 답할 수 없다고 했어요. 처음 화면으로 나가서 다른 모델을 골라 주세요.',
  );
}

const READY: Readiness = {
  ready: true,
  note: '이 컴퓨터에 있는 API 키나 로그인으로 답해요. 쓴 만큼 요금이 나가요.',
  command: null,
};

function notReady(error: unknown): Readiness {
  if (error instanceof Anthropic.CredentialsError) {
    return {
      ready: false,
      note: 'API 키가 없어요. ant로 로그인하거나, ANTHROPIC_API_KEY를 넣고 서버를 다시 시작하세요.',
      command: 'ant auth login',
    };
  }
  const { code, message } = troubleFrom(error);
  if (code !== 'not_ready') return { ready: false, note: message, command: null };
  // 곁에 명령이 함께 보이므로 하는 법까지 되풀이하지 않는다
  return { ready: false, note: `${message.split('. ')[0]}.`, command: 'ant auth login' };
}

/** options는 시험에서 가짜 서버를 가리킬 때 쓴다 */
export function createClaudeApi(options: ClientOptions = {}): Backend {
  // 로그 수준을 못 박는다. ANTHROPIC_LOG=debug면 프롬프트가 통째로 찍힌다
  const connect = () => new Anthropic({ logLevel: 'warn', timeout: ANSWER_MS, ...options });
  /** 자격은 만들 때 한 번 찾는다. 그래서 로그인 문제가 생기면 버리고 새로 만든다 */
  let client: Anthropic | null = null;
  let readyUntil = 0;

  const forget = () => {
    client = null;
    readyUntil = 0;
  };

  return {
    id: 'api',
    name: 'Anthropic API',
    models: MODELS.map(({ id, name, note }) => ({ id, name, note })),

    async check(signal) {
      if (Date.now() < readyUntil) return READY;
      try {
        const fresh = connect();
        // 자격이 하나도 없으면 SDK가 요청을 보내지 않고 던진다
        const quick = AbortSignal.any([signal, AbortSignal.timeout(CHECK_MS)]);
        await fresh.models.list({ limit: 1 }, { signal: quick, maxRetries: 0 });
        client = fresh;
        readyUntil = Date.now() + REMEMBER_MS;
        return READY;
      } catch (error) {
        return notReady(error instanceof Anthropic.APIUserAbortError ? tooSlow() : error);
      }
    },

    async ask(model, prompt, signal) {
      const deadline = AbortSignal.any([signal, AbortSignal.timeout(ANSWER_MS)]);
      try {
        client ??= connect();
        return readMessage(
          await client.beta.messages.create(requestFor(model, prompt), { signal: deadline }),
          prompt,
        );
      } catch (error) {
        if (signal.aborted) throw cancelled();
        if (deadline.aborted) throw tooSlow();
        const trouble = troubleFrom(error);
        if (trouble.code === 'not_ready') forget();
        throw trouble;
      }
    },
  };
}
