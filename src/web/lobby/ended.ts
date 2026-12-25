import type { Session } from '../session.ts';
import type { SavedGame } from '../storage.ts';

/**
 * 끝난 판에서 나왔으면 결과를 다시 펼칠 수 있게 담는다. 다 본 판은 저장소에 남지 않는다.
 * 저장은 마지막 뒷이야기가 무대에 오를 때 지워지므로, 화면이 다 끝났는지(over)가 아니라 판이 끝났는지를 본다
 */
export function endedGame({ state, snapshot }: Session): SavedGame | null {
  if (state.phase !== 'over') return null;
  const { marks, seeAll } = snapshot();
  // 더 물을 말이 없으니 누가 연기했는지는 담지 않는다
  return { state, seen: state.log.length, seeAll, marks, engine: null };
}
