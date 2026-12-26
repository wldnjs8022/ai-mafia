import type { Session } from '../session.ts';

/** 마저 뒤집은 뒤 이만큼은 누름을 버린다. 빠르게 두 번 누른 둘째 누름이 막 드러난 것을 넘겨 버리지 않게 */
const LOOK = 400;

let finishedAt = -Infinity;

/** 다음 장면으로 넘긴다. 카드가 아직 뒤집히는 중이면 먼저 마저 뒤집어 보인다. 누가 무엇이었는지 못 본 채로 지나가지 않게 */
export function goOn(session: Session): void {
  const now = performance.now();
  if (finishUnveiling()) finishedAt = now;
  else if (now - finishedAt > LOOK) session.next();
}

/** 뒤집히는 중이던 카드와 뒤이어 떠오르던 글을 끝까지 돌린다. 큰 글까지 다 드러났으면 false */
function finishUnveiling(): boolean {
  if (!document.querySelector('.unveiling .words')?.getAnimations().length) return false;
  for (const motion of document.getAnimations()) {
    // 말풍선의 점처럼 끝없이 도는 것은 그대로 둔다
    if (Number.isFinite(motion.effect?.getComputedTiming().endTime)) motion.finish();
  }
  return true;
}
