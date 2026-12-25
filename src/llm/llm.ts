// AI 연결이 지켜야 할 약속. 로컬 서버, claude.ai 페이지, 시험용 가짜가 모두 이 모양이다.

/** 돌려받을 답의 모양. 스키마는 minds/schemas.ts에 있다 */
export type ReplyShape = 'speak' | 'nominate' | 'judge' | 'kill' | 'target' | 'epilogue';

export interface Prompt {
  /** 모든 인물이 똑같이 받는 규칙 */
  system: string;
  /** 모두에게 공개된 기록. 한 줄이 한 사건이고 뒤에만 덧붙는다. 그래서 캐시가 먹는다 */
  record: string[];
  /** 이 인물만 아는 것과 지금 할 일 */
  brief: string;
  shape: ReplyShape;
}

export type LlmTrouble =
  /** 로그인이 안 됐거나 키가 없거나 틀렸다 */
  | 'not_ready'
  /** 사용량이나 속도 한도에 걸렸다 */
  | 'limited'
  /** AI가 답하기를 거절했다 */
  | 'refused'
  /** 답이 약속한 모양이 아니다 */
  | 'bad_reply'
  /** 연결이 안 되거나 서버 쪽 문제다 */
  | 'unreachable'
  /** 우리가 그만두라고 했다 */
  | 'cancelled';

export class LlmError extends Error {
  readonly code: LlmTrouble;
  constructor(code: LlmTrouble, message: string) {
    super(message);
    this.name = 'LlmError';
    this.code = code;
  }
}

/** 부른 쪽이 그만두라고 했을 때 던진다 */
export function cancelled(): LlmError {
  return new LlmError('cancelled', '답을 기다리다가 그만뒀어요.');
}

export interface Llm {
  /** 답을 JSON 값으로 돌려준다. 모양은 부른 쪽이 다시 확인한다. 실패하면 LlmError를 던진다 */
  ask(prompt: Prompt, signal: AbortSignal): Promise<unknown>;
}
