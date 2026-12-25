import type { NameOf } from '../core/narrate.ts';
import type { CastMember, PlayerId, Secret, SecretCard } from '../core/types.ts';
import { CAST } from './cast.ts';
import { SECRETS } from './secrets.ts';
import { PLACE_NAMES } from './words.ts';

export { CAST, SECRETS };

const castById = new Map(CAST.map((member) => [member.id, member]));
const secretById = new Map(SECRETS.map((card) => [card.id, card]));

export function castMember(id: PlayerId): CastMember | undefined {
  return castById.get(id);
}

export function secretCard(cardId: string): SecretCard {
  const card = secretById.get(cardId);
  if (!card) throw new Error(`모르는 비밀 카드: ${cardId}`);
  return card;
}

/** 비밀 카드 글의 {other}를 이름으로 바꾼다 */
export function fillNames(text: string, secret: Secret, nameOf: NameOf): string {
  return text.replaceAll('{other}', secret.otherId ? nameOf(secret.otherId) : '누군가');
}

export function secretTitle(secret: Secret, nameOf: NameOf): string {
  return fillNames(secretCard(secret.cardId).title, secret, nameOf);
}

/** 카드에 적힌 곳. 이 비밀 때문에 밤에 가는 곳이다 */
export function secretPlace(secret: Secret): string {
  return PLACE_NAMES[secretCard(secret.cardId).place];
}
