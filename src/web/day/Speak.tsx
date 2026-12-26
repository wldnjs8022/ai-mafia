// 말하기. 내 차례가 아니어도 언제든 끼어들 수 있다.

import { useEffect, useState, type FormEvent } from 'react';
import { josa } from '../../content/words.ts';
import { MAX_LINE } from '../../core/game.ts';
import { hailedIn, nameIn } from '../../core/narrate.ts';
import type { PlayerId } from '../../core/types.ts';
import { useSecondPress } from '../parts/second.ts';
import type { Session, Snapshot } from '../session.ts';
import { goOn } from './goOn.ts';
import { SkipTalk } from './SkipTalk.tsx';
import type { Vote } from './Voting.tsx';

const EVERYONE = 'all';

interface SpeakProps {
  session: Session;
  snap: Snapshot;
  vote: Vote;
}

/** 방금 나에게 말을 건 사람. 이미 대답했거나 다른 이야기로 넘어갔으면 null */
function callerOf(snap: Snapshot): PlayerId | null {
  const { ask, view } = snap;
  if (ask?.kind === 'speak' && ask.cue.fromId) return ask.cue.fromId;
  const last = view.log.findLast((event) => event.type === 'said' || event.type === 'silent');
  if (last?.type !== 'said' || last.day !== view.day || last.toId !== view.meId) return null;
  return view.players.some((player) => player.id === last.playerId && player.alive) ? last.playerId : null;
}

