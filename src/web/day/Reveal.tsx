// 숨겨져 있던 카드가 뒤집히는 순간. 무대가 어두워지고 카드가 앞으로 나온다.

import { ROLE_NAMES } from '../../content/words.ts';
import type { Role } from '../../core/types.ts';
import { roleArt, secretArt } from '../art/names.ts';
import { TurningCard } from '../parts/Card.tsx';
import type { Room } from './arrange.ts';
import { keyOf, type Scene } from './scene.ts';

interface Turned {
  pic: string;
  plate: string;
}

function cardsIn(scene: Scene): Turned[] {
  if (scene.kind !== 'event') return [];
  const { event } = scene;
  switch (event.type) {
    case 'opening':
      return (Object.keys(event.counts) as Role[])
        .filter((role) => event.counts[role] > 0)
        .map((role) => ({ pic: roleArt(role), plate: `${ROLE_NAMES[role]} ${event.counts[role]}명` }));
    case 'confessed':
      return [{ pic: secretArt(event.secret.cardId), plate: '비밀' }];
    case 'died':
      return [
        { pic: roleArt(event.role), plate: ROLE_NAMES[event.role] },
        { pic: secretArt(event.secret.cardId), plate: '비밀' },
      ];
    default:
      return [];
  }
}

export const reveals = (scene: Scene): boolean => cardsIn(scene).length > 0;

/** 이보다 작은 카드에는 '마피아 2명'이 한 줄로 들어가지 않는다 */
const LEAST = 94;

/** 카드 한 장의 키. 자리에 다 들어가는 만큼만 크게. 전화기에서는 앞에 나온 그림이 보이게 비켜선다 */
function cardTall(room: Room, count: number, space: number): number {
  const many = count > 2;
  const most = room.wide
    ? Math.min(room.h * (many ? 0.66 : 0.8), 560)
    : many
      ? Math.max(room.h * 0.32, LEAST)
      : room.h * 0.44;
  return Math.min(most, ((space / count) * 0.92 * 4) / 3);
}

/** 세로로 긴 무대에서 위에 늘어놓은 역할 카드 밑으로 남는 높이. 앞에 나온 그림이 카드 뒤로 들어가지 않게 한다 */
export function roomBelow(scene: Scene, room: Room): number {
  const count = cardsIn(scene).length;
  if (count <= 2 || room.wide) return room.h;
  // 카드가 시작하는 자리는 stage.css의 .reveal에 있다
  return room.h - (room.small ? 26 : 68) - cardTall(room, count, room.w * 0.96) - 8;
}

interface RevealProps {
  scene: Scene;
  /** 앞에 나선 사람의 오른쪽 끝 */
  from: number;
  room: Room;
}

export function Reveal({ scene, from, room }: RevealProps) {
  const cards = cardsIn(scene);
  if (cards.length === 0) return null;
  const many = cards.length > 2;
  const left = room.wide ? from * 0.96 : room.w * (many ? 0.02 : 0.45);
  const space = room.w - left - room.w * 0.02;
  const tall = cardTall(room, cards.length, space);
  return (
    <span key={keyOf(scene)} className={`reveal deep ${many ? 'many' : ''}`} aria-hidden="true" style={{ left, width: space }}>
      {cards.map((card, at) => (
        <span key={card.pic} className="reveal-card" style={{ height: tall }}>
          <TurningCard {...card} order={at} />
        </span>
      ))}
    </span>
  );
}
