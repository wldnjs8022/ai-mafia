// 종이 아래쪽. 지금 무엇을 기다리는지, 다음으로 넘어가려면 무엇을 누르는지.

import { useEffect, useState } from 'react';
import { josa } from '../../content/words.ts';
import { momentOf, nameIn } from '../../core/narrate.ts';
import type { Request, Utterance } from '../../core/types.ts';
import type { Session, Snapshot } from '../session.ts';
import './foot.css';
import { goOn } from './goOn.ts';
import type { Scene } from './scene.ts';
import { untilWhen } from './SkipTalk.tsx';

interface FootProps {
  session: Session;
  snap: Snapshot;
  scene: Scene;
  onBack: () => void;
}

/** 오래 걸릴수록 말이 달라져야 멈춘 것처럼 보이지 않는다 */
const HESITATION = ['입을 떼려고 한다', '말을 고르고 있다', '뜸을 들이고 있다', '아직 망설이고 있다'];
const EVERY = 6000;
/** 게임이 나에게서 기다리는 것 */
const MINE: Partial<Record<Request['kind'], string>> = { speak: '내 말', defend: '내 변론', judge: '내 결정', nominate: '내 표' };

function useElapsed(what: string): number {
  const [step, setStep] = useState({ what, count: 0 });
  useEffect(() => {
    setStep({ what, count: 0 });
    const id = setInterval(() => setStep((now) => ({ what, count: now.count + 1 })), EVERY);
    return () => clearInterval(id);
  }, [what]);
  return step.what === what ? step.count : 0;
}

export function Foot({ session, snap, scene, onBack }: FootProps) {
  const { view, thinking, ask, queued } = snap;
  const nameOf = nameIn(view);
  const step = useElapsed(thinking.join());
  const looking = scene.kind === 'intro' || (scene.kind === 'event' && scene.replay);

  if (looking) {
    return (
      <div className="foot" aria-live="off">
        <span>{scene.kind === 'event' ? `지난 장면, ${scene.event.day}일째 ${momentOf(scene.event)}` : ''}</span>
        <button type="button" className="foot-next" onClick={onBack}>
          지금으로 돌아가기
        </button>
      </div>
    );
  }
  const later = queued.says.length > 0 ? <Queued says={queued.says} when={untilWhen(snap)} /> : null;
  if (snap.paused) {
    return (
      <div className="foot">
        {later ?? <span className="foot-tag">잠깐 멈췄다</span>}
        <button type="button" className="foot-next" onClick={() => session.setPaused(false)}>
          계속하기
        </button>
      </div>
    );
  }

  let waiting: string | null = null;
  if (snap.holding) {
    waiting = snap.phase === 'nomination' ? '쓰던 말을 보내거나 지우면 투표를 시작한다' : '모두 나를 기다리고 있다';
  } else if (thinking.length > 1 || (thinking.length === 1 && (scene.kind === 'choosing' || snap.phase === 'verdict'))) {
    const who = thinking.length > 2 ? `${thinking.length}명이` : josa(thinking.map(nameOf).join(', '), '이/가');
    waiting = `${who} 아직 고르는 중이다`;
  } else if (thinking.length === 1) {
    waiting = `${josa(nameOf(thinking[0]!), '이/가')} ${HESITATION[Math.min(step, HESITATION.length - 1)]}`;
  }
  if (waiting) {
    return (
      <div className="foot" aria-live="off">
        <span className="waiting">
          {waiting}
          <i aria-hidden="true" />
        </span>
      </div>
    );
  }
  if (ask) {
    const mine = MINE[ask.kind];
    return <div className="foot">{mine && <span>{josa(mine, '을/를')} 기다리고 있다</span>}</div>;
  }
  return (
    <div className="foot" aria-live={later ? undefined : 'off'}>
      {later ?? <span />}
      <button type="button" className="foot-next" onClick={() => goOn(session)}>
        다음
      </button>
    </div>
  );
}

/** 아침 소식을 보는 동안 한 말. 글 칸에서 사라졌지만 잃어버린 것이 아님을 알려 준다 */
function Queued({ says, when }: { says: Utterance[]; when: string }) {
  const words = says.map(({ text }) => text).filter(Boolean).join(' ');
  return (
    <span className="foot-queued">
      <b className="foot-tag">{`${when} ${says.some(({ confess }) => confess) ? '비밀 카드 뒤집기' : '할 말'}`}</b>
      {words && `“${words}”`}
    </span>
  );
}
