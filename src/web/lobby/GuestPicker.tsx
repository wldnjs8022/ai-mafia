import { useEffect, useState } from 'react';
import { CAST, castMember } from '../../content/index.ts';
import { josa } from '../../content/words.ts';
import type { PlayerId } from '../../core/types.ts';
import { personArt } from '../art/names.ts';
import { pictureUrl } from '../art/pictures.ts';
import { CAST_SIZES, randomCast } from '../setup.ts';

interface GuestPickerProps {
  cast: PlayerId[];
  onChange: (cast: PlayerId[]) => void;
}

/** 손님은 굴려 내려와야 보인다. 첫 장의 그림이 먼저 뜨도록 이만큼 있다가 받는다 */
const LATE_MS = 500;

function useLate(): boolean {
  const [late, setLate] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setLate(true), LATE_MS);
    return () => clearTimeout(id);
  }, []);
  return late;
}

/** 몇이 묵고, 누르면 어떻게 되는지 */
function countOf(count: number): string {
  if (count < CAST_SIZES.min) return `${count}명이 묵어요. 적어도 ${CAST_SIZES.min}명은 있어야 해요.`;
  if (count < CAST_SIZES.max) return `${count}명이 묵어요. 빠진 손님을 눌러 한 명 더 앉힐 수 있어요.`;
  return `${count}명이 묵어요. 눌러서 빼거나, 빠진 손님과 바꿔요.`;
}

/** 줄에 매단 여덟 손님의 카드. 묵는 사람의 카드에는 밀랍 도장이 찍혀 있고, 빠진 사람의 카드는 불이 꺼진다 */
export function GuestPicker({ cast, onChange }: GuestPickerProps) {
  /** 자리가 다 찼는데 앉히려고 누른 사람. 다음에 누르는 사람과 자리를 바꾼다 */
  const [waiting, setWaiting] = useState<PlayerId | null>(null);
  const late = useLate();

  const press = (id: PlayerId) => {
    const seated = cast.includes(id);
    if (!seated && cast.length >= CAST_SIZES.max) {
      setWaiting(waiting === id ? null : id);
      return;
    }
    setWaiting(null);
    if (!seated) onChange([...cast, id]);
    else if (waiting) onChange(cast.map((one) => (one === id ? waiting : one)));
    else onChange(cast.filter((one) => one !== id));
  };
  const shuffle = () => {
    setWaiting(null);
    onChange(randomCast(Math.max(CAST_SIZES.min, cast.length)));
  };

  return (
    <section className="guests" aria-labelledby="guests-title">
      <header className="guests-head">
        <h2 id="guests-title" className="plaque" tabIndex={-1}>
          누가 묵고 있을까요?
        </h2>
        <div className="guests-note">
          <p>남은 손님은 모두 비밀이 있고, 그중 몇은 마피아예요.</p>
          <p className={waiting ? 'guests-ask' : ''} aria-live="polite">
            {waiting
              ? `${josa(castMember(waiting)!.name, '을/를')} 누구 대신 앉힐까요? 뺄 손님을 눌러 주세요.`
              : countOf(cast.length)}
          </p>
        </div>
        <button type="button" className="btn" onClick={shuffle}>
          무작위로 바꾸기
        </button>
      </header>
      <ul className={`guest-list ${waiting ? 'asking' : ''}`}>
        {CAST.map(({ id, name, age, job, tagline }) => {
          const seated = cast.includes(id);
          return (
            <li key={id}>
              <button
                type="button"
                className={`guest ${seated ? '' : 'out'}`}
                aria-pressed={seated}
                aria-label={`${name}, ${age}세 ${job}. ${tagline}`}
                onClick={() => press(id)}
              >
                <span className={`card of-${id}`}>
                  <span className="card-face">
                    {/* 아직 받을 때가 아니면 색종이와 이름만 보인다 */}
                    {late && <img className="pic" src={pictureUrl(personArt(id))} alt="" fetchPriority="low" draggable={false} />}
                  </span>
                  <span className="card-plate">{seated ? name : `${name} 빠짐`}</span>
                </span>
                <span className="guest-words">
                  <b>
                    {age}세 {job}
                  </b>
                  <span>{tagline}</span>
                </span>
                {waiting === id && <span className="label guest-swap">누구와 바꿀까요?</span>}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
