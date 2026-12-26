// 지금까지 오간 말과 일어난 일 모두.

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { claimsIn } from '../../core/claims.ts';
import { nameIn } from '../../core/narrate.ts';
import type { Snapshot } from '../session.ts';
import '../styles/grained.css';
import { Entry } from './Entry.tsx';
import './script.css';

/** 맞춰 둔 자리에서 이만큼 위까지는 따라가는 중으로 본다 */
const NEAR = 48;
/** 맨 위 글이 반 토막 나지 않게 밀어 올릴 때 비워도 되는 높이 */
const SPARE = 100;
/** 맨 위 글 위에 남길 여백. 앞 글의 아래 여백보다 작아야 앞 글이 비치지 않는다 */
const HEADROOM = 8;

interface ScriptProps {
  snap: Snapshot;
  /** 무대에 올라 있어서 여기서는 빼는 사건 */
  hiddenSeq: number | null;
  /** 다시 보는 중인 말 */
  replaySeq: number | null;
  onReplay: (seq: number) => void;
  onClose: () => void;
}

/** 펼치면 제목에 초점을 주고, 걷으면 펼치려고 누른 단추로 되돌린다. Esc로도 걷는다 */
function useFocusInside(onClose: () => void) {
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const opener = document.activeElement;
    title.current!.focus({ preventScroll: true });
    return () => {
      if (document.activeElement === document.body && opener instanceof HTMLElement) opener.focus({ preventScroll: true });
    };
  }, []);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.isComposing) return;
      if ((event.target as HTMLElement).closest('input, textarea, select') || document.querySelector('dialog[open]')) return;
      onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  return title;
}

export function Script({ snap, hiddenSeq, replaySeq, onReplay, onClose }: ScriptProps) {
  const { view, seeAll } = snap;
  const title = useFocusInside(onClose);
  const box = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLOListElement>(null);
  const pad = useRef<HTMLDivElement>(null);
  /** 지난 말을 올려 보는 중인지, 칸보다 긴 마지막 글을 내려 읽는 중인지. 둘 다 아니면 새 말을 따라간다 */
  const away = useRef<'above' | 'below' | null>(null);
  /** 마지막으로 맞춰 놓았을 때의 크기 */
  const size = useRef('');
  const [behind, setBehind] = useState(false);

  const events = view.log.filter((event) => event.type !== 'dealt' && event.seq !== hiddenSeq);
  // 다시 보기를 켜고 끌 때마다 무대의 말이 여기로 내려왔다 올라간다. 그것을 새 말로 여기지 않게 무대에 있는 것까지 친다
  const lastSeq = view.log.at(-1)?.seq;

  const settle = useCallback(() => {
    if (!box.current || !list.current || !pad.current) return;
    if (!away.current) scrollToLast(box.current, list.current, pad.current);
    size.current = sizeOf(box.current);
  }, []);
  const follow = useCallback(() => {
    away.current = null;
    setBehind(false);
    settle();
  }, [settle]);

  useLayoutEffect(() => {
    if (away.current === 'above') setBehind(true);
    else follow();
  }, [lastSeq, follow]);

  // 종이나 내 자리가 커지고 작아지면 칸의 높이가, 속마음을 켜거나 글꼴이 늦게 오면 글의 길이가 바뀐다
  useLayoutEffect(() => {
    const watch = new ResizeObserver(settle);
    watch.observe(box.current!);
    watch.observe(list.current!);
    return () => watch.disconnect();
  }, [settle]);

  const onScroll = () => {
    // 칸이나 글의 크기가 바뀌어 밀린 것이지 사람이 굴린 것이 아니다. 곧 다시 맞춘다
    if (sizeOf(box.current!) !== size.current) return;
    const past = box.current!.scrollTop - restOf(box.current!, list.current!);
    away.current = past < -NEAR ? 'above' : past > 1 ? 'below' : null;
    if (away.current !== 'above') setBehind(false);
  };

  const nameOf = nameIn(view);
  const claims = new Map(claimsIn(view.log).map((claim) => [claim.seq, claim.role]));
  return (
    <aside className="script" aria-label="기록">
      <header>
        <h2 ref={title} tabIndex={-1} className="plaque">
          기록
        </h2>
        <button type="button" className="btn" onClick={onClose}>
          닫기
        </button>
      </header>
      <div className="script-scroll" ref={box} onScroll={onScroll} tabIndex={0} role="region" aria-label="지금까지 오간 말">
        {events.length === 0 && <p className="script-empty">여기에 오간 말과 일어난 일이 모두 남는다.</p>}
        <ol ref={list}>
          {events.map((event) => (
            <Entry
              key={event.seq}
              event={event}
              view={view}
              nameOf={nameOf}
              claim={claims.get(event.seq)}
              open={seeAll}
              quietStandIn={snap.scripted}
              onStage={event.seq === replaySeq}
              onReplay={onReplay}
            />
          ))}
        </ol>
        <div ref={pad} />
      </div>
      {behind && (
        <button type="button" className="btn yellow script-new" onClick={follow}>
          새 말이 있어요
        </button>
      )}
    </aside>
  );
}

/** 칸과 그 안에 든 글의 높이 */
const sizeOf = (box: HTMLElement) => `${box.clientHeight}/${box.scrollHeight}`;

/** 이만큼 굴리면 그 글이 맨 위에 온다. 큰 화면에서는 통째로 키워 그리므로(--zoom) 잰 길이를 도로 나눈다 */
function topOf(entry: Element, box: HTMLElement): number {
  const seen = box.getBoundingClientRect();
  const zoom = seen.height / box.offsetHeight || 1;
  return (entry.getBoundingClientRect().top - seen.top) / zoom + box.scrollTop - HEADROOM;
}

/** 따라가는 동안 멈춰 있을 자리. 마지막 글이 칸보다 길면 맨 아래 대신 누가 한 말인지부터 보인다 */
function restOf(box: HTMLElement, list: HTMLElement): number {
  const bottom = box.scrollHeight - box.clientHeight;
  const last = list.lastElementChild;
  return last ? Math.min(bottom, topOf(last, box)) : bottom;
}

function scrollToLast(box: HTMLElement, list: HTMLElement, pad: HTMLElement): void {
  pad.style.height = '0px';
  const over = box.scrollHeight - box.clientHeight;
  if (over > 0) {
    const tops = [...list.querySelectorAll('.script-scroll > ol > li, .vote-groups > li')].map((entry) => topOf(entry, box));
    const gap = (tops.find((top) => top >= over) ?? over) - over;
    if (gap <= SPARE) pad.style.height = `${gap}px`;
  }
  box.scrollTop = restOf(box, list);
}
