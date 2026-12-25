import { useEffect, useState } from 'react';
import { Pic } from './Pic.tsx';
import { picturesReady } from './ready.ts';

/** 때를 적은 명판을 읽을 틈 */
const CLOSED = 700;
/** 뒤에 놓일 그림이 늦으면 여기까지는 더 닫아 둔다 */
const LONGEST = 2500;
/** 다 걷히고도 남을 시간 */
const DRAWN = 1600;

interface CurtainProps {
  title: string;
  /** 막이 걷혀야 펼칠 수 있는 것을 눌렀는지. 먹지 않은 것처럼 보이지 않게 바로 걷는다 */
  hurry: boolean;
  /** 다 걷혔다고 알린다. 치우는 것은 막을 친 쪽에서 한다 */
  onOpen: (title: string) => void;
}

/** 낮과 밤이 바뀔 때 닫혀 있다가 양옆으로 걷히는 막. 때를 적은 명판이 잠깐 걸린다. 누르면 판은 그대로 두고 막만 바로 걷는다 */
export function Curtain({ title, hurry, onOpen }: CurtainProps) {
  const [drawing, setDrawing] = useState(false);
  const [pressed, setPressed] = useState(false);
  useEffect(() => {
    let gone = false;
    const id = setTimeout(async () => {
      await picturesReady(document.querySelectorAll<HTMLImageElement>('.behind img:not(.script img)'), LONGEST - CLOSED);
      if (!gone) setDrawing(true);
    }, CLOSED);
    return () => {
      gone = true;
      clearTimeout(id);
    };
  }, []);
  useEffect(() => {
    const onKey = ({ key, repeat }: KeyboardEvent) => {
      if ([' ', 'Enter', 'ArrowRight'].includes(key) && !repeat) setPressed(true);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
  const hurried = pressed || hurry;
  const moving = drawing || hurried;
  // 탭이 가려져 있으면 움직임이 서서 animationend가 오지 않는다. 그래도 판이 영영 멈추지는 않게 한다
  useEffect(() => {
    if (!moving) return;
    const id = setTimeout(() => onOpen(title), DRAWN);
    return () => clearTimeout(id);
  }, [moving, title, onOpen]);
  return (
    <div
      className={['curtain', moving && 'drawing', hurried && 'hurried'].filter(Boolean).join(' ')}
      onClick={() => setPressed(true)}
      aria-hidden="true"
    >
      <span className="drape" onAnimationEnd={() => onOpen(title)}>
        <Pic name="ui/drape" />
      </span>
      <span className="drape right">
        <Pic name="ui/drape" />
      </span>
      <b className="plaque">{title}</b>
    </div>
  );
}
