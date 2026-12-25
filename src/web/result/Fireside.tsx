import { Fragment, useEffect, useRef, useState } from 'react';
import { josa } from '../../content/words.ts';
import { nameIn } from '../../core/narrate.ts';
import type { EventOf, GameView, PlayerId } from '../../core/types.ts';
import '../day/sheet.css';
import { useFit } from '../day/useFit.ts';
import './fireside.css';

interface FiresideProps {
  view: GameView;
  /** 지금까지 나온 뒷이야기 */
  tales: EventOf<'said'>[];
  thinking: PlayerId[];
  over: boolean;
  onNext: () => void;
  onSkip: () => void;
}

/** 다 끝난 뒤 종이가 무대 아래로 내려가는 시간 */
const FALL = 650;

/** 난롯가. 다 드러난 뒤에 한 사람씩 나와 한마디 한다. 종이의 모양은 낮의 대사판(day/sheet.css)과 같다 */
export function Fireside({ view, tales, thinking, over, onNext, onSkip }: FiresideProps) {
  const nameOf = nameIn(view);
  const tale = tales.at(-1);
  const tellers = view.players.filter((player) => !player.human);
  const fit = useFit(String(tale?.seq ?? 'start'), '');
  const [gone, setGone] = useState(over);
  useEffect(() => {
    if (!over) return;
    const id = setTimeout(() => setGone(true), FALL);
    return () => clearTimeout(id);
  }, [over]);

  /** 눌러서 넘긴 말만 따라간다. 저절로 넘어간 말까지 따라가면 아래를 읽던 사람이 끌려 올라온다 */
  const pressed = useRef(false);
  useEffect(() => {
    if (pressed.current) fit.current?.scrollIntoView({ block: 'nearest' });
    pressed.current = false;
  }, [tale?.seq, fit]);

  if (gone || tellers.length === 0) return null;
  const who = thinking.length > 2 ? `${thinking.length}명이` : josa(thinking.map(nameOf).join(', '), '이/가');
  return (
    <section
      ref={fit}
      className={`fireside ${over ? 'leaving' : ''}`}
      aria-label="난롯가 뒷이야기"
      aria-hidden={over || undefined}
    >
      <div className="line fireside-paper">
        <div className="words" aria-live="polite">
          <Fragment key={tale?.seq ?? 'start'}>
            <p className="who">
              <b>{tale ? nameOf(tale.playerId) : '난롯가'}</b>
              {tale?.gesture && <span className="how">{tale.gesture}</span>}
            </p>
            <p className="say">{tale?.text ?? '산 사람도 죽은 사람도 난로 앞에 둘러앉았다. 이제는 숨길 것이 없다.'}</p>
            {tale?.inner?.aside && (
              <p className="aside">
                <b>속마음</b>
                {tale.inner.aside}
              </p>
            )}
          </Fragment>
        </div>
        {!over && (
          <div className="foot">
            {tale && (
              <span className="fireside-count">
                {tales.length}/{tellers.length}
              </span>
            )}
            <button type="button" className="fireside-skip" onClick={onSkip}>
              뒷이야기 건너뛰기
            </button>
            {thinking.length > 0 ? (
              <span className="waiting">
                {who} 할 말을 고르는 중
                <i aria-hidden="true" />
              </span>
            ) : (
              <button
                type="button"
                className="foot-next"
                onClick={() => {
                  pressed.current = true;
                  onNext();
                }}
              >
                다음 말 듣기
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
