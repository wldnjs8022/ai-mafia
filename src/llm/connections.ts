// 지금 쓸 수 있는 AI 연결을 찾는다. 로비는 이것만 보고 고르게 한다.

import { findPageConnections } from './claude-page.ts';
import { findServerConnections } from './http.ts';
import type { Llm } from './llm.ts';

export type ConnectionId =
  /** 이 컴퓨터에 깔린 Claude Code. 이미 로그인한 계정으로 답한다 */
  | 'claude-code'
  /** Anthropic API. 로컬 서버가 키를 들고 있고 화면은 키를 모른다 */
  | 'api'
  /** claude.ai 안에서 열렸을 때, 보고 있는 사람의 계정 */
  | 'page';

export interface Model {
  id: string;
  name: string;
  /** 빠르기와 값을 한마디로 */
  note: string;
}

export interface Connection {
  id: ConnectionId;
  name: string;
  /** 바로 쓸 수 있는지 */
  ready: boolean;
  /** 준비됐으면 누구 몫으로 쓰는지, 아니면 무엇을 하면 되는지 */
  note: string;
  /** 준비하려면 터미널에서 칠 명령. 없으면 null */
  command: string | null;
  models: Model[];
  open(modelId: string): Llm;
}

/** 준비 안 된 것도 함께 돌려준다. 하나도 없으면 빈 배열. 실패해도 던지지 않는다 */
export async function findConnections(): Promise<Connection[]> {
  const found = await Promise.all([findPageConnections(), findServerConnections()]);
  return found.flat();
}
