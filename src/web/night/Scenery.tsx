// 붉은 하늘, 달, 검은 언덕. 밤의 모든 장면이 이 틀 안에서 벌어진다.

import type { ReactNode } from 'react';
import { ridgeArt, snowArt } from '../art/index.ts';
import { Art } from '../parts/Card.tsx';

const SNOW = snowArt();
const RIDGE = ridgeArt();

interface SceneryProps {
  /** 달 안에 보이는 것 */
  moon?: ReactNode;
  /** 언덕 위에 서는 것 */
  children: ReactNode;
  /** 달을 누르면 다음 장면으로. 내가 고를 차례면 비운다 */
  onNext?: () => void;
  paused: boolean;
  className?: string;
}

export function Scenery({ moon, children, onNext, paused, className = '' }: SceneryProps) {
  return (
    <main className={`night-main ${className} ${paused ? 'still' : ''}`}>
      <div className="night-snow">
        <Art svg={SNOW} />
      </div>
      <section className={`night-sky ${onNext ? 'next' : ''}`} onClick={onNext}>
        {/* 누르면 바깥의 onClick까지 올라간다. 키보드는 스페이스로 넘긴다 */}
        {onNext ? (
          <button type="button" className="night-moon" tabIndex={-1} aria-label="다음으로 넘어가기" />
        ) : (
          <div className="night-moon" />
        )}
        {moon}
      </section>
      <section className="night-hill">
        <div className="night-ridge">
          <Art svg={RIDGE} />
        </div>
        {children}
      </section>
    </main>
  );
}

interface MoonTalkProps {
  card: ReactNode;
  who: string;
  note?: string;
  text: ReactNode;
  aside?: string | undefined;
  /** 글이 바뀔 때 화면을 읽어 주는 프로그램에 알릴지. 구경하는 밤에는 nightCall이 대신 알린다 */
  live?: boolean;
}

/** 달 안의 카드 한 장과 글. 긴 말에 속마음까지 붙으면 글자를 줄이고 폭을 넓힌다 */
export function MoonTalk({ card, who, note, text, aside, live = true }: MoonTalkProps) {
  const length = (typeof text === 'string' ? text.length : 40) + (aside?.length ?? 0);
  return (
    <div className={`night-talk ${length > 170 ? 'longest' : length > 90 ? 'long' : ''}`}>
      {card}
      <div className="night-words" aria-live={live ? 'polite' : 'off'}>
        <p className="night-who">
          <b>{who}</b>
          {note}
        </p>
        <div className="night-say">{text}</div>
        {aside && (
          <p className="aside">
            <b>속마음</b>
            {aside}
          </p>
        )}
      </div>
    </div>
  );
}
