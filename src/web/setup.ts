// 로비에서 고른 것과, 그것으로 판을 차리는 일.

import { CAST } from '../content/index.ts';
import type { GameConfig, PlayerId, TalkLength } from '../core/types.ts';
import type { ConnectionId } from '../llm/connections.ts';

export type Mode =
  /** 자리에 앉아 함께 속고 속인다 */
  | 'play'
  /** 정체와 속마음까지 다 보면서 구경한다 */
  | 'director'
  /** 아무것도 모르는 채 추리하며 구경한다 */
  | 'audience';

/** 누가 인물을 연기하는지. null이면 AI 없이 대본으로 하는 연습 모드 */
export type Engine = { connection: ConnectionId; model: string } | null;

export interface Setup {
  mode: Mode;
  /** 함께 할 때 쓰는 이름 */
  name: string;
  /** 자리에 앉는 등장인물 */
  cast: PlayerId[];
  talk: TalkLength;
  engine: Engine;
}

export const CAST_SIZES = { min: 5, max: 6 } as const;

export function randomCast(size: number = CAST_SIZES.max): PlayerId[] {
  const ids = CAST.map((member) => member.id);
  for (let i = ids.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [ids[i], ids[j]] = [ids[j]!, ids[i]!];
  }
  return ids.slice(0, size);
}

export function configFrom(setup: Setup): GameConfig {
  return {
    seed: crypto.randomUUID(),
    cast: setup.cast,
    humanName: setup.mode === 'play' ? setup.name : null,
    talk: setup.talk,
  };
}
