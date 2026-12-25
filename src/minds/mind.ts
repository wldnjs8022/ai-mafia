import type { Answer, GameView, Request } from '../core/types.ts';

/** 등장인물의 머리. 그 인물이 볼 수 있는 것(view)만 받아 결정을 돌려준다 */
export interface Mind {
  decide(request: Request, view: GameView, signal: AbortSignal): Promise<Answer>;
}
