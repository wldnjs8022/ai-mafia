// 마지막 변론. 이 말이 끝나면 모두가 처형할지 정한다.

import { useEffect, useState, type FormEvent } from 'react';
import { MAX_LINE } from '../../core/game.ts';
import type { Session, Snapshot } from '../session.ts';

export function Defend({ session, snap }: { session: Session; snap: Snapshot }) {
  const [text, setText] = useState('');
  const [flip, setFlip] = useState(false);
  const confess = flip && snap.canConfess;
  const typing = text.trim() !== '';
  useEffect(() => session.setTyping(typing), [session, typing]);
  useEffect(() => () => session.setTyping(false), [session]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (typing || confess) session.say(text.trim(), { confess });
  };
  return (
    <form className="defend" onSubmit={submit}>
      <div className="hand-told">
        <h2>마지막 변론</h2>
        <p>{snap.canConfess ? '이 말이 끝나면 처형할지 정해요. 비밀 카드를 뒤집을 마지막 기회예요.' : '이 말이 끝나면 모두가 처형할지 정해요.'}</p>
      </div>
      <textarea
        aria-label="마지막 변론"
        placeholder="왜 내가 마피아가 아닌지…"
        rows={2}
        maxLength={MAX_LINE}
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      <div className="acts">
        <button type="submit" className="btn red" disabled={!typing && !confess}>
          {confess ? '뒤집고 변론하기' : '변론하기'}
        </button>
        {snap.canConfess && (
          <button type="button" className={`btn ${flip ? 'yellow' : ''}`} onClick={() => setFlip(!flip)}>
            {flip ? '뒤집지 않기' : '카드도 뒤집기'}
          </button>
        )}
        <button type="button" className="btn" onClick={() => session.keepSilent()}>
          아무 말 안 하기
        </button>
      </div>
    </form>
  );
}
