// 로컬 서버. 화면을 내주고, 화면이 건넨 말을 AI에게 전한다. 게임이 어떻게 되어 가는지는 모른다.
//
// 이 서버를 부르면 사용자의 계정으로 AI를 쓰게 된다. 그래서 다른 웹사이트가 브라우저를 시켜
// 몰래 부르지 못하도록 어디서 온 요청인지를 먼저 본다.

import { randomBytes, timingSafeEqual } from 'node:crypto';
import { once } from 'node:events';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { TOKEN_HEADER, type ServerStatus, type ServerTrouble, type ThinkRequest } from '../llm/http.ts';
import { LlmError, type LlmTrouble, type Prompt } from '../llm/llm.ts';
import { SCHEMAS } from '../minds/schemas.ts';
import type { Backend } from './backend.ts';
import { serveStatic } from './static.ts';

const MAX_BODY = 512 * 1024;
const HOST = '127.0.0.1';

export type Handler = (req: IncomingMessage, res: ServerResponse) => unknown;

export interface AppOptions {
  backends: Backend[];
  /** 빌드해 둔 화면이 있는 폴더 */
  dist: string;
  /** 있으면 dist 대신 화면을 내준다. 개발할 때 Vite가 들어온다 */
  pages?: (server: Server) => Promise<{ handle: Handler; close(): Promise<void> }>;
}

export interface App {
  /** 첫 포트가 쓰는 중이면 extra개까지 다음 포트를 더 시도한다 */
  listen(port: number, extra?: number): Promise<string>;
  /** 하던 요청을 모두 멈추고, 뒷정리가 끝나면 끝난다 */
  close(): Promise<void>;
}

/** 요청이 잘못됐다. AI에게는 닿지도 않았다 */
class Rejected extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const HTTP_STATUS: Record<LlmTrouble, number> = {
  not_ready: 503,
  limited: 429,
  refused: 422,
  bad_reply: 502,
  unreachable: 502,
  cancelled: 499,
};

function send(res: ServerResponse, status: number, value: unknown): void {
  if (res.destroyed || res.headersSent) return;
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'cross-origin-resource-policy': 'same-origin',
  });
  res.end(JSON.stringify(value));
}

function sendTrouble(res: ServerResponse, error: unknown): void {
  const reply = (status: number, code: LlmTrouble, message: string) =>
    send(res, status, { code, message } satisfies ServerTrouble);
  if (error instanceof LlmError) return reply(HTTP_STATUS[error.code], error.code, error.message);
  if (error instanceof Rejected) return reply(error.status, 'unreachable', error.message);
  // 오류 글에 프롬프트가 섞여 있을 수 있어서 이름만 남긴다
  console.error(`서버에서 뜻밖의 오류가 났어요: ${error instanceof Error ? error.name : typeof error}`);
  reply(500, 'unreachable', '게임 서버에 문제가 생겼어요. 터미널에서 서버를 껐다가 다시 켜 주세요.');
}

/** 우리 화면에서 온 요청인지. 다른 사이트의 이름으로 이 컴퓨터를 가리키는 수법(DNS 리바인딩)은 Host에서 걸린다 */
function checkSource(req: IncomingMessage, port: number, api: boolean): void {
  const { host = '', origin } = req.headers;
  const site = req.headers['sec-fetch-site'];
  // 80번처럼 기본 포트에서는 브라우저가 포트를 빼고 보낸다
  const known = [HOST, 'localhost'].map((name) => new URL(`http://${name}:${port}`).host).includes(host.toLowerCase());
  if (!known) throw new Rejected(403, `http://${HOST}:${port} 주소로 열어 주세요.`);
  // 다른 사이트에 있는 링크를 눌러 화면을 여는 것까지는 막지 않는다
  const opening = !api && req.method === 'GET' && req.headers['sec-fetch-dest'] === 'document';
  const foreign = site !== undefined && site !== 'same-origin' && site !== 'none';
  if ((origin !== undefined && origin !== `http://${host.toLowerCase()}`) || (foreign && !opening)) {
    throw new Rejected(403, '다른 사이트에서 온 요청은 받지 않아요.');
  }
}

async function readBody(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  // 넘쳐도 웬만하면 끝까지 받아서 버린다. 받다 말고 끊으면 화면이 까닭을 듣지 못한다
  for await (const chunk of req.iterator({ destroyOnReturn: false }) as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size <= MAX_BODY) chunks.push(chunk);
    else if (size > MAX_BODY * 16) break;
  }
  if (size > MAX_BODY) throw new Rejected(413, '이야기가 너무 길어서 전하지 못했어요. 대본으로 이어 가 주세요.');
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new Rejected(400, '요청을 읽지 못했어요. 화면을 새로고침한 다음 다시 시도해 주세요.');
  }
}

