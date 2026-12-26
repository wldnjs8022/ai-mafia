// 그림의 이름. 파일을 찾아 오는 일은 pictures.ts가 하고 여기서는 이름만 정한다. 그래서 시험에서도 부를 수 있다.

import { SECRETS } from '../../content/index.ts';
import { PLACE_NAMES, ROLE_NAMES } from '../../content/words.ts';
import { EMOTIONS, HUMAN_ID, type Emotion, type PlaceId, type PlayerId, type Role } from '../../core/types.ts';

/** 허리까지 보이는 종이 인형. 사람 손님은 언제나 등을 보이고 앉아 있어 표정이 없다 */
export const personArt = (id: PlayerId, emotion: Emotion = 'calm'): string =>
  id === HUMAN_ID ? 'people/me' : `people/${id}-${emotion}`;

/** 얼굴만 자른 작은 그림. 기록, 수첩, 배지처럼 작게 나올 때 쓴다 */
export const headArt = (id: PlayerId, emotion: Emotion = 'calm'): string =>
  id === HUMAN_ID ? 'head/me' : `head/${id}-${emotion}`;

/** 방에서 자는 모습 */
export const sleepArt = (id: PlayerId): string => (id === HUMAN_ID ? 'sleep/guest' : `sleep/${id}`);

export const roleArt = (role: Role): string => `role/${role}`;
export const CARD_BACK = 'role/back';
export const secretArt = (cardId: string): string => `secret/${cardId}`;
export const placeArt = (place: PlaceId): string => `place/${place}`;

const ROLE_ART = [CARD_BACK, ...(Object.keys(ROLE_NAMES) as Role[]).map(roleArt)];

/** 첫 화면을 보는 동안 받아 둘 그림. 카드를 받는 책상과, 화면이 바뀔 때 닫히는 막 */
export const dealArt = (tall: boolean): string[] => ['ui/drape', `bg/desk${tall ? '-tall' : ''}`, ...ROLE_ART];

const everyMood = (id: PlayerId): Emotion[] => (id === HUMAN_ID ? ['calm'] : [...EMOTIONS]);

/**
 * 한 판에 나올 그림. 무대에 오르는 차례대로 적는다. traces는 이미 남아 있는 흔적의 자리다.
 * 누가 마피아인지는 여기 드러나지 않는다. 역할과 비밀 카드는 누구 것이든 모두 받는다
 */
export function boardArt(ids: readonly PlayerId[], traces: readonly PlaceId[], tall: boolean): string[] {
  const backdrop = (name: string) => `bg/${name}${tall ? '-tall' : ''}`;
  return [
    ...['bg/lounge', 'bg/front', 'event/opening', 'ui/curtain', 'ui/lamp', 'ui/hand'],
    ...ids.map((id) => personArt(id)),
    ...traces.map(placeArt),
    ...ROLE_ART,
    // 서버가 답하지 않을 때 뜨는 창의 그림이라, 답하는 동안 받아 두어야 한다
    'event/trouble',
    ...ids.flatMap((id) => everyMood(id).flatMap((mood) => [personArt(id, mood), headArt(id, mood)])),
    ...[backdrop('facade'), 'ui/window', 'bg/room'],
    ...ids.map(sleepArt),
    ...(Object.keys(PLACE_NAMES) as PlaceId[]).map(placeArt),
    ...['event/saved', 'event/keys', 'event/brink', 'ui/mourning'],
    ...SECRETS.map((card) => secretArt(card.id)),
    ...[backdrop('dawn'), backdrop('dusk'), 'ui/win', 'ui/lose', 'ui/town', 'ui/mafia', 'bg/hearth'],
  ];
}
