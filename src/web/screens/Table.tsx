// 판이 벌어지는 동안의 화면. 머리줄과 창들은 여기서, 장면은 Day·Night·Result가 그린다.

import { useCallback, useEffect, useEffectEvent, useState, useSyncExternalStore } from 'react';
import type { PlayerId } from '../../core/types.ts';
import { goOn } from '../day/goOn.ts';
import { MyCardsDialog } from '../day/MyCardsDialog.tsx';
import { keyOf, sceneFrom, type Look } from '../day/scene.ts';
import { nightCall } from '../night/tonight.ts';
import { Curtain } from '../parts/Curtain.tsx';
import { MenuDialog } from '../parts/MenuDialog.tsx';
import { MindDialog } from '../parts/MindDialog.tsx';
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

/**
 * 글을 쓰거나 단추를 누르는 중이 아닐 때 Space, Enter, →로 다음 장면을 본다.
 * 지난 장면을 다시 보는 중이면 onBack이 있다. 그때는 셋 다, 그리고 Esc도 지금 장면으로 돌아온다
 */
function useKeys(session: Session, onBack: (() => void) | null): void {
  const onKey = useEffectEvent((event: KeyboardEvent) => {
    const { key } = event;
    if (![' ', 'Enter', 'ArrowRight'].includes(key) && !(onBack && key === 'Escape')) return;
    if (event.repeat || event.isComposing) return;
    // 창 안에서 누른 단추가 사라지면 초점이 창 밖으로 빠진다. 초점이 어디 있든 창을 펼친 동안에는 넘기지 않는다
    if (document.querySelector('dialog[open]')) return;
    // 다 끝난 뒤에는 넘길 장면이 없다. 결과를 스페이스로 내려 볼 수 있어야 한다
    if (session.snapshot().over) return;
    if (key !== 'Escape') {
      const target = event.target as HTMLElement;
      const field = target.closest<HTMLInputElement>('input, textarea, select');
      // 말하고 나면 커서가 빈칸에 남는다. 거기서도 돌아올 수 있어야 한다
      if (field && !(onBack && field.value === '')) return;
      if (key !== 'ArrowRight' && target.closest('button, a, [role="switch"]')) return;
      if (key === ' ' && target.closest('.script-scroll')) return;
    }
    event.preventDefault();
    if (!onBack) return goOn(session);
    // 기록도 Esc로 닫힌다. 한 번에 하나씩 걷는다
    event.stopImmediatePropagation();
    onBack();
  });
  useEffect(() => {
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
}

/** 다른 탭을 보거나 무대가 가려진 동안에는 판도 쉰다. 사람이 누른 '잠깐 멈춤'과는 따로 논다 */
function usePauseWhenAway(session: Session, away: boolean): void {
  useEffect(() => {
    const sync = () => session.setHidden(document.hidden || away);
    sync();
    document.addEventListener('visibilitychange', sync);
    return () => document.removeEventListener('visibilitychange', sync);
  }, [session, away]);
}

/** 내가 말할 차례가 오면 글 칸에 커서를 둔다. 다른 데 있던 초점은 빼앗지 않는다. 전화기에서는 자판이 무대를 가리니 두지 않는다 */
function useMyTurn(mine: boolean): void {
  useEffect(() => {
    if (!mine || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    if (!document.activeElement?.matches('body, .top h1')) return;
    document.querySelector<HTMLElement>('.my-turn :is(input, textarea)')?.focus({ preventScroll: true });
  }, [mine]);
}

/** 기록이 무대를 다 가리는 화면인지 */
function useNarrow(): boolean {
  const query = matchMedia('(max-width: 899px)');
  return useSyncExternalStore(
    (changed) => {
      query.addEventListener('change', changed);
      return () => query.removeEventListener('change', changed);
    },
    () => query.matches,
  );
}

export function Table({ session, onLeave }: TableProps) {
  const snap = useSyncExternalStore(session.subscribe, session.snapshot);
  const [open, setOpen] = useState<'notebook' | 'menu' | 'cards' | 'mind' | null>(null);
  const [log, setLog] = useState(false);
  const [look, setLook] = useState<Look | null>(null);
  /** 막이 걷힌 때 */
  const [opened, setOpened] = useState<string | null>(null);
  /** 걷히고 한숨 돌린 때 */
  const [ready, setReady] = useState<string | null>(null);
  /** 모두의 정체가 보인다고 알려 준 적이 있는지 */
  const [warned, setWarned] = useState(snap.seeAll);
  const [settled, setSettled] = useState(false);
  const narrow = useNarrow();

  const isDay = snap.scene === 'day';
  const when = `${snap.view.day}일째 ${isDay ? '낮' : '밤'}`;
  // 움직임을 줄여 달라고 한 사람에게는 막을 치지 않는다. 낮 한가운데에서 그 뜻을 거두어도 막이 새로 내려오지는 않는다
  const shut =
    snap.scene !== 'result' &&
    opened !== when &&
    ready !== when &&
    !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const scene = sceneFrom(snap, look);
  const looking = isDay && (scene.kind === 'intro' || (scene.kind === 'event' && scene.replay));
  // 좁은 화면의 기록은 막보다도 앞에 펼쳐진다. 막이 걷힌 뒤에 펼친다
  const logOpen = log && !(narrow && shut);
  const covered = isDay && logOpen && narrow;

  /** 지난 말이나 단서, 사람 소개를 무대에 다시 올린다. 이미 올라 있는 것을 또 누르면 지금 장면으로 돌아온다 */
  const lookAt = useCallback(
    (playerId: PlayerId | null, seq: number | null) => {
      const live = sceneFrom(session.snapshot(), null);
      const during = keyOf(live);
      const isLive = live.kind === 'event' && live.event.seq === seq;
      setLook((now) =>
        isLive || (now?.during === during && now.playerId === playerId && now.seq === seq) ? null : { during, playerId, seq },
      );
    },
    [session],
  );
  const back = () => setLook(null);
  // 다시 보는 채로 말하거나 표를 내면 걷는다. 그대로 두면 판이 쉬고 있어서 먹지 않은 것처럼 보인다
  useEffect(() => setLook(null), [snap.ask, snap.queued.says.length, snap.queued.vote]);

  useKeys(session, looking ? back : null);
  // 박자를 맞춰 넘기던 손이 막 드러난 소식까지 넘기지 않게, 막이 걷히고도 잠깐은 판이 쉰다
  useEffect(() => {
    if (shut) return;
    const id = setTimeout(() => setReady(when), 500);
    return () => clearTimeout(id);
  }, [shut, when]);
  usePauseWhenAway(session, ready !== when || looking || covered || open !== null);
  useMyTurn(!shut && (snap.ask?.kind === 'speak' || snap.ask?.kind === 'defend'));
  // 읽어 주는 프로그램은 화면에 이미 있던 영역이 바뀔 때만 알린다. 그래서 판이 열리고 조금 뒤에 채운다
  useEffect(() => {
    const id = setTimeout(() => setSettled(true), 300);
    return () => clearTimeout(id);
  }, []);
  const close = () => setOpen(null);

  if (snap.scene === 'result') return <Result session={session} snap={snap} onLeave={onLeave} />;
  return (
    <div className={`table ${snap.scene}`}>
      <TopBar
        snap={snap}
        when={when}
        // 막이 걷히기 전에는 누가 숨졌는지 비치지 않는다
        unseenId={shut && snap.now?.type === 'morning' ? snap.now.victimId : null}
        covered={covered}
        logOpen={isDay ? log : null}
        onLog={setLog}
        onSeeAll={(on) => (on && !warned && !snap.playing ? setOpen('mind') : session.setSeeAll(on))}
        onPause={(on) => session.setPaused(on)}
        onNotebook={() => setOpen('notebook')}
        onMenu={() => setOpen('menu')}
      />
      {/* 밤과 아침의 첫 소식만 알린다. 그 밖의 낮에는 종이가 알리니 비운 채로 둔다 */}
      <p className="sr" role="status">
        {settled && nightCall(snap)}
      </p>
      <div className="behind" inert={shut}>
        {isDay ? (
          <Day
            session={session}
            snap={snap}
            scene={scene}
            onLook={lookAt}
            onBack={back}
            logOpen={logOpen}
            covered={covered}
            onLog={setLog}
            onCards={() => setOpen('cards')}
          />
        ) : (
          <Night session={session} snap={snap} onNotebook={() => setOpen('notebook')} />
        )}
      </div>
      {shut && <Curtain key={when} title={when} hurry={open === 'notebook' || (log && narrow)} onOpen={setOpened} />}
      {open === 'notebook' && !shut && <Notebook snap={snap} onMark={(id) => session.toggleMark(id)} onClose={close} />}
      {open === 'cards' && <MyCardsDialog snap={snap} onClose={close} />}
      {open === 'mind' && (
        <MindDialog
          onOpen={() => {
            setWarned(true);
            session.setSeeAll(true);
            close();
          }}
          onClose={close}
        />
      )}
      {open === 'menu' && (
        <MenuDialog
          speed={snap.speed}
          onSpeed={(speed) => {
            saveSpeed(speed);
            session.setSpeed(speed);
          }}
          onLeave={onLeave}
          onClose={close}
        />
      )}
      {snap.trouble && (
        <TroubleDialog trouble={snap.trouble} onChoose={(choice) => session.answerTrouble(choice)} onLeave={onLeave} />
      )}
    </div>
  );
}
