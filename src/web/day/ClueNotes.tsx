import { useLayoutEffect, useRef } from 'react';
import type { GameEvent } from '../../core/types.ts';
import { cluesIn } from '../parts/clues.ts';
import type { Snapshot } from '../session.ts';

/** 먼저 보여 줄 차례. 자리가 모자라면 뒤에서부터 빠진다. 나머지는 수첩에 있다 */
const ORDER: GameEvent['type'][] = ['trace', 'checked', 'sighting', 'walked'];
const MOST = 3;

interface ClueNotesProps {
  snap: Snapshot;
  /** 무대에 올라 있는 단서는 쪽지로 또 두지 않는다 */
  onStage: number | null;
}

/** 오늘의 흔적과 나만 아는 것 */
export function ClueNotes({ snap, onStage }: ClueNotesProps) {
  const { view, seeAll } = snap;
  const ref = useRef<HTMLDivElement>(null);
  const typeOf = new Map(view.log.map((event) => [event.seq, event.type]));
  const rank = (seq: number) => ORDER.indexOf(typeOf.get(seq)!);
  const clues = cluesIn(view)
    .filter((clue) => clue.day === view.day && clue.seq !== onStage)
    // 다 볼 때는 모두의 발걸음이 다 나와서 쪽지로는 너무 많다
    .filter((clue) => !seeAll || typeOf.get(clue.seq) !== 'walked')
    .sort((a, b) => rank(a.seq) - rank(b.seq))
    .slice(0, MOST);

  // 반쯤 잘린 쪽지보다는 없는 편이 낫다
  useLayoutEffect(() => {
    const box = ref.current;
    if (!box) return;
    const trim = () => {
      const notes = [...box.children] as HTMLElement[];
      for (const note of notes) note.hidden = false;
      for (const note of notes) note.hidden = note.offsetTop + note.offsetHeight > box.clientHeight;
    };
    trim();
    const watch = new ResizeObserver(trim);
    watch.observe(box);
    return () => watch.disconnect();
  });

  return (
    <div className="clues" ref={ref}>
      {clues.map((clue) => (
        <p key={clue.seq} className={`clue ${clue.secret ? 'private' : ''}`}>
          <b>{clue.heading}</b>
          {clue.text}
        </p>
      ))}
    </div>
  );
}
