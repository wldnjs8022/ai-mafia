import { useState } from 'react';
import { CAST } from '../../content/index.ts';
import type { PlayerId } from '../../core/types.ts';
import { CARD_BACK, portrait } from '../art/index.ts';
import { Card } from '../parts/Card.tsx';
import { CAST_SIZES, randomCast } from '../setup.ts';

interface GuestPickerProps {
  cast: PlayerId[];
  onChange: (cast: PlayerId[]) => void;
}

/** 여덟 손님의 패. 앞면이면 오늘 산장에 묵고, 뒤집으면 빠진다 */
export function GuestPicker({ cast, onChange }: GuestPickerProps) {
  const [full, setFull] = useState(false);

  const flip = (id: PlayerId) => {
    const seated = cast.includes(id);
    const over = !seated && cast.length >= CAST_SIZES.max;
    setFull(over);
    if (!over) onChange(seated ? cast.filter((one) => one !== id) : [...cast, id]);
  };
  const shuffle = () => {
    setFull(false);
    onChange(randomCast(Math.max(CAST_SIZES.min, cast.length)));
  };

  return (
    <section className="guests" aria-labelledby="guests-title">
      <header className="lobby-head">
        <h2 id="guests-title">누가 묵고 있을까요?</h2>
        <p className={full ? 'guests-full' : ''} aria-live="polite">
          {full
            ? `${CAST_SIZES.max}명까지예요. 한 사람을 먼저 빼 주세요.`
            : `등장인물 ${cast.length}명이 묵어요. 패를 눌러 ${CAST_SIZES.min}~${CAST_SIZES.max}명을 골라요.`}
        </p>
        <button type="button" className="lobby-link" onClick={shuffle}>
          무작위로 바꾸기
        </button>
      </header>
      <ul className="guest-list">
        {CAST.map(({ id, name, age, job, tagline }) => {
          const seated = cast.includes(id);
          return (
            <li key={id}>
              <button
                type="button"
                className={`guest ${seated ? '' : 'out'}`}
                aria-pressed={seated}
                aria-label={`${name}, ${age}세 ${job}. ${tagline}`}
                onClick={() => flip(id)}
              >
                <span className="guest-flip">
                  <Card svg={portrait(id)} band={name} />
                  <Card svg={CARD_BACK} band={name} className="rear">
                    <span className="guest-out">빠짐</span>
                  </Card>
                </span>
                <span className="guest-words">
                  <b>
                    {age}세 {job}
                  </b>
                  <span>{tagline}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
