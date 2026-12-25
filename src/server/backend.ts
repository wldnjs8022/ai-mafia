// 서버가 AI에게 말을 전하는 길 하나. claude-code.ts와 claude-api.ts가 이 모양이다.

import type { ConnectionId, Model } from '../llm/connections.ts';
import { LlmError, type Prompt } from '../llm/llm.ts';

export interface Readiness {
  ready: boolean;
  /** 준비됐으면 누구 몫으로 쓰는지, 아니면 무엇을 하면 되는지 */
  note: string;
  command: string | null;
}

export interface Backend {
  id: ConnectionId;
  name: string;
  /** 첫 번째가 기본 */
  models: Model[];
  /** 던지지 않는다 */
  check(signal: AbortSignal): Promise<Readiness>;
  /** 실패하면 LlmError를 던진다. 취소돼도 뒷정리가 끝난 다음에 던진다 */
  ask(model: string, prompt: Prompt, signal: AbortSignal): Promise<unknown>;
}

/** 답 하나를 기다리는 시간 */
export const ANSWER_MS = 120_000;

export function tooSlow(): LlmError {
  return new LlmError('unreachable', 'AI의 답이 너무 오래 걸려서 그만 기다렸어요. 잠시 뒤에 다시 시도해 주세요.');
}
