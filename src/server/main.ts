// 서버를 켠다. npm start는 만들어 둔 화면을, npm run dev는 고치는 대로 바뀌는 화면을 내준다.

import { fileURLToPath } from 'node:url';
import { createApp, type AppOptions } from './app.ts';
import { killChildren } from './child.ts';
import { createClaudeApi } from './claude-api.ts';
import { createClaudeCode } from './claude-code.ts';

const DEFAULT_PORT = 5088;
const EXTRA_PORTS = 10;
const root = fileURLToPath(new URL('../../', import.meta.url));

const vitePages: AppOptions['pages'] = async (server) => {
  const { createServer } = await import('vite');
  const vite = await createServer({
    root,
    // 화면이 여럿(게임, 장면 모음)이고, 없는 주소를 첫 화면으로 돌리지 않는다
    appType: 'mpa',
    server: { middlewareMode: true, hmr: { server }, cors: false },
  });
  return {
    handle: (req, res) =>
      vite.middlewares(req, res, () => {
        res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
        res.end('없는 주소예요.');
      }),
    close: () => vite.close(),
  };
};

function portFrom(text: string | undefined): number {
  if (!text) return DEFAULT_PORT;
  const port = Number(text);
  if (Number.isInteger(port) && port > 0 && port < 65536) return port;
  console.error(`PORT에는 1부터 65535까지의 숫자를 넣어 주세요. 지금 값: ${text}`);
  process.exit(1);
}

const app = await createApp({
  backends: [createClaudeCode(), createClaudeApi()],
  dist: fileURLToPath(new URL('../../dist/', import.meta.url)),
  ...(process.argv.includes('--dev') && { pages: vitePages }),
});

process.on('exit', killChildren);
let leaving = false;
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) {
  process.on(signal, () => {
    // 두 번째에는 기다리지 않고 끈다
    if (leaving) process.exit(1);
    leaving = true;
    void app.close().finally(() => process.exit(0));
  });
}

const port = portFrom(process.env.PORT);
try {
  const url = await app.listen(port, EXTRA_PORTS);
  console.log(`설야장이 문을 열었어요. 브라우저에서 ${url} 을 여세요. (끄려면 Ctrl+C)`);
} catch (error) {
  const busy = (error as NodeJS.ErrnoException).code === 'EADDRINUSE';
  console.error(
    busy
      ? `${port}번부터 포트 ${EXTRA_PORTS + 1}개가 모두 쓰는 중이에요. 환경 변수 PORT에 다른 번호(예: 8123)를 넣고 다시 켜 주세요.`
      : `서버를 켜지 못했어요: ${(error as Error).message}`,
  );
  process.exit(1);
}
