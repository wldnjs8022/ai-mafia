import { useSecondPress } from '../parts/second.ts';
import type { Session, Snapshot } from '../session.ts';

/** 밀린 지시를 언제 따르는지. 아침 소식 말고도, 비밀 카드를 뒤집고 하는 말처럼 두 장면이 이어지는 때가 있다 */
export const untilWhen = (snap: Snapshot): string => (snap.talkLeft === null ? '소식이 끝나면' : '이 말이 끝나면');

/** 남은 토론을 접는 단추. 보던 소식이 다 지나가야 넘어가므로 눌려 있는 것을 보여 주고, 그동안 한 번 더 누르면 무른다 */
export function SkipTalk({ session, snap }: { session: Session; snap: Snapshot }) {
  const { vote } = snap.queued;
  const isSecond = useSecondPress(vote);
  if (!snap.canSkipTalk) return null;
  if (!vote) {
    return (
      <button type="button" className="btn" onClick={() => session.skipToVote()}>
        투표로 넘어가기
      </button>
    );
  }
  return (
    <button type="button" className="btn yellow" aria-pressed onClick={(event) => !isSecond(event) && session.keepTalking()}>
      {untilWhen(snap)} 투표해요
    </button>
  );
}
