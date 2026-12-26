// 내 비밀 이야기. 카드의 글은 AI에게도 주는 것이라 '너'로 쓰여 있어서, 내가 읽을 때는 '나'로 바꾼다.

import { fillNames, secretCard } from '../../content/index.ts';
import type { NameOf } from '../../core/narrate.ts';
import type { Secret } from '../../core/types.ts';

/** 낱말 첫머리의 '너'와 '네'만 바꾼다. '너무'나 '네모', '건너'는 그대로다 */
export function toMe(text: string): string {
  return text
    .replace(/(?<![가-힣])너(?=(?:는|를|도|만|에게만?|라는)(?![가-힣]))/g, '나')
    .replace(/(?<![가-힣])네(?=가? )/g, '내');
}

export function myStory(secret: Secret, nameOf: NameOf): { truth: string; stake: string } {
  const { truth, stake } = secretCard(secret.cardId);
  return { truth: fillNames(toMe(truth), secret, nameOf), stake: fillNames(toMe(stake), secret, nameOf) };
}
