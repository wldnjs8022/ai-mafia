// 지목 투표와 처형 찬반. 지목은 확정하기 전까지 바꿀 수 있다.

import { josa } from '../../content/words.ts';
import { nameIn } from '../../core/narrate.ts';
import type { PlayerId } from '../../core/types.ts';
import type { Session, Snapshot } from '../session.ts';

export interface Vote {
  /** 위에서 누른 사람 */
  pick: PlayerId | null;
  sent: boolean;
  /** 투표하기 전에 한마디 더 하려는 중인지 */
  talking: boolean;
  onSend: (targetId: PlayerId | null) => void;
  onTalk: (talking: boolean) => void;
}

export function Nominate({ snap, vote }: { snap: Snapshot; vote: Vote }) {
  const { pick } = vote;
  const nameOf = nameIn(snap.view);
  return (
    <div className="decide">
      <h2>{pick ? `${josa(nameOf(pick), '을/를')} 지목할까요?` : '누구를 지목할까요?'}</h2>
      <p>
        {pick ? '다른 패를 누르면 바뀝니다.' : '지목하기를 누르기 전까지 바꿀 수 있어요.'}
        {snap.canSpeak && ' 한마디 더 하면 대답을 듣고 모두 다시 투표해요.'}
      </p>
      <div className="acts">
        <button type="button" className="btn red" disabled={!pick} onClick={() => vote.onSend(pick)}>
          지목하기
        </button>
        <button type="button" className="btn" onClick={() => vote.onSend(null)}>
          기권하기
        </button>
        {snap.canSpeak && (
          <button type="button" className="btn" onClick={() => vote.onTalk(true)}>
            한마디 더 하기
          </button>
        )}
      </div>
    </div>
  );
}

export function Judge({ session, name }: { session: Session; name: string }) {
  return (
    <div className="decide">
      <h2>{josa(name, '을/를')} 처형할까요?</h2>
      <p>찬성이 더 많아야 처형됩니다. 같으면 살아남아요.</p>
      <div className="acts">
        <button type="button" className="btn red" onClick={() => session.judge(true)}>
          처형한다
        </button>
        <button type="button" className="btn" onClick={() => session.judge(false)}>
          살려 둔다
        </button>
      </div>
    </div>
  );
}
