import { useEffect, useRef } from 'react';
import type { EventOf, GameView, PlayerId } from '../../core/types.ts';
import { nameIn } from '../../core/narrate.ts';
import { portrait } from '../art/index.ts';
import { Card } from '../parts/Card.tsx';

interface FiresideProps {
  view: GameView;
  /** 지금까지 나온 뒷이야기 */
  tales: EventOf<'said'>[];
  thinking: PlayerId[];
  over: boolean;
  onNext: () => void;
  onSkip: () => void;
}

/** 난롯가. 다 드러난 뒤에 한 사람씩 나와 한마디 한다 */
export function Fireside({ view, tales, thinking, over, onNext, onSkip }: FiresideProps) {
  const nameOf = nameIn(view);
  const tale = tales.at(-1);
  const tellers = view.players.filter((player) => !player.human);
  const onStage = tale?.playerId ?? thinking[0] ?? tellers[0]?.id;
  const paper = useRef<HTMLDivElement>(null);
  /** 눌러서 넘긴 말만 따라간다. 저절로 넘어간 말까지 따라가면 아래를 읽던 사람이 끌려 올라온다 */
  const pressed = useRef(false);
  useEffect(() => {
    if (pressed.current) paper.current?.scrollIntoView({ block: 'nearest' });
    pressed.current = false;
  }, [tale?.seq]);
  if (!onStage || (over && !tale)) return null;
  return (
    <section className="fireside" aria-label="난롯가 뒷이야기">
      <Card
        key={tale?.seq ?? 'start'}
        svg={portrait(onStage, tale?.emotion)}
        band={nameOf(onStage)}
        big
        className="fireside-card"
      />
      <div className="fireside-paper" ref={paper}>
        <div aria-live="polite">
          <p className="fireside-who">
            <b>{tale ? nameOf(tale.playerId) : '난롯가'}</b>
            {tale?.gesture}
          </p>
          <p className={`fireside-say ${(tale?.text.length ?? 0) > 90 ? 'long' : ''}`}>
            {tale?.text ?? '산 사람도 죽은 사람도 난로 앞에 둘러앉았다. 이제는 숨길 것이 없다.'}
          </p>
          {tale?.inner?.aside && (
            <p className="aside">
              <b>속마음</b>
              {tale.inner.aside}
            </p>
          )}
        </div>
        {!over && (
          <div className="fireside-acts">
            {thinking.length > 0 ? (
              <p>{thinking.length}명이 할 말을 고르는 중</p>
            ) : (
              <button
                type="button"
                className="btn"
                onClick={() => {
                  pressed.current = true;
                  onNext();
                }}
              >
                다음 말 듣기
              </button>
            )}
            <button type="button" className="btn" onClick={onSkip}>
              뒷이야기 건너뛰기
            </button>
            {tale && (
              <p>
                {tales.length}/{tellers.length}
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
