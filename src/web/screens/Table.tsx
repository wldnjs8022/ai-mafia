// 판이 벌어지는 동안의 화면. 머리줄과 창들은 여기서, 장면은 Day·Night·Result가 그린다.

import { useEffect, useState, useSyncExternalStore } from 'react';
import { nightCall } from '../night/tonight.ts';
import { MenuDialog } from '../parts/MenuDialog.tsx';
import { Notebook } from '../parts/Notebook.tsx';
import { TopBar } from '../parts/TopBar.tsx';
import { TroubleDialog } from '../parts/TroubleDialog.tsx';
import { saveSpeed } from '../storage.ts';
import type { Session } from '../session.ts';
import '../styles/table.css';
import { Day } from './Day.tsx';
import { Night } from './Night.tsx';
import { Result } from './Result.tsx';

interface TableProps {
  session: Session;
  onLeave: () => void;
}

/** 글을 쓰거나 단추를 누르는 중이 아닐 때 Space, Enter, →로 다음 장면을 본다 */
function useNextKey(session: Session): void {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (![' ', 'Enter', 'ArrowRight'].includes(event.key) || event.repeat) return;
      const target = event.target as HTMLElement;
      if (target.closest('input, textarea, select')) return;
      // 창 안에서 누른 단추가 사라지면 초점이 창 밖으로 빠진다. 초점이 어디 있든 창을 펼친 동안에는 넘기지 않는다
      if (document.querySelector('dialog[open]')) return;
      // 다 끝난 뒤에는 넘길 장면이 없다. 결과를 스페이스로 내려 볼 수 있어야 한다
      if (session.snapshot().over) return;
      if (event.key !== 'ArrowRight' && target.closest('button, a, [role="switch"]')) return;
      event.preventDefault();
      session.next();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [session]);
}

/** 다른 탭을 보거나 창을 펼쳐 둔 동안에는 판도 쉰다. 사람이 누른 '잠깐 멈춤'과는 따로 논다 */
function usePauseWhenAway(session: Session, reading: boolean): void {
  useEffect(() => {
    const sync = () => session.setHidden(document.hidden || reading);
    sync();
    document.addEventListener('visibilitychange', sync);
    return () => document.removeEventListener('visibilitychange', sync);
  }, [session, reading]);
}

export function Table({ session, onLeave }: TableProps) {
  const snap = useSyncExternalStore(session.subscribe, session.snapshot);
  const [open, setOpen] = useState<'notebook' | 'menu' | null>(null);
  useNextKey(session);
  usePauseWhenAway(session, open !== null);

  if (snap.scene === 'result') return <Result session={session} snap={snap} onLeave={onLeave} />;
  return (
    <div className={`table ${snap.scene}`}>
      <TopBar
        snap={snap}
        onSeeAll={(on) => session.setSeeAll(on)}
        onPause={(on) => session.setPaused(on)}
        onNotebook={() => setOpen('notebook')}
        onMenu={() => setOpen('menu')}
      />
      {/* 읽어 주는 프로그램은 화면에 이미 있던 영역이 바뀔 때만 알린다. 그래서 낮에도 비운 채로 둔다 */}
      <p className="sr" role="status">
        {nightCall(snap)}
      </p>
      {snap.scene === 'day' ? (
        <Day session={session} snap={snap} />
      ) : (
        <Night session={session} snap={snap} onNotebook={() => setOpen('notebook')} />
      )}
      {open === 'notebook' && (
        <Notebook snap={snap} onMark={(id) => session.toggleMark(id)} onClose={() => setOpen(null)} />
      )}
      {open === 'menu' && (
        <MenuDialog
          speed={snap.speed}
          onSpeed={(speed) => {
            saveSpeed(speed);
            session.setSpeed(speed);
          }}
          onLeave={onLeave}
          onClose={() => setOpen(null)}
        />
      )}
      {snap.trouble && (
        <TroubleDialog trouble={snap.trouble} onChoose={(choice) => session.answerTrouble(choice)} onLeave={onLeave} />
      )}
    </div>
  );
}