function isPrompt(value: unknown): value is Prompt {
  if (typeof value !== 'object' || value === null) return false;
  const { system, record, brief, shape } = value as Record<keyof Prompt, unknown>;
  return (
    typeof system === 'string' &&
    Array.isArray(record) &&
    record.every((line) => typeof line === 'string') &&
    typeof brief === 'string' &&
    typeof shape === 'string' &&
    Object.hasOwn(SCHEMAS, shape)
  );
}

export async function createApp({ backends, dist, pages }: AppOptions): Promise<App> {
  const token = randomBytes(32).toString('base64url');
  const closing = new AbortController();
  const working = new Set<Promise<void>>();
  /** 실제로 열린 포트 */
  let open = 0;
  const server = createServer((req, res) => {
    const work = handle(req, res).catch((error: unknown) => sendTrouble(res, error));
    working.add(work);
    void work.finally(() => working.delete(work));
  });
  const site = await pages?.(server);
  const showPage: Handler = site?.handle ?? serveStatic(dist);

  const isOurs = (given: unknown) => {
    const [mine, theirs] = [Buffer.from(token), Buffer.from(String(given))];
    return mine.length === theirs.length && timingSafeEqual(mine, theirs);
  };

  async function status(signal: AbortSignal): Promise<ServerStatus> {
    const connections = await Promise.all(
      backends.map(async ({ id, name, models, check }) => ({ id, name, models, ...(await check(signal)) })),
    );
    return { token, connections };
  }

  async function think(req: IncomingMessage, signal: AbortSignal): Promise<unknown> {
    if (req.headers['content-type']?.split(';', 1)[0]!.trim().toLowerCase() !== 'application/json') {
      throw new Rejected(415, 'JSON으로 보낸 요청만 받아요.');
    }
    if (!isOurs(req.headers[TOKEN_HEADER])) {
      throw new Rejected(401, '서버가 새로 켜졌어요. 화면을 새로고침해 주세요.');
    }
    const { connection, model, prompt } = ((await readBody(req)) ?? {}) as Partial<ThinkRequest>;
    const backend = backends.find((one) => one.id === connection);
    const known = backend?.models.find((one) => one.id === model);
    if (!backend || !known) throw new Rejected(400, '모르는 모델이에요. 처음 화면으로 나가서 모델을 다시 골라 주세요.');
    if (!isPrompt(prompt)) {
      throw new Rejected(400, '요청을 읽지 못했어요. 화면을 새로고침한 다음 다시 시도해 주세요.');
    }
    return backend.ask(known.id, prompt, signal);
  }

  async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    res.setHeader('x-content-type-options', 'nosniff');
    const path = (req.url ?? '/').split('?', 1)[0]!;
    const api = path.startsWith('/api/');
    checkSource(req, open, api);
    if (!api) {
      await showPage(req, res);
      return;
    }

    // 화면이 연결을 끊으면(끼어들기, 나가기) AI에게 하던 말도 멈춘다
    const gone = new AbortController();
    res.once('close', () => gone.abort());
    const signal = AbortSignal.any([gone.signal, closing.signal]);
    const route = `${req.method} ${path}`;
    if (route === 'GET /api/status') send(res, 200, await status(signal));
    else if (route === 'POST /api/think') send(res, 200, await think(req, signal));
    else throw new Rejected(404, '없는 주소예요.');
  }

  const listenOn = async (port: number) => {
    server.listen(port, HOST);
    // 실패해도 기다리던 것을 스스로 거둔다
    await once(server, 'listening');
    open = (server.address() as AddressInfo).port;
    return `http://${HOST}:${open}`;
  };

  return {
    async listen(port, extra = 0) {
      for (let next = port; ; next += 1) {
        try {
          return await listenOn(next);
        } catch (error) {
          const busy = (error as NodeJS.ErrnoException).code === 'EADDRINUSE';
          if (!busy || next >= port + extra || next >= 65535) throw error;
        }
      }
    },
    async close() {
      const closed = new Promise((resolve) => server.close(resolve));
      closing.abort();
      await Promise.allSettled(working);
      await site?.close();
      server.closeAllConnections();
      await closed;
    },
  };
}
