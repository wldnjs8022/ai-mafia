// AI에게 돌려받을 답의 모양. 게임마다 바뀌지 않아야 서버 쪽에서 다시 만들지 않는다.
// 그래서 이름 목록 같은 것은 넣지 않고, 이름이 맞는지는 replies.ts가 따로 본다.

import { EMOTIONS } from '../core/types.ts';
import type { ReplyShape } from '../llm/llm.ts';

export interface ObjectSchema {
  type: 'object';
  properties: Record<string, unknown>;
  required: string[];
  additionalProperties: false;
}

function object(properties: Record<string, unknown>): ObjectSchema {
  return { type: 'object', properties, required: Object.keys(properties), additionalProperties: false };
}

const text = { type: 'string' };
const textOrNull = { type: ['string', 'null'] };
const emotion = { type: 'string', enum: [...EMOTIONS] };
const suspicion = { type: 'array', items: object({ name: text, level: { type: 'integer' } }) };

/** 적힌 차례대로 쓰게 된다. 속마음이 먼저 와야 말이 그에 맞춰 나온다 */
export const SCHEMAS: Record<ReplyShape, ObjectSchema> = {
  speak: object({
    aside: text,
    to: textOrNull,
    gesture: text,
    emotion,
    text,
    lie: textOrNull,
    confess: { type: 'boolean' },
    suspicion,
  }),
  nominate: object({ aside: text, target: textOrNull, line: text, suspicion }),
  judge: object({ aside: text, guilty: { type: 'boolean' }, line: text, suspicion }),
  kill: object({ aside: text, target: text, text }),
  target: object({ aside: text, target: text }),
  epilogue: object({ to: textOrNull, gesture: text, emotion, text }),
};
