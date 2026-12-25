// 스스로 밝힌 정체를 적는 말. 종이, 기록, 수첩이 함께 쓴다. 진짜인지는 아무도 모른다.

import { claimsIn, type ClaimedRole } from '../../core/claims.ts';
import type { GameView, PlayerId } from '../../core/types.ts';

/** 처음 밝힌 말 옆에 다는 띠 */
export const CLAIMED: Record<ClaimedRole, string> = {
  police: '경찰이라고 밝혔다',
  doctor: '의사라고 밝혔다',
};

const BY_ITSELF: Record<ClaimedRole, string> = {
  police: '경찰이라고 스스로 밝혔다',
  doctor: '의사라고 스스로 밝혔다',
};

/** "경찰이라고 스스로 밝혔다(2일째)". 말을 바꾼 사람은 밝힌 차례대로 여럿이다 */
export function claimsBy(view: GameView, id: PlayerId): string[] {
  return claimsIn(view.log)
    .filter((claim) => claim.playerId === id)
    .map(({ role, day }) => `${BY_ITSELF[role]}(${day}일째)`);
}
