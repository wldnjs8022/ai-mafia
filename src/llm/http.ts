// 로컬 서버를 거쳐 AI에게 묻는다. 어떤 연결이 있는지, 준비됐는지는 모두 서버가 알려 준다.

import type { Connection } from './connections.ts';
import { cancelled, LlmError, type Llm, type LlmTrouble, type Prompt } from './llm.ts';

/** 서버를 켤 때마다 새로 만드는 토큰을 여기에 담아 보낸다 */
export const TOKEN_HEADER = 'x-seolyajang-token';

/** GET api/status의 답 */
export interface ServerStatus {
  token: string;
  connections: Omit<Connection, 'open'>[];
}

/** POST api/think에 보내는 것 */
export interface ThinkRequest {
  connection: string;
  model: string;
  prompt: Prompt;
}

/** 실패했을 때 서버가 돌려주는 것 */
export interface ServerTrouble {
  code: LlmTrouble;
  message: string;
}

const STATUS_MS = 10_000;

/** 토큰이 맞지 않는다는 상태 코드 */
const STALE = 401;

let token = '';

async function askStatus(signal?: AbortSignal): Promise<ServerStatus | null> {
  // AbortSignal.any가 하는 일이지만 사파리는 17.4부터 안다
  const either = new AbortController();
  const stop = () => either.abort();
  const timer = setTimeout(stop, STATUS_MS);
  signal?.addEventListener('abort', stop);
  if (signal?.aborted) stop();
  try {
    const response = await fetch('api/status', { signal: either.signal, priority: 'high' });
    if (!response.ok) return null;
    const status = (await response.json()) as Partial<ServerStatus> | null;
    if (typeof status?.token !== 'string' || !Array.isArray(status.connections)) return null;
    token = status.token;
    return status as ServerStatus;
  } catch {
    // 서버 없이 열렸다
    return null;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', stop);
  }
}

function post(body: string, signal: AbortSignal): Promise<Response> {
  return fetch('api/think', {
    method: 'POST',
    headers: { 'content-type': 'application/json', [TOKEN_HEADER]: token },
    body,
    signal,
  });
}

const CODES: Record<LlmTrouble, true> = {
  not_ready: true,
  limited: true,
  refused: true,
  bad_reply: true,
  unreachable: true,
  cancelled: true,
};

async function troubleFrom(response: Response): Promise<LlmError> {
  const trouble = (await response.json()) as Partial<ServerTrouble> | null;
  if (!trouble?.code || !Object.hasOwn(CODES, trouble.code)) throw new Error('서버의 답이 아니다');
  return new LlmError(trouble.code, String(trouble.message));
}

async function think(request: ThinkRequest, signal: AbortSignal): Promise<unknown> {
  const body = JSON.stringify(request);
  try {
    let response = await post(body, signal);
    // 화면을 열어 둔 채 서버를 다시 켰다. 새 토큰을 받아 이어 간다
    if (response.status === STALE && (await askStatus(signal))) response = await post(body, signal);
    if (response.ok) return await response.json();
    throw await troubleFrom(response);
  } catch (error) {
    if (signal.aborted) throw cancelled();
    // 우리가 그만두지 않았는데 온 취소는 서버가 꺼지면서 보낸 것이다
    if (error instanceof LlmError && error.code !== 'cancelled') throw error;
    throw new LlmError(
      'unreachable',
      '게임 서버와 연결이 끊겼어요. 터미널에서 npm start로 서버를 다시 켜고 시도해 주세요.',
    );
  }
}

/** 서버가 없으면 빈 배열 */
export async function findServerConnections(): Promise<Connection[]> {
  const status = await askStatus();
  if (!status) return [];
  return status.connections.map((connection) => ({
    ...connection,
    open: (model): Llm => ({
      ask: (prompt, signal) => think({ connection: connection.id, model, prompt }, signal),
    }),
  }));
}
