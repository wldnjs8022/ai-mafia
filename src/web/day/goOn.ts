import type { Session } from '../session.ts';

/** 다음 장면으로 넘긴다. 카드가 아직 뒤집히는 중이면 먼저 마저 뒤집어 보인다. 누가 무엇이었는지 못 본 채로 지나가지 않게 */
export function goOn(session: Session): void {
  if (!finishUnveiling()) session.next();
}

/** 뒤집히는 중이던 카드와 뒤이어 떠오르던 글을 끝까지 돌린다. 이미 다 드러났으면 false */
function finishUnveiling(): boolean {
  const words = document.querySelector('.unveiling .words');
  if (!words?.getAnimations({ subtree: true }).length) return false;
  for (const motion of document.getAnimations()) {
    // 말풍선의 점처럼 끝없이 도는 것은 그대로 둔다
    if (Number.isFinite(motion.effect?.getComputedTiming().endTime)) motion.finish();
  }
  return true;
}
