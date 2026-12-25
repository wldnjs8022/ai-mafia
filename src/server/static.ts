// 빌드해 둔 화면을 내준다.

import { readFile } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { extname, resolve, sep } from 'node:path';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

const NOT_BUILT = `<!doctype html>
<html lang="ko">
  <meta charset="utf-8" />
  <title>설야장</title>
  <p>아직 화면이 만들어지지 않았어요. 터미널에서 이 서버를 끄고 <code>npm start</code>로 시작하세요.</p>
</html>
`;

function page(res: ServerResponse, status: number, type: string, body: string | Buffer, cache = 'no-cache'): void {
  res.writeHead(status, { 'content-type': type, 'cache-control': cache, 'content-length': Buffer.byteLength(body) });
  // HEAD면 본문은 node가 알아서 뺀다
  res.end(body);
}

/** root 바깥을 가리키면 null */
function pathIn(root: string, url: string): string | null {
  try {
    const path = decodeURIComponent(url.split(/[?#]/, 1)[0]!);
    if (path.includes('\0')) return null;
    const full = resolve(root, `.${path.endsWith('/') ? `${path}index.html` : path}`);
    return full.startsWith(root + sep) ? full : null;
  } catch {
    // 잘못 적힌 % 기호
    return null;
  }
}

export function serveStatic(dir: string): (req: IncomingMessage, res: ServerResponse) => Promise<void> {
  const root = resolve(dir);
  return async (req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return page(res, 405, TYPES['.txt']!, '쓸 수 없는 방법이에요.');
    }
    const url = req.url ?? '/';
    const path = pathIn(root, url);
    const body = path && (await readFile(path).catch(() => null));
    if (body) {
      // 이름에 내용의 지문이 붙은 파일은 바뀌지 않는다
      const cache = url.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache';
      return page(res, 200, TYPES[extname(path)] ?? 'application/octet-stream', body, cache);
    }
    if (path === resolve(root, 'index.html')) return page(res, 503, TYPES['.html']!, NOT_BUILT);
    page(res, 404, TYPES['.txt']!, '없는 주소예요.');
  };
}
