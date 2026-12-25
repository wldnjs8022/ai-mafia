// 이 게임이 claude.ai 아티팩트로 열렸을 때, 보고 있는 사람의 계정으로 Claude에게 묻는다.

import { SCHEMAS } from '../minds/schemas.ts';
import type { Connection, Model } from './connections.ts';
import { cancelled, LlmError, type LlmTrouble, type Prompt } from './llm.ts';
import { createQueue } from './queue.ts';

/** 얼마나 생각하고 답할지. effort를 비우면 claude.ai가 정해 둔 만큼이다 */
interface Depth {
  modelTier: 'default' | 'complex';
  effort?: 'low';
}

interface Sample {
  json(input: string, options: { cache: false; signal: AbortSignal } & Partial<Depth>): Promise<unknown>;
}

interface ClaudePage {
  use?: (capability: 'sample') => Promise<Sample | null>;
}

/** 쓸 수 없는 화면에서는 1분 넘게 답이 없을 수도 있다 */
const FIND_MS = 12_000;
/** 한 사람 몫으로는 두어 개만 함께 돌고, 몇 개 넘게 밀리면 거절된다. 투표 때는 여섯이 한꺼번에 묻는다 */
const AT_ONCE = 2;

/** 첫 번째가 처음에 골라져 있다. 저장된 판이 id로 찾으므로 있던 id는 바꾸지 않는다 */
const MODELS: (Model & { depth: Depth })[] = [
  { id: 'fast', name: '빠르게', note: '짧게 생각하고 말해요', depth: { modelTier: 'default', effort: 'low' } },
  { id: 'default', name: '보통', note: '말하기 전에 더 따져 봐요', depth: { modelTier: 'default' } },
  { id: 'complex', name: '깊이 생각하기', note: '가장 능청스럽지만 느려요', depth: { modelTier: 'complex' } },
];

/** system 자리가 따로 없어서 한 글로 잇는다 */
function textOf(prompt: Prompt): string {
  return [
    prompt.system,
    prompt.record.join('\n'),
    prompt.brief,
    `# 답의 모양\n아래 JSON 스키마에 맞는 JSON 하나만 적는다. 앞뒤에 다른 글을 붙이지 않는다.\n${JSON.stringify(
      SCHEMAS[prompt.shape],
    )}`,
  ].join('\n\n');
}

const NOT_ALLOWED: [LlmTrouble, string] = [
  'not_ready',
  '이 페이지에서 Claude를 쓰도록 허락되지 않았어요. 페이지를 새로 열고 Claude 사용을 허락해 주세요.',
];
const DISABLED: [LlmTrouble, string] = [
  'not_ready',
  '이 계정이나 화면에서는 Claude를 쓸 수 없어요. 대본으로 이어 가거나 다른 계정으로 열어 주세요.',
];
const ODD_REPLY: [LlmTrouble, string] = ['bad_reply', 'AI의 답이 약속한 모양이 아니에요.'];

const TROUBLES: Record<string, [LlmTrouble, string]> = {
  not_granted: NOT_ALLOWED,
  sampling_disabled: DISABLED,
  not_declared: DISABLED,
  capability_disabled: DISABLED,
  capability_removed: DISABLED,
  session_expired: ['not_ready', 'claude.ai 로그인이 풀렸어요. 다시 로그인한 다음 시도해 주세요.'],
  rate_limited: ['limited', 'Claude를 너무 자주 불렀어요. 조금 뒤에 다시 시도하면 돼요.'],
  usage_limit: ['limited', 'Claude 사용 한도를 다 썼어요. 한도가 풀릴 때까지 기다리거나 대본으로 이어 가 주세요.'],
  refused: ['refused', 'Claude가 이 장면에는 답하지 않겠다고 했어요.'],
  invalid_json: ODD_REPLY,
  empty_completion: ODD_REPLY,
  prompt_too_large: ['unreachable', '이야기가 너무 길어져서 Claude에게 다 전할 수 없어요. 대본으로 이어 가 주세요.'],
};

function troubleFrom(error: unknown): LlmError {
  const { code, reason } = (error ?? {}) as { code?: unknown; reason?: unknown };
  // 쓸 수 있는 양을 다 쓴 것도 rate_limited로 온다. 잠깐 몰린 것과는 reason으로만 갈린다
  const key = reason === 'usage_limit' ? reason : String(code);
  const known = Object.hasOwn(TROUBLES, key) ? TROUBLES[key] : undefined;
  return new LlmError(...(known ?? ['unreachable', 'Claude와 연결이 끊겼어요. 잠시 뒤에 다시 시도해 주세요.']));
}

async function findSample(): Promise<Sample | null> {
  const page = (globalThis as { claude?: ClaudePage }).claude;
  if (!page?.use) return null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const late = new Promise<null>((resolve) => (timer = setTimeout(resolve, FIND_MS, null)));
    return await Promise.race([page.use('sample'), late]);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** claude.ai 안이 아니면 빈 배열 */
export async function findPageConnections(): Promise<Connection[]> {
  const sample = await findSample();
  if (!sample) return [];
  const queue = createQueue(AT_ONCE);
  return [
    {
      id: 'page',
      name: 'claude.ai',
      ready: true,
      note: '보고 있는 사람의 Claude 계정 사용량으로 답해요. 처음 부를 때 허락을 물어봐요.',
      command: null,
      models: MODELS.map(({ id, name, note }) => ({ id, name, note })),
      open: (model) => ({
        async ask(prompt, signal) {
          const depth = MODELS.find((one) => one.id === model)?.depth;
          try {
            return await queue(signal, () => sample.json(textOf(prompt), { cache: false, signal, ...depth }));
          } catch (error) {
            throw signal.aborted ? cancelled() : troubleFrom(error);
          }
        },
      }),
    },
  ];
}
