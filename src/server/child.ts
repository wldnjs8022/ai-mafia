// 자식 프로세스 하나를 끝까지 책임진다. 취소하면 그 자식이 낳은 것까지 함께 끈다.

import { spawn, type ChildProcess } from 'node:child_process';

export interface Output {
  /** 신호를 받고 죽었으면 null */
  code: number | null;
  stdout: string;
  stderr: string;
}

interface RunOptions {
  cwd: string;
  env: NodeJS.ProcessEnv;
  input: string;
  signal: AbortSignal;
}

/** 부드럽게 끄라고 하고 나서 기다려 주는 시간 */
const GRACE_MS = 1000;
/** 프로세스 묶음이 없는 Windows에서는 자식만 끈다 */
const grouped = process.platform !== 'win32';

const running = new Set<ChildProcess>();

function kill(child: ChildProcess, how: 'SIGTERM' | 'SIGKILL'): void {
  if (child.pid === undefined) return;
  try {
    if (grouped) process.kill(-child.pid, how);
    else child.kill(how);
  } catch {
    // 그새 끝났다
  }
}

/** 서버가 끝나는 순간에 부른다. 기다릴 틈이 없으므로 곧바로 끈다 */
export function killChildren(): void {
  for (const child of running) kill(child, 'SIGKILL');
}

/** 실행하지 못했을 때만 던진다. 취소돼도 자식이 다 죽은 다음에 끝난다. 쉘은 거치지 않는다 */
export function run(command: string, args: string[], { cwd, env, input, signal }: RunOptions): Promise<Output> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd, env, detached: grouped, windowsHide: true });
    running.add(child);

    let stdout = '';
    let stderr = '';
    child.stdout.setEncoding('utf8').on('data', (text: string) => (stdout += text));
    child.stderr.setEncoding('utf8').on('data', (text: string) => (stderr += text));

    let grace: NodeJS.Timeout | undefined;
    const stop = () => {
      kill(child, 'SIGTERM');
      grace = setTimeout(kill, GRACE_MS, child, 'SIGKILL');
    };
    signal.addEventListener('abort', stop, { once: true });
    const done = () => {
      running.delete(child);
      clearTimeout(grace);
      signal.removeEventListener('abort', stop);
    };
    child.once('error', (error) => {
      done();
      reject(error);
    });
    child.once('close', (code) => {
      done();
      resolve({ code, stdout, stderr });
    });

    // 다 읽기 전에 끝나 버리는 자식도 있다. 왜 끝났는지는 close에서 안다
    child.stdin.on('error', () => {});
    child.stdin.end(input);
    if (signal.aborted) stop();
  });
}