export function Speak({ session, snap, vote }: SpeakProps) {
  const { view, ask } = snap;
  const nameOf = nameIn(view);
  const [text, setText] = useState('');
  /** 목록에서 직접 고른 상대 */
  const [chosen, setChosen] = useState<string | null>(null);
  /** 쓰기 시작할 때의 상대. 그사이 다른 사람이 말을 걸어도 바뀌지 않는다 */
  const [held, setHeld] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const mine = ask?.kind === 'speak' ? ask : null;
  const caller = callerOf(snap);
  const others = view.players.filter((player) => player.alive && player.id !== view.meId);
  /** 저절로 잡힌 상대가 있어도, 첫머리에서 다른 사람을 불러 세우면 그 사람에게 하는 말이다 */
  const hailed = view.meId ? hailedIn(text, view.meId, view.players, caller !== null) : null;
  const to = chosen ?? hailed ?? held ?? caller ?? EVERYONE;
  const sure = asking && snap.canConfess;
  const isSecond = useSecondPress(sure);

  // 쓰는 동안, 그리고 뒤집을지 망설이는 동안에는 다음 말이 밀고 들어오지 않는다
  const typing = text.trim() !== '' || sure;
  useEffect(() => session.setTyping(typing), [session, typing]);
  useEffect(() => () => session.setTyping(false), [session]);

  const clear = () => {
    setText('');
    setChosen(null);
    setHeld(null);
    setAsking(false);
  };
  const send = (confess: boolean) => {
    const words = text.trim();
    if (!words && !confess) return;
    // '모두에게'를 직접 고르지 않았으면 글에 나온 이름으로 짐작하게 둔다
    const toId = to !== EVERYONE ? to : chosen ? null : undefined;
    clear();
    vote.onTalk(false);
    session.say(words, { toId, confess });
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    send(false);
  };
  const write = (next: string) => {
    if (!text || !next) setHeld(next ? to : null);
    setText(next);
  };

  return (
    <div className={`talk ${mine ? 'my-turn' : ''}`}>
      <p className="turn">
        {mine ? (
          <Turn why={mine.cue.why} from={mine.cue.fromId && nameOf(mine.cue.fromId)} />
        ) : (
          hint(snap, vote, to === EVERYONE ? null : nameOf(to))
        )}
      </p>
      <form className="speak" onSubmit={submit}>
        <select aria-label="누구에게 하는 말인지" value={to} onChange={(event) => setChosen(event.target.value)}>
          <option value={EVERYONE}>모두에게</option>
          {others.map((player) => (
            <option key={player.id} value={player.id}>
              {player.name}에게
            </option>
          ))}
        </select>
        <input
          aria-label="한마디 하기"
          placeholder={mine ? '대답하기…' : '한마디 하기…'}
          autoComplete="off"
          enterKeyHint="send"
          maxLength={MAX_LINE}
          value={text}
          onChange={(event) => write(event.target.value)}
          onKeyDown={(event) => {
            // 말하고 나면 커서가 여기 남는다. 빈칸에서 누른 스페이스는 다른 곳에서처럼 다음 장면으로 넘긴다
            if (event.key !== ' ' || text || event.nativeEvent.isComposing) return;
            event.preventDefault();
            if (!event.repeat) goOn(session);
          }}
        />
        {text.length > MAX_LINE - 60 && (
          <span className="left" aria-hidden="true">
            {MAX_LINE - text.length}
          </span>
        )}
        <button type="submit" className="btn red" disabled={!text.trim()}>
          말하기
        </button>
      </form>
      {/* key가 없으면 두 줄이 같은 단추를 물려 써서, Enter를 두 번 누르면 묻기도 전에 카드가 뒤집힌다 */}
      {sure ? (
        <div
          key="sure"
          className="sure"
          role="group"
          aria-label="비밀 카드 뒤집기"
          // 둘째 누름이 글 위에 떨어지면 초점이 빠져나가 Esc가 듣지 않는다
          onMouseDownCapture={(event) => isSecond(event) && event.preventDefault()}
          onClickCapture={(event) => isSecond(event) && event.stopPropagation()}
          onKeyDown={(event) => {
            if (event.key !== 'Escape') return;
            event.stopPropagation();
            setAsking(false);
          }}
        >
          <p>정말 뒤집을까요? 모두가 내 비밀을 보고, 되돌릴 수 없어요.</p>
          <button type="button" className="btn yellow" onClick={() => send(true)}>
            뒤집기
          </button>
          <button type="button" className="btn" autoFocus onClick={() => setAsking(false)}>
            그만두기
          </button>
        </div>
      ) : (
        <div
          key="acts"
          className="acts"
          // '그만두기'를 빠르게 두 번 누르면 둘째 누름은 그 자리에 돌아온 '투표로 넘어가기'에 떨어진다
          onClickCapture={(event) => event.detail > 0 && isSecond(event) && event.stopPropagation()}
        >
          {mine && (
            <button
              type="button"
              className="btn"
              onClick={() => {
                clear();
                session.keepSilent();
              }}
            >
              모른 척하기
            </button>
          )}
          {snap.canConfess && (
            <button type="button" className="btn" onClick={() => setAsking(true)}>
              비밀 카드 뒤집기
            </button>
          )}
          <SkipTalk session={session} snap={snap} />
          {vote.talking && (
            <button type="button" className="btn" onClick={() => vote.onTalk(false)}>
              투표로 돌아가기
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function Turn({ why, from }: { why: string; from: string | null }) {
  const more = {
    reply: from ? `${josa(from, '이/가')} 대답을 기다려요` : '',
    open: '오늘의 첫마디를 여세요',
    quiet: '오늘 아직 한마디도 안 했어요',
    turn: '하고 싶은 말이 있나요?',
  }[why];
  return (
    <>
      <b>{why === 'reply' ? '대답할 차례' : '말할 차례'}</b>
      {more}
    </>
  );
}

function hint(snap: Snapshot, vote: Vote, whom: string | null): string {
  if (vote.talking) return `${whom ?? '누군가'}의 대답을 듣고 모두 다시 투표해요`;
  if (snap.phase === 'nomination') return '투표 전에 한마디 더 할 수 있어요';
  return snap.talkLeft === null ? '지금 하는 말은 소식이 끝나면 나가요' : '언제든 끼어들 수 있어요';
}
