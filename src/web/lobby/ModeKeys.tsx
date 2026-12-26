import type { ReactNode } from 'react';
import type { Mode } from '../setup.ts';
import { Folks, Glints, Magnifier, OpenBook } from './ornaments.tsx';

export const MODES: { id: Mode; name: string; about: string; icon: ReactNode }[] = [
  { id: 'play', name: '함께 하기', about: '자리에 앉아 속고 속여요.', icon: <Folks /> },
  { id: 'director', name: '다 알고 구경하기', about: '정체와 속마음을 다 보면서 구경해요.', icon: <OpenBook /> },
  { id: 'audience', name: '추리하며 구경하기', about: '아무것도 모른 채 마피아를 맞혀 봐요.', icon: <Magnifier /> },
];

interface ModeKeysProps {
  mode: Mode;
  onPick: (mode: Mode) => void;
}

/** 밧줄에 매달린 열쇠표 셋. 고른 것만 포도주색으로 바뀐다 */
export function ModeKeys({ mode, onPick }: ModeKeysProps) {
  return (
    <fieldset className="keys">
      <legend className="sr">어떻게 할까요?</legend>
      {MODES.map(({ id, name, about, icon }) => (
        <label key={id} className={`key ${mode === id ? 'on' : ''}`}>
          <input type="radio" name="mode" checked={mode === id} onChange={() => onPick(id)} />
          <span className="key-sway">
            <span className="key-tag">
              <b>{name}</b>
              <span className="sr">{about}</span>
              {icon}
            </span>
          </span>
          <Glints />
        </label>
      ))}
    </fieldset>
  );
}
